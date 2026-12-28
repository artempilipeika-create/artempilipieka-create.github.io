import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {editSheetPost,removeSheetDrawer,supportRemoval,widenSheetRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';
import {nicheOpenings} from '../../backend/v2/cabinet_assets/planner/wardrobe-niches.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {setClearHeight} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {restoreDrawer} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawer-return.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';

const base={section:0,level:0};
const cabinet=coupe=>({...newWardrobe(),width:1200,depth:600,sections:2,sectionShelves:[0,0],
 ...(coupe?{coupeMS161:msDefault()}:{})});
for(const coupe of [false,true]){
 const style=coupe?'MS161':'hinged';
 for(const end of ['top','bottom'])test(style+' moves the same '+end+' T shelf on each drag, preserving parts and fixing',()=>{
  const mm=end==='top'?1700:700,level=Number(end==='bottom');
  const f=editSheetPost(cabinet(coupe),{...base,end,mm,main:true}).fields;
  const key='shelf-0-0',keys=new Map([[key,'original']]);
  f.shelfChoices[0][0]='board/confirmat_dowel';
  f.lighting={[key]:[{system:'lira-17.5x6.5',anchor:'front',offset:50,face:0}]};
  f.machining={[key]:[{kind:'groove',face:1,edge:'x0',offset:21,width:5,depth:4}]};
  const original=structuredClone(f);
  let result={fields:f,keys};
  for(const delta of [-100,-220,-315,160,40,0]){
   result=editSheetPost(result.fields,{...base,level,end,mm:mm+delta},result.keys);
   const fields=result.fields;
   assert.deepEqual(fields.sectionShelves,[1]);
   assert.deepEqual(fields.nicheSplits[0].autoEnds,[end]);
   assert.equal(nicheOpenings(fields,0)[level][end],mm+delta);
   assert.deepEqual(result.keys,keys);
   for(const name of ['shelfChoices','lighting','machining','coupeMS161'])assert.deepEqual(fields[name],original[name]);
  }
  assert.deepEqual(f,original);
  const moved=result.fields;
  const initial=nicheOpenings(moved,0)[0].top;
  setClearHeight(moved,base,initial-18+87);
  assert.equal(nicheOpenings(moved,0)[level][end],mm+87);
  const keep=editSheetPost(moved,{...base,level,remove:true,dropCaps:false},keys);
  assert.deepEqual(keep.fields.sectionShelves,[1]);
  assert.deepEqual(keep.fields.lighting,f.lighting);
  assert.equal(keep.fields.nicheSplits,undefined);
  const extend=editSheetPost(moved,supportRemoval(moved,base),keys);
  assert.deepEqual(extend.fields.sectionShelves,[0]);
  assert.equal(extend.fields.nicheSplits[0].level,0);
  assert.equal(extend.fields.nicheSplits[0].autoEnds,undefined);
  assert.equal(extend.keys.has(key),false);
  assert.equal(extend.fields.lighting,undefined);
 });
 test(style+' only the selected drawer is deleted, source assignments follow the remaining rows',()=>{
  const f={...cabinet(coupe),sectionShelves:[1,0],clearLayout:true,shelfLevels:[[{mode:'gap',mm:780}],[]],
   drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}]}]};
  const keys=new Map([['drawer-0-0-face','first'],['drawer-0-1-face','second'],['drawer-0-2-face','last']]);
  const x=removeSheetDrawer(f,0,1,keys);
  assert.equal(f.drawerBanks[0].faces.length,3);
  assert.equal(x.fields.drawerBanks[0].faces.length,2);
  assert.deepEqual([...x.keys.values()],['first','last']);
  assert.equal(x.keys.get('drawer-0-1-face'),'last');
  const next=removeSheetDrawer(x.fields,0,0,x.keys),empty=removeSheetDrawer(next.fields,0,0,next.keys);
  assert.equal(empty.fields.drawerBanks?.some(Boolean)??false,false);
  assert.deepEqual(empty.fields.sectionShelves,[1,0]);
 });
}

test('removing a lower support extends the divider only to the next shelf, not through it',()=>{
 const f={...newWardrobe(),sectionShelves:[3],width:1100};
 const divided=editPartition(f,{section:0,level:2}).fields,rooms=nicheOpenings(divided,0);
 const op=supportRemoval(divided,{section:0,level:1});
 const {fields}=editSheetPost(divided,op);
 assert.equal(fields.nicheSplits[0].level,1);
 assert.deepEqual(fields.sectionShelves,[2]);
 assert.equal(nicheOpenings(fields,0)[1].bottom,rooms[1].bottom);
 assert.equal(nicheOpenings(fields,0)[1].top,rooms[2].top);
});

test('MS161 internal drawer widens and returns without changing the sliding doors',()=>{
 const f={...cabinet(true),sectionShelves:[1,0],clearLayout:true,shelfLevels:[[{mode:'gap',mm:600}],[]],
  drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:[{height:null}]}]};
 checkedBank(f);
 const {fields,keys}=widenSheetRow(f,0,0,1,new Map());
 assert.equal(fields.sections,1);
 const result=restoreDrawer(fields,0,0,keys);
 assert.equal(result.fields.sections,2);
 assert.deepEqual(result.fields.coupeMS161,f.coupeMS161);
 assert.deepEqual(result.fields.sectionShelves,[1,1]);
 assert.equal(nicheOpenings(result.fields,0)[0].top,nicheOpenings(result.fields,1)[0].top);
});
