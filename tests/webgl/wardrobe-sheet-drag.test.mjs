import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {placeSheetRod} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods-ui.mjs';
import {insertShelves} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {editPartition,splitRailBay} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {drawerDock,dockSheetDrawer,attachedCover,detachSheetDrawer} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';
import {narrowRow,edge} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-width.mjs';
import {nicheOpenings} from '../../backend/v2/cabinet_assets/planner/wardrobe-niches.mjs';
import {planFittings} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {nicheSlot} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {insertPoint} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-art.mjs';
const cabinet=(coupe=false)=>({...newWardrobe(),width:1200,depth:600,sections:2,sectionShelves:[0,0],...(coupe?{coupeMS161:msDefault()}:{})});
const bank=(n=1)=>({kind:'internal',layout:'equal',gap:30,railLength:400,faces:Array.from({length:n},()=>({height:null}))});
const fixture=(coupe,n=1)=>({...cabinet(coupe),clearLayout:true,sectionShelves:[2,0],shelfLevels:[[{mode:'gap',mm:520},{mode:'gap',mm:240}],[]],drawerBanks:[bank(n)]});
const cell={section:0,level:0,column:null,opening:0};

test('isolating the top drawer retains a working straight hinge support on the fixed edge',()=>{
 const f=fixture(false,2);
 f.front={swing:'pair',offset:90,hinges:{'door-left':{article:'112595',manual:true},'door-right':{article:'112595',manual:true}}};
 const before=checkedBank(f).drawerBanks[0].faces[1];
 for(const mode of ['post','one']){
  const result=narrowRow(f,0,1,1,before.width-180,mode);
  const after=checkedBank(result.fields).drawerBanks[3];
  assert.equal(after.spacerL,18);
  assert.equal(edge(after.faces[0],-1),edge(before,-1));
  assert.equal(after.faces[0].width,before.width-180);
 }
});

