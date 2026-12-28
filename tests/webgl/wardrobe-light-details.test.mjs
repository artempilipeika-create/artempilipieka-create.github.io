import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {lightDirection,lightSelectedNiches,looseLightPanel} from '../../backend/v2/cabinet_assets/planner/wardrobe-lighting-ui.mjs';
import {lightFaces,lightSpans} from '../../backend/v2/cabinet_assets/planner/wardrobe-lighting.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {lightBeam} from '../../backend/v2/cabinet_assets/planner/cabinet-inspection.mjs';
import {lightPlacement,nativeLiraProfiles} from '../../backend/v2/cabinet_assets/planner/wardrobe-lira-native.mjs';
import {wirePassages,wireBore} from '../../backend/v2/cabinet_assets/planner/wardrobe-light-kit-ui.mjs';

const options={idPrefix:'wardrobe',bodyMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',frontMaterialId:'389a2abc-c6e2-5214-a41b-60054320d0ff'};
const build=f=>buildCarcass(wardrobeSpec(f),options);
const row={system:'lira-1708',anchor:'front',offset:70,face:0,start:20,end:10};
function placed(b,name){
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec:b.spec},{...options,rowPosition:{x:0,z:0,elevation_mm:0,rotation:90}});
 assert.ok(plan.next.length);
 if(process.env.MF_LIGHT_TEST_DIR)writeFileSync(process.env.MF_LIGHT_TEST_DIR+'/'+name+'.json',JSON.stringify({...state,schema_version:2,items:plan.next}));
 return plan.next;
}

test('Inner sides remain first and outer faces span the actual board',()=>{
 const b=build({...newWardrobe(),sectionShelves:[2],lighting:{left:[{...row,face:1}],right:[row]}});
 assert.deepEqual(lightFaces('left'),[0,1]);assert.deepEqual(lightFaces('right'),[1,0]);
 const p=b.parts.find(p=>p.key==='left');
 const spans=lightSpans(p,b.parts,1);
 assert.deepEqual(spans,{range:[0,p.item.blank_length_mm],rooms:[]});
 assert.equal(lightSpans(p,b.parts,0).rooms.length,3);
 const cut=p.item.blank_machining.find(c=>c.lightSystem);
 assert.equal(cut.start,20);assert.equal(cut.face,1);
 assert.match(lightDirection('side',1),/Влево/);
 const light=lightBeam(p.item,cut,'kit');
 assert.ok(light.target.position.x<light.position.x);
 assert.equal(lightBeam(p.item,cut,'off'),undefined);
 placed(b,'outer');
});

test('Disjoint rooms split only the selected run and retain mirror links and individual circuits',()=>{
 const pairId=crypto.randomUUID(),f={...newWardrobe(),sectionShelves:[3],lighting:{
  left:[{...row,pairId,circuit:'g1',route:[[1,2,3]]},{...row,face:1}],
  right:[{...row,pairId,circuit:'g2',route:[[4,5,6]],face:1}]
 },lightKit:{control:'touch',circuits:{g1:{control:'touch'},g2:{control:'motion'}}}};
 const b=build(f),next=lightSelectedNiches(f,b.parts,'left',0,[2,0]);
 assert.deepEqual(next.lighting.left.map(r=>r.niche),['shelf-0-0','shelf-0-2',undefined]);
 assert.deepEqual(next.lighting.left.slice(0,2).map(r=>r.pairId),next.lighting.right.map(r=>r.pairId));
 assert.deepEqual(next.lighting.right.map(r=>r.circuit),['g2','g2']);
 assert.deepEqual(next.lighting.right.map(r=>r.route),[[[4,5,6]],undefined]);
 assert.notEqual(next.lighting.right[1].pairId,pairId);
 assert.equal(f.lighting.left.length,2);
 assert.throws(()=>lightSelectedNiches(f,b.parts,'left',0,[12]),/ниши/);
 assert.throws(()=>lightSelectedNiches(f,b.parts,'left',0,[]),/нишу/);
 placed(build(next),'niches');
});

