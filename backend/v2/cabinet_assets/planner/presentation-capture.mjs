import {finishGeometry} from './mesh-source.mjs';
import {viewForAspect} from './presentation.mjs';
import {lightForStill} from './presentation-strips.mjs';

// Capture styles are temporary WebGL light changes. No geometry, finishes or
// saved room settings change. setPresentation in finally restores all lights.
const PHOTO_LIGHTS={
  catalog:  [0xfffdfb,2.52,0xffffff,.68,.76,.76,1.05,.62,88],
  lived_in: [0xfff0df,2.92,0xeaf2ff,.51,.55,.68,1.04,.73,78],
  premium:  [0xfff3e4,3.38,0xe3efff,.39,.39,.77,1.01,.81,69],
  evening:  [0xffdbb6,1.83,0xffeee0,.31,.25,.36,.95,.74,112]
};
function applyLight(scene,style){
  const light=PHOTO_LIGHTS[style];
  if(!light||!scene.sun||!scene.hemi||!scene.fill)return;
  const [key,power,fill,power2,bounce,environment,exposure,shadow,radius]=light;
  scene.sun.color.set(key);scene.sun.intensity=power;
  scene.fill.color.set(fill);scene.fill.intensity=power2;
  scene.hemi.intensity=bounce;scene.scene.environmentIntensity=environment;
  scene.renderer.toneMappingExposure=exposure;
  scene.sun.shadow.intensity=shadow;scene.sun.shadow.radius=radius;
  scene.renderer.shadowMap.needsUpdate=true;
}

export async function albumSurfaceStatus(scene){
  await finishGeometry(scene.factory);
  // Wait only for visible furniture textures. Archived catalog swatches and
  // hidden cabinet variants must not hold up the whole album.
  const surfaces=new Set();
  for(const entry of scene.entries?.values?.()||[])entry.group?.traverseVisible?.(node=>{
    for(const material of Array.isArray(node.material)?node.material:[node.material]){
      if(material?.userData?.variantId)surfaces.add(material);
    }
  });
  const pending=()=>[...surfaces].some(m=>m.map&&!m.map.image&&!m.map.userData?.failed);
  const until=Date.now()+4200;
  while(pending()&&!scene.dead&&Date.now()<until)await new Promise(r=>setTimeout(r,75));
  if(pending())return 'loading';
  if([...surfaces].some(m=>m.userData.visualStatus==='MISSING_VISUAL'))return 'missing';
  if([...surfaces].some(m=>m.userData.visualStatus==='COLOR_ONLY'))return 'color';
  return 'ready';
}

// Synchronous capture: no RAF can observe an intermediate export camera/size.
// The actual WebGL scene is rendered with its existing studio lighting and AO.
export function captureAlbumViews(scene,{detail=true,savedView=null,wardrobe=false,angle=null,style=null,thumbnail=false,large=false,roomStyle}={}){
  const shot=savedView||(!angle&&!wardrobe&&scene.renderRooms?.room&&scene.mode==='3d'?scene.captureView():null);
  const width=large?3840:thumbnail?512:2048,height=width*45/64;
  if(large){
    const r=scene.renderer,gl=r.getContext?.();
    if(r.capabilities?.maxTextureSize<width||gl&&gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)<width)
      throw Error('Устройство не поддерживает кадр 3840 × 2700. Скачайте обычный 3D-вид.');
  }
  // Album references use the same full-size render, independent of the editor
  // viewport. render() also updates cutaway walls after moving the camera.
  const canvas=capturePresentation(scene,{width,height,view:wardrobe?'wardrobe':!angle&&scene.renderRooms?.room?'room':'threeQuarter',savedView:shot,albumAngle:angle,style,roomStyle});
  if(large)return {canvas};
  return {
    hero:canvas.toDataURL('image/jpeg',.97),
    ...(detail?{detail:capturePresentation(scene,{width:1536,height:1024,view:'front',roomStyle}).toDataURL('image/png')}:{})
  };
}