for(const coupe of [false,true]){
 const style=coupe?'MS161':'hinged';
 for(const article of ['22109','113673-side'])test(style+' can add a shelf, divider, drawer or second rail after '+article,()=>{
  const f=cabinet(coupe),rod=placeSheetRod(f,cell,article),field=rod.article?'rods':'fittings';
  const at=s=>field==='rods'?nicheOpenings(s,0)[s.rods[0].level].top-s.rods[0].offset:planFittings(s)[0].y;
  const original=at(f);
  assert.match(insertPoint(f,0,0,null,0,80,100,50,135),/data-sheet-add/);
  const added=structuredClone(f);
  placeSheetRod(added,cell,article,checkedBank(added));
  assert.equal(added[field].length,2);
  assert.equal(at(added),original);
  assert.notEqual(added[field][0].offset,added[field][1].offset);
  const shelves=structuredClone(f);insertShelves(shelves,cell,1);checkedBank(shelves);
  assert.equal(shelves[field][0].level,1);assert.equal(at(shelves),original);
  const post=splitRailBay(f,{section:0,level:0,through:0,rodSide:1}).fields;
  assert.equal(post[field][0].id,rod.id);assert.equal(post[field][0].column,1);
  for(const [fields,options] of [[f,{}],[post,{column:1,opening:0}]]){
   const ui={fields,output:{},changed(){}};
   installBank(ui,0,0,null,false,'internal',{count:1,...options});
   assert.ok(ui.fields.drawerBanks?.some(Boolean),ui.output.textContent);
   assert.equal(ui.fields[field][0][options.column!=null?'opening':'level'],1);
   assert.equal(ui.fields[field][0].id,rod.id);
   checkedBank(ui.fields);
  }
 });
 for(const dir of [-1,1])test(style+' dragged edge '+dir+' isolates one row without moving its opposite edge',()=>{
  const f=fixture(coupe,2),start=checkedBank(f).drawerBanks[0],face=start.faces[1];
  const initial=structuredClone(f),keys=new Map([['drawer-0-1-face','picked'],['drawer-0-0-face','kept']]);
  const result=narrowRow(f,0,1,dir,face.width-150,'post',keys);
  const c=Number(dir<0),slot=nicheSlot(0,1,c);
  const built=checkedBank(result.fields),after=built.drawerBanks[slot];
  assert.equal(result.cell.column,c);assert.equal(result.cell.level,1);
  assert.equal(built.drawerBanks[0].faces[0].width,start.faces[0].width);
  assert.equal(after.mountWidth,start.mountWidth-150);
  assert.equal(edge(after.faces[0],-dir),edge(face,-dir));
  assert.equal(result.keys.get('drawer-'+slot+'-0-face'),'picked');
  assert.equal(result.keys.get('drawer-0-0-face'),'kept');
  assert.equal(after.spacerL+after.spacerR,0);
  assert.equal(result.fields.nicheSplits[0].emptySide,dir<0?'left':'right');
  assert.deepEqual(f,initial);
 });
 test(style+' only installs spacers on the side(s) explicitly selected',()=>{
  const f=fixture(coupe),face=checkedBank(f).drawerBanks[0].faces[0];
  for(const [mode,dir,l,r] of [['one',-1,70,0],['one',1,0,70],['both',1,70,70]]){
   const result=narrowRow(f,0,0,dir,face.width-140,mode,null,70);
   const built=checkedBank(result.fields),b=built.drawerBanks[0];
   assert.equal(b.spacerL,l);assert.equal(b.spacerR,r);
   assert.equal(b.faces[0].width,face.width-l-r);
   if(mode==='one')assert.equal(edge(b.faces[0],-dir),edge(face,-dir));
   assert.ok(!result.fields.nicheSplits?.length);
   assert.equal(built.parts.filter(p=>p.key.endsWith('-nose')).length,mode==='both'?2:1);
  }
  assert.throws(()=>narrowRow(f,0,0,1,face.width-100,'one',null,40),/50/);
 });
 for(const mode of ['move','height'])test(style+' '+mode+' attaches to the next board once and preserves its fixing and identity',()=>{
  const f=fixture(coupe,mode==='move'?1:2),index=f.drawerBanks[0].faces.length-1;
  f.shelfChoices=[['board/confirmat','board/confirmat_dowel'],[]];
  const before=checkedBank(f).drawerBanks[0];
  const top=nicheOpenings(f,0)[1].top;
  const keys=new Map([['shelf-0-0','cover'],['shelf-0-1','upper']]);
  const {fields,keys:out}=dockSheetDrawer(f,0,index,mode,keys);
  assert.equal(fields.sectionShelves[0],1);assert.equal(nicheOpenings(fields,0)[0].top,top);
  assert.equal(fields.drawerBanks[0].coverFixing,'confirmat_dowel');
  assert.deepEqual([...out],[['shelf-0-0','upper']]);
  assert.equal(drawerDock(fields,0,index,mode),null);
  if(index)assert.equal(checkedBank(fields).drawerBanks[0].faces[0].height,before.faces[0].height);
  assert.equal(f.sectionShelves[0],2);
  f.gapLocks=[[0],[]];assert.equal(drawerDock(f,0,index,mode),null);
 });
 test(style+' docks below an existing block and carries both drawer identities',()=>{
  const f=fixture(coupe);f.drawerBanks[nicheSlot(0,1)]=bank();
  const keys=new Map([['drawer-0-0-face','a'],['drawer-3-0-face','b']]);
  const result=dockSheetDrawer(f,0,0,'move',keys);
  assert.equal(result.fields.drawerBanks[0].faces.length,2);
  assert.equal(result.fields.sectionShelves[0],1);
  assert.equal(result.keys.get('drawer-0-0-face'),'a');
  assert.equal(result.keys.get('drawer-0-1-face'),'b');
 });
 test(style+' attaching a column drawer preserves the other column and stops at occupied openings',()=>{
  const f=editPartition(cabinet(coupe),cell).fields;
  const zone=f.nicheSplits[0];zone.columns[0].gaps=[425,300,null];zone.columns[1].gaps=[300,null];
  f.drawerBanks=[{...bank(),columnOpening:0}];
  const next=dockSheetDrawer(f,0,0,'height').fields;
  assert.deepEqual(next.nicheSplits[0].columns.map(v=>v.gaps),[[743,null],[300,null]]);
  placeSheetRod(f,{...cell,column:0,opening:1},'22109');
  assert.throws(()=>dockSheetDrawer(f,0,0,'height'),/фурнитурой/);
  assert.equal(f.rods.length,1);
 });
}

