import test from 'node:test';
import assert from 'node:assert/strict';
import {planFold,foldDocument} from '../../backend/v2/cabinet_assets/planner/mf-fold.mjs';
import {travel,pose,atProgress,neighbourPull} from '../../backend/v2/cabinet_assets/planner/mf-fold-motion.mjs';
import {matchSheet,priceFor,runnerInfo} from '../../backend/v2/cabinet_assets/planner/mf-supplier.mjs';
import {fitMetalDrawer} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';

test('folding pair keeps its pinned native parts and stops short of the adjoining fronts',()=>{
 for(const hand of ['a','b']){
  const p=planFold({hand}),limit=travel(p),doc=foldDocument(p.params);
  assert.deepEqual([p.main,p.other,p.d,limit],[319.5,319,510,100]);
  assert.equal(doc.items.length,59);
  for(const item of doc.items)assert.match(item.source_sha256,/^[a-f0-9]{64}$/);
  for(const code of ['71B7550','79T8500','175H3100','173L6100'])assert.equal(doc.items.filter(x=>x.name.endsWith(code)).length,3);
  for(let n=0;n<=400;n++)assert.deepEqual(atProgress(p,limit,n/400).clashes,[]);
  assert.ok(pose(p,155,60).clashes.length);
  const handle={offset:150,width:20,projection:40};
  assert.equal(travel(p,neighbourPull(p,handle)),87);
  assert.throws(()=>neighbourPull(p,{...handle,offset:8}));
 }
 assert.throws(()=>planFold({top:620}));assert.throws(()=>planFold({rear:5}));
 assert.ok(travel(planFold({a:850,b:900}))<90);
 assert.ok(travel(planFold({a:850,b:900,hand:'b'}))>=90);
 const q=planFold({a:1000,b:950,h:780,rear:60});
 assert.deepEqual([q.main,q.other,q.d],[419.5,369,500]);
});
test('runner articles come only from the actual mounted size and report the new bottom',()=>{
 const fit=s=>runnerInfo(fitMetalDrawer(s,{clearDepth:520,mountWidth:564,facadeHeight:300,inside:false}));
 assert.deepEqual(fit('aq-88'),{size:'489 × 490 мм',codes:['12.0062']});
 assert.deepEqual(fit('slimbox'),{size:'489 × 476 мм',codes:['117352']});
 assert.equal(fit('legrabox-m').size,'529 × 490 мм');
});
test('exact supplier match, no silent duplicate or variant choice, no kit price',()=>{
 const rows=[['A','Петли','L',['00.1']],['A','Петли','L + P',['00.1','P']],['B','Петли','L',['00.1']],['B','Петли','R',['00.1']]];
 const input=(brand,code)=>['Лист',2,brand,code,'0','BYN'];
 const r=matchSheet(rows,{rows:[input('a','00.1'),input('','00.1'),input('b','00.1'),input('A','001'),input('A','P')],issues:[]});
 assert.equal(r.accepted.length,1);assert.equal(r.skipped.length,4);assert.match(priceFor(r,'A','00.1'),/BYN/);
 assert.equal(matchSheet(rows,{rows:[input('A','00.1'),input('A','00.1')],issues:[]}).accepted.length,0);
});
