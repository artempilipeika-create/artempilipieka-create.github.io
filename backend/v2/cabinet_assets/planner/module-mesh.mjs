import {buildCase} from './blum-case-mesh.mjs';
import {meshReady} from './mesh-source.mjs';
import {grainAxis,grainOffset} from './part-grain.mjs';
import {kitchenKBPlans} from './kitchen-upper-kb.mjs';
import {kbFinishes} from './kitchen-upper-kb-ui.mjs';
import {drawModusFrame,frameMaterial} from './modus-frame-mesh.mjs';
import {frameInfo} from './modus-frame.mjs';
import {cabinetKit} from './modus-ms161.mjs';
import {buildPA02} from './pa02-mesh.mjs';
import {buildPartition} from './partition-mesh.mjs';
import {buildKit,kitAppearance} from './modus-mesh.mjs';
import {sinkPlan} from './sink-drawer.mjs';
import sinkGeometry from './sink-drawer-geometry.json' with {type:'json'};
import {buildHangers,hangerBackShape} from './cabinet-hanger-mesh.mjs';
import {buildDryerMeshes} from './wall-dryer-mesh.mjs';
import {drawerPullSetting} from './kitchen-handles.mjs';
import {handlePlacement as kitchenPullPlacement} from './wardrobe-door-layout.mjs';
import {surfacePullFinishes} from './wardrobe-door-layout.mjs';
import pushMeshes from './aks-push-meshes.json' with {type:'json'};
import {pushProducts,pushRoll} from './wardrobe-push-layout.mjs';
import {panelLightMeshes} from './wardrobe-lighting.mjs';
import {machineBoardMeshes} from './panel-machining-mesh.mjs';
import {KITCHEN_FOOT_SIDE_MM,blankEdgeCode} from './furniture-core.mjs';
import {groovedBoxes} from './wardrobe-edge-pulls.mjs';
import {addFacadePull,buildDoorHardware,shapedProfilePanel} from './wardrobe-door-mesh.mjs';
import {doorHandle,panelProfiles,cornerFaceStep,boardProfileCuts,horizontalProfileCuts} from './wardrobe-door-hardware.mjs';
import {panelFittings} from './wardrobe-fittings.mjs';
import z1Anchors from './kitchen-vitrine-anchors.json' with {type:'json'};
import {nativePullPose} from './kitchen-openings.mjs';
import {addKitchenMachine} from './kitchen-machines.mjs';
import {buildBasketMeshes} from './kitchen-basket-mesh.mjs';
import {cargoLayout,cargoCenterOffset} from './tall-cargo.mjs';
import {buildFittingMeshes} from './wardrobe-fitting-mesh.mjs';
import {buildRodMeshes,panelRods} from './wardrobe-rod-mesh.mjs';
import primeDrawerMeshes from './prime-drawer-mesh.json' with {type:'json'};
import primeDrawerProducts from './wardrobe-prime.json' with {type:'json'};
import {blumBoxPreview} from './blum-boxes.mjs';
import {hettichPreview} from './hettich-drawers.mjs';
import {drawerKit} from './workshop-drawer-kits.mjs';
import {sinkBottomOutline,sinkLegraboxDimensions} from './sink-legrabox.mjs';
function drawerDryerKey(it){
 const spec=it.assistant_carcass?.spec;
 if(spec?.kitchenModel!=='base-drawer-unit'||!/:(?:bottom|drawer-0-[01]-face)$/.test(it.item_id))return null;
 const bank=spec.drawerBanks?.[0];
 return bank?.faces.some(f=>f.dryer)?[spec.width,spec.height,spec.depth,spec.front?.topProfile,bank.bottomOffset,bank.faces.map(f=>[f.dryer,f.height])]:null;
}
import {panelGuide} from './drawer-guides.mjs';
function primeBank(it){
 const id=/:drawer-(\d+)-\d+-(?:side-left|side-right|bottom)$/.exec(it.item_id??'');
 const bank=id&&it.assistant_carcass?.spec?.drawerBanks?.[Number(id[1])];
 const guide=panelGuide(bank,it);
 return guide?.railFamily==='concealed'?(guide.opening??'soft'):null;
}
import aksCatalogue from './aks-wardrobe.json' with {type:'json'};
import {drawerCamSeats,installedCuts} from './wardrobe-aks-native.mjs';
import {hingeCatalogue,blumPlates} from './wardrobe-hinge-layout.mjs';
import {hingeGeometry,hingeReady} from './wardrobe-hinge-mesh.mjs';
import {doorHinges,doorPush,foldingAxes} from './wardrobe-hinges.mjs';
import {planLoftHardware} from './kitchen-loft-hardware.mjs';
import {buildLoftHardware} from './kitchen-loft-mesh.mjs';
import {localPoint} from './blank-bindings.mjs';
import {corniceOutline,kitchenUpperAccessoryPlans} from './kitchen-top-trims.mjs';
import {fixedShelfScheme} from './shelf-choices.mjs';
import {ductJointPanel,ductJoints} from './duct-joints.mjs';
import {horizontalRows,dividerEnds,dividerJointRows,backRows,kitchenPostRows,cornerPanelJoints} from './carcass-joints.mjs';
import meshes from './plinth-foot-meshes.json' with {type:'json'};
import {plinthFoot} from './plinth-options.mjs';
import decorMeshes from './decor-meshes.json' with {type:'json'};
import {decorFoot,centralFoot} from './decor-feet.mjs';
import {panelFeet} from './wardrobe-feet.mjs?v=20261213-feet-50';
import {shelfSupportPlan} from './sekura.mjs';
import {vertices as mystiVertices,indices as mystiIndices} from './mysti-mesh.mjs';
import {vertices as supportVertices,indices as supportIndices} from './sekura-mesh.mjs';
import {hookPlacement} from './blank-hook.mjs';
import {vertices as hookVertices, indices as hookIndices} from './akkord-mesh.mjs';
import {drawHoodDucts} from './hood-mesh.mjs';
import * as THREE from './vendor/three.module.js';
import {materialVisual,physicalPanelUV,surfaceFinish} from './material-visuals.mjs';
import z1 from './wardrobe-z1-data.json' with {type:'json'};
import {glassVertices,glassFinish,vitrineLightSpec,lightVitrineSurface} from './vitrine-visuals.mjs';
import {countertopSurfaces,countertopGeometry} from './countertop-visuals.mjs';
import {fixturePlans} from './worktop-fixtures.mjs';
import {buildWorktopFixture} from './worktop-fixture-mesh.mjs';
import {ApplianceAssets,applianceLayout} from './appliance-assets.mjs';
import {fridgeKind} from './refrigerators.mjs';
import {equipmentFallback} from './room-equipment-mesh.mjs';
import {MM_TO_WORLD as S,elevation,facadeCells,tier,rotateXZ,bounds,heights,productionParts,kitchenRuns,kitchenLegs,isKitchenModule,withDefaultWorktop} from './furniture-core.mjs';

// Pilot carcasses and kitchen run accessories both consume canonical production geometry.
export const VISUAL_FINISHES=Object.freeze({
  ironingBeige:{color:'#d1bd9f',roughness:.94,metalness:0},
  ironingGrey:{color:'#a1a1a2',roughness:.94,metalness:0},
  pushGray:{color:'#87898b',roughness:.5,metalness:0},
  pushBlack:{color:'#27282a',roughness:.5,metalness:0},
  pushPlastic:{color:'#f4f4ed',roughness:.51,metalness:0},
  railSteel:{color:'#b5bfc2',roughness:.32,metalness:.75},
  sinkGrey:{color:'#686a6b',roughness:.48,metalness:.25},
  sinkWhite:{color:'#f4f4f1',roughness:.43,metalness:.2},
  sinkBlack:{color:'#232426',roughness:.46,metalness:.25},
  sinkSteel:{color:'#a7adb1',roughness:.45,metalness:.42},
  slideSteel:{color:'#828e94',roughness:.36,metalness:.67},
  drawerMetal:{color:'#f4f4f1',roughness:.4,metalness:.3},
  glass:{color:'#f4faf7',roughness:.075,metalness:0},
  frame:{color:'#202321',roughness:.3,metalness:.72},
  mirror:{color:'#e4ebee',roughness:.055,metalness:.94},
  rawMdf:{color:'#be986d',roughness:.8,metalness:0},
  hinge:{color:'#b9bdc1',roughness:.32,metalness:.72},
  goldFoot:{color:'#b79755',roughness:.38,metalness:.65},
  chromeFoot:{color:'#c4c7ca',roughness:.43,metalness:.72},
  darkChromeFoot:{color:'#62666a',roughness:.30,metalness:.75},
  whiteFoot:{color:'#f7f6f1',roughness:.68,metalness:0},
  regulator:{color:'#292c2d',roughness:.68,metalness:0},
  shelfSupport:{color:'#656766',roughness:.24,metalness:.78},
  supportPad:{color:'#969c98',roughness:.85,metalness:0},
  lightAluminium:{color:'#c2c5c6',roughness:.3,metalness:.78},
  liraScreen:{color:'#faf8f2',roughness:.44,metalness:0,emissive:'#fff2d9',emissiveIntensity:.5},
  lightProfile:{color:'#202321',roughness:.3,metalness:.72},
  led:{color:'#fff7d9',roughness:.5,metalness:0,emissive:'#fff0b9',emissiveIntensity:1.2},
  body:{color:'#c7c3b8',roughness:.88,metalness:0},
  shelf:{color:'#c7c3b8',roughness:.88,metalness:0},
  front:{color:'#bbb5a8',roughness:.72,metalness:0},
  back:{color:'#b2afa4',roughness:.94,metalness:0},
  plinth:{color:'#444a43',roughness:.87,metalness:0},
  handle:{color:'#343e3b',roughness:.48,metalness:.38},
  ...Object.fromEntries(Object.entries(surfacePullFinishes).map(([key,finish])=>['pull-'+key,finish])),
  counter:{color:'#929b94',roughness:.67,metalness:0},
  reveal:{color:'#49544d',roughness:1,metalness:0}
  ,appliance:{color:'#414a46',roughness:.4,metalness:0}
  ,applianceGlass:{color:'#16251e',roughness:.2,metalness:0}
});

