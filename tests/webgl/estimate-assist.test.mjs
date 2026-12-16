import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {localKitchenIntent,dictateKitchen} from '../../backend/v2/cabinet_assets/planner/voice-kitchen-intent.mjs';
import {prepareKitchenCommand} from '../../backend/v2/cabinet_assets/planner/voice-kitchen-project.mjs';
import {assignWorktop} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {compareBazis,budgetResult,suggestedChanges,reviewGroups,readMoney,updateDecisions} from '../../backend/v2/cabinet_assets/planner/estimate-decisions.mjs';
import {budgetChoices,priceVariant} from '../../backend/v2/cabinet_assets/planner/project-proposal.mjs';
import {technologyPlan,clearsIssue} from '../../backend/v2/cabinet_assets/planner/technology-preview.mjs';
import {openingCheck,checkProject} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';

const request='Сделай угловую кухню 3200 на 2400. Потолок 2700. Слева холодильник, возле него пенал с духовкой и микроволновкой. Мойка возле окна, посудомойка 600. Верх до потолка, ручки Gola, фасады кашемир.';
const corner={...localKitchenIntent(request),center:1400};
const straight={...corner,shape:'straight',width:3000,fridge:'none',tower:false,microwave:false,window:false,dishwasher:450};
function project(result=null){
 const state=result?.state??{items:[],room:{width:4200,depth:3200,height:2700,setup_complete:false,features:[]}};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  material:id=>id?{variant_id:id,thickness:id===CARCASS_BACK_MATERIAL_ID?3:18}:null,template:()=>null,
  selected:()=>state.items.find(i=>i.item_id===result?.selected),
  select(){throw Error('preview selected a real module');},refresh(){throw Error('preview wrote to the editor');}});
}
const group=(a,id)=>a.items.find(i=>i.assistant_carcass?.spec.kitchenModel===id)?.assistant_carcass;

test('worktop format preview is limited to the affected sections and rejects a stale choice',()=>{
  const items=['a','b','c'].map(group_id=>({
    item_id:group_id+':bottom',module_type:'blank',countertopMaterialId:'old',
    countertopDepthMm:800,countertopThicknessMm:38,
    assistant_carcass:{group_id,spec:{kitchenModel:'base-swing'}}
  }));
  const adapter=project({state:{items,room:{width:2600,height:2700,depth:3000}}});
  const plan={variant:'old',members:['a:bottom','b:bottom']};
  const choice={kind:'countertop',material:{variant_id:'wide',width:800,length:3050,thickness:38},plan};
  const next=priceVariant(adapter,[choice]);
  assert.deepEqual(next.items.map(i=>i.countertopMaterialId),['wide','wide','old']);
  assert.equal(next.items[0].countertopStockLengthMm,3050);
  assert.ok(items.every(i=>i.countertopMaterialId==='old'&&i.countertopStockLengthMm==null));
  items[0].countertopMaterialId='manual';
  assert.throws(()=>priceVariant(adapter,[choice]),/изменился/);
});

const quote=(price,base,rows=[])=>({base,currency:'BYN',complete:rows.length===0,
  project_prices:{with_hardware:price,with_installation:price+500},groups:{work:{rows}}});

test('bulk review groups rows, preserves other decisions, and rejects unsafe partial changes',()=>{
  const row=(id,kind,editable=true)=>({amount:null,review:{id,kind,editable}});
  const first=row('first','edge'),second=row('second','edge'),cut=row('cut','cut',false);
  const groups=reviewGroups(quote(40,25,[first,second,cut,{amount:2},{amount:null}]));
  assert.deepEqual([...groups.keys()],['edge','cut','other']);
  const confirmed={amount:12.3,review:{id:'saved',kind:'edge',editable:true,confirmed:true}};
  const changed=quote(44,30,[first,confirmed]);
  assert.deepEqual(reviewGroups(changed).get('edge'),[first,confirmed]);
  assert.deepEqual(reviewGroups(changed,{unresolvedOnly:true}).get('edge'),[first]);
  const decisions=updateDecisions({},groups.get('edge'),'amount',' 20,53 ','BYN');
  assert.equal(decisions.second.amountCents,2053);
  assert.throws(()=>updateDecisions(decisions,[first,cut],'included','','BYN'));
  assert.equal(decisions.first.amountCents,2053);
  const next=updateDecisions(decisions,[first],'included','','BYN');
  assert.deepEqual(next.first,{amountCents:0,currency:'BYN',included:true});
  assert.deepEqual(updateDecisions(next,[second],'reset','','BYN'),{first:next.first});
  for(const bad of ['0','-9','1e3','1.235',''])assert.equal(readMoney(bad),null);
});

