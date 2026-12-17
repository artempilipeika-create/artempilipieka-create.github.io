import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {setRowFront} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-ui.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {setFrontWidths,widthBands} from '../../backend/v2/cabinet_assets/planner/wardrobe-row-fronts.mjs';
import {doorHinges,nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';

import {backFit,backPieces,seamNails} from '../../backend/v2/cabinet_assets/planner/wardrobe-back.mjs';
import {alignmentChoices,alignedShelves,validateAlignment} from '../../backend/v2/cabinet_assets/planner/wardrobe-shelf-alignment.mjs';
import {resizeRowCabinet,alignWardrobes} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';

const cabinet=()=>({width:1100,height:2400,depth:577,thickness:18,back:true,sections:1,sectionShelves:[3],
 front:{swing:'pair',offset:90}});
function assembly(f,rotation=0){
 const spec=wardrobeSpec(structuredClone(f)),group_id='qa',position={x:1000,z:1000,rotation,elevation_mm:90};
 const b=buildCarcass(spec,{idPrefix:group_id});
 const items=placeCarcass(b,position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
 const panels=b.doors.map(d=>items.find(p=>p.item_id===group_id+':'+d.key));
 return {spec,items,panels,widths:panels.map(d=>d.width)};
}
test('1100 to 1200 refits supporting posts and preserves the fixed individual widths',()=>{
 for(const mode of ['triple','four']){
  const f=cabinet();setRowFront(f,mode);setFrontWidths(f,'equal');
  const current={fields:structuredClone(f)};
  resizeRowCabinet(current,1200);f.width=1200;
  assert.deepEqual(assembly(f).widths,mode==='triple'?[397,397,397]:[297,297,297,297]);
  assert.deepEqual(assembly(f).spec.dividerPositions,current.fields.dividerPositions);
  const keys=widthBands(f.front)[0].keys;
  setFrontWidths(f,'manual',Object.fromEntries(keys.slice(0,-1).map(k=>[k,310])));
  f.width=1100;
  assert.deepEqual(assembly(f).widths,mode==='triple'?[310,310,471]:[310,310,310,158]);
 }
});

test('row alignment uses the actual top and front plane and retains shelves',()=>{
 const first=cabinet(),second={...cabinet(),back:false,depth:484,height:2000,elevation:60};
 const row={cabinets:[{fields:first},{fields:second}]};
 alignWardrobes(row,0,'height');alignWardrobes(row,0,'depth');
 const f=row.cabinets[1].fields;
 assert.equal(f.height,2340);assert.equal(f.depth,580);
 assert.deepEqual(f.sectionShelves,[3]);assert.equal(first.depth,577);
});

test('split only on a real post with both parts fitting, correct rotation, HDF and nail notes',()=>{
 const f=cabinet();setRowFront(f,'four');
 assert.equal(backFit(f).full,true);assert.equal(backFit(f).options.length,0);
 f.width=2200;
 const {options,full}=backFit(f);assert.equal(full,false);assert.equal(options[0].axis,1100);
 assert.equal(backFit({...f,sections:1}).options.length,0);
 assert.equal(backFit(f,{length:2800,width:2070,grain:'length'}).options.length,0);
 assert.equal(backFit({...f,height:2900}).options.length,0);
 f.backDivider=0;
 const s=wardrobeSpec(f);
 const b=buildCarcass(s,{idPrefix:'qa',backMaterialId:'hdf'});
 const backs=b.parts.filter(p=>p.key.startsWith('back'));
 assert.deepEqual(backs.map(p=>[p.item.width,p.item.height,p.item.body_variant_id]),[[1099,2398,'hdf'],[1099,2398,'hdf']]);
 assert.equal(seamNails(s)[0].length,24);
 for(const p of backs){
  const row=blankNativeItem({...p.item,assistant_carcass:{spec:s,group_id:'qa'}},{name:'ХДФ',thickness:3});
  assert.equal(row.blank.edge_code,'0000');assert.match(row.production_note,/16181, 24 шт/);
 }
 assert.throws(()=>backPieces({...s,backDivider:1}),/стойк/);
 assert.throws(()=>backPieces({...s,backThickness:18}),/стойк/);
});

test('the nearest board can follow an existing shelf without moving locked or glass shelves',()=>{
 const f={...cabinet(),sections:2,sectionShelves:[3,4]};
 const unchanged=structuredClone(f);
 const proposal=alignmentChoices(f)[0];
 assert.equal(proposal.distance,119);
 const {fields,section,shelf}=alignedShelves(f,proposal);
 fields.front.division={scope:'all',below:'pair',above:'pair',section,shelf};
 validateAlignment(fields);
 const fitted=assembly(fields);
 assert.equal(fitted.panels.length,4);
 assert.ok(fitted.spec.shelfChoices.every(row=>row.includes('board/cam_dowel')));
 assert.deepEqual(f,unchanged);
 assert.equal(alignmentChoices({...f,gapLocks:[[0,1,2,3],[0,1,2,3,4]]}).length,0);
 assert.equal(alignmentChoices({...f,shelfChoices:[Array(3).fill('4/48846'),[]]}).length,0);
});

test('drawer collision reports the real bank, hardware clearance and shortage',()=>{
 const f={...cabinet(),width:600,height:800,depth:600,sectionShelves:[0],front:{swing:'left',offset:90},
  drawerBanks:[{kind:'internal',layout:'equal',gap:3,faces:Array.from({length:3},()=>({height:null}))}]};
 const b=buildCarcass(wardrobeSpec(f));
 const c=b.hingeConflicts[0];
 assert.equal(c.slot,0);assert.equal(c.gap,3);assert.ok(c.shift>0);
 assert.equal(c.shortage,Number((c.required-3).toFixed(3)));
 assert.match(b.drawerIssues[0],/Не хватает .* мм/);
});

test('equal and individual finished widths preserve gaps and use a real supporting post',()=>{
 for(const [mode,manual,expected] of [
  ['pair',[500],[500,594]],['triple',[300,344],[300,344,447]],['four',[220,274,290],[220,274,290,304]]
 ]){
  const f=cabinet();
  if(mode!=='pair')setRowFront(f,mode);
  const keys=widthBands(f.front)[0].keys;
  setFrontWidths(f,'manual',Object.fromEntries(manual.map((w,i)=>[keys[i],w])));
  const {widths,panels,items}=assembly(f,90);
  assert.deepEqual(widths,expected);
  assert.ok(panels.every(p=>nativeDoorHinges(p,items).length>0));
  if(mode==='four')assert.deepEqual(f.dividerPositions,[473]);
  setFrontWidths(f,'equal');
  const equal=assembly(f).widths;
  assert.ok(Math.max(...equal)-Math.min(...equal)<=.5);
  assert.equal(equal.reduce((a,b)=>a+b)+3*keys.length,1100);
  assert.equal(f.front.leafWidths,undefined);
 }
});
test('a shifted section, outer hinges and matching MONBLAN pulls use finished sizes',()=>{
 const f={...cabinet(),sections:2,sectionShelves:[3,3],dividerPositions:[473]};
 f.front.hinges={'door-left':{article:'112595'},'door-right':{article:'112595'}};
 assert.deepEqual(assembly(f).widths,[497,597]);
 setFrontWidths(f,'equal');
 assert.deepEqual(assembly(f).widths,[547,547]);
 assert.deepEqual(f.dividerPositions,[473]);
 f.front.handles={'door-left':{article:'92253',edge:'right',from:'center',offset:50,inset:50},
   'door-right':{article:'92253',edge:'left',from:'center',offset:50,inset:50}};
 setFrontWidths(f,'manual',{'door-left':500});
 assert.deepEqual(assembly(f).widths,[500,593]);
 assert.throws(()=>setFrontWidths(f,'manual',{'door-left':490}),/600/);
});
test('two independent bands follow a fixed shelf, with mixed counts and open bays',()=>{
 const f=cabinet(),d=f.front.division={scope:'all',shelf:1,section:0,below:'pair',above:'pair'};
 setFrontWidths(f,'manual',{'door-upper-left':500,'door-lower-left':590});
 const first=assembly(f);
 assert.deepEqual(first.widths,[590,504,500,594]);
 assert.equal(first.spec.shelfChoices[0][1],'board/cam_dowel');
 d.shelf=0;
 const moved=assembly(f);
 assert.deepEqual(moved.widths,first.widths);
 assert.ok(moved.panels[0].height<first.panels[0].height);
 assert.equal(moved.panels[2].elevation_mm-moved.panels[0].elevation_mm-moved.panels[0].height,3);
 setFrontWidths(f,'sections');
 d.above='left';assert.throws(()=>assembly(f),/600/);
 f.width=600;
 for(const [above,below,expected] of [['left','right',2],['left','pair',3],['pair','right',3],['open','pair',2],['left','open',1]]){
  Object.assign(d,{above,below});assert.equal(assembly(f).panels.length,expected);
 }
});
test('switching a saved 2+2 assembly to four leaves keeps its fixed shelves without opposing drills',()=>{
 const f=cabinet();
 f.front.division={scope:'all',shelf:1,section:0,below:'pair',above:'pair'};
 f.joints={top:'confirmat',bottom:'confirmat'};
 const reopened=structuredClone(assembly(f).spec);
 setRowFront(reopened,'four');
 for(const rotation of [0,90,180,270]){
  const {items}=assembly(reopened,rotation);
  const hardware=nativeCarcassJoints(items).filter(h=>h.host_blank_id==='qa:divider-0'&&h.joined_panel_id.includes(':shelf-'));
  assert.equal(hardware.length,8);
  assert.equal(new Set(hardware.map(h=>h.position.y)).size,1);
  for(const a of hardware)for(const b of hardware)if(a.rotation!==b.rotation)
   assert.ok(Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z)>=16);
 }
});
test('same-row hinge heights follow shelves on both sides in 3D and BAZIS for AKS and Blum',()=>{
 for(const article of ['112595','71B3550'])for(const rotation of [0,90,180,270]){
  const f={...cabinet(),sections:2,sectionShelves:[3,4]};
  f.front.hinges={'door-left':{article},'door-right':{article}};
  const {panels,items}=assembly(f,rotation);
  const axes=panels.map(p=>{
   const ys=doorHinges(p,items).map(h=>h.position.y);
   assert.deepEqual([...new Set(nativeDoorHinges(p,items).map(h=>h.position.y))],ys);
   for(const shelf of items.filter(it=>it.item_id.startsWith('qa:shelf-')))
    for(const y of ys)assert.ok(y<=shelf.elevation_mm-32||y>=shelf.elevation_mm+shelf.height+32);
   return ys;
  });
  assert.deepEqual(axes[0],axes[1]);
 }
});
