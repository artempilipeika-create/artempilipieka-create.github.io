// Build each questionnaire illustration from the same panels and fixtures as the interactive editor.
import fs from 'node:fs';
import * as THREE from '../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {buildCarcass, placeCarcass} from '../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {kitchenFields, kitchenModels, kitchenSpec} from '../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {MeshFactory} from '../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {footHeight} from '../backend/v2/cabinet_assets/planner/plinth-options.mjs';
import {drawerKey,WardrobeMotion} from '../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {readApplianceGeometry} from '../backend/v2/cabinet_assets/planner/appliance-assets.mjs';
import {defaultFixture, roundedOutline} from '../backend/v2/cabinet_assets/planner/worktop-fixtures.mjs';
import {buildWorktopFixture} from '../backend/v2/cabinet_assets/planner/worktop-fixture-mesh.mjs';
import {countertopGeometry} from '../backend/v2/cabinet_assets/planner/countertop-visuals.mjs';
import {buildApplianceFront,trimApplianceBody} from '../backend/v2/cabinet_assets/planner/appliance-finish.mjs';
import {fitKitchenTrims} from '../backend/v2/cabinet_assets/planner/kitchen-trims.mjs';
import {newHood,hoodDimensions} from '../backend/v2/cabinet_assets/planner/hood-case.mjs';
import {standardFields} from '../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {alignedPenalFields} from '../backend/v2/cabinet_assets/planner/penal-fronts.mjs';
import {deskLayouts,deskSpec,newDesk} from '../backend/v2/cabinet_assets/planner/desk-layout.mjs';
import {dresserPresets,newDresser,setDresserLayout,syncDresser} from '../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {tvDresser} from '../backend/v2/cabinet_assets/planner/furniture-picker.mjs';
import {wardrobeSpec} from '../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {planReadyLayout} from '../backend/v2/cabinet_assets/planner/wardrobe-ready-layouts.mjs';

const appliances = new URL('../backend/v2/cabinet_assets/planner/appliance-assets/', import.meta.url);
const reference = {x:0, z:0, rotation:0, elevation_mm:0};
const room = {width:4000, depth:4000, height:2800};

export function installCardAppliances(factory,kinds) {
  for (const kind of kinds) {
    const meta = JSON.parse(fs.readFileSync(new URL(kind+'-tripo.json', appliances)));
    const buffer = fs.readFileSync(new URL(meta.buffer, appliances));
    const geometry = readApplianceGeometry(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset+buffer.byteLength),meta);
    const front = ['oven','microwave'].includes(kind)?buildApplianceFront(kind):null;
    const material = new THREE.MeshPhysicalMaterial({color:'#999999',roughness:.42,metalness:.3});
    material.userData.asset=kind;
    factory.applianceAssets.entries.set(kind,{...meta,geometry:front?trimApplianceBody(geometry):geometry,
      frontGeometry:front?.geometry,frontMaterials:front?.materials,frontGhostMaterials:front?.materials,
      material,ghost:material,textures:[],ready:true});
  }
}

function addWorktop(group, factory, spec, sink) {
  const height = spec.height+footHeight(spec);
  const {depth,rearGap}=spec.kitchenWorktop;
  const rear=-spec.depth/2-rearGap,front=rear+depth,half=spec.width/2+(spec.kitchenModel==='base-dishwasher'?spec.thickness:0);
  const points = [[-half,rear],[half,rear],[half,front],[-half,front]];
  const surface = {points, radii:[.35,.65,4,.65]};
  if (sink) {
    const fixture = defaultFixture('sink');
    const z = front-fixture.front_offset-fixture.depth/2;
    surface.holes = [roundedOutline(fixture.width-20,fixture.depth-20,12,0,z)];
    installCardAppliances(factory,['sink','faucet']);
    group.add(buildWorktopFixture({...fixture, x:0,y:height+38,z,rotation:0},factory.applianceAssets));
  }
  const top = new THREE.Mesh(countertopGeometry(surface,38),factory.material('counter',null));
  top.position.y = height/1000;
  top.userData.role = 'counter';
  group.add(top);
}

