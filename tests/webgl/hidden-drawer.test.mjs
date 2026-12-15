import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {drawerStroke,clearanceSession} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';

function example(hiddenDrawer,opts={}){
 const f=kitchenFields('base-drawer-unit');
 f.workshop.drawers=2;
 const spec=kitchenSpec({...f,width:600,depth:510,height:720,handle:'none',hiddenDrawer,...opts});
 const built=buildCarcass(spec,{idPrefix:'k',metalMaterialId:'metal'});
 for(const item of built.items)item.assistant_carcass={group_id:'k',spec};
 return built;
}
const fronts=b=>b.items.filter(i=>i.item_id.endsWith('-face')).map(i=>[i.height,i.width,i.elevation_mm,i.z]);
const member=(b,k)=>b.items.find(i=>i.item_id==='k:drawer-0-'+k);

test('Two kitchen facades keep their seam, with a third drawer above either box',()=>{
 const seen=new Set();
 for(const behind of [0,1])for(const system of ['legrabox-inner-m','legrabox-inner-c','aq-inner-88','aq-inner-88-graphite','aq-inner-203','aq-inner-203-graphite']){
  const hidden={behind,system},b=example(hidden),bank=b.drawerBanks[0],host=member(b,behind+'-side-left');
  assert.equal(bank.faces.length,2);
  assert.deepEqual(fronts(b),fronts(example()));
  assert.equal(member(b,'2-face'),undefined);
  const floor=member(b,'2-bottom');
  assert.equal(floor.drawer_kit.system,system);
  assert.ok(host.elevation_mm+host.height+3<=floor.elevation_mm-bank.hidden.metal.kit.boards.bottom.y+.01);
  const fields=kitchenFields('base-drawer-unit',b.spec);
  assert.deepEqual(fields.hiddenDrawer,hidden);
  assert.deepEqual(kitchenSpec(fields).drawerBanks[0].hidden,hidden);
  delete fields.hiddenDrawer;
  assert.equal(kitchenSpec(fields).drawerBanks[0].hidden,undefined);
  const {rows,suppress}=nativeMetalDrawers(b.items,()=>({thickness:16}));
  assert.equal(rows.length,1);assert.equal(suppress.size,2);
  assert.ok(rows[0].hidden_drawer);
  assert.equal(rows[0].target.width,564);
  assert.equal(floor.depth,440);
  seen.add(rows[0].source_sha256);
 }
 assert.equal(seen.size,6);
});

test('Fit respects external hardware, Gola, dryers, the rear groove and changing depth',()=>{
 const hidden={behind:1,system:'legrabox-inner-m'};
 const opts={drawerSystems:['legrabox-c','legrabox-c'],depth:595,height:780};
 assert.deepEqual(fronts(example(hidden,opts)),fronts(example(null,opts)));
 assert.equal(example(hidden,opts).drawerBanks[0].hidden.metal.kit.length,550);
 assert.throws(()=>example({...hidden,system:'aq-inner-203'},opts),/не хватает \d+ мм/);
 assert.throws(()=>example(hidden,{lowerDryers:[null,'123456']}),/сушка/);
 assert.throws(()=>example({...hidden,system:'legrabox-c'}),/внутреннюю/);
 assert.throws(()=>example({...hidden,behind:2}),/два наружных/);
 assert.throws(()=>example(hidden,{depth:300}),/Не хватает/);
 const aq={behind:0,system:'aq-inner-88'};
 for(const handle of ['none','118124']){
  const c=example(aq,{depth:523,handle});
  assert.equal(c.drawerBanks[0].hidden.metal.kit.length,500);
  assert.deepEqual(fronts(c),fronts(example(null,{depth:523,handle})));
  assert.equal(example(aq,{depth:523,handle,backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:18}}).drawerBanks[0].hidden.metal.kit.length,450);
 }
});

test('Outer drawer opens first, stays out for the hidden tray, closes last, and never modifies export coordinates',()=>{
 const b=example({behind:1,system:'legrabox-inner-m'});
 const before=JSON.stringify(b.items),m=new WardrobeMotion();
 m.show('k');m.bindHidden(b.spec.drawerBanks[0].hidden);m.toggleDrawer('0-2');
 const hit=clearanceSession(b.items,null,null,m).drawer('0-2');m.limit=hit?.time??1;
 assert.equal(drawerStroke(b.items,'k','0-2'),450);
 const entries=new Map(b.items.map(i=>[i.item_id,{group:{position:{},rotation:{},children:[],userData:{}}}]));
 const dz=id=>Math.round(entries.get('k:drawer-0-'+id).group.position.z*1000-member(b,id).z);
 for(let t=0;t<=1500;t+=50){
  m.step(t);m.pose(entries,b.items);
  if(dz('2-bottom')>0)assert.equal(dz('1-face'),500);
  assert.equal(dz('0-face'),0);
 }
 assert.equal(dz('2-bottom'),450);
 m.close();
 for(let t=1600;t<=3100;t+=50){
  m.step(t);m.pose(entries,b.items);
  if(dz('2-bottom')>0)assert.equal(dz('1-face'),500);
 }
 assert.equal(dz('1-face'),0);assert.equal(dz('2-bottom'),0);
 assert.equal(JSON.stringify(b.items),before);
});
