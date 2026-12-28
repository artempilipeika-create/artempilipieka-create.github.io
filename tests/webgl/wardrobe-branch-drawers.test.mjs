import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {dividerEnds,nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {installBank,planBranchBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {bankSupportKey} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';

const seed=()=>({...newWardrobe(),width:1672,height:2100,depth:600,clearLayout:true,
 nicheSplits:[{kind:'shelves',section:0,level:0,columns:[{gaps:[440,1030,null]},{gaps:[null]}],
 branches:[{id:2,column:0,opening:1,fixing:'confirmat',columns:[{gaps:[440,null]},{gaps:[null]}]}]}]});
const args={section:0,level:0,id:2,side:0,opening:0,count:2};
const lamp={system:'lira-1708',anchor:'front',offset:70,face:0,start:20,end:10};

for(const rotation of [0,90,180,270])test('Nested bank reuses real supports and fixed covers after save and reopen '+rotation,()=>{
 const f=seed();
 f.lighting={'shelf-niche-0-0-104-0':[lamp]};
 const sourceKeys=new Map([['niche-0-0-102-divider','nested'],['niche-0-0-divider','old'],['shelf-niche-0-0-104-0','cover'],
   ['shelf-niche-0-0-0-0','lower'],['shelf-niche-0-0-0-1','upper']]);
 const old=structuredClone(f),plan=planBranchBank(f,args,sourceKeys);
 assert.deepEqual(f,old);
 assert.equal(plan.keys.get('shelf-niche-0-0-cap-0-bottom'),'lower');
 assert.equal(plan.keys.get('shelf-niche-0-0-cap-0-top'),'upper');
 assert.equal(plan.keys.get('shelf-niche-0-0-0-0'),'cover');
 assert.equal(plan.keys.get('niche-0-0-1-divider'),'old');
 assert.equal(plan.keys.get('niche-0-0-divider'),'nested');
 assert.equal(plan.column,0);
 const spec=wardrobeSpec(plan.fields);
 assert.equal(bankSupportKey(spec,0,'left'),'left');
 assert.equal(bankSupportKey(spec,0,'right'),'niche-0-0-divider');
 assert.deepEqual(spec.lighting['shelf-niche-0-0-0-0'],[lamp]);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}}).next;
 const get=k=>state.items.find(i=>i.item_id.endsWith(':'+k));
 const post=get('niche-0-0-divider');
 assert.equal(post.height,1030);assert.equal(post.elevation_mm,476);
 assert.equal(get('shelf-niche-0-0-cap-0-bottom').blank_shelf,'board/cam_dowel');
 assert.equal(get('shelf-niche-0-0-cap-0-top').blank_shelf,'board/cam_dowel');
 assert.deepEqual(dividerEnds(post).map(x=>x.scheme),['confirmat','confirmat']);
 assert.equal(dividerEnds(post)[0].hostId,get('shelf-niche-0-0-cap-0-bottom').item_id);
 assert.equal(dividerEnds(post)[1].hostId,get('shelf-niche-0-0-cap-0-top').item_id);
 assert.equal(nativeCarcassJoints(state.items).filter(j=>j.joined_panel_id===post.item_id).length,4);
 assert.equal(wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').length,4);
 const bank=plan.built.drawerBanks[0];
 assert.equal(bank.base,476);assert.equal(bank.top,916);
 assert.equal(bank.right-bank.left,396);
 assert.equal(Math.round(bank.top-bank.faces.at(-1).height-bank.faces.at(-1).y),30);
 adapter.select(post.item_id);
 const current=selectedCarcass(adapter);
 assert.deepEqual(current.metadata.spec.nicheSplits,spec.nicheSplits);
 if(process.env.MF_BRANCH_BANK&&rotation===90)writeFileSync(process.env.MF_BRANCH_BANK,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:wardrobeSpec({...plan.fields,width:1690})},{}).next;
 assert.equal(get('niche-0-0-divider').height,1030);
 assert.equal(wardrobeHardware(state.items).filter(h=>h.aks_kind==='rail').length,4);
});
test('Several generations, both sides and upper placement preserve the surrounding shelves',()=>{
 const f=seed();f.width=2180;
 f.nicheSplits[0].branches.push({parent:2,id:3,column:1,opening:0,fixing:'cam_dowel',columns:[{gaps:[440,null]},{gaps:[null]}]});
 const result=planBranchBank(f,{...args,id:3,side:1,height:400,position:'top'});
 assert.equal(result.column,2);
 assert.equal(result.fields.nicheSplits[0].columns.length,4);
 assert.equal(result.fields.nicheSplits[0].branches,undefined);
 assert.equal(result.fields.drawerBanks[88].height,400);
 assert.equal(result.fields.drawerBanks[88].columnOpening,1);
 assert.equal(bankSupportKey(result.built.spec,88,'left'),'niche-0-0-1-divider');
 assert.equal(bankSupportKey(result.built.spec,88,'right'),'niche-0-0-2-divider');
 assert.equal(result.built.drawerBanks[88].top,1428);
});
test('Another drawer in the next column keeps its face, hardware, keys and rail lock',()=>{
 const ui={fields:seed(),output:{},changed(){}};
 installBank(ui,0,0,null,false,'internal',{column:1,count:2});
 assert.ok(ui.fields.drawerBanks?.[33],ui.output.textContent);
 ui.fields.drawerBanks[33].railLength=400;
 const old=checkedBank(ui.fields).drawerBanks[33];
 const p=planBranchBank(ui.fields,{...args,side:1},new Map([['drawer-33-0-side-left','original']]));
 assert.equal(p.keys.get('drawer-88-0-side-left'),'original');
 assert.equal(p.built.drawerBanks[88].left,old.left);
 assert.equal(p.built.drawerBanks[88].rail.length,400);
 assert.equal(p.fields.drawerBanks[33].columnOpening,0);
 assert.equal(p.built.drawerBanks[33].right-p.built.drawerBanks[33].left,395);
});
test('Pinned envelope and non-uniform heights survive, only adjacent openings change when an upper shelf moves',()=>{
 const f=seed(),z=f.nicheSplits[0];
 z.leftWidth=809;z.lockedLeft=true;
 z.columns[0].gaps=[190,232,1030,110,220,null];z.branches[0].opening=2;
 const p=planBranchBank(f,args),out=p.fields.nicheSplits[0],range=out.postRanges[0];
 assert.deepEqual(out.columnLocks,[0,1]);assert.deepEqual(out.columnSizes,[396,395,null]);
 assert.deepEqual(range.aboveGaps,[110,220]);assert.deepEqual(range.belowGaps,[190]);
 const req={section:0,level:0,postIndex:0,end:'top'};
 assert.throws(()=>editPartition(p.fields,{...req,bridgeGap:0,mm:280}),/60 мм/);
 const changed=editPartition(p.fields,{...req,bridgeGap:0,mm:133});
 assert.deepEqual(changed.fields.nicheSplits[0].postRanges[0].aboveGaps,[133,197]);
 const moved=checkedBank(changed.fields);
 const y=(b,name)=>b.parts.find(p=>p.key==='shelf-niche-0-0-cap-0-'+name).item.elevation_mm;
 assert.equal(y(moved,'top-0')-y(p.built,'top-0'),23);
 assert.equal(y(moved,'top-1'),y(p.built,'top-1'));
 assert.equal(y(moved,'bottom-0'),y(p.built,'bottom-0'));
 assert.equal(moved.drawerBanks[0].top,p.built.drawerBanks[0].top);
 const equal=editPartition(changed.fields,{...req,equalBridge:true});
 assert.equal(equal.fields.nicheSplits[0].postRanges[0].aboveGaps,undefined);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec:moved.spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id}).next;
 if(process.env.MF_BRANCH_BANK)writeFileSync(process.env.MF_BRANCH_BANK+'.gaps',JSON.stringify({schema_version:2,room:state.room,items:state.items}));
});
test('A pinned parent requires an explicit release and keeps an unrelated height lock',()=>{
 const f=seed(),z=f.nicheSplits[0];
 z.columns[0].locks=[0,1];z.columns[1]={gaps:[521,null],locks:[0]};
 const before=structuredClone(f);
 assert.throws(()=>planBranchBank(f,args),/фиксацию/);
 const p=planBranchBank(f,{...args,releaseParentLocks:true});
 assert.deepEqual(p.released,['проём 1 · 440 мм','проём 2 · 1030 мм']);
 assert.deepEqual(p.fields.nicheSplits[0].columns[2].locks,[0]);
 assert.deepEqual(f,before);
});
test('A swing-door pad only follows the panel with real hinge hardware',()=>{
 const f={...seed(),width:1152,front:{swing:'pair',offset:90,autoHinges:true}};
 const left=planBranchBank(f,args).built.drawerBanks[0];
 const right=planBranchBank(f,{...args,side:1}).built.drawerBanks[33];
 assert.deepEqual([left.spacerL,left.spacerR],[18,0]);
 assert.deepEqual([right.spacerL,right.spacerR],[0,0]);
 assert.equal(right.left-left.right,18);
});
test('Unsupported width, adjacent branches, stock, height locks and incompatible shelf fixings preserve the editable original',()=>{
 for(const mutate of [
  f=>{f.nicheSplits[0].branches[0].leftWidth=150;},
  f=>{f.nicheSplits[0].columns[0].locks=[0];},
  f=>{f.thickness=16;f.nicheSplits[0].postStock=16;},
  f=>{f.nicheSplits[0].columns[0]={gaps:[440,1030,100,null],choices:['board/confirmat','board/confirmat','board/confirmat']};},
  f=>{f.nicheSplits[0].branches.push({id:0,column:0,opening:2,leftWidth:265,fixing:'confirmat',columns:[{gaps:[null]},{gaps:[null]}]});}
 ]){
  const f=seed();mutate(f);
  const old=structuredClone(f);
  assert.throws(()=>planBranchBank(f,args));
  assert.deepEqual(f,old);
 }
});
