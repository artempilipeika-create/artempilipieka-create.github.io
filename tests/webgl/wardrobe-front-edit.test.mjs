import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {resizeSections,setSectionShelfCount} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {frontAxis,adjustedFront,positionedFront,splitSelectedFront,frontSplitOptions,coveredFront,frontRegions} from '../../backend/v2/cabinet_assets/planner/wardrobe-front-edit.mjs';
import {grainAxis} from '../../backend/v2/cabinet_assets/planner/part-grain.mjs';
import {shiftedFrontSeam,setDoorShelf,profileMargins,facadeSequence,facadeLabels} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-ui.mjs';
import {doorAnchorIndex} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-layout.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const basic=()=>({...newWardrobe(),width:580,height:2100,depth:600,front:{swing:'left',offset:90}});
test('front steps follow the layout, keep drawer handles and skip only unnecessary pages',()=>{
 const f=basic();
 assert.deepEqual(facadeSequence({}),['layout']);
 assert.deepEqual(facadeSequence(f).map(p=>facadeLabels[p]),['Схема','Размеры','Тип фасада','Петли и открывание','Ручки']);
 const front={swing:'pair',offset:90,hinges:{'door-left':{push:true}}};
 assert.ok(facadeSequence({front}).includes('handles'));
 front.hinges['door-right']={push:{kind:'aks'}};
 assert.deepEqual(facadeSequence({front}),['layout','sizes','type','opening']);
 const drawerBanks=[{faces:[{}]}];
 assert.ok(facadeSequence({front,drawerBanks}).includes('handles'));
 assert.deepEqual(facadeSequence({drawerBanks}),['layout','type','handles']);
 const division={above:'pair',below:'pair',scope:'all',shelf:0,section:0};
 const hinges=Object.fromEntries(['lower-left','lower-right','upper-left','upper-right'].map(k=>['door-'+k,{push:true}]));
 assert.equal(facadeSequence({front:{...front,division,hinges}}).at(-1),'opening');
 delete hinges['door-upper-right'];
 assert.equal(facadeSequence({front:{...front,division,hinges}}).at(-1),'handles');
});
const split=(f,key,axis)=>splitSelectedFront(f,build(f),key,axis).fields;
const move=(f,y)=>positionedFront(f,build(f),y);
const svg=(f,door)=>wardrobeDrawing(build(f),'fronts',0,f.front,null,{editor:true,door}).svg;
const pair=()=>({...basic(),width:900,front:{swing:'pair',offset:90,
 reveals:{'door-left':{right:4,top:2,bottom:3}},handles:{'door-left':{edge:'right',from:'center',offset:0,article:'116550',inset:50}}}});
