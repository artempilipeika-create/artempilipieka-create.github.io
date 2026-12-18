import assert from 'node:assert/strict';
import test from 'node:test';
import {deskSpec,newDesk,setDeskLayout} from '../../backend/v2/cabinet_assets/planner/desk-layout.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {alignedPenalFields} from '../../backend/v2/cabinet_assets/planner/penal-fronts.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {fitMetalDrawer,nativeMetalDrawers,metalDrawerSystems,drawerLengthLabel} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';

const planner=(id,changes={})=>({...kitchenFields(id),handle:'118124',...changes});
const parts=(id,spec)=>buildCarcass(spec,{idPrefix:id}).items.map(item=>({...item,assistant_carcass:{group_id:id,name:id,spec}}));
const fronts=items=>items.filter(p=>p.item_id.endsWith('-face')).map(p=>[p.elevation_mm,p.height]);

test('writing desk keeps its leg space clear and places three fronts only on the chosen side',()=>{
 for(const desk of ['straight','left','right']){
  const built=buildCarcass(deskSpec({...newDesk(),desk}),{idPrefix:'desk'});
  const top=built.parts.find(p=>p.key==='top');
  assert.equal(top.label,'Столешница');
  assert.equal(top.item.width,1200);
  assert.equal(top.item.elevation_mm,732);
  assert.equal(fronts(built.items).length,desk==='straight'?0:3);
  const forward=Math.max(300,...built.items.filter(p=>p.item_id.endsWith('-face')).map(p=>p.z+p.depth/2));
  assert.equal(top.item.z+top.item.depth/2-forward,20);
  assert.equal(top.item.z-top.item.depth/2,-300);
  assert.equal(built.depth,top.item.depth);
  const spec=built.spec;
  const configured=built.items.map(item=>({...item,assistant_carcass:{group_id:'desk',spec}}));
  const fixings=nativeCarcassJoints(configured).filter(row=>row.host_blank_id==='desk:top');
  const expected=desk==='straight'?4:6;
  assert.deepEqual(fixings.map(row=>row.joint_part).sort(),[
   ...Array(expected).fill('cam'),...Array(expected).fill('dowel')
  ]);
  for(const p of built.parts.filter(p=>p.key.endsWith('-face')))assert.equal(Math.sign(p.item.x),desk==='left'?-1:1);
  assert.ok(!built.parts.some(p=>p.key==='bottom'));
 }
});

test('a saved writing desk retains all three LEGRABOX sets and adjusts only the tabletop projection',()=>{
 const create=deskSpec({...newDesk(),desk:'right',deskDrawerSystem:'legrabox-m'});
 const build=fields=>buildCarcass(deskSpec(fields),{idPrefix:'desk',metalMaterialId:'board16'});
 const original=build(create),edited=build({...create,deskOverhang:35});
 const guides=edited.items.filter(item=>item.drawer_kit);
 assert.equal(guides.length,3);
 assert.ok(guides.every(item=>item.drawer_kit.system==='legrabox-m'&&item.blank_thickness_mm===16));
 assert.deepEqual(edited.items.filter(item=>!item.item_id.endsWith(':top')),
  original.items.filter(item=>!item.item_id.endsWith(':top')));
 assert.equal(edited.depth-original.depth,15);
 const exported=nativeMetalDrawers(edited.items,id=>({name:id,thickness:16}));
 assert.equal(exported.rows.length,3);
 assert.ok(exported.rows.every(row=>row.source_sha256===metalDrawerSystems['legrabox-m'].sha));
 const straight=build({...create,desk:'straight'});
 assert.ok(straight.items.every(item=>!item.drawer_kit));
});

test('a centered pedestal leaves two clear openings and recalculates only automatic fronts',()=>{
 const fields={...newDesk('center'),width:1440,deskPedestal:{width:485,heights:[null,160,null,120]}};
 const built=buildCarcass(deskSpec(fields),{idPrefix:'center'});
 assert.deepEqual(built.spec.dividerPositions,[459,926]);
 assert.deepEqual(fronts(built.items).map(([,height])=>height),[161,160,161,120]);
 assert.ok(built.parts.filter(p=>p.key.endsWith('-face')).every(p=>p.item.x===-.5));
 assert.equal(built.drawerIssues.length,0);
 const edited=deskSpec({...structuredClone(built.spec),height:780});
 assert.deepEqual(edited.drawerBanks[1].faces.map(face=>face.height),[176,160,176,120]);
 assert.deepEqual(edited.deskPedestal.heights,[null,160,null,120]);

 setDeskLayout(fields,'right');
 const side=deskSpec(fields);
 assert.equal(side.deskPedestal,undefined);
 assert.equal(side.drawerBanks[1].faces.length,3);
 setDeskLayout(fields,'center');
 assert.equal(deskSpec(fields).deskPedestal.width,485);
 assert.throws(()=>deskSpec({...fields,width:1200}),/проём от 400 мм/);
 assert.throws(()=>deskSpec({...fields,deskPedestal:{width:485,heights:[450,250]}}),/Фасады не помещаются/);
});

