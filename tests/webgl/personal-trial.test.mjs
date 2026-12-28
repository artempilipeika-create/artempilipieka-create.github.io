import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {hardwareCard,placementProblem,freePosition,packCards,unpackCards} from '../../backend/v2/cabinet_assets/planner/personal-hardware.mjs';
import {trialBox,trialLayout,placeLayout,measuredStroke} from '../../backend/v2/cabinet_assets/planner/personal-trial.mjs';
import {privateOverlay} from '../../backend/v2/cabinet_assets/planner/personal-overlay.mjs';
import {rodRoom} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {rodCatalogue} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {rodLightRuns} from '../../backend/v2/cabinet_assets/planner/wardrobe-lighting.mjs';
import {fittingCatalogue,defaultFitting,nativeFittings} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';

const data={category:'shoes',name:'Обувница',maker:'Мастерская',article:'F1',finish:'Антрацит',
 width:260,height:190,depth:415,price:25.13,currency:'BYN',rule:'perWidth',step:400,
 minWidth:300,maxWidth:1050,maxHeight:750,travelMm:350,drilling:'Описание',
 fragment:{name:'example.fr3d',data:btoa('QA inert placeholder')}};
const niche={width:900,height:740,depth:520,clearance:350},card=hardwareCard(data);
const boxes=[{card,x:25,y:10,z:30},{card,x:290,y:12,z:50}];
const cards=[{id:'one',revision:1,card}];
test('Local layouts store only references and offsets. Copy and mirror are validated atomically',()=>{
 const plan=trialLayout('Проём',boxes,cards,niche);
 assert.deepEqual(Object.keys(plan.refs[0]),['id','revision','x','y','z']);
 assert.ok(!JSON.stringify(plan).includes('drilling'));
 assert.deepEqual(placeLayout(plan,cards,niche).boxes,boxes);
 assert.deepEqual(placeLayout(plan,cards,{...niche,width:1000},[],true).boxes.map(b=>b.x),[715,450]);
 assert.throws(()=>placeLayout(plan,[],niche),/архиве/);
 assert.throws(()=>placeLayout(plan,cards,{...niche,width:500}),/границу/);
 assert.throws(()=>placeLayout(plan,cards,niche,boxes),/месте/);
 assert.deepEqual(placeLayout(plan,[{...cards[0],revision:2}],niche).changed,['F1']);
 assert.throws(()=>trialLayout(' ',boxes,cards,niche));
 assert.equal(boxes.length,2);
});
test('Stroke survives backups and reserves the actual swept interval on each side',()=>{
 assert.equal(unpackCards(packCards(cards))[0].travelMm,350);
 for(const travelMm of [0,3001,25.5,'100'])assert.throws(()=>hardwareCard({...data,travelMm}));
 const front={x:0,y:0,z:0,card:hardwareCard({...data,depth:50,travelMm:null})};
 const behind={...front,z:100,card:hardwareCard({...data,depth:50,travelMm:51})};
 assert.match(placementProblem(behind.card,niche,behind,[front]),/мешает/);
 assert.match(placementProblem(front.card,niche,front,[behind]),/перекроет/);
 assert.equal(placementProblem(behind.card,niche,{...behind,z:101},[front]),'');
 assert.equal(placementProblem(front.card,niche,freePosition(front.card,niche,[behind]),[behind]),'');
 const r=measuredStroke(boxes[0],{clearance:100},()=>({travel:350,stroke:350}));
 assert.equal(r.travel,130);assert.match(r.obstacle,/запас/);
});
test('Personal outlines and door sweep remain outside cabinet, purchases and native fittings',()=>{
 const f={...newWardrobe(),width:800,overallWidth:800,overallHeight:2200,front:{swing:'pair',offset:90},depth:600,sectionShelves:[0]};
 const built=buildCarcass(wardrobeSpec(f),{idPrefix:'qa'}),position={x:0,z:0,elevation_mm:0,rotation:0};
 const meta={name:'Модуль',group_id:'qa',spec:built.spec,position};
 const items=placeCarcass(built,position).map(it=>({...it,assistant_carcass:meta}));
 const room=rodRoom(built.spec,{section:0,level:0});
 const preview={scene:new THREE.Scene(),adapter:{items},invalidate(){}};
 const ui={app:{bridge:{userId:()=>'qa'}},previewBuilt:built,livePreview:preview};
 const context={isConnected:true,open:true},before=structuredClone(items);
 const trial=privateOverlay(ui,room,context);
 trial.paint(boxes,0,100);
 assert.equal(preview.privateOverlay.group.children.length,2);
 const [lo,hi]=trialBox(room,boxes[0]);
 const top=items.find(it=>it.item_id==='qa:top');
 assert.equal(preview.privateOverlay.group.children[0].position.z,(top.z+(lo[2]+hi[2])/2+100)*.001);
 trial.angle=0;assert.ok(trial.test(boxes[0],350).contact);
 trial.angle=90;assert.equal(trial.test(boxes[0],350).travel,350);
 assert.deepEqual(nativeFittings(items),[]);
 assert.deepEqual(items,before);
 context.open=false;trial.paint(boxes,0);
 assert.equal(preview.scene.children.length,0);
});
test('A measured stroke never changes a verified native installation',()=>{
 const variant=Object.keys(fittingCatalogue).find(k=>fittingCatalogue[k].category==='hangers'&&fittingCatalogue[k].mount==='top');
 const fitting=defaultFitting(variant,{section:0,level:0});
 const release=fit=>{
  const f={...newWardrobe(),width:800,overallWidth:800,overallHeight:2200,depth:600,sectionShelves:[0],fittings:[fit]};
  const b=buildCarcass(wardrobeSpec(f),{idPrefix:'qa'}),position={x:0,z:0,elevation_mm:0,rotation:0};
  const meta={name:'Модуль',group_id:'qa',spec:b.spec,position};
  return nativeFittings(placeCarcass(b,position).map(it=>({...it,assistant_carcass:meta})));
 };
 const rows=release({...fitting,travelMm:350});
 assert.ok(rows.length);assert.equal('travelMm' in rows[0],false);
 assert.deepEqual(rows,release(fitting));
 assert.throws(()=>release({...fitting,variant:'private-F1'}));
 assert.throws(()=>release({...fitting,source_file:'own.fr3d'}),/производство/);
});
test('FAME verifies its actual support and original source before native placement',()=>{
 const variant='113675-top',p=fittingCatalogue[variant];
 const f={...newWardrobe(),width:1400,overallWidth:1400,overallHeight:2200,depth:600,sectionShelves:[0],
  fittings:[defaultFitting(variant,{section:0,level:0})]};
 const b=buildCarcass(wardrobeSpec(f),{idPrefix:'qa'}),position={x:850,z:100,elevation_mm:0,rotation:90};
 const meta={name:'Модуль',group_id:'qa',spec:b.spec,position};
 const items=placeCarcass(b,position).map(it=>({...it,assistant_carcass:meta}));
 assert.equal(nativeFittings(items)[0].source_sha256,p.sha);
 const original=p.sha;
 try{p.sha='0'.repeat(64);assert.throws(()=>nativeFittings(items),/производство/);}
 finally{p.sha=original;}
 const top=items.find(i=>i.item_id==='qa:top');
 assert.throws(()=>nativeFittings(items.map(it=>it===top?{...it,width:250}:it)),/опоры/);
});
test('Upper rods use the actual opening span and declared lighting even when the main section is dark',()=>{
 const rod={id:'axis-1',level:0,section:0,offset:90,anchor:'top',article:'72536'};
 const f={...newWardrobe(),width:1000,height:1900,depth:580,clearLayout:true,
  surround:{upper:{height:540,divider:false,leaves:2,side:'left',opening:'swing',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050},
  rods:[rod],sharedSides:true,postOffsets:[500]}}};
 const runs=()=>rodLightRuns(buildCarcass(wardrobeSpec(f),{idPrefix:'qa'}));
 assert.deepEqual(runs(),[]);
 const p=rodCatalogue[rod.article];
 try{
  p.lightSystem='lira-1708';p.lightAllowance=10;rod.circuit='g2';
  f.lightKit={control:'touch',circuits:{g2:{control:'external'}}};
  assert.deepEqual(runs(),[{label:'Антресоль · штанга AKS 72536 · секция 1',system:'lira-1708',length:462,circuit:'g2'}]);
  assert.equal(wardrobeSpec(f).lightKit.circuits.g2.control,'external');
  f.surround.upper.postOffsets=[480];
  assert.equal(runs()[0].length,442);
 }finally{delete p.lightSystem;delete p.lightAllowance;}
});
