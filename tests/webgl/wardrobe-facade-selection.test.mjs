import test from 'node:test';
import assert from 'node:assert/strict';
import {selectFace,selectedFaces,selectedPullDraft,handleAxes,pairFor,pullSetting,applyPullOverride} from '../../backend/v2/cabinet_assets/planner/handle-groups.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {baseWardrobeDoors,drawerFacades} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-layout.mjs';
import {handleMeasureText,reverseSingleLeaf,shiftedFrontSeam} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-ui.mjs';
import {nativeDoorHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
const fields=()=>({...newWardrobe(),width:980,height:2200,front:{swing:'pair',offset:90}});
function installed(f){
 const spec=wardrobeSpec(f),built=buildCarcass(spec,{idPrefix:'qa'});
 const items=built.items.map(i=>({...i,assistant_carcass:{spec,group_id:'qa'}}));
 return {built,handles:nativeDoorHardware(items).filter(h=>h.wardrobe_handle)};
}

test('individual choices stay local until the explicit mirror action, with independent installed parts',()=>{
 const f=fields(),leaves=baseWardrobeDoors(wardrobeSpec(f)),[left,right]=leaves;
 const handle=pullSetting(left,'11723',920);
 applyPullOverride(f,left,null,handle);
 assert.deepEqual(Object.keys(f.front.handles),[left.key]);
 assert.equal(installed(f).handles.length,1);
 const paired=selectedPullDraft(f,left,[pairFor(leaves,left)],'mirror');
 assert.equal(paired.front.handles[right.key].edge,'left');
 assert.equal(paired.front.handles[left.key].edge,'right');
 assert.equal(f.front.handles[right.key],undefined);
 assert.deepEqual(installed(paired).handles.map(h=>h.position.y),[920,920]);
 const ui={};selectFace(ui,left.key);selectFace(ui,right.key,true);
 assert.deepEqual(selectedFaces(ui,leaves,right),leaves);
 const svg=wardrobeDrawing(installed(paired).built,'fronts',0,paired.front,null,{door:ui.selectedDoor,doors:ui.selectedDoors}).svg;
 assert.match(svg,/#dcecfb/);assert.match(svg,/data-pull-axis/);
 selectFace(ui,right.key,true);
 assert.deepEqual(ui.selectedDoors,[left.key]);
});

test('axis alignment uses installed pitch, rejects impossible cross-door shifts and leaves source settings intact',()=>{
 const f=fields(),rows=baseWardrobeDoors(wardrobeSpec(f)),[left,right]=rows;
 f.front.handles={[left.key]:pullSetting(left,'11723',915),[right.key]:pullSetting(right,'11723',1120)};
 const before=structuredClone(f);
 const horizontal=selectedPullDraft(f,left,rows,'horizontal');
 assert.deepEqual(installed(horizontal).handles.map(h=>h.position.y),[915,915]);
 assert.throws(()=>selectedPullDraft(f,left,rows,'vertical'),/край|отступ/);
 assert.deepEqual(f,before);
 const h=f.front.handles[left.key],position=handleAxes(f,left,h);
 assert.equal(position.holes.length,2);
 assert.equal((position.holes[0].y+position.holes[1].y)/2,position.y);
 assert.match(handleMeasureText(f,left,h),/915 мм/);
});

test('manual handle placement on selected drawers can be aligned vertically without overwriting the remaining face',()=>{
 const f={...newWardrobe(),width:600,sectionShelves:[1],drawerBanks:[
  {kind:'external',layout:'equal',gap:3,faces:[{height:null},{height:null},{height:null}]}]};
 const {built}=installed(f),rows=drawerFacades(built.spec,built.drawerBanks);
 const [a,b,c]=rows;
 f.drawerBanks[0].faces[0].handle={...pullSetting(a,'11723'),from:'start',offset:80};
 f.drawerBanks[0].faces[1].handle=pullSetting(b,'11723');
 const next=selectedPullDraft(f,a,[a,b],'vertical'),faces=next.drawerBanks[0].faces;
 assert.equal(faces[c.index].handle,undefined);
 assert.equal(handleAxes(next,a,faces[0].handle).axis,handleAxes(next,b,faces[1].handle).axis);
 assert.equal(installed(next).handles.length,2);
 const all=selectedPullDraft(next,b,rows,'copy');
 assert.equal(installed(all).handles.length,3);
 assert.notEqual(all.drawerBanks[0].faces[0].handle,all.drawerBanks[0].faces[1].handle);
});

test('changing the hand of a single door preserves its individual hardware, locked axis and shifts its automatic spacer',()=>{
 const f={...newWardrobe(),width:580,sectionShelves:[1],height:1800,depth:600,
  drawerBanks:[{kind:'internal',layout:'equal',gap:20,faces:[{height:null},{height:null}]}],
  front:{swing:'left',offset:90,hinges:{'door-left':{article:'112595',manual:true,lockedAxes:[90]}},
  handles:{'door-left':{article:'11723',edge:'right',from:'center',offset:0,inset:50}}}};
 const before=installed(f);
 assert.ok(before.built.drawerBanks[0].spacerL);
 reverseSingleLeaf(f,'right',577);
 const after=installed(f);
 assert.equal(after.built.drawerBanks[0].spacerL,0);
 assert.ok(after.built.drawerBanks[0].spacerR);
 assert.equal(after.built.hingeLocations[0].fromBottom,90);
 assert.equal(after.handles[0].edge,'left');
 assert.deepEqual(Object.keys(f.front.handles),['door-right']);
});

test('dragging a seam changes only its neighbours, preserves the reveal and rejects excessive widths',()=>{
 const f=fields(),{built}=installed(f),[a,b]=built.doors;
 const result=shiftedFrontSeam(f,built,a.key,12.5);
 const [left,right]=installed(result).built.doors;
 assert.equal(left.width,a.width+12.5);assert.equal(right.width,b.width-12.5);
 assert.equal(right.left-left.left-left.width,b.left-a.left-a.width);
 assert.equal(f.front.widthMode,undefined);
 assert.throws(()=>shiftedFrontSeam(f,built,a.key,200));
 assert.match(wardrobeDrawing(built,'fronts',0,f.front,null,{door:a.key}).svg,/data-front-seam/);
});

test('a short TW 06 has its own draggable outline and mirrored offset, without changing its cut length',()=>{
 const f=fields(),leaves=baseWardrobeDoors(wardrobeSpec(f)),[left,right]=leaves;
 const handle={article:'TW 06 A26',edge:'bottom',install:{kind:'inner',length:200,offset:50}};
 f.front.handles={[left.key]:handle};
 const paired=selectedPullDraft(f,left,[right],'mirror');
 assert.equal(paired.front.handles[right.key].install.offset,right.width-250);
 assert.equal(paired.front.handles[right.key].install.length,200);
 assert.match(wardrobeDrawing(installed(paired).built,'fronts').svg,/data-drag-handle="door-left"/);
 assert.equal(handle.install.offset,50);
});
