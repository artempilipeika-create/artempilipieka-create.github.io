import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {nativeRods,assembledRods} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {panelRods} from '../../backend/v2/cabinet_assets/planner/wardrobe-rod-mesh.mjs';
import {surroundDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-drawing.mjs';
import {moveUpperRod,moveUpperShelf,moveUpperPost} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-ui.mjs';
import {separateUpperPlan,furniture} from '../../backend/v2/cabinet_assets/planner/furniture-placement.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {planLoftHardware,loftFragmentIssue} from '../../backend/v2/cabinet_assets/planner/kitchen-loft-hardware.mjs';
import {rodLimits,upperRodRoom} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
const body='71118e45-0ce3-534b-ad68-db1238304f18',front='389a2abc-c6e2-5214-a41b-60054320d0ff';
const rod={id:'axis-1',level:1,section:0,offset:90,anchor:'top',article:'72536'};
const fields=(options={})=>({...newWardrobe(),width:1000,height:1900,depth:580,clearLayout:true,
 surround:{upper:{height:540,divider:false,leaves:2,side:'left',opening:'swing',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050},
  rods:[rod],sharedSides:true,postOffsets:[500],shelfCounts:[1,2],shelfHeights:{0:[190]},...options}}});
function scenario(options={},rotation=90,lower={}){
 const state={room:{width:3600,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>state.items[0],select(){},refresh(){},material:()=>null});
 const spec=wardrobeSpec({...fields(options),...lower});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:body,frontMaterialId:front,rowPosition:{x:0,z:0,elevation_mm:0,rotation}}).next;
 return {state,adapter,spec,id:state.items[0].assistant_carcass.group_id};
}
const dump=(name,state)=>{if(process.env.MF_UPPER_TEST_OUTPUT)writeFileSync(process.env.MF_UPPER_TEST_OUTPUT+'/'+name+'.json',JSON.stringify({schema_version:2,...state}));};
test('Upper rods use actual posts, respect the 18+18 seam and work after rotation',()=>{
 const {state,spec}=scenario();
 const built=buildCarcass(spec,{idPrefix:'wardrobe',bodyMaterialId:body,frontMaterialId:front});
 assert.match(surroundDrawing(built,'surround').svg,/data-upper-rod="axis-1"/);
 const items=JSON.parse(JSON.stringify(state.items)),top=items.find(i=>i.item_id.endsWith(':top'));
 assert.equal(items.find(i=>i.item_id.endsWith(':mezz-bottom')).elevation_mm,top.elevation_mm+18);
 const [r]=nativeRods(items);
 assert.equal(r.cut_mm,472);assert.equal(r.position.y,1900+540-18-90);assert.equal(r.rotation,90);
 assert.match(r.host_blank_id,/:left$/);assert.match(r.joined_panel_id,/:mezz-divider-own-0$/);
 assert.equal(panelRods(top,items)[0].cut,r.cut_mm);
 dump('upper-rods',state);
});
test('Moving an independent mezzanine post resizes shelves and rails in place',()=>{
 const f=fields({openFront:true,postOffsets:[410]});
 const before=structuredClone(f),changed=moveUpperPost(f,0,490);
 const built=buildCarcass(wardrobeSpec(changed),{idPrefix:'wardrobe',bodyMaterialId:body,frontMaterialId:front});
 assert.equal(built.upperRods[0].width,463);
 assert.equal(built.parts.find(p=>p.key==='mezz-shelf-0-0').item.width,461);
 assert.equal(built.parts.find(p=>p.key==='mezz-shelf-1-0').item.width,481);
 assert.match(surroundDrawing(built,'surround').svg,/data-upper-post="0"/);
 const {state}=scenario(changed.surround.upper,270);
 assert.equal(nativeRods(state.items)[0].cut_mm,462);
 assert.throws(()=>moveUpperPost(f,0,90),/100 мм/);
 assert.throws(()=>moveUpperPost(fields({leaves:4,postOffsets:[500],rods:undefined}),0,420),/опора/);
 assert.deepEqual(f,before);
});
test('Upper rail movement, locks and collisions are transactional',()=>{
 const f=fields(),next=moveUpperRod(f,rod.id,316);
 assert.equal(f.surround.upper.rods[0].offset,90);
 assert.equal(assembledRods(next)[0].y,1900+18+316);
 assert.throws(()=>moveUpperShelf(next,0,0,310),/до оси/);
 assert.throws(()=>moveUpperRod(fields({rods:[{...rod,lockHeight:true}]}),rod.id,316),/замок/);
 assert.throws(()=>scenario({opening:'lift',projection:20,sharedSides:undefined}),/антресоль/);
 assert.throws(()=>assembledRods(fields({rods:[{...rod,fromBack:555}]})),/глубину/);
 assert.throws(()=>assembledRods(fields({rods:[{...rod,section:2}]})),/проём/);
 assert.throws(()=>moveUpperRod(fields({rods:[rod,{...rod,id:'axis-2'}]}),rod.id,414),/пересекаются/);
});
for(const [rotation,settings,cut,host,joined,count] of [
 [0,{},472,'left','mezz-divider',4],
 [90,{springSide:'left',leaves:3},305,'left','mezz-divider-1',3],
 [180,{postOffsets:undefined,springSide:'both',leaves:4},222,'left','mezz-divider-1',8],
 [270,{sharedSides:undefined,bodyDepth:450},472,'mezz-left','mezz-divider',4]
])test('Upper rods behind gas springs use actual door supports · '+rotation,()=>{
 const {state,spec}=scenario({opening:'lift',...settings},rotation);
 const items=JSON.parse(JSON.stringify(state.items)),part=k=>items.find(p=>p.item_id.endsWith(':'+k));
 const [r]=nativeRods(items);
 assert.equal(r.cut_mm,cut);
 assert.equal(r.host_blank_id,part(host).item_id);
 assert.equal(r.joined_panel_id,part(joined).item_id);
 assert.equal(part('mezz-bottom').elevation_mm,part('top').elevation_mm+18);
 const hardware=items.filter(p=>p.item_id.includes(':mezz-door-')).flatMap(p=>{
   const result=planLoftHardware(p,items);
   assert.equal(result.issue,'');return result.parts;
 });
 assert.equal(loftFragmentIssue(hardware),'');
 assert.equal(hardware.filter(p=>p.kitchen_loft_hardware==='spring').length,count);
 assert.equal(hardware.filter(p=>p.kitchen_loft_hardware==='hinge').length,2*spec.surround.upper.leaves);
 assert.equal(panelRods(part('top'),items)[0].cut,cut);
 dump('lift-rod-'+rotation,state);
 part(joined).elevation_mm+=2;
 assert.throws(()=>nativeRods(items),/опор антресоли/);
 part(joined).elevation_mm-=2;
 part('mezz-top').elevation_mm-=2;
 assert.throws(()=>nativeRods(items),/18 \+ 18/);
 part('mezz-top').elevation_mm+=2;
 part('mezz-shelf-0-0').elevation_mm+=2;
 assert.throws(()=>nativeRods(items),/полку антресоли/);
 part('mezz-shelf-0-0').elevation_mm-=2;
 part('mezz-door-left').z+=15;
 assert.throws(()=>nativeRods(items),/фасада/);
});
test('A single lifting door can span the full width over the same pair of shared sides',()=>{
 const {state}=scenario({opening:'lift',leaves:1,side:'right',postOffsets:undefined,shelfCounts:[1],massKg:3},0);
 const items=state.items,[r]=nativeRods(items);
 assert.equal(r.cut_mm,963);
 assert.match(r.host_blank_id,/:left$/);
 assert.match(r.joined_panel_id,/:right$/);
 const {parts,issue}=planLoftHardware(items.find(p=>p.item_id.endsWith(':mezz-door-right')),items);
 assert.equal(issue,'');
 assert.equal(parts.filter(p=>p.kitchen_loft_hardware==='spring').length,2);
 dump('lift-single',state);
});
test('A lift behind a side groove uses the upper case datum without moving the lower rail',()=>{
 const lower={backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:18},
   rods:[{...rod,id:'lower',level:0,fromBack:120}]};
 const {state}=scenario({opening:'lift',rods:[{...rod,fromBack:120}]},0,lower);
 const items=state.items,part=k=>items.find(p=>p.item_id.endsWith(':'+k));
 const [main,upper]=nativeRods(items),[a,b]=panelRods(part('top'),items);
 assert.equal(main.position.z,part('top').z+a.z);
 assert.equal(upper.position.z,part('top').z+b.z);
 assert.equal(upper.position.z-(part('mezz-divider').z-part('mezz-divider').depth/2),120);
 assert.equal(main.position.z,nativeRods(scenario({rods:undefined},0,lower).state.items)[0].position.z);
 dump('lift-groove',state);
});
test('Front keepout protects the entire holder, insufficient lift force blocks the addition',()=>{
 const upper={opening:'lift'},f=fields(upper);
 const limit=rodLimits(upperRodRoom(f,rod),rod.article,rod.anchor);
 assert.ok(scenario({...upper,rods:[{...rod,fromBack:limit.far}]}));
 assert.throws(()=>scenario({...upper,rods:[{...rod,fromBack:limit.far+1}]}),/120 мм/);
 assert.throws(()=>scenario({...upper,springSide:'left',massKg:22}),/газлифт/);
 assert.throws(()=>assembledRods(fields({...upper,bodyDepth:140,sharedSides:undefined})),/120 мм/);
});
for(const [label,opts] of Object.entries({
 open:{openFront:true,postOffsets:[410]},
 swing:{},
 lift:{opening:'lift',rods:undefined,shelfCounts:undefined,shelfHeights:undefined},
 'lift-rod':{opening:'lift'},
 custom:{sharedSides:undefined,openFront:true,bodyDepth:450,groove:{kind:'groove',layout:'perimeter',width:4,offset:10,depth:5}}
}))test('Separate upper into full questionnaire · '+label,()=>{
 const {state,adapter,id}=scenario(opts),old=structuredClone(state.items);
 const plan=separateUpperPlan(adapter,state.items,id);
 assert.deepEqual(state.items,old);
 assert.equal(furniture(plan.next).length,2);
 assert.equal(plan.spec.elevation,1900);assert.equal(plan.spec.height,540);
 assert.equal(plan.spec.sections,2);assert.equal(plan.spec.shelfLevels?.[0][0].mm,label==='lift'?undefined:190);
 if(label==='lift')assert.ok(plan.spec.liftFront);
 else assert.equal(nativeRods(plan.next)[0].position.y,nativeRods(state.items)[0].position.y);
 dump('split-'+label,{...state,items:plan.next});
});
test('Separate, reopen, insert an internal drawer and keep the upper rail above it',()=>{
 const {state,adapter,id}=scenario({openFront:true});
 const plan=separateUpperPlan(adapter,state.items,id);
 const ui={fields:plan.spec,previewBuilt:buildCarcass(plan.spec,{idPrefix:'qa'}),output:{},changed(){}};
 installBank(ui,0,0,null,false,'internal',{count:1});
 assert.equal(ui.output.textContent,undefined);
 const after=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'qa'});
 assert.ok(after.parts.some(p=>p.key.startsWith('drawer-')));
 assert.equal(after.rods[0].y,ui.previewBuilt.rods[0].y);
 assert.equal(after.parts.find(p=>p.key==='bottom').item.elevation_mm,1900);
});
test('Manual changes and non-integer native spans block destructive conversion or unsupported export',()=>{
 const {state,adapter,id}=scenario({openFront:true});
 state.items.find(p=>p.item_id.endsWith(':mezz-bottom')).production_note='Явная пометка';
 const old=structuredClone(state.items);
 assert.throws(()=>separateUpperPlan(adapter,state.items,id),/правка/);
 assert.deepEqual(state.items,old);
 assert.throws(()=>assembledRods({...fields({openFront:true,postOffsets:undefined,divider:true}),width:981}),/целая ширина/);
});
test('A holder cannot intersect a vertical lighting groove',()=>{
 const f=fields({openFront:true});
 f.lighting={'mezz-divider-own-0':[{system:'lira-1708',face:1,anchor:'center',fullPanel:true}]};
 assert.throws(()=>wardrobeSpec(f),/паз стойки/);
});
