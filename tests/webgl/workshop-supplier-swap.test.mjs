import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {angleLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {hingeCatalogue} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs';
import {choice,fittings} from '../../backend/v2/cabinet_assets/planner/shelf-choices.mjs';
import {fitMetalDrawer,nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {runnerInfo} from '../../backend/v2/cabinet_assets/planner/mf-supplier.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';

test('AvanTech swaps retain exact half-millimetre boards and Actro YOU source pins',()=>{
 const pins=new Set();
 for(const [h,rear] of [[101,54],[139,92],[187,140.5],[251,204.5]]){
  for(let n=h===251?350:300;n<=600;n+=50){
   const system='av-'+h;
   const fit=depth=>fitMetalDrawer(system,{clearDepth:depth,mountWidth:564,facadeHeight:350,inside:false,guideLength:n});
   assert.throws(()=>fit(n+2),/не хватает/);
   assert.deepEqual(runnerInfo(fit(n+3)).codes,[0,1].map(i=>String(9318171+(n-300)/25+i)));
   const f={...kitchenFields('base-drawer-unit'),handle:'none',height:780,width:600,depth:650,drawerSeries:'',
    drawerSystems:[system,'av-139'],drawerLengths:[n,500],drawerPins:[true,true]};
   const spec=kitchenSpec(f),b=buildCarcass(spec,{idPrefix:'qa',metalMaterialId:'board16'});
   const panel=role=>b.items.find(p=>p.item_id==='qa:drawer-0-0-'+role);
   assert.equal(panel('rear').height,rear);
   assert.equal(panel('bottom').width,540);
   assert.equal(panel('bottom').depth,n-21);
   assert.equal(panel('face').z,335.5);
   const row=nativeMetalDrawers(b.items,()=>({thickness:16})).rows[0];
   assert.equal(row.position.z,330);
   assert.equal(row.target.width,564);
   assert.equal(row.source_sha256,fit(n+3).kit.fragment.sha);
   assert.equal(row.runner_article,undefined);
   pins.add(row.source_sha256);
   const other=buildCarcass(kitchenSpec({...f,drawerSystems:[system+'-q','av-139']}),{idPrefix:'qa',metalMaterialId:'board16'});
   const [box,guide]=nativeMetalDrawers(other.items,()=>({thickness:16})).rows;
   assert.notEqual(box.source_sha256,row.source_sha256);
   assert.equal(guide.position.y,box.position.y+40);
   assert.equal(guide.position.z,box.position.z);
   assert.equal(guide.target.width,564);
   const choice=fitMetalDrawer(system+'-q',{clearDepth:n+3,mountWidth:564,facadeHeight:350,inside:false,guideLength:n});
   assert.deepEqual(runnerInfo(choice).codes,[0,1].map(i=>String(9256856+(n-300)*4/50+i)));
   assert.equal(choice.kit.fragment.guide.sha,guide.source_sha256);
  }
 }
 assert.equal(pins.size,27);
});
test('pinned mounts use the selected hinge hand and glass support at every cabinet angle',()=>{
 const supports=fittings.filter(h=>h.name==='Italiana Ferramenta GRACE');
 assert.equal(supports.length,12);
 const hinges=Object.values(hingeCatalogue).filter(h=>h.mounts);
 assert.deepEqual(hinges.map(h=>h.article),['9071205','9071208','9090260','9090261','H301A02/0910','H301A51/0910','ZM-CNHC09BR2','F028138338','H306A02','ZM-HCSL09-3DBEO','F028138366','H301A02/0910/BN','H302A02/2510','ZM-DCHC09-3DBEO','ZM-DCHC09-3DZEO']);
 assert.equal(hingeCatalogue['H302A02/2410'],undefined);
 for(const id of ['9090260','9090261'])assert.equal(hingeCatalogue[id].angle,95);
 for(let i=0;i<Math.max(hinges.length,supports.length);i++){
  const support=supports[i%supports.length];
  const fit=hinges[i%hinges.length],article=fit.article;
  const [thickness]=support.sizes;
  assert.throws(()=>choice((thickness===8?'6/':'8/')+support.article,18));
  for(const side of ['left','right']){
   const spec=wardrobeSpec({width:540,height:720,depth:510,thickness:18,back:false,sections:1,sectionShelves:[1],
    ...(fit.sideGapMm?{facadeGaps:{side:fit.sideGapMm,top:2,bottom:2,between:3}}:{}),
    shelfChoices:[[thickness+'/'+support.article]],front:{swing:side,offset:90,hinges:{['door-'+side]:{article,manual:true}}}});
   const b=buildCarcass(spec,{idPrefix:'qa'});
   for(const rotation of [0,90,180,270]){
    const position={x:0,z:0,rotation,elevation_mm:0};
    const items=placeCarcass(b,position).map(p=>({...p,assistant_carcass:{group_id:'qa',spec,position}}));
    const native=globalThis.MF_BLANKS_NATIVE,hs=native.hingeItems(items),ss=native.supportItems(items);
    // GTV SOLID PLUS, drawing 14–15. The overlay version has a 102° limit.
    if(['ZM-DCHC09-3DBEO','ZM-DCHC09-3DZEO'].includes(article)){
     const leaf=items.find(i=>i.item_id==='qa:door-'+side);
     assert.equal(angleLimit(leaf),102);
     assert.match(fit.planningSource,/Karta_techniczna_2020_16-17\.pdf/);
     assert.ok(fit.drillLabel.includes(article.endsWith('BEO')?'планка Ø2 × 3':'планка Ø5 × 13'));
     assert.equal(fit.mounts[side].file.includes('_P2_'),article.endsWith('BEO'));
    }
    assert.equal(hs.length,2);
    assert.equal(ss.length,4);
     assert.ok(ss.every(s=>s.target.height===thickness+12));
     if(fit.sideGapMm)assert.equal(items.find(i=>i.item_id==='qa:door-'+side).width,538);
    assert.ok(hs.every(h=>h.article===article&&h.source_sha256===fit.mounts[side].sha));
    assert.ok(ss.every(s=>s.article===support.article&&s.source_file.startsWith('MF_GRACE_')));
    assert.equal(items.find(i=>i.blank_shelf).width,496);
   }
  }
 }
});
