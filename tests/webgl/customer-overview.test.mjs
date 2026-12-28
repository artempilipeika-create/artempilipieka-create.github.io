import test from 'node:test';
import assert from 'node:assert/strict';
import {customerOverview} from '../../backend/v2/cabinet_assets/planner/workspace.mjs';
test('the customer panel uses only physical sizes and selected catalogue labels',()=>{
 const part={item_id:'solo',name:'Private name',width:600,height:910,depth:450,module_type:'blank',
    production_note:'Private work order',body_variant_id:'board'};
 const rows=customerOverview([part,{...part,item_id:'copy'}],()=>({name:'Дуб',thickness:18,price:200,markup:'Private'}));
 assert.deepEqual(rows,{sizes:['600 × 910 × 450 мм · 2 шт.'],materials:['Дуб · 18 мм']});
});
