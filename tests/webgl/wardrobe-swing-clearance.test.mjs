import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeHardware,installedCuts} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {clearanceSession,drawerStroke} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';

function bank(family,system,gap=30){
 return {kind:'internal',layout:'equal',gap,
  faces:Array.from({length:3},()=>({height:null,...(system?{system}:{})})),
  ...(family==='ball'?{}:{railFamily:'concealed',opening:family})};
}
function design(article,hand,drawer){
 return {width:600,height:1800,depth:600,thickness:18,sections:1,sectionShelves:[1],back:true,clearLayout:true,
  shelfLevels:[[{mode:'floor',mm:680}]],front:{swing:hand,offset:90,hinges:{['door-'+hand]:{article,manual:true}}},drawerBanks:[drawer]};
}
function installed(f,rotation=0){
 const spec=wardrobeSpec(f),group_id='qa',built=buildCarcass(spec,{idPrefix:group_id});
 const position={x:850,z:320,elevation_mm:140,rotation};
 const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{spec,group_id,position}}));
 return {spec,built,drawer:built.drawerBanks[0],items};
}
function checkTravel(items){
 const factory=new MeshFactory({items,material:()=>null,room:{height:3000}},()=>{});
 const entries=new Map(items.map(p=>[p.item_id,{group:factory.buildBlank(p)}]));
 try{
  const motion=new WardrobeMotion();motion.show('qa');
  const session=clearanceSession(items,entries,null,motion);
  const doors=items.filter(it=>it.item_id.startsWith('qa:door-'));
  for(const d of doors){
   assert.deepEqual(session.swing(d,0,90),{degrees:90,contact:null});
   motion.setDegrees(d.item_id,90);
  }
  for(const i of [0,1,2]){
   assert.ok(drawerStroke(items,'qa','0-'+i)>0);
   assert.equal(session.drawer('0-'+i),null);
  }
 }finally{
  for(const {group} of entries.values())factory.release(group);
  factory.dispose();
 }
}

test('selected overlay and inset fittings drive actual layers, rail supports and full stroke on both hands',()=>{
 for(const [article,family,side,pad,rotation,gap=30] of [
  ['112595','ball','left',18,0],['112650','soft','right',36,90],['71B3750','push','left',36,180],
  ['71B3550','soft','right',18,270],['71B7550','ball','right',18,90],
  ['112595','ball','left',36,180,3],['71B7550','ball','right',72,90,3]]){
  const f=design(article,side,bank(family,null,gap)),original=structuredClone(f);
  const {built,items,drawer:d}=installed(f,rotation);
  assert.deepEqual(f,original);assert.deepEqual(built.drawerIssues,[]);
  assert.equal(d.mountWidth,564-pad);
  assert.equal(d.faces[0].width,564-pad-3);
  assert.equal(d.faces[2].y+d.faces[2].height,650);
  assert.ok(d.hingeAxes[side].length);
  for(const y of d.hingeAxes[side])
   assert.ok(d.faces.some((face,i)=>i&&d.base+y<face.y&&d.base+y>d.faces[i-1].y+d.faces[i-1].height));
  const layers=items.filter(it=>it.item_id.includes('-spacer-'));
  assert.equal(layers.length,pad/18);
  const drawing=wardrobeDrawing(built,'sections').svg;
  assert.equal(drawing.match(/data-spacer=/g)?.length,pad/18);
  assert.ok(drawing.includes(' · '+pad+' мм</title>'));
  const hw=wardrobeHardware(items);
  for(const layer of layers){
   assert.equal(layer.width,18);assert.equal(layer.depth,d.rail.length);
   const fast=hw.filter(h=>h.aks_kind==='spacer'&&h.host_blank_id===layer.item_id);
   assert.equal(fast.length,6);
   assert.ok(fast.every(h=>items.some(i=>i.item_id===h.joined_panel_id)));
   const blank=blankNativeItem(layer,{name:'ЛДСП',thickness:18},items).blank;
   assert.deepEqual(blank.spacer_cuts,installedCuts(layer,items));
  }
  checkTravel(items);
 }
});

test('an axis in the reveal below the shelf uses the second available drawer gap on either side',()=>{
 const f={...design('112595','left',bank('ball')),width:900,overallWidth:900,overallHeight:2200,
  surround:{left:{kind:'filler',width:100,start:'plinth',heightMode:'assembly',bottom:0,split:'auto'},cap:{height:80}},
  feet:{article:'86502',front:70,rear:60},sections:2,sectionShelves:[3,3],
  shelfLevels:[[{mode:'floor',mm:680},null,null],[{mode:'floor',mm:680},null,null]],
  front:{swing:'pair',offset:90},drawerBanks:[bank('ball'),bank('soft')]};
 const {built,items}=installed(f);
 assert.equal(built.spec.width,800);
 assert.deepEqual(built.drawerIssues,[]);
 for(const [slot,side] of ['left','right'].entries()){
  const b=built.drawerBanks[slot];
  assert.equal(b.hingeWarning,undefined);
  assert.equal(b.hingeAxes[side].length,2);
  for(const [i,axis] of b.hingeAxes[side].entries()){
   assert.ok(b.base+axis>b.faces[i].y+b.faces[i].height&&b.base+axis<b.faces[i+1].y);
  }
 }
 checkTravel(items);
});

