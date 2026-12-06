import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {applyAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {readWardrobeRow,appendWardrobe,equalWardrobes,remainingWidth,prepareWardrobeRow,rowWalls} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {setRowFront} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-ui.mjs';
import {installedCuts} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';

function adapter(){
 const state={room:{width:3000,depth:3000,height:2700,setup_complete:true},items:[]};
 return new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(it=>it.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
test('wall row placement is exact on every wall, inherits materials, and preserves individual shelves and notes',()=>{
 for(const [wall,rotation] of Object.entries(rowWalls)){
  const a=adapter(),row=readWardrobeRow(a,wall);
  row.left=30;row.right=30;
  row.cabinets[0].materials.frontMaterialId='oak';
  assert.equal(remainingWidth(a.room,row),1740);
  appendWardrobe(a.room,row);appendWardrobe(a.room,row);
  assert.deepEqual(row.cabinets.map(c=>c.fields.width),[1200,1200,540]);
  assert.equal(row.cabinets[2].materials.frontMaterialId,'oak');
  row.cabinets[1].fields.sectionShelves=[2];
  const pending=prepareWardrobeRow(a,row,row.cabinets[2].id);
  applyAssistantPlan(a,pending);
  assert.throws(()=>prepareWardrobeRow(a,row),/изменился/);
  const first=a.items.find(it=>it.item_id===row.cabinets[0].id+':left');
  first.production_note='Сохранить обозначение';
  const next=readWardrobeRow(a,wall);
  equalWardrobes(a.room,next);applyAssistantPlan(a,prepareWardrobeRow(a,next));
  assert.deepEqual(next.cabinets.map(c=>c.fields.width),[980,980,980]);
  for(const [i,c] of next.cabinets.entries()){
   const m=a.items.find(it=>it.item_id===c.id+':left').assistant_carcass;
   assert.equal(localPoint(m.position,rotation).x,-1500+30+980*(i+.5));
   assert.equal(m.position.rotation,rotation);assert.equal(m.spec.sectionShelves[0],i===1?2:0);
  }
  assert.equal(a.items.find(it=>it.item_id===first.item_id).production_note,first.production_note);
 }
});
test('manual support positions vary door widths and hinge axes stay attached to the actual support',()=>{
 for(const swing of ['triple','four']){
  const f={width:1200,height:2200,depth:577,thickness:18,sections:2,sectionShelves:[0,0],dividerPositions:[700],back:true};
  setRowFront(f,swing);
  const b=buildCarcass(wardrobeSpec(f),{idPrefix:'case'});
  assert.equal(b.doors.length,swing==='triple'?3:4);assert.equal(b.drawerIssues.length,0);
  assert.equal(b.doors[0].hostKey,'left');assert.equal(b.doors[1].hostKey,'divider-0');assert.equal(b.doors.at(-1).hostKey,'right');
  assert.equal(b.doors[1].left+b.doors[1].width,725.5);
  for(let i=1;i<b.doors.length;i++)assert.equal(b.doors[i].left-b.doors[i-1].left-b.doors[i-1].width,3);
 }
});
test('the 900 mm bay receives the pair on either side while the single leaf can hinge on the divider',()=>{
 for(const [divider,pairSide,leaf,side,slot] of [[473,'right','door-section-0-left','right',0],[873,'left','door-section-1-right','left',1]]){
  const bank=()=>({kind:'internal',layout:'equal',gap:30,railFamily:'concealed',opening:'soft',faces:[{height:null},{height:null},{height:null}]});
  const f={width:1400,height:1800,depth:340,thickness:18,sections:2,back:true,sectionShelves:[1,1],
   shelfLevels:[[{mode:'floor',mm:680}],[{mode:'floor',mm:750}]],dividerPositions:[divider],drawerBanks:[bank(),bank()]};
  setRowFront(f,'triple');
  assert.equal(f.front.pairSide??'left',pairSide);
  const initial=buildCarcass(wardrobeSpec(f));
  assert.deepEqual(initial.doors.map(d=>d.width).sort((a,b)=>a-b),[447,447,497]);
  assert.equal(initial.doors.find(d=>d.key===leaf).hostKey,side==='left'?'right':'left');
  f.front.rowOpenings={[leaf]:side};setRowFront(f,'triple');
  const spec=wardrobeSpec(f),group_id='qa',built=buildCarcass(spec,{idPrefix:group_id});
  const position={x:100,z:350,elevation_mm:140,rotation:90};
  const items=placeCarcass(built,position).map(it=>({...it,assistant_carcass:{group_id,spec,position}}));
  const part=key=>items.find(p=>p.item_id==='qa:'+key);
  assert.deepEqual(built.drawerIssues,[]);
  assert.deepEqual(spec.dividerPositions,[divider]);
  assert.equal(spec.front.hinges[leaf].article,'112644');
  const hinges=doorHinges(part(leaf),items),spacer=part('drawer-'+slot+'-spacer-'+side);
  assert.ok(hinges.length&&hinges.every(h=>h.door_side===side&&h.host_blank_id==='qa:divider-0'));
  const otherSlot=1-slot,otherSide=side==='right'?'left':'right';
  const opposite=part('drawer-'+otherSlot+'-spacer-'+otherSide);
  assert.ok(built.drawerBanks[otherSlot].cuts[otherSide].length>0);
  const round=cuts=>cuts.map(row=>row.map(n=>Math.round(n*1000)));
  assert.deepEqual(round(installedCuts(opposite,items)),round(built.drawerBanks[otherSlot].cuts[otherSide]));
  assert.deepEqual(round(installedCuts(spacer,items)),round(built.drawerBanks[slot].cuts[side]));
  assert.notDeepEqual(installedCuts(spacer,items),installedCuts(opposite,items));
  const invalid=structuredClone(f);invalid.front.pairSide=pairSide==='right'?'left':'right';setRowFront(invalid,'triple');
  assert.throws(()=>wardrobeSpec(invalid),/шире 600 мм/);
 }
});
test('a standard pair on the central post fits the internal spacers on both plies on rebuild',()=>{
 const bank=()=>({kind:'internal',layout:'equal',gap:30,railFamily:'concealed',opening:'soft',faces:[{height:null},{height:null},{height:null}]});
 const spec=wardrobeSpec({width:1000,height:1800,depth:340,thickness:18,sections:2,back:true,sectionShelves:[1,1],
  shelfLevels:[[{mode:'floor',mm:680}],[{mode:'floor',mm:750}]],drawerBanks:[bank(),bank()],
  front:{swing:'pair',offset:90,hinges:{'door-left':{article:'112644'},'door-right':{article:'112644'}}}});
 const fitted=buildCarcass(spec),banks=fitted.drawerBanks;
 assert.deepEqual(fitted.drawerIssues,[]);
 assert.deepEqual(banks.map(b=>[b.spacerL,b.spacerR]),[[0,18],[18,0]]);
 assert.ok(banks.every(b=>(b.cuts.left??b.cuts.right).length>0));
});
test('a row that overflows leaves the original project and all its identifiers intact',()=>{
 const a=adapter(),row=readWardrobeRow(a,'A');equalWardrobes(a.room,row);
 const placed=prepareWardrobeRow(a,row);applyAssistantPlan(a,placed);
 const previous=structuredClone(a.items),edit=readWardrobeRow(a,'A');
 edit.cabinets[1].fields.width=1100;
 assert.throws(()=>prepareWardrobeRow(a,edit),/правый край/);
 assert.deepEqual(a.items,previous);
});
test('opening the row from a cabinet form retains the pending shelves, hardware and cabinet identity',()=>{
 const a=adapter(),row=readWardrobeRow(a,'A'),first=row.cabinets[0];
 applyAssistantPlan(a,prepareWardrobeRow(a,row));
 const fields=structuredClone(first.fields);
 fields.sectionShelves=[2];fields.front.hinges={'door-right':{article:'112595'}};
 fields.front.handles={'door-right':{article:'52188',edge:'left',from:'center',offset:50,inset:50}};
 setRowFront(fields,'triple');
 assert.deepEqual(fields.sectionShelves,[2,2]);
 assert.equal(fields.front.handles['door-section-1-right'].article,'52188');
 const edited=readWardrobeRow(a,'A',{id:first.id,fields,name:'Шкаф у окна'});
 assert.equal(edited.cabinets.length,1);assert.equal(edited.cabinets[0].id,first.id);
 applyAssistantPlan(a,prepareWardrobeRow(a,edited,first.id));
 const added=readWardrobeRow(a,'A',{fields:{...first.fields,width:600},name:'Шкаф справа'});
 assert.equal(added.cabinets.length,2);assert.notEqual(added.cabinets[1].id,first.id);
 assert.equal(added.cabinets[0].fields.front.swing,'triple');
});
