import test from 'node:test';
import assert from 'node:assert/strict';
import {reshapeDrawerBand,drawerBandLockChoice} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';

const bank=kind=>({kind,layout:'equal',gap:kind==='internal'?30:3,faces:Array.from({length:3},()=>({height:null}))});
function make(kind='internal'){
 const f={...newWardrobe(),sectionShelves:[1],height:2000,width:900,depth:600,drawerBanks:[bank(kind)],clearLayout:true,
  shelfLevels:[[{mode:'floor',mm:780}]],nicheSplits:[{kind:'drawers',section:0,level:0,edge:'open'}]};
 f.drawerBanks[33]=bank(kind);return f;
}
const edit=(fields,mode,level=0,index=1,column=0,keys)=>reshapeDrawerBand(fields,{section:0,level,index,column,mode},keys);

test('spanning a middle row from either side creates independent posts and real drilled shelves',()=>{
 for(const column of [0,1]){
  const f=make(),source=column?33:0;
  f.front={swing:'pair',offset:90};
  f.drawerBanks[source].railLength=400;
  f.drawerBanks[source].faces[1].box={height:115};
  const keys=new Map([['drawer-'+source+'-1-face','chosen'],['drawer-'+source+'-2-face','above'],['shelf-0-0','cover']]);
  const original=structuredClone(f);
  const result=edit(f,'wide',0,1,column,keys),{built,fields}=result;
  assert.deepEqual(f,original);
  assert.equal(result.keys.get('shelf-0-2'),'cover');
  assert.equal(result.keys.get('drawer-3-0-face'),'chosen');
  assert.equal(result.keys.get('drawer-'+(source+6)+'-0-face'),'above');
  assert.equal(built.drawerBanks.filter(Boolean).length,5);
  assert.equal(built.drawerBanks[3].rail.length,400);
  assert.equal(built.parts.find(p=>p.key==='drawer-3-0-side-left').item.height,115);
  assert.equal(built.parts.some(p=>p.key==='drawer-36-0-face'),false);
  assert.deepEqual(fields.nicheSplits.map(z=>z.level),[0,2]);
  assert.ok(built.drawerBanks[3].mountWidth>built.drawerBanks[0].mountWidth);
  assert.equal(built.drawerBanks[6].top,780);
  const items=built.items.map(i=>({...i,assistant_carcass:{spec:built.spec,group_id:'resize-drawer'}}));
  assert.equal(wardrobeHardware(items).filter(h=>h.aks_kind==='rail').length,10);
  const joints=nativeCarcassJoints(items);
  for(const n of [0,2])assert.ok(joints.some(j=>j.joined_panel_id.endsWith(':niche-0-'+n+'-divider')));
  const svg=wardrobeDrawing(built,'sections',0,f.front,null,{editor:true,dimensions:true,level:1,drawerDetail:true}).svg;
  assert.match(svg,/data-drawer-band="3"/);
 }
});

test('a reduced row can receive a copy or keep either half empty without changing adjacent rows',()=>{
 for(const kind of ['internal','external']){
  const f=make(kind),full=edit(f,'wide');
  for(const mode of ['pair','left','right']){
   const next=edit(full.fields,mode,1,0),b=buildCarcass(wardrobeSpec(next.fields));
   assert.equal(Boolean(b.drawerBanks[3]),mode!=='right');
   assert.equal(Boolean(b.drawerBanks[36]),mode!=='left');
   assert.equal(b.drawerBanks.filter(Boolean).length,mode==='pair'?6:5);
   assert.equal(b.drawerBanks[0].top,full.built.drawerBanks[0].top);
   assert.equal(b.drawerBanks[6].base,full.built.drawerBanks[6].base);
   const again=edit(next.fields,'wide',1,0,mode==='right'?1:0);
   assert.equal(again.built.drawerBanks[3].mountWidth,full.built.drawerBanks[3].mountWidth);
  }
 }
});

test('A selected drawer row can be freed while both remaining divider segments retain their lock',()=>{
 const f=make();f.nicheSplits[0].lockedRight=350;f.gapLocks=[[0,1]];
 const before=structuredClone(f);
 const plan=drawerBandLockChoice(f,{section:0,level:0,column:0,index:1,mode:'wide'});
 assert.deepEqual(f,before);
 assert.match(plan.choice.note,/350/);
 assert.deepEqual(plan.result.fields.nicheSplits.map(z=>z.lockedRight),[350,350]);
 assert.deepEqual(plan.result.fields.gapLocks,[[3]]);
 assert.equal(plan.result.built.drawerBanks[33].mountWidth,350);
 assert.equal(plan.result.built.drawerBanks[39].mountWidth,350);
});
test('rejected edits preserve custom widths, locked openings and machining',()=>{
 for(const change of [
  f=>{f.drawerBanks[0].faces[1].width=320;},
  f=>{f.gapLocks=[[0]];},
  f=>{f.nicheSplits[0].lockedRight=350;},
  f=>{f.machining={'niche-0-0-divider':[{kind:'groove'}]};},
  f=>{f.drawerBanks[33].faces.pop();}
 ]){
  const f=make();change(f);const before=structuredClone(f);
  assert.throws(()=>edit(f,'wide'));assert.deepEqual(f,before);
 }
});
