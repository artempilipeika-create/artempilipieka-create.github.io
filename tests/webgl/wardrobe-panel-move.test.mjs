import test from 'node:test';
import assert from 'node:assert/strict';
import {panelFrame,snapPanel,moveOptions,panelClearance} from '../../backend/v2/cabinet_assets/planner/wardrobe-panel-move.mjs';
import {adjustPanel} from '../../backend/v2/cabinet_assets/planner/wardrobe-custom-commands.mjs';
const p={id:'a',axis:'horizontal',section:0,level:0,left:50,floor:80,front:12,width:300,length:400};
const v={width:600,height:400};
const neighbor={...p,id:'b',floor:240};
test('Panel placement respects the visible footprint of each orientation and locks',()=>{
 assert.deepEqual(panelFrame({...p,axis:'side'},18),{x:50,y:80,w:18,h:400,z:12,d:300});
 assert.deepEqual(panelFrame({...p,axis:'back'},18),{x:50,y:80,w:400,h:300,z:12,d:18});
 const locked={...p,positionLocked:true};
 assert.throws(()=>adjustPanel(locked,20,10,false),/зафиксировано/);
 assert.equal(locked.floor,p.floor);
 adjustPanel(locked,20,0,true);assert.equal(locked.length,420);
});
test('Custom parts can align with a niche centre, edges, other panels and even gaps',()=>{
 assert.deepEqual(snapPanel(p,18,v,[],48,108,5),{dx:50,dy:111});
 assert.deepEqual(snapPanel(p,18,v,[neighbor],-49,139,5),{dx:-50,dy:142});
 assert.deepEqual(snapPanel(p,18,v,[neighbor],0,30,5),{dx:0,dy:31});
 assert.deepEqual(snapPanel(p,18,v,[{...neighbor,section:1}],0,30,5),{dx:0,dy:30});
 assert.match(panelClearance(p,v,18,0,30,false),/снизу 80 → 110 · сверху 302 → 272/);
});
test('A conflict only offers moves verified against a complete candidate wardrobe',()=>{
 const rows=moveOptions(p,18,v,[neighbor],5,158,c=>c.floor>=240);
 assert.equal(rows[0].floor,258);assert.equal(rows[0].left,55);
 assert.ok(rows.every(o=>o.floor>=258&&o.floor<=382&&o.left+400<=600));
 assert.deepEqual(moveOptions(p,18,v,[neighbor],0,160,()=>false),[]);
 const rear={...neighbor,front:350};
 const [back]=moveOptions(p,18,v,[rear],1000,160,()=>true);
 assert.equal(back.floor,240);assert.equal(back.left,200);
});
