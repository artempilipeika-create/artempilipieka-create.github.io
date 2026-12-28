import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {newDresser,syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {newDesk,deskSpec} from '../../backend/v2/cabinet_assets/planner/desk-layout.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {blanksCSV} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {syncPanelDecor,setPanelDecor} from '../../backend/v2/cabinet_assets/planner/panel-material-scope.mjs';

const face='71118e45-0ce3-534b-ad68-db1238304f18',backing='389a2abc-c6e2-5214-a41b-60054320d0ff';
const spec=fields=>fields.desk?deskSpec(fields):wardrobeSpec(syncDresser(fields));
const boards={face,backing,edges:'1101'};
const complete=fields=>({...fields,gluedPanels:['top','left'],glueLayers:{top:boards,left:{...boards,edges:'1010'}}});
const stock=id=>[face,backing].includes(id)?{variant_id:id,article:id===face?'621 PO':'621 PE',name:id===face?'Плита 1':'Плита 2',thickness:18,length:2800,width:2070}:null;
for(const kind of ['desk','dresser'])test(kind+' has a single finished panel with two independent 18 mm stocks',()=>{
 const fields=complete(kind==='desk'?newDesk():newDresser()),data=spec(fields);
 assert.deepEqual(data.glueLayers,fields.glueLayers);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:stock});
 const opts={bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation:0,x:0,z:0,elevation_mm:0}};
 state.items=prepareAssistantPlan(adapter,{action:'create',spec:data},opts).next;
 const get=key=>state.items.find(i=>i.item_id.endsWith(':'+key));
 adapter.select(get('top').item_id);
 assert.deepEqual(selectedCarcass(adapter).metadata.spec.glueLayers,data.glueLayers);
 for(const key of ['top','left']){
   const it=get(key),axis=key==='top'?'y':'x';
   assert.equal(it.body_variant_id,face);
   assert.equal(it.blank_backing_variant_id,backing);
   assert.equal(it.blank_edge_code,data.glueLayers[key].edges);
   assert.equal(it.blank_thickness_mm,36);
   const factory=new MeshFactory({items:state.items,material:stock,template:()=>null,room:state.room},()=>{});
   const group=factory.buildBlank(it),meshes=group.children.filter(m=>m.isMesh&&m.userData.role==='body');
   const cores=meshes.filter(m=>m.userData.glueLayer),tapes=meshes.filter(m=>m.userData.blankEdge);
   assert.equal(cores.length,2);
   const reverse=cores.find(m=>m.userData.glueBacking),main=cores.find(m=>!m.userData.glueBacking);
   assert.ok(Math.abs((main.position[axis]-reverse.position[axis])-(axis==='y'?.018:-.018))<.00001);
   assert.equal(tapes.length,[...it.blank_edge_code].filter(v=>v==='1').length);
   assert.match(blanksCSV([it],stock),/621 PO \/ 621 PE/);
 }
 if(process.env.MF_GLUE_OUTPUT)writeFileSync(process.env.MF_GLUE_OUTPUT+'.'+kind,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:spec({...fields,width:fields.width+20})},{}).next;
 assert.equal(get('top').blank_backing_variant_id,backing);
 assert.equal(get('top').body_variant_id,face);
 const update=syncPanelDecor(state.items,setPanelDecor(state.items,[get('top')],stock(backing)));
 assert.ok(update.every(i=>i.assistant_carcass.spec.glueLayers.top.face===backing));
 assert.equal(get('top').assistant_carcass.spec.glueLayers.top.face,face);
 const manual=structuredClone(fields);
 manual.glueLayers.top={...boards,edges:'1111'};
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:spec(manual)},opts).next;
 assert.equal(get('top').blank_edge_code,'1111');
 assert.equal(get('top').blank_backing_variant_id,backing);
 const mismatch=new StateAdapter({...adapter.bridge,material:id=>id===backing?{...stock(id),thickness:16}:stock(id)});
 assert.throws(()=>prepareAssistantPlan(mismatch,{action:'update',spec:data},opts),/для склейки выберите две плиты 18 мм/);
 const reset=spec({...fields,glueLayers:undefined});
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:reset},opts).next;
 assert.equal(get('top').blank_backing_variant_id,undefined);
 assert.equal(get('top').blank_lamination,'glued_18_18');
 assert.equal(get('left').body_variant_id,opts.bodyMaterialId);
});
test('Both desk pedestal bottoms get the requested layers and one common edge code',()=>{
 const fields={...newDesk('both'),gluedPanels:['bottom'],glueLayers:{bottom:boards}};
 const built=buildCarcass(spec(fields),{idPrefix:'q'});
 const bases=built.items.filter(p=>p.item_id.includes(':shelf-base-'));
 assert.equal(bases.length,2);
 for(const p of bases)assert.equal(p.blank_backing_variant_id,backing);
});
test('Legacy lamination requires no new settings and keeps one decor',()=>{
 const f={...newDesk(),gluedPanels:['top']},s=spec(f);
 assert.ok(!('glueLayers' in s));
 const p=buildCarcass(s,{idPrefix:'q'}).items.find(it=>it.item_id==='q:top');
 assert.equal(p.blank_thickness_mm,36);
 assert.ok(!('blank_backing_variant_id' in p));
});
