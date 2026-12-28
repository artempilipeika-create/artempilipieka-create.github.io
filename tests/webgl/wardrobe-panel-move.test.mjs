import test from 'node:test';
import assert from 'node:assert/strict';
import {panelFrame,snapPanel,moveOptions,panelClearance,panelDragChoices} from '../../backend/v2/cabinet_assets/planner/wardrobe-panel-move.mjs';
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
test('Selection moves by one common vector within each niche, even when copying',()=>{
 const pair=[p,{...p,section:1,id:'c',floor:15}];
 const boxes=[v,{...v,width:480}];
 const options=panelDragChoices(pair,boxes,[...pair,neighbor],18,{dx:70,dy:160},()=>true);
 assert.equal(options[0].dx,30);
 assert.equal(Math.abs(options[0].dy-160),18);
 assert.ok(options.every(c=>c.dx<=30&&c.dy>=-15));
 const copy=panelDragChoices(pair,boxes,pair,18,{copy:true,dx:1,dy:0},()=>true);
 assert.equal(Math.abs(copy[0].dy),18);
 assert.deepEqual(panelDragChoices([{...p,positionLocked:true}],boxes,pair,18,{dx:2,dy:0},()=>true),[]);
 assert.deepEqual(panelDragChoices(pair,boxes,pair,18,{dx:1,dy:0},()=>false),[]);
});
test('Resize offers the nearest clear edge without moving the fixed corner or changing thickness',()=>{
 const q={...p,axis:'back',length:200,width:100};
 const near={...neighbor,left:330,length:120};
 const choose=(object,dx,dy)=>panelDragChoices([object],[v],[object,near],18,{size:true,dx,dy},()=>true);
 const results=choose(q,150,160);
 assert.ok(results.some(x=>x.dx===80&&x.dy===160));
 assert.ok(results.some(x=>x.dx===150&&x.dy===60));
 assert.ok(results.every(x=>x.dx<=80||x.dy<=60));
 assert.equal(choose(p,500,0)[0].dx,150);
 assert.equal(choose({...p,axis:'side',length:60},0,410)[0].dy,260);
 assert.equal(choose({...q,front:350},150,160)[0].dist,0);
 assert.ok(choose(q,-900,-700).every(o=>o.dx>=-199&&o.dy>=-99));
});
test('Opposite edges keep the far anchor, respect locks and stop at adjacent parts',()=>{
 const q={...p,axis:'back',length:200,width:100},fixed={...q,positionLocked:true};
 const near={...neighbor,left:5,length:15,floor:q.floor};
 const [left]=panelDragChoices([q],[v],[q,near],18,{size:true,edge:'left',dx:-75,dy:0},()=>true);
 assert.equal(left.dx,-30);
 adjustPanel(q,left.dx,0,true,'left');
 assert.equal(q.left,20);assert.equal(q.left+q.length,250);
 const [bottom]=panelDragChoices([q],[v],[q],18,{size:true,edge:'bottom',dx:0,dy:-200},()=>true);
 adjustPanel(q,0,bottom.dy,true,'bottom');
 assert.equal(q.floor,0);assert.equal(q.width,180);
 assert.throws(()=>adjustPanel(fixed,30,0,true,'left'),/зафиксировано/);
 assert.match(panelClearance(fixed,v,18,-20,0,true,'left'),/Слева 50 → 30 · справа 350 ·/);
});
