import test from 'node:test';
import assert from 'node:assert/strict';
import {editingCommand,drawingCommand} from '../../backend/v2/cabinet_assets/planner/wardrobe-commands.mjs';
import {relocateBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {sheetKey,sheetLabels,moveAxis,postRequest,arrowDelta} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-keys.mjs';
import {copySheetDrawer,pasteSheetDrawer,removeSheetDrawer} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';
import {placeSheetRod} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods-ui.mjs';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {sheetRodEdit} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods-ui.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
const classic={id:'classic',section:0,level:1,article:'22109',anchor:'top',offset:170};
const fame={id:'fame',variant:'113750-side',section:1,level:1,offset:166.5};
const sample=(coupe=false)=>({...newWardrobe(),width:1036,height:2200,depth:600,clearLayout:true,...(coupe?{coupeMS161:msDefault()}:{}),
 sections:2,dividerPositions:[380],sectionShelves:[1,1],shelfLevels:[[700],[880]].map(a=>a.map(mm=>({mode:'gap',mm}))),
 rods:[{...classic}],fittings:[{...fame}],drawerBanks:[{kind:'internal',layout:'equal',gap:30,...(coupe?{}:{swingPads:{}}),railLength:400,faces:[{height:null},{height:null}]}]});
const home={section:0,level:0,column:null,opening:0},free={...home,section:1};

test('hardware key codes, existing bindings, composition and whole-millimetre increments',()=>{
 assert.equal(drawingCommand({key:'р',code:'KeyH'}),'hide');
 assert.equal(drawingCommand({key:'Р',code:'KeyH',shiftKey:true}),'showAll');
 assert.equal(drawingCommand({code:'KeyH',isComposing:true}),undefined);
 assert.equal(editingCommand({code:'KeyZ',key:'я',ctrlKey:true}),'undo');
 assert.equal(editingCommand({code:'KeyZ',key:'я',ctrlKey:true,shiftKey:true}),'redo');
 assert.equal(arrowDelta({key:'ArrowUp'}),1);
 assert.equal(arrowDelta({key:'ArrowDown',shiftKey:true}),-10);
 assert.equal(arrowDelta({key:'ArrowLeft',shiftKey:true},true),-10);
 assert.equal(arrowDelta({key:'ArrowRight'},true),1);
 assert.equal(arrowDelta({key:'ArrowDown',altKey:true}),0);
 assert.equal(arrowDelta({key:'ArrowLeft'}),undefined);
 assert.equal(arrowDelta({key:'ArrowDown',ctrlKey:true}),undefined);
});

test('same board identities for SVG and mesh, including nested openings and individual drawers',()=>{
 const f=sample();
 assert.equal(sheetKey(f,{section:'1',shelfIndex:'0'}),'shelf-1-0');
 assert.equal(sheetKey(f,{section:'0',dragMm:'width',niche:'0'}),'divider-0');
 assert.equal(sheetKey(f,{section:'0',niche:'0',postEnd:'top',mainPost:''}),'divider-0');
 assert.equal(sheetKey(f,{rodId:'classic'}),'rod:classic');
 assert.equal(sheetKey(f,{fittingId:'fame'}),'fitting:fame');
 assert.equal(sheetKey(f,{sheetDrawer:'0',row:'1'}),'drawer-0-1-face');
 const branch={section:'0',niche:'0',nestedIndex:'3',branchSide:'1',branchLevel:'2',branchValue:'316'};
 assert.equal(sheetKey(f,{...branch,branchMove:'width'}),'niche-0-0-103-divider');
 assert.equal(sheetKey(f,{...branch,branchMove:'height'}),'shelf-niche-0-0-107-2');
 assert.deepEqual(postRequest(f,{...branch,branchMove:'height'},10).branch,{id:3,column:1,opening:2,dragHeight:326});
 assert.deepEqual(postRequest(f,{...branch,branchMove:'width'},-1).branch,{id:3,leftWidth:315});
});

for(const coupe of [false,true]){
 const kind=coupe?'sliding':'hinged';
 test(kind+' nudges preserve integral axes, boundary checks, locks, ids and the source model',()=>{
  const f=sample(coupe),built=checkedBank(f),prior=structuredClone(f);
  for(const [d,field,offset,value] of [[{rodId:'classic'},'rods',170,170],[{fittingId:'fame'},'fittings',166.5,180]]){
   const {fields}=moveAxis(f,d,built,-10);
   assert.equal(fields[field][0].offset,offset+10);
   assert.equal(fields[field][0].id,f[field][0].id);
   assert.equal(sheetRodEdit(fields,d,checkedBank(fields)).value,value+10);
   assert.throws(()=>moveAxis(f,d,built,2000));
   fields[field][0].lockHeight=true;
   assert.throws(()=>moveAxis(fields,d,built,1),/зафиксирована/);
   assert.deepEqual(prior,f);
  }
 });
 test(kind+' duplication finds free space without replacing another rail or changing its settings',()=>{
  const f=sample(coupe),built=checkedBank(f);
  for(const [field,item] of [['rods',classic],['fittings',fame]]){
   const next=placeSheetRod(f,item,item.article??item.variant,built,item);
   assert.notEqual(next.offset,item.offset);
   assert.notEqual(next.id,item.id);
   assert.equal(f[field].length,2);
   assert.deepEqual(f[field][0],item);
   if(item.variant)assert.ok(Number.isInteger(next.offset+13.5));
  }
  checkedBank(f);
 });
 test(kind+' copy, paste and remove a single row without moving its neighbours or duplicating the whole bank',()=>{
  const f=sample(coupe);
  f.partFits={'shelf-1-0':{shelfFixing:'cam_dowel',edges:'1010'}};
  checkedBank(f);
  f.drawerBanks[0].faces[1].width=326;
  const old=structuredClone(f),keys=new Map([['drawer-0-1-face','model-7']]);
  const clip=copySheetDrawer(f,0,1,keys);
  const added=pasteSheetDrawer(f,clip,home,keys,true);
  assert.equal(added.index,2);
  assert.equal(added.fields.drawerBanks[0].faces.length,3);
  assert.equal(added.fields.drawerBanks[0].faces[2].width,326);
  assert.equal(added.keys.get('drawer-0-2-face'),'model-7');
  assert.equal(keys.size,1);
  const removed=removeSheetDrawer(added.fields,0,2,added.keys);
  assert.deepEqual(removed.fields.partFits,f.partFits);
  assert.equal(removed.fields.drawerBanks[0].faces.length,2);
  const placed=pasteSheetDrawer(f,clip,free,keys);
  const banks=placed.fields.drawerBanks.filter(Boolean);
  assert.deepEqual(banks.map(b=>b.faces.length),[2,1]);
  assert.equal(banks[1].railLength,400);
  assert.equal(banks[1].faces[0].width,326);
  assert.deepEqual(placed.fields.partFits,f.partFits);
  assert.throws(()=>pasteSheetDrawer(f,clip,home,keys),/блок/);
  assert.throws(()=>pasteSheetDrawer(f,clip,{...free,level:1},keys),/занят/);
  assert.deepEqual(relocateBank(f,0,free,keys,true).fields.drawerBanks.filter(Boolean).map(b=>b.faces.length),[2,2]);
  assert.deepEqual(f,old);
 });
}

test('manual part labels move with the physical panel, never onto its replacement or an arbitrary copy',()=>{
 const label={id:'preserved',name:'Полка для рубашек'};
 const labels=new Map([['shelf-0-0',label]]);
 const moved=sheetLabels(labels,new Map([['shelf-0-0','different'],['shelf-0-1','preserved']]));
 assert.deepEqual([...moved],[['shelf-0-1',label]]);
 assert.equal(sheetLabels(labels,new Map([['shelf-0-0','other']])).size,0);
 assert.equal(sheetLabels(labels,new Map([['shelf-0-1','preserved'],['shelf-0-2','preserved']])).size,0);
 assert.deepEqual([...labels],[['shelf-0-0',label]]);
});