test('Custom panels and a horizontal trim face use real machining and local light coordinates',async()=>{
 const key='custom-0123456789';
 for(const axis of ['back','side','horizontal']){
  const panel={id:'0123456789',name:'Планка',section:0,level:0,opening:0,axis,left:20,floor:120,front:20,length:300,width:140};
  const b=build({...newWardrobe(),nichePanels:[panel],lighting:{[key]:[{...row,face:1}]}});
  const p=b.parts.find(p=>p.key===key),c=p.item.blank_machining.find(c=>c.lightSystem);
  const drawing=wardrobeDrawing(b,'lighting',0,null,null,{lighting:true,partKey:key});
  assert.match(drawing.svg,/data-light-row="0"/);assert.match(drawing.svg,/data-light-arrow/);assert.doesNotMatch(drawing.svg,/NaN/);
  assert.equal(c.start,20);assert.equal(c.end,10);
  if(axis==='back'){
   const mount=lightPlacement(p.item,c);assert.equal(mount.z,9);assert.equal(mount.y,78.5);
   const beam=lightBeam(p.item,c,'warm');assert.ok(beam.target.position.z>beam.position.z);
   await assert.rejects(nativeLiraProfiles([p.item],()=>assert.fail()),/ориентации/);
  }
  placed(b,'custom-'+axis);
 }
 const t=build({...newWardrobe(),surround:{cap:{height:120,shape:'strip',fit:'body',inset:30,edge:'front'}},
  lighting:{'trim-cap-board-0-strip':[{system:'aq-4x8',face:1,anchor:'center'}]}});
 const trim=t.parts.find(p=>p.key==='trim-cap-board-0-strip');
 assert.equal(trim.item.blank_machining.find(c=>c.lightSystem).offset,58);
 placed(t,'trim');
});

test('Standalone operations keep existing cuts intact and reject overlaps',()=>{
 const b=build(newWardrobe()),p=b.parts.find(p=>p.key==='left'),it=structuredClone(p.item);
 delete it.assistant_carcass;
 const before=structuredClone(it),after=looseLightPanel(it,[row,{...row,face:1,offset:140}]);
 assert.equal(after.blank_machining.filter(c=>c.lightSystem).length,2);
 assert.deepEqual(looseLightPanel(after,[]).blank_machining,before.blank_machining);
 assert.deepEqual(it,before);
 assert.throws(()=>looseLightPanel(it,[row,row]),/пересекает/);
});

test('Route intersections distinguish perpendicular, oblique and in-plane paths, with no automatic drill size',()=>{
 const fields=newWardrobe(),b=build(fields),part=b.parts.find(p=>p.key==='left'),it=part.item;
 const p=[it.x-50,300,it.z],q=[it.x+50,300,it.z],hits=wirePassages([p,q],[part]);
 assert.equal(hits.length,1);const [hit]=hits;
 assert.equal(hit.kind,'hole');assert.equal(hit.bore,true);assert.equal(hit.x,it.depth/2);
 assert.equal(hit.y,300-it.elevation_mm);
 assert.equal(wirePassages([p,[it.x+50,350,it.z]],[part])[0].kind,'oblique');
 assert.equal(wirePassages([[it.x+9,300,it.z],[it.x+9,500,it.z]],[part])[0].kind,'groove');
 assert.deepEqual(wirePassages([p,[it.x-9,300,it.z]],[part]),[]);
 const {next,point}=wireBore(fields,part,hit.x,hit.y,12);
 const cut=build(next).parts.find(p=>p.key==='left');
 assert.deepEqual(wirePassages([p,point,q],[cut]),[]);
 assert.deepEqual(wirePassages([p,q],[cut]),[]);
 assert.equal(fields.cutouts,undefined);
 placed(build(next),'route');
});