test('changing runner, gap or hinge recomputes both sides of a divider and discards stale allowances',()=>{
 const f={...design('112644','left',bank('ball')),width:1000,sections:2,sectionShelves:[1,1],
  shelfLevels:[[{mode:'floor',mm:680}],[{mode:'floor',mm:680}]],
  front:{swing:'pair',offset:90,hinges:{'door-left':{article:'112644'},'door-right':{article:'112644'}}},
  drawerBanks:[bank('ball',null,3),bank('ball',null,3)]};
 const one=structuredClone(f);
 for(const row of one.shelfLevels)row[0].mm=300;
 for(const row of one.drawerBanks)row.faces.length=1;
 const ball=installed(one);assert.equal(ball.drawer.spacerR,18);
 for(const row of one.drawerBanks){row.railFamily='concealed';row.opening='soft';}
 const prime=installed(one);
 assert.equal(prime.drawer.spacerR,36);assert.equal(prime.drawer.mountWidth,ball.drawer.mountWidth-18);
 const a=installed(f);
 const next=structuredClone(a.spec);
 for(const b of next.drawerBanks){b.railFamily='concealed';b.opening='soft';}
 const b=installed(next);assert.equal(b.drawer.spacerR,36);assert.equal(b.built.drawerBanks[1].spacerL,36);
 assert.ok(b.built.drawerBanks.some(row=>row.hingeWarning?.includes('между шуфлядами')));
 const wall=wardrobeHardware(b.items).filter(h=>h.aks_kind==='spacer'&&h.joined_panel_id==='qa:divider-0');
 assert.equal(wall.length,12);
 assert.equal(new Set(wall.map(h=>h.position.y)).size,6);
 for(const row of next.drawerBanks)row.gap=30;
 const c=installed(next);assert.equal(c.drawer.spacerR,18);
 assert.equal(c.drawer.mountWidth,b.drawer.mountWidth+18);
 assert.ok(!c.items.some(it=>it.item_id.includes('-layer-')));
 for(const h of Object.values(next.front.hinges))h.article='71B3650';
 const d=installed(next);
 for(const [i,side] of ['right','left'].entries())assert.ok(d.built.drawerBanks[i].hingeAxes[side].length);
 const narrow={...design('112650','left',bank('push')),width:280};
 assert.throws(()=>wardrobeSpec(narrow),/после проставок.*226 мм/);
 const plain=structuredClone(b.spec);delete plain.front;
 const open=installed(plain);assert.ok(!open.items.some(it=>it.item_id.includes('-spacer-')));
});

test('a metal cassette uses the native runner and moving envelope even without wooden drawer sides',()=>{
 for(const system of ['slimbox-inner','legrabox-inner-m','aq-inner-88']){
  const {built,items,drawer:d}=installed(design('112595','left',bank('ball',system)),90);
  assert.deepEqual(built.drawerIssues,[]);
  assert.equal(d.spacerL,36);assert.equal(d.spacerR,0);
  assert.equal(nativeMetalDrawers(items,()=>({name:'ЛДСП',thickness:16})).rows.length,3);
  checkTravel(items);
 }
});

test('both BAZIS entry points accept notched spacer layers and a narrow plinth next to a floor side',()=>{
 const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8').replaceAll('\r\n','\n');
 const src=read('backend/v2/cabinet_assets/planner/bazis-drawers-import.js');
 assert.equal(src,read('tools/bazis_import/Martin_Forest_Import_v9_9_8_BLANKS.js'));
 // Run the real importer through donor, contour, dimension and material checks.
 // Stop at the first access to the desktop model.
 const ready=Symbol('validated'),ctx=vm.createContext({walkPanels(){throw ready;}});
 const donors=src.match(/^const BLANK_DONORS=.*$/m)[0];
 vm.runInContext(donors+'\n'+src.slice(src.indexOf('function resizeAndPlaceBlank('),src.indexOf('function placeGlassShelf(')),ctx);
 function check(items,ending){
  const panel=items.find(it=>it.item_id.endsWith(ending));
  const row=blankNativeItem(panel,{name:'ЛДСП',thickness:18},items);
  assert.throws(()=>ctx.resizeAndPlaceBlank({},row,[]),e=>e===ready);
  return row;
 }
 const inset=installed({...design('112650','left',bank('soft')),depth:385});
 const layer=check(inset.items,'-spacer-left-layer-2');
 assert.equal(layer.blank.spacer_cuts.length,2);
 assert.throws(()=>ctx.resizeAndPlaceBlank({},{...layer,blank_item_id:'qa:left'},[]),/контур проставки/);
 const fit=installed({width:800,overallWidth:800,overallHeight:2100,depth:600,thickness:18,sections:1,sectionShelves:[0],
  back:true,feet:{article:'86502',front:70,rear:60,right:'side'},
  surround:{right:{kind:'end',depth:100,projection:20,start:'plinth',heightMode:'assembly',bottom:0,split:'auto'}}});
 const toe=check(fit.items,':plinth-right');
 assert.equal(toe.blank.length,18);
 assert.throws(()=>ctx.resizeAndPlaceBlank({},{...toe,blank_item_id:'qa:bottom'},[]),/параметры заготовки/);
});
