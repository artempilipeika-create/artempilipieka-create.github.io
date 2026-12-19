import test from 'node:test';
import assert from 'node:assert/strict';
import {msPlan,msDefault,tracks,finishes,msOpening,attachedKits} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {placementError} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const piece=(kind='wood',mm=null)=>({kind,mm});
const kit=(pattern,closer='off',kind='wood')=>({...msDefault(),pattern,closer,leaves:[...pattern].map(()=>[piece(kind)])});
const line=(a,key)=>a.lines.find(l=>l.code===key);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' / '+b);

test('MS 161 closes the opening on every track sequence and finish',()=>{
  for(const pattern of Object.values(tracks).flat())for(const finish of Object.keys(finishes)){
    const B=pattern.length*798+1,T=2500;
    const r={...kit(pattern),finish},a=msPlan(B,T,r);
    assert.equal(a.H,2460);
    close(a.leaves.at(-1).x+a.W,B);
    for(let i=1;i<a.n;i++)close(a.leaves[i-1].x+a.W-a.leaves[i].x,pattern[i]===pattern[i-1]?0:13);
    for(const k of ['310','320'])close(line(a,'MS '+k+' '+finish).quantity,B/1000);
    for(const k of ['215','225'])close(line(a,'MS '+k+' '+finish).quantity,(a.W-25)*a.n/1000);
    close(line(a,'MS 161 '+finish).quantity,2*a.n*a.H/1000);
    assert.equal(line(a,'R3+').quantity,a.n);
    assert.equal(line(a,'MS 415'),undefined);
  }
  assert.equal(msPlan(3200,2400,kit('0110')).W,806.5);
  assert.equal(msPlan(3200,2400,kit('0101')).W,809.75);
});

test('MS 415 mixed insert joints take 4/3/2 mm at the centre, with only thin panels sealed',()=>{
  for(const [top,bottom,delta] of [['glass','mirror',4],['glass','wood',3],['wood','mirror',3],['wood','wood',2]]){
    const r=kit('01');r.leaves[0]=[piece(top,500),piece(bottom)];
    const {leaves,H,W,cut,lines}=msPlan(2001,2500,r);
    const [u,v]=leaves[0].pieces;
    close(u.y-(v.y+v.h),delta);
    close(H-u.y-u.h,top==='wood'?1.5:2.5);
    close(v.y,bottom==='wood'?1.5:2.5);
    for(const row of [u,v]){
      close(row.w,W-(row.kind==='wood'?3:5));
      assert.equal(row.seal>0,row.kind!=='wood');
    }
    close(lines.find(x=>x.code==='MS 415').quantity,cut/1000);
    assert.deepEqual(leaves[0].dividers,[1960]);
    assert.deepEqual(leaves[1].dividers,[]);
    close(leaves[1].pieces[0].h,H-3);
  }
  const r=kit('010');r.leaves[2]=[piece('wood',400),piece('glass'),piece('wood')];
  const a=msPlan(2400,2400,r);
  assert.deepEqual(a.leaves[2].pieces.map(b=>b.span),[400,980,980]);
  assert.deepEqual(a.leaves[2].dividers,[1960,980]);
});

test('MS 161 closures are selected against all leaves, account for travel and included rollers',()=>{
  const a=msPlan(1750,2400,kit('10','auto'));
  assert.equal(a.system,'D1');assert.equal(a.H,2359);
  assert.equal(line(a,'D1').quantity,2);assert.equal(line(a,'R3+'),undefined);
  for(const [name,B,n] of [['D1',1547,2],['D1',1548,4],['D2',1187,2],['D2',1188,4]]){
    const plan=msPlan(B,2000,kit('01',name));
    assert.equal(plan.devices.filter(d=>d.kind==='closer').length,n);
    assert.equal(Boolean(line(plan,'R3+')),name==='D2');
  }
  const d3=msPlan(1510,2200,{...kit('10','D3','mirror'),rollers:'R4'});
  assert.equal(d3.devices.filter(d=>d.kind==='plate').length,2);
  assert.equal(line(d3,'R4').quantity,2);
  const d4=msPlan(3700,2500,kit('010','auto','glass'));
  assert.equal(d4.H,2457);assert.equal(line(d4,'D4').quantity,1);
  assert.equal(d4.devices.filter(d=>d.kind==='catch').length,4);
  assert.equal(d4.devices.filter(d=>d.kind==='closer').length,5);
  assert.equal(line(d4,'R3+'),undefined);
  assert.throws(()=>msPlan(3700,2500,kit('101','D4','mirror')),/D4/);
  assert.throws(()=>msPlan(3200,2400,kit('0110','auto')),/доводчика/);
  assert.throws(()=>msPlan(1450,1900,kit('10','D3')),/D3/);
  assert.throws(()=>msPlan(3050,2400,kit('01','D1','glass')),/D1/);
});

