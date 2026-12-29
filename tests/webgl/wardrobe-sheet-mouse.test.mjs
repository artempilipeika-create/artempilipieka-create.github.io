import test from 'node:test';
import assert from 'node:assert/strict';
import {sideSupport,nearEnd,clickKey,doublePress} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-mouse.mjs';
import {setClearWidth} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {sectionWidths,columnWidths} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {resizeDrawerFace} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {drawerTargets} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-art.mjs';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {sheetRodEdit} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods-ui.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
const classic={id:'classic',section:0,level:1,article:'22109',anchor:'top',offset:170};
const fame={id:'fame',variant:'113750-side',section:1,level:1,offset:166.5};
const sample=(coupe=false)=>({...newWardrobe(),width:1036,height:2200,depth:600,clearLayout:true,...(coupe?{coupeMS161:msDefault()}:{}),
 sections:2,dividerPositions:[380],sectionShelves:[1,1],shelfLevels:[[700],[880]].map(a=>a.map(mm=>({mode:'gap',mm}))),
 rods:[{...classic}],fittings:[{...fame}],drawerBanks:[{kind:'internal',layout:'equal',gap:30,...(coupe?{}:{swingPads:{}}),railLength:400,faces:[{height:null},{height:null}]}]});

test('only two primary clicks on the same rebuilt face or shelf open a dimension',()=>{
 const fields={},key=dataset=>clickKey({dataset});
 const e={fields,at:1,detail:1,x:40,y:20,key:key({sheetDrawer:'3',row:'1'})};
 const next={...e,at:260,x:41,key:key({sheetDrawer:'3',row:'1'})};
 assert.ok(doublePress(e,next));
 for(const diff of [{at:800},{x:57},{fields:{}},{key:key({sheetDrawer:'3',row:'0'})},{key:key({sheetDrawer:'4',row:'1'})}])
  assert.ok(!doublePress(e,{...next,...diff}));
 const local={section:'0',column:'1',niche:'2',shelfIndex:'1'};
 assert.notEqual(key(local),key({...local,column:'0'}));
 assert.notEqual(key(local),key({...local,niche:'0'}));
 assert.notEqual(key({postEnd:'top'}),key({postEnd:'bottom'}));
});
test('screen edges leave the centre draggable regardless of scale',()=>{
 for(const w of [12,26,40,130,650]){
  assert.equal(nearEnd(w/2,w),0);
  assert.equal(nearEnd(4,w),w>=32?-1:0);
  assert.equal(nearEnd(w-4,w),w>=32?1:0);
 }
});
for(const coupe of [false,true]){
 const kind=coupe?'MS161':'hinged';
 test(kind+' | drag the support at the chosen end without moving the other end or a side panel',()=>{
  const f={...sample(coupe),width:1300,sections:3,dividerPositions:[380,818],sectionShelves:[0,0,0]};
  assert.deepEqual(sectionWidths(f),[380,420,428]);
  const c={section:1,level:0};
  assert.equal(sideSupport(f,{section:0,level:0},-1),null);
  assert.equal(sideSupport(f,{section:2,level:0},1),null);
  setClearWidth(f,sideSupport(f,c,-1),400);
  assert.deepEqual(sectionWidths(f),[400,400,428]);
  setClearWidth(f,sideSupport(f,c,1),440);
  assert.deepEqual(sectionWidths(f),[400,440,388]);
  assert.equal(f.width,1300);
  f.widthLocks=[400,null,null];assert.equal(sideSupport(f,c,-1),null);
  assert.equal(sideSupport(f,c,1),null);
 });
 test(kind+' | local shelf and rod share a real post and respect locks and bridge supports',()=>{
  const f=sample(coupe);
  const zone={kind:'shelves',section:1,level:1,leftWidth:290,columns:[{gaps:[440,null]},{gaps:[510,null]}]};
  f.nicheSplits=[zone];
  const a={section:1,level:1,column:0,opening:0},b={...a,column:1};
  assert.deepEqual(sideSupport(f,a,1),sideSupport(f,b,-1));
  assert.equal(sideSupport(f,b,1),null);
  setClearWidth(f,sideSupport(f,b,-1),327);
  assert.deepEqual(columnWidths(zone,602),[327,257]);
  assert.deepEqual(sectionWidths(f),[380,602]);
  assert.equal(sideSupport(f,{...b,bridge:'top'},-1),null);
  assert.equal(sideSupport(f,{...b,nested:100},-1),null);
  zone.lockedRight=257;
  assert.equal(sideSupport(f,a,1),null);
 });
 test(kind+' | centreline entry retains FAME hardware and commits only when accepted',()=>{
  const f=sample(coupe);f.rods[0].offset=235;
  const built=checkedBank(f),snapshot=structuredClone(f);
  let result;
  const edit=sheetRodEdit(f,{fittingId:fame.id},built,v=>{result=v;});
  assert.equal(edit.value,180);
  for(const n of [150.5,-1,Infinity,5000])assert.throws(()=>edit.preview(structuredClone(f),'resize',n));
  const ok=edit.preview(structuredClone(f),'resize',150);
  assert.equal(result,undefined);assert.deepEqual(f,snapshot);
  ok.commit();
  assert.deepEqual(result.fittings,[{...fame,offset:136.5}]);
  assert.deepEqual(result.rods,f.rods);
  f.fittings[0].lockHeight=true;
  const locked=sheetRodEdit(f,{fittingId:fame.id},checkedBank(f));
  assert.ok(locked.locked);
  assert.throws(()=>locked.preview(structuredClone(f),'resize',200));
 });
 test(kind+' | bottom anchor is retained when setting a classic rail from the top',()=>{
  const f=sample(coupe);Object.assign(f.rods[0],{anchor:'bottom',offset:333,fromBack:215,lockDepth:true});
  const built=checkedBank(f);let result;
  const edit=sheetRodEdit(f,{rodId:classic.id},built,v=>{result=v;});
  edit.preview(structuredClone(f),'resize',300).commit();
  assert.equal(sheetRodEdit(result,{rodId:classic.id},checkedBank(result)).value,300);
  assert.deepEqual(result.rods[0],{...f.rods[0],offset:edit.value+333-300});
 });
 test(kind+' | the two rails cannot share mounting holes on the same panel',()=>{
  const f=sample(coupe);f.rods[0].offset=155;
  const built=checkedBank(f);
  const edit=sheetRodEdit(f,{fittingId:fame.id},built);
  assert.throws(()=>edit.preview(structuredClone(f),'resize',150),/совпадают крепления/);
  assert.deepEqual(f.fittings,[fame]);
 });
 test(kind+' | lower edge exchanges height only with the face below it',()=>{
  const f=sample(coupe);f.drawerBanks[0].faces.push({height:null});
  const built=checkedBank(f),faces=built.drawerBanks[0].faces;
  const svg=drawerTargets(built,x=>x,y=>-y,.2);
  assert.equal(svg.match(/data-row-bottom=/g).length,2);
  assert.equal(svg.match(/data-row-height=/g).length,3);
  assert.equal(svg.match(/data-row-width=/g).length,6);
  const after=checkedBank(resizeDrawerFace(f,0,1,faces[1].height+25,'below')).drawerBanks[0];
  assert.deepEqual(after.faces.map(v=>v.height),[faces[0].height-25,faces[1].height+25,faces[2].height]);
  assert.equal(after.faces[2].y,faces[2].y);
  assert.equal(after.faces[1].y+after.faces[1].height,faces[1].y+faces[1].height);
  assert.equal(after.railLength,built.drawerBanks[0].railLength);
 });
}
