import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {surroundDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-drawing.mjs';
import {chooseUpperJoint} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-ui.mjs';
import {nativeTrimRows} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-native.mjs';

const options={idPrefix:'wardrobe',bodyMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',frontMaterialId:'389a2abc-c6e2-5214-a41b-60054320d0ff'};
const build=(surround,extra={})=>buildCarcass(wardrobeSpec({width:1000,overallWidth:1000,overallHeight:2400,height:2400,depth:580,thickness:18,
 sections:1,sectionShelves:[0],back:true,clearLayout:true,surround,...extra}),options);
function placed(b,name){
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec:b.spec},{...options,rowPosition:{x:0,z:0,elevation_mm:b.spec.elevation,rotation:90}});
 assert.ok(plan.next.length);
 if(process.env.MF_TRIM10_DIR)writeFileSync(process.env.MF_TRIM10_DIR+'/'+name+'.json',JSON.stringify({...state,schema_version:2,items:plan.next}));
 return plan.next;
}
const strip={shape:'strip',height:80,inset:0,finish:'front',fit:'body'};
const lower={height:60,gapLeft:10,gapRight:20,gap:5};
const side={kind:'filler',width:100,start:'floor',bottom:0,heightMode:'assembly',split:'auto'};
const custom={...side,lap:'return',faceFinish:'body',returnFinish:'front',fixing:{kind:'bracket',count:4}};
const item=(b,key)=>b.parts.find(p=>p.key===key).item;
test('Independent top and lower strips occupy real space and retain cabinet height',()=>{
 const b=build({lower,cap:strip},{elevation:70});
 const bot=item(b,'trim-lower-decor'),top=item(b,'trim-cap-decor-0-strip');
 assert.equal(bot.elevation_mm,5);
 assert.equal(bot.width,970);
 assert.equal(bot.x,-5);
 assert.equal(top.elevation_mm+top.height,2400);
 assert.equal(b.spec.height,2250);
 assert.equal(b.envelope.minY,-65);
 assert.match(surroundDrawing(b,'surround').svg,/data-lower-strip/);
 placed(b,'strips');
 const plinth=build({lower},{feet:{article:'86502',front:70,rear:60}});
 assert.ok(item(plinth,'plinth').z+9<=item(plinth,'trim-lower-decor').z-9);
 placed(plinth,'plinth');
 assert.throws(()=>build({lower}),/места/);
 assert.throws(()=>build({lower:{height:50,gapLeft:950}},{elevation:60}),/Длина/);
});
test('Both side joints track overall widths and keep original fragments isolated',()=>{
 const a={left:custom,right:side,cap:{...strip}};
 const b=build(a),face=item(b,'trim-left-face'),post=item(b,'trim-left-return');
 assert.equal(face.width,82);
 assert.equal(post.depth,82);
 assert.equal(face.x+face.width/2,post.x-9);
 assert.equal(face.z+9,post.z+41);
 assert.equal(face.body_variant_id,options.bodyMaterialId);
 assert.equal(post.body_variant_id,options.frontMaterialId);
 const full=placed(b,'custom');
 assert.throws(()=>nativeTrimRows(full,()=>({name:'Дуб',thickness:18})),/подтверждённого/);
 assert.match(surroundDrawing(b,'surround').svg,/data-trim-joint="over"/);
 assert.equal(b.envelope.sides.left.h,2400);
 assert.equal(b.envelope.capLength,800);
 chooseUpperJoint(a,'over');
 const over=build(a);
 assert.equal(over.envelope.sides.left.h,2320);
 assert.equal(over.envelope.capLength,1000);
 assert.equal(item(over,'trim-cap-decor-0-strip').width,1000);
 placed(over,'over');
 chooseUpperJoint(a,'body');
 assert.deepEqual(build(a).spec,b.spec);
 assert.throws(()=>build({left:{...custom,width:42}}),/58/);
 assert.throws(()=>build({left:{...custom,fixing:{kind:'confirmat',count:-3}}}),/Количество/);
});
test('With existing signed trim and independent material selection the donor is retained',()=>{
 const b=build({left:{...side,returnFinish:'front'},cap:{height:80,fit:'over'}});
 const rows=nativeTrimRows(placed(b,'original'),()=>({name:'Дуб',thickness:18}));
 const row=[...rows.values()].find(r=>r?.wardrobe_trim.kind==='right');
 assert.equal(row.source_file,'MF_Trim_Right.fr3d');
 assert.equal(row.wardrobe_trim.panels.length,2);
});
test('An additional ceiling base and upper trim retain individual hardware and edges',()=>{
 const cap={shape:'double',height:100,depth:90,inset:18,fit:'body',stripHeight:100,stripInset:0,
  fixing:{kind:'confirmat',count:6},stripSettings:{finish:'front',edge:'none',fixing:{kind:'bracket',count:3}}};
 const built=build({cap});
 assert.equal(item(built,'trim-cap-strip-top').blank_edge_code,'0000');
 assert.equal(item(built,'trim-cap-strip-top').body_variant_id,options.frontMaterialId);
 placed(built,'joined');
});
test('Changing a side material on a reopened cabinet affects only that board',()=>{
 const first=placed(build({left:side,right:side,lower,cap:strip},{elevation:70}),'reopen');
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:first};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>first[0],select(){},refresh(){},material:()=>null});
 const spec=JSON.parse(JSON.stringify(first[0].assistant_carcass.spec));
 spec.surround.left.faceFinish='body';
 spec.surround.left.returnFinish='front';
 spec.surround.lower.edge='none';spec.surround.cap.edge='front';
 const update=prepareAssistantPlan(adapter,{action:'update',spec});
 const lookup=key=>update.next.find(it=>it.item_id.endsWith(':'+key));
 assert.equal(lookup('trim-left-face').body_variant_id,options.bodyMaterialId);
 assert.equal(lookup('trim-left-return').body_variant_id,options.frontMaterialId);
 assert.equal(lookup('trim-right-face').body_variant_id,options.frontMaterialId);
 assert.equal(lookup('trim-right-return').body_variant_id,options.bodyMaterialId);
 assert.equal(lookup('trim-lower-decor').blank_edge_code,'0000');
 assert.equal(lookup('trim-cap-decor-0-strip').blank_edge_code,'1000');
});
