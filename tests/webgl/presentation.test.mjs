import test from 'node:test';
import assert from 'node:assert/strict';
import {fileName,exportSize,qualityProfile,viewForAspect} from '../../backend/v2/cabinet_assets/planner/presentation.mjs';
import {capturePresentation,captureAlbumViews} from '../../backend/v2/cabinet_assets/planner/presentation-capture.mjs';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';
import {fingerprint} from '../../backend/v2/cabinet_assets/planner/project-autosave.mjs';
test('export size respects GPU limit and has 16:9 aspect',()=>{
  assert.deepEqual(exportSize('standard'),{width:1920,height:1080});
  assert.deepEqual(exportSize('large'),{width:2560,height:1440});
  assert.equal(exportSize('large',2048).width,2048);
});
test('download filenames preserve Cyrillic without filesystem controls',()=>{
  assert.deepEqual(exportSize('4k',8192),{width:3840,height:2160});
  assert.deepEqual(exportSize('4k',2048),{width:2048,height:1152});
  const name=fileName('Кухня / <Анна>\n','Фасадный',true,new Date('2026-10-24T10:00:00Z'));
  assert.match(name,/Кухня Анна/);assert.match(name,/2026-10-24\.png$/);assert.doesNotMatch(name,/[<>:"/\\|?*\n]/);
  assert.match(fileName('Кухня','Общий',true,new Date('2026-10-23T22:30:00Z')),/2026-10-24\.png$/);
});
test('automatic quality selects by device at startup and respects the saved manual choice',()=>{
  const high=qualityProfile('high'),balanced=qualityProfile('balanced');
  assert.deepEqual(qualityProfile('auto',{memory:4,cores:8}),balanced);
  assert.deepEqual(qualityProfile('auto',{cores:2}),balanced);
  assert.deepEqual(qualityProfile('auto',{memory:8,cores:8,software:true}),balanced);
  assert.deepEqual(qualityProfile('auto',{memory:8,cores:8}),high);
  assert.deepEqual(qualityProfile('high',{memory:2}),high);
  assert.deepEqual(qualityProfile('high',{software:true}),high);
  assert.deepEqual(qualityProfile('balanced',{cores:12}),balanced);
});
test('saved views participate in undo and autosave without changing furniture',()=>{
  let snapshot={name:'Кухня',scene:{items:[{item_id:'a',width:600}],room:{width:3600},presentationViews:[]}};
  const original=structuredClone(snapshot),adapter={snapshot:()=>snapshot,restore:s=>snapshot=s};const h=new History(adapter);
  h.run('Ракурс',()=>snapshot.scene.presentationViews.push({id:'view',name:'Вид от входа'}));
  assert.notEqual(fingerprint(snapshot),fingerprint(original));assert.deepEqual(snapshot.scene.items,original.scene.items);
  h.undo();assert.deepEqual(snapshot,original);h.redo();assert.equal(snapshot.scene.presentationViews.length,1);
});
function mockScene(){
  const box={visible:true};let ratio=1.5;
  return {adapter:{items:[{}]},canvas:{},width:1000,height:700,client:false,clientView:'front',clientFit:{x:1},
    renderer:{getPixelRatio:()=>ratio,setPixelRatio:v=>ratio=v,setSize(){}},studioRender:{maxDimension:1920,occlusionSamples:8},
    cameraState:{mode:'front',position:[1,2,3]},captureView(){return structuredClone(this.cameraState);},
    restoreView(v){this.cameraState=structuredClone(v);},setPresentation(v){this.client=v;},
    perspective:{updateProjectionMatrix(){}},selectedBox:{visible:true},hoverBox:{visible:true},guides:{visible:true},kitchenBoxes:new Map([['a',box]]),
    stopOrbitInertia(){},fitKitchenForClient(v){this.clientView=v;this.cameraState={mode:'3d'};},render(){},
  };
}
for(const fail of [false,true])test('capture restores renderer/camera/selection '+(fail?'after an encoding failure':'after success'),()=>{
  const s=mockScene(),before=JSON.stringify(s.adapter.items),view=s.captureView(),old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({drawImage(){if(fail)throw Error('tainted');},getImageData(){}})})};
  try{
    if(fail)assert.throws(()=>capturePresentation(s,{width:1920,height:1080}),/tainted/);
    else assert.equal(capturePresentation(s,{width:1920,height:1080}).width,1920);
    assert.equal(s.client,false);assert.equal(s.clientView,'front');assert.deepEqual(s.cameraState,view);
    assert.equal(s.renderer.getPixelRatio(),1.5);assert.equal(s.width,1000);assert.equal(s.height,700);
    assert.equal(s.studioRender.maxDimension,1920);assert.equal(s.studioRender.occlusionSamples,8);
    assert.equal(s.guides.visible,true);assert.equal(s.selectedBox.visible,true);
    assert.equal(s.kitchenBoxes.get('a').visible,true);assert.equal(JSON.stringify(s.adapter.items),before);assert.equal(s.exportSize,null);
  }finally{globalThis.document=old;}
});

