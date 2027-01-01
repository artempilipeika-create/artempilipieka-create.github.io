import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec,kitchenHinges,kitchenRails,kitchenModels} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {prepareAssistantPlan,applyAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {applyKitchenFacadeMaterial,applyKitchenParameters,kitchenMaterials,kitchenRow,lowerMembers,standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {selectedCarcass,fitSavedKitchenDrawers} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {kitchenFeet,isVitrine} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {putKitchenTrim,fitKitchenTrims} from '../../backend/v2/cabinet_assets/planner/kitchen-trims.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {fixturePlans} from '../../backend/v2/cabinet_assets/planner/worktop-fixtures.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {KITCHEN_OAK_FRONT,KITCHEN_PLANNING_DEFAULTS,kitchenManualOverrides} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {DEFAULT_MATERIALS,kitchenRuns,productionParts,sourceProduction} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

function project(){
 const state={room:{width:5000,height:2700,depth:3600,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function assemble(adapter,id,fields,action='create'){
 const plan=prepareAssistantPlan(adapter,{action,spec:kitchenSpec(fields)},{id,cabinetName:id});
 applyAssistantPlan(adapter,plan);
 return plan.items;
}
test('appliance panels stop at the two platforms, preserve the door heights and resize the lower drawer',()=>{
 const make=(changes={})=>{
  const a=project(),f=kitchenFields('tall-appliance');
  Object.assign(f.workshop,changes);
  const items=assemble(a,'t',f);
  return Object.fromEntries(items.map(it=>[it.item_id.split(':').at(-1),it]));
 };
 for(const microwave of [false,true]){
  const open=make({microwave}),both=make({microwave,lowerBack:true});
  assert.equal(open['appliance-back-lower'],undefined);
  assert.equal(open.left.blank_machining.length,1);
  assert.equal(open['drawer-0-0-bottom'].depth,496);
  assert.equal(both['drawer-0-0-bottom'].depth,446);
  for(const key of ['drawer-0-0-face','door-upper-left','oven-support','appliance-cap'])
   assert.deepEqual([open[key].elevation_mm,open[key].height],[both[key].elevation_mm,both[key].height]);
  const upper=both['appliance-back-upper'],lower=both['appliance-back-lower'];
  assert.equal(upper.elevation_mm,both['appliance-cap'].elevation_mm+18);
  assert.equal(lower.elevation_mm+lower.height,both['oven-support'].elevation_mm);
  assert.equal(upper.elevation_mm+upper.height,both.top.elevation_mm);
  for(const [side,face] of [['left',0],['right',1]]){
   const host=both[side];
   assert.equal(host.blank_machining.length,2);
   for(const [i,panel] of [upper,lower].entries()){
    assert.deepEqual([panel.width,panel.depth,panel.blank_edge_code],[572,3,'0000']);
    const op=host.blank_machining[i];
    assert.deepEqual([op.kind,op.edge,op.face,op.offset,op.width,op.depth],['groove','x0',face,50,4,5]);
    assert.equal(op.start+host.elevation_mm,panel.elevation_mm);
    assert.equal(host.height-op.start-op.end,panel.height);
   }
  }
 }
});

test('Z1 belongs to the upper leaf alone and its board is fastened to the cap, with manual HDF retained',()=>{
 for(const swing of ['left','right']){
  const a=project(),f=kitchenFields('tall-appliance');f.swing=swing;
  Object.assign(f.workshop,{upperVitrine:true,drawers:0});
  const items=assemble(a,'z',f),part=k=>items.find(p=>p.item_id==='z:'+k);
  const insert=part('appliance-insert'),cap=part('appliance-cap');
  assert.equal(part('door-upper-'+swing).blank_front_frame,'Z1');
  assert.ok(!part('door-lower-'+swing).blank_front_frame);
  assert.equal(insert.elevation_mm,cap.elevation_mm+cap.height);
  assert.equal(insert.z-insert.depth/2,cap.z-cap.depth/2);
  assert.equal(insert.z+insert.depth/2,part('shelf-0-0').z-part('shelf-0-0').depth/2);
  assert.ok(!part('left').blank_machining?.length);
  const joints=nativeCarcassJoints(items).filter(p=>p.joined_panel_id===insert.item_id);
  assert.equal(joints.filter(p=>p.host_blank_id===cap.item_id).length,2);
  assert.equal(joints.filter(p=>p.joint_part==='cam').length,6);
  const edit=kitchenFields('tall-appliance',insert.assistant_carcass.spec);
  edit.workshop.upperBack='hdf';
  const saved=kitchenSpec(edit);
  assert.equal(kitchenFields('tall-appliance',saved).workshop.upperBack,'hdf');
  assert.equal(saved.front.hinges['door-upper-'+swing].article,'71T950A-ONS');
  assert.ok(buildCarcass(saved).parts.some(p=>p.key==='appliance-back-upper'));
 }
});

test('a double wall filler extends the top on either end without shifting a sink or duplicating the return',()=>{
 for(const side of ['left','right'])for(const rotation of [0,90,180,270]){
  const a=project(),id=saveKitchen(a,{fields:standardFields(a,'base-sink'),rowPosition:{x:0,z:0,elevation_mm:0,rotation}});
  const before=fixturePlans(a.items,a.room)[0];
  const tr=putKitchenTrim(a,{cabinet_id:id,mount:'wall',width_mm:50,side,projection_mm:0});
  const items=fitKitchenTrims(tr.next,a.room),after=fixturePlans(items,a.room)[0];
  assert.equal(items.length,a.items.length+3);
  assert.equal(kitchenRuns(items,a.room)[0].countertopActualLengthMm,650);
  assert.ok(!before.error&&!after.error);
  assert.deepEqual([after.x,after.y,after.z],[before.x,before.y,before.z]);
  const joints=nativeCarcassJoints(items).filter(j=>j.joined_panel_id?.endsWith(':kitchen-post'));
  assert.equal(joints.length,4);
  assert.ok(joints.every(j=>j.host_blank_id.endsWith(':kitchen-liner')));
  assert.equal(putKitchenTrim(a,{cabinet_id:id,mount:'overlay',height_mm:600,side,projection_mm:18}).items.length,1);
 }
});

test('base and tall plinth ends follow actual filler widths, preserving depth and respecting a floor-length trim',()=>{
 for(const type of ['base-sink','tall-appliance','tall-vitrine'])for(const rotation of [0,90,180,270]){
  const a=project(),id=saveKitchen(a,{fields:standardFields(a,type),rowPosition:{x:0,z:0,elevation_mm:0,rotation}});
  const toe=()=>a.items.find(p=>p.item_id===id+':plinth'),original=toe(),datum=localPoint(original,rotation);
  const tower=type.startsWith('tall-');
  function add(side,width_mm,start='plinth'){
   const setup={cabinet_id:id,mount:'wall',width_mm,side,projection_mm:0,...(tower?{tier:'tall',start,joints_mm:[1200]}:{})};
   const result=putKitchenTrim(a,setup);
   assert.ok(!result.next.some(p=>p.kitchen_trim?.part===-1));
   a.state.items=result.next;
  }
  function check(left,right){
   const p=toe(),pos=localPoint(p,rotation);
   assert.deepEqual([p.width,p.blank_length_mm,p.height,p.depth,pos.x,pos.z,p.elevation_mm,p.blank_edge_code],
    [original.width+left+right,original.width+left+right,original.height,original.depth,datum.x+(right-left)/2,datum.z,original.elevation_mm,'1111']);
  }
  add('right',50);check(0,50);
  add('left',41.5);check(41.5,50);
  add('right',68);check(41.5,68);
  a.state.items=fitKitchenTrims(a.items,a.room);check(41.5,68);
  if(tower){add('left',41.5,'floor');check(0,68);}
  for(const s of ['left','right'])a.remove(a.items.find(p=>p.kitchen_trim?.side===s).item_id);
  check(0,0);assert.ok(!toe().blank_plinth_joint);
 }
});

test('the project handles for the lower kitchen row and appliance tall unit are independent',()=>{
 const a=project(),pull=(article,edge)=>({article,edge,from:'center',offset:0,inset:50});
 const legacy={...KITCHEN_PLANNING_DEFAULTS,lowerHandle:pull('92253','top')};
 applyKitchenParameters(a,legacy,true);
 const add=(id,x,fields)=>saveKitchen(a,{fields,rowPosition:{x,z:-1150,rotation:0,elevation_mm:0}});
 const lower=add('base-swing',-1200,standardFields(a,'base-swing'));
 const door=add('tall-appliance',-300,{...standardFields(a,'tall-appliance'),handle:'92255',orientation:'horizontal',
  workshop:{...standardFields(a,'tall-appliance').workshop,drawers:0}});
 const drawers=add('tall-appliance',900,{...standardFields(a,'tall-appliance'),handle:'92255',orientation:'horizontal'});
 const get=id=>a.items.find(it=>it.item_id===id+':left').assistant_carcass.spec;
 assert.equal(get(door).front.handles['door-lower-left'].article,'92255');
 assert.equal(get(drawers).drawerBanks[0].faces[0].handle.article,'92255');

 const settings={...legacy,lowerHandle:pull('79080','top'),penalLowerHandle:pull('92253','top')};
 applyKitchenParameters(a,settings,true);
 assert.equal(get(lower).front.handles['door-left'].article,'79080');
 for(const id of [door,drawers]){
  assert.equal(get(id).front.handles['door-upper-left'].article,'92255');
  assert.deepEqual(kitchenFields('tall-appliance',get(id)).penalLowerHandle,settings.penalLowerHandle);
 }
 assert.equal(get(door).front.handles['door-lower-left'].article,'92253');
 assert.equal(get(drawers).drawerBanks[0].faces[0].handle.article,'92253');

 applyKitchenParameters(a,{...settings,penalLowerHandle:pull('118124','top')},true);
 for(const id of [door,drawers]){
  assert.equal(get(id).front.topProfile,true);
  assert.equal(get(id).front.handles['door-upper-left'].article,'92255');
 }
 assert.equal(get(door).front.handles['door-lower-left'],undefined);
 assert.equal(get(drawers).drawerBanks[0].faces[0].handle,undefined);

 applyKitchenParameters(a,{...settings,penalLowerHandle:null},true);
 assert.equal(get(drawers).drawerBanks[0].faces[0].handle.article,'92255');
});
test('each kitchen cabinet supports zero to three removable shelves with the correct material and fittings',()=>{
 for(const model of kitchenModels.filter(m=>!m.defaultWidth&&!['base-basket','wall-loft'].includes(m.id)))for(let shelves=0;shelves<=(model.id==='base-sink'?0:3);shelves++){
  const fields={...kitchenFields(model.id),autoShelves:false,shelves,swing:'pair',width:800};
  const spec=kitchenSpec(fields),built=buildCarcass(spec,{idPrefix:'cabinet'});
  const boards=built.items.filter(it=>it.item_id.includes(':shelf-'));
  assert.equal(boards.length,shelves);
  assert.ok(boards.every(p=>isVitrine(model.id)?p.blank_shelf==='4/48846'&&p.blank_thickness_mm===4:p.blank_thickness_mm===18));
  assert.equal(built.hingeLocations.length,4);
  assert.equal(built.hingeConflicts.length,0);
  assert.equal(kitchenFields(model.id,spec).hinge,fields.hinge);
 }
});
test('mounted hinges require the actual side gap, including after a kitchen edit',()=>{
 const has=(sku,gap)=>kitchenHinges('base-swing',gap).some(p=>p.article===sku);
 assert.equal(has('H306A02'),false);
 assert.equal(has('H306A02',1),true);
 assert.equal(has('9071205',1),false);
 assert.equal(has('9071205',1.5),true);
 const fields={...kitchenFields('base-swing'),swing:'right',hinge:'H306A02'};
 assert.throws(()=>kitchenSpec(fields),/совместимую/);
 const spec=kitchenSpec({...fields,facadeGaps:{side:1,top:2,bottom:2,between:3}});
 const again=kitchenSpec(kitchenFields('base-swing',spec));
 assert.equal(again.front.hinges['door-right'].article,'H306A02');
 assert.equal(again.facadeGaps.side,1);
 const result=buildCarcass(again,{idPrefix:'mount'});
 assert.equal(result.items.find(t=>t.item_id==='mount:door-right').width,again.width-2);
});
test('door compatibility, handedness and hinge SKU survive a round trip',()=>{
 for(const m of kitchenModels.filter(m=>!m.defaultWidth&&!['base-basket','wall-loft'].includes(m.id)))for(const hinge of kitchenHinges(m.id)){
  const f={...kitchenFields(m.id),swing:'right',hinge:hinge.article};
  const s=kitchenSpec(f),built=buildCarcass(s,{idPrefix:'model'});
  assert.equal(s.front.hinges['door-right'].article,hinge.article);
  assert.equal(kitchenFields(m.id,s).swing,'right');
  assert.ok(built.items.some(p=>p.item_id==='model:door-right'));
 }
 const base=kitchenFields('base-swing');
 assert.throws(()=>kitchenSpec({...base,width:601}),/две двери/);
 assert.throws(()=>kitchenSpec({...base,width:1201,swing:'pair'}),/1200/);
 assert.throws(()=>kitchenSpec({...base,hinge:'71B950A'}),/совместимую/);
});
test('kitchen elevations and finishes apply together while a manual handle survives replanning',()=>{
 const a=project(),initial={...KITCHEN_PLANNING_DEFAULTS,apron:550,upperTop:'filler',
  lowerHandle:{article:'79080',edge:'top',from:'start',offset:70,inset:50}};
 applyKitchenParameters(a,initial,true);
 const add=(id,x)=>saveKitchen(a,{fields:standardFields(a,id),rowPosition:{x,z:-1150,rotation:0,elevation_mm:standardFields(a,id).elevation}});
 const lower=add('base-swing',-800),upper=add('wall-swing',-800);
 const get=id=>a.items.find(it=>it.item_id===id+':left').assistant_carcass.spec;
 assert.equal(get(lower).height,722);
 assert.deepEqual(get(lower).front.handles['door-left'],{article:'79080',edge:'top',from:'start',offset:70,inset:50});
 assert.equal(get(upper).elevation,1410);
 assert.equal(get(upper).surround.cap.height,570);
 a.select(lower+':left');
 const current=selectedCarcass(a),before=kitchenFields('base-swing',get(lower)),after={...before,handle:'none'};
 after.kitchenOverrides=kitchenManualOverrides(before,after);
 saveKitchen(a,{current,fields:after});
 applyKitchenParameters(a,{...initial,lowerHeight:870,apron:600,upperTop:'ceiling'},true);
 assert.equal(get(lower).height,732);
 assert.deepEqual(get(lower).kitchenOverrides,['handle']);
 assert.equal(get(lower).front.handles,undefined);
 assert.equal(get(upper).elevation,1470);
 assert.equal(get(upper).height,1230);
 assert.equal(get(upper).surround,undefined);
 assert.deepEqual(new Set(a.items.filter(it=>it.blank_axis==='front').map(it=>it.body_variant_id)),new Set([KITCHEN_OAK_FRONT]));
 const previous=structuredClone(a.state);
 assert.throws(()=>applyKitchenParameters(a,{...initial,upperTop:'filler',upperHeight:1280},true),/фальшпанели/);
 assert.deepEqual(a.state,previous);
});

test('one kitchen decor updates every drawer front in assembled and native cabinets',()=>{
 const a=project(),old=DEFAULT_MATERIALS.plinthMaterialId,body=DEFAULT_MATERIALS.body_variant_id;
 a.state.kitchenParameters={...KITCHEN_PLANNING_DEFAULTS,frontMaterialId:old};
 const fields=standardFields(a,'base-drawer-unit');
 fields.workshop.drawers=3;
 const id=saveKitchen(a,{fields,rowPosition:{x:-850,z:-1150,rotation:0,elevation_mm:0}});
 const generated=a.items.filter(it=>it.item_id.startsWith(id+':'));
 const faces=generated.filter(it=>it.item_id.endsWith('-face'));
 assert.equal(faces.length,3);
 assert.ok(faces.every(it=>it.body_variant_id===old));
 const side=generated.find(it=>it.item_id===id+':left');
 const key=it=>it.item_id.slice(id.length+1);
 for(const it of generated){
  it.assistant_carcass.spec.kitchenMaterials.parts={[key(faces[1])]:'individual-front',left:'individual-side'};
  it.assistant_carcass.spec.kitchenOverrides=['front','handle'];
 }
 faces[1].body_variant_id='individual-front';
 side.body_variant_id='individual-side';
 const variant=globalThis.MF_DRAWERS.variants.find(v=>v.drawers===3)??globalThis.MF_DRAWERS.variants[0];
 const native={item_id:'native',module_type:'base_cabinet',bazis_id:variant.id,bazis_file:variant.source_file,bazis_sha256:variant.source_sha256,
  width:600,height:820,depth:510,drawers:3,base:'legs100',layout:'drawers',body_variant_id:body,front_variant_id:old};
 const nativeParts=it=>productionParts(it,{production:sourceProduction(it)});
 const nativeFaces=nativeParts(native).filter(p=>p.role==='front');
 assert.ok(nativeFaces.length>1);
 native.part_materials={[nativeFaces.at(-1).key]:'individual-front',bottom:'individual-bottom'};
 a.state.items.push(native);
 assert.equal(applyKitchenFacadeMaterial(a,KITCHEN_OAK_FRONT),faces.length+nativeFaces.length);
 const updated=a.items.filter(it=>faces.some(p=>p.item_id===it.item_id));
 assert.ok(updated.every(it=>it.body_variant_id===KITCHEN_OAK_FRONT));
 const spec=updated[0].assistant_carcass.spec;
 assert.deepEqual(spec.kitchenOverrides,['handle']);
 assert.deepEqual(spec.kitchenMaterials.parts,{left:'individual-side'});
 assert.equal(a.items.find(it=>it.item_id===side.item_id).body_variant_id,'individual-side');
 assert.equal(a.state.kitchenParameters.frontMaterialId,KITCHEN_OAK_FRONT);
 const saved=JSON.parse(JSON.stringify(a.items.at(-1)));
 assert.deepEqual(saved.part_materials,{bottom:'individual-bottom'});
 assert.ok(nativeParts(saved).filter(p=>p.role==='front').every(p=>p.material.variant_id===KITCHEN_OAK_FRONT));
});

test('neighboring bases share a 38 × 600 worktop and editing one cabinet preserves the other groups',()=>{
 const a=project(),f=kitchenFields('base-swing');
 const first=assemble(a,'base1',f),second=assemble(a,'base2',f);
 const upper=assemble(a,'upper',kitchenFields('wall-swing')),vitrine=assemble(a,'vitrine',kitchenFields('wall-vitrine'));
 const at=parts=>parts[0].assistant_carcass.position;
 assert.equal(at(second).x-at(first).x,600);assert.equal(at(second).z,at(first).z);
 assert.equal(at(upper).x,at(first).x);assert.equal(at(vitrine).x-at(upper).x,600);
 const runs=kitchenRuns(a.items,a.room);
 assert.equal(runs.length,1);
 const [counter]=runs[0].parts;assert.deepEqual(counter.size,{x:1200,y:38,z:600});
 assert.equal(counter.position.y,839);
 assert.equal(runs[0].position.z,-a.room.depth/2);
 assert.equal(runs[0].parts.length,1);
 const collected=structuredClone(a.items.filter(p=>p.assistant_carcass.group_id!=='base1'));
 a.select(first[0].item_id);
 const updated=assemble(a,'base1',{...f,shelves:3,swing:'right',hinge:'71B3550'},'update');
 assert.equal(updated.filter(p=>p.item_id.includes(':shelf-')).length,3);
 assert.deepEqual(a.items.filter(p=>p.assistant_carcass.group_id!=='base1'),collected);
 assert.ok(updated.every(p=>p.module_type==='blank'&&!p.bazis_file&&!p.bazis_sha256));
 const joints=nativeCarcassJoints(updated);
 for(const k of ['rail-front','rail-rear'])assert.equal(joints.filter(j=>j.joined_panel_id==='base1:'+k).length,4);
});

test('all kitchen rail pull SKUs persist in both orientations with mirrored two-door placement',()=>{
 for(const [handle] of kitchenRails)for(const orientation of ['horizontal','vertical']){
  const f={...kitchenFields('base-swing'),width:1200,height:1100,swing:'pair',handle,orientation};
  const spec=kitchenSpec(f),fields=kitchenFields('base-swing',spec);
  assert.equal(fields.handle,handle);assert.equal(fields.orientation,orientation);
  const l=spec.front.handles['door-left'],r=spec.front.handles['door-right'];
  assert.deepEqual([l.edge,r.edge],orientation==='vertical'?['right','left']:['top','top']);
 }
});

test('source standards, mixed shelf construction and full-height light share the same machining',()=>{
 const parts=id=>buildCarcass(kitchenSpec(kitchenFields(id)),{idPrefix:id}).parts;
 const board=(p,k)=>p.find(x=>x.key===k).item;
 const lower=parts('base-swing'),upper=parts('wall-swing'),v=parts('wall-vitrine');
 assert.deepEqual([board(lower,'shelf-0-0').width,board(lower,'shelf-0-0').depth,board(lower,'back').width,board(lower,'back').height],[564,505,596,716]);
 assert.deepEqual([board(upper,'shelf-0-0').width,board(upper,'shelf-0-0').depth],[562,312]);
 assert.deepEqual([board(v,'shelf-0-0').width,board(v,'shelf-0-0').depth,board(v,'shelf-0-0').height],[556,312,4]);
 for(const side of ['left','right']){const p=board(v,side),op=p.blank_machining[0];assert.equal(op.start,9);assert.equal(op.end??0,0);assert.equal(p.blank_length_mm-op.start,711);assert.equal(op.offset+op.width/2,158.5);}
 const f=kitchenFields('base-vitrine');f.shelfChoices=['board/confirmat','6/48846','board/cam_dowel'];f.shelves=3;f.lightAxis=61;f.lightStart=7;f.lightEnd=0;
 const b=buildCarcass(kitchenSpec(f),{idPrefix:'m'});assert.deepEqual(b.parts.filter(p=>p.key.startsWith('shelf')).map(p=>p.item.blank_thickness_mm),[18,6,18]);
 assert.equal(b.parts[0].item.blank_machining[0].offset+8.75,61);
 assert.deepEqual(new Set(kitchenFeet.filter(p=>p.category==='plinth').map(p=>p.height)),new Set([60,100,120,150]));
 assert.ok(kitchenFeet.every(p=>p.height!==80));
});
test('shelf setbacks use the side front, preserve the back and respect local installation space',()=>{
 for(const id of ['base-swing','base-corner','wall-corner','wall-swing','wall-vitrine','tall-storage','tall-vitrine','tall-open','tall-appliance','wall-loft','wall-dryer','tall-cargo']){
  const f=standardFields(project(),id);
  if(id==='wall-loft')Object.assign(f,{height:500,shelves:1});
  if(id==='tall-cargo')Object.assign(f,{height:2350,workshop:{...f.workshop,cargoMode:'shelf',cargoAuto:false}});
  if(id==='wall-dryer')Object.assign(f,{height:862,width:800,swing:'pair',dryerArticle:'38402',dryerSide:'right',dryerCount:1,dryerFull:false});
  const spec=kitchenSpec(f),{parts}=buildCarcass(spec,{idPrefix:id});
  const get=key=>parts.find(p=>p.key===key).item;
  const shelves=parts.filter(p=>/^(shelf-.+|oven-support|micro-support|appliance-cap|cargo-upper-support)$/.test(p.key));
  assert.ok(shelves.length,id);
  for(const {item:p,key} of shelves){
   const side=get('left'),inset=key.startsWith('shelf-dryer-')?18:id==='wall-loft'?50:5;
   assert.equal(side.z+side.depth/2-p.z-p.depth/2,inset,id+' '+key);
   assert.equal(p.depth,p.blank_width_mm);
   if(key.startsWith('shelf-dryer-'))assert.equal(p.depth,get('niche-0-0-divider').depth);
  }
 }
 const f=kitchenFields('wall-swing');
 f.backMount={kind:'groove',layout:'sides',width:4,depth:5,offset:46};
 const spec=kitchenSpec(f),get=s=>buildCarcass(s).parts.find(p=>p.key==='shelf-0-0').item;
 const fresh=get(spec),saved=get({...spec,shelfSetback:0});
 assert.equal(fresh.depth,spec.depth-50-5);
 assert.equal(saved.depth,spec.depth-50);
 assert.equal(fresh.z-fresh.depth/2,saved.z-saved.depth/2);
});

test('a standard sink, selectable installed heights and per-panel materials survive rebuilds',()=>{
 const a=project(),add=id=>saveKitchen(a,{fields:standardFields(a,id)}),one=add('base-swing'),two=add('base-sink'),three=add('base-vitrine');
 const members=lowerMembers(a.items);assert.deepEqual(kitchenRow(members,one).map(c=>c.id),[one,two,three]);
 const sink=a.items.filter(p=>p.assistant_carcass.group_id===two);
 assert.equal(sink.filter(p=>p.item_id.includes(':rail-')&&p.blank_axis==='back').length,3);
 assert.ok(!sink.some(p=>p.item_id.endsWith(':back')));
 assert.equal(nativeCarcassJoints(sink).filter(p=>p.joined_panel_id.includes(':rail-')).length,6);
 assert.equal(fixturePlans(a.items,a.room)[0].y,858);
 const cfg=id=>{a.select(id+':left');const current=selectedCarcass(a),fields=kitchenFields(current.metadata.spec.kitchenModel,current.metadata.spec);fields.materials=kitchenMaterials(current);return {fields,current};};
 const upper=add('wall-vitrine');
 const entry=cfg(one);entry.fields.height=800;
 const custom='91518079-f405-4256-984c-c6a256c16960',global='178978ec-3e85-4938-9472-b14df7c0dc65';
 entry.fields.materials.parts.left=custom;saveKitchen(a,{...entry,heightIds:[one,two,three]});
 assert.equal(fixturePlans(a.items,a.room)[0].y,938);
 assert.equal(a.items.find(i=>i.item_id===upper+':left').assistant_carcass.spec.elevation,1538);
 const other=cfg(three);other.fields.materials.body=global;saveKitchen(a,{...other,wholeKitchen:true,materialRoles:['body']});
 assert.equal(a.items.find(i=>i.item_id===one+':left').body_variant_id,custom);
 assert.equal(a.items.find(i=>i.item_id===one+':right').body_variant_id,global);
 assert.equal(a.items.find(i=>i.item_id===three+':shelf-0-0').body_variant_id,null);
 const end=cfg(two);end.fields.feet='86505';end.fields.height=840;saveKitchen(a,end);
 assert.ok(lowerMembers(a.items).every(p=>p.height===900));assert.equal(standardFields(a,'wall-swing').elevation,1538);
 const before=structuredClone(a.items),invalid=cfg(one);invalid.fields.width=730;
 assert.throws(()=>saveKitchen(a,invalid),/две двери/);assert.deepEqual(a.items,before);
});

test('project shelf fixings update board machining, preserve glass and accept later cabinet exceptions',()=>{
 const a=project();
 const add=(id,params={})=>saveKitchen(a,{fields:{...standardFields(a,id),...params}});
 const base=add('base-swing',{shelves:2}),wall=add('wall-swing');
 const mixed=add('wall-vitrine',{shelfChoices:['board/confirmat','8/80936']});
 const sink=add('base-sink'),empty=add('base-swing',{shelves:0});
 const part=(id,key)=>a.items.find(it=>it.item_id===id+':'+key);
 const savedSink=structuredClone(a.items.filter(it=>it.assistant_carcass.group_id===sink));
 const edit=id=>{
  a.select(id+':left');
  const current=selectedCarcass(a);
  return {current,fields:kitchenFields(current.metadata.spec.kitchenModel,current.metadata.spec,a.state.kitchenShelfFixing)};
 };
 const savedGlass=part(mixed,'shelf-0-1'),beforePosition=structuredClone(savedGlass.assistant_carcass.position);
 const custom='91518079-f405-4256-984c-c6a256c16960';
 part(mixed,'right').body_variant_id=custom;
 part(mixed,'shelf-0-0').production_note='Сохранить подпись';
 saveKitchen(a,{...edit(wall),projectFixing:'cam_dowel'});
 for(const id of [base,wall,mixed]){
  const shelf=part(id,'shelf-0-0');
  assert.equal(shelf.blank_shelf,'board/cam_dowel');
  const hardware=nativeCarcassJoints(a.items.filter(it=>it.assistant_carcass.group_id===id)).filter(x=>x.joined_panel_id===shelf.item_id);
  assert.equal(hardware.filter(it=>it.joint_part==='cam').length,4);
  assert.equal(hardware.filter(it=>it.joint_part==='dowel').length,4);
 }
 assert.deepEqual(a.items.filter(it=>it.assistant_carcass.group_id===sink),savedSink);
 assert.equal(part(mixed,'shelf-0-1').blank_shelf,'8/80936');assert.equal(part(mixed,'shelf-0-1').height,savedGlass.height);
 assert.deepEqual(part(mixed,'left').assistant_carcass.position,beforePosition);
 assert.equal(part(mixed,'right').body_variant_id,custom);assert.equal(part(mixed,'shelf-0-0').production_note,'Сохранить подпись');
 assert.equal(edit(empty).fields.shelfChoices[0],'board/cam_dowel');
 assert.equal(a.state.kitchenShelfFixing,'cam_dowel');assert.equal(standardFields(a,'base-swing').shelfChoices[1],'board/cam_dowel');
 const local=edit(base);local.fields.shelfChoices[0]='board/95388';saveKitchen(a,local);
 assert.equal(part(base,'shelf-0-0').blank_binding.mounting,'sekura-95388');assert.equal(part(base,'shelf-0-1').blank_shelf,'board/cam_dowel');
 assert.equal(part(wall,'shelf-0-0').blank_shelf,'board/cam_dowel');
 assert.equal(part(add('wall-swing'),'shelf-0-0').blank_shelf,'board/cam_dowel');
});

test('a failure on a shallow neighbour leaves the whole project and default unchanged',()=>{
 const a=project(),add=(id,params)=>saveKitchen(a,{fields:{...standardFields(a,id),...params}});
 const base=add('base-swing',{});add('wall-swing',{depth:210});
 a.select(base+':left');
 const current=selectedCarcass(a),fields=kitchenFields('base-swing',current.metadata.spec),before=structuredClone(a.state);
 assert.throws(()=>saveKitchen(a,{fields,current,projectFixing:'cam_dowel'}),/глубин/);
 assert.deepEqual(a.state,before);
});

test('kitchen front options survive edits and the Gola worktop follows the actual closed front',async()=>{
 const {nativeDoorHardware,boardProfileCuts}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs');
 const {defaultBackMount}=await import('../../backend/v2/cabinet_assets/planner/panel-machining.mjs');
 for(const id of ['base-swing','base-vitrine','base-sink']){
  const a=project(),f=kitchenFields(id),base=assemble(a,'a',f);
  assemble(a,'b',kitchenFields('base-swing'));
  a.select(base[0].item_id);
  const it=assemble(a,'a',{...f,handle:'118124',backMount:id==='base-sink'?null:defaultBackMount('perimeter')},'update');
  assert.equal(kitchenFields(id,it[0].assistant_carcass.spec).handle,'118124');
  const pick=key=>it.find(p=>p.item_id==='a:'+key);
  const hardware=nativeDoorHardware(it);
  assert.equal(hardware.filter(p=>p.wardrobe_profile&&p.article==='118124'&&p.span_mm===600).length,1);
  assert.equal(hardware.filter(p=>p.wardrobe_gola_mount).length,1);
  assert.deepEqual(boardProfileCuts(pick('left'),it).map(c=>[c.depth,c.high-c.low]),[[27,57]]);
  const top=kitchenRuns(a.items,a.room);assert.equal(top.length,1);assert.equal(top[0].countertopActualLengthMm,1200);
  const door=it.find(p=>p.blank_axis==='front');assert.equal(top[0].position.z+600-door.z-door.depth/2,.5);
  const rail=pick('rail-front'),side=pick('left');
  if(id==='base-sink')assert.deepEqual([rail.height,side.elevation_mm+side.height-rail.elevation_mm-rail.height],[60,57]);
  else{
   assert.equal(side.z+side.depth/2-(rail.z+rail.depth/2),27);
   assert.ok(pick('rail-rear').blank_machining.some(c=>c.kind==='groove'&&c.face===0&&c.offset===10));
  }
 }
 for(const id of ['base-swing','wall-swing'])for(const handle of ['92253','67698','75975']){
  const a=project(),f={...kitchenFields(id),handle,orientation:'horizontal',backMount:defaultBackMount('both')};
  const parts=assemble(a,'one',f),spec=parts[0].assistant_carcass.spec;
  assert.deepEqual(kitchenFields(id,spec).backMount,f.backMount);
  assert.ok(parts.filter(i=>i.blank_axis==='side').every(p=>p.blank_machining.some(c=>c.kind==='rabbet')));
  assert.equal(nativeDoorHardware(parts).find(p=>p.wardrobe_handle).article,handle);
  assert.equal(spec.front.handles['door-left'].edge,id==='base-swing'?'top':'bottom');
 }
});

test('original pull-out sources retain their drawer count, hardware, rear machining and exact handle quantities',async()=>{
 const {fillingSource,fillingCards,fillingClearanceError}=await import('../../backend/v2/cabinet_assets/planner/kitchen-filling-geometry.mjs');
 const {defaultBackMount}=await import('../../backend/v2/cabinet_assets/planner/panel-machining.mjs');
 const {PRODUCTION_MODELS,productionHardware,productionParts}=await import('../../backend/v2/cabinet_assets/planner/furniture-core.mjs');
 for(const card of fillingCards){
  const id=fillingSource(card.id),p=PRODUCTION_MODELS[id],drawers=card.id==='cargo'?1:card.id==='drawers-three'?3:2;
  const it={item_id:'native',module_type:'base_cabinet',name:card.name,width:card.width,height:820,depth:card.id==='dryer'?550:510,body_height:720,base_height:100,base:'legs',
   bazis_id:id,bazis_sha256:p.source_sha256,bazis_file:p.source_file,handles:'handles',layout:'drawers',drawers};
  const raw=productionParts(it,{production:p});
  for(const layout of ['perimeter','sides','left','right','both']){
   const chosen={...it,kitchenFilling:{kind:card.id,pull:'92253',backMount:defaultBackMount(layout)}},parts=productionParts(chosen,{production:p});
   assert.equal(parts.length,raw.length);
   assert.equal(fillingClearanceError(chosen,parts),'');
   assert.equal(parts.filter(k=>k.role==='front').length,drawers);
   assert.equal(productionHardware(chosen,p).items.find(row=>row.article==='92253').quantity,drawers);
   assert.equal(parts.filter(k=>k.panel_machining).length,layout==='perimeter'?4:['sides','both'].includes(layout)?2:1);
  }
 }
});

test('library lower bodies keep their bearing sides, actual shelf front and back-panel seating',async()=>{
 const {projectBackMount}=await import('../../backend/v2/cabinet_assets/planner/panel-machining.mjs');
 const {PRODUCTION_MODELS,productionParts,sourceHasBack}=await import('../../backend/v2/cabinet_assets/planner/furniture-core.mjs');
 let count=0;
 for(const [id,p] of Object.entries(PRODUCTION_MODELS)){
  const it={item_id:'native',module_type:'base_cabinet',bazis_id:id,bazis_sha256:p.source_sha256,depth:p.scene_depth??510,width:p.native_defaults.width,height:p.body_height+p.base_height};
  if(!sourceHasBack(it))continue;
  count++;
  const raw=productionParts(it,{production:p});
  for(const method of ['perimeter','quarter']){
   const list=productionParts({...it,kitchenBackMount:projectBackMount(method)},{production:p});
   const bottom=list.find(s=>s.key==='bottom'),back=list.find(s=>s.back_type===projectBackMount(method).kind);
   assert.equal(back.position.x,bottom.position.x,id);
   assert.equal(list.filter(s=>s.panel_machining?.length).length,method==='perimeter'?4:2,id);
   for(const shelf of list.filter(s=>s.role==='shelf')){
    const original=raw.find(s=>s.key===shelf.key);
    assert.equal(shelf.position.z+shelf.size.z/2,original.position.z+original.size.z/2,id);
    assert.ok(shelf.position.z-shelf.size.z/2>=back.position.z+1.5,id);
   }
  }
 }
 assert.ok(count>=40);
});

test('All new kitchen vitrines use black sprung 95° CLIP top, straight H0 in the same finish',async()=>{
 const {hingeProduct}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs');
 for(const id of ['base-vitrine','wall-vitrine','tall-vitrine'])for(const swing of ['left','right','pair']){
  const s=kitchenSpec({...kitchenFields(id),swing,width:600});
  for(const key of Object.keys(s.front.hinges)){
   const h=hingeProduct(s.front,key);
   assert.equal(h.article,'71T950A-ONS');assert.equal(h.plate.sku,'175H3100');
   assert.equal(h.plate.finish,'ONS');assert.equal(h.finish,'ONS');
  }
  assert.deepEqual(kitchenSpec(kitchenFields(id,s)).front.hinges,s.front.hinges);
 }
});
test('Z1 keeps an individual hinge and plate on each leaf when reopening and resizing',()=>{
 const original=kitchenFields('base-vitrine');
 original.hingeSettings={'door-left':{article:'71B950A',plate:'173H7100'},'door-right':{article:'71T950A',plate:'175H3100'}};
 const a=kitchenSpec(original),f=kitchenFields('base-vitrine',a);f.width=800;
 const s=kitchenSpec(f),built=buildCarcass(s,{idPrefix:'vitrine'});
 assert.deepEqual(s.front.hinges,original.hingeSettings);
 assert.equal(built.hingeLocations.length,4);
 assert.throws(()=>kitchenSpec({...f,hingeSettings:{'door-left':{article:'112595'}}}),/петля/);
});
test('all four kitchen baskets use their own source, width, independent fronts and mounting height',async()=>{
 const {kitchenBaskets,nativeBaskets}=await import('../../backend/v2/cabinet_assets/planner/kitchen-baskets.mjs');
 const {physicalProfiles}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-door-layout.mjs');
 for(const p of Object.values(kitchenBaskets)){
  const a=project(),f={...kitchenFields('base-basket'),basketArticle:p.article,basketCount:2,width:p.width,handle:'118124'};
  const s=kitchenSpec(f),built=buildCarcass(s,{idPrefix:'basket'});
  assert.equal(built.items.filter(it=>it.item_id.includes(':basket-face-')).length,p.attached?2:0);
  assert.equal(built.hingeLocations.length,p.attached?0:2);
  assert.deepEqual(physicalProfiles(s).map(h=>h.article).sort(),p.attached?['118124','118129']:['118124']);
  assemble(a,'basket',f);
  const items=nativeBaskets(a.items);assert.equal(items.length,2);
  assert.ok(items[1].position.y>items[0].position.y);assert.equal(items[0].source_sha256,p.sha);
  assert.equal(kitchenFields('base-basket',s).basketArticle,p.article);
  assert.throws(()=>kitchenSpec({...f,depth:p.depth-1}),/глубина/);
 }
});
test('kitchen rows place grouped cabinets on each wall and count upper and lower runs independently',async()=>{
 const {kitchenRowSpace,nextKitchenPosition}=await import('../../backend/v2/cabinet_assets/planner/kitchen-row.mjs');
 const {surroundLayout}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs');
 const {kitchenWallOffset}=await import('../../backend/v2/cabinet_assets/planner/assistant-model.mjs');
 for(const wall of ['A','B','C','D']){
  const a=project();a.state.room.width=3000;a.state.room.depth=2400;
  let row=kitchenRowSpace(a.items,a.room,wall,'base',50,100);
  const initial=row.remaining;const f=standardFields(a,'base-swing'),s=kitchenSpec(f),b=surroundLayout(s);
  for(let i=0;i<2;i++){
   saveKitchen(a,{fields:f,rowPosition:nextKitchenPosition(row,b.width,b.depth,kitchenWallOffset(s,b),s.elevation)});
   row=kitchenRowSpace(a.items,a.room,wall,'base',50,100);
  }
  assert.equal(row.members.length,2);assert.equal(row.remaining,initial-1200);
  assert.equal(kitchenRowSpace(a.items,a.room,wall,'wall').members.length,0);
  assert.throws(()=>nextKitchenPosition(row,row.remaining+1,b.depth,50),/не помещается/);
 }
});

import {workshopModels,workshopProfiles} from '../../backend/v2/cabinet_assets/planner/kitchen-workshop.mjs';
import {applyKitchenLayout,kitchenLayouts} from '../../backend/v2/cabinet_assets/planner/kitchen-layouts.mjs';
import {kitchenRowSpace as rowSpace} from '../../backend/v2/cabinet_assets/planner/kitchen-row.mjs';

test('original workshop cabinets rebuild from boards, with a mirrored blind and fixed appliance openings',()=>{
 for(const m of workshopModels){
  const a=project(),f=standardFields(a,m.id);
  if(m.id==='wall-corner')f.workshop.returnDepth=303;
  const id=saveKitchen(a,{fields:f});
  const c=selectedCarcass(a);assert.ok(c);assert.equal(c.metadata.group_id,id);
  assert.ok(c.items.every(it=>it.module_type==='blank'&&!it.bazis_id));
  assert.equal(kitchenSpec(kitchenFields(m.id,c.metadata.spec)).kitchenModel,m.id);
  if(m.id==='base-dishwasher')assert.deepEqual(c.items.map(p=>p.item_id.slice(id.length+1)).sort(),['dishwasher-face','plinth']);
  if(m.id==='base-oven'){
   const platform=c.items.find(it=>it.item_id.endsWith(':oven-support'));
   assert.equal(f.height+100-57-platform.elevation_mm-platform.height,595);
   assert.ok(!c.items.some(it=>it.item_id.includes(':drawer-')));
  }
  if(m.id==='tall-appliance'){
   const shelf=name=>c.items.find(it=>it.item_id.endsWith(':'+name)).elevation_mm;
   const front=c.items.find(it=>it.item_id.endsWith(':drawer-0-0-face'));
   const door=c.items.find(it=>it.item_id.includes(':door-upper-'));
   assert.equal(shelf('oven-support')+18-front.elevation_mm-front.height,1.5);
   assert.equal(door.elevation_mm-shelf('appliance-cap'),1.5);
   assert.equal(shelf('micro-support')-shelf('oven-support')-18,595);
   assert.equal(shelf('appliance-cap')-shelf('micro-support')-18,380);
  }
  if(m.id==='base-corner'||m.id==='wall-corner'){
   const left=buildCarcass(kitchenSpec({...f,swing:'left'})),right=buildCarcass(kitchenSpec({...f,swing:'right'}));
   for(const key of ['corner-blind','corner-filler','corner-strip-edge-face'])assert.equal(left.parts.find(p=>p.key===key).item.x,-right.parts.find(p=>p.key===key).item.x);
  }
 }
});
test('upper shelves divide clear space equally without entering the niche for appliances',()=>{
 const spaces=(spec,floor)=>{
  const built=buildCarcass(spec),levels=built.parts.filter(p=>/^shelf-0-\d$/.test(p.key)).map(({item})=>item);
  const ceiling=built.parts.find(p=>p.key==='top').item.elevation_mm;
  let previous=floor;
  return [...levels.map(item=>{const gap=item.elevation_mm-previous;previous=item.elevation_mm+item.height;return gap;}),ceiling-previous];
 };
 const wall=kitchenSpec({...kitchenFields('wall-swing'),elevation:0});
 assert.equal(wall.shelves,2);
 assert.deepEqual(spaces(wall,18),[216,216,216]);
 const oven=kitchenSpec({...kitchenFields('tall-appliance'),height:2650,handle:'none'});
 const platform=buildCarcass(oven).parts.find(p=>p.key==='appliance-cap').item;
 const clear=spaces(oven,platform.elevation_mm+platform.height);
 assert.equal(oven.shelves,3);
 assert.ok(Math.max(...clear)-Math.min(...clear)<=1);
});
test('ready kitchens include end fillers, fit the chosen length and reserve the tall cabinet and hood openings',()=>{
 const plans=kitchenLayouts(3000);assert.equal(plans.length,3);
 for(const plan of plans){
  const a=project();assert.equal(plan.lower.reduce((sum,c)=>sum+c.width,plan.left+plan.right),3000);
  applyKitchenLayout(a,rowSpace(a.items,a.room,'B','base'),plan);
  assert.ok(a.items.every(it=>(it.assistant_carcass?.spec.kitchenModel||it.kitchen_trim)&&!it.bazis_id));
  const fillers=a.items.filter(it=>it.kitchen_trim);
  assert.equal(fillers.length,3*(2+Number(Boolean(plan.upper[0]))+Number(Boolean(plan.upper.at(-1)))));
  for(const item of fillers){
   const post=item.kitchen_trim.component==='post';
   assert.equal(item.width,post?18:plan[item.kitchen_trim.side]);
   assert.equal(item.blank_axis,post?'side':'front');
   assert.equal(a.validate(item,a.items),'');
  }
  const counters=kitchenRuns(a.items,a.room);assert.equal(counters.length,1);
  assert.equal(counters[0].countertopActualLengthMm,3000-(plan.lower[0].tall?plan.left:0)-(plan.lower.at(-1).tall?plan.right:0)-(plan.lower.find(m=>m.tall)?.width??0));
  for(const [i,m] of plan.lower.entries())assert.equal(Boolean(plan.upper[i]),!m.hob&&!m.tall);
  const before=JSON.stringify(a.items);assert.throws(()=>applyKitchenLayout(a,rowSpace(a.items,a.room,'B','base'),plan));assert.equal(JSON.stringify(a.items),before);
 }
});

test('kitchen drawer boxes and slides clear both lips of every Gola profile independently of the facade height',()=>{
 for(const id of ['base-drawer-unit','tall-appliance'])for(const count of id==='base-drawer-unit'?[2,3]:[1,2])
 for(const handle of ['118124','none'])for(const family of ['ball','concealed']){
  const a=project(),f=standardFields(a,id);
  const spec=kitchenSpec({...f,handle,workshop:{...f.workshop,drawers:count}});
  if(family==='concealed')Object.assign(spec.drawerBanks[0],{railFamily:'concealed',opening:'soft'});
  const cuts=workshopProfiles(spec)??[],built=buildCarcass(spec,{idPrefix:'qa'});
  const part=key=>built.parts.find(p=>p.key===key).item;
  for(let i=0;i<count;i++){
   const k='drawer-0-'+i+'-',face=part(k+'face'),side=part(k+'side-left'),floor=part(k+'bottom');
   assert.equal(face.height,spec.drawerBanks[0].faces[i].height);
   if(id==='base-drawer-unit'&&count===2&&handle==='118124')assert.equal(face.height,329);
   const bottom=Math.min(side.elevation_mm,floor.elevation_mm),top=side.elevation_mm+side.height;
   const max=family==='ball'?250:200;
   assert.ok(top-bottom<=max);
   if((count===2&&id==='base-drawer-unit')||count===1)assert.equal(top-bottom,max);
   const railBottom=side.elevation_mm+(family==='ball'?40-22.5:-17);
   const railTop=railBottom+(family==='ball'?45:46);
   for(const run of cuts){
    const lower=100+run.cutBottom-3,upper=100+run.cutTop+3;
    assert.ok(Math.max(top,railTop)<=lower||Math.min(bottom,railBottom)>=upper);
   }
  }
 }
});

test('three kitchen drawers keep the two-drawer bottom front and divide the remaining height above it',()=>{
 for(const [handle,gap] of [['92253',3],['118124',30]])for(const height of [720,762]){
  const fields={...kitchenFields('base-drawer-unit'),handle,height};
  const model=drawers=>buildCarcass(kitchenSpec({...fields,workshop:{drawers}}));
  const faces=built=>built.parts.filter(part=>/^drawer-0-\d-face$/.test(part.key)).map(part=>part.item);
  const [bottomTwo,topTwo]=faces(model(2));
  const three=model(3),[bottom,middle,top]=faces(three);
  assert.deepEqual([bottom.elevation_mm,bottom.height],[bottomTwo.elevation_mm,bottomTwo.height]);
  assert.equal(top.elevation_mm+top.height,handle==='118124'?100+height-30:topTwo.elevation_mm+topTwo.height);
  assert.equal(middle.elevation_mm-bottom.elevation_mm-bottom.height,gap);
  assert.equal(top.elevation_mm-middle.elevation_mm-middle.height,3);
  assert.ok(Math.abs(middle.height-top.height)<=1);
  assert.deepEqual(three.drawerIssues,[]);
 }
});

test('editing a saved drawer unit retains its lower face and manual work when adding a third drawer',()=>{
 const a=project(),fields={...standardFields(a,'base-drawer-unit'),handle:'118124'};
 const spec=kitchenSpec(fields),[lower,upper]=spec.drawerBanks[0].faces;
 lower.height-=12;upper.height+=12;lower.width=590;
 const cut={kind:'groove',edge:'y0',face:1,width:4,depth:5,offset:18};
 const savedCut={...cut,offset:50};
 spec.machining={'drawer-0-0-face':[savedCut]};
 const plan=prepareAssistantPlan(a,{action:'create',spec},{id:'bank'});
 applyAssistantPlan(a,plan);
 const bottom=()=>a.items.find(item=>item.item_id==='bank:drawer-0-0-face');
 const face=[bottom().elevation_mm,bottom().height,bottom().width];
 bottom().blank_machining.push(cut);
 const save=count=>{
  const current=selectedCarcass(a),f=kitchenFields('base-drawer-unit',current.metadata.spec);
  saveKitchen(a,{current,fields:{...f,workshop:{drawers:count}}});
 };
 save(2);
 assert.deepEqual([bottom().elevation_mm,bottom().height,bottom().width],face);
 save(3);
 assert.deepEqual([bottom().elevation_mm,bottom().height,bottom().width],face);
 assert.deepEqual(bottom().blank_machining,[savedCut,cut]);
 assert.equal(selectedCarcass(a).metadata.spec.drawerBanks[0].faces.length,3);
 save(2);
 assert.equal(selectedCarcass(a).metadata.spec.drawerBanks[0].faces.length,2);
});

test('opening a previously saved three-drawer Gola unit keeps its existing fronts',()=>{
 const a=project(),fields={...standardFields(a,'base-drawer-unit'),handle:'118124',workshop:{drawers:3}};
 const spec=kitchenSpec(fields),heights=[209,209,210];
 spec.kitchenStandard=3;  // A project saved before the shared C was introduced.
 spec.drawerBanks[0].faces.forEach((face,i)=>{face.height=heights[i];});
 applyAssistantPlan(a,prepareAssistantPlan(a,{action:'create',spec},{id:'old-drawers'}));
 const current=selectedCarcass(a),reopened=kitchenFields('base-drawer-unit',current.metadata.spec);
 saveKitchen(a,{current,fields:reopened});
 assert.deepEqual(selectedCarcass(a).metadata.spec.drawerBanks[0].faces.map(face=>face.height),heights);
});

test('Gola oven preserves a 595 mm opening and a 20 mm finger recess, fitting the drawer and its slide under the platform',()=>{
 for(const height of [720,766,767,800,1100]){
  const spec=kitchenSpec({...standardFields(project(),'base-oven'),height});
  const built=buildCarcass(spec,{idPrefix:'oven'}),part=key=>built.parts.find(p=>p.key===key)?.item;
  const [gola]=workshopProfiles(spec),platform=part('oven-support');
  assert.equal(100+gola.cutBottom-platform.elevation_mm-platform.height,595);
  assert.equal(part('left').depth-part('bottom').depth,20);
  assert.equal(part('left').z-part('left').depth/2,part('bottom').z-part('bottom').depth/2);
  assert.equal(gola.top,height);
  const box=part('drawer-0-0-side-left');
  assert.equal(Boolean(box),height>=767);
  if(box){
   assert.ok(box.elevation_mm+Math.max(box.height,40+22.5)<=platform.elevation_mm-3);
   assert.ok(box.height+3<=250);
  }
 }
});
test('saved generated kitchens refit once with their original fronts, finishes, notes and positions',()=>{
 const a=project(),f=standardFields(a,'base-drawer-unit'),spec={...kitchenSpec(f),kitchenStandard:2};
 const plan=prepareAssistantPlan(a,{action:'create',spec},{id:'before',cabinetName:'Секция 9'});applyAssistantPlan(a,plan);
 const face=a.items.find(it=>it.item_id.endsWith(':drawer-0-1-face'));
 face.production_note='Проверить рисунок';face.body_variant_id='test-finish';
 const side=a.items.find(it=>it.item_id.endsWith(':drawer-0-1-side-left'));
 assert.equal(side.height,307);
 const manual=structuredClone(a.items);manual.find(it=>it.item_id===side.item_id).elevation_mm++;
 const untouched=structuredClone(manual);fitSavedKitchenDrawers(manual);assert.deepEqual(manual,untouched);
 fitSavedKitchenDrawers(a.items);const restored=a.items.find(it=>it.item_id===face.item_id);
 assert.equal(restored.assistant_carcass.spec.kitchenStandard,3);
 assert.deepEqual(restored,{...face,assistant_carcass:restored.assistant_carcass});
 assert.equal(a.items.find(it=>it.item_id===side.item_id).height,247);
 assert.ok(a.items.every(it=>it.body_height===it.height));
 assert.ok(selectedCarcass(a));const once=structuredClone(a.items);fitSavedKitchenDrawers(a.items);assert.deepEqual(a.items,once);
});

import {kitchenPulls,kitchenHandleFamily} from '../../backend/v2/cabinet_assets/planner/kitchen-handles.mjs';
import {nativeDoorHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
test('each compatible kitchen pull can replace Gola on all wooden drawer fronts and exports its native article',()=>{
 const a=project(),f={...standardFields(a,'base-drawer-unit'),workshop:{drawers:3}};
 const families=new Set();
 for(const [article,product] of kitchenPulls){
  if(article==='118124'||product.length>f.width-3)continue;
  const spec=kitchenSpec({...f,handle:article}),model=buildCarcass(spec,{idPrefix:'kitchen'});
  assert.equal(kitchenFields(f.id,spec).handle,article);
  assert.equal(spec.front?.topProfile,undefined);
  families.add(kitchenHandleFamily(product));
  const parts=model.items.map(it=>({...it,assistant_carcass:{spec,group_id:'kitchen'}}));
  const hardware=nativeDoorHardware(parts),handles=hardware.filter(row=>row.article===article);
  assert.equal(handles.length,3,article);
  assert.ok(handles.every((row,i)=>row.source_file===product.file&&row.source_sha256===product.sha&&row.host_blank_id==='kitchen:drawer-0-'+i+'-face'));
  assert.ok(!hardware.some(row=>row.wardrobe_profile));
  for(let i=0;i<3;i++){
   const part=k=>parts.find(p=>p.item_id==='kitchen:drawer-0-'+i+'-'+k);
   const face=part('face'),box=part('side-left'),floor=part('bottom');
   assert.ok(box.elevation_mm+box.height-floor.elevation_mm<=250);
   if(product.mount==='surface')assert.equal(handles[i].position.y,face.elevation_mm+face.height-50);
   if(product.edgeRise){
    assert.equal(face.blank_edge_pull.article,article);
    assert.equal(face.height+product.edgeRise,spec.drawerBanks[0].faces[i].height);
    assert.ok(box.elevation_mm+box.height<=face.elevation_mm+face.height-3);
   }
  }
 }
 assert.deepEqual([...families].sort(),['inset','monblan','rail','surface']);
});
