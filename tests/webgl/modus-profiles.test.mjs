import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {msPlan,msNative,msDefault,tracks} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {msProfiles,profileGroups,msSeries} from '../../backend/v2/cabinet_assets/planner/modus-profiles.mjs';
import {buildKit} from '../../backend/v2/cabinet_assets/planner/modus-mesh.mjs';
import {accessWindows} from '../../backend/v2/cabinet_assets/planner/coupe-access.mjs';

const close=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b);
const make=(profile,pattern='01',opts={})=>{
  const wide=profile==='128';
  return {...msDefault(),profile,pattern,finish:'A00',
    leaves:[...pattern].map(()=>['wood','mirror','glass'].map(kind=>({kind:wide?'board':kind,mm:null}))),...opts};
};

test('all Modus assemblies cover their opening and use only their own stock and source file',()=>{
  const ids=profileGroups.flatMap(([,group])=>group);
  assert.equal(ids.length,15);
  assert.deepEqual(ids.sort(),Object.keys(msProfiles).sort());
  const pins=new Set();
  for(const profile of ids){
    const r=make(profile);
    const doc=msNative({modus_ms161:r,width:1600,height:2100});
    assert.equal(doc.source_file,'MS '+profile+'.fr3d');
    assert.match(doc.source_sha256,/^[a-f0-9]{64}$/);pins.add(doc.source_sha256);
    const s=msSeries(r);
    for(const pattern of Object.values(tracks).flat())for(const crossbar of s.rails)for(const finish of s.tones){
      const n=pattern.length,B=797*n+7;
      const p=msPlan(B,2390,make(profile,pattern,{crossbar,finish}));
      const bar=p.series;
      close(p.leaves.at(-1).x+p.W,B);
      close(p.cut,p.W-s.shorten);
      assert.equal(p.leaves.every(l=>l.kg>0&&Number.isFinite(l.kg)),true);
      assert.equal(p.leaves[0].pieces[0].w,Number((p.W-s.board).toFixed(6)));
      const split=p.lines.find(l=>l.code==='MS '+bar.divider);
      close(split.quantity,p.cut*2*n/1000);
      assert.equal(p.lines.some(l=>l.code==='MS 10/4 BK'),!s.wide);
      assert.ok(p.lines.every(l=>l.quantity>0));
    }
  }
  assert.equal(pins.size,15);
});

test('MS 120 uses 50 mm for both horizontals and dividers. MS 128 takes 15 mm off width only',()=>{
  const p=msPlan(1800,2400,make('120'));
  assert.equal(p.W,913);
  for(const sku of ['210','220','410'])assert.equal(p.lines.find(l=>l.code==='MS '+sku).length,863);
  const r=make('128');
  r.leaves[0]=[{kind:'board',mm:null}];
  const w=msPlan(1800,2400,r);
  assert.deepEqual(w.leaves[0].pieces.map(b=>[b.w,b.h,b.t]),[[898,2298,18]]);
  close(w.leaves[1].pieces.reduce((v,b)=>v+b.h,0),2296);
  const span=s=>Math.max(...accessWindows(msPlan(1800,2400,make(s))).map(w=>w.hi-w.lo));
  assert.equal(span('120'),887);assert.equal(span('130'),879);assert.equal(span('161'),893.5);
  assert.equal(msPlan(1800,2400,msDefault()).series.sku,'161');
  for(const bad of [{profile:'toString'},{profile:'../161'},{profile:161},{crossbar:'213'},
    {profile:'128'},{profile:'165N',closer:'auto'}]){
    assert.throws(()=>msPlan(1800,2400,{...msDefault(),...bad}));
  }
});

test('horizontal seals fit between the two side seals for both glass and mirror',()=>{
  for(const [sku,end] of [['161',6.6],['120',5],['155',4.5],['163',6.5],['165N',6]]){
    const p=msPlan(1800,2400,make(sku));
    const [board,mirror,glass]=p.leaves[0].pieces;
    assert.equal(board.seal,0);
    for(const piece of [glass,mirror])close(piece.seal,2*(piece.w+piece.h-2*end));
    close(p.lines.find(l=>l.code==='MS 10/4 BK').quantity,2*(glass.seal+mirror.seal)/1000);
  }
});

test('3D extrusions match the lengths, sight lines and section dimensions for every compatible combination',()=>{
  const cache=new Map();
  const factory={
    materials:new Map(),xrayOutline(){},position(){},
    acquire(key,fn){if(!cache.has(key))cache.set(key,fn());return cache.get(key)},
    box(g){const box=new THREE.Object3D();g.add(box);return box},
    mesh(g,kind,geo,key,x,y,z){
      const m=new THREE.Mesh(geo);m.position.set(x*.001,y*.001,z*.001);g.add(m);return m;
    }
  };
  for(const profile of Object.keys(msProfiles))for(const crossbar of msSeries({profile}).rails){
    const r=make(profile,'01',{crossbar});
    const plan=msPlan(1700,2200,r),s=plan.series;
    const kit=buildKit(factory,{width:1700,height:2200,modus_ms161:r},false);
    const frames=kit.children.filter(m=>m.userData.modus.kind==='frame'&&m.userData.modus.door===0);
    assert.equal(frames.length,6);
    const limits=frames.map(m=>{
      assert.equal(m.geometry.type,'ExtrudeGeometry');
      const bounds=new THREE.Box3().setFromObject(m),v=bounds.getSize(new THREE.Vector3()).multiplyScalar(1000);
      assert.ok(bounds.min.z>=-.0401&&bounds.max.z<=.0401);
      return v;
    });
    for(const v of limits.slice(0,2)){
      close(v.y,plan.H,.001);close(v.x,s.width,.06);close(v.z,s.depth,.06);
    }
    for(const [i,v] of limits.slice(2).entries()){
      close(v.x,plan.cut,.001);close(v.y,[s.lowH,s.topH,s.splitH,s.splitH][i],.06);
    }
  }
});
