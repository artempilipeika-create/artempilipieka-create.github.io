import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeHardware,installedCuts,drawerCamSeats} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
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

test('L returns keep a full drawer stroke at 90° without chasing narrow gaps or drilling the guide',()=>{
 for(const [article,family,side,rotation,system] of [
  ['112595','ball','left',0],['112650','soft','right',90],['71B3750','push','left',180],
  ['71B7550','ball','right',270],['112595','ball','left',90,'slimbox-inner'],
  ['112595','ball','right',180,'legrabox-inner-m'],['112595','ball','left',270,'aq-inner-88']]){
  for(const gap of [10,15,20,30]){
   const f={...design(article,side,bank(family,system,gap)),defaultSwingReturn:true};
   if(system)f.bottomFit='none';
   const {spec,built,drawer:d,items}=installed(f,rotation);
   const get=end=>items.find(p=>p.item_id==='qa:drawer-0-'+end);
   assert.deepEqual(built.drawerIssues,[]);
   assert.equal(d.hingeWarning,undefined);
   assert.deepEqual(d.cuts[side],[]);
   if(system){
    // With no floor the local fixed shelf occupies 100..118; leave 32 for the hinge.
    assert.equal(d.base,118);
    assert.equal(built.hingeLocations[0].y,68);
   }else{
    assert.equal(built.hingeLocations[0].y,built.hingeLocations[0].target);
    assert.equal(d.hingeAxes[side][0]+d.base,built.hingeLocations[0].y);
   }
   assert.equal(spec.drawerBanks[0].gap,gap);
   assert.equal(d[side==='left'?'spacerR':'spacerL'],0);
   const post=get('spacer-'+side),nose=get('spacer-'+side+'-nose');
   assert.equal(post.width,18);
   assert.equal(post.depth,d.rail.length+(family==='push'?4:0));
   assert.equal(nose.height,post.height);
   assert.equal(nose.blank_edge_code,'1111');
   assert.equal(d.mountWidth,564-nose.width);
   assert.equal(nose.depth,18);
   assert.equal(items.filter(p=>p.item_id.includes('-spacer-')).length,2);
   assert.equal(wardrobeHardware(items).filter(i=>i.aks_kind==='spacer').length,0);
   if(!system){
    const face=get('0-face');
    assert.equal(face.width,d.mountWidth-3);
    const depthAxis=rotation%180?'x':'z';
    assert.equal(nose[depthAxis],face[depthAxis]);
    const rails=wardrobeHardware(items).filter(i=>i.aks_kind==='rail'||i.aks_kind==='concealed');
    assert.equal(rails.filter(i=>[i.host_blank_id,i.other_host_id].includes(post.item_id)).length,3);
   }
   const points=d.returnFixings[side].points;
   const front=points.filter(p=>p.post&&!p.vertical);
   assert.deepEqual(front.map(p=>p.kind),['cam','dowel','cam','dowel']);
   assert.equal(front[1].fromBase-front[0].fromBase,32);
   assert.equal(front[3].fromBase-front[2].fromBase,-32);
   for(const p of front){
    assert.equal(p.fromFront,0);
    assert.equal(p.fromWall,nose.width-9);
    assert.ok(d.faces.every(face=>Math.abs(p.fromBase+d.base-face.railY)>30));
    if(nose.width<65)assert.ok(points.filter(q=>!q.post).every(q=>Math.abs(p.y-q.y)>=15));
   }
   assert.ok(points.every(p=>!p.vertical||p.post&&p.kind==='confirmat'));
   for(const level of [0,d.span]){
    const bolts=points.filter(p=>p.vertical&&p.fromBase===level);
    assert.equal(bolts.length,2);
    assert.ok(bolts.every(p=>p.fromWall===nose.width-9&&p.fromFront>=50&&p.fromFront<=post.depth-25));
    assert.ok(Math.abs(bolts[0].fromFront-bolts[1].fromFront)>=14);
   }
   assert.deepEqual(wardrobeSpec(spec),spec);
   checkTravel(items);
  }
 }
});

