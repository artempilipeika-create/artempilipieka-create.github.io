import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {applyAssistantPlan,prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {readWardrobeRow,resizeRowCabinet,appendWardrobe,anchorRowWidth,prepareWardrobeRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {addRowCaps} from '../../backend/v2/cabinet_assets/planner/wardrobe-row-cap-ui.mjs';
import {updatePanelFit} from '../../backend/v2/cabinet_assets/planner/panel-machining-ui.mjs';
import {resizeBodyEdge} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-ui.mjs';
import {wardrobeSpec,newWardrobe,resizeWardrobeStock,resizeInstalledDepth} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';

const scenes=[],ids={16:crypto.randomUUID(),18:DEFAULT_MATERIALS.body_variant_id,25:crypto.randomUUID()};
function adapter(){
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 return new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function capture(a){
 scenes.push(structuredClone({schema_version:2,room:a.room,items:a.items}));
 a.state.items=JSON.parse(JSON.stringify(a.items));
 assert.ok(selectedCarcass(a));
}
const get=(a,key)=>a.items.find(i=>i.item_id.endsWith(':'+key));
const model=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'body'});
const basic=()=>({...newWardrobe(),width:1080,height:2160,depth:600,sections:2,sectionShelves:[2,1],front:{swing:'pair',offset:90}});
function save(a,f,rotation=0){
 const spec=wardrobeSpec(f),create=!a.items.length;
 const plan=prepareAssistantPlan(a,{action:create?'create':'update',spec},{bodyMaterialId:ids[f.thickness],
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,...create?{rowPosition:{rotation,x:0,z:0,elevation_mm:0}}:{}});
 applyAssistantPlan(a,plan);
}
for(const [i,wall] of ['A','B','C','D'].entries())test('Anchor row on wall '+wall+' with common caps and toes',()=>{
 const a=adapter(),row=readWardrobeRow(a,wall);
 row.left=200;
 const first=row.cabinets[0];
 resizeRowCabinet(first,800);
 first.fields.feet={article:'86502',front:80,rear:60};first.fields.overallHeight=2300;
 for(let j=0;j<2;j++)resizeRowCabinet(appendWardrobe(a.room,row),800);
 row.plinth='shared';addRowCaps(row,'flat');
 const id=row.cabinets[1].id;
 const apply=r=>applyAssistantPlan(a,prepareWardrobeRow(a,r,id));
 const ends=()=>['left','right'].map(k=>localPoint(a.items.find(p=>p.item_id===id+':'+k),i*90).x);
 apply(row);
 const change=(anchor,width)=>{
  const old=readWardrobeRow(a,wall),cab=old.cabinets[1];
  cab.fields=resizeBodyEdge(cab.fields,anchor==='right'?'left':'right',width);
  anchorRowWidth(old,cab,anchor);apply(old);
 };
 const [lo,hi]=ends();
 change('right',900);assert.deepEqual(ends(),[lo-100,hi]);
 assert.equal(a.items.find(p=>p.blank_cap_run).width,2500);
 assert.equal(a.items.find(p=>p.blank_plinth_run).width,2500);
 capture(a);
 change('left',800);assert.deepEqual(ends(),[lo-100,hi-100]);
 change('center',820);assert.deepEqual(ends(),[lo-110,hi-90]);
 assert.throws(()=>change('center',821),/чётное/);
 assert.throws(()=>change('right',1050),/Слева/);
});
test('Depth with fronts, overlay per section including an open bay, resizable posts and actual back seam',()=>{
 const f={...basic(),sections:3,sectionShelves:[1,1,1],backPanels:['hdf','body','open']};
 const draft=resizeInstalledDepth(f,620),b=model(draft);
 assert.equal(b.spec.depth,584);assert.equal(b.envelope.depth,620);
 assert.equal(get(b,'back-section-0').depth,3);assert.equal(get(b,'back-section-1').depth,18);
 assert.ok(!get(b,'back-section-2'));
 const edge=(b,k)=>get(b,k).x+get(b,k).width/2;
 assert.equal(edge(b,'back-section-0'),get(b,'divider-0').x);
 assert.equal(edge(b,'back-section-1'),get(b,'divider-1').x);
 assert.equal(wardrobeDrawing(b,'back').svg.match(/data-back-choice-target/g).length,3);
 const a=adapter();save(a,draft);capture(a);
 const changed=resizeWardrobeStock(draft,16);assert.equal(changed.depth,586);
 assert.equal(model(changed).envelope.depth,620);
 save(a,changed);capture(a);
 assert.equal(get(a,'back-section-1').depth,16);assert.equal(get(a,'back-section-1').body_variant_id,ids[16]);
 assert.equal(edge(model(changed),'back-section-0'),get(model(changed),'divider-0').x);
 assert.deepEqual(selectedCarcass(a).metadata.spec.backPanels,f.backPanels);
});
test('Recalculate 18 to 16, retain custom fasteners, supports and openings',()=>{
 const f={...basic(),shelfChoices:[['board/confirmat','board/95388'],['board/95388']],widthLocks:[450,null]};
 const a=adapter();save(a,f);
 const before=structuredClone(f),old=get(a,'shelf-1-0').width;
 const next=resizeWardrobeStock(f,16);assert.deepEqual(f,before);
 save(a,next,90);capture(a);
 assert.equal(get(a,'shelf-1-0').width,old+6);
 assert.equal(get(a,'shelf-0-0').width,450);
 assert.equal(get(a,'divider-0').width,16);
 assert.equal(get(a,'divider-0').height,f.height-32);
 assert.equal(get(a,'top').width,1048);
 assert.equal(get(a,'door-left').depth,18);
 const joints=nativeCarcassJoints(a.items);
 assert.ok(joints.length);
 assert.ok(joints.filter(j=>j.joint_part==='confirmat').every(j=>j.source_file.includes('side_16')));
 assert.deepEqual(selectedCarcass(a).metadata.spec.shelfChoices,f.shelfChoices);
 const wrong={...f,shelfChoices:[['board/134286','board/95388'],['board/95388']]};
 assert.throws(()=>resizeWardrobeStock(wrong,25),/держатель/);
});
for(const overlay of [false,true])test('Independent frame gauges including real attachment axes · '+overlay,()=>{
 let f=basic();
 if(overlay)Object.assign(f,{topFit:'overlay',bottomFit:'overlay'});
 for(const [key,stock] of Object.entries({left:16,right:25,top:25,bottom:16}))f=updatePanelFit(f,key,{stock,material:ids[stock]});
 const b=model(f),a=adapter();
 assert.equal(get(b,'top').width,overlay?1080:1039);
 assert.equal(get(b,'left').height,overlay?2119:2160);
 assert.equal(get(b,'divider-0').height,2119);
 assert.equal(get(b,'shelf-0-0').width+get(b,'shelf-1-0').width,1017);
 save(a,f,270);capture(a);
 const joints=nativeCarcassJoints(a.items);
 assert.ok(joints.length>0);
 for(const j of joints){
  const host=a.items.find(p=>p.item_id===j.host_blank_id);
  if(j.joint_part==='confirmat'&&host.blank_thickness_mm!==18)
   assert.ok(j.source_file.includes('side_'+host.blank_thickness_mm));
 }
 assert.deepEqual(selectedCarcass(a).metadata.spec.partFits,f.partFits);
 save(a,{...f,width:1150});capture(a);
 assert.equal(get(a,'left').body_variant_id,ids[16]);
 assert.equal(get(a,'right').body_variant_id,ids[25]);
 const feet={article:'86502',front:80,rear:60};
 const supported=model({...f,feet});
 assert.equal(get(supported,'bottom').width,overlay?1080:1039);
 assert.throws(()=>model({...f,feet:{...feet,toeReturns:'left'}}),/клипсы/);
});
for(const rotation of [0,90,180,270])test('Opt in to 16 mm local and nested posts with measured supports · '+rotation,()=>{
 const f={...newWardrobe(),width:1350,height:2100,depth:600,clearLayout:true,
  nicheSplits:[{section:0,level:0,kind:'shelves',postRanges:[{top:1200},{bottom:300}],
   columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}],
   branches:[{id:0,column:2,opening:1,fixing:'confirmat',columns:[{gaps:[310,null]},{gaps:[null]}]}]}]};
 const before=structuredClone(f),a=adapter();save(a,f,rotation);
 const changed=resizeWardrobeStock(f,16,{includePartitions:true});
 assert.deepEqual(f,before);save(a,changed);capture(a);
 const posts=['niche-0-0-divider','niche-0-0-1-divider','niche-0-0-100-divider'].map(key=>get(a,key));
 const x=it=>localPoint(it,rotation).x;
 for(const p of posts){
  assert.equal(p.width,16);assert.equal(p.body_variant_id,ids[16]);
  assert.ok(nativeCarcassJoints(a.items).some(j=>j.joined_panel_id===p.item_id));
 }
 assert.equal(x(posts[0])-x(get(a,'left')),445);
 assert.equal(x(posts[1])-x(posts[0]),445);
 assert.equal(x(posts[2])-x(posts[1]),222);
 assert.equal(get(a,'shelf-niche-0-0-100-0').width,204);
 assert.equal(get(a,'shelf-niche-0-0-cap-0-top').width,874);
 assert.ok(nativeCarcassJoints(a.items).some(j=>j.joined_panel_id===posts[2].item_id&&j.source_file.includes('side_16')));
 const old=resizeWardrobeStock(changed,18,{includePartitions:true});
 assert.equal(old.nicheSplits[0].postStock,undefined);save(a,old);
 assert.equal(get(a,'niche-0-0-100-divider').width,18);
 assert.equal(get(a,'niche-0-0-100-divider').body_variant_id,ids[18]);
});
test('A 16 mm row with a locked right opening can be restored to standalone 18 mm stock',()=>{
 const f=editPartition({...basic(),sections:1,sectionShelves:[1]},{section:0,level:0}).fields;
 f.nicheSplits[0].lockedRight=370;
 const a=adapter();save(a,f);
 const g=resizeWardrobeStock(f,16,{includePartitions:true});
 save(a,g);capture(a);
 const post=()=>get(a,'niche-0-0-divider');
 assert.equal(post().width,16);
 assert.equal(post().body_variant_id,ids[16]);
 assert.equal(get(a,'right').x-8-post().x-8,370);
 const next=structuredClone(g);delete next.nicheSplits[0].postStock;
 const plan=prepareAssistantPlan(a,{action:'update',spec:wardrobeSpec(next)},{bodyMaterialId:ids[16],drawerMaterialId:ids[18]});
 applyAssistantPlan(a,plan);capture(a);
 assert.equal(post().width,18);
 assert.equal(post().body_variant_id,ids[18]);
 assert.equal(get(a,'right').x-8-post().x-9,370);
});
for(const drawers of [false,true])test('Independent frame gauges with branches and internal drawers · '+drawers,()=>{
 const ui={fields:{...newWardrobe(),width:1350,height:2100,depth:600,clearLayout:true,
  nicheSplits:[{section:0,level:0,kind:'shelves',postRanges:[{top:1200},{bottom:300}],
   columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}],
   branches:[{id:0,column:2,opening:1,fixing:'confirmat',columns:[{gaps:[310,null]},{gaps:[null]}]}]}]},output:{},changed(){}};
 if(drawers)installBank(ui,0,0,null,false,'internal',{column:1,opening:0,count:2});
 const prior=model(ui.fields);
 let f=updatePanelFit(ui.fields,'top',{stock:25,material:ids[25]});
 if(!drawers){
  for(const [key,stock] of Object.entries({left:16,right:25,bottom:16}))f=updatePanelFit(f,key,{stock,material:ids[stock]});
 }else{
  assert.ok(f.drawerBanks?.[33],ui.output.textContent);
  assert.throws(()=>updatePanelFit(f,'left',{stock:16,material:ids[16]}),/толщина/);
 }
 const a=adapter();save(a,f,270);capture(a);
 const branch=get(a,'niche-0-0-100-divider');
 assert.equal(branch.elevation_mm+branch.height,get(a,'top').elevation_mm);
 const joints=nativeCarcassJoints(a.items);
 assert.ok(joints.some(j=>j.joined_panel_id===branch.item_id&&j.host_blank_id===get(a,'top').item_id&&j.source_file.includes('side_25')));
 assert.equal(get(a,'top').height,25);
 if(drawers){
  assert.equal(wardrobeHardware(a.items).filter(h=>h.aks_kind==='rail').length,4);
  assert.equal(get(a,'drawer-33-0-side-left').elevation_mm,get(prior,'drawer-33-0-side-left').elevation_mm);
 }
});
test('Local divider stays on its own 18 mm stock after changing carcass material',()=>{
 const f=editPartition({...basic(),sections:1,sectionShelves:[1]},{section:0,level:0}).fields;
 const a=adapter();save(a,f);save(a,resizeWardrobeStock(f,16));capture(a);
 assert.equal(get(a,'niche-0-0-divider').width,18);
 assert.equal(get(a,'niche-0-0-divider').body_variant_id,ids[18]);
 assert.equal(get(a,'left').body_variant_id,ids[16]);
});
test.after(()=>{if(process.env.MF_BODY_OUTPUT)writeFileSync(process.env.MF_BODY_OUTPUT,JSON.stringify(scenes));});
