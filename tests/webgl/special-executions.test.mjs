import assert from 'node:assert/strict';
import test from 'node:test';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {kitchenRuns} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {checkProject} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {buildReadySolution,readySolutions} from '../../backend/v2/cabinet_assets/planner/ready-solutions.mjs';

const options={template:()=>null,material:()=>null,estimate:{missing:0}};
const original={items:[{item_id:'existing'}]};
const adapter={bridge:{...options,state:()=>original}};
const get=(id,values)=>buildReadySolution(adapter,'executions',id,values).scene;
const part=(scene,key)=>scene.items.find(item=>item.item_id.endsWith(':'+key));

test('all six executions can build an editable scene and leave the open project untouched',()=>{
  for(const solution of readySolutions.executions){
    const scene=get(solution.id);
    assert.ok(scene.items.find(item=>item.item_id===scene.selected_item_id),solution.id);
    assert.equal(new Set(scene.items.map(item=>item.item_id)).size,scene.items.length);
    assert.deepEqual(original,{items:[{item_id:'existing'}]});
  }
});

test('a sink cutout moves left and right without a piece crossing the plumbing gap',()=>{
  const left=get('sink-u-drawer',{cutOffset:-40}),right=get('sink-u-drawer',{cutOffset:40});
  assert.equal(part(left,'u-left').width,part(right,'u-right').width);
  assert.equal(part(left,'u-right').width,part(right,'u-left').width);
  for(const [scene,offset] of [[left,-40],[right,40]]){
    const a=part(scene,'u-left'),b=part(scene,'u-right');
    assert.equal(a.x+a.width/2,offset-120);
    assert.equal(b.x-b.width/2,offset+120);
    assert.equal(checkProject(scene,options).issues.filter(issue=>issue.code==='draft-execution').length,1);
  }
  assert.throws(()=>get('sink-u-drawer',{cutOffset:200,width:600}),/сифон/);
  assert.equal(part(left,'u-left').blank_thickness_mm,16);
  assert.equal(part(left,'u-face').draft_execution.guide_length,500);
  assert.throws(()=>get('sink-u-drawer',{guideLength:550}),/монтажного запаса/);
});

test('ordinary carcass rebuild cannot turn a draft execution into a workshop model',()=>{
  const scene=get('sink-u-drawer'),selected=scene.items[0];
  const existing={items:scene.items,selected,room:scene.room,state:scene};
  assert.throws(()=>prepareAssistantPlan(existing,{action:'update',spec:{...selected.assistant_carcass.spec,width:840}}),/Готовые решения/);
  assert.ok(scene.items.every(item=>item.draft_execution?.kind==='sink-u-drawer'));
});

test('TITAN keeps handed SKU, mirrored filler, and collision reason on the moving facade',()=>{
  const left=get('corner-mechanism',{side:'left'}),right=get('corner-mechanism',{side:'right'});
  assert.equal(part(left,'mechanism-face').draft_execution.article,'10050033');
  assert.equal(part(right,'mechanism-face').draft_execution.article,'10050034');
  assert.equal(part(left,'mechanism-filler').x,-part(right,'mechanism-filler').x);
  assert.equal(part(left,'mechanism-face').x,-part(right,'mechanism-face').x);
  assert.equal(part(left,'titan-basket-inner-0').width,478);
  assert.equal(part(left,'titan-basket-outer-1').depth,454);
  const front=part(right,'mechanism-face');
  right.items.push(blankItem({name:'Соседний фасад',length:200,partWidth:250,axis:'back',x:front.x,z:500,elevation:120}));
  const conflict=checkProject(right,options).issues.find(issue=>issue.code==='draft-opening');
  assert.match(conflict.message,/Соседний фасад/);
  assert.equal(conflict.itemId,front.item_id);
  assert.throws(()=>get('corner-mechanism',{face:510}),/450 до 500/);
});

test('island and peninsula use shared top with the requested size and connect at the chosen wall',()=>{
  const island=get('island',{width:1550,depth:760,height:910});
  const [worktop]=kitchenRuns(island.items,island.room).flatMap(run=>run.parts);
  assert.deepEqual(worktop.size,{x:1550,y:38,z:760});
  assert.equal(worktop.position.y+worktop.size.y/2,910);
  for(const [side,sign] of [['left',-1],['right',1]]){
    const peninsula=get('peninsula',{side});
    const [run]=kitchenRuns(peninsula.items,peninsula.room);
    const [top]=run.parts;
    assert.equal(run.position.x+top.position.x+sign*top.size.x/2,sign*peninsula.room.width/2);
    assert.equal(peninsula.items.some(item=>item.draft_execution),false);
  }
});

test('laundry appliance bays stay clear at the floor and seat uses solid native laminated top',()=>{
  const laundry=get('laundry',{machineHeight:910});
  assert.equal(part(laundry,'bottom'),undefined);
  const shelfLevels=laundry.items.filter(item=>item.item_id.includes(':shelf-')).map(item=>item.elevation_mm).sort((a,b)=>a-b);
  assert.deepEqual(shelfLevels,[990,1022]);
  assert.ok(laundry.items.every(item=>item.draft_execution?.kind==='laundry'));
  assert.match(part(laundry,'laundry-washer').name,/WGG244F9GB/);
  assert.equal(part(laundry,'laundry-dryer').draft_execution.dryer_closed_depth,648);
  assert.throws(()=>get('laundry',{serviceGap:80}),/запаса/);
  const bench=get('shoe-bench',{height:510});
  const top=part(bench,'top');
  assert.equal(top.elevation_mm+top.height,510);
  assert.equal(top.blank_lamination,'glued_18_18');
  assert.equal(top.blank_thickness_mm,36);
  assert.equal(bench.items.filter(item=>item.blank_axis==='front').length,2);
});
