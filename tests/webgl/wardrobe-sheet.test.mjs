import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {nativeShelfSupports} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {nicheOpenings} from '../../backend/v2/cabinet_assets/planner/wardrobe-niches.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {editSheetPost,moveSheetRow,setSheetFixing,widenSheetRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';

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
 }
});