/** Low-poly rounded edges INSIDE the exact envelope. 108 triangles, not a bevel modifier. */
export function panelGeometry(w,h,d,r=.8){
  r=Math.min(r,w/4,h/4,d/4);
  if(r<=0){const g=new THREE.BoxGeometry(w*S,h*S,d*S);g.computeBoundingBox();return g;}
  const g=new THREE.BoxGeometry(1,1,1,3,3,3),p=g.attributes.position,n=g.attributes.normal;
  g.userData.uvFaceAxes=Array.from({length:n.count},(_,i)=>['x','y','z'].find((_,a)=>Math.abs(n.getComponent(i,a))>.9));
  const halves=[w/2,h/2,d/2],q=new THREE.Vector3(),core=new THREE.Vector3(),normal=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    for(let a=0;a<3;a++){
      const v=p.getComponent(i,a),half=halves[a];
      q.setComponent(a,Math.sign(v)*(Math.abs(v)>.49?half:half-r));
      core.setComponent(a,Math.max(-half+r,Math.min(half-r,q.getComponent(a))));
    }
    normal.copy(q).sub(core).normalize();q.copy(core).addScaledVector(normal,r).multiplyScalar(S);
    p.setXYZ(i,q.x,q.y,q.z);n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  g.computeBoundingBox();g.computeBoundingSphere();g.userData.envelopeMM=[w,h,d];g.userData.bevelMM=r;return g;
}
function combine(parts){
  const positions=[],normals=[],uvs=[];
  for(const source of parts){const g=source.index?source.toNonIndexed():source;
    positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);uvs.push(...g.attributes.uv.array);
    if(g!==source)g.dispose();source.dispose();
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
// AKS 38440 in mm, measured from the rear left edge of the mounting foot.
// Keep the two 3.8 × 7.8 slots and the Ø4.3 apertures open at close zoom.
function catchGeometry(role){
 const body=(x,y,w,h,r=0)=>{
  const s=new THREE.Shape();
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
  s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  return s;
 };
 const form=(s,d)=>new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:8});
 const foot=(s,y,t)=>form(s,t).rotateX(Math.PI/2).translate(0,y,0);
 const parts=[];
 if(role==='pushPlastic'){
  const base=body(0,0,45,14,1.35);
  for(const x of [4,41]){
   const slot=new THREE.Path();
   slot.absarc(x,5,1.9,0,Math.PI,true);slot.lineTo(x-1.9,9);
   slot.absarc(x,9,1.9,Math.PI,0,true);slot.closePath();base.holes.push(slot);
  }
  parts.push(foot(base,4.5,4.5),form(body(6.25,4.5,32.5,8.5,1.6),14));
 }else if(role==='frame'){
  parts.push(foot(body(10.85,14,23.3,2.1,1),9.25,5));
 }else{
  const plate=new THREE.Shape();
  plate.absarc(39,6.75,6,-Math.PI/2,Math.PI/2,false);plate.lineTo(6,12.75);
  plate.absarc(6,6.75,6,Math.PI/2,3*Math.PI/2,false);plate.closePath();
  for(const x of [6,39]){
   const hole=new THREE.Path();hole.absarc(x,6.75,2.15,0,2*Math.PI,true);plate.holes.push(hole);
  }
  parts.push(form(plate,1.1).translate(0,0,16.5));
  for(const y of [4.25,10.25])parts.push(foot(body(10.6,14,23.8,2.5,1.2),y,1));
 }
 return combine(parts).scale(S,S,S);
}
function railProfile(length,height,stage){
  const catalogue=aksCatalogue.rails[length],span=length-(stage==='fixed'?0:stage==='middle'?8:16);
  const web=new THREE.Shape(),x=span*S/2,y=height*S/2;
  web.moveTo(-x,-y);web.lineTo(x,-y);web.lineTo(x,y);web.lineTo(-x,y);web.closePath();
  for(const [fromFront,offset] of catalogue[stage]||[]){
    const hole=new THREE.Path();
    hole.absellipse((fromFront-length/2)*S,offset*S,4*S,2.4*S,0,2*Math.PI,true);
    web.holes.push(hole);
  }
  const plate=new THREE.ExtrudeGeometry(web,{depth:1.05*S,bevelEnabled:false,curveSegments:5});
  plate.rotateY(Math.PI/2);
  const lip=stage==='fixed'?3.0:stage==='middle'?2.65:2.2;
  return combine([plate,...[-1,1].map(side=>panelGeometry(lip,1.45,span,.24).translate((1-lip/2)*S,side*(height/2-.72)*S,0))]);
}
// The saved shelf is keyed by id. Generated part records carry shelf_id.
// A different shelf's material must never win through undefined === undefined.
const shelfKey=s=>s.id??s.shelf_id;
function surfaceVariant(item,{role,shelfId},part){
  if(part)return part.visual_variant_id??part.material.variant_id;
  switch(role){
    case 'front':return item.module_type==='blank'?item.body_variant_id:item.front_variant_id;
    case 'shelf':{
      const shelf=shelfId==null?null:item.shelves?.find(s=>shelfKey(s)===shelfId);
      return shelf?.material_variant_id??item.body_variant_id;
    }
    case 'plinth':return item.plinthMaterialId??item.body_variant_id;
    case 'back':return item.back_variant_id??item.body_variant_id;
    case 'body':return item.body_variant_id;
    default:return null;
  }
}
export class MeshFactory{
  constructor(adapter,invalidate,boardRelief=null){
    this.boardRelief=boardRelief;
    this.adapter=adapter;this.invalidate=invalidate;this.geometry=new THREE.BoxGeometry(1,1,1);
    this.plane=new THREE.PlaneGeometry(1,1);this.pool=new Map();this.materials=new Map();this.textures=new Map();
    this.applianceAssets=new ApplianceAssets(ready=>{if(this.dead)return;this.invalidate();if(ready)this.onAssetsReady?.();});
    // A tiny analytic opacity mask, not an invented wood/stone texture or HDRI.
    const size=64,bytes=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const edge=Math.min(x,y,size-1-x,size-1-y)/(size*.10),t=Math.max(0,Math.min(1,edge));
      const a=Math.round(255*t*t*(3-2*t)),i=(y*size+x)*4;bytes[i]=bytes[i+1]=bytes[i+2]=a;bytes[i+3]=255;
    }
    this.contactMap=new THREE.DataTexture(bytes,size,size,THREE.RGBAFormat);this.contactMap.minFilter=THREE.LinearFilter;this.contactMap.magFilter=THREE.LinearFilter;this.contactMap.needsUpdate=true;
    this.contactMaterials={};
    for(const [kind,opacity]of [['floor',.14],['wall',.19]])this.contactMaterials[kind]=new THREE.MeshBasicMaterial({color:'#35443b',alphaMap:this.contactMap,transparent:true,opacity,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  }
  mapSurface(material,visual){
    const rotation=visual.rotation+(visual.grain==='width'?90:0);
    const key=JSON.stringify([visual.url,visual.size,rotation]);
    const fallback=m=>{
      if(m.bumpMap===m.map)m.bumpMap=null;
      m.map=null;m.color.set(m.userData.fallbackColor);
      m.userData.visualSource=visual.color?'color':'fallback';
      m.userData.visualStatus=visual.color?'COLOR_ONLY':'MISSING_VISUAL';
      m.userData.textureFailed=true;m.needsUpdate=true;
    };
    if(!this.textures.has(key)){
      const current=()=>!this.dead&&this.textures.get(key)===tx;
      const ready=()=>{if(current())this.invalidate();};
      const fail=()=>{
        if(!current())return;
        tx.userData.failed=true;
        for(const m of this.materials.values())if(m.map===tx)fallback(m);
        this.invalidate();
      };
      // Retry the same local asset once. Keep the texture object already shared
      // by the panels so an old request cannot repaint a newly selected decor.
      const retry=()=>setTimeout(()=>{
        if(!current())return;
        new THREE.ImageLoader().load(visual.url,image=>{
          if(!current())return;
          tx.image=image;tx.needsUpdate=true;ready();
        },undefined,fail);
      },450);
      const tx=new THREE.TextureLoader().load(visual.url,ready,undefined,retry);
      tx.colorSpace=THREE.SRGBColorSpace;tx.wrapS=tx.wrapT=THREE.RepeatWrapping;
      tx.repeat.set(1000/visual.size[0],1000/visual.size[1]);
      tx.rotation=rotation*Math.PI/180;tx.anisotropy=this.maxAnisotropy||4;
      this.textures.set(key,tx);
    }
    const tx=this.textures.get(key);
    if(tx.userData.failed)fallback(material);
    else {material.map=tx;material.color.set('#ffffff');}
  }
  material(role,id,ghost=false,inspection=false){
    const data=id?this.adapter.material(id):null,visual=materialVisual(data,this.adapter.state?.displaySettings?.materialAppearance?.[id]),finish=VISUAL_FINISHES[role]||VISUAL_FINISHES.body;
    if(id&&!data&&!ghost)this.adapter.ensureVisual?.(id);
    const key=JSON.stringify([role,id||'',visual,ghost,inspection]);
    if(!this.materials.has(key)){
      const color=visual.color||(id?'#aeb2b0':finish.color);
      const glass=role==='glass'&&!ghost&&!inspection,counter=role==='counter'&&!ghost&&!inspection;
      const sheet=['body','front','back','shelf','plinth','counter'].includes(role),optics=surfaceFinish(visual,role,Boolean(id));
      const brushed=['hinge','railSteel','slideSteel','lightProfile','lightAluminium','frame'].includes(role)&&!ghost&&!inspection;
      const Material=glass||counter||brushed||sheet&&!ghost&&!inspection&&optics.clearcoat>0?THREE.MeshPhysicalMaterial:THREE.MeshStandardMaterial;
      const m=new Material({...finish,color,roughness:id?visual.roughness:finish.roughness,
        metalness:role.startsWith('pull-')||role.startsWith('sink')||['handle','frame','mirror','hinge','shelfSupport','lightProfile','lightAluminium','drawerMetal','railSteel','slideSteel'].includes(role)?finish.metalness:0,vertexColors:role==='front'||role==='counter'||glass,
        transparent:ghost||inspection||role==='glass',opacity:ghost?.36:inspection?.16:role==='glass'?.22:1,depthWrite:!ghost&&!inspection&&role!=='glass',
        side:inspection||role==='glass'||role.startsWith('sink')?THREE.DoubleSide:THREE.FrontSide});
      if(brushed){m.anisotropy=role==='frame'?.22:.4;m.anisotropyRotation=Math.PI/2;m.envMapIntensity=role==='frame'?1.05:.94;}
      if(glass){m.ior=1.5;m.specularIntensity=1;m.envMapIntensity=1.15;glassFinish(m);}
      if(sheet&&!ghost&&!inspection){if(optics.roughness!==null)m.roughness=optics.roughness;if(m.isMeshPhysicalMaterial){m.clearcoat=optics.clearcoat;m.clearcoatRoughness=optics.clearcoatRoughness;m.ior=optics.ior;}m.envMapIntensity=.9;}
      if(this.boardRelief&&sheet&&role!=='counter'&&!ghost&&!inspection&&m.roughness>=.55){
        m.bumpMap=this.boardRelief;m.bumpScale=.00018;
      }
      m.userData={visualSource:visual.source,visualStatus:visual.status,variantId:id||null,fallbackColor:color,surfaceFinish:visual.finish};
      if(visual.url&&!ghost&&!inspection)this.mapSurface(m,visual);
      // Subtle relief follows the real sheet UVs and rotation. No embossing
      // from thumbnails, solid swatches, glossy coatings or absent textures.
      if(sheet && m.map && visual.source==='texture' && m.roughness>=.55){
        m.bumpMap=m.map;
        m.bumpScale=role==='counter'?.000045:.000085;
      }
      this.materials.set(key,m);
    }
    return this.materials.get(key);
  }
  xrayOutline(mesh,enabled){
    if(enabled&&!mesh.userData.xrayOutline){
      const edges=new THREE.EdgesGeometry(mesh.geometry,32);
      const material=new THREE.LineBasicMaterial({color:'#34565c',transparent:true,opacity:.78,depthWrite:false});
      const line=new THREE.LineSegments(edges,material);line.raycast=()=>{};line.renderOrder=6;
      line.userData={ownGeometry:true,ownedMaterials:[material]};mesh.add(line);mesh.userData.xrayOutline=line;
    }
    if(mesh.userData.xrayOutline)mesh.userData.xrayOutline.visible=enabled;
  }
  updateAppearance(group,it,mode='normal'){
    if(it.modus_ms161||it.modus_partition||it.modus_pa02)return kitAppearance(this,group,mode);
    const parts=productionParts(it,this.adapter.template(it),id=>this.adapter.material(id)),byKey=new Map((parts||[]).map(p=>[p.key,p]));let changed=false;
    if(group.slidingKit)changed=kitAppearance(this,group.slidingKit,mode);
    group.traverse(m=>{
      if(m.userData.modus)return;
      if(m.userData.role==='door-pivot'){const visible=mode!=='facadesHidden';if(m.visible!==visible){m.visible=visible;changed=true;}}
      const appliance=m.userData.appliance;
      const showAppliance=mode==='normal'||mode==='xray'||mode==='facadesHidden'&&fridgeKind(appliance);
      if((m.userData.role==='appliance-slot'||m.userData.role==='dishwasher-door')&&m.visible!==showAppliance){m.visible=showAppliance;changed=true;}
      if(!m.isMesh)return;
      if(m.userData.blankEdge){
        const face=m.userData.role==='front';
        m.visible=mode!=='xray'&&!(face&&mode==='facadesHidden');
        m.material=this.material(m.userData.role,it.body_variant_id,Boolean(group.userData.ghost),face&&mode==='inspection');
        return;
      }
      if(m.userData.blankHook)return; // Edge tint belongs to the selected real panel edge, not a cabinet material.
      const role=m.userData.role,part=byKey.get(m.userData.part?.key);
      if(part)m.userData.part=part;
      const visible=appliance?showAppliance:role==='reveal'?mode==='normal'&&!it.doors_open:(role==='front'||m.userData.frontAccessory)?mode!=='facadesHidden':true;
      if(m.userData.appliance||role==='front'||role==='reveal'||m.userData.frontAccessory){if(m.visible!==visible){m.visible=visible;changed=true;}}
      if(m.userData.sharedApplianceAsset||m.userData.applianceFallback)return;
      const shell=part?part.role==='front'||part.key.startsWith('side-'):role==='front';
      const panel=(part?.type==='panel'||['body','back','front','shelf','glass','plinth','counter'].includes(role))&&!m.userData.joint&&!m.userData.article&&!m.userData.frontAccessory;
      const xray=mode==='xray'&&panel,inspection=xray||mode==='inspection'&&shell;
      this.xrayOutline(m,xray);
      const id=m.userData.glueBacking?it.blank_backing_variant_id:surfaceVariant(it,m.userData,part);
      let material=this.material(role==='leg'?'handle':role,id,Boolean(group.userData.ghost),inspection);
      if(m.userData.modusFinish)material=frameMaterial(this,material,m.userData.modusFinish,inspection||group.userData.ghost);
      if(m.userData.wallDryer){
        const {wallDryer,dryerColor}=m.userData,key=['dish-rack',wallDryer,dryerColor,material.uuid].join(':');
        if(!this.materials.has(key)){
          const finish=material.clone();finish.color.set(dryerColor);
          finish.metalness=wallDryer==='racks'?.52:.09;finish.roughness=wallDryer==='racks'?.3:.5;
          if(wallDryer==='trays'){finish.transparent=true;finish.opacity*=.68;finish.depthWrite=false;}
          this.materials.set(key,finish);
        }
        material=this.materials.get(key);
      }
      if(m.userData.wasteColor){const key='waste:'+m.userData.wasteColor+':'+Boolean(group.userData.ghost);if(!this.materials.has(key)){const plastic=material.clone();plastic.color.set(m.userData.wasteColor);plastic.roughness=.65;plastic.metalness=.1;this.materials.set(key,plastic);}material=this.materials.get(key);}
      const light=!group.userData.ghost&&!inspection&&vitrineLightSpec(it,part);
      if(light){
        const key='vitrine-lit:'+material.uuid+':'+JSON.stringify(light);
        if(!this.materials.has(key)){
          const lit=material.clone();lit.onBeforeCompile=material.onBeforeCompile;lit.customProgramCacheKey=material.customProgramCacheKey;
          this.materials.set(key,lightVitrineSurface(lit,light));
        }
        material=this.materials.get(key);
      }
      if(m.material!==material){m.material=material;changed=true;}
      m.castShadow=!group.userData.ghost&&!inspection&&!['reveal','glass','led'].includes(role);m.receiveShadow=!group.userData.ghost&&!inspection;m.renderOrder=inspection?5:0;
    });
    return changed;
  }
  pruneMaterials(roots){
    const used=new Set();for(const root of roots)root?.traverse(m=>{if(m.material)used.add(m.material);});
    if(this.materials.size>64)for(const [key,m]of this.materials){if(!used.has(m)){m.dispose();this.materials.delete(key);}if(this.materials.size<=64)break;}
    const activeTextures=new Set([...used].map(m=>m.map).filter(Boolean));
    if(this.textures.size>16)for(const [key,tx]of this.textures){
      if(!activeTextures.has(tx)){for(const [mk,m]of this.materials)if(m.map===tx&&!used.has(m)){m.dispose();this.materials.delete(mk);}tx.dispose();this.textures.delete(key);}
      if(this.textures.size<=16)break;
    }
  }
  acquire(key,create){let value=this.pool.get(key);if(!value){value={geometry:create(),refs:0};this.pool.set(key,value);}value.refs++;return value.geometry;}
  ownsGeometry(g){return g===this.geometry||g===this.plane||this.applianceAssets.ownsGeometry(g)||[...this.pool.values()].some(v=>v.geometry===g);}
  mesh(group,role,geometry,key,x,y,z,id,ghost){
    const m=new THREE.Mesh(geometry,this.material(role,id,ghost));m.position.set(x*S,y*S,z*S);
    m.castShadow=!ghost&&role!=='reveal';m.receiveShadow=!ghost;m.userData={itemId:group.userData.itemId,role,geometryKey:key};group.add(m);return m;
  }
  box(group,role,w,h,d,x,y,z,id,ghost=false,bevel,uv=null){
    if(w<=0||h<=0||d<=0)return;
    const r=bevel??(role==='front'?.85:role==='counter'?1.2:role==='body'?.45:.25);
    const key=['panel',role,w,h,d,r,uv?JSON.stringify(uv):''].join(':');
    const geometry=this.acquire(key,()=>{
      if(role==='counter'&&Math.abs(h-38)<.001)return countertopGeometry({points:[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]],radii:[.35,.65,4,.65]},h).translate(0,-h*S/2,0);
      const g=panelGeometry(w,h,d,r);
      const grainAxis=role==='front'||role==='back'||w<h&&w<d?'y':'x';
      physicalPanelUV(g,uv?.size??{x:w,y:h,z:d},uv?.axis??grainAxis,uv?.offset);
      if(role==='glass')glassVertices(g,[w,h,d]);
      // Edge occlusion lives on the actual panel sides, not lines painted over fronts.
      // It costs no extra draw calls and never enlarges the 1.5 mm production gaps.
      if(role==='front'||role==='counter'){
        const n=g.attributes.normal,colors=new Float32Array(n.count*3);
        for(let i=0;i<n.count;i++){
          const face=Math.max(0,role==='front'?n.getZ(i):n.getY(i));
          const value=role==='front'?.42+.58*face:.76+.24*face;
          colors[i*3]=colors[i*3+1]=colors[i*3+2]=value;
        }
        g.setAttribute('color',new THREE.BufferAttribute(colors,3));
      }
      return g;
    });
    return this.mesh(group,role,geometry,key,x,y,z,id,ghost);
  }
  handle(group,length,x,y,z,horizontal,ghost){
    const key='handle:'+length;
    const g=this.acquire(key,()=>combine([
      panelGeometry(9,length,9,1.2).translate(0,0,21*S),
      ...[-1,1].map(sign=>panelGeometry(8,8,18,1).translate(0,sign*(length/2-10)*S,9*S))
    ]));
    const m=this.mesh(group,'handle',g,key,x,y,z,null,ghost);if(horizontal)m.rotation.z=Math.PI/2;m.userData.visualOnly=true;m.userData.frontAccessory=true;
  }
  foot(group,x,z,height,ghost){
    const pad=Math.min(6,height/3),key='foot:'+height;const g=this.acquire(key,()=>combine([
      new THREE.CylinderGeometry(.012,.013,(height-pad)*S,10).translate(0,pad*S/2,0),
      new THREE.CylinderGeometry(.017,.017,pad*S,10).translate(0,(-height+pad)*S/2,0)
    ]));const m=this.mesh(group,'handle',g,key,x,height/2,z,null,ghost);m.userData.visualOnly=true;m.userData.role='leg';
  }
  selectedZ1Hinge(group,pivot,it,side,x,y,z,index,ghost){
    const setting=it.kitchenVitrineHinge,fit=hingeCatalogue[setting.article],sign=side==='left'?1:-1;
    for(const [piece,source] of [['body',fit.mesh],['cup',fit.mesh],['plate',setting.plate]]){
      const onDoor=piece==='cup',parent=onDoor?pivot:group,key='hinge:'+source+':'+sign+':'+piece;
      if(!hingeReady(this,source))continue;
      const geometry=this.acquire(key,()=>hingeGeometry(source,sign,piece));
      const mesh=this.mesh(parent,fit.finish==='ONS'?'frame':'shelfSupport',geometry,key,x-(onDoor?pivot.position.x/S:0),y,z-(onDoor?pivot.position.z/S:0),null,ghost);
      Object.assign(mesh.userData,{article:piece==='plate'?setting.plate:fit.sku,hingePart:piece,hingeSide:side,hingeIndex:index,frontAccessory:onDoor});
    }
  }
  vitrineHinges(group,pivot,it,side,ghost){
    // Visual CLIP top narrow-frame fittings, not drilling or manufacturer CAD.
    // Insertion heights are measured independently in the L/P FR3D donors.
    const left=side==='left',sign=left?-1:1,inward=-sign,W=it.width,D=it.depth;
    const levels=left?[230,776.1667,1322.3333,1868.5]:[231.5,777.1667,1322.8333,1868.5];
    const caseX=sign*(W/2-18),frameX=sign*(W/2-11.5),frontZ=D/2;
    const screw=(axis,x,y,z)=>{
      const g=new THREE.CylinderGeometry(3*S,3*S,1.6*S,10);
      if(axis==='x')g.rotateZ(Math.PI/2);else g.rotateX(Math.PI/2);
      return g.translate(x*S,y*S,z*S);
    };
    const add=(parent,key,create,x,y,z,index,component)=>{
      const m=this.mesh(parent,'hinge',this.acquire(key,create),key,x,y,z,null,ghost);
      Object.assign(m.userData,{visualOnly:true,visualApproximation:true,hingeIndex:index,hingeSide:side,hingeComponent:component});
      return m;
    };
    levels.forEach((sourceY,index)=>{
      // Source-specific stretch planes: corrected AQ Y1720, LIRA Y1700, others Y1770.
      const stretchY=globalThis.MF_VITRINE.info(it)?.global_elastic_planes?.find(p=>p.Axis===1)?.Pos??1770;
      const y=sourceY+(sourceY>stretchY?it.height-2000:0);
      if(it.kitchenVitrineHinge){
        this.selectedZ1Hinge(group,pivot,it,side,left?18-W/2:W/2-20,y,frontZ+2,index,ghost);return;
      }
      const mount=add(group,'vitrine-hinge:mount',()=>combine([
        panelGeometry(3,20,50,.6).translate(1.5*S,0,-36*S),
        panelGeometry(8,13,28,1).translate(7*S,0,-32*S),
        panelGeometry(8,11,29,1).translate(10*S,0,-17*S),
        screw('x',3.8,0,-20),screw('x',3.8,0,-52)
      ]),caseX,y,frontZ,index,'mount');
      mount.scale.x=inward;
      mount.userData.article='175H3100';
      mount.userData.nativeAnchorMM=[left?18:W-20,y,D+2];
      const frame=add(pivot,'vitrine-hinge:frame',()=>combine([
        panelGeometry(12,52,3,.7),
        new THREE.CylinderGeometry(3*S,3*S,16*S,10).translate(0,0,-3*S),
        screw('z',0,-19,-2.3),screw('z',0,19,-2.3)
      ]),frameX-pivot.position.x/S,y,frontZ+.5-pivot.position.z/S,index,'frame');
      frame.userData.frontAccessory=true;frame.userData.article='70T950A.TLMB';
      // Keep the visual linkage attached to both ends in the closed and open views.
      // The cabinet plate stays fixed; the slim bracket follows the black frame.
      const a=new THREE.Vector3(caseX+inward*10,y,frontZ-4);
      const b=new THREE.Vector3((frameX+inward*5)*S-pivot.position.x,y*S,(frontZ-1.5)*S-pivot.position.z)
        .applyAxisAngle(new THREE.Vector3(0,1,0),pivot.rotation.y).add(pivot.position).divideScalar(S);
      const length=a.distanceTo(b),mid=a.clone().add(b).multiplyScalar(.5);
      const link=add(group,'vitrine-hinge:link:'+length,()=>combine([-1,1].map(s=>
        panelGeometry(4,3.5,length,.6).translate(0,s*5*S,0))),mid.x,mid.y,mid.z,index,'link');
      link.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);link.userData.frontAccessory=true;
    });
  }
  vitrineShelfSupports(group,it,ghost){
    // KUBIC visual model: a compact body, removable top clip and protective pads.
    // Anchors are from FR3D; silhouettes are illustrative, not machining geometry.
    const V=globalThis.MF_VITRINE;
    V.shelves(it).forEach((centerY,shelfIndex)=>{
      for(const sign of [-1,1])for(const z of [-it.depth/2+68,it.depth/2-52]){
        const x=sign*(it.width/2-18),y=centerY-2;
        for(const [role,key,create]of [
          ['shelfSupport','kubic:body',()=>combine([
            panelGeometry(11,11,15.5,1).translate(5.5*S,-6.5*S,0),
            panelGeometry(3,8,13,.35).translate(1.5*S,2*S,0),
            panelGeometry(15.5,1.5,15.5,.35).translate(7.75*S,5.65*S,0)
          ])],
          ['supportPad','kubic:pads',()=>combine([
            panelGeometry(10,.8,13,.2).translate(6*S,-.4*S,0),
            panelGeometry(10,.8,13,.2).translate(7*S,4.4*S,0)
          ])]
        ]){
          const m=this.mesh(group,role,this.acquire(key,create),key,x,y,z,null,ghost);m.scale.x=-sign;
          Object.assign(m.userData,{visualOnly:true,visualApproximation:true,shelfIndex,shelfSupport:true,article:'1 60200 50 BA'});
        }
      }
    });
  }
  sinkFittings(group,plan,ghost){
    if(plan.stock){
      const kit=plan.kits[0].source, outer=plan.kits[0].width/2,inner=plan.clear/2;
      const paint=kit.finish==='white'?'sinkWhite':kit.finish==='grey'?'sinkGrey':'sinkSteel';
      const n=kit.length,mid=plan.origin-plan.low+(kit.gap?3:0);
      // The preview uses a simplified metal envelope. Native fittings are pinned by SHA.
      const piece=(role,w,h,d,x,y,z,fixed=false)=>{
        const i=group.children.length;
        this.box(group,role,w,h,d,x,mid+y,-9-z,null,ghost);
        for(const m of group.children.slice(i)){
          Object.assign(m.userData,{visualOnly:true,visualApproximation:true});
          if(fixed)Object.assign(m.userData,{drawerRail:true,railTravel:0,railClosedZ:m.position.z});
        }
      };
      for(const sign of [-1,1]){
        piece('sinkSteel',12,32,n-8,sign*(outer-6),33,n/2,true);
        const railY=kit.face.at(-1)-(kit.gap?3:0);
        for(const [x,start] of [[outer-22,0],[inner+15,150]]){
          const d=n-start-8;
          piece(paint,26,83.6,d,sign*x,51,start+d/2);
          piece(paint,30,4,d,sign*x,93,start+d/2);
          piece('sinkSteel',12,14,d-8,sign*x,15,start+d/2);
        }
        piece(paint,12,16,n-20,sign*(outer-15.5),railY,(n-20)/2);
        piece(paint,12,railY-70,16,sign*(outer-15.5),(railY+70)/2,n-16);
      }
      return;
    }
    if(!plan.kits.length||!meshReady(this,sinkGeometry))return;
    const unpack=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0)).buffer;
    for(const {source,x,width} of plan.kits){
      const shape=source.kind+'-'+plan.nl;
      // Each native C set includes the same outer slides as the standalone pair.
      const pieces=source.kind==='strip'||source.kind==='c'?{...sinkGeometry[shape],...sinkGeometry['rail-'+plan.nl]}:sinkGeometry[shape];
      for(const [role,[vertices,faces]] of Object.entries(pieces)){
        const key='sink:'+shape+':'+role;
        const geo=this.acquire(key,()=>{
          const g=new THREE.BufferGeometry();
          const positions=Float32Array.from(new Int16Array(unpack(vertices)),v=>v*.0001);
          g.setAttribute('position',new THREE.BufferAttribute(positions,3));
          g.setIndex(new THREE.BufferAttribute(new Uint16Array(unpack(faces)),1));
          const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();return flat;
        });
        const guide=role.startsWith('guide'),shell=role.startsWith('shell');
        const finish=shell?({white:'sinkWhite',grey:'sinkGrey',black:'sinkBlack'})[source.finish]:'sinkSteel';
        const part=this.mesh(group,finish,geo,key,x+(role.endsWith('L')?-1:1)*width/2,plan.origin-plan.low,-9,null,ghost);
        part.userData.visualOnly=true;
        if(guide)Object.assign(part.userData,{drawerRail:true,railTravel:0,railClosedZ:part.position.z});
      }
    }
  }
  buildBlank(it,ghost=false){
    const group=new THREE.Group();
    group.userData={itemId:it.item_id,ghost,visualApproximation:false};
    const W=it.width,H=it.height,D=it.depth,ax=it.blank_axis,code=blankEdgeCode(it,it.blank_edge_code||'0000');
    const ref=it.draft_execution,key=it.item_id?.split(':').at(-1);
    const spec=it.assistant_carcass?.spec;
    const sink=spec?.sinkDrawer&&['sink-base','basket-face-1'].includes(key)?sinkPlan(spec):null;
    if(sink&&key==='basket-face-1')this.sinkFittings(group,sink,ghost);
    const cut=sink&&key==='sink-base'?sink.cut:ref?.kind==='sink-u-drawer'&&key==='u-base'?ref:null;
    if(cut){
      const outline=sinkBottomOutline(W,D,cut),bottomKey=JSON.stringify(['sink-bottom',H,outline]);
      const bottom=this.acquire(bottomKey,()=>{
        const shape=new THREE.Shape(outline.map(([x,z])=>new THREE.Vector2(x*S,-z*S)));
        const geometry=new THREE.ExtrudeGeometry(shape,{depth:H*S,bevelEnabled:false}).rotateX(-Math.PI/2);
        physicalPanelUV(geometry,{x:W,y:H,z:D},'x');
        return geometry;
      });
      this.mesh(group,'body',bottom,bottomKey,0,0,0,it.body_variant_id,ghost);
      if(sink){this.position(group,it);return group;}
      const {backHeight,sideHeight,sideThickness}=sinkLegraboxDimensions;
      for(const sign of [-1,1]){
        const outer=sign*W/2,inner=ref.cutout_offset+sign*ref.cutout_width/2;
        this.box(group,'frame',sideThickness,sideHeight,D,outer+sign*(sideThickness/2-2),sideHeight/2,0,null,ghost);
        this.box(group,'body',Math.abs(outer-inner)-3,backHeight,H,(outer+inner)/2,H+backHeight/2,-D/2+H/2,it.body_variant_id,ghost);
      }
      group.userData.visualApproximation=true;
      this.position(group,it);
      return group;
    }
    if(ref?.kind==='laundry'&&['laundry-washer','laundry-dryer'].includes(key)){
      const depth=key==='laundry-washer'?(ref.washer_closed_depth??636):(ref.dryer_closed_depth??648);
      this.box(group,'whiteFoot',W,H,depth,0,H/2,D/2-depth/2,null,ghost,4);
      this.box(group,'frame',W*.31,H*.049,3,W*.24,H*.87,D/2+1.5,null,ghost,3);
      const disc=(role,radius,z)=>{
        const key=`laundry-disc:${radius}`;
        const shape=this.acquire(key,()=>new THREE.CylinderGeometry(radius*S,radius*S,5*S,40).rotateX(Math.PI/2));
        this.mesh(group,role,shape,key,0,H*.47,z,null,ghost);
      };
      disc('frame',W*.307,D/2+3);disc('pushGray',W*.253,D/2+8);
      group.userData.visualApproximation=true;
      this.position(group,it);
      return group;
    }
    if(ref?.kind==='corner-mechanism'&&key?.startsWith('titan-basket-')){
      this.box(group,'frame',W,5,D,0,2.5,0,null,ghost);
      for(const sign of [-1,1]){
        this.box(group,'frame',3,70,D,sign*(W/2-1.5),40,0,null,ghost);
        this.box(group,'frame',W-6,70,3,0,40,sign*(D/2-1.5),null,ghost);
      }
      group.userData.visualApproximation=true;
      this.position(group,it);
      return group;
    }
    buildRodMeshes(this,group,it,ghost);
    buildFittingMeshes(this,group,it,ghost);
    buildBasketMeshes(this,group,it,ghost);
    buildDryerMeshes(this,group,it,ghost);
    buildHangers(this,group,it,ghost);
    if(ax==='back'&&hangerBackShape(this,group,it,ghost)){
      this.position(group,it);
      return group;
    }
    buildDoorHardware(this,group,it,ghost);
    buildLoftHardware(this,group,it,planLoftHardware(it,this.adapter.items||[]).parts,ghost);
    const cuts=this.spacerCuts(it);
    const spans=[];
    let low=0;
    for(const [a,b,depth=60] of cuts){
      if(a>low)spans.push([low,a,D]);
      spans.push([a,b,D-depth]);low=b;
    }
    if(low<H)spans.push([low,H,D]);
    const preview=it.assistant_carcass?.spec?.front?.hinges?.[it.item_id.split(':').at(-1)]?.special;
    const glass=it.blank_shelf&&!it.blank_shelf.startsWith('board/');
    const material=glass?'glass':ax==='front'||it.item_id?.includes(':fold-return-door-')?'front':'body';
    const t=Math.min(it.blank_edge_thickness_mm??1,(it.blank_thickness_mm||18)/3);
    const tapeAxes=ax==='front'?[[0,1],[0,0],[1,0],[1,1]]:ax==='side'?[[2,1],[2,0],[1,0],[1,1]]:ax==='horizontal'?[[2,1],[2,0],[0,0],[0,1]]:[[1,0],[1,1],[0,0],[0,1]];
    const grain=grainAxis(it);
    const offset=grainOffset(it,this.adapter.items||[]);
    const widthOffset=offset?.x??(it.item_id.endsWith(':door-right')&&it.assistant_carcass?.spec?.front?.swing==='pair'?W+3:0);
    const solid=(lo,hi,taped,backing=false)=>{
      const [w,h,d]=hi.map((v,i)=>v-lo[i]),[x,y,z]=hi.map((v,i)=>(v+lo[i])/2);
      const uv={axis:grain,size:{x:W,y:H,z:D},offset:{x:x+widthOffset,y:y-H/2+(offset?.y??0),z}};
      const radius=taped?Math.min(.35,t/3):code==='0000'?(ax==='front'?.8:.45):.10;
      const m=this.box(group,material,w,h,d,x,y,z,backing?it.blank_backing_variant_id:it.body_variant_id,ghost,radius,uv);
      if(m&&it.blank_backing_variant_id&&!taped)m.userData.glueLayer=backing?'backing':'face';
      if(m&&backing)m.userData.glueBacking=true;
      if(m&&taped)Object.assign(m.userData,{blankEdge:true,visualOnly:true,edgeThicknessMm:t});
    };
    const partBox=(lo,hi,taped)=>{
      for(const [a,b] of groovedBoxes(lo,hi,it,it.blank_edge_pull)){
        if(taped||!it.blank_backing_variant_id){solid(a,b,taped);continue;}
        const axis=ax==='side'?0:1,mid=axis===1?H/2:0;
        const highFace=key==='top'||key==='right';
        const low=b.slice(),high=a.slice();low[axis]=Math.min(b[axis],mid);high[axis]=Math.max(a[axis],mid);
        if(a[axis]<mid)solid(a,low,false,highFace);
        if(b[axis]>mid)solid(high,b,false,!highFace);
      }
    };
    // Cut the display core back under its four PVC strips. Coplanar overlays
    // used to shimmer when orbiting and incorrectly darkened light-coloured PVC.
    const panelStart=group.children.length;
    if(preview&&preview.kind!=='fold'){
      const kitchen=it.assistant_carcass.spec.kitchenModel||preview.production;
      const kind=preview.kind==='glass'?'glass':preview.kind==='mirror'?(kitchen?'mirror':'frame'):
        kitchen&&preview.material==='mdf'&&preview.thickness===12?'rawMdf':'front';
      const depth=preview.thickness;
      this.box(group,kind,W,H,depth,0,H/2,(depth-D)/2,kind==='front'?it.body_variant_id:null,ghost,0);
    }else if(it.blank_front_frame&&it.blank_front_frame!=='Z1'){
      drawModusFrame(this,group,it,ghost,S);
    }else if(it.blank_front_frame==='Z1'){
      const w=W/2,rails=[[-w,0,1,0,W],[w,0,0,1,H],[w,H,-1,0,W],[-w,H,0,-1,H]];
      for(const [i,[x,y,dx,dy,length]] of rails.entries()){
        const key=['z1-rail',W,H,i].join(':');
        const geo=this.acquire(key,()=>{
          const points=loop=>loop.map(([u,z])=>new THREE.Vector2(u,z));
          const section=new THREE.Shape(points(z1.front.sectionOuterMm));
          section.holes.push(new THREE.Path(points(z1.front.sectionVoidMm)));
          const g=new THREE.ExtrudeGeometry(section,{depth:1,bevelEnabled:false});
          const vertices=g.getAttribute('position');
          // At each mitre the inner edge is inset by its distance from the outer edge.
          for(let j=0;j<vertices.count;j++){
            const u=vertices.getX(j),depth=vertices.getY(j),along=u+vertices.getZ(j)*(length-2*u);
            vertices.setXYZ(j,(x+dx*along-dy*u)*S,(y+dy*along+dx*u)*S,depth*S);
          }
          g.computeVertexNormals();return g;
        });
        this.mesh(group,'frame',geo,key,0,0,-D/2,null,ghost);
      }
      this.box(group,'glass',W-27.5,H-27.5,4,0,H/2,17.5-D/2,null,ghost,0);
    }else if(!shapedProfilePanel(this,group,it,ghost))for(const [loY,hiY,depth] of spans){
      const lo=[-W/2,loY,-D/2],hi=[W/2,hiY,depth-D/2];
      tapeAxes.forEach(([axis,high],index)=>{
        if(code[index]!=='1'||(ax==='side'&&(index===0&&depth!==D||index===2&&loY!==0||index===3&&hiY!==H)))return;
        const start=lo.slice(),end=hi.slice(),thick=Math.min(t,hi[axis]-lo[axis]);
        if(high){hi[axis]-=thick;start[axis]=hi[axis];}
        else{lo[axis]+=thick;end[axis]=lo[axis];}
        partBox(start,end,true);
      });
      partBox(lo,hi,false);
    }
    if(it.blank_machining?.length||it.blank_vent||it.blank_cutouts?.length)machineBoardMeshes(this,it,group.children.slice(panelStart),grain,offset);
    panelLightMeshes(this,group,it,ghost);
    if(it.drawer_kit){
      const {system,depth,height}=it.drawer_kit,{product,kit}=drawerKit(system,depth,height);
      if(kit?.boards&&product.box)blumBoxPreview(this,group,product,kit,W,ghost);
      else if(kit?.boards&&product.photoSource)hettichPreview(this,group,system,product,kit,W,ghost);
      else if(kit?.boards){
        const bottom=kit.boards.bottom,rear=kit.boards.rear;
        const blumC=system==='legrabox-c'||system==='legrabox-inner-c';
        const aqInner=system.startsWith('aq-inner-'),highAQ=system.startsWith('aq-inner-203');
        const sideHeight=blumC?177:aqInner?(highAQ?203:88):system==='legrabox-inner-m'?90.5:rear.y+rear.h-bottom.y-4;
        const front=-bottom.z-D/2;
        const finish=aqInner?(product.finish==='Белый'?'drawerMetal':'shelfSupport'):product.finish==='Белый'?'shelfSupport':'slideSteel';
        for(const sign of [-1,1]){
          this.box(group,finish,blumC?12.8:12,sideHeight,D,sign*(W/2+(blumC?6.4:4)),
            sideHeight/2-(blumC?13:aqInner?4:0),0,null,ghost);
          const guide=this.box(group,'railSteel',8,20,kit.length,sign*(W/2+11),-5,
            (blumC?front:D/2)-kit.length/2,null,ghost);
          Object.assign(guide.userData,{drawerRail:true,railTravel:0,railClosedZ:guide.position.z,visualOnly:true});
        }
        if(aqInner){
          const span=W+bottom.deduction;
          const part=(name,w,h,d,x,y,z)=>{
            const m=this.box(group,finish,w,h,d,x,y-bottom.y,front+z,null,ghost,1);
            Object.assign(m.userData,{lineboxPart:name,visualOnly:true});
          };
          part('front',span-43.5,100.2,12,0,59.4,-12);
          if(highAQ)part('gallery',span-56,23,13,0,179.75,-12.5);
          for(const sign of [-1,1]){
            part('holder',14,100,14,sign*(span/2-14.75),59.4,-13);
            if(highAQ)part('post',20,82,13,sign*(span/2-18),150.4,-12.5);
          }
        }else if(system==='legrabox-inner-c'||system==='legrabox-inner-m'){
          // Inner C uses a low front panel and a separate cross gallery.
          // Both cut lengths change with the opening; the end brackets do not.
          const span=W+bottom.deduction;
          const part=(name,w,h,d,x,y,z)=>{
            const m=this.box(group,finish,w,h,d,x,y-bottom.y,front+z,null,ghost,1);
            Object.assign(m.userData,{legraboxPart:name,visualOnly:true});
          };
          part('front',span-126,98.33,11.94,0,blumC?52.04:52.98,-6.97);
          if(blumC)part('gallery',span-90,16.8,11.6,0,180.65,-6.8);
          for(const sign of [-1,1]){
            part('holder',45.5,98.33,12,sign*(span/2-40.25),52.04,-7);
            if(blumC)part('post',27.5,88,12,sign*(span/2-31.25),145.2,-7);
          }
        }else if(product.inside)this.box(group,finish,W,sideHeight,12,0,sideHeight/2,D/2+2,null,ghost);
      }
    }
    if(it.item_id.endsWith(':tall-cargo-face')){
      const s=it.assistant_carcass.spec,bay=cargoLayout(s),start=bay.lower-1.5;
      const span=s.width-53,depth=Math.min(s.depth-55,480),cx=cargoCenterOffset(s);
      this.box(group,'slideSteel',25,bay.height-70,16,cx,start+bay.height/2,-depth+3,null,ghost);
      for(let shelf=0;shelf<6;shelf++){
        const y=start+86+shelf*(bay.height-170)/6;
        this.box(group,'slideSteel',span,4,depth,cx,y,-depth/2-9,null,ghost);
        for(const sign of [-1,1])this.box(group,'slideSteel',4,28,depth,cx+sign*(span/2-2),y+14,-depth/2-9,null,ghost);
      }
    }
    const drawerSide=/:drawer-\d+-\d+-side-(left|right)$/.exec(it.item_id);
    const opening=primeBank(it),pushDrawer=opening==='push';
    if(opening&&drawerSide){
      const article=primeDrawerProducts[opening][D+10]?.article,sign=drawerSide[1]==='left'?1:-1;
      for(const [index,chunk] of (article&&meshReady(this,primeDrawerMeshes)?primeDrawerMeshes[article]??[]:[]).entries()){
        const [plastic,travel,vertices,indices]=chunk,key='prime-drawer:'+article+':'+index;
        const geometry=this.acquire(key,()=>{
          const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
          const g=new THREE.BufferGeometry();
          g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(new Int16Array(decode(vertices)),v=>v*S/10),3));
          g.setIndex(new THREE.BufferAttribute(new Uint16Array(decode(indices)),1));g.computeVertexNormals();return g;
        });
        const m=this.mesh(group,plastic?'shelfSupport':'railSteel',geometry,key,-sign*15.5,pushDrawer?-20:-17,D/2-(pushDrawer?4:0),null,ghost);
        m.scale.x=sign;Object.assign(m.userData,{drawerRail:true,railTravel:travel,railClosedZ:m.position.z,visualOnly:true,article});
      }
    }else if(pushDrawer&&it.item_id.endsWith('-bottom')){
      const sync=this.box(group,'railSteel',W+49-206,6,6,0,-25,D/2-220.9,null,ghost);
      Object.assign(sync.userData,{drawerRail:true,railTravel:0,railClosedZ:sync.position.z,visualOnly:true,article:'114679'});
    }else if(it.assistant_carcass?.spec?.drawerBanks&&drawerSide&&aksCatalogue.rails[D]){
      const sign=drawerSide[1]==='left'?-1:1;
      for(const [stage,height,inset,travel,role] of [['fixed',45,11.9,0,'railSteel'],['middle',32,7.2,.5,'slideSteel'],['moving',19,2.6,1,'railSteel']]){
        const key='aks-profile:'+D+':'+stage;
        const geometry=this.acquire(key,()=>railProfile(D,height,stage));
        const m=this.mesh(group,role,geometry,key,sign*(W/2+inset),40,0,null,ghost);
        m.scale.x=sign;Object.assign(m.userData,{drawerRail:true,railTravel:travel,visualOnly:true});
      }
    }
    for(const hinge of this.visibleDoorHinges(it)){
      const sample=hinge.previewApplication;
      if(sample==='fold-joint'){
        const sign=hinge.door_side==='left'?1:-1,host=hinge.host_blank_id===it.item_id;
        const at=localPoint({x:hinge.position.x-it.x,z:hinge.position.z-it.z},it.rotation);
        for(const part of host?['plate']:['body','cup']){
          const src=host?'173L6100':'fold',key='hinge:fold:'+sign+':'+part;
          if(!hingeReady(this,src))continue;
          const geo=this.acquire(key,()=>hingeGeometry(src,sign,part).rotateX(Math.PI));
          const mesh=this.mesh(group,'shelfSupport',geo,key,at.x,hinge.position.y-it.elevation_mm,at.z+(host?0:11.5),null,ghost);
          Object.assign(mesh.userData,{article:host?'173L6100':'79T8500',hingePart:part});
        }
        continue;
      }
      if(hinge.factory){
        const host=hinge.host_blank_id===it.item_id,cap=['MF 10','MF 20'].includes(hinge.factory);
        const at=localPoint({x:hinge.position.x-it.x,z:hinge.position.z-it.z},it.rotation);
        const side=hinge.door_side==='left'?1:-1,ten=hinge.factory==='MF 10';
        const w=cap?(ten?108:57.5):12,h=cap?(ten?12:10):36,d=host?(cap?(ten?47:42):35):8;
        const m=this.box(group,'shelfSupport',w,h,d,at.x+(cap?0:side*(host?-6:4)),hinge.position.y-it.elevation_mm,at.z+(host?-d/2:d/2),null,ghost,1);
        Object.assign(m.userData,{article:hinge.article,hingePart:host?'body':'leaf'});
        continue;
      }
      const mounted=hingeCatalogue[hinge.article];
      if(mounted?.mounts){
        const at=localPoint({x:hinge.position.x-it.x,z:hinge.position.z-it.z},it.rotation);
        const dir=hinge.door_side==='left'?1:-1,host=hinge.host_blank_id===it.item_id;
        const y=hinge.position.y-it.elevation_mm;
        const part=(w,h,d,x,z)=>{
          const m=this.box(group,'shelfSupport',w,h,d,at.x+dir*x,y,at.z+z,null,ghost,1);
          Object.assign(m.userData,{article:hinge.article,hingePart:host?'body':'cup'});
        };
        if(host){
          part(4,mounted.mountPlate?16:42,mounted.mountPlate?48:18,2,-37);
          part(12,16,61,9,-33);
        }else{
          part(18,Math.ceil(mounted.bounds[1])-2,2,mounted.cupFromHostMm+6,-1);
          const key='mf-hinge-cup-35';
          const geo=this.acquire(key,()=>new THREE.CylinderGeometry(17.5*S,17.5*S,4*S,32).rotateX(Math.PI/2));
          const m=this.mesh(group,'shelfSupport',geo,key,at.x+dir*mounted.cupFromHostMm,y,at.z-2,null,ghost);
          Object.assign(m.userData,{article:hinge.article,hingePart:'cup'});
        }
        continue;
      }
      const side=hinge.door_side==='left'?1:-1,asset=sample&&sample!=='fold'?sample:hingeCatalogue[hinge.hinge_variant??hinge.article].mesh;
      const onHost=hinge.host_blank_id===it.item_id;
      const plate=hinge.plate_sku&&blumPlates.find(p=>p.sku===hinge.plate_sku&&p.finish===hinge.finish),plateMesh=plate?.mesh;
      const parts=plate?.onGlass?(onHost?[['body',asset]]:[['cup',plateMesh]]):onHost&&hinge.plate_sku?[['body',asset],['plate',plateMesh||hinge.plate_sku]]:[[onHost?'body':'cup',asset]];
      const at=localPoint({x:hinge.position.x-it.x,z:hinge.position.z-it.z},it.rotation);
      for(const [part,source] of parts){
        const key='hinge:'+source+':'+side+':'+part;
        if(!hingeReady(this,source))continue;
        const geometry=this.acquire(key,()=>hingeGeometry(source,side,part));
        const frame=frameInfo(it.assistant_carcass?.spec?.front?.hinges?.[hinge.joined_panel_id?.split(':').at(-1)]?.modusFrame);
        const half=hingeCatalogue[hinge.hinge_variant]?.kind==='half';
        const shift=part==='plate'?0:side*(frame?frame.seat-16.5-(half?.5:0):plate?.height??0);
        const mesh=this.mesh(group,hinge.finish==='ONS'?'frame':'shelfSupport',geometry,key,at.x+shift,hinge.position.y-it.elevation_mm,at.z,null,ghost);
        Object.assign(mesh.userData,{article:part==='plate'||plate?.onGlass&&!onHost?hinge.plate_sku:sample==='thin'?'71B453T':['glass','mirror'].includes(sample)?'71B4500C':hinge.article,hingePart:part});
      }
    }
    for(const push of this.visiblePushes(it)){
      const at=localPoint({x:push.position.x-it.x,z:push.position.z-it.z},it.rotation);
      const y=push.position.y-it.elevation_mm,dir=push.wardrobe_push_mount==='top'?1:-1;
      if(push.push_part){
        const product=pushProducts[push.article],part=push.push_gap_mm===3?'bodyAt3':push.push_part;
        const key=['aks-tip',push.article,push.push_install,part,push.wardrobe_push_mount].join(':');
        const geo=this.acquire(key,()=>{
          const [vertices,indices]=pushMeshes[push.article+'-'+push.push_install][part];
          const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
          const g=new THREE.BufferGeometry();
          g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(new Int16Array(bytes(vertices)),v=>v*S/10),3));
          g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(indices)),1));
          g.rotateY(Math.PI/2);g.rotateZ(pushRoll[push.wardrobe_push_mount]*Math.PI/180);g.computeVertexNormals();return g;
        });
        const metal=part==='catch'||product.series==='metal',role=metal?'hinge':({'белый':'pushPlastic','серый':'pushGray','черный':'pushBlack'})[product.color];
        const mesh=this.mesh(group,role,geo,key,at.x,y,at.z,null,ghost);
        Object.assign(mesh.userData,{article:push.article,pushPart:push.push_part,frontAccessory:part==='catch'});
      }else if(push.joined_panel_id===it.item_id){
        const catchPlate=this.box(group,'hinge',20,20,1,at.x,y+dir*11.5,at.z-.5,null,ghost,.4);
        Object.assign(catchPlate.userData,{article:'09.0021',frontAccessory:true});
      }else{
        const key='aq:09.0020:'+dir;
        const adapter=this.acquire(key,()=>{
          const shape=new THREE.Shape();
          shape.moveTo(3*S,0);shape.lineTo(83*S,0);shape.lineTo(83*S,5.13*S);
          shape.lineTo(79*S,13*S);shape.quadraticCurveTo(62*S,15*S,45.51*S,15*S);
          shape.lineTo(3*S,15*S);shape.closePath();
          const g=new THREE.ExtrudeGeometry(shape,{depth:15*S,bevelEnabled:false});
          g.translate(0,0,-7.58*S);g.rotateY(Math.PI/2);if(dir<0)g.rotateZ(Math.PI);return g;
        });
        this.mesh(group,'pushPlastic',adapter,key,at.x,y,at.z,null,ghost).userData.article='09.0020';
        const tipKey='aq:09.0019',tip=this.acquire(tipKey,()=>new THREE.CylinderGeometry(3.6*S,3.6*S,2*S,20).rotateX(Math.PI/2));
        this.mesh(group,'hinge',tip,tipKey,at.x,y+dir*7.5,at.z-2,null,ghost).userData.article='09.0019';
      }
    }
    for(const foot of panelFeet(it,this.adapter.items||[])){
      const decor=decorFoot(it.assistant_carcass.spec);
      const leg=foot.centre?centralFoot(decor.height):decor??plinthFoot(it.assistant_carcass.spec);
      if(leg){
       const asset=leg.mesh??(leg.socket?leg.file.slice(0,-5):leg.article);
       const key='plinth-foot:'+asset;
       const geometry=this.acquire(key,()=>{
        const bytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0)).buffer;
        const [positions,indices]=decorMeshes[asset]??meshes[asset];
        const v=Float32Array.from(new Int16Array(bytes(positions)),n=>n*S/10);
        const shape=new THREE.BufferGeometry();
        shape.setAttribute('position',new THREE.BufferAttribute(v,3));
        shape.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(indices)),1));
        shape.rotateX(Math.PI/2);shape.computeVertexNormals();return shape;
       });
       const role=({'брашированное золото':'goldFoot','матовый хром':'chromeFoot','чёрный хром':'darkChromeFoot'})[leg.finish]??(leg.white?'whiteFoot':'regulator');
       const model=this.mesh(group,role,geometry,key,foot.x,0,foot.z,null,ghost);
       model.rotation.y=-(foot.yaw||0)*Math.PI/180;model.userData.article=leg.article;
        if(foot.cornerPlinth)model.userData.cornerPlinth=true;
       continue;
      }
      const key='regulator:118779';
      const geometry=this.acquire(key,()=>combine([
       new THREE.CylinderGeometry(10*S,10*S,10*S,12).translate(0,-5*S,0),
       new THREE.CylinderGeometry(3*S,3*S,8*S,12).translate(0,4*S,0)
      ]));
      this.mesh(group,'regulator',geometry,key,foot.x,0,foot.z,null,ghost).userData.article='118779';
    }
    for(const [axis,x,y,z] of drawerCamSeats(it,this.adapter.items||[])){
      const key='drawer-cam:'+axis;
      const geometry=this.acquire(key,()=>{
        const g=new THREE.CylinderGeometry(7.5*S,7.5*S,13*S,20);
        if(axis==='x')g.rotateZ(Math.PI/2);
        if(axis==='z')g.rotateX(Math.PI/2);
        return g;
      });
      this.mesh(group,'shelfSupport',geometry,key,x,y,z,null,ghost).userData.joint='cam';
    }
    if(ductJointPanel(it)){
      const members=(this.adapter.items??[]).filter(p=>p.assistant_carcass?.group_id===it.assistant_carcass.group_id);
      for(const screw of ductJoints(members,false)){
        if(screw.joined_panel_id!==it.item_id)continue;
        const t=members.find(p=>p.item_id===screw.host_blank_id).blank_thickness_mm;
        const at=localPoint({x:screw.position.x-it.x,z:screw.position.z-it.z},it.rotation);
        if(screw.joint_part==='magnet'){
          for(const role of ['pushPlastic','frame','railSteel']){
            const tag='duct:38440:'+role;
            const m=this.mesh(group,role,this.acquire(tag,()=>catchGeometry(role)),tag,at.x,screw.position.y-it.elevation_mm,at.z,null,ghost);
            if(screw.joint_roll_deg===180)m.rotation.z=Math.PI;
            m.userData.article='38440';m.userData.joint=role==='pushPlastic'?'magnet':'magnet-detail';
          }
          continue;
        }
        if(screw.joint_part==='cam'){
          const roll=screw.joint_roll_deg,vertical=Math.abs(roll)===90,sign=roll===-90||roll===180?-1:1;
          const normal=(screw.rotation===it.rotation?1:-1)*sign,face=screw.joint_back_face;
          const tag='duct:cam-'+[roll,normal,!!face].join(':');
          const geometry=this.acquire(tag,()=>{
            const rod=new THREE.CylinderGeometry(3*S,3*S,46*S,16);
            const cup=new THREE.CylinderGeometry(7.5*S,7.5*S,13*S,28);
            if(!vertical)rod.rotateZ(Math.PI/2);
            if(face)cup.rotateX(Math.PI/2);else cup.rotateZ(Math.PI/2);
            const dx=vertical?0:S*sign,dy=vertical?S*sign:0;
            return combine([rod.translate(11*dx,11*dy,0),cup.translate(34*dx+(face?0:2.5*S*normal),34*dy,face?-2.5*S:0)]);
          });
          this.mesh(group,'shelfSupport',geometry,tag,at.x,screw.position.y-it.elevation_mm,at.z,null,ghost).userData.joint='cam';
          continue;
        }
        const key='duct:confirmat-'+t;
        const geometry=this.acquire(key,()=>combine([
          new THREE.CylinderGeometry(3.5*S,3.5*S,50*S,16).rotateZ(Math.PI/2).translate((25-t)*S,0,0),
          new THREE.CylinderGeometry(5*S,5*S,1.5*S,20).rotateZ(Math.PI/2).translate(-t*S,0,0)
        ]));
        const bolt=this.mesh(group,'shelfSupport',geometry,key,at.x,screw.position.y-it.elevation_mm,at.z,null,ghost);
        bolt.rotation.z=screw.joint_roll_deg?screw.joint_roll_deg*Math.PI/180:(screw.rotation===it.rotation?0:Math.PI);
        bolt.userData.joint='confirmat';
      }
    }
    const cornerScrews=cornerPanelJoints(it,id=>this.adapter.items?.find(p=>p.item_id===id),false);
    for(const screw of cornerScrews??[]){
      const at=localPoint({x:screw.position.x-it.x,z:screw.position.z-it.z},it.rotation);
      const paired=screw.aks_kind==='face',key=paired?'corner:screw-5x30':'corner:confirmat-7x50';
      const geometry=this.acquire(key,()=>combine(paired?[
        new THREE.CylinderGeometry(2.5*S,2.5*S,30*S,12).rotateX(Math.PI/2).translate(0,0,15*S),
        new THREE.CylinderGeometry(4.5*S,4.5*S,1.5*S,16).rotateX(Math.PI/2).translate(0,0,.75*S)
      ]:[
        new THREE.CylinderGeometry(3.5*S,3.5*S,50*S,16).rotateZ(Math.PI/2).translate(7*S,0,0),
        new THREE.CylinderGeometry(5*S,5*S,1.5*S,20).rotateZ(Math.PI/2).translate(-18*S,0,0)
      ]));
      const mesh=this.mesh(group,'shelfSupport',geometry,key,at.x,screw.position.y-it.elevation_mm,at.z,null,ghost);
      mesh.rotation.y=-((screw.rotation-(it.rotation??0))*Math.PI/180);
      mesh.userData.joint=paired?'screw':'confirmat';
      if(paired)mesh.userData.article=screw.article;
    }
    for(const {kind,y} of kitchenPostRows(it)){
      const cam=kind==='cam',key='kitchen-post:'+kind;
      const shape=this.acquire(key,()=>cam?new THREE.CylinderGeometry(7.5*S,7.5*S,13*S,20).rotateZ(Math.PI/2):
        new THREE.CylinderGeometry(4*S,4*S,35*S,20).rotateX(Math.PI/2));
      const x=cam?(it.kitchen_trim.side==='right'?2.5:-2.5):0;
      this.mesh(group,cam?'shelfSupport':'body',shape,key,x,y,D/2-(cam?34:5),null,ghost).userData.joint=kind;
    }
    for(const {kind,x,y,dx,dy} of backRows(it)){
      const cam=kind==='cam',key='back:'+kind+(cam?'':dx?'X':'Y');
      const geometry=this.acquire(key,()=>{
        const g=new THREE.CylinderGeometry((cam?7.5:4)*S,(cam?7.5:4)*S,(cam?13:35)*S,20);
        return cam?g.rotateX(Math.PI/2):dx?g.rotateZ(Math.PI/2):g;
      });
      const inset=cam?34:5;
      this.mesh(group,cam?'shelfSupport':'body',geometry,key,x+dx*inset,y+dy*inset,-D/2+(cam?6.4:9),null,ghost).userData.joint=kind;
    }
    for(const end of dividerEnds(it)){
      const base=end.level==='bottom'?0:H,inward=end.roll/90;
      const host=this.adapter.items?.find(p=>p.item_id===end.hostId);
      const {rows,x,camSide}=dividerJointRows(it,host,end);
      for(const row of rows){
        const cam=row.kind==='cam',screw=row.kind==='confirmat';
        const key='divider:'+row.kind,radius=cam?7.5:screw?3.5:4,length=cam?13:screw?50:35;
        const geo=this.acquire(key,()=>{
          const g=new THREE.CylinderGeometry(radius*S,radius*S,length*S,20);
          return cam?g.rotateZ(Math.PI/2):g;
        });
        const m=this.mesh(group,row.kind==='dowel'?'body':'shelfSupport',geo,key,cam?camSide*(W/2-6.4):x,
          base+inward*(cam?34:screw?7:5),row.z,null,ghost);
        m.userData.joint=row.kind;
        if(screw){
          const head=this.acquire('divider:head',()=>new THREE.CylinderGeometry(5*S,5*S,1.5*S,16));
          this.mesh(group,'shelfSupport',head,'divider:head',0,base-inward*(host?.height??W),row.z,null,ghost);
        }
      }
    }
    const shelfScheme=fixedShelfScheme(it);
    if(shelfScheme||it.assistant_carcass?.spec.joints)for(const sign of [-1,1])for(const row of horizontalRows(it,this.adapter.items?.find(p=>p.item_id===it.blank_binding?.[sign<0?'left_id':'right_id']),sign<0?'left':'right',this.adapter.items??[])){
      const x=sign*W/2;
      if(row.kind==='cam'){
        const key='joint:cam-cup';
        const cup=this.mesh(group,'shelfSupport',this.acquire(key,()=>new THREE.CylinderGeometry(7.5*S,7.5*S,13*S,20)),key,x-sign*34,6.4,row.z,null,ghost);
        cup.userData.joint='cam';this.box(group,'reveal',8,.3,1.2,x-sign*34,-.16,row.z,null,ghost);
      }else{
        const isScrew=row.kind==='confirmat',radius=isScrew?3.5:4,length=isScrew?50:35;
        const key='joint:'+row.kind;
        const g=this.acquire(key,()=>new THREE.CylinderGeometry(radius*S,radius*S,length*S,12).rotateZ(Math.PI/2));
        const mesh=this.mesh(group,isScrew?'shelfSupport':'body',g,key,x-sign*(isScrew?7:5),9,row.z,null,ghost);
        mesh.userData.joint=row.kind;
        if(isScrew){
          const head=this.acquire('joint:head',()=>new THREE.CylinderGeometry(5*S,5*S,1.5*S,16).rotateZ(Math.PI/2));
          this.mesh(group,'shelfSupport',head,'joint:head',x+sign*18,9,row.z,null,ghost);
        }
      }
    }
    for(const h of shelfSupportPlan(it,this.adapter.items||[]).parts){
      if(it.blank_shelf && !it.blank_shelf.startsWith('board/'))continue;
      const article=it.blank_shelf?.split('/')[1]??'95388';
      if(article!=='95388'&&article!=='134762'){
        const key='board-support:'+article;
        const geometry=this.acquire(key,()=>{
          if(article==='70245'||article==='60714')return combine([
            new THREE.BoxGeometry(9*S,3*S,13.5*S).translate(0,-1.5*S,6.75*S),
            new THREE.CylinderGeometry(2.5*S,2.5*S,10*S,12).rotateX(Math.PI/2).translate(0,-2*S,-5*S)
          ]);
          const casper=article==='134286',width=casper?26:14,depth=casper?13:16;
          return combine([new THREE.BoxGeometry(width*S,8*S,depth*S).translate(width*S/2,0,0),
            new THREE.CylinderGeometry(2.5*S,2.5*S,10*S,12).rotateZ(Math.PI/2).translate(-5*S,0,0)]);
        });
        const hidden=['134286','134763'].includes(article);
        const mesh=this.mesh(group,'shelfSupport',geometry,key,h.x,hidden?H/2:h.y,h.z,null,ghost);
        mesh.rotation.y=-h.rotation*Math.PI/180;mesh.userData.article=article;continue;
      }
      const mysti=article==='134762',key=mysti?'mysti:134762':'sekura:95388',geometry=this.acquire(key,()=>{
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(mysti?mystiVertices:supportVertices,3));g.setIndex(mysti?mystiIndices:supportIndices);
        const surface=g.toNonIndexed();g.dispose();surface.computeVertexNormals();return surface.scale(S,S,S);
      });
      const mesh=this.mesh(group,'shelfSupport',geometry,key,h.x,h.y,h.z,null,ghost);
      mesh.rotation.y=-h.rotation*Math.PI/180;mesh.userData.article=article;
    }
    for(let i=0;i<(it.blank_hook?(it.blank_hook.count??1):0);i++){
      const h=hookPlacement(it,i), key='hook:68416';
      const geometry=this.acquire(key,()=>{
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(hookVertices,3));g.setIndex(hookIndices);
        const surface=g.toNonIndexed();g.dispose();surface.computeVertexNormals();return surface.scale(S,S,S);
      });
      const m=this.mesh(group,'handle',geometry,key,h.x,h.y,h.z,null,ghost);
      const brass=m.material.clone();brass.color.set('#927348');brass.metalness=.62;brass.roughness=.52;
      m.material=brass;m.userData.ownedMaterials=[brass];m.userData.blankHook=true;
      m.rotation.y=-h.rotation*Math.PI/180;
    }
    addKitchenMachine(this,group,it,ghost);
    this.addApplianceSlots(group,applianceLayout(it,null),D,ghost);
    this.position(group,it);
    return group;
  }
  build(it,ghost=false){
    this.buildingId=it.item_id;
    try{return this.buildItem(it,ghost);}
    finally{this.buildingId=null;}
  }
  buildItem(it,ghost){
    if(it.blum_case)return buildCase(this,it,ghost);
    if(it.modus_pa02)return buildPA02(this,it,ghost);
    if(it.modus_partition)return buildPartition(this,it,ghost);
    if(it.modus_ms161)return buildKit(this,it,ghost);
    if(it.module_type==='blank'){
      const host=this.buildBlank(it,ghost),kit=cabinetKit(it);
      if(kit){
        const doors=buildKit(this,kit,ghost);
        // The roof already carries the cabinet translation and rotation.
        doors.position.set(0,-kit.height*S,(it.depth/2-40)*S);
        doors.rotation.y=0;
        host.slidingKit=doors;
        host.add(doors);
      }
      return host;
    }
    const group=new THREE.Group();group.userData={itemId:it.item_id,ghost,visualApproximation:false};
    const {width:W,height:H,depth:D}=it,t=18,base=heights(it).base_height,bodyH=H-base;
    group.userData.heights=heights(it);
    const body=it.body_variant_id,front=it.front_variant_id,template=this.adapter.template(it),production=template?.production||null,cells=facadeCells(it,template);
    group.userData.visualApproximation=Boolean(it.bazis_id&&!production);
    const parts=productionParts(it,template,id=>this.adapter.material(id));
    if(parts){
      for(const part of parts.filter(p=>(p.role!=='front'||p.fixed)&&!p.facade_component)){
        const d=part.size,c=part.position,m=part.native_polygon?this.nativePolygon(group,part,ghost):part.contour_yz?this.contourPanel(group,part,ghost):this.box(group,part.optical_material||part.role,d.x,d.y,d.z,c.x,c.y,c.z,part.visual_variant_id??part.material.variant_id,ghost);
        if(part.panel_machining){
          const origin=m.position.clone();
          m.position.sub(new THREE.Vector3(c.x,c.y-d.y/2,c.z).multiplyScalar(S));
          machineBoardMeshes(this,{width:d.x,height:d.y,depth:d.z,blank_axis:part.machining_axis,blank_length_mm:part.length,blank_width_mm:part.width,blank_thickness_mm:part.thickness,blank_machining:part.panel_machining},[m],part.orientation.length_axis);
          m.position.copy(origin);
        }
        m.userData.part=part;m.userData.productionPart=part.role;
        if(part.back_type)m.userData.backType=part.back_type;
        if(part.shelf_id)m.userData.shelfId=part.shelf_id;
      }
    }else{
      this.box(group,'body',t,bodyH,D,-W/2+t/2,base+bodyH/2,0,body,ghost);
      this.box(group,'body',t,bodyH,D,W/2-t/2,base+bodyH/2,0,body,ghost);
      this.box(group,'body',W-2*t,t,D,0,H-t/2,0,body,ghost);
      this.box(group,'body',W-2*t,t,D,0,base+t/2,0,body,ghost);
      if(!it.bazis_id)this.box(group,'back',W-2*t,bodyH-2*t,4,0,base+bodyH/2,-D/2+2,it.back_variant_id??body,ghost);
      for(const shelf of it.shelves||[]){
        if(shelf.enabled===false)continue;
        const wardrobe=it.module_type==='wardrobe',inset=wardrobe?1:shelf.depth_clearance;
        const m=this.box(group,'shelf',W-shelf.width_clearance,shelf.thickness,D-inset,0,base+shelf.offset_mm,(wardrobe?-1:1)*inset/2,shelf.material_variant_id||body,ghost);if(m)m.userData.shelfId=shelfKey(shelf);
      }
    }

    if(!isKitchenModule(it)&&it.base==='plinth'&&base>2){
      const id=it.plinthMaterialId??body;
      this.box(group,'plinth',W,base-2,18,0,base/2,D/2-60,id,ghost);
      for(const sign of[-1,1])this.box(group,'plinth',18,base-2,D-100,sign*(W/2-9),base/2,-10,id,ghost);
    }
    const legs=kitchenLegs(it);
    if(legs)for(const leg of legs){this.foot(group,leg.position.x,leg.position.z,leg.height,ghost);group.children.at(-1).userData.hardware=leg;}
    else if(base>0){
      const edge=W/2-(it.module_type==='base_cabinet'?KITCHEN_FOOT_SIDE_MM:45);
      for(const x of[-edge,edge])for(const z of[-D/2+45,D/2-95])this.foot(group,x,z,base,ghost);
    }
    if(!it.bazis_id&&it.layout==='niche'){
      const ratio=template?.front?.nicheRatio||.35,y=base+bodyH*(1-ratio);
      const inset=it.module_type==='wardrobe'?1:8;
      this.box(group,'body',W-2*t,t,D-inset,0,y-t/2,-inset/2,body,ghost);
    }
    // A solid gap-shading panel would hide the real back and shelf behind open doors.
    if(cells.length&&!production?.wall_special&&production?.tall?.execution!=='gola'&&!production?.dishwasher&&!production?.cargo&&!production?.gola&&!production?.metal_drawers&&!production?.vitrine&&!production?.corner&&production?.tall?.family!=='appliance'&&!(production?.doors?.length&&it.doors_open)){
      const lo=Math.min(...cells.map(f=>f.cy-f.h/2)),hi=Math.max(...cells.map(f=>f.cy+f.h/2));
      const reveal=this.box(group,'reveal',W-2*t,hi-lo,1,0,(lo+hi)/2,D/2-1,null,ghost,0);
      reveal.userData.visualOnly=true;reveal.raycast=()=>{};
    }

    const fronts=parts?.filter(p=>p.role==='front'&&!p.fixed);let doorIndex=0;
    for(const f of production?.wall_special||production?.vitrine?[]:cells){
      const drawer=f.kind==='drawer',part=fronts?.[doorIndex++],hasPivot=Boolean(part?.pivot)&&!drawer;
      const spec=hasPivot?{side:part.hinge_side,open_angle:Number.isFinite(part.open_angle)?part.open_angle:105}:null;
      let parent=group,px=f.cx,pz=part?.position.z??D/2+11,handleZ=pz+9;
      if(hasPivot){
        const hingeX=part.pivot.x,pivot=new THREE.Group();
        pivot.userData={itemId:it.item_id,role:'door-pivot',visualOnly:true,hingeSide:spec.side};
        pivot.position.set(hingeX*S,part.pivot.y*S,part.pivot.z*S);
        if(it.doors_open&&spec.side==='up')pivot.rotation.x=-spec.open_angle*Math.PI/180;
        else if(it.doors_open)pivot.rotation.y=(spec.side==='left'?-1:1)*spec.open_angle*Math.PI/180;
        group.add(pivot);parent=pivot;px=part.position.x-hingeX;pz=0;handleZ=part.thickness/2;
      }
      const panel=this.box(parent,'front',f.w,f.h,part?.thickness??18,px,f.cy-(hasPivot?part.pivot.y:0),pz,part?.material.variant_id??front,ghost);panel.userData.facade={...f};
      if(part){panel.userData.part=part;if(spec)panel.userData.hingeSide=spec.side;}
      if(it.kitchenFilling?.pull){
        const face={width:f.w,height:f.h,depth:part?.thickness??18},pull=kitchenPullPlacement(face,drawerPullSetting(it.kitchenFilling.pull));
        addFacadePull(this,parent,face,pull,ghost,{x:px,y:f.cy-f.h/2,z:pz});
      }else{
        const grip=nativePullPose(it,production,f,spec?.side,cells);
        if(grip)this.handle(parent,grip.length,grip.x-(hasPivot?part.pivot.x:0),grip.y-(hasPivot?part.pivot.y:0),handleZ,grip.horizontal,ghost);
      }
    }
    if(production?.tall?.execution==='gola'||production?.cargo||production?.gola||production?.dishwasher)for(const profile of production.tall?.execution==='gola'?globalThis.MF_FURNITURE_CORE.tallGolaProfiles(it):production.cargo?globalThis.MF_CARGO.profiles(it):production.dishwasher?globalThis.MF_ACCESSORIES.profiles(it):globalThis.MF_GOLA.profiles(it)){
      const mesh=this.contourPanel(group,{...profile,role:'lightProfile',position:{x:profile.x+profile.length/2},size:{x:profile.length},material:{}},ghost);
      mesh.userData.visualOnly=true;mesh.userData.golaProfile=profile.name;
    }
    if(production?.metal_drawers)for(const part of globalThis.MF_DRAWERS.metalParts(it,production)){
      const d=part.size,c=part.position,m=this.box(group,'drawerMetal',d.x,d.y,d.z,c.x,c.y,c.z,null,ghost);
      m.userData.visualOnly=true;m.userData.drawerMetal=true;m.userData.drawerIndex=part.drawer_index;
    }
    if(production?.cargo&&!production.cargo.waste){
      const b=globalThis.MF_CARGO.basket(it),pieces=[];
      const add=(x,y,z,w,h,d)=>pieces.push({x,y,z,w,h,d});
      // Two inspection baskets, contained in the selected donor's measured envelope.
      for(const level of [0,b.height-100]){
        add(b.x,b.y+level+3,b.z,b.width-12,3,b.depth-16);
        for(const sign of [-1,1]){
          add(b.x+sign*(b.width/2-4),b.y+level+50,b.z,3,3,b.depth-8);
          add(b.x,b.y+level+50,b.z+sign*(b.depth/2-4),b.width-8,3,3);
          for(const end of [-1,1])add(b.x+sign*(b.width/2-4),b.y+level+26,b.z+end*(b.depth/2-4),3,50,3);
        }
      }
      for(const end of [-1,1])add(b.x,b.y+b.height/2,b.z+end*(b.depth/2-4),5,b.height,5);
      for(const p of pieces){
        const mesh=this.box(group,'drawerMetal',p.w,p.h,p.d,p.x,p.y,p.z,null,ghost);
        mesh.material=mesh.material.clone();mesh.material.color.set(production.cargo.brand==='norwing'?'#b7bdc2':'#555b5d');
        Object.assign(mesh.userData,{visualOnly:true,cargoBasket:true,drawerIndex:1});
      }
    }
    if(production?.cargo?.waste){
      const b=globalThis.MF_CARGO.basket(it),k=globalThis.MF_CARGO.kit(it),h=b.height-35,w=b.width-34,depth=b.depth-35;
      const add=(ww,hh,dd,x,y,z,color='#4a4d50')=>{const m=this.box(group,'drawerMetal',ww,hh,dd,x,y,z,null,ghost,2);Object.assign(m.userData,{visualOnly:true,cargoBasket:true,wasteBin:true,wasteColor:color,drawerIndex:1});return m;};
      add(b.width-4,24,b.depth,b.x,b.y+12,b.z);
      for(const side of [-1,1])add(12,32,b.depth,b.x+side*(b.width/2-6),b.y+24,b.z,'#767b80');
      const split=k.width===350?.38:.5;
      for(const [start,portion]of [[0,split],[split,1-split]]){const d=depth*portion-8,z=b.z-depth/2+depth*(start+portion/2),cy=b.y+32+h/2;
        add(w,4,d,b.x,b.y+34,z);for(const sign of [-1,1]){add(4,h,d,b.x+sign*(w/2-2),cy,z);add(w,h,4,b.x,cy,z+sign*(d/2-2));add(w+8,7,8,b.x,b.y+32+h,z+sign*d/2);add(8,7,d,b.x+sign*w/2,b.y+32+h,z);}
      }
    }
    if(production?.pullout_dryer){
      const b=globalThis.MF_PULLOUT_DRYERS.basket(it),pieces=[];
      const add=(x,y,z,w,h,d)=>pieces.push({x,y,z,w,h,d});
      add(b.x,b.y+2,b.z,b.width-26,4,b.depth-20);
      for(const sign of [-1,1]){
        add(b.x+sign*(b.width/2-6),b.y+36,b.z,12,28,b.depth);
        add(b.x+sign*(b.width/2-16),b.y+b.height-8,b.z,4,4,b.depth-20);
        add(b.x,b.y+b.height-8,b.z+sign*(b.depth/2-12),b.width-30,4,4);
        for(const end of [-1,1])add(b.x+sign*(b.width/2-16),b.y+b.height/2,b.z+end*(b.depth/2-12),4,b.height-16,4);
      }
      for(let x=-b.width/2+28;x<b.width/2-20;x+=32)add(b.x+x,b.y+24,b.z,3,3,b.depth-28);
      for(const p of pieces){
        const mesh=this.box(group,'drawerMetal',p.w,p.h,p.d,p.x,p.y,p.z,null,ghost);
        mesh.material=mesh.material.clone();mesh.material.color.set(production.pullout_dryer.dryer_brand==='norwing'?'#596062':'#b7bdc2');
        Object.assign(mesh.userData,{visualOnly:true,pulloutDryer:true,drawerIndex:2});
      }
    }
    if(production?.modern?.filling==='dryer'){
      const rack=globalThis.MF_MODERN_CABINETS.dryerRacks(it);
      if(rack){
        const [back,front]=rack.depths,depth=front-back,center=(front+back)/2;
        const bar=(w,h,d,x,y,z)=>{
          const mesh=this.box(group,'drawerMetal',w,h,d,x,y,z,null,ghost);
          mesh.material=mesh.material.clone();
          mesh.material.color.set(rack.series==='mount'?'#f0f0eb':'#b7bdc2');
          mesh.userData.visualOnly=true;
        };
        // Schematic racks use the two pairs of mounting lines measured in the FR3D.
        for(const y of rack.levels){
          for(const z of rack.depths)bar(rack.width,4,4,0,y,z);
          for(let x=-rack.width/2+12;x<rack.width/2;x+=24)bar(2,3,depth,x,y,center);
        }
      }
    }
    if(production?.wall_special)this.wallSpecial(group,it,production,parts,ghost);
    if(production?.open_tall){
      const light=globalThis.MF_OPEN_TALL.metrics(it),profile=light.light_profile_stock_count>0;
      for(const side of light.lighting_sides)for(const segment of light.segments){
        const sign=side==='left'?-1:1,y=(segment.start_mm+segment.end_mm)/2;
        if(profile){const trim=this.box(group,'lightProfile',.6,segment.length_mm,24.4,sign*(W/2-18-.3),y,9,null,ghost,.15);Object.assign(trim.userData,{visualOnly:true,lightingSide:side,openTallLighting:true});}
        const led=this.box(group,'led',profile?.3:.6,segment.led_cut_mm,profile?12:4,sign*(W/2-18-(profile?.75:.3)),y,9,null,ghost,0);
        Object.assign(led.userData,{visualOnly:true,lightingSide:side,openTallLighting:true});
      }
    }
    if(production?.vitrine){
      const side=production.vitrine.opening,pivot=new THREE.Group(),hingeX=(side==='left'?-1:1)*(W/2-2),hingeZ=D/2+2;
      pivot.userData={itemId:it.item_id,role:'door-pivot',visualOnly:true,hingeSide:side};pivot.position.set(hingeX*S,0,hingeZ*S);
      if(it.doors_open)pivot.rotation.y=(side==='left'?-1:1)*production.doors[0].open_angle*Math.PI/180;
      group.add(pivot);
      for(const part of parts.filter(p=>p.facade_component)){
        const d=part.size,c=part.position,m=this.box(pivot,part.optical_material,d.x,d.y,d.z,c.x-hingeX,c.y,c.z-hingeZ,null,ghost,.15);
        m.userData.part=part;m.userData.frontAccessory=true;m.userData.facade=cells[0];
      }
      this.vitrineHinges(group,pivot,it,side,ghost);
      this.vitrineShelfSupports(group,it,ghost);
      const light=globalThis.MF_VITRINE.metrics(it);
      for(const side of light.lighting_sides){
        const sign=side==='left'?-1:1,profile=light.light_profile_length_m>0;
        if(profile){
          const trim=this.box(group,'lightProfile',.6,H-136,24.4,sign*(W/2-18-.3),(H+100)/2,9,null,ghost,.15);
          trim.userData.visualOnly=true;trim.userData.lightingSide=side;
        }
        const m=this.box(group,'led',profile?.3:.6,H-136,profile?12:4,sign*(W/2-18-(profile?.75:.3)),(H+100)/2,9,null,ghost,0);
        m.userData.visualOnly=true;m.userData.lightingSide=side;
      }
    }
    this.addApplianceSlots(group,applianceLayout(it,production),D,ghost);
    this.updateAppearance(group,it);this.position(group,it);return group;
  }
  addApplianceSlots(group,layouts,depth,ghost){
    for(const layout of layouts){
      const {kind,nicheBottom:bottom,nicheHeight:h,height:faceHeight,y:faceCenter}=layout;
      const fridge=fridgeKind(kind),slot=new THREE.Group(),fallback=fridge?equipmentFallback(kind,this.geometry):new THREE.Group();
      slot.userData={visualOnly:true,role:'appliance-slot',appliance:kind,itemId:group.userData.itemId};
      fallback.userData.itemId=group.userData.itemId;slot.add(fallback);group.add(slot);
      // Presentation only: native niche clearances, panels, drawer, cutlist and export stay intact.
      if(fridge){
        fallback.scale.set(layout.width*S,faceHeight*S,layout.depth*S);
        fallback.position.set(0,faceCenter*S,(layout.front-layout.depth/2)*S);
        fallback.traverse(node=>{
          Object.assign(node.userData,{visualOnly:true,applianceFallback:true,itemId:group.userData.itemId,appliance:kind});
          if(node.userData.ownMaterial)node.userData.ownedMaterials=[node.material];
        });
      }
      for(const [role,w,ph,y,z]of fridge?[]:[['appliance',562,faceHeight,faceCenter,depth/2+4],['applianceGlass',468,h-145,bottom+(h-145)/2+40,depth/2+10],['handle',392,10,bottom+h-66,depth/2+14]]){
        const face=this.box(fallback,role,w,ph,8,0,y,z,null,ghost);
        face.userData.visualOnly=true;face.userData.appliance=kind;
      }
      this.applianceAssets.attach(slot,fallback,layout,ghost,()=>!this.dead&&!group.userData.released);
    }
  }
  nativePolygon(group,part,ghost=false){
    const c=part.position,pol=part.native_polygon,a=pol.axes[0],b=pol.axes[1],front=pol.front,back=pol.back;
    const key='native-polygon:'+JSON.stringify(pol),geometry=this.acquire(key,()=>{
      const flatten=ring=>ring.map(p=>new THREE.Vector2(p[a],p[b]));
      const holes=pol.holes??[],tris=THREE.ShapeUtils.triangulateShape(flatten(front),holes.map(h=>flatten(h.front))),points=[];
      const frontFace=[...front,...holes.flatMap(h=>h.front)],backFace=[...back,...holes.flatMap(h=>h.back)];
      const vertex=(ring,i)=>{const q=ring[i];points.push((q[0]-c.x)*S,(q[1]-c.y)*S,(q[2]-c.z)*S);};
      for(const t of tris){for(const i of t)vertex(frontFace,i);for(const i of [...t].reverse())vertex(backFace,i);}
      const wall=(outer,inner)=>{for(let i=0;i<outer.length;i++){const j=(i+1)%outer.length;for(const [ring,n]of [[outer,i],[inner,i],[inner,j],[outer,i],[inner,j],[outer,j]])vertex(ring,n);}};
      wall(front,back);
      const outerClockwise=THREE.ShapeUtils.isClockWise(flatten(front));
      for(const hole of holes){
        const sameWinding=THREE.ShapeUtils.isClockWise(flatten(hole.front))===outerClockwise;
        wall(sameWinding?hole.back:hole.front,sameWinding?hole.front:hole.back);
      }
      const a3=new THREE.Vector3(...points.slice(0,3)),b3=new THREE.Vector3(...points.slice(3,6)),c3=new THREE.Vector3(...points.slice(6,9)),out=new THREE.Vector3(...back[0]).sub(new THREE.Vector3(...front[0]));
      if(b3.sub(a3).cross(c3.sub(a3)).dot(out)>0)for(let i=0;i<points.length;i+=9)for(let a=0;a<3;a++)[points[i+3+a],points[i+6+a]]=[points[i+6+a],points[i+3+a]];
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(points.length/3*2),2));g.computeVertexNormals();g.computeBoundingBox();physicalPanelUV(g,part.size,'x');return g;
    });
    const mesh=this.mesh(group,part.role,geometry,key,c.x,c.y,c.z,part.material.variant_id,ghost);return mesh;
  }
  wallSpecial(group,it,production,parts,ghost){
    const U=globalThis.MF_WALL_SPECIAL,facades=U.facades(it),v=production.wall_special;
    facades.forEach((f,i)=>{
      const p=U.pivot(it,i),pivot=new THREE.Group();pivot.position.set(p.x*S,0,p.z*S);pivot.userData={itemId:it.item_id,role:'door-pivot',hingeSide:f.side,visualOnly:true};
      if(it.doors_open)pivot.rotation.y=(f.side==='left'?-1:1)*Math.PI/2;group.add(pivot);
      for(const part of parts.filter(s=>s.facade_component&&s.door_index===i)){
        const c=part.position,d=part.size;let mesh;
        if(part.type==='profile'){
          const loX=c.x-d.x/2,hiX=c.x+d.x/2,loY=c.y-d.y/2,hiY=c.y+d.y/2,L=f.cx-f.w/2,R=f.cx+f.w/2,B=f.cy-f.h/2,T=f.cy+f.h/2;
          const outline=part.profile_axis==='y'?(Math.abs(loX-L)<.1?[[loX,loY],[hiX,loY+19],[hiX,hiY-19],[loX,hiY]]:[[loX,loY+19],[hiX,loY],[hiX,hiY],[loX,hiY-19]]):(Math.abs(loY-B)<.1?[[loX,loY],[hiX,loY],[hiX-19,hiY],[loX+19,hiY]]:[[loX+19,loY],[hiX-19,loY],[hiX,hiY],[loX,hiY]]);
          const key='upper-frame:'+JSON.stringify(outline)+':'+d.z,geo=this.acquire(key,()=>{const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2((x-c.x)*S,(y-c.y)*S)));return new THREE.ExtrudeGeometry(shape,{depth:d.z*S,bevelEnabled:false,steps:1}).translate(0,0,-d.z*S/2);});
          mesh=this.mesh(pivot,'frame',geo,key,c.x-p.x,c.y,c.z-p.z,null,ghost);mesh.userData.visualOnly=true;
        }else mesh=this.box(pivot,part.optical_material||'front',d.x,d.y,d.z,c.x-p.x,c.y,c.z-p.z,part.material.variant_id,ghost);
        Object.assign(mesh.userData,{part,frontAccessory:true,facade:f,productionPart:'front'});
      }
      if(it.kitchenVitrineHinge&&z1Anchors[v.id]){
        const [width,height,depth]=v.native_frame.size;
        z1Anchors[v.id].filter(([x])=>(x<width/2?'left':'right')===f.side).forEach(([x,y,z],index)=>{
          const atX=x+(x>width/2?it.width-width:0)-it.width/2;
          const atY=y+(y>height/2?it.height-height:0),atZ=z+it.depth-(depth-3)-3-it.depth/2;
          this.selectedZ1Hinge(group,pivot,it,f.side,atX,atY,atZ,index,ghost);
        });
      }
      if(it.handles==='handles'&&v.family==='corner')this.handle(pivot,80,f.cx+(f.side==='left'?1:-1)*(f.w/2-50)-p.x,f.cy-f.h/2+50,f.z+9-p.z,false,ghost);
    });
    for(const part of parts)for(const cut of part.machining||[]){
      const a=cut.trajectory[0],b=cut.trajectory.at(-1),x=a[0]+(a[0]<0?.3:-.3),y=(a[1]+b[1])/2,z=a[2];
      const m=this.box(group,'led',.6,Math.abs(b[1]-a[1]),v.light_system==='aq-4x8'?4:12,x,y,z,null,ghost,0);Object.assign(m.userData,{visualOnly:true,wallSpecialLighting:true});
    }
  }
  contourPanel(group,part,ghost=false){
    const key='gola-contour:'+JSON.stringify([part.contour_yz,part.size.x]);
    const geometry=this.acquire(key,()=>{
      const shape=new THREE.Shape(part.contour_yz.map(([y,z])=>new THREE.Vector2(-z*S,y*S)));
      const g=new THREE.ExtrudeGeometry(shape,{depth:part.size.x*S,bevelEnabled:false,steps:1});
      g.rotateY(Math.PI/2);g.computeBoundingBox();g.computeBoundingSphere();return g;
    });
    return this.mesh(group,part.role,geometry,key,part.position.x-part.size.x/2,0,0,part.material.variant_id,ghost);
  }
  position(group,it){group.position.set(it.x*S,elevation(it,this.adapter.room)*S,it.z*S);group.rotation.y=-(it.rotation||0)*Math.PI/180;}
  /** Pilot runs derive from production data; the old visual dressing stays for legacy projects. */
  countertop(group,part,surface){
    if(surface&&(Math.abs(part.thickness-38)<.001||surface.holes?.length)){
      const key='countertop-postform:'+JSON.stringify([surface.points,surface.radii,surface.holes,part.thickness]);
      return this.mesh(group,'counter',this.acquire(key,()=>countertopGeometry(surface,part.thickness)),key,0,part.position.y-part.thickness/2,0,part.material.variant_id);
    }
    if(!part.contour){const d=part.size,p=part.position;return this.box(group,'counter',d.x,d.y,d.z,p.x,p.y,p.z,part.material.variant_id);}
    const key='countertop-contour:'+JSON.stringify([part.contour,part.thickness]);
    const geometry=this.acquire(key,()=>{
      const shape=new THREE.Shape(part.contour.map(([x,z])=>new THREE.Vector2(x*S,-z*S)));
      const g=new THREE.ExtrudeGeometry(shape,{depth:part.thickness*S,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);
      const n=g.attributes.normal,colors=new Float32Array(n.count*3);
      for(let i=0;i<n.count;i++)colors.fill(.76+.24*Math.max(0,n.getY(i)),i*3,i*3+3);
      g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.computeBoundingBox();return g;
    });
    return this.mesh(group,'counter',geometry,key,0,part.position.y-part.thickness/2,0,part.material.variant_id);
  }
  countertopOutline(group,part){
    const p=part.position,d=part.size;
    const points=part.contour||[[p.x-d.x/2,p.z-d.z/2],[p.x+d.x/2,p.z-d.z/2],[p.x+d.x/2,p.z+d.z/2],[p.x-d.x/2,p.z+d.z/2]];
    const y=p.y+d.y/2+.3,key='countertop-outline:'+JSON.stringify([points,y]);
    const geometry=this.acquire(key,()=>new THREE.BufferGeometry().setFromPoints(points.map(([x,z])=>new THREE.Vector3(x*S,y*S,z*S))));
    const materialKey='countertop-outline';
    if(!this.materials.has(materialKey))this.materials.set(materialKey,new THREE.LineBasicMaterial({color:'#3b4940',transparent:true,opacity:.32,depthWrite:false}));
    const line=new THREE.LineLoop(geometry,this.materials.get(materialKey));line.userData={geometryKey:key,visualOnly:true,role:'countertop-outline'};
    line.visible=false;line.raycast=()=>{};group.add(line);
  }
  countertopJoints(group,part,surface){
    if(!surface?.joints.length)return;
    const y=part.position.y+part.thickness/2+.08,key='countertop-seams:'+JSON.stringify([surface.joints,y]);
    const geometry=this.acquire(key,()=>new THREE.BufferGeometry().setFromPoints(surface.joints.flat().map(([x,z])=>new THREE.Vector3(x*S,y*S,z*S))));
    const materialKey='countertop-seams';
    if(!this.materials.has(materialKey))this.materials.set(materialKey,new THREE.LineBasicMaterial({color:'#544f46',transparent:true,opacity:.2,depthWrite:false}));
    const line=new THREE.LineSegments(geometry,this.materials.get(materialKey));line.userData={geometryKey:key,visualOnly:true,role:'countertop-seam'};line.raycast=()=>{};group.add(line);
  }
  dress(items,decorationState=this.adapter.state||{items,room:this.adapter.room}){
    const root=new THREE.Group();root.userData={visualOnly:true,mergedPlinthIds:[]};const groups=new Map();
    drawHoodDucts(this,root,items,decorationState.room??this.adapter.room);
    for(const {item,ends,members,tier} of kitchenUpperAccessoryPlans(items,this.adapter.room,decorationState.kitchenParameters)){
      const g=new THREE.Group();g.userData={tier,members,productionRun:true};
      const size={x:item.width,y:item.height,z:item.depth},material={variant_id:item.body_variant_id};
      const part={role:'front',size,material,position:{x:0,y:size.y/2,z:0}};
      let mesh;
      if(ends?.left||ends?.right){
        const points=corniceOutline(size.z,size.x,ends).map(({line:[x,y]})=>[y-size.x/2,x-size.z/2]);
        const ring=y=>points.map(([x,z])=>[x,y,z]);
        part.native_polygon={axes:[0,2],front:ring(size.y),back:ring(0)};
        mesh=this.nativePolygon(g,part);
      }else mesh=this.box(g,'front',size.x,size.y,size.z,0,size.y/2,0,material.variant_id);
      mesh.userData.part=part;
      g.position.set(item.x*S,item.elevation_mm*S,item.z*S);g.rotation.y=-item.rotation*Math.PI/180;root.add(g);
    }
    for(const {item,fit,members,tier} of kitchenKBPlans(items)){
      const {layout,origin}=fit,{p,cut,shade}=layout;
      const g=new THREE.Group();g.userData={tier,members,productionRun:true};
      const extrude=(q,color,y=0,z=0,light=false)=>{
        const paths=q.section.map((ring,i)=>{
          const a=i?new THREE.Path():new THREE.Shape();
          ring.forEach(([u,v],k)=>a[k?'lineTo':'moveTo'](u*S,v*S));a.closePath();return a;
        });
        paths[0].holes.push(...paths.slice(1));
        const geo=new THREE.ExtrudeGeometry(paths[0],{steps:1,depth:cut*S,bevelEnabled:false});
        const mat=new THREE.MeshStandardMaterial({color,roughness:.43,metalness:light?0:.28,emissive:light?0xffdf98:0,side:THREE.DoubleSide});
        const m=new THREE.Mesh(geo,mat);m.quaternion.set(.5,.5,.5,.5);
        m.position.set(-cut*S/2,(y-origin)*S,(item.depth/2-(p.depth-p.sub)+z)*S);
        m.userData.productionPart=layout.code;g.add(m);
      };
      extrude(p,kbFinishes[shade][1]);
      if(layout.light)for(const d of p.diffusers)extrude(d,'#f9f8f2',...d.at,true);
      g.position.set(item.x*S,item.elevation_mm*S,item.z*S);g.rotation.y=-item.rotation*Math.PI/180;root.add(g);
    }
    const plans=kitchenRuns(items,this.adapter.room,id=>this.adapter.material(id)),surfaces=countertopSurfaces(plans);
    const fixtures=fixturePlans(items,this.adapter.room,plans);
    for(const f of fixtures){if(f.error)continue;const surface=surfaces.get(f.part);(surface.holes??=[]).push(f.hole);root.add(buildWorktopFixture(f,this.applianceAssets,()=>!root.userData.released&&!this.dead));}
    for(const plan of plans){
      const g=new THREE.Group();g.userData={tier:'base',members:plan.members,productionRun:plan};
      for(const part of plan.parts.filter(p=>p.role!=='plinth')){const d=part.size,p=part.position,m=part.role==='counter'?this.countertop(g,part,surfaces.get(part)):this.box(g,part.role,d.x,d.y,d.z,p.x,p.y,p.z,part.material.variant_id);m.userData.part=part;m.userData.productionPart=part.role;if(part.role==='counter'){this.countertopOutline(g,part);this.countertopJoints(g,part,surfaces.get(part));}}
      g.position.set(plan.position.x*S,0,plan.position.z*S);g.rotation.y=-plan.rotation*Math.PI/180;root.add(g);
      root.userData.mergedPlinthIds.push(...plan.members);
    }
    for(const plan of globalThis.MF_ACCESSORIES?.plans(decorationState,id=>this.adapter.material(id))||[]){
      if(plan.error)continue;
      const tiers=[...new Set(items.filter(it=>plan.members.includes(it.item_id)).map(tier))];
      const g=new THREE.Group();g.userData={tier:tiers[0]||'base',tiers,members:plan.members,productionRun:plan};
      for(const p of plan.parts){const d=p.size,c=p.position,m=this.box(g,'plinth',d.x,d.y,d.z,c.x,c.y,c.z,p.material.variant_id);m.userData.part=p;m.userData.productionPart='plinth';}
      g.position.set(plan.position.x*S,plan.position.y*S,plan.position.z*S);g.rotation.y=-plan.rotation*Math.PI/180;root.add(g);
      root.userData.mergedPlinthIds.push(...plan.members);
    }
    // The automatic plan owns exclusions too: a disabled tall section must not
    // reveal the old per-cabinet front and side plinth meshes underneath it.
    if(decorationState.plinths?.some(p=>p.automatic))root.userData.mergedPlinthIds.push(...items.filter(it=>globalThis.MF_ACCESSORIES.supportsPlinth(it)).map(it=>it.item_id));
    for(const it of items){
      if(isKitchenModule(it)||tier(it)!=='base'||it.depth>750)continue;
      const r=it.rotation||0,axis=r===90||r===270?'z':'x',cross=axis==='x'?'z':'x',normal=rotateXZ(0,1,r)[cross];
      const dims=heights(it),line=it[cross]+normal*it.depth/2,top=elevation(it,this.adapter.room)+dims.module_height;
      const materialId=withDefaultWorktop(it).countertopMaterialId;
      const key=[r,line,top,it.base,dims.base_height,dims.worktop_thickness,materialId].join('|');
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push({it,axis,cross,normal,line,top,dims,materialId,lo:it[axis]-it.width/2,hi:it[axis]+it.width/2});
    }
    for(const members of groups.values()){
      members.sort((a,b)=>a.lo-b.lo);const runs=[];
      for(const m of members){const last=runs.at(-1);if(last&&Math.abs(last.hi-m.lo)<=1){last.hi=m.hi;last.members.push(m);}else runs.push({lo:m.lo,hi:m.hi,members:[m]});}
      for(const run of runs){
        const f=run.members[0],depth=Math.max(...run.members.map(x=>x.it.depth)),width=run.hi-run.lo;
        const center={...f.it};center[f.axis]=(run.lo+run.hi)/2;center[f.cross]=f.line-f.normal*depth/2;
        const g=new THREE.Group();g.userData={visualOnly:true,tier:'base',members:run.members.map(x=>x.it.item_id)};
        // The countertop's back follows the carcass; 16 mm past the facade, 12 mm at free ends.
        const roomLimit=(f.axis==='x'?this.adapter.room.width:this.adapter.room.depth)/2;
        let left=Math.min(12,Math.max(0,run.lo+roomLimit)),right=Math.min(12,Math.max(0,roomLimit-run.hi));
        const cross0=Math.min(f.line,f.line-f.normal*depth),cross1=Math.max(f.line,f.line-f.normal*depth);
        for(const other of items){
          if(g.userData.members.includes(other.item_id))continue;
          const b=bounds(other,this.adapter.room,false),along0=f.axis==='x'?b.minX:b.minZ,along1=f.axis==='x'?b.maxX:b.maxZ;
          const side0=f.cross==='x'?b.minX:b.minZ,side1=f.cross==='x'?b.maxX:b.maxZ;
          if(b.maxY<=f.top||b.minY>=f.top+f.dims.worktop_thickness||side1<=cross0||side0>=cross1)continue;
          if(along1<=run.lo+1)left=Math.min(left,Math.max(0,run.lo-along1));
          if(along0>=run.hi-1)right=Math.min(right,Math.max(0,along0-run.hi));
        }
        const alongSign=rotateXZ(1,0,f.it.rotation||0)[f.axis];
        const thickness=f.dims.worktop_thickness,base=f.dims.base_height;
        // Legacy dressing meshes have no production part. Remember their own
        // finish through a scene refresh, including display-mode transitions.
        const plinthId=f.it.plinthMaterialId??f.it.body_variant_id;
        if(thickness>0)this.box(g,'counter',width+left+right,thickness,depth+36,alongSign*(right-left)/2,f.top+thickness/2,18,f.materialId);
        if(f.it.base==='plinth'&&base>2&&run.members.length>1&&run.members.every(({it})=>(it.plinthMaterialId??it.body_variant_id)===plinthId)){
          this.box(g,'plinth',width,base-2,18,0,elevation(f.it,this.adapter.room)+base/2,depth/2-60,plinthId);
          for(const sign of[-1,1])this.box(g,'plinth',18,base-2,depth-100,sign*(width/2-9),elevation(f.it,this.adapter.room)+base/2,-10,plinthId);
          root.userData.mergedPlinthIds.push(...g.userData.members);
        }
        for(const m of g.children)m.userData.surfaceVariantId=m.userData.role==='counter'?f.materialId:plinthId;
        g.position.set(center.x*S,0,center.z*S);g.rotation.y=-(center.rotation||0)*Math.PI/180;root.add(g);
      }
    }
    return root;
  }
  contacts(items){
    const root=new THREE.Group();root.userData.visualOnly=true;const room=this.adapter.room;
    const plane=(kind,w,h)=>{const m=new THREE.Mesh(this.plane,this.contactMaterials[kind]);m.scale.set(w*S,h*S,1);m.userData.visualOnly=true;m.raycast=()=>{};root.add(m);return m;};
    for(const it of items){
      const level=elevation(it,room),layer=tier(it);
      if(level===0){const m=plane('floor',it.width+90,it.depth+80);m.position.set(it.x*S,.0004,it.z*S);m.rotation.set(-Math.PI/2,0,(it.rotation||0)*Math.PI/180);m.userData.tier=layer;m.userData.contactItem=it.item_id;}
      const r=it.rotation||0,axis=r===90||r===270?'x':'z',sign=rotateXZ(0,-1,r)[axis],wall=(axis==='x'?room.width:room.depth)/2;
      const gap=wall-sign*it[axis]-it.depth/2;
      if(gap>=-1&&gap<=80){
        const m=plane('wall',it.width+110,it.height+110);m.position.set(it.x*S,(level+it.height/2)*S,it.z*S);
        m.position[axis]=sign*(wall*S-.002);m.rotation.y=axis==='z'?(sign<0?0:Math.PI):(sign<0?Math.PI/2:-Math.PI/2);
        m.userData.tier=layer;m.userData.contactItem=it.item_id;m.userData.wall={axis,sign};
      }
    }
    return root;
  }
  release(group){
    if(!group||group.userData.released)return;group.userData.released=true;group.traverse(o=>{if(o.userData.ownGeometry)o.geometry?.dispose();for(const material of o.userData.ownedMaterials||[])material.dispose();const entry=this.pool.get(o.userData.geometryKey);if(entry)entry.refs=Math.max(0,entry.refs-1);});group.removeFromParent();
    // Bounded cache keeps drag/resize reuse while not retaining every historical size.
    if(this.pool.size>192)for(const [key,value]of this.pool){if(!value.refs){value.geometry.dispose();this.pool.delete(key);}if(this.pool.size<=128)break;}
  }
  spacerCuts(it){
    try{return installedCuts(it,this.adapter.items||[]);}catch{return [];}
  }
  visibleDoorHinges(it){
    const meta=it.assistant_carcass,items=this.adapter.items||[];
    if(!meta?.spec.front&&!meta?.spec.surround?.upper)return [];
    const falsePanel=meta.spec.kitchenModel==='base-corner'&&meta.spec.kitchenStandard>=4&&it.item_id===meta.group_id+':corner-filler';
    if(it.blank_axis==='front'&&!falsePanel){
      try{const axes=doorHinges(it,items);return [...axes,...foldingAxes(it,items,axes)];}catch{return [];}
    }
    if(it.item_id.includes(':fold-return-door-')){
      const main=items.find(i=>i.item_id===it.item_id.replace(':fold-return-',':'));
      try{return main?foldingAxes(main,items):[];}catch{return [];}
    }
    if(!falsePanel&&(it.blank_axis!=='side'||!/^(?:mezz-)?(?:left|right|divider(?:-\d+)?)$/.test(it.item_id.slice(meta.group_id.length+1))))return [];
    return items.filter(p=>p.blank_axis==='front'&&p.assistant_carcass?.group_id===meta.group_id&&/^(?:mezz-)?door-/.test(p.item_id.slice(meta.group_id.length+1))).flatMap(door=>{
      try{return doorHinges(door,items).filter(h=>h.host_blank_id===it.item_id);}catch{return [];}
    });
  }
  visiblePushes(it){
    const meta=it.assistant_carcass;
    if(!meta||!['horizontal','front','side'].includes(it.blank_axis))return [];
    const items=this.adapter.items??[],prefix=meta.group_id+':';
    const upper=meta.spec.surround?.upper;
    const keys=it.item_id.startsWith(prefix+'mezz-')&&upper
      ?items.filter(p=>p.item_id.startsWith(prefix+'mezz-door-')).map(p=>p.item_id.slice(prefix.length))
      :Object.keys(meta.spec.front?.hinges??{}).filter(key=>meta.spec.front.hinges[key].push);
    return keys.flatMap(key=>{
      const door=items.find(p=>p.item_id===prefix+key);
      if(!door)return [];
      try{return doorPush(door,items).filter(p=>p.push_part?(p.push_part==='catch'?p.joined_panel_id:p.host_blank_id)===it.item_id:p.host_blank_id===it.item_id||p.joined_panel_id===it.item_id);}
      catch{return [];}
    });
  }
  signature(it){
    // Identical panel sizes and hole patterns can still have different inserts.
    const frame=it.blank_front_frame&&it.assistant_carcass?.spec?.front?.hinges?.[it.item_id.split(':').at(-1)];
    return JSON.stringify([this.meshVersions?.get(it.item_id),frame,it.blum_case,it.doors_open,it.modus_pa02,it.modus_partition,it.modus_ms161,cabinetKit(it),it.assistant_carcass?.spec?.sinkDrawer?it.assistant_carcass.spec:null,it.assistant_carcass?.spec?.hanger?it.assistant_carcass.spec:null,it.assistant_carcass?.spec?.kitchenBasket,it.assistant_carcass?.spec?.workshop?.magicCorner?it.assistant_carcass.spec.front?.swing:null,it.assistant_carcass?.spec?.kitchenDryer?it.assistant_carcass.spec:null,planLoftHardware(it,this.adapter.items||[]).parts,it.appliance_details?.refrigerator,it.assistant_carcass?.spec.workshop,primeBank(it),drawerDryerKey(it),it.drawer_kit,drawerCamSeats(it,this.adapter.items||[]),it.width,it.height,it.depth,doorHandle(it),cornerFaceStep(it,this.adapter.items||[]),panelProfiles(it,this.adapter.items||[]),boardProfileCuts(it,this.adapter.items||[]),horizontalProfileCuts(it,this.adapter.items||[]),panelFittings(it,this.adapter.items).map(f=>[f.id,f.variant,f.x,f.y,f.z,f.width,it.assistant_carcass.spec.height-it.assistant_carcass.spec.thickness]),panelRods(it,this.adapter.items).map(r=>[r.id,r.article,r.left,r.width,r.hostY,r.z,it.assistant_carcass.spec.height-it.assistant_carcass.spec.thickness]),this.spacerCuts(it),this.visibleDoorHinges(it),this.visiblePushes(it),panelFeet(it,this.adapter.items||[]),backRows(it),it.kitchen_trim?.component,it.kitchen_trim?.side,it.assistant_carcass?.spec?.feet?.article,dividerEnds(it),it.blank_shelf,it.blank_hook,it.blank_binding?shelfSupportPlan(it,this.adapter.items||[]).parts:null,it.module_type==='blank'?[it.blank_edge_code,it.blank_edge_thickness_mm,it.blank_edge_pull,it.blank_machining,it.blank_cutouts,it.blank_grain,grainOffset(it,this.adapter.items||[]),it.blank_ceiling_step,it.blank_plinth_notch,it.blank_vent,it.item_id.endsWith(':door-right')&&it.assistant_carcass?.spec?.front?.swing==='pair']:null,it.module_type==='blank'?it.blank_axis:null,it.module_type==='blank'?it.body_variant_id:null,it.blank_backing_variant_id,it.base,it.body_height,it.base_height,it.legHeightMm,it.worktop_thickness,it.kitchenFilling,it.kitchenBackMount,it.kitchenOffsets,it.handles,it.layout,it.drawers,it.template_id,it.bazis_id,it.bazis_sha256,it.doors_open,it.upper_shelf_count,it.glass_shelf_count,it.shelves?.map(({material_variant_id,...s})=>s)]);}
  dispose(){this.dead=true;this.applianceAssets.dispose();this.geometry.dispose();this.plane.dispose();this.pool.forEach(v=>v.geometry.dispose());this.pool.clear();this.materials.forEach(m=>m.dispose());this.textures.forEach(t=>t.dispose());Object.values(this.contactMaterials).forEach(m=>m.dispose());this.contactMap.dispose();this.materials.clear();this.textures.clear();}
}