function renderCard(spec,id,visit,{wall=false,sink=false,open=0,slide=0,openLower=false}={}) {
  const built=buildCarcass(spec,{idPrefix:id});
  const metadata={group_id:id,spec:built.spec,position:reference};
  const panels=placeCarcass(built,reference).map(it=>({...it,assistant_carcass:metadata}));
  const items=spec.kitchenModel==='base-dishwasher'?fitKitchenTrims(panels,room):panels;
  const factory=new MeshFactory({room,items,state:{items,room},material:()=>null,template:()=>null},()=>{});
  // Lower oven cards use the exact parametric aperture and fixed or moving front.
  if(spec.kitchenModel==='tall-appliance')installCardAppliances(factory,spec.workshop.microwave?['oven','microwave']:['oven']);
  const root=new THREE.Group(), entries=new Map();
  for (const it of items) {
    const part=factory.build(it);
    factory.position(part,it);
    if (it.item_id===id+':plinth') part.traverse(mesh=>{
      if(mesh.userData.role==='body')mesh.userData.artRole='plinth';
    });
    if(spec.desk&&it.item_id===id+':top')part.traverse(mesh=>{
      if(mesh.userData.role==='body')mesh.userData.artRole='desk-top';
    });
    if (it.item_id.includes('shelf')) part.traverse(mesh=>{
      if(mesh.userData.role==='glass')mesh.userData.artRole='glassShelf';
    });
    root.add(part);entries.set(it.item_id,{group:part});
  }
  if (spec.kitchenWorktop) addWorktop(root,factory,spec,sink);
  if (open||slide||openLower) {
    const motion=new WardrobeMotion();
    motion.show(id);motion.defaultDegrees=open;
    if(openLower){
      const lowerDoor=items.find(it=>it.item_id.startsWith(id+':door-lower-'));
      if(lowerDoor)motion.setDegrees(lowerDoor.item_id,52);
    }
    if(slide){
      const face=items.findLast(it=>it.item_id.endsWith('-face')&&drawerKey(it));
      if(face)motion.toggleDrawer(drawerKey(face),slide);
    }
    motion.step(0,true);motion.pose(entries,items);
  }
  visit(root,{wall,sink,tall:spec.height>1500},items);
  factory.dispose();
}

function kitchenCard(model,shelves,sink,filling,visit){
  const fields={...kitchenFields(model.id),shelves};
  const open=filling?78:sink?58:model.id.endsWith('vitrine')?0:49;
  renderCard(kitchenSpec(fields),model.id,visit,{wall:model.id.startsWith('wall-'),sink,open});
}

export function visitKitchenCards(visit, includeFillings=false) {
  for (const model of kitchenModels) {
    const sink = model.id==='base-sink';
    kitchenCard(model,model.shelves,sink,false,(root,options)=>visit('module-card-images',model.photo,root,options));
    if (!includeFillings) continue;
    if (sink) {
      for(const installed of [true,false]) kitchenCard(model,0,installed,true,(root,options)=>
        visit('kitchen-option-images',model.photo+(installed?'-installed':'-empty'),root,options));
    } else if (['base-swing','base-vitrine','wall-swing','wall-vitrine'].includes(model.id)) {
      for(const count of [0,1,2,3]) kitchenCard(model,count,false,true,(root,options)=>
        visit('kitchen-option-images',model.photo+'-shelves-'+count,root,options));
    }
  }
}

// A short outlet above the roof and the visible pull-out lip beneath the
// front screen identify the appliance. These details belong only to the photo.
function hoodCard(visit) {
  const fields=standardFields({items:[],state:{}},'wall-swing');
  fields.kitchenHood=newHood(fields.width);
  fields.autoShelves=false;
  fields.shelves=0;
  const spec=kitchenSpec(fields), h=spec.kitchenHood, {x,z}=hoodDimensions(spec);
  renderCard(spec,'studio-wall-hood',(root,view,items)=>{
    const steel=new THREE.MeshStandardMaterial({color:0xbfc4c6,metalness:.68,roughness:.36,side:THREE.DoubleSide});
    const dark=new THREE.MeshStandardMaterial({color:0x282e30,metalness:.27,roughness:.4});
    const side=items.find(item=>item.item_id.endsWith(':left'));
    const cx=x-spec.width/2, front=side.z+side.depth/2, cz=front-spec.depth+z;
    function fit(geometry,material,x,y,z){
      const mesh=new THREE.Mesh(geometry,material);
      mesh.position.set(x/1000,y/1000,z/1000);
      root.add(mesh);
    }
    const box=(material,w,h,d,x,y,z)=>fit(new THREE.BoxGeometry(w/1000,h/1000,d/1000),material,x,y,z);
    const lip=h.bay-4;
    box(steel,lip,32,spec.depth+12,cx,-16,front-spec.depth/2+12);
    box(dark,lip-2,3,spec.depth+12,cx,-33.5,front-spec.depth/2+12);
    box(dark,lip-24,7,1,cx,-6,front+18);
    for(let i=0;i<5;i++)box(dark,12,5,2,cx+lip/2-122+18*i,-20,front+19);
    const r=(h.diameter-4)/2000;
    for(const [radius,y,height] of [[r,41,82],[r+.003,4,8],[r+.002,78,5]]){
      const pipe=new THREE.CylinderGeometry(radius,radius,height/1000,64,1,true);
      fit(pipe,steel,cx,spec.height+y,cz);
    }
    visit('module-card-images','studio-wall-hood',root,view);
  },{wall:true,open:95});
}