test('two fronts in a Gola appliance tower reproduce the actual lower cabinet and optional upper datum',()=>{
 const refs=[...parts('lower',kitchenSpec(planner('base-drawer-unit'))),
  ...parts('upper',kitchenSpec({...kitchenFields('wall-swing'),elevation:1490}))];
 const f=kitchenFields('tall-appliance');f.handle='118124';f.workshop.drawers=2;
 f.workshop.alignment={lower:'lower',upper:'upper'};
 const fields=alignedPenalFields(f,refs,100);
 const built=buildCarcass(kitchenSpec(fields),{idPrefix:'penal'});
 assert.deepEqual(fronts(built.items),fronts(refs));
 const upper=refs.find(p=>p.item_id.startsWith('upper:door-'));
 const upperPenal=built.items.find(p=>p.item_id.startsWith('penal:door-upper-'));
 assert.equal(upperPenal.elevation_mm+upperPenal.height,upper.elevation_mm+upper.height);
 const supports=built.items.filter(p=>['oven-support','micro-support','appliance-cap'].some(k=>p.item_id.endsWith(k)));
 const lowerTop=Math.max(...fronts(refs).map(([y,height])=>y+height));
 assert.equal(supports[0].elevation_mm-lowerTop,30);
 assert.equal(supports[1].elevation_mm-supports[0].elevation_mm-supports[0].height,595);
 assert.equal(supports[2].elevation_mm-supports[1].elevation_mm-supports[1].height,380);
 assert.equal(upperPenal.elevation_mm-supports[2].elevation_mm,1.5);
 const profiles=globalThis.MF_BLANKS_NATIVE.doorHardwareItems(parts('penal',built.spec)).filter(row=>row.wardrobe_profile);
 assert.deepEqual(profiles.map(row=>row.article),['118124','118129']);
 assert.equal(profiles[0].position.y,supports[0].elevation_mm);
});

test('a lower oven tower door reserves the Gola grip below the oven shelf',()=>{
 const fields={...kitchenFields('tall-appliance'),handle:'92255',orientation:'horizontal',
  penalLowerHandle:{article:'118124',edge:'free',from:'center',offset:0,inset:0},
  workshop:{drawers:0,microwave:false,ovenLevel:738}};
 const items=parts('penal',kitchenSpec(fields));
 const get=key=>items.find(p=>p.item_id==='penal:'+key);
 const support=get('oven-support'),door=get('door-lower-left'),side=get('left');
 const handleRows=globalThis.MF_BLANKS_NATIVE.doorHardwareItems(items);
 const gola=handleRows.find(row=>row.article==='118124');
 assert.equal(support.elevation_mm,gola.position.y);
 assert.equal(gola.position.y-door.elevation_mm-door.height,30);
 assert.equal(support.z+support.depth/2,side.z+side.depth/2-5);
 assert.equal(get('appliance-cap').elevation_mm-support.elevation_mm-support.height,595);
 assert.equal(handleRows.find(row=>row.article==='92255').host_blank_id,'penal:door-upper-left');
});

test('appliance tower drawer alignment keeps its own handle spacing',()=>{
 const refs=parts('lower',kitchenSpec(planner('base-drawer-unit',{handle:'none'})));
 const f=kitchenFields('tall-appliance');
 f.handle='92255';f.workshop.drawers=2;f.workshop.alignment={lower:'lower'};
 f.penalLowerHandle={article:'118124',edge:'top',from:'center',offset:0,inset:0};
 const spec=kitchenSpec(alignedPenalFields(f,refs,100));
 const built=buildCarcass(spec,{idPrefix:'penal'});
 const [[refBottom],[refUpper,refHeight]]=fronts(refs);
 const [[bottom,height],[upper,upperHeight]]=fronts(built.items);
 assert.deepEqual([bottom,upper+upperHeight],[refBottom,refUpper+refHeight]);
 assert.equal(upper-(bottom+height),30);
 assert.equal(spec.front.handles['door-upper-left'].article,'92255');
});

