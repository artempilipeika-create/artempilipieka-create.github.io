import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../../backend/v2/cabinet_assets/planner/furniture-core.js';
import {paPlan,paFreeRun,paLayout,paMove,paSetClear,paSpan,paShapes,paNative,paMounts,paColors,paDistribute,paRoomIssue} from '../../backend/v2/cabinet_assets/planner/pa02-plan.mjs';

const {placementError,bounds,overlaps}=globalThis.MF_FURNITURE_CORE;
const room={width:3200,depth:2700,height:2600};
function rack(shape='u',rotation=0){
  const [width,depth]=rotation%180?[2700,3200]:[3200,2700];
  return {item_id:'p',width,height:2600,depth,x:0,z:0,rotation,module_type:'modus_pa02',
    modus_pa02:{...paLayout(shape,width,depth),mount:'wall'}};
}

test('clear dimensions exclude post width and the actual trial foot projections',()=>{
  const r=paLayout('straight',869,500);
  assert.deepEqual(r.rows,[[{clear:800,depth:500}]]);
  const p=paPlan(869,2600,500,r);
  assert.deepEqual(p.posts.map(b=>b.x),[22,847]);
  assert.deepEqual(p.cutlist,[{len:2503,qty:2,mitre:false}]);
  assert.equal(p.metres,5.006);
  const a=paPlan(869,2600,500,{...r,mount:'adjust'});
  assert.equal(a.posts[0].height,2485);
  assert.equal(a.top,'KPP 03');
  const w=paPlan(869,2600,500,{...r,mount:'wall'});
  assert.equal(w.posts[1].height,2516);
  assert.equal(w.posts[0].arm,262);
  assert.ok(w.cutlist.every(o=>o.mitre));
  assert.equal(w.bill.find(b=>b.name==='UPA').qty,2);
});
for(const shape of Object.keys(paShapes)){
  test('PA 02 '+shape+' exact spans, counts, finishes, stock and station request',()=>{
    for(const mount of Object.keys(paMounts))for(const finish of Object.keys(paColors)){
      const d=shape==='straight'?500:2979;
      const r={...paLayout(shape,4001,d),mount,finish},p=paPlan(4001,2700,d,r);
      assert.equal(p.posts.length,p.bays+r.rows.length);
      assert.equal(p.bill.find(b=>b.name==='KPP 01').qty,p.posts.length);
      assert.equal(p.bill.find(b=>b.name===p.top).qty,p.posts.length);
      assert.equal(p.cutlist.reduce((s,b)=>s+b.qty,0),p.posts.length*(p.wall?2:1));
      assert.equal(paSpan(r.rows[0]),4001);
      const data=paNative({width:4001,height:2700,depth:d,modus_pa02:r});
      assert.equal(data.modus_pa02.finish,finish);
      assert.equal(data.source_sha256.length,64);
      assert.equal(new Set(p.posts.map(b=>b.x+'/'+b.z)).size,p.posts.length);
      for(const row of p.runs)for(const [i,b] of row.bays.entries())
        assert.equal(row.posts[i+1].u-row.posts[i].u,b.clear+25);
    }
  });
}
test('local edits preserve both the envelope and the other bays',()=>{
  const r=paLayout('u',3200,2700),row=r.rows[0],initial=structuredClone(r.rows);
  paMove(row,1,55);
  assert.equal(paSpan(row),3200);
  assert.equal(row[1].clear,initial[0][1].clear-55);
  assert.deepEqual(row.slice(2),initial[0].slice(2));
  paSetClear(row,0,500);
  paSetClear(row,row.length-1,740);
  assert.equal(row[0].clear,500);
  assert.equal(row.at(-1).clear,740);
  assert.equal(paSpan(row),3200);
  assert.throws(()=>paMove(row,1,-490),/пересекутся/);
  assert.equal(row[0].clear,500);
  row[0].depth=550;
  const rebuilt=paLayout('u',3200,2700,500,r);
  assert.equal(paSpan(rebuilt.rows[1]),2150);
  const p=paPlan(3200,2600,2700,rebuilt);
  assert.equal(p.aisle,2200);
  assert.ok(p.warnings.some(w=>w.includes('500 мм')));
  assert.equal(p.runs[0].bays[1].depth,500);
});
test('aisles remain available after rotation, blocked posts and floating brackets fail',()=>{
  for(const angle of [0,90,180,270]){
    const item=rack('u',angle);
    assert.equal(placementError(item,[],room),'');
    const box=bounds(item,room);
    const center={minX:-200,maxX:200,minZ:-200,maxZ:200,minY:0,maxY:600};
    assert.equal(overlaps(center,box),false);
    assert.equal(overlaps(box,center),false);
    assert.equal(overlaps(box,box.areas[0]),true);
    assert.match(paRoomIssue({...item,z:15},room),/стене/);
    const side=['a','b','c','d'][angle/90];
    const feature={kind:'shaft',wall:side,offset:350,projection:230,width:400,elevation:0,height:2600};
    assert.match(placementError(item,[],{...room,features:[feature]}),/Вентшахта/);
  }
  const i=rack();i.modus_pa02.mount='adjust';
  assert.match(placementError({...i,height:2550},[],room),/потолок/);
  const obj={item_id:'cab',name:'test',module_type:'blank',rotation:0,width:300,height:1100,depth:200,x:0,z:0};
  assert.equal(placementError(i,[obj],room),'');
  assert.ok(placementError(i,[{...obj,z:-1060}],room));
});
test('wrong recipe, overlaps and overhanging feet are rejected',()=>{
  const p=paLayout('u',3200,2700);
  assert.throws(()=>paPlan(3210,2600,2700,p),/просветов/);
  assert.throws(()=>paPlan(3200,2600,2700,{...p,finish:'A25'}));
  p.rows[1][0].depth=650;
  assert.throws(()=>paPlan(3200,2600,2700,p),/глубина/);
  assert.throws(()=>paDistribute(450,10),/пересекаются/);
  assert.throws(()=>paPlan(1200,2600,900,paLayout('parallel',1200,900)),/проход/);
  assert.throws(()=>paPlan(980,2600,2000,paLayout('u',980,2000)),/проход/);
});

test('automatic straight run clears even a zero projection doorway, retaining room coordinates',()=>{
  const feature={kind:'door',elevation:0,width:900,offset:700,height:2150,projection:0,wall:'a'};
  const r={...room,features:[feature]};
  const core=globalThis.MF_FURNITURE_CORE;
  const {width,anchor}=paFreeRun(r,0,500,2600,core.roomObstacles(r,true));
  assert.equal(width,1600);
  assert.equal(anchor,1);
  const it={...rack(),width,depth:500,x:800,z:-1100,modus_pa02:paLayout('straight',width,500)};
  assert.equal(placementError(it,[],r),'');
  assert.match(placementError({...it,x:0},[],r),/проём/);
  assert.equal(core.roomObstacles(r).length,0);
  assert.equal(paFreeRun(room,90,500,2600,[]),null);
});