test('MS 161 never emits oversize, impossible or unresolved pieces',()=>{
  const r=kit('01');r.leaves[0]=[piece('glass',2300),piece('wood',65)];
  assert.throws(()=>msPlan(1700,2400,r),/сумма/);
  r.leaves[0][0].mm=2350;r.leaves[0][1].mm=null;
  assert.throws(()=>msPlan(1700,2400,r),/50 мм/);
  assert.throws(()=>msPlan(5850,2500,kit('01010')),/5800/);
  assert.throws(()=>msPlan(3400,2500,kit('01','off','glass')),/лист/);
  assert.throws(()=>msPlan(1500,2500,{...kit('01'),finish:'A99'}),/отделку/);
  assert.throws(()=>msPlan(1500,2500,kit('111')),/схему/);
});

test('native .b3d document carries recipe and placement, never a proxy board',async()=>{
  const r=kit('01010');r.leaves[3]=[piece('mirror'),piece('glass'),piece('wood')];
  const it={item_id:'kit',module_type:'modus_ms161',name:'Купе',width:4000,height:2400,depth:80,
    x:120,z:0,rotation:90,body_height:2400,base_height:0,base:'plinth',layout:'doors',drawers:0,shelves:[],
    handles:'handleless',countertopEnabled:false,worktop_thickness:0,modus_ms161:r};
  const scene={room:{width:5200,depth:4300,height:2700,features:[]},items:[it]};
  assert.ok(!placementError(it,scene.items,scene.room));
  const doc=JSON.parse(await nativeDocument({scene,materials:{},name:'QA',editableB3d:true}));
  assert.deepEqual(doc.skipped_non_bazis,[]);assert.deepEqual(doc.b3d_warnings,[]);
  assert.equal(doc.items.length,1);const [row]=doc.items;
  assert.equal(row.source_file,'MS 161.fr3d');assert.equal(row.rotation,90);assert.equal(row.x,120);
  assert.deepEqual(row.modus_ms161,r);assert.equal(row.blank,undefined);
});

function wardrobe(rotation=0,params={}){
  const spec=wardrobeSpec({...newWardrobe(),width:1800,depth:600,height:2200,sections:2,
    sectionShelves:[2,0],coupeMS161:kit('010'),...params});
  const built=buildCarcass(spec,{idPrefix:'qa',bodyMaterialId:'board18'});
  const position={x:350,z:460,rotation,elevation_mm:0};
  const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id:'qa',spec,position}}));
  return {built,items,spec};
}

test('MS 161 keeps a 100 mm front reserve while the side panels retain their full depth',()=>{
  const {items,spec}=wardrobe();
  const part=k=>items.find(i=>i.item_id==='qa:'+k);
  assert.equal(part('left').depth,600);
  assert.equal(part('divider-0').depth,500);
  assert.equal(part('shelf-0-0').depth,495);
  assert.ok(!spec.front);
  assert.deepEqual(msOpening(spec),{width:1764,height:2164});
  assert.equal(msOpening({...spec,bottomFit:'none'}).height,2182);
  assert.throws(()=>buildCarcass({...spec,front:{}}),/распашных/);
  assert.throws(()=>buildCarcass({...spec,drawerBanks:[{kind:'external'}]}),/внутренние/);
  assert.throws(()=>attachedKits(items.filter(i=>i!==part('top'))),/крышу/);
});

test('one MS 161 door assembly follows the roof, opening and floor on all four walls',()=>{
  for(const [rotation,dx,dz] of [[0,0,260],[90,-260,0],[180,0,-260],[270,260,0]]){
    const {items,spec}=wardrobe(rotation);
    const top=items.find(i=>i.item_id==='qa:top');
    const kits=attachedKits(items);
    assert.equal(kits.length,1);
    const [set]=kits;
    assert.equal(set.host_blank_id,top.item_id);
    assert.equal(set.rotation,rotation);
    assert.equal(set.elevation_mm,18);
    close(set.x,top.x+dx);close(set.z,top.z+dz);
    assert.deepEqual(set.modus_ms161,spec.coupeMS161);
    assert.equal(set.width,1764);
  }
  const {items}=wardrobe(0,{width:2000});
  assert.equal(attachedKits(items)[0].width,1964);
});
