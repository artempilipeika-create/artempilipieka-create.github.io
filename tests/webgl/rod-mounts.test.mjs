import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeRods,rodCatalogue} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {defaultFitting,fittingCatalogue,nativeFittings} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {reflectedFitting} from '../../backend/v2/cabinet_assets/planner/wardrobe-fitting-motion.mjs';
import {verifiedInstallation} from '../../backend/v2/cabinet_assets/planner/fitting-installation.mjs';
import {hardwareReadiness} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';
import {rodContacts,mountRows} from '../../backend/v2/cabinet_assets/planner/rod-mounts.mjs';

const src=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
const kits=JSON.parse(src.match(/const WARDROBE_FITTING_SOURCES = (\{.*\});/)[1]);
const tubes=JSON.parse(src.match(/const ROD_SOURCES = (\{[\s\S]*?\n\});/)[1]);
const a={section:0,level:0},b={section:1,level:0};
const fields=(extra={})=>({...newWardrobe(),width:1700,height:2100,depth:580,sections:2,
 sectionShelves:[0,0],clearLayout:true,...extra});
function build(f,rotation=0){
 const spec=wardrobeSpec(f),group_id='qa',built=buildCarcass(spec,{idPrefix:group_id});
 const position={x:710,z:420,rotation,elevation_mm:113};
 const items=placeCarcass(built,position).map(it=>({...it,assistant_carcass:{group_id,spec,position}}));
 return {...built,items};
}
const rod=(article='22109',extra={})=>({id:'classic',article,...a,anchor:'top',offset:100,...extra});
test('all seven stock kits agree with the unchanged importer and both measured supporting panels',()=>{
 for(const [article,c] of Object.entries(rodCatalogue)){
  const rule=tubes[c.sha];
  assert.deepEqual(rule,{article,axisY:c.axisY,axisZ:c.axisZ,cutAllowance:c.cutAllowance,screws:c.holes.length});
  for(const rotation of [0,90,180,270]){
   const state=build(fields({rods:[rod(article)]}),rotation);
   const contacts=mountRows(state.rods[0],state.parts,0);
   assert.equal(contacts.length,2*rule.screws);
   assert.deepEqual([...new Set(contacts.map(r=>r.key))],['left','divider-0']);
   assert.ok(contacts.every(v=>v.sku===c.holderArticle&&v.u>0&&v.v>0));
   assert.deepEqual(state.rodIssues,[]);
   assert.equal(nativeRods(state.items)[0].source_sha256,c.sha);
  }
 }
});
test('every production kit is attested by the local importer, FLAT stays manual',()=>{
 let automatic=0,manual=0;
 for(const [variant,p] of Object.entries(fittingCatalogue)){
  if(p.mount==='door'){
   assert.throws(()=>verifiedInstallation({variant,p}),/не подтверждены/);manual++;continue;
  }
  const rule=kits[variant];
  assert.equal(verifiedInstallation({variant,p}).sha,rule.sha,variant);
  assert.equal(rule.article,p.article);
  if(p.span)assert.deepEqual(p.span,rule.span);
  automatic++;
 }
 assert.equal(automatic,47);assert.equal(manual,2);
});
test('FAME reference centres and independent end screws follow all twelve sources on resized spans',()=>{
 for(const [key,p] of Object.entries(fittingCatalogue))if(p.series==='FAME'){
  const rule=kits[key],top=p.mount==='spanTop';
  const original=rule.parts.filter(v=>top?v.n==='5':v.n.startsWith('Саморез'));
  assert.equal(original.length,top?p.components.length+1:4);
  for(const rotation of [0,90,180,270]){
   const s=build(fields({width:p.span[1]===3000?1460:720,sections:1,sectionShelves:[rotation===90?0:1],fittings:[defaultFitting(key,a)]}),rotation);
   const fit=s.fittings[0],contacts=rodContacts(fit);
   assert.equal(contacts.length,original.length);
   for(const axis of original){
    const [x,y,z]=axis.p;
    assert.ok(contacts.some(v=>Math.abs(v.x-fit.x-x-axis.f*(fit.width-rule.ref))<.001&&v.y===fit.y+y&&v.z===fit.z+z));
   }
   assert.deepEqual(s.rodIssues,[]);
   assert.equal(nativeFittings(s.items)[0].source_sha256,rule.sha);
  }
 }
});
test('moving an actual supporting panel or injecting a source stops release without writing new drilling',()=>{
 const s=build(fields({rods:[rod()],fittings:[defaultFitting('113950',b)]}));
 const before=JSON.stringify(s.items),top=s.items.find(q=>q.item_id==='qa:top');
 const altered=(id,change)=>s.items.map(q=>q.item_id==='qa:'+id?{...q,...change}:q);
 assert.deepEqual(hardwareReadiness({items:s.items}).issues.filter(i=>i.code.endsWith('-source')),[]);
 assert.throws(()=>nativeFittings(s.items.filter(q=>q!==top)),/несущая/);
 assert.throws(()=>nativeFittings(altered('top',{blank_axis:'side'})),/плиты/);
 const short=altered('left',{depth:20});
 assert.throws(()=>nativeRods(short),/держателя выходит/);
 assert.ok(hardwareReadiness({items:short}).issues.some(q=>q.code==='rod-source'));
 const c=rodCatalogue['22109'],saved=c.sha;
 try{c.sha='0'.repeat(64);assert.throws(()=>nativeRods(s.items),/не подтверждён/);}
 finally{c.sha=saved;}
 const injected=structuredClone(s.items);
 injected[0].assistant_carcass.spec.rods[0].drilling=[1];
 assert.throws(()=>nativeRods(injected),/не подтверждён/);
 assert.equal(JSON.stringify(s.items),before);
});
test('a contact in a through cut or shortened groove is checked from its actual support edge',()=>{
 const state=build(fields({fittings:[defaultFitting('113675-top',a)]}));
 const [fit]=state.fittings,[,row]=mountRows(fit,state.parts,0);
 const changed=change=>state.items.map(q=>q.item_id==='qa:top'?{...q,...change}:q);
 const cut={kind:'rect',x:row.u-20,y:row.v-20,w:40,h:40};
 assert.throws(()=>nativeFittings(changed({blank_cutouts:[cut]})),/вырез/);
 const groove={kind:'groove',edge:'x0',face:0,width:4,depth:5,offset:row.u-2,start:row.v-4};
 assert.throws(()=>nativeFittings(changed({blank_machining:[groove]})),/паз/);
 for(const patch of [{face:1},{start:row.v+12,end:1150}])
  assert.equal(nativeFittings(changed({blank_machining:[{...groove,...patch}]})).length,1);
});
test('opposed FAME and ordinary rod screws are found on a shared divider; moving one kit clears the conflict',()=>{
 const fitting=defaultFitting('113750-side',b);
 const f=fields({rods:[rod('14066',{offset:122})],fittings:[fitting]});
 const state=build(f);
 assert.ok(state.rodIssues[0]?.includes('совпадают'));
 assert.throws(()=>nativeFittings(state.items),/совпадают/);
 fitting.frontInset=225;
 const changed=build(f);
 assert.deepEqual(changed.rodIssues,[]);
 assert.equal(nativeFittings(changed.items).length,1);
});
test('mirrored copies preserve manual dimensions and use the matching handed assembly',()=>{
 for(const [variant,other] of [['115591','115592'],['115593','115594'],['113941-left','113941-right'],['113950','113950']]){
  const source={...defaultFitting(variant,a),frontInset:22,lockDepth:true,travelMm:220};
  if(fittingCatalogue[variant].mount==='top')source.axisX=260;
  const f=fields({fittings:[source]}),before=structuredClone(f);
  const state=build(f);
  const reflected=reflectedFitting(f,source,b,true,state.installedLevels,state.parts);
  assert.equal(reflected.item.variant,other);
  assert.equal(reflected.fittings.length,2);
  assert.equal(reflected.item.travelMm,220);
  assert.equal(reflected.item.lockDepth,true);
  assert.notEqual(reflected.item.id,source.id);
  if(source.axisX)assert.equal(reflected.item.axisX,reflected.fit.room.width-source.axisX);
  assert.deepEqual(f,before);
  const native=nativeFittings(build({...f,fittings:reflected.fittings}).items);
  assert.equal(native[1].source_sha256,kits[other].sha);
 }
});
