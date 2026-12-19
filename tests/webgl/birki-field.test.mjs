import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,stage,pending,projected,reconcile,resolveMark} from '../../backend/v2/cabinet_assets/planner/birki-log.mjs';

const mark=(op,target,value,base=null)=>({op,target,value,base});
const server=(entries=[],accepted=[],conflicts=[])=>({entries,accepted,conflicts});

test('queued toggles and missing copies survive interruption and late replies',()=>{
  const s=empty();
  const a=mark('one','p:1',1),b=mark('two','p:1',0,'one'),c=mark('three','p:2',1);
  [a,b,c].forEach(e=>stage(s,e));
  assert.equal(projected(s)['p:1'].value,0);
  assert.throws(()=>stage(s,mark('bad','p:1',1)));
  reconcile(s,server([{...b,serial:'9007199254740993'}],['one','two']));
  reconcile(s,server([{...a,serial:'9007199254740992'}],['one']));
  assert.equal(projected(s)['p:1'].value,0);
  assert.deepEqual(pending(JSON.parse(JSON.stringify(s))),[c]);
});

test('a different device cannot silently replace a local quantity or block other modules',()=>{
  for(const mine of [false,true]){
    const s=empty(),key='h:2:abc',other=mark('third','m:5',1);
    stage(s,mark('one',key,2));stage(s,mark('two',key,3,'one'));stage(s,other);
    reconcile(s,server([{...mark('remote',key,1),serial:'7'}],[],['one','two']));
    assert.deepEqual(pending(s),[other]);
    assert.deepEqual(s.conflicts,[key]);
    assert.equal(projected(s)[key].value,3);
    assert.throws(()=>resolveMark(s,key,'gone','two','retry'));
    resolveMark(s,key,'remote','two',mine?'retry':null);
    assert.equal(projected(s)[key].value,mine?3:1);
    assert.deepEqual(pending(s),mine?[other,mark('retry',key,3,'remote')]:[other]);
  }
});

test('offline note keeps its panel while being resolved and paginates at 40 changes',()=>{
  const s=empty(),key='n:1:created';
  stage(s,{...mark('created',key,1),text:'Сверить торец',pick:3});
  stage(s,mark('closed',key,0,'created'));
  for(let i=1;i<=54;i++)stage(s,mark('x'+i,'m:'+i,1));
  assert.equal(projected(s)[key].pick,3);
  assert.equal(projected(s)[key].text,'Сверить торец');
  assert.equal(projected(s)[key].value,0);
  assert.equal(pending(s).length,40);
  reconcile(s,server([],pending(s).map(e=>e.op)));
  assert.equal(pending(s).length,16);
});
