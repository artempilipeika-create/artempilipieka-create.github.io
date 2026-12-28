import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {frontRegions,sizedFrontDivision,rekeyBand} from '../../backend/v2/cabinet_assets/planner/wardrobe-front-edit.mjs';
import {mountedFront,reverseCoveredFront,changeRowOpening,changeRowPanel} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-ui.mjs';
import {frameSetting} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {adaptOptions} from '../../backend/v2/cabinet_assets/planner/modus-options.mjs';
import {mirrorHandle} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-layout.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {mountKey} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const cabinet=()=>({...newWardrobe(),width:1080,height:1800,depth:600,sections:4,sectionShelves:[1,2,1,1],clearLayout:true});
const material=DEFAULT_MATERIALS.body_variant_id;
function scene(fields,tag){
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const items=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(fields)},{bodyMaterialId:material,
   frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{x:0,z:0,elevation_mm:0,rotation:90}}).next;
 if(process.env.MF_SUPPORTED_DIR)writeFileSync(process.env.MF_SUPPORTED_DIR+'/'+tag+'.json',JSON.stringify({schema_version:2,room:state.room,items}));
 return items;
}
test('An inner bay uses two real posts, follows its shelves and reverses the handle without moving the leaf',()=>{
 const f=cabinet(),selected=frontRegions(f,'left',0).find(item=>item.followLevel===1);
 assert.match(selected.name,/Секция 2 · ниша 2/);
 const initial=mountedFront(f,'left',selected),a=initial.fields;
 assert.equal(initial.focus,'door-right');
 assert.equal(mountKey(a,initial.focus),'divider-0');
 a.front.handles={'door-right':{edge:'right',from:'center',offset:0,article:'116550',inset:50}};
 a.front.leafMaterials={'door-right':material};
 const old=structuredClone(a),leaf=build(a).doors[0];
 const next=reverseCoveredFront(a,new Map([['door-right','previous']]),leaf.width);
 const b=next.fields,reversed=build(b).doors[0];
 assert.equal(next.focus,'door-left');
 assert.equal(next.sourceKeys.get('door-left'),'previous');
 assert.equal(mountKey(b,next.focus),'divider-1');
 assert.equal(b.front.handles[next.focus].edge,'left');
 assert.equal(b.front.leafMaterials[next.focus],material);
 for(const key of ['left','bottom','width','height'])assert.equal(reversed[key],leaf[key]);
 assert.equal(leaf.side,'left');assert.equal(reversed.side,'right');
 assert.deepEqual(a,old);
 const items=scene(b,'reversed'),door=items.find(i=>i.item_id.endsWith(':door-left'));
 assert.equal(door.body_variant_id,material);assert.ok(doorHinges(door,items).length>=2);
 b.height+=60;b.width+=100;
 assert.ok(build(b).doors[0].width>leaf.width);assert.ok(build(b).doors[0].bottom>leaf.bottom);
 scene(b,'resized');
});
test('Two middle sections and fixed free spans use the selected post without inventing a missing opposite post',()=>{
 const f=cabinet(),range=frontRegions(f,'left',0).find(z=>z.followSections===2);
 assert.match(range.name,/Секции 2–3/);
 const a=mountedFront(f,'left',range).fields,next=reverseCoveredFront(a);
 assert.equal(mountKey(next.fields,next.focus),'divider-2');scene(next.fields,'double');
 const hand=mountedFront(f,'left',{supportDivider:0,span:203.5,low:175.5,high:1275.5}).fields;
 assert.equal(build(hand).doors[0].width,200.5);scene(hand,'manual');
 assert.throws(()=>reverseCoveredFront(hand),/нет стойки/);
 assert.throws(()=>mountedFront(f,'left',{supportDivider:2,span:450,low:0,high:1800}),/границы/);
 assert.throws(()=>mountedFront(f,'left',{supportDivider:7,span:240,low:0,high:1800}),/стойки/);
});
test('Reversing an outer door to a divider can retain the same nominal key and its existing decor',()=>{
 const f=cabinet(),a=mountedFront(f,'left',frontRegions(f,'left')[0]).fields;
 a.front.handles={'door-left':{edge:'right',from:'center',offset:0,article:'116550',inset:50}};
 const b=reverseCoveredFront(a);
 assert.equal(b.focus,'door-left');assert.equal(b.fields.front.handles[b.focus].edge,'left');
 assert.equal(build(a).doors[0].left,build(b.fields).doors[0].left);
 assert.equal(reverseCoveredFront(b.fields).fields.front.handles['door-left'].edge,'right');
});
test('Three and four leaf splits keep every existing divider, exterior reveal and finish',()=>{
 const f={...newWardrobe(),width:592,height:1600,depth:600,sections:2,sectionShelves:[1,2],clearLayout:true,
  dividerPositions:[253],front:{swing:'left',offset:90,leafMaterials:{'door-left':material},
   reveals:{'door-left':{left:2,top:2.5,right:2}},handles:{'door-left':{edge:'right',from:'center',offset:0,article:'116550',inset:36}}}};
 const before=structuredClone(f),source=new Map([['door-left','existing']]);
 const split=options=>sizedFrontDivision(f,build(f),'door-left',{columns:3,rows:1,...options},source);
 for(const [tag,opt] of [['triple',{seams:[138.5,280]}],['right',{pairSide:'right',seams:[280,435]}],['four',{columns:4,seams:[141,280,438]}]]){
  const {fields,sourceKeys}=split(opt),b=build(fields);
  assert.deepEqual(fields.dividerPositions,[253]);
  assert.deepEqual(fields.sectionShelves,[1,2]);
  assert.equal(b.doors.length,opt.columns??3);
  assert.deepEqual([...sourceKeys.values()],Array(b.doors.length).fill('existing'));
  assert.equal(Object.keys(fields.front.handles).length,1);
  assert.equal(b.doors[0].left,2);
  assert.equal(b.doors.at(-1).left+b.doors.at(-1).width,590);
  assert.deepEqual(Object.values(fields.front.leafMaterials),Array(b.doors.length).fill(material));
  assert.ok(b.doors.some(d=>d.hostKey==='divider-0'));
  scene(fields,tag);
 }
 assert.throws(()=>split({seams:[143,295]}),/осью стойки/);
 assert.throws(()=>split({seams:[180.25,280]}),/0,5/);
 assert.deepEqual(f,before);
 f.front.reveals['door-left'].right=3;
 assert.throws(()=>split({seams:[140,280]}),/зазор/);
});
test('A supporting post is optional and explicit for an empty case, never through an existing shelf',()=>{
 const f={...newWardrobe(),width:590,height:1600,depth:600,front:{swing:'right',offset:90}};
 const split=addPost=>sizedFrontDivision(f,build(f),'door-right',{columns:4,rows:1,seams:[142,300,433],addPost});
 assert.throws(()=>split(false),/стойку/);
 const a=split(true).fields;
 assert.equal(a.sections,2);assert.deepEqual(a.dividerPositions,[273]);scene(a,'added');
 f.sectionShelves=[1];assert.throws(()=>split(true),/стойку/);
 assert.equal(f.sections,1);
});
const four=()=>({...newWardrobe(),width:1600,height:1550,depth:600,sections:4,sectionShelves:[0,0,0,0],
 dividerPositions:[373,773,1173],clearLayout:true,front:{swing:'four',offset:90,hingeDivider:1}});
