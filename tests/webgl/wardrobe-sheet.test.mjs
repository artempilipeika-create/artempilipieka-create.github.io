import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {nativeShelfSupports} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {nicheOpenings} from '../../backend/v2/cabinet_assets/planner/wardrobe-niches.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {restoreDrawer,drawerReturn} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawer-return.mjs';
import {dockSheetDrawer,detachSheetDrawer,editSheetPost,moveSheetRow,setSheetFixing,widenSheetRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';

const bank=(n=1)=>({kind:'internal',layout:'equal',gap:30,swingPads:{},railLength:400,
 faces:Array.from({length:n},()=>({height:null}))});
const fixture=()=>({...newWardrobe(),width:1200,sections:2,sectionShelves:[1,0],drawerBanks:[bank()],
 clearLayout:true,shelfLevels:[[{mode:'gap',mm:580}],[]]});
const post={main:true,section:0,level:0,end:'top',mm:1750};

test('a T joint preserves the drawer and its materials, then splits its own support into removable halves',()=>{
 const f=fixture(),original=structuredClone(f);
 const a=editSheetPost(f,post,new Map([['shelf-0-0','cap'],['drawer-0-0-face','front'],['divider-0','post']]));
 assert.deepEqual(f,original);
 assert.equal(a.fields.sections,1);
 assert.equal(nicheOpenings(a.fields,0)[0].top,1750);
 assert.equal(a.keys.get('shelf-niche-0-0-0-0'),'cap');
 assert.equal(a.keys.get('niche-0-0-divider'),'post');
 assert.equal(a.keys.get('drawer-0-0-face'),'front');
 assert.equal(a.fields.drawerBanks[0].columnOpening,0);
 const b=editSheetPost(a.fields,{...post,main:false,mm:2182},a.keys);
 assert.equal(b.fields.sectionShelves[0],0);
 for(const c of b.fields.nicheSplits[0].columns)assert.equal(c.choices?.at(-1)??'board/95388','board/95388');
 const again=editSheetPost(b.fields,{...post,main:false},b.keys);
 assert.deepEqual(again.fields.sectionShelves,[1]);
 assert.equal(again.fields.drawerBanks[0].railLength,400);
});
test('wide drawer meets the wall on either side, with 30 mm below the common cover',()=>{
 for(const right of [false,true]){
  const f=fixture();
  if(right){f.sectionShelves.reverse();f.shelfLevels.reverse();f.drawerBanks.unshift(null);}
  const slot=+right;
  const r=widenSheetRow(f,slot,0,right?-1:1,new Map([['drawer-'+slot+'-0-face','own finish']]));
  const built=checkedBank(r.fields),room=nicheOpenings(r.fields,0)[0],face=built.drawerBanks[0].faces[0];
  assert.equal(face.width,f.width-2*f.thickness-3);
  assert.equal(room.top-face.height-face.y,30);
  assert.equal(r.fields.nicheSplits[0].level,1);
  assert.equal(r.keys.get('drawer-0-0-face'),'own finish');
  assert.equal(r.fields.drawerBanks.filter(Boolean).length,1);
 }
});
test('widening only the middle row leaves its neighbours narrow, with all source IDs',()=>{
 const f=fixture();f.drawerBanks=[bank(3)];
 const keys=new Map([0,1,2].map(n=>['drawer-0-'+n+'-face','material'+n]));
 const r=widenSheetRow(f,0,1,1,keys),built=checkedBank(r.fields);
 assert.equal(r.cell.level,1);
 for(const [i,slot] of [0,3,6].entries()){
  assert.equal(r.keys.get('drawer-'+slot+'-0-face'),'material'+i);
  assert.equal(r.fields.drawerBanks[slot].faces.length,1);
  assert.equal(built.drawerBanks[slot].faces[0].width,i===1?1161:570);
 }
 assert.equal(keys.size,3);
});
test('a drawer in a local column can cross the post but cannot erase another drawer',()=>{
 const f={...newWardrobe(),width:1200,nicheSplits:[{kind:'shelves',section:0,level:0,
  columns:[{gaps:[370,null]},{gaps:[null]}]}],drawerBanks:[{...bank(),columnOpening:0}]};
 const r=widenSheetRow(f,0,0,1);
 assert.equal(r.fields.nicheSplits[0].level,1);
 assert.equal(nicheOpenings(r.fields,0)[0].top,f.thickness+370);
 const both=fixture();both.sectionShelves[1]=1;both.shelfLevels[1]=both.shelfLevels[0];
 both.drawerBanks.push(bank());
 const saved=structuredClone(both);
 assert.throws(()=>widenSheetRow(both,0,0,1),e=>e.occupied);
 assert.deepEqual(both,saved);
});
test('dragging a single face to another opening preserves its own box and source',()=>{
 const f=fixture();f.drawerBanks=[bank(2)];f.drawerBanks[0].faces[1].box={height:115};
 const r=moveSheetRow(f,0,1,{section:1,level:0,column:null},new Map([['drawer-0-1-face','picked'],['drawer-0-0-face','stays']]));
 assert.equal(r.fields.drawerBanks[0].faces.length,1);
 assert.equal(r.fields.drawerBanks[1].faces[0].box.height,115);
 assert.equal(r.keys.get('drawer-0-0-face'),'stays');assert.equal(r.keys.get('drawer-1-0-face'),'picked');
});
test('shelf override sends a 32 mm confirmat/dowel pair to each end in native export',()=>{
 const f=fixture();
 const cell={section:0,level:0,column:null};
 const {fields}=setSheetFixing(f,cell,'confirmat_dowel');
 const built=checkedBank(fields),spec=built.spec;
 assert.equal(spec.drawerFixing,'confirmat');
 assert.equal(spec.drawerBanks[0].coverFixing,'confirmat_dowel');
 assert.equal(spec.shelfChoices[0][0],'board/confirmat_dowel');
 assert.throws(()=>setSheetFixing(fields,cell,'holder'),/Опорная/);
 const parts=built.items.map(i=>({...i,assistant_carcass:{spec,group_id:'drawer-placement'}}));
 const supports=nativeShelfSupports(parts);
 assert.equal(supports.some(i=>i.shelf_blank_id.endsWith(':shelf-0-0')),false);
 const joints=nativeCarcassJoints(parts).filter(x=>x.joined_panel_id.endsWith(':shelf-0-0'));
 assert.equal(joints.length,8);
 assert.equal(joints.filter(j=>j.joint_part==='confirmat').length,4);
 for(const screw of joints.filter(j=>j.joint_part==='confirmat')){
  const dowels=joints.filter(j=>j.host_blank_id===screw.host_blank_id&&j.joint_part==='dowel');
  assert.equal(dowels.length,2);
  assert.ok(dowels.some(d=>Math.abs(d.position.z-screw.position.z)===32));
 }
});
test('the outside dimension chain can be moved inside or hidden while handles stay available',()=>{
 const built=checkedBank(fixture());
 const svg=dimensionMode=>wardrobeDrawing(built,'sections',0,null,null,{editor:true,dimensions:true,level:0,
  sheetActions:true,bodySizing:true,dimensionMode}).svg;
 assert.match(svg('outside'),/data-sheet-add=/);
 assert.match(svg('outside'),/data-main-post=/);
 assert.match(svg('outside'),/data-sheet-drawer="0"/);
 assert.notEqual(svg('outside'),svg('inside'));
 assert.doesNotMatch(svg('hidden'),/data-clear-level=|data-case-dimensions=|data-drawer-dimension=/);
 assert.match(svg('hidden'),/data-post-end="bottom"/);
});

test('a wider drawer in the third opening keeps the FAME bar below and the other face on the right',()=>{
 const f={...newWardrobe(),width:900,height:2140,depth:574,feet:{article:'86505',front:80,rear:60},
  clearLayout:true,sections:2,sectionShelves:[3,4],dividerPositions:[423],
  shelfLevels:[[831,406,407],[406,407,406,407]].map(row=>row.map(mm=>({mode:'gap',mm}))),
  fittings:[{id:'sample1',variant:'113673-side',section:0,level:0,offset:136.5,frontInset:281}],
  drawerBanks:[...Array(7).fill(null),bank(2)]};
 const source=checkedBank(structuredClone(f));
 for(const index of [0,1]){
  const keys=new Map([['drawer-7-0-face','bottom'],['drawer-7-1-face','top'],['shelf-1-0','lower']]);
  const r=widenSheetRow(f,7,index,-1,keys),after=checkedBank(r.fields);
  assert.deepEqual(after.fittings[0].box,source.fittings[0].box);
  assert.equal(r.fields.fittings[0].offset,136.5);
  assert.equal(r.keys.get('shelf-niche-0-0-1-0'),'lower');
  const slot=3*r.cell.level;
  assert.equal(r.keys.get('drawer-'+slot+'-0-face'),index?'top':'bottom');
  assert.equal(after.drawerBanks[slot].faces[0].width,861);
  assert.deepEqual(after.drawerBanks.filter(Boolean).flatMap(d=>d.faces.map(v=>v.width)).sort(),[420,861]);
  const reverted=restoreDrawer(JSON.parse(JSON.stringify(after.spec)),slot,0,r.keys);
  assert.equal(reverted.index,index);
  assert.deepEqual(reverted.keys,keys);
  const old=checkedBank(reverted.fields);
  assert.deepEqual(old.fittings[0].box,source.fittings[0].box);
  assert.deepEqual(old.spec.drawerBanks,source.spec.drawerBanks);
  assert.deepEqual(old.spec.shelfLevels,source.spec.shelfLevels);
  assert.deepEqual(old.spec.dividerPositions,[423]);
 }
});

test('back across either side returns both individual fastenings, depths, edges and the right drawer',()=>{
 for(const right of [0,1]){
  const f=fixture(),other=1-right;
  f.sectionShelves=[1,1];f.shelfLevels=[0,1].map(()=>[{mode:'gap',mm:580}]);
  f.drawerBanks=right?[null,bank()]:[bank(),null];
  f.dividerPositions=[507];
  f.dividerJoints=[{top:'cam_dowel',bottom:'cam_dowel'}];
  const a='shelf-'+right+'-0',b='shelf-'+other+'-0';
  f.partFits={[a]:{shelfFixing:'confirmat_dowel',depth:470,anchor:'front',edges:'1101'},
   [b]:{depth:450,anchor:'back',grain:'width',edges:'1010'}};
  const keys=new Map([[a,'cap'],[b,'opposite'],['divider-0','post'],['drawer-'+right+'-0-face','drawer']]);
  const original=checkedBank(structuredClone(f));
  const wide=widenSheetRow(f,right,0,right?-1:1,keys,right,{items:[
   {item_id:'opposite',body_variant_id:'b343443b-bef8-4e98-b385-01b4444f5802',blank_edge_code:'1010',blank_grain:{axis:'length'}}]});
  const data=JSON.parse(JSON.stringify(checkedBank(wide.fields).spec));
  const memo=drawerReturn(data,0,0);
  assert.equal(memo.width,original.drawerBanks[right].faces[0].width);
  assert.equal(memo.panels[b].blank_edge_code,'1010');
  data.drawerBanks[0].railLength=350;
  const back=restoreDrawer(data,0,0,wide.keys);
  assert.equal(back.keys.get(a),'cap');assert.equal(back.keys.get(b),'opposite');
  assert.equal(back.keys.get('divider-0'),'post');assert.equal(back.keys.get('drawer-'+right+'-0-face'),'drawer');
  assert.equal(back.keys.returnedPanels[b].body_variant_id,memo.panels[b].body_variant_id);
  const old=checkedBank(back.fields);
  assert.deepEqual(old.spec.shelfChoices,original.spec.shelfChoices);
  assert.deepEqual(old.spec.partFits,original.spec.partFits);
  assert.deepEqual(old.spec.dividerPositions,[507]);assert.deepEqual(old.spec.dividerJoints,f.dividerJoints);
  assert.equal(old.spec.drawerBanks[right].railLength,350);
  assert.equal(old.spec.drawerBanks[right].coverFixing,'confirmat_dowel');
  assert.equal(old.drawerBanks[right].faces[0].width,memo.width);
  assert.equal(old.spec.drawerReturns,undefined);
  assert.equal(nativeShelfSupports(old.items).filter(x=>x.shelf_blank_id.endsWith(':'+b)).length,4);
 }
});

test('returning over a previously empty bay leaves a second removable shelf level with the cover',()=>{
 for(const right of [0,1]){
  const f=fixture();
  if(right){f.sectionShelves.reverse();f.shelfLevels.reverse();f.drawerBanks.unshift(null);}
  const wide=widenSheetRow(f,right,0,right?-1:1);
  const back=restoreDrawer(wide.fields,0,0,null,520);
  assert.equal(back.fields.sections,2);
  assert.deepEqual(back.fields.sectionShelves,[1,1]);
  assert.equal(nicheOpenings(back.fields,0)[0].top,nicheOpenings(back.fields,1)[0].top);
  assert.equal(back.fields.shelfChoices[1-right][0],'board/95388');
  assert.equal(checkedBank(back.fields).drawerBanks[right].faces[0].width,520);
 }
});

test('a saved interior post returns to its own opening without resetting later cabinet options',()=>{
 const f={...newWardrobe(),width:1200,nicheSplits:[{kind:'shelves',section:0,level:0,leftWidth:505,
   columns:[{gaps:[370,null]},{gaps:[370,null]}]}],drawerBanks:[{...bank(),columnOpening:0}]};
 const r=widenSheetRow(f,0,0,1);
 const saved=JSON.parse(JSON.stringify(checkedBank(r.fields).spec));
 saved.depth+=10;
 const back=restoreDrawer(saved,0,0);
 assert.equal(back.fields.depth,saved.depth);
 assert.equal(back.fields.nicheSplits[0].leftWidth,505);
 assert.deepEqual(back.fields.nicheSplits[0].columns.map(v=>v.gaps),[[370,null],[370,null]]);
 assert.equal(back.fields.drawerBanks[0].columnOpening,0);
 assert.equal(restoreDrawer(f,0,0),null);
});

test('returning a post must not discard a newly occupied bay or change ordinary drawers',()=>{
 const f=fixture(),wide=widenSheetRow(f,0,0,1).fields;
 const copy=structuredClone(wide);
 wide.nicheSplits[0].columns[0].gaps=[310,null];
 const modified=structuredClone(wide);
 assert.throws(()=>restoreDrawer(wide,0,0));
 assert.deepEqual(wide,modified);assert.deepEqual(f,fixture());
 assert.equal(drawerReturn(copy,0,1),null);
 assert.equal(restoreDrawer(f,0,0),null);
});

test('editing a shelf higher up and the guide after widening survives restoring a single row',()=>{
 const f=fixture();
 f.sectionShelves=[2,1];
 f.shelfLevels=[[{mode:'gap',mm:580},{mode:'gap',mm:310}],[{mode:'gap',mm:580}]];
 const joined=widenSheetRow(f,0,0,1).fields;
 const updated=setSheetFixing(joined,{section:0,level:1,column:0,opening:0},'confirmat_dowel').fields;
 updated.drawerBanks[0].railLength=350;
 const back=restoreDrawer(updated,0,0);
 assert.equal(back.fields.shelfChoices[0][1],'board/confirmat_dowel');
 assert.equal(back.fields.shelfChoices[1][0],'board/95388');
 assert.equal(back.fields.drawerBanks[0].railLength,350);
});

test('save wide, reopen, restore and save retains the custom decor and name of the removable half',()=>{
 for(const right of [0,1]){
  const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
  const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items[0],refresh(){},material:()=>null});
  const get=key=>state.items.find(i=>i.item_id.endsWith(':'+key));
  const keys=()=>new Map(state.items.map(p=>[p.item_id.split(':').at(-1),p.item_id]));
  const save=(fields,previousPartKeys)=>{
   const create=!state.items.length;
   const opts=create?{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id,
    rowPosition:{rotation:0,x:0,z:0,elevation_mm:0}}:{previousPartKeys};
   const plan=prepareAssistantPlan(adapter,{action:create?'create':'update',spec:wardrobeSpec(fields)},opts);
   state.items=JSON.parse(JSON.stringify(plan.next));
   return selectedCarcass(adapter);
  };
  const id='b343443b-bef8-4e98-b385-01b4444f5802',other='shelf-'+(1-right)+'-0';
  save({...fixture(),sectionShelves:[1,1],shelfLevels:[0,1].map(()=>[{mode:'gap',mm:580}]),
   dividerPositions:[507],drawerBanks:right?[null,bank()]:[bank(),null]});
  get(other).body_variant_id=id;get(other).name='Авторская полка';
  const c=selectedCarcass(adapter);
  const expanded=widenSheetRow(c.metadata.spec,right,0,right?-1:1,keys(),right,c);
  const saved=save(expanded.fields,expanded.keys);
  const result=restoreDrawer(saved.metadata.spec,0,0,keys());
  save(result.fields,result.keys);
  assert.equal(get(other).name,'Авторская полка');
  assert.equal(get(other).body_variant_id,id);
  assert.equal(nativeShelfSupports(state.items).filter(k=>k.shelf_blank_id.endsWith(':'+other)).length,4);
 }
});

