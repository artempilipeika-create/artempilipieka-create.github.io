import test from 'node:test';
import assert from 'node:assert/strict';
import {projectStock,comparison,confirmedCount,remnantPlan} from '../../backend/v2/cabinet_assets/planner/estimate-sheets.mjs';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';

const key='sheet:71118e45-0ce3-534b-ad68-db1238304f18:18';
const plan={key,length:2800,width:2070,usableLength:2780,usableWidth:2050,kerf:4.4,planHash:'b'.repeat(64),
 lowerBound:1,count:1,blocks:[[600,400,false],[600,400,false]],positions:[[[0,0,0],[604.4,0,1]]]};
const piece={length:1224.4,width:420};
const rate={base:48,baseUnit:100};
const agreed={count:1,planHash:plan.planHash};

test('comparison only charges complete additional sheets and never substitutes unknown prices with zero',()=>{
 const full=comparison(rate,plan,[]);
 assert.equal(full.byMap,57960);
 assert.equal(full.byArea,4800);
 assert.equal(full.withStock,57960);
 const covered=comparison(rate,plan,[piece]);
 assert.equal(covered.withStock,0);
 assert.equal(covered.result.placements,2);
 assert.equal(comparison({},plan,[piece]).withStock,0);
 assert.equal(comparison({},plan,[]).withStock,null);
 assert.equal(comparison({},plan,[piece]).byMap,null);
 assert.equal(comparison(rate,plan,[{width:420,length:3200}]).withStock,null);
 assert.equal(comparison(rate,null).byMap,null);
 assert.equal(comparison(rate,{...plan,count:2},[],agreed).byMap,57960);
 const confirmed={...agreed,count:2};
 assert.equal(comparison(rate,plan,[],confirmed).withStock,115920);
 assert.equal(comparison(rate,plan,[{length:340,width:220}],confirmed).withStock,115920);
 assert.equal(comparison(rate,plan,[piece],confirmed).withStock,0);
 assert.equal(confirmedCount({...plan,planHash:'a'.repeat(64)},agreed),null);
 assert.equal(confirmedCount({...plan,lowerBound:2},agreed),null);
 assert.equal(confirmedCount(plan,{...agreed,count:3}),null);
});
test('remnant layout covers each block once, keeps fixed grain sets and separates parts by the kerf',()=>{
 const blocks=Array.from({length:34},(_,i)=>[330+i*13,256+i*11,i%2===0]);
 const result=remnantPlan({...plan,blocks,count:10},[piece,{width:1250,length:950}]);
 assert.ok(result.used>0);
 const seen=[];
 for(const bin of result.bins){
  for(const [idx,[x,y,l,w,i]] of bin.parts.entries()){
   assert.ok(x>=0&&y>=0&&x+l<=bin.length-20+1e-6&&y+w<=bin.width-20+1e-6);
   const [a,b,turn]=blocks[i];
   assert.ok(l===a&&w===b||turn&&l===b&&w===a);
   for(const [u,v,h,k] of bin.parts.slice(idx+1)){
    const gap=plan.kerf-1e-6;
    assert.ok(x+l+gap<=u||u+h+gap<=x||y+w+gap<=v||v+k+gap<=y);
   }
   seen.push(i);
  }
 }
 assert.deepEqual(seen.sort((a,b)=>a-b),blocks.map((_,i)=>i));
});
test('project stock and service edits participate in existing undo stack independently',()=>{
 let scene={items:[]};
 const history=new History({snapshot:()=>({name:'Test',scene}),restore:s=>{scene=s.scene;}});
 history.run('Service',()=>{scene.deliveryCents=1200;});
 history.run('Stock',()=>Object.assign(scene,projectStock(scene,key,[piece],agreed)));
 assert.equal(history.undoStack.length,2);
 assert.equal(scene.estimateOffcuts[key].length,1);
 history.undo();
 assert.equal(scene.deliveryCents,1200);
 assert.equal(scene.estimateOffcuts,undefined);
 history.undo();
 assert.equal(scene.deliveryCents,undefined);
 history.redo();history.redo();
 assert.deepEqual(scene.estimateSheetCounts[key],agreed);
 assert.throws(()=>projectStock(scene,'sheet:unknown:18',[piece]),/каталога/);
 assert.throws(()=>projectStock(scene,key,Array(101).fill(piece)),/100/);
});