export function capturePresentation(scene,{width,height,view='threeQuarter',savedView=null,albumAngle=null,style=null,stripMode=null,roomStyle=scene.roomStyle,projectCover=false}={}){
  if(scene.isFallback||scene.dead||!scene.adapter.items.length)throw Error('Добавьте мебель и дождитесь готовности 3D-сцены.');
  const r=scene.renderer,previous={roomStyle:scene.roomStyle,view:scene.captureView(),client:scene.client,clientView:scene.clientView,clientFit:scene.clientFit,
    ratio:r.getPixelRatio(),width:scene.width,height:scene.height,limit:scene.studioRender.maxDimension,occlusionSamples:scene.studioRender.occlusionSamples,
    selected:scene.selectedBox.visible,hover:scene.hoverBox.visible,guides:scene.guides.visible};
  const boxes=[...scene.kitchenBoxes.values()].map(box=>[box,box.visible]);
  let clearStrips;
  const started=projectCover?performance.now():0;
  try{
    scene.stopOrbitInertia();scene.exportSize={width,height};scene.width=width;scene.height=height;
    r.setPixelRatio(1);r.setSize(width,height,false,true);scene.studioRender.maxDimension=Math.max(width,height);
    scene.studioRender.occlusionSamples=projectCover?10:Math.max(width,height)>=1500?32:16;
    scene.perspective.aspect=width/height;scene.perspective.updateProjectionMatrix();
    scene.setPresentation(true);
    scene.setRoomStyle?.(roomStyle);
    if(savedView||view==='current')scene.restoreView(viewForAspect(savedView||previous.view,width/height));
    else if(view==='top'){scene.setView('top');}
    else scene.fitKitchenForClient(view,{albumAngle});
    applyLight(scene,style);
    scene.selectedBox.visible=false;scene.hoverBox.visible=false;scene.guides.visible=false;
    for(const [box]of boxes)box.visible=false;
    clearStrips=lightForStill(scene,stripMode,style);
    scene.render();
    const gl=r.getContext?.();
    if(gl&&(gl.isContextLost()||gl.drawingBufferWidth!==width||gl.drawingBufferHeight!==height))
      throw Error('Устройство не смогло подготовить изображение такого размера. Выберите меньший размер.');
    const result=document.createElement('canvas');result.width=width;result.height=height;
    result.getContext('2d').drawImage(scene.canvas,0,0,width,height);
    // Force origin-clean validation while finally can still restore the scene.
    result.getContext('2d').getImageData(0,0,1,1);
    if(!projectCover)return result;
    // Keep the clean camera, shadow map, dimensions and render target alive for both
    // desk views. On slow devices the main cover takes priority over a second pass.
    const pair={preview:result};
    if(performance.now()-started<650){
      try{
        scene.fitKitchenForClient('front',{albumAngle:'front'});
        scene.render();
        const front=document.createElement('canvas');front.width=640;front.height=416;
        front.getContext('2d').drawImage(scene.canvas,0,0,front.width,front.height);
        pair.alternate=front;
      }catch{ /* A secondary view must not discard a valid main cover. */ }
    }
    return pair;
  }finally{
    clearStrips?.();
    scene.setRoomStyle?.(previous.roomStyle);
    scene.exportSize=null;scene.width=previous.width;scene.height=previous.height;r.setPixelRatio(previous.ratio);
    scene.studioRender.maxDimension=previous.limit;scene.studioRender.occlusionSamples=previous.occlusionSamples;
    scene.setPresentation(previous.client);scene.restoreView(previous.view);
    scene.clientView=previous.clientView;scene.clientFit=previous.clientFit;
    scene.selectedBox.visible=previous.selected;scene.hoverBox.visible=previous.hover;scene.guides.visible=previous.guides;
    for(const [box,visible]of boxes)box.visible=visible;
    scene.render();
  }
}