test('budget compares whole cents excluding installation and enforces the exact minimum margin',()=>{
  const before=quote(8500,6500),after=quote(7000,5600);
  const value=budgetResult(before,after,700000,2000);
  assert.deepEqual(value,{total:700000,saving:150000,margin:20,profitable:true,complete:true,eligible:true});
  assert.equal(budgetResult(before,quote(7000,5600.01),700000,2000).eligible,false);
  assert.equal(budgetResult(before,after,699999,2000).eligible,false);
  assert.equal(budgetResult(before,quote(7000,null),700000,2000).eligible,false);
  assert.equal(budgetResult(before,{...after,currency:'USD'},700000,2000).saving,null);
  const missing=id=>({amount:null,review:{id}});
  assert.equal(budgetResult(quote(8500,6500,[missing('x')]),quote(7000,5600,[missing('y')]),700000,0).saving,null);
  const partial=budgetResult(quote(8500,6500,[missing('x')]),quote(7000,5600,[missing('x')]),700000,0);
  assert.equal(partial.saving,150000);
  assert.equal(partial.eligible,false);
});

test('budget combinations use one replacement per category and respect margin',()=>{
  const option=(kind,saving,profitable=true)=>({choice:{kind},result:{saving,profitable}});
  const a=option('front',650),b=option('front',600),c=option('drawer',420),d=option('shelf',1200,false);
  assert.deepEqual(suggestedChanges([a,b,c,d],1000),[b,c]);
  assert.deepEqual(suggestedChanges([a,b,c,d],1300),[a,c]);
  assert.deepEqual(suggestedChanges([a,b,c,d],0),[]);
});

test('kitchen proposals rebuild drawers and shelves on a detached scene',async()=>{
  const adapter=project(prepareKitchenCommand(project(),straight));
  const original=structuredClone(adapter.state);
  const {choices}=await budgetChoices({adapter,bridge:{request:async()=>({items:[]}),material:()=>null,cacheMaterial(){}}});
  const shelf=choices.find(c=>c.kind==='shelf'),drawer=choices.find(c=>c.kind==='drawer');
  assert.ok(shelf&&drawer);
  const current=adapter.state.kitchenParameters.frontMaterialId;
  const swatches=[current,'alternative'].map(variant_id=>({variant_id,thickness:18}));
  const bridge={request:async()=>({items:swatches}),material:()=>null,cacheMaterial(){}};
  const catalogue=await budgetChoices({adapter,bridge},{front:'test'});
  assert.deepEqual(catalogue.choices.filter(c=>c.kind==='front').map(c=>c.material.variant_id),['alternative']);
  const changed=project({state:priceVariant(adapter,[shelf,drawer])});
  const specById=(a,id)=>a.items.find(i=>i.assistant_carcass?.group_id===id).assistant_carcass.spec;
  for(const id of shelf.groups)assert.equal(specById(changed,id).shelves,specById(adapter,id).shelves-1);
  assert.ok(group(changed,'base-drawer-unit').spec.drawerBanks[0].faces.every(f=>(f.system??null)===drawer.system));
  assert.deepEqual(adapter.state,original);
});

const room={width:4200,depth:3600,height:2700,setup_complete:true,survey:'none',features:[]};
function wardrobe(spec){
  const built=buildCarcass(spec,{idPrefix:'q',backMaterialId:CARCASS_BACK_MATERIAL_ID}),position={x:0,z:0,elevation_mm:0,rotation:0};
  const items=placeCarcass(built,position).map(item=>({...item,assistant_carcass:{group_id:'q',spec,position}}));
  return project({state:{items,room}});
}
function verifiedChange(adapter,code){
  const original=structuredClone(adapter.state);
  const report=scene=>checkProject(scene,{template:()=>null,material:adapter.bridge.material,estimate:{missing:0}});
  const before=report(adapter.state),issue=before.issues.find(i=>i.code===code);
  assert.ok(issue?.fix,code);
  const plan=technologyPlan(adapter,issue,report);
  assert.deepEqual(adapter.state,original);
  assert.ok(plan.state,plan.note);
  const after=report(plan.state);
  assert.equal(after.issues.some(i=>i.code===code),false);
  assert.equal(clearsIssue(before,{issues:[...after.issues,{code:'new-conflict'}]},issue),false);
}

test('technology suggests a validated shelf offset at an opposing drill pair',()=>{
  const spec=wardrobeSpec({width:1000,height:2200,depth:500,sections:2,sectionShelves:[1,1],back:false,thickness:18});
  verifiedChange(wardrobe({...spec,shelfChoices:[['board/confirmat'],['board/cam_dowel']]}),'opposing-drill');
});

test('technology checks hinge clearance again after refitting an internal bank',()=>{
  const spec=wardrobeSpec({width:600,depth:600,height:800,thickness:18,sections:1,sectionShelves:[0],back:true,
    front:{swing:'left',offset:90},drawerBanks:[{kind:'internal',layout:'equal',gap:3,faces:[{height:null},{height:null},{height:null}]}]});
  verifiedChange(wardrobe(spec),'drawer-hinge');
});

