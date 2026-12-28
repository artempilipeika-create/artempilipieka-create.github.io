import test from 'node:test';
import assert from 'node:assert/strict';
import {copyPanels,pastePanels,removePanels,adjustPanel} from '../../backend/v2/cabinet_assets/planner/wardrobe-custom-commands.mjs';
import {editingCommand,editKeys,commandKey} from '../../backend/v2/cabinet_assets/planner/wardrobe-commands.mjs';
import {openingBounds,collectStops,closestStop,suggestedAdjustments} from '../../backend/v2/cabinet_assets/planner/wardrobe-move-guides.mjs';
import {enteredDistance,quantize} from '../../backend/v2/cabinet_assets/planner/drawing-precision.mjs';
import {heightLimits,cellGeometry} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';

const detail={id:'a123456789',name:'Своя полка',axis:'horizontal',section:0,level:0,opening:0,left:50,floor:200,front:20,length:600,width:350};
const fresh=()=>({width:1000,height:2200,depth:500,sections:1,sectionShelves:[1],back:false,thickness:18,nichePanels:[{...detail}]});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'q'});
test('drawing edit commands use physical codes and reject duplicate assignments or modified keystrokes',()=>{
 const keys=editKeys({...editKeys(),paste:'F4',remove:'Shift+F8'});
 assert.equal(editingCommand({code:'F4'},keys),'paste');
 assert.equal(editingCommand({code:'KeyV',ctrlKey:true},keys),undefined);
 assert.equal(editingCommand({code:'KeyC',key:'с',ctrlKey:true},keys),'copy');
 assert.equal(editingCommand({code:'F8',shiftKey:true},keys),'remove');
 assert.equal(editingCommand({code:'F8',shiftKey:true,altKey:true},keys),undefined);
 assert.equal(editingCommand({code:'F4',defaultPrevented:true},keys),undefined);
 assert.deepEqual(editKeys({...keys,undo:'F4'}),editKeys());
 assert.equal(commandKey('copy',keys),'Ctrl+C');
});
test('decimal steps and directed offsets apply only to compatible drawing dimensions',()=>{
 assert.equal(quantize(12.54,.1,.1),12.5);
 assert.equal(quantize(12.54,.5,.1),12.5);
 assert.equal(quantize(12.54,.1),13);
 assert.equal(enteredDistance('1,5',-1,true),-1.5);
 assert.equal(enteredDistance('+2.7',-1,true),2.7);
 assert.equal(enteredDistance('1.55',1,true),null);
 assert.equal(enteredDistance('1.5',-1),null);
});
test('copied panels get unique keys and independent processing, removal does not change originals',()=>{
 const f=fresh(),id=detail.id,k='custom-'+id;
 for(const name of ['lighting','cutouts','partFits','machining'])f[name]={[k]:[{value:70}]};
 const rows=copyPanels(f,[id]);
 const [added]=pastePanels(f,rows);
 assert.notEqual(added,id);assert.equal(f.nichePanels[1].floor,228);
 for(const name of ['lighting','cutouts','partFits','machining']){
  const data=f[name]['custom-'+added];
  assert.deepEqual(data,f[name][k]);data[0].value=10;assert.equal(f[name][k][0].value,70);
 }
 removePanels(f,[added]);
 assert.equal(f.nichePanels.length,1);assert.deepEqual(Object.keys(f.machining),[k]);
});
test('panel drag, corner resize and paste are limited by the actual niche and collision checks',()=>{
 const f=fresh(),rows=copyPanels(f,[detail.id]);
 pastePanels(f,rows,{section:0,level:1,opening:0});
 assert.equal(f.nichePanels[1].floor,detail.floor);
 assert.doesNotThrow(()=>build(f));
 const copy=f.nichePanels[1];
 adjustPanel(copy,30,-100,false);assert.equal(copy.floor,100);assert.equal(copy.left,80);
 adjustPanel(copy,100,60,true);assert.equal(copy.length,700);assert.equal(copy.width,350);
 assert.doesNotThrow(()=>build(f));
 adjustPanel(copy,400,0,true);assert.throws(()=>build(f),/выходит/);
 const overlapped=fresh();
 pastePanels(overlapped,rows,null,[0,5]);assert.throws(()=>build(overlapped),/пересекает/);
 const side={...detail,axis:'side'};adjustPanel(side,30,40,true);assert.equal(side.length,640);
 const back={...detail,axis:'back'};adjustPanel(back,30,40,true);assert.equal(back.width,390);
});
test('drawing offers only feasible integer stops and capped adjustments for both axes',()=>{
 const f=fresh(),cell={section:0,level:0,opening:0};
 for(const width of [false,true]){
  if(width){delete f.nichePanels;f.sectionShelves=[1,1];f.sections=2;}
  const geometry=width?cellGeometry(f,cell):heightLimits(f,cell);
  const bounds=openingBounds(f,cell,geometry,width);
  assert.ok(bounds.low<0&&bounds.high>0&&!bounds.locked);
  const points=collectStops(build(f),cell,geometry,width,bounds);
  assert.ok(points.length>0);
  assert.ok(points.every(p=>Number.isInteger(p.delta)&&p.delta>=bounds.low&&p.delta<=bounds.high));
  assert.equal(closestStop(points,points[0].delta+.2,.5),points[0]);
  assert.equal(closestStop(points,99999,20),undefined);
  assert.equal(suggestedAdjustments(bounds,99999)[0],bounds.high);
  assert.deepEqual(suggestedAdjustments({...bounds,locked:true},99999),[]);
 }
});
