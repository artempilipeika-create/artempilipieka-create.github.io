import test from 'node:test';
import assert from 'node:assert/strict';
import {dragLine} from '../../backend/v2/cabinet_assets/planner/panel-line-editor.mjs';
const a={across:560,span:800,width:17.5,offset:50,start:20,end:40};
test('line translations preserve run length, selected edge and exact limits',()=>{
 assert.deepEqual(dragLine(a,'line',50,-15),{start:60,end:0,offset:35});
 assert.deepEqual(dragLine({...a,reverse:true},'line',-80,-15),{start:0,end:60,offset:65});
 assert.deepEqual(dragLine(a,'start',2000,0),{start:759,end:40,offset:50});
 assert.deepEqual(dragLine(a,'end',-2000,0),{start:20,end:779,offset:50});
});
test('locked endpoints stop translations while the opposite endpoint remains movable',()=>{
 const locked={...a,locks:['offset','start']};
 assert.deepEqual(dragLine(locked,'line',40,100),{start:20,end:40,offset:50});
 assert.deepEqual(dragLine(locked,'start',10,0),{start:20,end:40,offset:50});
 assert.deepEqual(dragLine(locked,'end',10,0),{start:20,end:30,offset:50});
});