test('technology shows a measured filler, appliance plinth cut and sheet allowance for manual review',()=>{
  const moving={item_id:'qa',name:'Шкаф',module_type:'base_cabinet',x:-1800,z:0,rotation:0,width:600,height:820,depth:600,base:'plinth',base_height:100,layout:'doors'};
  const door={facade:{kind:'door'},size:{x:596,y:716,z:18},position:{x:0,y:460,z:266},pivot:{x:-298,z:266},hinge_side:'left',open_angle:100};
  const hit=openingCheck(moving,null,[moving],room,[door]).collisions.find(c=>c.fix?.wall==='D');
  assert.equal(hit.fix.gap,0);
  assert.ok(hit.fix.extra>0&&hit.fix.lateral);
  const filler=technologyPlan(project(),{code:'opening',fix:{...hit.fix,kind:hit.kind}});
  assert.match(filler.after,new RegExp('бленду от '+hit.fix.extra));
  const plinth=technologyPlan(project(),{code:'dishwasher-plinth',fix:{height:150,setback:30,maxHeight:100,minSetback:55}});
  assert.match(plinth.after,/100.*55/);
  const stock=technologyPlan(project(),{code:'stock-size',fix:{length:3400,width:1300,usableLength:2780,usableWidth:2050}});
  assert.match(stock.after.replace(/\s/g,''),/3420×1320/);
  assert.equal(stock.nx,2);
  for(const plan of [filler,plinth,stock])assert.equal(plan.state,undefined);
});

test('BAZIS comparison uses item ids, local axes, verified edges and separates frame holes',()=>{
 const part={id:'a:left',name:'Боковина',size:[704,510,18],article:'605 PO',edges:[{side:'Перед',thickness:1,clip:true}]};
 const quote={bazisParts:[part],groups:{work:{rows:[{key:'drill:8:through',qty:1},{key:'drill:z1:6:blind',qty:4}]}}};
 const panel={mark:'M1-01',item:part.id,name:part.name,size:[510,704.00001,18],material:'Белый\r605 PO',edges:part.edges,holes:[{diameter:8},{diameter:.1}]};
 const check=p=>compareBazis(quote,{schema:1,panels:[p]});
 const result=check(panel);
 assert.deepEqual(result.issues,[]);
 assert.equal(result.materials,1);
 assert.equal(result.edgeChecks,1);
 assert.equal(result.frame,4);
 assert.equal(result.pilots,1);
 assert.deepEqual(result.drills,[{d:8,estimate:1,actual:1}]);
 assert.equal(check({...panel,edges:undefined}).edgeChecks,0);
 assert.equal(check({...panel,size:[511,704,18],material:'605 PE',edges:[]}).issues.length,3);
 assert.throws(()=>check({...panel,item:'other'}),/общих деталей/);
 assert.throws(()=>compareBazis(quote,{schema:1,panels:[panel,panel]}),/повторная/);
});

test('eurojoint pockets are included in seam work and never mask missing hinge drilling',()=>{
 const parts=['a','b'].map(id=>({id:id+':bottom:counter:0',size:[800,600,38],material:'КЕДР'}));
 const quote={bazisParts:parts,groups:{work:{rows:[{key:'drill:35:blind',qty:2}]},hardware:{rows:[{article:'13267',qty:2}]}}};
 const panels=parts.map((p,i)=>({...p,mark:'СТ'+(i+1)+'-01',item:p.id,holes:[{diameter:35,depth:20}]}));
 const result=compareBazis(quote,{schema:1,panels});
 assert.deepEqual(result.euro,{estimate:4,actual:2});
 assert.deepEqual(result.drills,[{d:35,estimate:2,actual:0}]);
});

test('cabinet editor keeps other worktops and validates depth, length trims and thickness before assigning',()=>{
 const fields={id:'base-dishwasher',width:600,worktopDepth:800};
 const sample={item_id:'a:dishwasher-face',assistant_carcass:{spec:{kitchenModel:fields.id}}};
 const next={...sample,item_id:'b:dishwasher-face'};
 const stock={variant_id:'wide',width:800,length:620,thickness:38};
 const apply=m=>assignWorktop([sample,next],'a',fields,m);
 for(const invalid of [{width:799},{thickness:28},{length:619}])assert.throws(()=>apply({...stock,...invalid}),/Подберите формат/);
 assert.equal(sample.countertopMaterialId,undefined);
 apply(stock);
 assert.equal(sample.countertopMaterialId,'wide');
 assert.equal(sample.countertopStockLengthMm,620);
 assert.equal(next.countertopMaterialId,undefined);
});
