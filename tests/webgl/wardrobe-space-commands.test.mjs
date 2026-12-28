import test from 'node:test';
import assert from 'node:assert/strict';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';
import {drawingKeys,drawingCommand,nicheBindings,nicheCommand} from '../../backend/v2/cabinet_assets/planner/wardrobe-commands.mjs';
import {mirrorShelfProcessing} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells-ui.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {cleanSpec} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';

test('custom part respects clear niche dimensions and survives design reload',()=>{
 const p={id:'a123456789',name:'Своя полка',axis:'horizontal',section:0,level:0,opening:0,left:50,floor:200,front:20,length:600,width:350};
 const base={width:1000,height:2200,depth:500,sections:1,sectionShelves:[1],back:false,thickness:18,nichePanels:[p]};
 const s=wardrobeSpec(base);
 const it=buildCarcass(s,{idPrefix:'q'}).items.find(i=>i.item_id==='q:custom-a123456789');
 assert.equal(it.width,600);assert.equal(it.depth,350);assert.deepEqual(cleanSpec(s).nichePanels,[p]);
 assert.throws(()=>buildCarcass(wardrobeSpec({...base,nichePanels:[{...p,length:1600}]}),{idPrefix:'q'}),/выходит/);
});
test('history groups nested changes and restores the requested step in one call',()=>{
 let scene={items:[]};let calls=0;
 const h=new History({snapshot:()=>({name:'qa',scene}),restore:v=>{scene=v.scene;calls++;}});
 h.run('A',()=>{scene.items.push(1);h.run('automatic',()=>scene.items.push(2));});
 h.run('B',()=>scene.items.push(3));
 assert.equal(h.undoStack.length,2);
 h.jump(0);assert.deepEqual(scene.items,[]);assert.equal(calls,1);
 h.jump(1);assert.deepEqual(scene.items,[1,2]);h.redo();assert.deepEqual(scene.items,[1,2,3]);
});
test('number eight extends custom number keys and hide uses the reassigned key',()=>{
 const keys=nicheBindings(['7','2','3','4','5','6','1']);
 assert.equal(nicheCommand({key:'8',code:'Numpad8'},keys),'custom');
 assert.equal(nicheCommand({key:'7',code:'Digit7'},keys),'shelf');
 const other=drawingKeys({...drawingKeys(),hide:'KeyQ'});
 assert.equal(drawingCommand({code:'KeyQ',shiftKey:true},other),'showAll');
 assert.equal(drawingCommand({code:'KeyQ',ctrlKey:true},other),undefined);
});
test('mirroring a shelf twice restores machining',()=>{
 const fields={machining:{abc:[{edge:'x0',start:2,end:7},{edge:'y0',start:50,end:90}]}};
 const original=structuredClone(fields);
 mirrorShelfProcessing(fields,'abc');
 assert.equal(fields.machining.abc[0].start,7);
 assert.equal(fields.machining.abc[1].edge,'y1');
 mirrorShelfProcessing(fields,'abc');assert.deepEqual(fields,original);
});