export function visitStudioCards(visit){
  hoodCard(visit);
  const catalogue={items:[],state:{}};
  const kitchen=id=>standardFields(catalogue,id);
  const card=(folder,name,spec,options)=>renderCard(spec,name,(root,view)=>visit(folder,name,root,view),options);
  const moduleCard=(name,spec,options)=>card('module-card-images','studio-'+name,spec,options);
  const furnitureCard=(name,spec,options)=>card('wardrobe-layout-images','studio-'+name,spec,options);
  const showInterior=new Set(['base-swing','base-corner','base-sink','wall-swing','wall-corner','tall-storage']);
  const lowerSpec=kitchenSpec(kitchen('base-drawer-unit'));
  const lower=buildCarcass(lowerSpec,{idPrefix:'reference'}).items.map(it=>({...it,
    assistant_carcass:{group_id:'reference',name:'Тумба с двумя шуфлядами',spec:lowerSpec}}));

  for(const {id} of kitchenModels){
    if(id==='base-basket')continue;
    moduleCard(id,kitchenSpec(kitchen(id)),{wall:id.startsWith('wall-'),sink:id==='base-sink',
      open:showInterior.has(id)?(id==='base-sink'?58:42):id==='base-dishwasher'?90:0,
      slide:id==='tall-cargo' ? .68 : 0});
  }
  for(const count of [2,3]){
    const fields=kitchen('base-drawer-unit');
    fields.workshop.drawers=count;
    moduleCard(count===2?'drawers-two':'drawers-three',kitchenSpec(fields));
  }
  for(const drawers of [0,1,2])for(const microwave of [false,true]){
    const fields=kitchen('tall-appliance');
    Object.assign(fields.workshop,{drawers,microwave});
    if(drawers===2)fields.workshop.alignment={lower:'reference'};
    const aligned=alignedPenalFields(fields,lower,footHeight(lowerSpec));
    moduleCard('penal-'+drawers+'-'+(microwave?'micro':'oven'),kitchenSpec(aligned),
      {openLower:drawers===0,slide:drawers ? .42 : 0});
  }
  const wardrobe=planReadyLayout({width:1000,depth:420,height:2280,thickness:18,sections:1,sectionShelves:[0],
    clearLayout:true,drawerFixing:'cam_dowel',back:true},{id:'hall'}).fields;
  wardrobe.front={swing:'pair',offset:90};
  furnitureCard('wardrobe',wardrobeSpec(wardrobe),{open:48});
  const dresser=newDresser();
  setDresserLayout(dresser,['drawers','shelves'],2);
  furnitureCard('dresser',wardrobeSpec(syncDresser(dresser)));
  furnitureCard('tv',wardrobeSpec(syncDresser(tvDresser(newDresser()))));
  for(const [desk] of deskLayouts)furnitureCard('desk-'+desk,deskSpec(newDesk(desk)));
  for(const {id,kinds,singleDoors} of dresserPresets)for(const wall of [false,true]){
    const fields=newDresser();
    setDresserLayout(fields,kinds,undefined,singleDoors);
    if(wall){fields.dresser.installation='wall';fields.elevation=300;delete fields.feet;}
    const spec=wardrobeSpec(syncDresser(fields));
    const name='dresser-'+id+(wall?'-wall':'');
    for(const open of [false,true])furnitureCard(name+'-'+(open?'open':'closed'),spec,
      {wall,open:open?52:0,slide:open ? .44 : 0});
  }
}
