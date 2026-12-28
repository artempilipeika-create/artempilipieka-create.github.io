import test from 'node:test';
import assert from 'node:assert/strict';
import {priceChange,remainingSheets,category,detailSummary,estimatePlan} from '../../backend/v2/cabinet_assets/planner/estimate-details.mjs';
import {syncDresser,newDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';

test('a background price preview leaves the drawer face and editor bindings intact',()=>{
 const fields=newDresser();
 const ui={fields,mode:{value:'create'},materialOptions(){return {};},
  spec(){return syncDresser(this.fields);},preparePlan(mode,spec,copy){return copy;}};
 ui.spec();
 const bank=fields.drawerBanks.find(Boolean),face=bank.faces[0];
 const snapshot=structuredClone(fields);
 const priced=estimatePlan(ui,'price');
 assert.notEqual(priced.drawerBanks,fields.drawerBanks);
 assert.deepEqual(fields,snapshot);
 face.handle={article:'ak700'};
 assert.equal(fields.drawerBanks.find(Boolean).faces[0].handle,face.handle);
 assert.notDeepEqual(priced.drawerBanks.find(Boolean).faces[0].handle,face.handle);
});

const plan={blocks:[[600,400,false],[600,400,false]],count:1,length:2800,width:2070,usableLength:2780,usableWidth:2050,kerf:4.4};
test('remnant simulation respects kerf, trim and fixed grain orientation',()=>{
 const stock=(length,width)=>[{length,width}];
 assert.equal(remainingSheets(plan,stock(1224.3,420)).count,1);
 assert.deepEqual(remainingSheets(plan,stock(1224.4,420)),{count:0,used:1,placements:2});
 assert.equal(remainingSheets(plan,stock(420,1224.4)).count,1);
 assert.equal(remainingSheets({...plan,blocks:plan.blocks.map(([l,w])=>[l,w,true])},stock(420,1224.4)).count,0);
 assert.throws(()=>remainingSheets(plan,stock(10,2000)),/обрезку/);
 assert.equal(remainingSheets(plan,[]).count,1);
});
test('delta compares in integer cents and marks missing prices separately',()=>{
 const q=(amount,currency='BYN')=>({currency,complete:amount!=null,total:amount??0,groups:{work:{rows:[{key:'pack',name:'Упаковка',amount}]}}});
 const d=priceChange(q(42.32),q(41.3));
 assert.equal(d.delta,-102);assert.equal(d.rows[0].delta,-102);
 assert.equal(priceChange(q(42),q(42,'EUR')),null);
 assert.equal(priceChange(q(42),q(null)).partial,true);
 assert.equal(priceChange(q(42),q(null)).rows[0].missing,1);
 assert.equal(priceChange(q(0),q(0)).rows.length,0);
});
test('block selection sums material cost once and retains unresolved rows',()=>{
 const q={estimateDetails:{parts:[{id:'one',lines:[['materials',0,41,2],['work',2,null,4]]},
    {id:'two',lines:[['materials',0,38,1]]},{id:'',lines:[['installation',0,15,1]]}]}};
 assert.deepEqual(detailSummary(q,['one','one','two']),[['materials',0,79,3],['work',2,null,4]]);
 assert.equal(category('hardware',{name:'Светодиодная лента'}),'Подсветка и электрика');
 assert.equal(category('work',{key:'edgeNormal'}),'Оклейка');
});
