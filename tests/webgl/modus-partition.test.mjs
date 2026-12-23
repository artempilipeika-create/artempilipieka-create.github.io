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

const rows=n=>Array.from({length:n},()=>['glass']);
for(const park of ['left','right']){
  for(const slots of [2,3])test('T 910N '+slots+' by '+park+' wall excludes the stationary leaf and rail',()=>{
    const r={...partitionDefault(),system:'TS'+slots+'W',park,leaves:rows(slots)};
    const p=partitionPlan(900*(slots+1)-slots*16,2400,r);
    assert.equal(p.W,900);
    assert.equal(p.D,48+(slots-1)*55);
    assert.equal(p.parts.filter(o=>o.sku==='TS 103').length,slots);
    assert.equal(p.parts.filter(o=>o.kind==='glass').length,slots);
    assert.ok(!partitionBill(p).some(o=>o.name.includes('фиксация')));
    assert.equal(p.drills.length,slots*8+2);
    assert.equal(p.leaves.filter(l=>l.stationary).length,0);
    for(const [i,l] of p.leaves.entries()){
      const x=l.x+partitionShift(p,i,1);
      assert.ok(x>=-.001&&x+p.W<=p.B+.001);
      assert.equal(Math.sign(x-l.x),park==='left'?-1:1);
    }
    close(Math.abs(partitionShift(p,p.lead,1)),p.passage);
  });
}
for(const wall of [true,false])test('T 911N centre opening and paired handles with walls = '+wall,()=>{
  const n=wall?2:4,r={...partitionDefault(),system:wall?'T911W':'T911N',leaves:rows(n),pull:'none'};
  const p=partitionPlan(3200,2400,r),left=wall?0:1;
  assert.equal(p.W,808);
  assert.equal(p.H,2330);
  assert.equal(p.passage,1584);
  assert.equal(p.parts.filter(o=>o.sku==='TS 103').length,wall?1:2);
  assert.equal(p.leaves.filter(l=>l.stationary).length,wall?0:2);
  assert.equal(p.leaves[left].x+p.W,1600);
  assert.equal(p.leaves[left+1].x,1600);
  for(const fraction of [0,.5,1]){
    close(partitionShift(p,left,fraction),-792*fraction);
    close(partitionShift(p,left+1,fraction),792*fraction);
    close(partitionShift(p,-1,fraction),0);
    if(!wall)for(const i of [0,3])close(partitionShift(p,i,fraction),0);
  }
  for(const pull of ['RTS 03','RTS 04']){
    const q=partitionPlan(3200,2400,{...r,pull});
    assert.equal(q.drills.length,n*8+(pull==='RTS 03'?4:0));
    assert.equal(partitionBill(q).find(b=>b.name.startsWith(pull)).qty,pull==='RTS 03'?2:4);
    close(q.passage,2*Math.abs(partitionShift(q,left,1)));
  }
  r.pull='RTS 04';r.leaves[left+1].push('glass');
  assert.throws(()=>partitionPlan(3200,2400,r),/разделитель/);
  for(const width of [2399,4769])assert.throws(()=>partitionPlan(width,2400,r));
});
for(const soft of [false,true])test('Suspended AIR '+(soft?'SOFT':'')+' on symmetric uprights',()=>{
  const spec={...partitionDefault(),system:soft?'AIR_SOFT':'AIR',gap:4,pull:'none',finish:'A00',profile:'140',leaves:rows(2)};
  for(const [profile,overlap,g,w,short] of [['140',25,35,33,48],['150',40,65,62,76],['155',40,65,62,76],['160',soft?20:30,26,23,38]]){
    const r={...spec,profile,leaves:[['glass'],['wood']]};
    if(!soft&&profile==='155'){
      assert.throws(()=>partitionPlan(1600,2400,r));continue;
    }
    const p=partitionPlan(1600,2400,r);
    assert.equal(p.W,(1600+overlap)/2);
    assert.equal(p.H,2400-(soft?64:58));
    for(const [i,reduction] of [g,w].entries()){
      assert.equal(p.leaves[i].panes[0].w,p.W-reduction);
      assert.equal(p.leaves[i].panes[0].h,p.H-(i?94:96));
    }
    assert.equal(p.axes.length,12);
    assert.equal(p.drills.length,0);
    assert.deepEqual(p.axes.slice(0,3).map(a=>a.y),[p.sill+p.offset,p.sill+p.H-p.offset,p.sill+p.H-19]);
    assert.equal(p.parts.filter(o=>o.sku===(soft?'MS 184':'MS 182')).length,2);
    assert.equal(p.parts.filter(o=>o.sku===(soft?'MS 220':'MS 220 C')&&o.len===p.W-short).length,4);
    assert.equal(p.parts.filter(o=>o.sku.includes('маячок')&&o.door===-1).length,2);
    assert.equal(p.parts.filter(o=>o.sku.includes('Доводчик')).length,soft?2:0);
    assert.equal(partitionNative({width:1600,height:2400,depth:p.D,modus_partition:r}).source_file,'MS '+profile+'.fr3d');
    for(const park of ['left','right']){
      const a=partitionPlan(1600,2400,{...r,park});
      close(Math.abs(partitionShift(a,a.lead,1)),a.passage);
      const guides=a.parts.filter(o=>o.sku==='Нижний маячок');
      assert.equal(a.parts.filter(o=>o.sku==='Стопор'&&o.door===-1).length,4);
      for(const [i,guide] of guides.entries()){
        const bar=a.parts.find(o=>o.door===i&&o.sku===(soft?'MS 220':'MS 220 C'));
        for(const t of [0,.5,1]){
          const x=bar.x+partitionShift(a,i,t);
          assert.ok(guide.x>x&&guide.x+guide.w<x+bar.len);
        }
      }
      close(partitionShift(a,1-a.lead,1),0);
    }
  }
  for(const r of [{pull:'RTS 03'},{gap:8},{profile:'161'},{profile:'constructor'},{finish:'A21'}])
    assert.throws(()=>partitionPlan(1600,2400,{...spec,...r}));
  assert.throws(()=>partitionPlan(1400,600,spec),/15–50/);
  assert.throws(()=>partitionPlan(5000,3000,spec),/15–50/);
});
