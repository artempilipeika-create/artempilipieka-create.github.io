import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {planHardware} from '../../backend/v2/cabinet_assets/planner/project-hardware.mjs';
import {nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {hingeCatalogue,withMountingPlate} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs';

function example(article,plate,rotation=0){
 const half=hingeCatalogue[article].kind==='half';
 const front={swing:'pair',offset:90,hinges:Object.fromEntries(['door-left','door-right'].map(k=>[k,{article,plate,manual:true}]))};
 const spec=wardrobeSpec({width:900,height:960,depth:560,thickness:18,back:false,sections:half?2:1,sectionShelves:half?[0,0]:[0],front});
 const position={x:0,z:0,elevation_mm:0,rotation},group_id='hinge131';
 const items=placeCarcass(buildCarcass(spec,{idPrefix:group_id}),position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
 const state={items,room:{width:7200,height:2600,depth:4800}};
 return {...state,state,validate:()=>null};
}

test('Press-in and wide angle Onyx articles have a compatible default even with no previous plate',()=>{
 for(const sku of ['71B3580','71T7500N-ONS']){
  const fit=withMountingPlate(hingeCatalogue[sku]);
  assert.equal(fit.plate.sku,'175H3100');
  assert.equal(fit.plate.finish,fit.finish);
  assert.throws(()=>withMountingPlate(hingeCatalogue[sku],'173H7100'));
 }
});

test('Blum plate changes the face width, preserves the cup margin and never moves the cabinet',()=>{
 for(const r of [0,90,180,270]){
  const a=example('71B3550','175H3100',r);
  for(const [plate,offset]of [['173H7130',3],['175H9160',6],['175H9190',9]]){
   const plan=planHardware(a,{hinges:'Blum'},{plate});
   assert.equal(plan.count,2,plan.cabinets[0].error);
   for(const p of plan.next.filter(v=>v.item_id.includes(':door-'))){
    assert.equal(p.width,447-offset);
    const rows=nativeDoorHinges(p,plan.next);
    assert.ok(rows.every(h=>h.hinge_variant==='71B3550'&&h.plate_sku===plate));
    assert.equal(withMountingPlate(hingeCatalogue['71B3550'],plate).cupFromHostMm,6.5+offset);
   }
  }
 }
});

test('Blum requires the right family, finish and clear swing for an article replacement',()=>{
 for(const [id,p] of [['91K9550','193L6100'],['91M2550','175H3100'],['71B7590','193L8100'],['71T0650','175H3100'],['71B7650','175H3130']]){
  assert.throws(()=>withMountingPlate(hingeCatalogue[id],p));
 }
 assert.equal(planHardware(example('71B3650','175H3100'),{hinges:'Blum'},{hinges:'71B7650'}).count,0);
 const a=example('71B3550','175H3100');
 for(const code of ['71B7550-ONS','70T7550.TL-ONS','71B7590']){
  const plan=planHardware(a,{hinges:'Blum'},{hinges:code});
  assert.equal(plan.count,2);
  const plate=nativeDoorHinges(plan.next.find(i=>i.item_id.endsWith(':door-left')),plan.next)[1];
  assert.ok(plate.source_file.startsWith('MF131_175H3100'));
  assert.equal(plate.finish,code.endsWith('ONS')?'ONS':'NI');
  const hinge=withMountingPlate(hingeCatalogue[plate.hinge_variant]);
  assert.deepEqual(hinge.plate.pilots,[[20,0],[42.5,0],[52,0]]);
 }
});