test('common two-door bank keeps both front strips inside the specified width and hides fasteners only where marked',()=>{
 const f={...newWardrobe(),...design('71B7550','left',bank('ball',null,20)),width:900,
  front:{swing:'pair',offset:90,hinges:{'door-left':{article:'71B7550',manual:true},'door-right':{article:'71B7550',manual:true}}}};
 f.assembly.visibleLeft=true;
 f.drawerBanks[0].swingReturn={left:60,right:60};
 const {built,items,drawer:d}=installed(f,90);
 assert.equal(built.width,900);
 assert.equal(d.mountWidth,744);assert.equal(d.faces[0].width,741);
 assert.equal(d.inset,76);assert.equal(d.rail.length,500);
 const joints=nativeCarcassJoints(items).filter(j=>j.joined_panel_id.includes('spacer-'));
 for(const [side,counts] of [['left',[4,4,4]],['right',[2,2,6]]]){
  const id='qa:drawer-0-spacer-'+side,post=items.find(p=>p.item_id===id),nose=items.find(p=>p.item_id===id+'-nose');
  const list=joints.filter(j=>j.joined_panel_id.startsWith(id));
  assert.deepEqual(['cam','dowel','confirmat'].map(kind=>list.filter(j=>j.joint_part===kind).length),counts);
  assert.equal(list.filter(j=>j.joined_panel_id===id&&j.host_blank_id===nose.item_id&&j.joint_part==='cam').length,2);
  assert.equal(list.filter(j=>j.joined_panel_id===id&&Math.abs(j.joint_roll_deg)===90&&j.joint_part==='confirmat').length,4);
  assert.equal(list.filter(j=>j.joined_panel_id===nose.item_id&&Math.abs(j.joint_roll_deg)===90).length,0);
  assert.equal(list.filter(j=>j.host_blank_id===nose.item_id&&j.joined_panel_id===id&&j.joint_part==='dowel').length,2);
  const wall=list.filter(j=>j.joined_panel_id===nose.item_id);
  assert.ok(wall.every(j=>j.host_blank_id==='qa:'+side));
  assert.deepEqual(wall.map(j=>j.joint_part),side==='left'?['cam','dowel','cam','dowel']:['confirmat','confirmat']);
  assert.equal(drawerCamSeats(post,items).length,2);
  assert.equal(drawerCamSeats(nose,items).length,side==='left'?2:0);
  assert.ok(list.every(j=>j.source_file&&j.source_sha256.length===64));
 }
 checkTravel(items);
 f.drawerBanks[0].swingReturn.left=65;
 assert.equal(installed(f).drawer.faces[0].width,736);
 f.drawerBanks[0].swingReturn.left=50;
 assert.throws(()=>wardrobeSpec(f),/Не хватает 10 мм/);
 f.drawerBanks[0].swingReturn.left=60;
 f.width=270;assert.throws(()=>wardrobeSpec(f),/после проставок/);
 f.width=900;f.depth=340;assert.throws(()=>wardrobeSpec(f),/не хватает .* глубины/);
});

test('returns follow physical supports, including meeting doors and a split drawer bay, without upgrading saved stacks',()=>{
 const f={...design('112644','left',bank('ball')),width:1000,sections:2,sectionShelves:[1,1],
  shelfLevels:[[{mode:'floor',mm:680}],[{mode:'floor',mm:680}]],
  front:{swing:'pair',offset:90,hinges:{'door-left':{article:'112644'},'door-right':{article:'112644'}}},
  drawerBanks:[bank('ball',null,3),bank('ball',null,3)]};
 const old=installed(f);
 assert.ok(!old.drawer.swingReturn);
 assert.ok(!old.items.some(i=>i.item_id.endsWith('-nose')));
 f.defaultSwingReturn=true;
 const onSides=()=>installed(f).built.drawerBanks.filter(Boolean).map(d=>[!!d.spacerL,!!d.spacerR]);
 assert.deepEqual(onSides(),[[false,true],[true,false]]);
 f.sections=1;f.sectionShelves.length=f.shelfLevels.length=1;
 f.drawerBanks[33]=f.drawerBanks.pop();
 f.nicheSplits=[{section:0,level:0,kind:'drawers',edge:'open'}];
 f.front.hinges={'door-left':{article:'112595'},'door-right':{article:'112595'}};
 assert.deepEqual(onSides(),[[true,false],[false,true]]);
 delete f.front;
 assert.deepEqual(onSides(),[[false,false],[false,false]]);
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
 const returns=installed({...design('71B7550','left',bank('ball',null,20)),defaultSwingReturn:true});
 const nose=check(returns.items,'-spacer-left-nose');
 assert.deepEqual([nose.blank.length,nose.blank.width,nose.blank.axis],[662,60,'front']);
 assert.deepEqual(check(returns.items,'-spacer-left').blank.spacer_cuts,[]);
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