/** Lazy catalogue thumbnails from the SAME mesh factory and SAME WebGL context. */
export class CataloguePreviews{
  constructor(owner){
    this.owner=owner;this.queue=new Set();this.closed=false;
    const root=document.getElementById('module-catalogue');if(!root)return;
    this.width=480;this.height=352;
    this.target=new THREE.WebGLRenderTarget(this.width,this.height,{depthBuffer:true,samples:4});this.target.texture.colorSpace=THREE.SRGBColorSpace;
    this.pixels=new Uint8Array(this.width*this.height*4);
    // Reuse one small studio and the editor's WebGL context for visible cards only.
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#f0eee8');
    this.scene.environment=owner.scene.environment;this.scene.environmentIntensity=.65;
    this.scene.add(new THREE.HemisphereLight('#fffefa','#c4c8c2',1));
    this.key=new THREE.DirectionalLight('#fffaf3',1.8);this.key.castShadow=true;
    this.key.shadow.mapSize.set(512,512);this.key.shadow.bias=-.00004;this.key.shadow.normalBias=.0007;this.key.shadow.intensity=1;this.key.shadow.radius=4;
    this.scene.add(this.key,this.key.target);
    const fill=new THREE.DirectionalLight('#eef3ff',.6);fill.position.set(4,2,1);this.scene.add(fill);
    this.floor=new THREE.Mesh(owner.factory.plane,new THREE.ShadowMaterial({color:'#435047',opacity:.18,depthWrite:false}));
    this.floor.rotation.x=-Math.PI/2;this.floor.receiveShadow=true;this.scene.add(this.floor);
    this.contact=new THREE.Mesh(owner.factory.plane,owner.factory.contactMaterials.floor);
    this.contact.rotation.x=-Math.PI/2;this.scene.add(this.contact);
    root.querySelectorAll('canvas.studio-preview').forEach(c=>delete c.dataset.meshObserved);
    this.observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting&&e.target.dataset.modelPreview!=='mesh-v2'){this.queue.add(e.target);this.schedule();}},{root:document.getElementById('pane-catalog'),rootMargin:'30px'});
    const scan=()=>root.querySelectorAll('canvas.studio-preview').forEach(c=>{if(c.dataset.meshObserved)return;c.dataset.meshObserved='true';this.observer.observe(c);});
    this.mutations=new MutationObserver(scan);this.mutations.observe(root,{subtree:true,childList:true});scan();
  }
  refreshAppliances(){
    if(this.closed)return;
    document.querySelectorAll('canvas.studio-preview[data-appliance-preview]').forEach(c=>{delete c.dataset.modelPreview;this.observer?.observe(c);});
  }
  schedule(){if(this.closed||this.timer)return;this.timer=setTimeout(()=>{this.timer=0;this.tick();},40);}
  tick(){
    if(this.closed||this.owner.dead)return;
    if(this.owner.preview){this.schedule();return;}
    const canvas=this.queue.values().next().value;if(!canvas)return;this.queue.delete(canvas);
    if(canvas.isConnected&&canvas.getBoundingClientRect().width){
      const button=canvas.closest('[data-template],[data-bazis],[data-module]');
      if(button){const opt={template:button.dataset.template,bazis:button.dataset.bazis,module:button.dataset.module};this.paint(canvas,opt);this.observer.unobserve(canvas);}
    }
    if(this.queue.size)this.schedule();
  }
  paint(canvas,opt){
    const {adapter,factory,renderer}=this.owner,it=adapter.createDraft(opt),scene=this.scene;
    if(applianceLayout(it,adapter.template(it)?.production).length)canvas.dataset.appliancePreview='true';
    it.x=it.z=it.rotation=0;it.elevation_mm=0;
    // A card is its own scene. Project plinths carry world coordinates and must
    // never enter a thumbnail or affect its bounds/camera. Use the same native
    // automatic plinth planner, scoped exclusively to this draft cabinet.
    const previewState={room:adapter.room,items:[it],plinths:[{id:'catalogue-plinth',automatic:true,members:[],shape:'straight',excluded_members:[]}]};
    const model=factory.build(it),dress=factory.dress([it],previewState);
    if(dress.userData.mergedPlinthIds.includes(it.item_id))model.traverse(m=>{if(m.userData.role==='plinth')m.visible=false;});
    scene.add(model,dress);
    const b=new THREE.Box3().setFromObject(model).expandByObject(dress),center=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3());
    const span=Math.max(size.x,size.y,size.z,.1);
    this.floor.position.set(center.x,b.min.y-.003,center.z);this.floor.scale.set(span*8,span*8,1);
    this.contact.position.set(center.x,b.min.y-.002,center.z);this.contact.scale.set(size.x+.06,size.z+.06,1);
    this.key.position.copy(center).add(new THREE.Vector3(-3,5,7).multiplyScalar(span*.5));this.key.target.position.copy(center);
    Object.assign(this.key.shadow.camera,{left:-span*1.5,right:span*1.5,top:span*1.5,bottom:-span*1.5,near:.01,far:span*10});
    this.key.shadow.camera.updateProjectionMatrix();
    const camera=new THREE.PerspectiveCamera(32,this.width/this.height,.01,Math.max(50,span*20)),dir=new THREE.Vector3(.65,.35,1).normalize(),right=new THREE.Vector3(0,1,0).cross(dir).normalize(),up=dir.clone().cross(right).normalize();
    const tan=Math.tan(camera.fov*Math.PI/360);let distance=.3;
    for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z]){const d=new THREE.Vector3(x,y,z).sub(center);distance=Math.max(distance,d.dot(dir)+Math.abs(d.dot(right))/(tan*camera.aspect*.78),d.dot(dir)+Math.abs(d.dot(up))/(tan*.80));}
    camera.position.copy(center).addScaledVector(dir,distance);camera.lookAt(center);
    const oldTarget=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled,shadowUpdate=renderer.shadowMap.needsUpdate,exposure=renderer.toneMappingExposure;
    try{
      // Keep previews independent of the selected room-light preset, and restore editor state.
      renderer.toneMappingExposure=1.03;renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;
      renderer.setRenderTarget(this.target);renderer.render(scene,camera);
      const {width,height,pixels}=this;renderer.readRenderTargetPixels(this.target,0,0,width,height,pixels);
      const ctx=canvas.getContext('2d');if(ctx){canvas.width=width;canvas.height=height;const image=ctx.createImageData(width,height);for(let y=0;y<height;y++)image.data.set(pixels.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);ctx.putImageData(image,0,0);canvas.dataset.modelPreview='mesh-v2';}
    }finally{renderer.setRenderTarget(oldTarget);renderer.shadowMap.enabled=shadows;renderer.shadowMap.needsUpdate=shadowUpdate;renderer.toneMappingExposure=exposure;factory.release(model);factory.release(dress);this.owner.invalidate();}
  }
  dispose(){this.closed=true;clearTimeout(this.timer);this.observer?.disconnect();this.mutations?.disconnect();this.target?.dispose();this.key?.shadow.dispose();this.floor?.material.dispose();this.scene?.clear();this.queue.clear();this.pixels=null;}
}
