import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan,selectedCarcass,bodyReferenceBoard} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {nativeShelfSupports} from '../../backend/v2/cabinet_assets/planner/sekura.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {nativeRods,rodHostKey} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {panelRods} from '../../backend/v2/cabinet_assets/planner/wardrobe-rod-mesh.mjs';

const bodyMaterialId=DEFAULT_MATERIALS.body_variant_id;
const keys=['left','right','top','bottom'];
const sample=(omit,changes={})=>({...newWardrobe(),back:false,sectionShelves:[2],width:760,height:1700,depth:480,
 clearLayout:true,builtIn:{omit,mount:'bracket',...(omit.some(k=>k==='left'||k==='right')?{frontOffsets:[65,365.5]}:{})},...changes});
function create(spec,rotation=0,expectedReference=bodyMaterialId){
 const state={room:{width:5200,depth:5200,height:2800,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items[0],select(){},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId,frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{x:0,z:0,elevation_mm:0,rotation}}).next;
 const saved=selectedCarcass(a);
 assert.equal(bodyReferenceBoard(saved).body_variant_id,expectedReference);
 assert.deepEqual(saved.metadata.spec.builtIn,spec.builtIn);
 return a;
}
function dump(a,name){
 if(process.env.MF_BUILTIN_OUTPUT)writeFileSync(process.env.MF_BUILTIN_OUTPUT+'/'+name+'.json',JSON.stringify({schema_version:2,room:a.room,items:a.items}));
}
for(let mask=1;mask<16;mask++)test('Omitted cabinet boundaries and real supports · '+mask,()=>{
 const omit=keys.filter((k,i)=>mask&(1<<i));
 const spec=wardrobeSpec(sample(omit)),built=buildCarcass(spec,{idPrefix:'wardrobe',bodyMaterialId});
 const parts=new Map(built.parts.map(p=>[p.key,p.item]));
 for(const k of keys)assert.equal(parts.has(k),!omit.includes(k));
 assert.equal(parts.size,6-omit.length);
 const gap=spec.shelfGap;
 assert.equal(parts.get('shelf-0-0').width,760-2*gap-18*Number(!(mask&1))-18*Number(!(mask&2)));
 assert.doesNotMatch(wardrobeDrawing(built,'body',0,null,null,{editor:true}).svg,/NaN|undefined/);
 const diagram=wardrobeDrawing(built,'sections',0,null,null,{editor:true}).svg;
 assert.doesNotMatch(diagram,/NaN/);
 assert.equal((diagram.match(/data-opening-edge=/g)??[]).length,omit.length);
 if(mask&3)assert.match(diagram,/data-wall-support=/);
 const a=create(spec,mask%4*90),ids=new Set(a.items.map(i=>i.item_id));
 const joints=nativeCarcassJoints(a.items);
 for(const j of joints)assert.ok(ids.has(j.host_blank_id)&&ids.has(j.joined_panel_id));
 if(mask&3)assert.deepEqual(nativeShelfSupports(a.items),[]);
 else assert.ok(nativeShelfSupports(a.items).length);
 if(mask===15)assert.equal(joints.length,0);
 dump(a,'frame-'+mask);
});
test('Internal shelves keep their two real supports while wall-mounted sections have no fictitious Sekura holes',()=>{
 const f=sample(keys,{sections:3,sectionShelves:[1,2,1],width:1450});
 const a=create(wardrobeSpec(f)),posts=a.items.filter(p=>p.item_id.includes(':divider-'));
 assert.equal(posts.length,2);
 assert.equal(posts[0].height,1700);
 assert.equal(posts[1].elevation_mm,0);
 assert.deepEqual(nativeCarcassJoints(a.items),[]);
 assert.ok(nativeShelfSupports(a.items).length);
 assert.ok(a.items.filter(p=>p.item_id.includes(':shelf-1-')).every(p=>!!p.blank_binding));
 assert.ok(a.items.filter(p=>/:shelf-[02]-/.test(p.item_id)).every(p=>!p.blank_binding));
 dump(a,'divided');
});
test('A retained upright and cap can have their own thickness and finish next to the wall',()=>{
 const f=sample(['left'],{partFits:{top:{stock:16,material:'df751abe-1905-48be-8f81-680d26665f09'},
   right:{stock:25,material:'df751abe-1905-48be-8f81-680d26665f12'}}});
 const spec=wardrobeSpec(f),a=create(spec);
 const parts=Object.fromEntries(a.items.map(i=>[i.item_id.split(':').at(-1),i]));
 assert.equal(parts.top.height,16);assert.equal(parts.right.width,25);
 assert.equal(parts.top.width,735);
 assert.equal(parts['shelf-0-0'].width,735-2*spec.shelfGap);
 dump(a,'wall-stock');
});
for(const mode of ['braced','feet'])test('Roof thickness above a lower support · '+mode,()=>{
 const f={...newWardrobe(),width:700,height:1700,sectionShelves:[2],clearLayout:true,
  partFits:{top:{stock:16,material:'df751abe-1905-48be-8f81-680d26665f09'}},
  ...(mode==='feet'?{feet:{article:'86502',front:80,rear:60}}:{bottomFit:'none'})};
 const spec=wardrobeSpec(f),a=create(spec);
 assert.equal(a.items.find(i=>i.item_id.endsWith(':top')).height,16);
 assert.ok(nativeCarcassJoints(a.items).length);
 dump(a,'roof-'+mode);
 f.partFits.left=f.partFits.top;
 const mixed=create(wardrobeSpec(f));
 const lower=mode==='feet'?'bottom':'rear-brace';
 assert.equal(mixed.items.find(i=>i.item_id.endsWith(':'+lower)).width,700-16-18);
 assert.ok(nativeCarcassJoints(mixed.items).length);
});
for(const [i,omit] of [['top'],['bottom','top'],['left'],['top','left'],keys].entries())test('Rails use real posts and the actual opening height · '+i,()=>{
 const interior=omit.includes('left');
 const rods=[{id:'one',article:'22109',section:interior?1:0,level:2,anchor:'top',offset:100}];
 const spec=wardrobeSpec(sample(omit,{rods,...(interior?{sections:3,width:1800,sectionShelves:[1,2,1]}:{front:{swing:'pair',offset:90}}),
   ...(i===0?{feet:{article:'86502',front:80,rear:60}}:{}),
   ...(i===2?{partFits:{top:{stock:16,material:'df751abe-1905-48be-8f81-680d26665f09'}}}:{}),
 }));
 const a=create(spec,i%4*90),[rod]=nativeRods(a.items);
 const host=a.items.find(it=>it.item_id.endsWith(':'+rodHostKey(spec)));
 const rails=a.items.flatMap(it=>panelRods(it,a.items));
 assert.equal(rails.length,1);assert.equal(rod.position.y,host.elevation_mm+rails[0].hostY);
 assert.equal(rails[0].y,spec.height-(i===2?16:0)-100);
 assert.equal(rod.span_mm,rails[0].width);
 if(!interior)assert.equal(a.items.filter(it=>it.item_id.includes(':door-')).length,2);
 dump(a,'rail-'+i);
});
test('Different upright and roof gauges keep a single rail centred on the physical span',()=>{
 const stock16={stock:16,material:'df751abe-1905-48be-8f81-680d26665f09'};
 const stock25={stock:25,material:'df751abe-1905-48be-8f81-680d26665f12'};
 const rods=[{id:'one',article:'22109',section:0,level:2,anchor:'top',offset:100}];
 const f=sample(['bottom'],{partFits:{left:stock16,right:stock25,top:stock16},rods});
 const spec=wardrobeSpec(f),a=create(spec,270,stock16.material),[rod]=nativeRods(a.items);
 assert.equal(rod.span_mm,719);
 assert.equal(rod.position.y,1584);
 const top=a.items.find(it=>it.item_id.endsWith(':top'));
 const [view]=panelRods(top,a.items);
 assert.equal(view.left,-719/2);
 dump(a,'rail-stock');
});
test('Removed post, hinge or feet cannot be used as if present',()=>{
 const rods=[{id:'one',article:'22109',section:0,level:2,anchor:'top',offset:100}];
 assert.throws(()=>wardrobeSpec(sample(['left'],{rods})),/две стойки/);
 assert.throws(()=>wardrobeSpec(sample(['bottom'],{feet:{article:'86502',front:80,rear:60}})),/опор/);
});
test('Removing a configured part, an incompatible mechanism or a custom shelf fitting is blocked',()=>{
 for(const option of [{front:{swing:'pair',offset:90}},{back:true},{feet:{article:'86502',front:80,rear:60}},
  {partFits:{left:{grain:'width'}}},{shelfChoices:[['board/confirmat','board/95388']]}]){
   const f=sample(['left'],option),copy=structuredClone(f);
   assert.throws(()=>wardrobeSpec(f));assert.deepEqual(f,copy);
 }
 const f=sample(['left']);f.builtIn.frontOffsets=[460,465,470,471,472,473,474,475,476];
 assert.throws(()=>wardrobeSpec(f),/отметки/);
});
