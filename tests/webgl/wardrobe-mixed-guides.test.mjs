import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {drawerStroke} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {drawerGuide,withGuide,anyPush,bankRailWidth} from '../../backend/v2/cabinet_assets/planner/drawer-guides.mjs';
import {drawerRailSnapshot,drawerRailChanges,frontProjection} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawers.mjs';
import {copyBoxOptions} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {changeDrawerGuide,swapDrawerFaces,installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {depthGuidePlan} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
const cabinet=()=>({...newWardrobe(),width:700,height:2000,depth:600,sections:1,sectionShelves:[1],clearLayout:true,shelfLevels:[[{mode:'floor',mm:780}]],drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:Array.from({length:3},()=>({height:null}))}]});

const soft={railFamily:'concealed',opening:'soft',faceFixing:'cam',railLength:400};
const push={railFamily:'concealed',opening:'push',faceFixing:'plank',railLength:500};
const bottom={width:4,depth:5,offset:8};
function mixed(kind='internal'){
 let f=cabinet();
 f.drawerBanks[0].kind=kind;
 if(kind==='external')f.drawerBanks[0].gap=3;
 f.drawerBanks[0].faces[0].floorGroove={...bottom};
 f=changeDrawerGuide(f,0,1,soft);
 f=changeDrawerGuide(f,0,2,push);
 return f;
}
const preview=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'ind'});
test('A shallower case offers only incompatible unlocks without editing the saved settings',()=>{
 const f=mixed();
 f.drawerBanks[0].railLength=550;
 assert.equal(depthGuidePlan(f),null);
 f.depth=480;
 const snapshot=structuredClone(f),plan=depthGuidePlan(f);
 assert.deepEqual(f,snapshot);
 assert.deepEqual(plan.changes.map(c=>[c.length,c.result]),[[550,[450]],[500,[450]]]);
 assert.equal(plan.fields.drawerBanks[0].faces[1].guide.railLength,400);
 assert.deepEqual(preview(plan.fields).drawerBanks[0].faces.map(face=>face.rail.length),[450,400,450]);
 f.depth=240;
 assert.equal(depthGuidePlan(f),null);
});
function assemble(f,rotation=0){
 const spec=wardrobeSpec(f),state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,refresh(){},material:()=>null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
   frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}});
 state.items=plan.next;
 return state;
}
for(const kind of ['internal','external'])test('separate guides, grooved HDF and PRIME fixings on all four rotations · '+kind,()=>{
 const f=mixed(kind),b=preview(f).drawerBanks[0];
 assert.deepEqual(b.faces.map(row=>row.rail.length),[550,400,500]);
 assert.equal(b.faces[2].z-b.faces[0].z,kind==='internal'?0:4);
 assert.equal(frontProjection(wardrobeSpec(f)),kind==='internal'?0:22);
 assert.equal(anyPush(f.drawerBanks[0]),true);
 assert.equal(bankRailWidth(f.drawerBanks[0]),226);
 for(const angle of [0,90,180,270]){
  const state=assemble(f,angle),items=state.items;
  const get=(i,role)=>items.find(q=>q.item_id.endsWith(':drawer-0-'+i+'-'+role));
  const group=get(1,'face').assistant_carcass.group_id;
  assert.equal(get(1,'front'),undefined);assert.equal(get(2,'front').blank_thickness_mm,18);
  assert.equal(get(0,'bottom').blank_thickness_mm,3);
  assert.equal(get(1,'bottom').blank_thickness_mm,18);
  assert.equal(get(0,'side-left').blank_machining[0].offset,8);
  assert.deepEqual([0,1,2].map(i=>get(i,'side-left').depth),[550,390,490]);
  assert.deepEqual([0,1,2].map(i=>drawerStroke(items,group,'0-'+i)),[550,400,500]);
  const parts=wardrobeHardware(items);
  assert.deepEqual(parts.filter(r=>r.length_mm).map(r=>[r.article,r.length_mm]),[['114798',550],['114798',550],['113645',400],['113665',500]]);
  if(angle===0&&process.env.MF_GUIDE_TEST_OUTPUT)writeFileSync(process.env.MF_GUIDE_TEST_OUTPUT+'/'+kind+'.json',
   JSON.stringify({schema_version:2,room:state.room,items}));
 }
});
test('inherited guide is distinct from a manual choice, merge, swaps and copying preserve locks',()=>{
 const f=mixed(),before=structuredClone(f);
 assert.throws(()=>changeDrawerGuide(f,0,0,push),/дно/);
 assert.throws(()=>changeDrawerGuide(f,0,1,{...soft,railLength:600}),/отсутствует/);
 assert.throws(()=>changeDrawerGuide(f,0,1,{railFamily:'ball',railLength:600}),/Не хватает/);
 assert.deepEqual(f,before);
 assert.throws(()=>copyBoxOptions(f,0,1,[2],['guide']),/зафиксирована/);
 const swapped=swapDrawerFaces(f,0,1,2).fields;
 assert.equal(drawerGuide(swapped.drawerBanks[0],1).opening,'push');
 assert.equal(drawerGuide(swapped.drawerBanks[0],2).opening,'soft');
 const inherited=changeDrawerGuide(f,0,1,undefined);
 assert.ok(!inherited.drawerBanks[0].faces[1].guide);
 assert.equal(preview(inherited).drawerBanks[0].faces[1].rail.length,550);
 const next=copyBoxOptions(inherited,0,2,[1],['guide']);
 assert.deepEqual(next.drawerBanks[0].faces[1].guide,push);
 assert.notEqual(next.drawerBanks[0].faces[1].guide,next.drawerBanks[0].faces[2].guide);
 assert.equal(withGuide('soft',{railLength:450}).railLength,450);
});
test('changing the block family never changes independent panels, support spans the longest runner',()=>{
 const f=mixed(),bank=f.drawerBanks[0];
 bank.faces[0].guide={railFamily:'ball',railLength:300};
 Object.assign(bank,soft);
 assert.deepEqual(preview(f).drawerBanks[0].faces.map(r=>r.rail.length),[300,400,500]);
 assert.equal(preview(f).drawerBanks[0].railSpan,504);
 bank.faces[2].guide=withGuide('push',null);
 f.depth=510;
 const prepared=preview(f).drawerBanks[0];
 assert.deepEqual(prepared.faces.map(r=>r.rail.length),[300,400,450]);
 assert.equal(prepared.railSpan,454);
 assert.deepEqual(f.drawerBanks[0].faces[0].floorGroove,bottom);
});
test('incompatible combinations cannot silently replace a chosen runner',()=>{
 const f=mixed();
 f.drawerBanks[0].faces[2].system='slimbox-push';
 assert.throws(()=>preview(f),/деревянного короба/);
});
test('only the unfixed drawer changes rail length when depth changes',()=>{
 const f=mixed(),before=drawerRailSnapshot(preview(f).drawerBanks);
 f.depth=540;
 const after=drawerRailSnapshot(preview(f).drawerBanks),changed=drawerRailChanges(before,after);
 assert.equal(changed.length,1);assert.equal(changed[0].index,0);assert.equal(changed[0].length,500);
});
for(const position of ['bottom','top'])test('a shorter block stays in the picked column with its own stop shelf · '+position,()=>{
 const fields={...newWardrobe(),width:1700,height:2100,depth:600,sections:2,sectionShelves:[2,1],clearLayout:true,
  nicheSplits:[{kind:'shelves',section:1,level:0,columns:[{gaps:[440,null]},{gaps:[580,null]}]}]};
 const ui={fields,changed(){},output:{textContent:''},sourceKeys:new Map()};
 installBank(ui,1,0,null,false,'internal',{column:1,opening:0,count:2,height:350,position});
 const bank=ui.fields.drawerBanks?.[34];
 assert.ok(bank,ui.output.textContent);
 assert.equal(bank.columnOpening,position==='top'?1:0);
 assert.equal(bank.height,350);
 assert.equal(ui.fields.nicheSplits[0].columns[0].gaps[0],440);
 assert.equal(ui.gapIndex,bank.columnOpening);
});