for(const coupe of [false,true]){
 const style=coupe?'MS161':'hinged';
 test(style+' pulling down restores the actual board, not a copy of the upper one, after serialization',()=>{
  let f=fixture(coupe);
  const own='shelf-0-0',upper='shelf-0-1';
  f.partFits={[own]:{shelfFixing:'confirmat_dowel',depth:540,anchor:'front',edges:'1101',grain:'width'},
    [upper]:{depth:480,anchor:'back'}};
  if(coupe){
   delete f.partFits[own].depth;delete f.partFits[own].anchor;
   f.partFits[upper]={grain:'length'};
  }
  f.lighting={[own]:[{system:'lira-17.5x6.5',anchor:'front',offset:50,face:0}],
    left:[{system:'aq-4x8',anchor:'front',face:0,offset:50,niche:own,start:12,end:6}]};
  f.machining={[own]:[{kind:'groove',face:1,edge:'x0',offset:21,width:5,depth:4}]};
  checkedBank(f);
  const saved=structuredClone(f),high=nicheOpenings(f,0)[1].top;
  for(let n=0;n<3;n++){
   const snap=dockSheetDrawer(f,0,0,'move',new Map([[own,'a'],[upper,'b']]));
   assert.equal(snap.fields.sectionShelves[0],1);
   assert.deepEqual(snap.fields.partFits[own],saved.partFits[upper]);
   assert.equal(snap.keys.get(own),'b');
   assert.ok(!snap.fields.lighting?.[own]);
   assert.ok(!snap.fields.lighting?.left);
   const again=JSON.parse(JSON.stringify(wardrobeSpec(snap.fields)));
   again.drawerBanks[0].railLength=350;
   if(coupe)again.partFits[own].grain='width';else again.partFits[own].depth=470;
   const back=detachSheetDrawer(again,0,0,snap.keys);
   f=back.fields;
   assert.equal(back.keys.get(upper),'b');assert.equal(f.sectionShelves[0],2);
   assert.equal(nicheOpenings(f,0)[1].top,high);
   assert.equal(f.drawerBanks[0].height,520);
   assert.equal(f.drawerBanks[0].railLength,350);
   assert.equal(f.drawerBanks[0].coverFixing,'confirmat_dowel');
   assert.equal(f.shelfChoices[0][1],'board/95388');
   assert.equal(coupe?f.partFits[upper].grain:f.partFits[upper].depth,coupe?'width':470);
   for(const name of ['partFits','lighting','machining'])assert.deepEqual(f[name][own],saved[name][own]);
   assert.deepEqual(f.lighting.left,saved.lighting.left);
   assert.equal(attachedCover(f,0,0),null);
   assert.throws(()=>detachSheetDrawer(f,0,0),/привязки/);
   f.partFits[upper]=structuredClone(saved.partFits[upper]);
  }
 });
 test(style+' height grip restores the cap at a new level without disturbing the other faces or the next board',()=>{
  const f=fixture(coupe,2),start=checkedBank(f).drawerBanks[0].faces[0].height;
  const raised=dockSheetDrawer(f,0,1,'height').fields;
  const high=nicheOpenings(raised,0)[0].top;
  const changed=detachSheetDrawer(raised,0,1,null,575).fields;
  assert.equal(checkedBank(changed).drawerBanks[0].faces[0].height,start);
  assert.equal(changed.drawerBanks[0].height,575);
  assert.equal(nicheOpenings(changed,0)[1].top,high);
  const restored=detachSheetDrawer(raised,0,1).fields;
  assert.equal(restored.drawerBanks[0].layout,'equal');
  assert.equal(attachedCover(raised,0,0),null);
  raised.gapLocks=[[0],[]];
  const initial=structuredClone(raised);
  assert.throws(()=>detachSheetDrawer(raised,0,1),/фиксацию/);
  assert.deepEqual(raised,initial);
 });
 test(style+' detaches the row from a neighbouring bank with its own guide, gap and part keys',()=>{
  for(const n of [1,2]){
   const f=fixture(coupe,n);
   f.shelfLevels[0][1].mm=410;
   f.drawerBanks[3]=bank();
   f.drawerBanks[0].gap=32;
   const original=checkedBank(f),keys=new Map(original.parts.map(p=>[p.key,p.key]));
   const up=dockSheetDrawer(f,0,0,'move',keys),slot=n===1?0:3;
   const back=detachSheetDrawer(up.fields,slot,0,up.keys);
   assert.equal(back.fields.drawerBanks[0].faces.length,n);
   assert.equal(back.fields.drawerBanks[0].gap,32);assert.equal(back.fields.drawerBanks[3].gap,30);
   assert.equal(back.fields.drawerBanks[3].height,410);
   assert.equal(back.fields.sectionShelves[0],2);
   assert.equal(back.keys.get('drawer-0-0-face'),'drawer-0-0-face');
   assert.equal(back.keys.get('drawer-3-0-face'),'drawer-3-0-face');
  }
 });
 test(style+' multiple levels release in reverse order, even inside a divided opening',()=>{
  const f=editPartition(cabinet(coupe),cell).fields;
  f.nicheSplits[0].columns[0].gaps=[425,300,260,null];
  f.nicheSplits[0].columns[1].gaps=[670,null];
  f.drawerBanks=[{...bank(),columnOpening:0}];
  const first=dockSheetDrawer(f,0,0,'move').fields,second=dockSheetDrawer(first,0,0,'move').fields;
  assert.equal(second.drawerBanks[0].coverTrail.length,2);
  const lower=detachSheetDrawer(second,0,0).fields,back=detachSheetDrawer(lower,0,0).fields;
  assert.equal(lower.drawerBanks[0].height,743);
  assert.deepEqual(back.nicheSplits[0].columns.map(v=>v.gaps),[[425,300,260,null],[670,null]]);
  assert.ok(!back.drawerBanks[0].coverTrail);
 });
}
