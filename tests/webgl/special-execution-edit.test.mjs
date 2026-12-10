import assert from 'node:assert/strict';
import test from 'node:test';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {rotateXZ} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {checkProject} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {buildReadySolution} from '../../backend/v2/cabinet_assets/planner/ready-solutions.mjs';
import {prepareExecutionEdit,savedExecution} from '../../backend/v2/cabinet_assets/planner/special-execution-edit.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';

const lookups={material:()=>null,template:()=>null,estimate:{missing:0}};
const part=(items,key)=>items.find(item=>item.item_id.endsWith(':'+key));
function fixture(id,values){
 const {scene}=buildReadySolution({bridge:lookups},'executions',id,values);
 return {scene,adapter:new StateAdapter({...lookups,state:()=>scene})};
}
function rotateGroup(scene){
 const position={x:200,z:100,rotation:90,elevation_mm:0};
 scene.items=scene.items.map(item=>{
  const {x,z}=rotateXZ(item.x,item.z,90);
  return {...item,x:x+position.x,z:z+position.z,rotation:90,assistant_carcass:{...item.assistant_carcass,position}};
 });
 return position;
}

test('editing a rotated laundry cabinet keeps its position, notes, part IDs, and adjacent furniture',()=>{
 const {scene,adapter}=fixture('laundry');
 const position=rotateGroup(scene);
 scene.room.width=1160;
 const selected=part(scene.items,'laundry-dryer'),first=scene.items[0],shelf=scene.items.find(item=>item.blank_binding);
 first.production_note='Проверить розетку';
 scene.production_note='Комментарий по всему проекту';
 const neighbor=blankItem({name:'Соседняя деталь',axis:'back',length:200,partWidth:220,x:-350,z:-900});
 scene.items.push(neighbor);
 const before=structuredClone(scene);
 const {meta,values}=savedExecution(selected);
 const result=prepareExecutionEdit(adapter,meta.group_id,{...values,width:1440,depth:720,serviceGap:60},selected.item_id);
 const changed=part(result.items,'laundry-dryer');
 assert.deepEqual(scene,before);
 assert.deepEqual(result.items.at(-1),neighbor);
 assert.deepEqual(result.items.map(item=>item.item_id),before.items.map(item=>item.item_id));
 assert.deepEqual(changed.assistant_carcass.position,position);
 assert.equal(changed.rotation,90);
 assert.equal(changed.draft_execution.service_gap,60);
 assert.equal(result.selectedId,selected.item_id);
 assert.equal(result.items[0].production_note,first.production_note);
 assert.ok(shelf);
 assert.deepEqual(result.items.find(item=>item.item_id===shelf.item_id).blank_binding,shelf.blank_binding);
});

test('a failed edit leaves the loaded scene available unchanged',()=>{
 const {scene,adapter}=fixture('laundry');
 const selected=scene.items[0];
 const {meta,values}=savedExecution(selected);
 const before=structuredClone(scene);
 assert.throws(()=>prepareExecutionEdit(adapter,meta.group_id,{...values,washerOpenDepth:620},selected.item_id),/открытым люком/);
 assert.throws(()=>prepareExecutionEdit(adapter,meta.group_id,{...values,depth:650},selected.item_id),/заднего запаса/);
 assert.deepEqual(scene,before);
});

test('saving edits keeps the marked draft for the sink and switches the TITAN article with its hand',()=>{
 for(const [kind,changes,leaf,field,expected] of [
  ['sink-u-drawer',{cutOffset:40},'u-base','cutout_offset',40],
  ['corner-mechanism',{side:'right'},'mechanism-face','article','10050034'],
 ]){
  const {scene,adapter}=fixture(kind);
  const selected=part(scene.items,leaf);
  const {meta,values}=savedExecution(selected);
  const {items,selectedId}=prepareExecutionEdit(adapter,meta.group_id,{...values,...changes},selected.item_id);
  assert.equal(selectedId,selected.item_id);
  assert.equal(part(items,leaf).draft_execution[field],expected);
  assert.ok(items.every(item=>item.draft_execution.kind===kind));
 }
});

test('laundry clearance reports the appliance and respects rotation, height, and legacy defaults',()=>{
 const {scene}=fixture('laundry');
 rotateGroup(scene);
 const washer=part(scene.items,'laundry-washer');
 const dryer=part(scene.items,'laundry-dryer');
 delete washer.draft_execution.washer_open_depth;
 const obstacle=blankItem({name:'Тумба напротив стиральной машины',axis:'back',length:200,partWidth:300,
  rotation:90,x:washer.x-300,z:washer.z});
 scene.items.push(obstacle);
 const clearance=()=>checkProject(scene,lookups).issues.filter(issue=>issue.code==='laundry-door-clearance');
 assert.deepEqual(clearance().map(issue=>issue.itemId),[washer.item_id]);
 assert.match(clearance()[0].message,/437 мм.+Тумба напротив/);
 obstacle.elevation_mm=950;
 assert.equal(clearance().length,0);
 obstacle.elevation_mm=0;
 obstacle.z=dryer.z;
 assert.deepEqual(clearance().map(issue=>issue.itemId),[dryer.item_id]);
 assert.match(clearance()[0].message,/448 мм/);
});
