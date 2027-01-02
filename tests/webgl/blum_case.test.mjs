import test from 'node:test';
import assert from 'node:assert/strict';
import {angledKits} from '../../backend/v2/cabinet_assets/planner/blum-angled.mjs';
import {casePlan,caseItem,caseSchedule,caseNative,opened,toWorld,swingCheck,checkedPlan} from '../../backend/v2/cabinet_assets/planner/blum-case.mjs';
import index from '../../backend/v2/cabinet_assets/planner/blum-case-index.json' with {type:'json'};

const body='71118e45-0ce3-534b-ad68-db1238304f18',face='e549391e-1adc-4564-91ca-0267c9a80584';
const stock=variant_id=>({variant_id,thickness:18,name:'Test'});
const config=(n,side='left')=>({key:Object.keys(angledKits).find(u=>angledKits[u].number===n),body,face,side,height:720,span:310,depth:580});
test('Angled cabinet · 84 articles, both sides, return panel, slope, machining and bill',()=>{
 const specials=[];
 for(const [key,k] of Object.entries(angledKits)){
  if(k.reverseBevel)specials.push(k.number);
  assert.ok(index[key].length);
  for(const side of ['left','right']){
   const shelf=side==='right',n=shelf?3:2,c=shelf?16:12;
   const opts={...config(k.number,side),shelf,height:shelf?900:720,span:shelf?340:310,depth:shelf?640:580,elevation:1200};
   assert.equal(opts.key,key);
   const item=caseItem(opts,{item_id:'module',x:-1800,z:1000,rotation:shelf?270:90});
   const plan=checkedPlan(item),doc=caseNative(item,stock,3),bom=caseSchedule(item);
   assert.equal(swingCheck(plan,item).limit,k.swing);
   const ht=plan.height;
   assert.equal(doc.length,c+n+(shelf?7:6));
   assert.equal(doc.filter(q=>q.source_sha256===k.sha).length,n);
   assert.ok(doc.every(q=>q.position.y>=1200&&q.position.y<=1200+ht&&q.assembly_module.number===3));
   assert.equal(doc.filter(q=>q.blum_slope).length,shelf?3:2);
   assert.equal(doc.filter(q=>q.blum_opposite===k.sha).length,1);
   assert.equal(doc.filter(q=>q.joint_part==='confirmat').length,c);
   assert.equal(doc.filter(q=>q.blank).length,bom.panels.length);
   for(const [i,p]of bom.panels.entries()){
    const native=doc[i];
    assert.equal(native.blank_item_id,p.id);
    assert.deepEqual([p.length,p.width,p.thickness].sort((a,b)=>a-b),
     [native.target.width,native.target.height,native.target.depth].sort((a,b)=>a-b));
    assert.ok(p.productionNote);
   }
   for(const sku of [k.plate,k.article])assert.equal(bom.hardware.find(x=>x.article===sku).qty,n);
   assert.equal(bom.hardware.find(x=>x.article==='73116').qty,c);
   assert.equal(bom.holes.reduce((s,q)=>s+q.count,0),2*c+2*n+(k.kind==='glass'?n:k.kind==='mirror'?0:3*n));
  }
 }
 assert.deepEqual(specials.sort((a,b)=>a-b),[11,12,55,56,57,58,59,60,61,109]);
});

test('Replacement preserves project identity, detects stale dimensions, obstacles and material errors',()=>{
 const a=caseItem(config(67),{item_id:'test',x:200,z:120,rotation:270});
 const b=caseItem({...config(56,'right'),height:900,shelf:true},a);
 assert.equal(a.item_id,b.item_id);
 assert.equal(a.front_variant_id,null);assert.equal(b.front_variant_id,face);
 assert.notEqual(a.depth,b.depth);
 assert.throws(()=>checkedPlan({...b,depth:a.depth}));
 assert.throws(()=>caseNative(b,()=>({thickness:16})));
 assert.throws(()=>casePlan({...config(11),depth:150}));
 const p=checkedPlan(b),point=toWorld(b,p,opened(p,60)[2]);
 const obj={...point,item_id:'near',name:'Obstacle',width:80,depth:80,height:910,rotation:0};
 assert.equal(swingCheck(p,b,[b,obj]).hit,obj.name);
 assert.equal(swingCheck(p,b,[{...obj,elevation_mm:901}]).hit,undefined);
 assert.ok(swingCheck(p,b,[],{width:300,depth:200}).hit);
});