test('Four real leaves retain two separate board finishes, a silver mirror and MF 60 reeded glass',()=>{
 const f=four(),a='door-section-0-left',b='door-section-0-right',c='door-section-1-left',d='door-section-1-right';
 const frame=(code,mount,glass)=>frameSetting(code,null,{...adaptOptions(code,null,{},mount),glass:[glass]});
 f.front.hinges={[c]:frame('MF 35','half','mirror'),[d]:frame('MF 60','overlay','reeded')};
 f.front.leafMaterials={[a]:material,[b]:DEFAULT_MATERIALS.front_variant_id};
 f.front.handles={[a]:{edge:'right',from:'center',offset:0,article:'116550',inset:50}};
 const before=structuredClone(f);
 const items=scene(f,'mixed'),leaf=k=>items.find(p=>p.item_id.endsWith(':'+k));
 assert.equal(leaf(a).body_variant_id,material);assert.equal(leaf(b).body_variant_id,DEFAULT_MATERIALS.front_variant_id);
 assert.equal(leaf(c).blank_front_frame,'MF 35');assert.equal(leaf(d).blank_front_frame,'MF 60');
 const next=changeRowOpening(f,a,'right');
 assert.equal(next.front.handles[a].edge,'left');
 assert.equal(mountKey(next,a),'divider-0');
 assert.deepEqual(next.front.hinges[c],before.front.hinges[c]);
 assert.deepEqual(next.front.hinges[d],before.front.hinges[d]);
 scene(next,'reversed-row');
 const solid=changeRowPanel(f,c,'board');
 assert.equal(mountKey(solid,c),'divider-1');
 assert.equal(build(solid).doors.find(door=>door.key===c).frame,undefined);
 assert.deepEqual(solid.front.hinges[d],before.front.hinges[d]);
 scene(solid,'inner-board');
 assert.deepEqual(f,before);
});
test('Reversing one fitted row mirrors only its own drawer allowance and leaves its neighbour alone',()=>{
 const f=four(),a='door-section-0-left';
 f.sectionShelves=[1,0,0,1];
 f.shelfLevels=[[{mode:'floor',mm:680}],[],[],[{mode:'floor',mm:680}]];
 const bank=side=>({kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}],
    railLength:450,swingPads:{[side]:'return',[side+'Width']:78,[side+'Depth']:490}});
 f.drawerBanks=Array(67).fill(null);f.drawerBanks[0]=bank('left');f.drawerBanks[66]=bank('right');
 const next=changeRowOpening(f,a,'right');
 assert.deepEqual(next.drawerBanks[0].swingPads,bank('right').swingPads);
 assert.deepEqual(next.drawerBanks[66],f.drawerBanks[66]);
 const parts=build(next).parts;
 assert.ok(parts.some(p=>p.key==='drawer-0-spacer-right'));
 assert.ok(!parts.some(p=>p.key==='drawer-0-spacer-left'));
 scene(next,'row-pads');
});
test('Changing the hand in a horizontal band moves only the spacer in that band',()=>{
 const f={...newWardrobe(),width:600,height:1900,depth:600,sectionShelves:[2],clearLayout:true,
  shelfLevels:[[{mode:'floor',mm:610},{mode:'floor',mm:1250}]],
  front:{swing:'left',offset:90,division:{section:0,shelf:0,above:'left',below:'left',scope:'all'}}};
 const bank={kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null}],
  railLength:450,swingPads:{left:'return',leftDepth:485,leftWidth:78}};
 f.drawerBanks=[structuredClone(bank),null,null,structuredClone(bank)];
 const next=rekeyBand(f,'above','right',597,mirrorHandle).fields;
 assert.deepEqual(next.drawerBanks[0].swingPads,bank.swingPads);
 assert.deepEqual(next.drawerBanks[3].swingPads,{right:'return',rightDepth:485,rightWidth:78});
 scene(next,'band-pads');
});