test('the aligned appliance tower clears both MONBLAN pulls and exports their fittings at the adjusted edges',()=>{
 const lower=kitchenSpec(planner('base-drawer-unit',{width:700,height:762,orientation:'horizontal',handle:'92255'}));
 const fields=planner('tall-appliance',{orientation:'horizontal',handle:'92255',workshop:{drawers:1,microwave:true,alignment:{lower:'lower'}}});
 const spec=kitchenSpec(alignedPenalFields(fields,parts('lower',lower),100));
 const built=buildCarcass(spec,{idPrefix:'penal'});
 const items=built.items.map(item=>({...item,assistant_carcass:{spec,group_id:'penal'}}));
 const get=key=>items.find(item=>item.item_id==='penal:'+key);
 const oven=get('oven-support'),micro=get('micro-support'),cap=get('appliance-cap');
 const upper=get('door-upper-left'),drawer=get('drawer-0-0-face');
 assert.deepEqual([oven.elevation_mm,micro.elevation_mm,cap.elevation_mm],[462,1075,1473]);
 assert.deepEqual([upper.elevation_mm,upper.height,drawer.elevation_mm,drawer.height],[1474.5,624,101.5,377]);
 assert.deepEqual([oven.depth,micro.depth,cap.depth],[495,495,495]);
 assert.equal(upper.z-upper.depth/2-(cap.z+cap.depth/2),5);
 assert.equal(drawer.z-drawer.depth/2-(oven.z+oven.depth/2),5);
 assert.deepEqual(built.hingeConflicts,[]);
 assert.deepEqual(built.drawerIssues,[]);
 const native=globalThis.MF_BLANKS_NATIVE;
 assert.deepEqual(native.doorHardwareItems(items).map(row=>[row.article,row.host_blank_id,row.position.y]),[
  ['92255',upper.item_id,upper.elevation_mm],['92255',drawer.item_id,drawer.elevation_mm+drawer.height]
 ]);
 assert.equal(native.hingeItems(items).filter(row=>row.joined_panel_id===upper.item_id).length,2);
 assert.equal(native.drawerItems(items).filter(row=>row.article==='114797').length,2);
 const joints=nativeCarcassJoints(items);
 for(const shelf of [oven,micro,cap]){
  assert.equal(joints.filter(row=>row.joined_panel_id===shelf.item_id&&row.position.y===shelf.elevation_mm+shelf.height/2).length,4);
 }
});

test('a change in depth selects the exact cached runner and preserves both finished fronts and materials',()=>{
 const shape=(width,depth)=>buildCarcass(kitchenSpec(planner('base-drawer-unit',{
  width,depth,drawerSystems:['legrabox-c','legrabox-m']
 })),{idPrefix:'lower',metalMaterialId:'board16'});
 const initial=shape(600,510),deep=shape(650,550);
 assert.deepEqual(fronts(deep.items),fronts(initial.items));
 const floors=b=>b.items.filter(it=>it.drawer_kit);
 assert.equal(floors(deep)[0].width-floors(initial)[0].width,50);
 assert.deepEqual(floors(deep).map(it=>[it.depth,it.blank_thickness_mm,it.body_variant_id]),[[490,16,'board16'],[490,16,'board16']]);
 const exportRows=nativeMetalDrawers(deep.items,id=>({name:id,thickness:16}));
 assert.equal(exportRows.rows.length,2);
 assert.equal(exportRows.suppress.size,4);
 assert.equal(exportRows.rows[0].source_sha256,metalDrawerSystems['legrabox-c'].sha);
 assert.equal(exportRows.rows[0].target.width,614);
 assert.equal(exportRows.rows[0].target.depth,550);
 const longer=shape(600,575),row=nativeMetalDrawers(longer.items,()=>({thickness:16})).rows[0];
 assert.equal(row.runner_article,'750.5501S');
 assert.equal(floors(longer)[0].depth,540);
 assert.deepEqual(fronts(longer.items),fronts(initial.items));
 for(const depth of [455,464]){
  const compact=shape(600,depth);
  assert.equal(compact.drawerBanks[0].faces[0].metal.kit.length,400);
  const [runner]=nativeMetalDrawers(compact.items,()=>({thickness:16})).rows;
  assert.equal(runner.target.depth,454);
  assert.equal(runner.position.z+runner.target.depth/2,compact.drawerBanks[0].faces[0].metal.z);
 }
});

