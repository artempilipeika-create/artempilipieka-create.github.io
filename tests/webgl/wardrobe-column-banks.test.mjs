import test from 'node:test';
import assert from 'node:assert/strict';
import {removeSheetDrawer,moveSheetRow,drawerDock,setSheetFixing,widenSheetRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';
import {restoreDrawer} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawer-return.mjs';
import {insertShelves,deleteShelf} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {bankCell,relocateBank,liftBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {nicheSlot,levelOf,bankColumn,sectionOf,bankPage,bankLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {sectionWidths,columnWidths,openingSlot} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
function example(coupe=false){
 const f={...newWardrobe(),width:1036,height:2200,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
 nicheSplits:[{kind:'shelves',section:0,level:0,leftWidth:300,columns:[{gaps:[440,460,null]},{gaps:[480,null]}]}]};
 if(coupe)f.coupeMS161=msDefault();
 return {fields:f,output:{},changed(){},sourceKeys:new Map()};
}
function add(ui,opening,column=0,count=1){
 ui.output.textContent='';
 installBank(ui,0,0,null,false,'internal',{count,column,opening});
 if(ui.output.textContent)throw Error(ui.output.textContent);
 const slot=openingSlot(ui.fields,0,0,column,opening);
 return ui.fields.drawerBanks[slot];
}
function stacked(coupe=false){
 const ui=example(coupe);
 ui.fields.partFits={'shelf-niche-0-0-0-0':{shelfFixing:'confirmat_dowel'},'shelf-niche-0-0-0-1':{shelfFixing:'cam_dowel'}};
 const lower=add(ui,0);
 lower.railLength=350;lower.gap=23;
 const upper=add(ui,1,0,2);
 upper.railLength=400;
 return ui;
}
const cell=(opening,column=0)=>({section:0,level:0,column,opening});

test('each historical address stays unique on every additional page',()=>{
 const ids=new Set();
 for(let source=0;source<bankLimit;source+=bankPage)for(let s=0;s<4;s++)for(let l=0;l<=10;l++)for(let c=0;c<20;c++){
  const id=nicheSlot(s,l,c,source);
  assert.deepEqual([sectionOf(id),levelOf(id),bankColumn(id)],[s,l,c]);
  ids.add(id);
 }
 assert.equal(ids.size,bankLimit);
 assert.equal(Math.max(...ids),bankLimit-1);
});

for(const coupe of [false,true])test('independent drawers, shared shelf and save/reopen, coupe='+coupe,()=>{
 const f=stacked(coupe).fields;
 const original=structuredClone(f.drawerBanks[0]);
 const s=wardrobeSpec(f),z=s.nicheSplits[0];
 assert.deepEqual(columnWidths(z,sectionWidths(s)[0]),[300,682]);
 assert.equal(s.drawerBanks[0].coverFixing,'confirmat_dowel');
 assert.equal(s.drawerBanks[880].coverFixing,'cam_dowel');
 assert.deepEqual(z.columns[0].choices,['board/confirmat_dowel','board/cam_dowel']);
 const saved=JSON.parse(JSON.stringify(f));
 const built=checkedBank(saved);
 assert.equal(built.drawerBanks[0].top+18,built.drawerBanks[880].base);
 assert.equal(built.drawerBanks[880].mountWidth,300);
 assert.deepEqual(bankCell(saved,880),cell(1));
 assert.equal(drawerDock(saved,0,0,'move'),null);
 assert.throws(()=>liftBank(saved,0,120),/соседнюю полку/i);
 assert.throws(()=>relocateBank(saved,880,cell(0)),/уже есть/);
 const keys=new Map([['drawer-0-0-face','oak'],['drawer-880-0-face','ash'],['drawer-880-1-face','walnut']]);
 const fixed=setSheetFixing(saved,cell(1),'confirmat',keys);
 assert.equal(fixed.fields.drawerBanks[880].coverFixing,'confirmat');
 assert.deepEqual(fixed.fields.drawerBanks[0],original);
 const a=removeSheetDrawer(fixed.fields,880,0,fixed.keys);
 assert.equal(a.keys.get('drawer-880-0-face'),'walnut');
 assert.deepEqual(a.fields.drawerBanks[0],original);
 const b=removeSheetDrawer(a.fields,880,0,a.keys);
 assert.deepEqual(b.fields.drawerBanks,[original]);
 assert.deepEqual([...b.keys],[['drawer-0-0-face','oak']]);
 assert.equal(b.fields.nicheSplits[0].columns[0].choices[0],'board/confirmat_dowel');
 const d=removeSheetDrawer(saved,0,0,keys);
 assert.equal(openingSlot(d.fields,0,0,0,1),880);
 assert.equal(d.keys.get('drawer-880-1-face'),'walnut');
 assert.deepEqual(d.fields.drawerBanks[880],saved.drawerBanks[880]);
 const next={...example(coupe),fields:d.fields};add(next,0);
 assert.equal(openingSlot(next.fields,0,0,0,0),0);
 assert.deepEqual(next.fields.drawerBanks[880],saved.drawerBanks[880]);
});

test('move and copy individual rows across a shelf without losing face settings',()=>{
 const ui=example();add(ui,0,0,2);
 const keys=new Map([['drawer-0-0-face','oak'],['drawer-0-1-face','walnut']]);
 const a=moveSheetRow(ui.fields,0,1,cell(1),keys);
 assert.equal(a.keys.get('drawer-0-0-face'),'oak');
 assert.equal(a.keys.get('drawer-880-0-face'),'walnut');
 const b=relocateBank(a.fields,880,cell(2),a.keys,true);
 assert.equal(b.keys.get('drawer-1760-0-face'),'walnut');
 assert.deepEqual(b.fields.drawerBanks.filter(Boolean).map(b=>b.columnOpening),[0,1,2]);
 assert.throws(()=>relocateBank(b.fields,0,cell(1)),/уже есть/);
 assert.equal(b.fields.nicheSplits[0].columns[0].gaps.length,4);
});

test('inserting and removing a shelf below two banks preserves their addresses',()=>{
 const ui=example();
 ui.fields.nicheSplits[0].columns[0].gaps=[440,460,410,null];
 add(ui,1);add(ui,2);
 const f=ui.fields;
 insertShelves(f,cell(0),1,180);
 assert.deepEqual(f.drawerBanks.filter(Boolean).map(b=>b.columnOpening),[2,3]);
 checkedBank(f);
 deleteShelf(f,cell(0));
 assert.deepEqual(f.drawerBanks.filter(Boolean).map(b=>b.columnOpening),[1,2]);
 checkedBank(f);
 assert.throws(()=>deleteShelf(f,cell(2)),/блок/);
 const copy=structuredClone(f);
 copy.drawerBanks[880].columnOpening=1;
 assert.throws(()=>checkedBank(copy),/проём/);
});

test('only the selected drawer crosses the post and each face returns to its own opening',()=>{
 for(const slot of [0,880]){
  const ui=example(),f=ui.fields;
  f.nicheSplits[0].columns[1].gaps=[null];
  f.partFits={'shelf-niche-0-0-0-0':{shelfFixing:'confirmat_dowel'},'shelf-niche-0-0-0-1':{shelfFixing:'cam_dowel'}};
  add(ui,0).railLength=350;add(ui,1).railLength=400;
  const keys=new Map([['drawer-0-0-face','oak'],['drawer-880-0-face','walnut']]);
  const wide=widenSheetRow(ui.fields,slot,0,1,keys);
  const to=wide.fields.drawerReturns[0].slot;
  assert.equal(wide.fields.drawerBanks[to].railLength,slot===0?350:400);
  assert.equal(wide.keys.get('drawer-'+to+'-0-face'),keys.get('drawer-'+slot+'-0-face'));
  const back=restoreDrawer(JSON.parse(JSON.stringify(wide.fields)),to,0,wide.keys);
  assert.deepEqual(back.keys,keys);
  assert.deepEqual(back.fields.drawerBanks.filter(Boolean).map(b=>[b.columnOpening,b.railLength,b.coverFixing]),
   [[0,350,'confirmat_dowel'],[1,400,'cam_dowel']]);
 }
});
