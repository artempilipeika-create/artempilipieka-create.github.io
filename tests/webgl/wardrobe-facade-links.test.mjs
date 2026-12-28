import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {frontRegions,coveredFront,splitSelectedFront,sizedFrontDivision} from '../../backend/v2/cabinet_assets/planner/wardrobe-front-edit.mjs';
import {reverseSingleLeaf} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-ui.mjs';
import {surroundDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-drawing.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';

const cabinet=()=>({width:1000,height:1800,depth:580,thickness:18,sections:1,sectionShelves:[0],back:true,clearLayout:true,
 front:{swing:'pair',offset:90}});
const upper={height:450,divider:false,leaves:2,side:'left',opening:'swing',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050},
 sharedSides:true,openFront:true,sharedFront:true};
const shared=()=>({...cabinet(),overallHeight:2250,surround:{upper:{...upper}}});
const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18',frontMaterialId='389a2abc-c6e2-5214-a41b-60054320d0ff';
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p',bodyMaterialId,frontMaterialId});
function scene(f,tag){
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const items=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(f)},{bodyMaterialId,frontMaterialId,rowPosition:{x:0,z:0,elevation_mm:0,rotation:90}}).next;
 if(process.env.MF_FACADE_DIR)writeFileSync(process.env.MF_FACADE_DIR+'/fronts17-'+tag+'.json',JSON.stringify({schema_version:2,room:state.room,items}));
 return items;
}
test('Continuous mezzanine doors are cut to full height with no second set of hinges',()=>{
 const f=shared(),b=build(f);
 assert.deepEqual(b.doors.map(d=>[d.width,d.height]),[[497,2247],[497,2247]]);
 assert.match(surroundDrawing(b,'upper-fronts').svg,/data-shared-front/);
 assert.equal(scene(f,'shared').filter(i=>i.item_id.includes(':mezz-door-')).length,0);
 delete f.surround.upper.sharedFront;
 assert.equal(build(f).doors[0].height,1797);
 delete f.surround.upper.openFront;
 assert.equal(build(f).parts.filter(i=>i.key.startsWith('mezz-door-')).length,2);
});
test('A catalogue finish follows just its leaf when changing the opening and subdividing',()=>{
 const f={...cabinet(),width:580,front:{swing:'left',offset:90,leafMaterials:{'door-left':bodyMaterialId}}};
 reverseSingleLeaf(f,'right',577);
 assert.deepEqual(f.front.leafMaterials,{'door-right':bodyMaterialId});
 const pair=splitSelectedFront(f,build(f),'door-right','vertical').fields;
 assert.deepEqual(pair.front.leafMaterials,{'door-right':bodyMaterialId,'door-left':bodyMaterialId});
 delete pair.front.leafMaterials['door-right'];
 const items=scene(pair,'materials');
 assert.equal(items.find(i=>i.item_id.endsWith(':door-left')).body_variant_id,bodyMaterialId);
 assert.equal(items.find(i=>i.item_id.endsWith(':door-right')).body_variant_id,frontMaterialId);
});
test('A measured 2 by 2 split is atomic and carries the existing finish across all four leaves',()=>{
 const f={...cabinet(),width:580,front:{swing:'left',offset:90,leafMaterials:{'door-left':bodyMaterialId}}};
 const initial=structuredClone(f),keys=new Map([['door-left','existing']]);
 const split=opts=>sizedFrontDivision(f,build(f),'door-left',{columns:2,rows:2,x:251,y:805.5,...opts},keys);
 assert.throws(()=>split({y:50}));
 assert.throws(()=>split({x:280.3}),/0,5/);
 const four=split({});
 assert.deepEqual(build(four.fields).doors.map(d=>[d.width,d.height]),[[248,802.5],[326,802.5],[248,991.5],[326,991.5]]);
 assert.deepEqual([...four.sourceKeys.values()],Array(4).fill('existing'));
 assert.deepEqual(Object.values(four.fields.front.leafMaterials),Array(4).fill(bodyMaterialId));
 scene(four.fields,'grid');
 assert.equal(build(split({columns:1}).fields).doors.length,2);
 assert.equal(build(split({rows:1}).fields).doors.length,2);
 assert.deepEqual(f,initial);
 assert.equal(keys.size,1);
});
test('A hand change moves a custom pad and its manual depth with the hinge, without creating a second pad',()=>{
 const f={...cabinet(),width:600,depth:600,sectionShelves:[1],shelfLevels:[[{mode:'floor',mm:680}]],
   drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}],
    railLength:450,swingPads:{left:'straight',leftDepth:485}}],
   front:{swing:'left',offset:90,hinges:{'door-left':{article:'112595',manual:true}}}};
 const before=structuredClone(f);
 assert.ok(build(f).parts.some(p=>p.key==='drawer-0-spacer-left'));
 reverseSingleLeaf(f,'right',597);
 assert.deepEqual(f.drawerBanks[0].swingPads,{right:'straight',rightDepth:485});
 const built=build(f);
 assert.ok(!built.parts.some(p=>p.key==='drawer-0-spacer-left'));
 assert.equal(built.parts.find(p=>p.key==='drawer-0-spacer-right').item.depth,485);
 reverseSingleLeaf(f,'left',597);assert.deepEqual(f,before);
});
test('Continuous mezzanine doors require the full-height supports and valid size',()=>{
 const noSide=shared();delete noSide.surround.upper.sharedSides;
 assert.throws(()=>build(noSide),/общие боковины/);
 const tooTall={...shared(),height:2300,overallHeight:2750};
 assert.throws(()=>scene(tooTall,'invalid'));
});
for(const side of ['left','right'])test('Follow a '+side+' niche while preserving absolute legacy sizes',()=>{
 const f={...cabinet(),sections:2,sectionShelves:[2,2],dividerPositions:[490],front:{swing:side,offset:90}};
 const choice=frontRegions(f,side).find(p=>p.followLevel===1);
 const live=coveredFront(f,side,choice),fixed=structuredClone(live);
 delete fixed.front.coverage.followSections;delete fixed.front.coverage.followLevel;
 const initial=build(fixed).doors[0];
 for(const draft of [live,fixed]){draft.height=1950;draft.dividerPositions=[520];}
 assert.deepEqual(build(fixed).doors[0],initial);
 const spec=wardrobeSpec(live),leaf=build(live).doors[0];
 assert.equal(leaf.width,side==='left'?544:450);
 assert.ok(leaf.bottom>initial.bottom);assert.ok(leaf.height>initial.height);
 assert.equal(spec.front.coverage.high,leaf.height+leaf.bottom+1.5);
 assert.equal(live.front.coverage.high,choice.high);
 scene(live,side);
 live.sectionShelves=[0,0];
 assert.throws(()=>build(live),/Ниши/);
});
