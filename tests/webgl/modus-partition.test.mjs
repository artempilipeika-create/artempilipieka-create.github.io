import {test} from 'node:test';
import assert from 'node:assert/strict';
import {partitionPlan,partitionDefault,partitionShift,partitionBill} from '../../backend/v2/cabinet_assets/planner/modus-partition.mjs';
import {partitionNative} from '../../backend/v2/cabinet_assets/planner/partition-native.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' ≠ '+b);

for(const system of ['TS2','TS3','TSL'])for(const park of ['left','right']){
  test(system+' opens to '+park+', counts every insert, rail, fixing and return',()=>{
    const r={...partitionDefault(),system,park},L=system==='TSL',n=system==='TS3'?4:3;
    if(n===4)r.leaves.push(['wood']);
    r.leaves[1]=['mirror',L?'glass':'wood','glass'];
    const B=n*900-16*(n-1);
    for(const pull of ['RTS 03','RTS 04','none']){
      r.pull=pull;
      const p=partitionPlan(B,2400,r);
      const call=partitionNative({modus_partition:r,width:B,height:2400,depth:p.D});
      assert.equal(call.source_file,L?'TSL 101.fr3d':'TS 101N.fr3d');
      assert.match(call.source_sha256,/^[a-f0-9]{64}$/);
      assert.equal(p.leaves.filter(l=>l.stationary).length,L?0:1);
      assert.equal(p.W,900);
      assert.equal(p.H,2400-(L?48:75));
      assert.equal(p.leaves[0].panes[0].w,900-(L?16:17));
      close(p.leaves[1].panes.reduce((sum,b)=>sum+b.h,0),p.H-(L?56+6:32+4));
      for(const [i,l] of p.leaves.entries()){
        assert.ok(l.mass>0&&l.mass<60);
        close(partitionShift(p,i,0),0);
        if(i===p.first)close(partitionShift(p,i,1),0);
        if(i===p.lead)close(Math.abs(partitionShift(p,i,1)),p.passage);
        for(const t of [0,.5,1]){
          const x=l.x+partitionShift(p,i,t);
          assert.ok(x>=-.001&&x+p.W<=B+.001);
        }
      }
      assert.equal(p.parts.filter(k=>k.sku==='MS 420').length,2);
      assert.equal(p.parts.filter(k=>k.sku==='TS 103').length,L?0:n);
      assert.equal(p.parts.filter(k=>k.sku==='TSL 103').length,L?1:0);
      assert.equal(p.drills.length,8*n+(pull==='RTS 03'?2:0));
      const fix=p.drills.filter(d=>d.axis[0]);
      assert.deepEqual(fix.map(d=>d.point[1]),pull==='RTS 03'?[1004,1196]:[]);
      assert.equal(partitionBill(p).find(b=>b.name==='Саморез 4×40').qty,n*8);
      assert.equal(partitionBill(p).find(b=>b.name.startsWith('RTS'))?.qty??0,pull==='RTS 03'?1:pull==='RTS 04'?2:0);
      for(const b of p.parts.filter(k=>k.axis)){
        assert.ok(b.len>0&&b.len<=6000);
        assert.ok(b.section.every(loop=>loop.length>=3&&loop.flat().every(Number.isFinite)));
      }
    }
  });
}
test('Limits, hardware collisions and type restrictions',()=>{
  const r=partitionDefault('dressing');
  for(const w of [1468,3568])assert.equal(partitionPlan(w,2400,r).D,146);
  for(const w of [1467,3569,NaN])assert.throws(()=>partitionPlan(w,2400,r));
  for(const change of [{gap:14},{center:10},{finish:'A21'},{pull:'RTS 01'},{leaves:[['wood'],['glass'],['glass']]}])
    assert.throws(()=>partitionPlan(2400,2400,{...r,...change}));
  r.leaves[2]=['glass','glass'];r.pull='RTS 04';r.center=1184;
  assert.throws(()=>partitionPlan(2400,2400,r),/разделитель/);
  assert.throws(()=>partitionPlan(2100,2400,partitionDefault()));
  assert.throws(()=>partitionPlan(2800,2400,{...partitionDefault(),injected:true}));
});