test('album references use the complete presentation pass at export size even in a small editor',()=>{
  const s=mockScene(),old=globalThis.document,renders=[],encodings=[];
  s.width=540;s.height=360;
  s.renderer.render=()=>assert.fail('A raw renderer call skips wall visibility and studio postprocessing');
  s.render=()=>{if(s.exportSize)renders.push({width:s.width,height:s.height,client:s.client,view:s.clientView,selected:s.selectedBox.visible});};
  globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){}}),
    toDataURL(type){encodings.push([type,this.width,this.height]);return type+':'+this.width+'x'+this.height;}})};
  try{
    const result=captureAlbumViews(s);
    assert.deepEqual(renders,[
      {width:2048,height:1440,client:true,view:'threeQuarter',selected:false},
      {width:1536,height:1024,client:true,view:'front',selected:false}
    ]);
    assert.deepEqual(encodings,[['image/jpeg',2048,1440],['image/png',1536,1024]]);
    assert.equal(result.hero,'image/jpeg:2048x1440');assert.equal(result.detail,'image/png:1536x1024');
    assert.equal(s.width,540);assert.equal(s.height,360);assert.equal(s.client,false);
  }finally{globalThis.document=old;}
});

test('the 3840px album download draws a fresh frame at the cover aspect within device limits',()=>{
  const s=mockScene(),old=globalThis.document,frames=[];
  s.render=()=>{if(s.exportSize)frames.push([s.width,s.height,s.studioRender.occlusionSamples]);};
  globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){}})})};
  try{
    s.renderer.capabilities={maxTextureSize:2048};
    assert.throws(()=>captureAlbumViews(s,{large:true}),/3840/);
    s.renderer.capabilities.maxTextureSize=4096;
    const {canvas}=captureAlbumViews(s,{large:true,angle:'right',style:'evening'});
    assert.equal(canvas.width,3840);assert.equal(canvas.height,2700);
    assert.deepEqual(frames,[[3840,2700,32]]);
    assert.equal(s.exportSize,null);assert.equal(s.width,1000);assert.equal(s.studioRender.occlusionSamples,8);
  }finally{globalThis.document=old;}
});

test('client album captures only its original hero when the second image is disabled',()=>{
  const s=mockScene(),old=globalThis.document,views=[];
  s.render=()=>{if(s.exportSize)views.push(s.clientView);};
  globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){}}),toDataURL:()=> 'original hero'})};
  try{
    assert.deepEqual(captureAlbumViews(s,{detail:false}),{hero:'original hero'});
    assert.deepEqual(views,['threeQuarter']);assert.equal(s.width,1000);assert.equal(s.client,false);
  }finally{globalThis.document=old;}
});

test('switching from the editor to PNG or an album keeps the visible frame and its optical centre',()=>{
  const pose={position:[-1,2,5],target:[.1,1,0],up:[0,1,0],fov:34,zoom:1.3,viewOffset:[.16,-.08]};
  for(const [source,target] of [[2.4,16/9],[.65,16/9],[16/9,2048/1440],[16/9,16/9]]){
    const original={...pose,aspect:source},shot=viewForAspect(original,target);
    assert.deepEqual(shot.position,pose.position);
    assert.deepEqual(shot.target,pose.target);
    assert.equal(shot.fov,pose.fov);
    const scale=[source*shot.zoom/(target*pose.zoom),shot.zoom/pose.zoom];
    for(const axis of [0,1]){
      assert.ok(scale[axis] <= 1+1e-12);
      assert.ok(Math.abs(shot.viewOffset[axis]-pose.viewOffset[axis]*scale[axis])<1e-12);
    }
    assert.ok(Math.abs(Math.max(...scale)-1)<1e-12);
  }
  assert.equal(viewForAspect(pose,1.5),pose);
});

test('the client PNG and room album use the manual camera and preserve the editor after capture',()=>{
  const s=mockScene(),old=globalThis.document,poses=[];
  const manual={mode:'3d',aspect:16/9,zoom:1,fov:41,position:[-3,1.8,2.1],target:[.5,1,-.4],viewOffset:[.1,-.02]};
  s.mode='3d';s.renderRooms={room:{}};s.cameraState=manual;
  s.fitKitchenForClient=()=>assert.fail('The chosen shot was replaced by an automatic fit');
  s.render=()=>{if(s.exportSize)poses.push(s.captureView());};
  globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){}}),toDataURL:()=> 'render'})};
  try{
    capturePresentation(s,{width:1920,height:1080,view:'current'});
    captureAlbumViews(s,{detail:false});
    assert.deepEqual(poses,[manual,viewForAspect(manual,2048/1440)]);
    assert.deepEqual(s.captureView(),manual);
  }finally{globalThis.document=old;}
});
