import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {widenSheetRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';
import {drawerReturnPlan,restoreDrawer} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawer-return.mjs';
import {setClearHeight,setClearWidth,toggleHeightLock} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {sectionOf,bankColumn,sectionWidths} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {nicheOpenings} from '../../backend/v2/cabinet_assets/planner/wardrobe-niches.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';

const seed=(coupe=false)=>({...newWardrobe(),width:1036,height:2200,depth:600,clearLayout:true,...(coupe?{coupeMS161:msDefault()}:{})});
const bank=(n=1,c=false)=>({kind:'internal',layout:'equal',gap:30,...(c?{}:{swingPads:{}}),railLength:400,faces:Array.from({length:n},()=>({height:null}))});
const fixture=(coupe=false,right=false,local=false,n=1)=>({...seed(coupe), ...(local?{sections:1,sectionShelves:[0],nicheSplits:[{kind:'shelves',section:0,level:0,leftWidth:300,columns:[{gaps:[580,310,null]},{gaps:[580,480,null]}]}]}:
 {sections:2,dividerPositions:[300],sectionShelves:[2,2],shelfLevels:[[580,310],[580,480]].map(list=>list.map(mm=>({mode:'gap',mm})))}),
 drawerBanks:[...Array(!right?0:local?33:1).fill(null),{...bank(n,coupe),...(local?{columnOpening:0}:{})}]});
const wide=(f,idx=0)=>{const slot=f.drawerBanks.findIndex(Boolean),right=!!(sectionOf(slot)||bankColumn(slot));return widenSheetRow(f,slot,idx,right?-1:1,undefined,+right)};
const save=f=>JSON.parse(JSON.stringify(checkedBank(structuredClone(f)).spec));
function custom(coupe=false,right=false,local=false){
 const f=fixture(coupe,right,local),lead=+right,side=1-lead;
 const key=(c,i)=>local?'shelf-niche-0-0-'+c+'-'+i:'shelf-'+c+'-'+i;
 f.partFits={[key(lead,0)]:{shelfFixing:'confirmat_dowel',depth:470,anchor:'front',edges:'1101'},
   [key(side,0)]:{shelfFixing:'cam_dowel',depth:450,anchor:'back',grain:'width',edges:'1010'},
   [key(side,1)]:{edges:'1100',shelfFixing:'cam_dowel'}};
 f.machining={[key(side,1)]:[{kind:'groove',face:1,edge:'x0',offset:21,width:5,depth:4}]};
 f.lighting={[key(side,1)]:[{system:'lira-17.5x6.5',anchor:'front',offset:50,face:0}]};
 if(coupe)for(const v of Object.values(f.partFits)){delete v.depth;delete v.anchor;}
 return f;
}
const upper=column=>({section:0,level:1,column,opening:0});
const opening=(f,c,local)=>local?f.nicheSplits[0].columns[c].gaps[1]:f.shelfLevels[c][1].mm;

for(const coupe of [false,true]){
 const kind=coupe?'MS161':'hinged';
 for(const local of [false,true])for(const right of [false,true])
 test(kind+' | '+(local?'local':'main')+' divider, '+(right?'right':'left')+' row after moving the adjacent shelf and reopening',()=>{
  const base=custom(coupe,right,local),side=+!right,slot=base.drawerBanks.findIndex(Boolean);
  if(coupe&&right){
   if(local)base.nicheSplits[0].leftWidth=682;
   else base.dividerPositions=[682];
  }
  const joined=wide(base).fields;
  setClearHeight(joined,upper(side),550);
  joined.drawerBanks[0].railLength=350;
  const saved=save(joined),snapshot=structuredClone(saved),record=saved.drawerReturns[0];
  const keys=new Map([['shelf-niche-0-1-'+side+'-0','moved'],['drawer-0-0-face','drawer']]);
  const plan=drawerReturnPlan(saved,0,0,keys,record.width);
  assert.match(plan.title,/(300 \/ 682|682 \/ 300)/);
  assert.match(plan.note,/полка 2.*→/);
  assert.equal(plan.options.length,2);
  assert.deepEqual(saved,snapshot);
  assert.equal(keys.size,2);
  const original=save(base);
  for(const [i,{result}] of plan.options.entries()){
   const f=save(result.fields);
   assert.equal(opening(f,side,local),i?(side?480:310):550);
   assert.equal(opening(f,+right,local),right?480:310);
   assert.equal(f.drawerBanks[slot].railLength,350);
   assert.equal(f.drawerBanks[slot].coverFixing,'confirmat_dowel');
   assert.equal(result.keys.get('drawer-'+slot+'-0-face'),'drawer');
   assert.equal(result.keys.get(local?'shelf-niche-0-0-'+side+'-1':'shelf-'+side+'-1'),'moved');
   for(const name of ['partFits','lighting','machining','coupeMS161','dividerPositions','shelfChoices'])
    assert.deepEqual(f[name],original[name],name);
   assert.equal(f.drawerReturns,undefined);
   const again=save(restoreDrawer(wide(f).fields,0,0).fields);
   assert.equal(opening(again,side,local),i?(side?480:310):550);
  }
  assert.deepEqual(snapshot,saved);
 });
 test(kind+' | moved cover has two aligned halves, no residual cap and no duplicate boards',()=>{
  const base=custom(coupe),joined=wide(base).fields;
  setClearHeight(joined,{section:0,level:0},650);
  const p=drawerReturnPlan(save(joined),0,0);
  assert.match(p.note,/598 → 668/);
  const next=p.options[0].result.fields;
  for(const c of [0,1])assert.equal(nicheOpenings(next,c)[0].top,668);
  assert.deepEqual(next.sectionShelves,[2,2]);
  assert.deepEqual(next.partFits,base.partFits);
  assert.equal(next.nicheSplits,undefined);
 });
 test(kind+' | offer only valid post widths and retain the other shelf change',()=>{
  const a=wide(fixture(coupe)).fields;
  setClearHeight(a,upper(1),470);
  setClearWidth(a,upper(0),356);
  const p=drawerReturnPlan(save(a),0,0);
  assert.equal(p.options.length,3);
  assert.match(p.options[0].label,/356 \/ 626.*353/);
  assert.deepEqual(p.options.map(v=>sectionWidths(v.result.fields)[0]),[356,300,300]);
  assert.deepEqual(p.options.map(v=>opening(v.result.fields,1,false)),[470,470,480]);
  setClearWidth(a,upper(0),coupe?555:120);
  const limited=drawerReturnPlan(save(a),0,0);
  assert.equal(limited.options.length,2);
  assert.match(limited.note,coupe?/двер/ : /163 мм/);
  for(const v of limited.options)assert.deepEqual(sectionWidths(v.result.fields),[300,682]);
 });
 test(kind+' | a middle face returns to its own bank after moving the upper shelf',()=>{
  const joined=wide(fixture(coupe,false,false,3),1).fields;
  setClearHeight(joined,{...upper(0),level:2,opening:1},440);
  const p=drawerReturnPlan(save(joined),3,0);
  const {fields,index}=p.options[0].result;
  assert.equal(index,1);
  assert.equal(fields.drawerBanks.filter(Boolean).length,1);
  assert.equal(fields.drawerBanks[0].faces.length,3);
  assert.equal(opening(fields,0,false),440);
 });
}

test('a later change in a separate section is retained in every proposal',()=>{
 const f=fixture();
 f.sections=3;f.width+=450;f.sectionShelves.push(1);
 f.shelfLevels.push([{mode:'gap',mm:860}]);f.dividerPositions.push(1000);
 const a=wide(f).fields;
 setClearHeight(a,{section:1,level:0},943);
 assert.equal(restoreDrawer(a,0,0).fields.shelfLevels[2][0].mm,943);
 setClearHeight(a,upper(1),550);
 const p=drawerReturnPlan(save(a),0,0);
 for(const v of p.options)assert.equal(v.result.fields.shelfLevels[2][0].mm,943);
});
test('new locks, occupied openings and extra shelves cannot be silently replaced',()=>{
 for(const mutation of [
  f=>toggleHeightLock(f,upper(1)),
  f=>f.nicheSplits[0].columns[1].gaps.splice(0,0,333),
  f=>{f.drawerBanks[36]={...bank(),columnOpening:0};}
 ]){
  const joined=wide(fixture()).fields;
  setClearHeight(joined,upper(1),470);
  mutation(joined);
  const copy=structuredClone(joined);
  assert.throws(()=>drawerReturnPlan(joined,0,0));
  assert.deepEqual(joined,copy);
 }
});
