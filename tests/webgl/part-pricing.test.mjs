import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyBores,linkRegister,registerColumns} from '../../backend/v2/cabinet_assets/planner/part-pricing-ui.mjs';

const row={id:'a',source:'a',position:'M1-01',size:[600,400,18],operations:[],cost:null};
const hole={x:0,y:8,z:2,dx:1,dy:0,dz:0,depth:8,diameter:5};
const p={item:'a',mark:'М1-01',name:'test',material:'А',size:[400,600,18],holes:[hole]};
const doc=(...panels)=>({schema:1,panels});

test('Local drilling only binds on a unique ID, mark and actual ordered dimensions',()=>{
 const exact=verifyBores([row],doc(p));
 assert.equal(exact.matched,1);
 assert.deepEqual(exact.entries[0].holes,[hole]);
 for(const patch of [{item:'b'},{mark:'M1-02'},{size:[600,400,18]}])
  assert.equal(verifyBores([row],doc({...p,...patch})).matched,0);
 assert.equal(verifyBores([row,row],doc(p)).matched,0);
 assert.throws(()=>verifyBores([row],doc(p,p)));
 assert.throws(()=>verifyBores([row],doc({...p,holes:[{...hole,dx:0}]})));
});
test('Pricing never follows an ambiguous row or changed dimensions',()=>{
 const r={itemId:'a',it:{module_type:'blank'},length:600,width:400,thickness:18,terms:''};
 const changed={...r,length:605};
 linkRegister([changed],[row]);assert.equal(changed.settled,undefined);
 linkRegister([r],[row,row]);assert.equal(r.settled,undefined);
 linkRegister([r],[row]);assert.equal(r.settled,row);
 const cols=registerColumns(r,{currency:'BYN'});
 assert.equal(cols[0],'M1-01');assert.equal(cols.at(-1),'Нет отдельной суммы');
});
