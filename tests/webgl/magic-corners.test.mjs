import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createContext, runInContext} from 'node:vm';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {magicLayout,magicCorners,magicOffset} from '../../backend/v2/cabinet_assets/planner/kitchen-magic-corner.mjs';
import {nativeBaskets} from '../../backend/v2/cabinet_assets/planner/kitchen-baskets.mjs';
import {clearanceSession} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';

function fields(article='114073',swing='right',hinge='18845'){
 const f=Object.assign(kitchenFields('base-corner'),{shelves:0,swing,hinge});
 f.workshop.magicCorner=article;
 return f;
}
function build(f,rotation=0){
 const spec=kitchenSpec(f),b=buildCarcass(spec,{idPrefix:'corner'});
 const position={rotation,x:1800,z:1600,elevation_mm:0};
 return placeCarcass(b,position).map(it=>({...it,assistant_carcass:{spec,group_id:'corner',position}}));
}
function auto(f){
 assert.throws(()=>kitchenSpec(f),e=>{Object.assign(f,e.magicFit);return !!e.magicFit;});
 return f;
}

test('AKS corner fit counts the panel and rear groove, reports each shortage, rejects conflicts',()=>{
 const f=fields();
 assert.throws(()=>kitchenSpec(f),e=>e.message.includes('18 мм')&&e.message.includes('20 мм'));
 auto(f);
 assert.equal(f.width,1068);assert.equal(f.depth,530);
 const s=kitchenSpec(f);
 assert.equal(kitchenFields('base-corner',s).workshop.magicCorner,'114073');
 assert.throws(()=>magicLayout({...s,backMount:{kind:'groove',offset:12,width:3.5}}),e=>e.magicFit.depth===546);
 assert.throws(()=>magicLayout({...s,height:685}),e=>e.magicFit.height===686);
 for(const change of [{shelves:1},{workshop:{...s.workshop,sink:true}},{kitchenModel:'wall-corner'},
    {workshop:{...s.workshop,magicCorner:'other'}}])assert.throws(()=>magicLayout({...s,...change}));
 const ordinary=kitchenSpec(kitchenFields('base-corner'));
 assert.equal(magicLayout(ordinary),null);
 assert.deepEqual(nativeBaskets(build(kitchenFields('base-corner'))),[]);
});

for(const article of ['114073','112515'])for(const swing of ['right','left']){
 const side=swing==='right'?'left':'right',sign=side==='left'?-1:1;
 test(article+' '+side+' uses a single pinned fragment on the bottom in all quadrants',()=>{
  const f=auto(fields(article,swing));
  for(const rotation of [0,90,180,270]){
   const items=build(f,rotation),bottom=items.find(i=>i.item_id==='corner:bottom');
   const out=nativeBaskets(items);assert.equal(out.length,1);const [row]=out;
   const source=magicCorners[article].sides[side];
   assert.equal(row.article,article);assert.equal(row.source_sha256,source.sha);
   assert.equal(row.wardrobe_fitting,source.key);assert.equal(row.source_file,source.file);
   assert.equal(row.host_blank_id,bottom.item_id);assert.equal(row.joined_panel_id,'corner:'+side);
   const p=localPoint(row.position,rotation),base=localPoint(bottom,rotation);
   assert.equal(row.position.y,bottom.elevation_mm+18);
   assert.equal(p.x-base.x,sign*(f.width/2-18));assert.equal(p.z-base.z,bottom.depth/2);
   assert.equal(source.baskets.length,4);
   assert.throws(()=>nativeBaskets(items.filter(i=>i.item_id!=='corner:door-'+swing)));
  }
 });
 for(const hinge of ['18845','79B9550'])test(article+' '+side+' clears '+hinge+' at 90°, stops at a partly open door',()=>{
  const f=auto(fields(article,swing,hinge));
  assert.equal(f.width,article==='112515'&&side==='left'?(hinge==='79B9550'?1071:1070):1068);
  const items=build(f,side==='left'?90:270),factory=new MeshFactory({room:{width:4000,height:2700,depth:3500},items,material:()=>null});
  const entries=new Map(items.map(it=>[it.item_id,{group:factory.build(it)}]));
  const m=new WardrobeMotion();m.show('corner');
  const session=clearanceSession(items,entries,null,m);
  assert.equal(session.drawer('magic'),null);m.defaultDegrees=50;
  assert.ok(session.drawer('magic').time<1/3);
  m.defaultDegrees=90;m.toggleDrawer('magic');m.step(0,true);m.pose(entries,items);
  const parts=entries.get('corner:bottom').group.children.filter(p=>p.userData.magicCorner);
  assert.equal(parts.length,4);
  for(const piece of parts){
   const {role,x,z}=piece.userData.magicCorner,shift=magicOffset(role,sign,1);
   assert.equal(piece.position.x,x+shift.x*.001);assert.equal(piece.position.z,z+shift.z*.001);
  }
  m.close();m.step(3000,true);m.pose(entries,items);
  for(const p of parts)assert.equal(p.position.x,p.userData.magicCorner.x);
 });
}
test('the first pair clears the front before traversing, the second waits for the carriage',()=>{
 assert.deepEqual(magicOffset('near',-1,1/3),{x:-0,z:550});
 assert.deepEqual(magicOffset('far',1,2/3),{x:325,z:0});
 assert.deepEqual(magicOffset('far',1,1),{x:325,z:495});
 assert.deepEqual(magicOffset('base',-1,1),{x:0,z:0});
});
test('BASIS importer and planner agree on both source pins and reject changed assemblies',()=>{
 const source=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const ctx=createContext({require:createRequire(import.meta.url),process,console});
 runInContext(source.slice(0,source.lastIndexOf('(function main()')),ctx);
 const pins=runInContext('MAGIC_CORNER_SOURCES',ctx);
 for(const kit of Object.values(magicCorners))for(const side of ['left','right']){
  const v=kit.sides[side],pin=pins[v.key];
  assert.equal(pin.sha,v.sha);assert.equal(pin.article,kit.article);assert.equal(pin.side,side);
  assert.equal(Boolean(pin.holeList),kit.series==='FOCUS');assert.equal(Boolean(pin.titleAt),kit.series==='ICON');
  assert.match(pin.payloadSHA,/^[a-f0-9]{64}$/);
  assert.throws(()=>ctx.magicCornerBuffer(Buffer.from('other'),pin),/Изменился/);
 }
});
