import test from 'node:test';
import assert from 'node:assert/strict';
import {resizeDrawerFace,setDrawerReveals,swapDrawerFaces,reshapeDrawerBand} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {writeFileSync} from 'node:fs';
const cabinet=(sections=1)=>({...newWardrobe(),width:700*sections,height:2000,depth:600,sections,sectionShelves:Array(sections).fill(1),clearLayout:true,
 shelfLevels:Array.from({length:sections},()=>[{mode:'floor',mm:780}]),
 drawerBanks:Array.from({length:sections},()=>({kind:'internal',layout:'equal',gap:30,faces:Array.from({length:3},()=>({height:null}))}))});
const built=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'ind'});
const sizes=f=>built(f).drawerBanks[0].faces.map(v=>v.height);

test('Fitted floor stays inside its own routed walls at every cabinet rotation',()=>{
 const f=cabinet();
 f.drawerBanks[0].faces[0].floorGroove={width:4,depth:5,offset:7,clearance:1};
 const spec=wardrobeSpec(f);
 for(const rotation of [0,90,180,270]){
  const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
  const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,refresh(){},material:()=>null});
  const plan=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
   frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}});
  const floor=plan.next.find(p=>p.item_id.endsWith(':drawer-0-0-bottom'));
  assert.equal(floor.rotation,rotation);
  assert.equal(floor.depth,522);
 }
});

test('Wooden drawers with custom boards, four inside grooves, a fitted HDF bottom and manual gaps round trip',()=>{
 const f=cabinet(),bank=f.drawerBanks[0],face=bank.faces[0];
 bank.railLength=450;
 bank.perimeter={top:22.5,bottom:3,left:3,right:4.5};
 face.floorGroove={width:4,depth:6,offset:8};
 const material=DEFAULT_MATERIALS.front_variant_id;
 face.panels={sides:{thickness:18,material,edges:'1111'},rear:{thickness:18,material},bottom:{thickness:3,material:'2f4d43a8-0090-4577-b69b-026823e319a5'}};
 const state={room:{width:4000,depth:3000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 const spec=wardrobeSpec(f),prepared=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:material});
 state.items=prepared.next;
 const get=(part,index=0)=>state.items.find(i=>i.item_id.endsWith(':drawer-0-'+index+'-'+part));
 const side=get('side-left'),floor=get('bottom');
 assert.equal(side.body_variant_id,material);assert.equal(side.blank_edge_code,'1111');
 assert.equal(floor.body_variant_id,face.panels.bottom.material);
 assert.equal(floor.elevation_mm,side.elevation_mm+8);
 assert.equal(floor.depth,424);assert.equal(floor.width,700-36-27-26);
 assert.equal(get('bottom',1).depth,446);
 for(const [role,edge,plaster] of [['side-left','y0',0],['side-right','y0',1],['front','x1',0],['rear','x1',1]]){
  const [cut]=get(role).blank_machining;
  assert.deepEqual([cut.kind,cut.width,cut.depth,cut.offset,cut.edge,cut.face],['groove',4,6,8,edge,plaster]);
 }
 assert.equal(wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').length,6);
 const invalid={...floor,elevation_mm:floor.elevation_mm+2};
 assert.match(a.validate(invalid,a.items.map(it=>it===floor?invalid:it)),/Пересечение/);
 const without={...side,blank_machining:undefined};
 assert.match(a.validate(without,a.items.map(it=>it===side?without:it)),/Пересечение/);
 if(process.env.MF_DRAWER_TEST_OUTPUT)writeFileSync(process.env.MF_DRAWER_TEST_OUTPUT,JSON.stringify({schema_version:2,room:a.room,items:a.items}));
 a.select(side.item_id);
 state.items=prepareAssistantPlan(a,{action:'update',spec:wardrobeSpec({...f,width:745})},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id}).next;
 assert.equal(get('side-left').body_variant_id,material);
 assert.equal(get('bottom').width,floor.width+45);
 delete face.floorGroove;delete face.panels;
 state.items=prepareAssistantPlan(a,{action:'update',spec:wardrobeSpec(f)},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id}).next;
 assert.equal(get('side-left').body_variant_id,DEFAULT_MATERIALS.body_variant_id);
 assert.equal(get('bottom').depth,446);
 assert.equal(get('side-left').blank_machining,undefined);
 face.floorGroove={width:4,depth:6,offset:20};assert.throws(()=>wardrobeSpec(f),/17 мм/);
 face.floorGroove={width:4,depth:6,offset:8,clearance:2};
 assert.equal(built(f).parts.find(p=>p.key==='drawer-0-0-bottom').item.depth,422);
 face.floorGroove.clearance=6;assert.throws(()=>wardrobeSpec(f),/зазор/);
});