test('A free seam snaps to all aligned supports, moving only their neighbouring openings',()=>{
 const f={...basic(),width:800,height:2190,sections:2,sectionShelves:[3,3],front:{swing:'pair',offset:90}};
 const free=split(f,'door-left','rows'),base=build(free);
 const linked=adjustedFront(free,base,1090),before=build(linked);
 assert.equal(linked.front.division.axisMm,undefined);
 assert.equal(linked.front.division.shelf,1);
 assert.equal(before.doors[0].height,1092);
 const next=adjustedFront(linked,before,903),after=build(next);
 assert.deepEqual(after.doors.map(d=>d.height),[900,900,1284,1284]);
 for(const {key,item} of before.parts.filter(p=>p.key.startsWith('shelf-'))){
  const updated=after.parts.find(p=>p.key===key).item;
  assert.equal(updated.elevation_mm,item.elevation_mm-(key.endsWith('-1')?192:0));
 }
 assert.equal(adjustedFront(linked,before,1091,{free:true}).front.division.axisMm,1091);
 assert.equal(adjustedFront(free,base,1082).front.division.axisMm,1082);
 assert.equal(adjustedFront(free,base,1082,{drag:true,tolerance:20}).front.division.shelf,1);
 assert.throws(()=>adjustedFront({...linked,gapLocks:[[],[1]]},before,903),/фиксацию/);
 assert.equal(linked.shelfLevels,undefined);
 assert.doesNotMatch(wardrobeDrawing(after,'fronts',0,next.front,null,{editFronts:false}).svg,/data-front-(height-)?seam|data-door-shelf-pick/);
 assert.match(svg(next,'door-lower-left'),/data-front-height-seam="903"/);
});
test('Dragging a linked seam picks the nearest shared board without resizing locked openings',()=>{
 const f={...basic(),width:800,height:2200,sections:2,sectionShelves:[3,3],gapLocks:[[1],[1]],
  front:{swing:'pair',offset:90,division:{scope:'all',above:'pair',below:'pair',section:0,shelf:1}}};
 const before=structuredClone(f),base=build(f);
 const levels=b=>b.parts.filter(p=>p.key.startsWith('shelf-')).map(p=>p.item.elevation_mm);
 const upper=adjustedFront(f,base,1500.5,{drag:true});
 assert.equal(frontAxis(build(upper).spec),1646);
 assert.deepEqual(build(upper).doors.map(d=>d.height),[1643,1643,551,551]);
 assert.deepEqual([0,1].map(i=>doorAnchorIndex(upper,i)),[2,2]);
 const lower=adjustedFront(upper,build(upper),-50,{drag:true});
 assert.deepEqual(build(lower).doors.map(d=>d.height),[552,552,1642,1642]);
 for(const d of [lower,upper]){
  assert.deepEqual(levels(build(d)),levels(base));
  assert.deepEqual(d.gapLocks,f.gapLocks);
  assert.equal(d.shelfLevels,undefined);
 }
 assert.equal(adjustedFront(f,base,1444.5,{drag:true,free:true}).front.division.axisMm,1444.5);
 assert.deepEqual(f,before);
});
test('Board orientation follows a split, does not rotate dimensions, and applies to selected drawer fronts',()=>{
 const f=basic();f.front.leafGrain={'door-left':'width'};
 const divided=split(f,'door-left','horizontal');
 const before=build(divided);
 assert.deepEqual(before.parts.filter(p=>p.key.startsWith('door-')).map(p=>grainAxis(p.item)),['x','x']);
 divided.front.leafGrain['door-upper-left']='length';
 const after=build(divided);
 assert.deepEqual(after.parts.filter(p=>p.key.startsWith('door-')).map(p=>grainAxis(p.item)),['x','y']);
 assert.deepEqual(before.doors,after.doors);
 const drawers=build({...newWardrobe(),width:600,sectionShelves:[1],drawerBanks:[
  {kind:'external',layout:'equal',gap:3,faces:[{height:null,grain:'width'},{height:null},{height:null}]}]});
 assert.deepEqual(drawers.parts.filter(p=>p.key.endsWith('-face')).map(p=>grainAxis(p.item)),['x','y','y']);
});
test('Select, split twice and independently move the horizontal and vertical joints',()=>{
 const f=basic(),original=structuredClone(f);
 assert.match(svg(f,'door-left'),/data-front-cut="horizontal"/);
 let a=split(f,'door-left','horizontal');
 assert.deepEqual(f,original);
 assert.match(svg(a,'door-lower-left'),/data-front-height-seam="1050"/);
 a=move(a,1000.5);
 assert.deepEqual(build(a).doors.map(d=>d.height),[997.5,1096.5]);
 a=split(a,'door-upper-left','vertical');
 a=shiftedFrontSeam(a,build(a),'door-upper-left',20);
 a=move(a,1070.5);
 assert.deepEqual(build(a).doors.map(d=>[d.width,d.height]),[[577,1067.5],[307,1026.5],[267,1026.5]]);
 assert.deepEqual(a.sectionShelves,[0]);assert.equal(doorAnchorIndex(a,0),-1);
 assert.throws(()=>move(a,1050.2),/0,5/);
 assert.throws(()=>move(a,65));
 assert.equal(frontAxis(a),1070.5);
});
test('Detach, edit shelves without an implicit support, reattach and retain all authored settings',()=>{
 const f={...basic(),sectionShelves:[2]};
 f.front.division={scope:'all',section:0,shelf:1,above:'left',below:'right'};
 assert.equal(doorAnchorIndex(f,0),1);
 const spec=wardrobeSpec(f),axis=frontAxis(spec);
 assert.match(spec.shelfChoices[0][1],/confirmat|cam_dowel/);
 const free=move(f,axis);
 assert.deepEqual(build(f).doors,build(free).doors);
 assert.equal(doorAnchorIndex(free,0),-1);
 assert.equal(free.shelfChoices,undefined);
 setSectionShelfCount(free,0,1);
 assert.equal(frontAxis(free),axis);
 const ui={fields:free,form:{querySelector(){return null;}},changed(){},output:{},render(){}};
 setDoorShelf(ui,'0:0');
 assert.equal(doorAnchorIndex(ui.fields,0),0);assert.equal(ui.fields.front.division.axisMm,undefined);
 assert.ok(frontAxis(wardrobeSpec(ui.fields))<axis);
 resizeSections(free,2);
 assert.deepEqual(free.sectionShelves,[1,0]);
});
test('A partial split keeps the partner, both set-backs, two handles and the original source material',()=>{
 const f=pair(),old=build(f),inputKeys=new Map([['door-left','old:left'],['door-right','old:right']]);
 const {fields,sourceKeys}=splitSelectedFront(f,old,'door-left','horizontal',inputKeys);
 assert.equal(sourceKeys.get('door-upper-left'),'old:left');
 assert.equal(sourceKeys.get('door-lower-left'),'old:left');
 assert.equal(inputKeys.size,2);
 const a=move(fields,960.5);
 const next=build(a);
 for(const field of ['key','side','left','width','bottom','height'])assert.equal(next.doors[2][field],old.doors[1][field]);
 const partner=b=>b.parts.find(p=>p.key==='door-right').item;
 assert.deepEqual(partner(next),partner(old));
 assert.equal(next.doors[0].bottom,3);assert.equal(next.doors[1].height+next.doors[1].bottom,2098);
 assert.equal(next.doors[1].width,444.5);
 assert.deepEqual(a.front.handles['door-upper-left'],f.front.handles['door-left']);
 assert.notEqual(a.front.handles['door-upper-left'],a.front.handles['door-lower-left']);
});
test('Preserve individual gaps in both directions and block an incompatible machining operation',()=>{
 let f=split(pair(),'door-left','rows');
 f.front.reveals['door-lower-left'].top=3;
 f.front.reveals['door-upper-left'].bottom=4;
 const next=move(shiftedFrontSeam(f,build(f),'door-lower-left',12),1000.5);
 const [ll,lr,ul]=build(next).doors;
 assert.equal(ul.bottom-ll.height-ll.bottom,7);
 assert.equal(lr.left-ll.left-ll.width,5.5);
 const before=basic();before.machining={'door-left':[{kind:'reserved'}]};
 assert.throws(()=>splitSelectedFront(before,build(basic()),'door-left','horizontal'),/обработка/);
 assert.deepEqual(frontSplitOptions({...before,kitchenModel:'base'},'door-left'),[]);
});
test('A selected rectangular niche or a group of outer sections uses the real hinge support',()=>{
 const f={...basic(),sections:3,sectionShelves:[2,2,2],width:870};delete f.front;
 const zones=frontRegions(f,'right');
 const fields=coveredFront(f,'right',zones[2]);
 const leaf=build(fields).doors[0];
 assert.equal(leaf.left,578.5);assert.equal(leaf.bottom,704.5);assert.equal(leaf.height,691);
 assert.equal(build(coveredFront(f,'right',zones.at(-1))).doors[0].width,574);
 assert.throws(()=>coveredFront(f,'left',{span:650,low:300,high:1300}));
 assert.throws(()=>coveredFront(f,'left',{span:500,low:300,high:2200}));
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(fields)},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id}).next;
 if(process.env.MF_FRONT_TEST_OUTPUT)writeFileSync(process.env.MF_FRONT_TEST_OUTPUT+'.niche',JSON.stringify({schema_version:2,room:state.room,items:state.items}));
});
test('Two edge margins install a cut RP or a TW 06 notch and keep factory drilling',()=>{
 const f=basic(),leaf=build(f).doors[0];
 const rp={article:'RP 01 × 60 A25',edge:'right',from:'center',offset:0,inset:50};
 const cut=profileMargins(leaf,rp,35,42);
 assert.deepEqual(cut.install,{kind:'cut',length:2020,end:22,step:250});
 assert.equal(cut.offset,35);
 assert.equal(profileMargins(leaf,cut,0,0,'outer').install.length,2097);
 assert.equal(profileMargins(leaf,cut,1018.5,1018.5,'standard').install,undefined);
 assert.equal(rp.install,undefined);
 const tw={article:'TW 06 A26',edge:'bottom',install:{kind:'outer'}};
 const notch=profileMargins(leaf,tw,35,42);
 assert.deepEqual(notch.install,{kind:'inner',length:500,offset:35});
 assert.deepEqual(profileMargins(leaf,notch,0,0,'outer'),tw);
 assert.throws(()=>profileMargins(leaf,tw,550,40));
 for(const h of [cut,notch]){f.front.handles={[leaf.key]:h};build(f);}
});
for(const rotation of [0,90,180,270])test('Save, reopen and edit a split front at '+rotation,()=>{
 let f=move(split(basic(),'door-left','horizontal'),1070.5);
 f=split(f,'door-upper-left','vertical');
 f=shiftedFrontSeam(f,build(f),'door-upper-left',20);
 f.front.leafGrain={'door-lower-left':'width','door-upper-left':'length'};
 const spec=wardrobeSpec(f);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}}).next;
 const get=k=>state.items.find(i=>i.item_id.endsWith(':'+k));
 adapter.select(get('door-upper-left').item_id);
 const current=selectedCarcass(adapter);assert.deepEqual(current.metadata.spec.front,spec.front);
 assert.equal(get('door-lower-left').height,1067.5);
 if(process.env.MF_FRONT_TEST_OUTPUT&&rotation===90)writeFileSync(process.env.MF_FRONT_TEST_OUTPUT,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:wardrobeSpec(move({...f,front:current.metadata.spec.front},970.5))},{}).next;
 assert.equal(get('door-lower-left').height,967.5);
 assert.equal(get('door-lower-left').blank_grain.axis,'width');
 assert.equal(get('door-upper-left').blank_grain.axis,'length');
 assert.equal(get('door-upper-right').height,1126.5);
});
