import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {postBounds} from '../../backend/v2/cabinet_assets/planner/wardrobe-post-height.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {editSheetPost} from '../../backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';
import {columnWidths,sectionWidths} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
const seed=(coupe=false)=>({...newWardrobe(),width:1600,height:2200,depth:600,clearLayout:true,...(coupe?{coupeMS161:msDefault()}:{})});
const pos={section:0,level:0},edit=(f,r)=>editPartition(f,{...pos,...r}).fields;
const row=c=>edit(edit(seed(c),{}),{addColumn:0});
const move=(f,postIndex,mm,end='top')=>edit(f,{postIndex,end,mm});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const key='shelf-niche-0-0-cap-0-top';
const board=(f,k)=>build(f).parts.find(p=>p.key===k)?.item;
const caps=f=>build(f).parts.filter(p=>p.key.includes('-cap-'));
for(const coupe of [false,true]){
 const kind=coupe?'coupe':'hinged';
 test(kind+' | adjusting two main dividers retains original clear widths, shelf addresses and joints',()=>{
  for(const n of [3,4]){
   const f={...seed(coupe),sections:n,sectionShelves:Array(n).fill(1),
    shelfLevels:Array.from({length:n},()=>[{mode:'gap',mm:330}])};
   const ids=new Map([['divider-1','second'],['shelf-2-0','shelf']]);
   const a=editSheetPost(f,{section:1,level:0,main:true,end:'top',mm:1740},ids);
   assert.equal(a.keys.get('niche-0-0-1-divider'),'second');
   assert.equal(a.keys.get('shelf-niche-0-0-2-0'),'shelf');
   const b=move(a.fields,0,1200);
   assert.deepEqual(columnWidths(b.nicheSplits[0],sectionWidths(b)[0]),sectionWidths(f));
   assert.equal(board(b,'niche-0-0-divider').height,1182);
   assert.equal(board(b,'niche-0-0-1-divider').height,1722);
   assert.equal(caps(b).length,2);
   assert.equal(caps(move(b,0,1740)).length,1);
   assert.equal(f.nicheSplits?.length??0,0);
  }
 });
 test(kind+' | readjust and restore a row across several shelf levels without extra boards',()=>{
  let f=row(coupe);
  for(const c of f.nicheSplits[0].columns)c.gaps=[null,null,null,null];
  const initial=build(f).items;
  for(let i=0;i<2;i++){
   for(const mm of [1750,1200,460,1600]){
    f=move(f,0,mm);
    assert.equal(caps(f).length,1);
    assert.equal(board(f,key).elevation_mm,mm);
   }
   f=move(f,0,2182);
   assert.deepEqual(build(f).items,initial);
  }
 });
 test(kind+' | nested posts can move both ends and remove just their own new shelves',()=>{
  let f=edit(edit(seed(coupe),{}),{branch:{add:true,column:0,opening:0}});
  const initial=build(f).items;
  for(let j=0;j<2;j++){
   for(const [end,mm] of [['top',1420],['bottom',360],['top',1210],['bottom',18],['top',2182]]){
    f=edit(f,{nestedIndex:0,end,mm});
    const node=postBounds(f,{...pos,nestedIndex:0});
    assert.equal(node[end],mm);
    assert.equal(f.nicheSplits[0].columns[0].gaps.length,1+Number(node.top<2182)+Number(node.bottom>18));
   }
   assert.deepEqual(build(f).items,initial);
  }
  const short=move(f,0,1800);
  assert.equal(postBounds(short,{...pos,nestedIndex:0}).top,1800);
  assert.throws(()=>edit(short,{nestedIndex:0,end:'bottom',mm:1790}),/100 мм/);
 });
 test(kind+' | selected cap with machining, edge treatment and lights, nested opening, drawer and export',()=>{
  const base=edit(row(coupe),{branch:{add:true,column:2,opening:0}});
  base.nicheSplits[0].columns[0].gaps=[420,null];
  const ui={fields:base,output:{},changed(){},sourceKeys:new Map()};
  installBank(ui,0,0,null,false,'internal',{count:1,column:0,opening:0});
  assert.ok(!ui.output.textContent,ui.output.textContent);
  const a=move(move(ui.fields,1,1720),0,1460);
  const f=edit(a,{nestedIndex:0,end:'top',mm:990});
  f.machining={[key]:[{kind:'groove',face:1,edge:'x0',offset:21,width:5,depth:4}]};
  f.lighting={[key]:[{system:'lira-17.5x6.5',anchor:'front',offset:50,face:0}]};
  f.partFits={[key]:{edges:'1111',shelfFixing:'confirmat_dowel'}};
  const b=move(f,0,1100);
  assert.equal(board(b,key).blank_shelf,'board/confirmat_dowel');
  assert.equal(board(b,key).elevation_mm,1100);
  assert.equal(board(b,'niche-0-0-divider').depth,coupe?500:599);
  for(const k of ['lighting','machining','partFits','drawerBanks'])assert.deepEqual(b[k],f[k]);
  assert.equal(board(b,'drawer-0-0-face').height,board(f,'drawer-0-0-face').height);
  assert.throws(()=>move(b,0,390),/высоты/);
  assert.throws(()=>move(b,0,2182),/обработка/);
  const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
  const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
  state.items=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(b)},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
   frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation:90,x:0,z:0,elevation_mm:0}}).next;
  if(process.env.MF_HEIGHT_SCENE)writeFileSync(process.env.MF_HEIGHT_SCENE+'.'+kind,JSON.stringify({schema_version:2,...state}));
 });
}