test('Individual drawer height may move one adjacent front, spread uniformly or raise the support',()=>{
 const f=cabinet(),[a,b,c]=sizes(f),original=structuredClone(f);
 assert.deepEqual(sizes(resizeDrawerFace(f,0,1,b+21.5,'above')),[a,b+21.5,c-21.5]);
 assert.deepEqual(sizes(resizeDrawerFace(f,0,1,b-12,'below')),[a+12,b-12,c]);
 assert.deepEqual(sizes(resizeDrawerFace(f,0,1,b+22,'others')),[a-11,b+22,c-11]);
 const up=resizeDrawerFace(f,0,2,c+32,'block');
 assert.deepEqual(sizes(up),[a,b,c+32]);assert.equal(built(up).drawerBanks[0].top,812);
 assert.throws(()=>resizeDrawerFace(f,0,0,1000,'above'));
 assert.deepEqual(f,original);
 assert.throws(()=>resizeDrawerFace({...f,gapLocks:[[0]]},0,1,b+11,'block'),/фиксац/);
});

test('Individual gaps and alignment apply to a block or all fitted blocks without changing the source',()=>{
 const f=cabinet(2);f.drawerBanks[0].faces[0].gapAfter=24.5;
 const current=built(f).drawerBanks[0],args={left:3,right:4.5,bottom:3.5,top:25};
 const edited=setDrawerReveals(f,0,args);
 const fit=built(edited).drawerBanks[0],p=fit.faces[0];
 assert.equal(p.x,current.faces[0].x-.75);assert.equal(p.width,current.faces[0].width-4.5);
 assert.equal(p.y,fit.base+3.5);assert.equal(fit.faces.at(-1).y+fit.faces.at(-1).height,fit.top-25);
 assert.equal(fit.faces[1].y-p.y-p.height,24.5);
 assert.equal(edited.drawerBanks[1].perimeter,undefined);
 const all=setDrawerReveals(f,0,args,true);
 assert.equal(all.drawerBanks[1].faces[0].gapAfter,24.5);
 const uniform=setDrawerReveals(f,0,{gap:7},true);
 for(const b of uniform.drawerBanks){assert.equal(b.gap,7);assert.equal(b.faces[0].gapAfter,undefined);}
 assert.equal(f.drawerBanks[0].faces[0].gapAfter,24.5);
});

test('Swap carries materials and box settings, fitted rows allow unequal heights',()=>{
 const f=cabinet();
 f.drawerBanks[0].faces[0].box={height:115};
 const remap=swapDrawerFaces(f,0,0,2,new Map([['drawer-0-0-side-left','chosen']]));
 assert.equal(remap.keys.get('drawer-0-2-side-left'),'chosen');
 assert.equal(remap.fields.drawerBanks[0].faces[2].box.height,115);
 const unequal=resizeDrawerFace(f,0,1,260,'above');
 const r=reshapeDrawerBand(unequal,{section:0,level:0,index:1,mode:'pair'});
 assert.equal(r.built.drawerBanks.filter(Boolean).length,4);
 assert.ok(r.built.drawerBanks[3].faces[0].height>r.built.drawerBanks[6].faces[0].height);
 const merged=reshapeDrawerBand(r.fields,{section:0,level:1,index:0,mode:'wide'});
 assert.equal(merged.built.drawerBanks.filter(Boolean).length,3);
});
