import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {defaultFitting,nativeFittings,fittingTransfer,fittingCatalogue,travelCheck,planFitting} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {fittingPlacement,fittingSupport} from '../../backend/v2/cabinet_assets/planner/wardrobe-fitting-motion.mjs';
import {sameRodCell,rodRoom,newRod,nativeRods} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {bridgeTarget,freeSlots} from '../../backend/v2/cabinet_assets/planner/wardrobe-hardware-bays.mjs';
import {movedRod} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods-ui.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';

const col=(n=0)=>({gaps:Array(n+1).fill(null)});
const base=()=>({...newWardrobe(),width:2000,height:2100,depth:600,sectionShelves:[0],
 nicheSplits:[{section:0,level:0,kind:'shelves',columns:[col(),col()],branches:[
  {id:0,column:0,opening:0,columns:[col(1),col()],fixing:'cam_dowel'},
  {id:1,parent:0,column:0,opening:1,columns:[col(),col()],fixing:'cam_dowel'}]}]});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const root={section:0,level:0,column:0,opening:0},cell={...root,nested:100};
test('real inner walls, shelves and rods are tracked at two nesting depths',()=>{
 const f=base(),small={...cell,nested:102};
 const room=rodRoom(f,small);
 assert.equal(room.lhs,'left');assert.equal(room.rhs,'niche-0-0-101-divider');
 f.rods=[newRod(small,room)];
 f.fittings=[defaultFitting('113750-top',cell),defaultFitting('113750-side',{...cell,nested:101})];
 const b=build(f),[top,side]=b.fittings;
 assert.equal(top.host,'shelf-niche-0-0-100-0');
 assert.equal(side.host,'niche-0-0-100-divider');
 assert.equal(fittingSupport(top,b.parts,b.spec).length,1);
 assert.equal(fittingSupport(side,b.parts,b.spec).length,2);
 const metadata={spec:b.spec,group_id:'p'};
 const items=b.items.map(i=>({...i,assistant_carcass:metadata}));
 assert.equal(nativeFittings(items)[0].host_blank_id,'p:shelf-niche-0-0-100-0');
 assert.equal(nativeRods(items)[0].span_mm,room.width);
 const svg=wardrobeDrawing(b,'sections',0,null,null,{editor:true,hardwareMode:true,level:0,column:0,hardwareBridge:cell}).svg;
 assert.match(svg,/data-bridge-slot="nested-100"/);
 assert.match(svg,/data-bridge-slot="nested-102"/);
 assert.deepEqual(bridgeTarget({section:'0',niche:'0',column:'0',bridgeSlot:'nested-100',opening:'0'}),cell);
});
test('reject occupied parent cells and unsafe changes while allowing moves between independent slots',()=>{
 const f=base(),other={...cell,nested:101},r=newRod(cell,rodRoom(f,cell));
 assert.deepEqual(freeSlots(f.nicheSplits[0]).map(x=>x.nested),[undefined,100,101,102,103]);
 assert.equal(sameRodCell(cell,other),false);
 for(const invalid of [root,{...cell,opening:1},{...cell,column:1},{...cell,nested:112}])
  assert.throws(()=>rodRoom(f,invalid));
 f.rods=[r];
 const moved=movedRod(f,r,other,450);
 assert.equal(moved.nested,101);
 assert.equal(build({...f,rods:[moved]}).rods[0].y,450);
 assert.equal(movedRod(f,r,{...root,column:1},450).nested,undefined);
 f.fittings=[defaultFitting('113750-side',other)];
 const plan=fittingPlacement(f,f.fittings[0],{...root,column:1});
 assert.equal(plan.item.nested,undefined);
 const before=JSON.stringify(f);
 assert.throws(()=>editPartition(f,{section:0,level:0,branch:{add:true,parent:0,column:0,opening:0}}));
 assert.equal(JSON.stringify(f),before);
});
test('a checked stroke is carried over when a card is dropped, then copied to another slot',()=>{
 const f=base(),variant=Object.keys(fittingCatalogue).find(k=>fittingCatalogue[k].category==='hangers'&&fittingCatalogue[k].mount==='top');
 f.fittings=fittingTransfer(f,{variant,travelMm:335},cell,'add').fittings;
 const first=f.fittings[0],target={...cell,nested:101};
 assert.equal(first.travelMm,335);
 const next=fittingPlacement(f,first,target,{copy:true});
 assert.equal(next.item.nested,101);
 assert.equal(next.item.travelMm,335);
 assert.notEqual(next.item.id,first.id);
 assert.ok(travelCheck(planFitting(f,first),[],[],150).warnings.length);
 const r=newRod(cell,rodRoom(f,cell));f.rods=[r];delete f.fittings;
 const copy=movedRod(f,{...r,id:crypto.randomUUID()},target,480);
 assert.equal(build({...f,rods:[r,copy]}).rods.length,2);
 assert.equal(f.rods[0].nested,100);
});