test('cover retains manual name, decor, edge tape, grain and production note after reopening the attached project',()=>{
  const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
  const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items[0],refresh(){},material:()=>null});
  const get=key=>state.items.find(i=>i.item_id.endsWith(':'+key));
  const keys=()=>new Map(state.items.map(p=>[p.item_id.split(':').at(-1),p.item_id]));
  const save=(fields,previousPartKeys)=>{
   const create=!state.items.length;
   const opts=create?{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id,
    rowPosition:{rotation:0,x:0,z:0,elevation_mm:0}}:{previousPartKeys};
   const plan=prepareAssistantPlan(adapter,{action:create?'create':'update',spec:wardrobeSpec(fields)},opts);
   state.items=JSON.parse(JSON.stringify(plan.next));
   return selectedCarcass(adapter);
  };
  save({...fixture(),sectionShelves:[2,0],shelfLevels:[[{mode:'gap',mm:580},{mode:'gap',mm:310}],[]]});
  const cover=get('shelf-0-0'),upper=get('shelf-0-1');
  const custom={name:'Моя полка',production_note:'Примечание мастера',body_variant_id:'b343443b-bef8-4e98-b385-01b4444f5802',
    blank_grain:{axis:'width'},blank_edge_code:'1111',blank_edge_overrides:'1111',blank_edge_thickness_mm:2};
  Object.assign(cover,custom);upper.name='Остаётся сверху';
  const c=selectedCarcass(adapter);
  const up=dockSheetDrawer(c.metadata.spec,0,0,'move',keys(),c);
  const saved=save(up.fields,up.keys);
  assert.equal(get('shelf-0-0').name,upper.name);
  assert.equal(get('shelf-0-1'),undefined);
  const down=detachSheetDrawer(saved.metadata.spec,0,0,keys());
  save(down.fields,down.keys);
  for(const [key,value] of Object.entries(custom))assert.deepEqual(get('shelf-0-0')[key],value);
  assert.equal(get('shelf-0-1').name,upper.name);
  assert.equal(get('shelf-0-1').elevation_mm,upper.elevation_mm);
});