test('the verified AKS columns are distinct from low pull-out dryers',()=>{
 for(const cargo of ['114070','114071','115608','115609']){
  const fields=kitchenFields('tall-cargo');
  fields.workshop.cargo=cargo;fields.width=['114071','115609'].includes(cargo)?400:300;
  const built=buildCarcass(kitchenSpec(fields),{idPrefix:'cargo'});
  assert.equal(built.spec.shelves,0);
  assert.equal(built.doors.length,0);
  assert.equal(built.items.filter(p=>p.item_id.endsWith(':tall-cargo-face')).length,1);
  assert.throws(()=>kitchenSpec({...fields,height:1800}),/1920–2250/);
 }
});

test('Blum C · original ranges select complete pinned pairs including 550 and explain the actual clear depth',()=>{
 for(const [system,first,inside] of [['legrabox-c',565,false],['legrabox-inner-c',563,true]]){
  const fit=clearDepth=>fitMetalDrawer(system,{clearDepth,mountWidth:564,facadeHeight:329,inside});
  assert.deepEqual([first-1,first,first+99,first+100].map(d=>fit(d).kit.length),[500,550,550,650]);
  assert.match(drawerLengthLabel(fit(first-5)),/для 550 мм добавьте 5 мм/);
  assert.match(drawerLengthLabel(fit(first)),/550 мм · арт. 750.5501S/);
  assert.throws(()=>fit(297),/Не хватает/);
  const {kit}=fit(595);
  assert.equal(kit.boards.bottom.z,inside?-543:-540);
  assert.deepEqual(kit.fragment.frame,[160,inside?191:195,10]);
  assert.equal(kit.hardware[0].unit,'set');
 }
});

test('Blum C · direct 550 donor is mounted by its front plane for both executions at every rotation',()=>{
 const seen=new Set();
 for(const inside of [true,false]){
  const system=inside?'legrabox-inner-c':'legrabox-c';
  const fit=fitMetalDrawer(system,{clearDepth:595,mountWidth:564,facadeHeight:329,inside});
  seen.add(fit.kit.fragment.sha);
  for(const rotation of [0,90,180,270]){
   const at={x:170,z:310},offset=inside?3:0;
   const move=dz=>[{x:at.x,z:at.z+dz},{x:at.x-dz,z:at.z},{x:at.x,z:at.z-dz},{x:at.x+dz,z:at.z}][rotation/90];
   const floor={item_id:'u:drawer-0-0-bottom',width:529,depth:540,elevation_mm:125.4,rotation,
    ...move(-270-offset),drawer_kit:{system,depth:595,height:329}};
   const rear={item_id:'u:drawer-0-0-rear'};
   const {rows:[row],suppress}=nativeMetalDrawers([floor,rear],()=>({thickness:16}));
   assert.equal(suppress.size,2);
   assert.deepEqual(row.position,{...move(5),y:100});
   assert.deepEqual(row.target,{width:564,height:inside?191:195,depth:10});
   assert.equal(row.runner_article,'750.5501S');
   assert.equal(row.source_sha256,fit.kit.fragment.sha);
   assert.ok(row.source_file.includes('L=550'));
   assert.equal(row.source_file.includes('внутр.'),inside);
  }
 }
 assert.equal(seen.size,2);
});

test('Blum C · an inset back or a door changes available depth, not the board deductions',()=>{
 const base={recipe:'shelves',width:600,height:2000,thickness:18,shelves:0,sections:1,back:true,elevation:0,
  shelfSetback:20,shelfGap:0,edgeThickness:1,edgePolicy:'front',sectionShelves:[0],
  drawerBanks:[{kind:'internal',faces:[{height:300,system:'legrabox-inner-c'}]}]};
 const make=(depth,options={})=>buildCarcass(wardrobeSpec({...base,depth,...options}),{idPrefix:'bank',metalMaterialId:'board16'});
 const built=make(600), b=built.drawerBanks[0], row=b.faces[0].metal;
 assert.equal(row.kit.length,550);
 assert.equal(row.clearDepth,579);
 assert.equal(make(580).drawerBanks[0].faces[0].metal.kit.length,500);
 assert.equal(make(600,{backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:18}}).drawerBanks[0].faces[0].metal.kit.length,500);
 const floor=built.items.find(i=>i.drawer_kit);
 assert.equal(floor.width,529);assert.equal(floor.depth,540);
 assert.equal(floor.z+270,row.z-3);
 assert.ok(!built.items.some(i=>i.item_id.endsWith('-face')));
 assert.equal(nativeMetalDrawers(built.items,()=>({thickness:16})).rows[0].position.z,row.z+5);
});
