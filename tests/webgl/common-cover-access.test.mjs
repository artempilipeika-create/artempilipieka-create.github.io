import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {applyAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {localPoint,worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {readWardrobeRow,appendWardrobe,equalWardrobes,prepareWardrobeRow,rowWalls} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {commonCover} from '../../backend/v2/cabinet_assets/planner/wardrobe-common-cover.mjs';
import {approachGaps,rodAxes,accessMessages} from '../../backend/v2/cabinet_assets/planner/room-access.mjs';
import {mountingMarks,openingWarning} from '../../backend/v2/cabinet_assets/planner/panel-opening-hardware.mjs';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';

const room={width:3000,depth:3000,height:2700,setup_complete:true};
function rowOfThree(wall){
 const state={room,items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items[0],
  select(){},refresh(){},supportsElevation:true,material:id=>id===DEFAULT_MATERIALS.body_variant_id?{length:2800,width:2070,thickness:18}:null});
 const row=readWardrobeRow(a,wall);
 appendWardrobe(a.room,row);appendWardrobe(a.room,row);
 equalWardrobes(a.room,row);
 for(const entry of row.cabinets){
  entry.materials.bodyMaterialId=DEFAULT_MATERIALS.body_variant_id;
  Object.assign(entry.fields,{height:2000,sectionShelves:[0],back:false,
   rods:[{id:'one',article:'72536',section:0,level:0,anchor:'top',offset:120}]});
 }
 applyAssistantPlan(a,prepareWardrobeRow(a,row));
 return a;
}
for(const [wall,rotation] of Object.entries(rowWalls))test('A common worktop and a vertical decorative face use installed cabinet boundaries · '+wall,()=>{
 const a=rowOfThree(wall),old=structuredClone(a.items),top=a.items.find(p=>p.item_id.endsWith(':top'));
 const {boards,run}=commonCover(a,top,{front:24});
 assert.equal(boards.length,2);
 assert.equal(boards[0].rotation,rotation);
 assert.equal(boards[0].width,2000);
 assert.equal(boards[0].elevation_mm,top.elevation_mm+top.height);
 assert.equal(boards[0].depth,top.depth+24);
 assert.equal(localPoint(boards[0],rotation).z,localPoint(top,rotation).z+12);
 assert.deepEqual(boards.map(b=>b.blank_edge_code),['1111','1111']);
 const decor=commonCover(a,top,{kind:'decor',height:120,grain:'width',breaks:[run[0].id]}).boards;
 assert.equal(decor.length,2);assert.equal(decor[0].height,120);assert.equal(decor[0].width,1000);
 assert.equal(decor[1].blank_grain.axis,'width');
 assert.deepEqual(a.items,old);
 assert.throws(()=>commonCover(a,top,{sheet:{length:1000,width:1700,trim:20}}),/длиннее/);
 assert.throws(()=>commonCover(a,top,{kind:'decor',height:1000}));
 if(process.env.MF_COVER_OUTPUT&&wall==='A'){
  for(const [key,parts] of Object.entries({worktop:boards,decor}))
   writeFileSync(process.env.MF_COVER_OUTPUT+'/'+key+'.json',JSON.stringify({schema_version:2,room,items:[...a.items,...parts]}));
 }
});
test('Both rail holders use measured catalogue centres for approach and cut conflicts',()=>{
 for(const wall of Object.keys(rowWalls)){
  const a=rowOfThree(wall),id=a.items[0].assistant_carcass.group_id;
  const parts=a.items.filter(p=>p.assistant_carcass.group_id===id);
  const axes=rodAxes(parts);
  assert.equal(axes.length,6);
  const gaps=approachGaps(a.items,room,parts,axes,{diameter:45,tip:25});
  assert.equal(gaps.length,6);assert.ok(gaps.every(g=>g.kind.includes('22631')));
  const {marks}=mountingMarks(parts);
  const found=marks.get(id+':left').filter(m=>m.name.includes('22631'));
  assert.equal(found.length,3);
  const [{u,v}]=found;
  assert.match(openingWarning(parts.find(p=>p.item_id===id+':left'),
    {x:u-5,y:v-5,w:10,h:10,kind:'rect'},found),/22631/);
 }
});
test('Rear cam access follows the cup side, and its real centre warns before machining',()=>{
 for(const rotation of [0,90,180,270]){
  const host=blankItem({item_id:'a:left',name:'Стойка',axis:'side',partWidth:500,length:800,thickness:18,
   ...worldPoint({x:-309,z:0},rotation),rotation});
  const back=blankItem({item_id:'a:back',name:'Стенка',axis:'back',partWidth:800,length:600,thickness:18,
   ...worldPoint({x:0,z:-241},rotation),rotation});
  const cam={joint_part:'cam',joint_back_face:true,joint_roll_deg:0,rotation,joined_panel_id:back.item_id,
   host_blank_id:host.item_id,position:{...worldPoint({x:-300,z:-241},rotation),y:200}};
  const [approach]=approachGaps([host,back],room,[host,back],[cam]);
  assert.equal(approach.gap,1250);
  assert.deepEqual(localPoint(approach.point,rotation),{x:-266,z:-250});
 }
});
test('A perpendicular service hole can pass a bit but reject a cylinder or the hand',()=>{
 for(const rotation of [0,90,180,270]){
  const side=(id,x)=>blankItem({item_id:id,name:'Стойка',axis:'side',partWidth:500,length:800,thickness:18,
    ...worldPoint({x,z:0},rotation),rotation});
  const host=side('a:left',-9),b=side('b:right',-127);
  host.assistant_carcass={group_id:'a',name:'Шкаф 1'};b.assistant_carcass={group_id:'b',name:'Шкаф 2'};
  b.blank_cutouts=[{kind:'circle',x:225,y:375,w:50,h:50}];
  const screw={joint_part:'confirmat',host_blank_id:host.item_id,joined_panel_id:'shelf',rotation,position:{x:0,y:400,z:0}};
  const parts=[host,{item_id:'shelf'}],gap=tool=>approachGaps([host,b],room,parts,[screw],tool)[0];
  assert.ok(gap({diameter:46}).gap>500);
  assert.equal(gap({diameter:55,tip:110}).gap,110);
  assert.equal(gap({diameter:70,tip:119,bitDiameter:8}).gap>500,true);
  const hit=gap({diameter:36,tip:30,handDiameter:80,gripStart:100});
  assert.equal(hit.gap,100);assert.equal(hit.contact,'Место для руки');
  assert.match(accessMessages([hit],200)[0].message,/соседнего шкафа/);
  assert.equal(gap({bitDiameter:52,diameter:54,tip:150}).gap,100);
  assert.throws(()=>gap({handDiameter:20,diameter:35}),/руки/);
 }
});
