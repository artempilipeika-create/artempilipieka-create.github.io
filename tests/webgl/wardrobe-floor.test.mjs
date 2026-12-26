import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {nativeFeet} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {frameSetting} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {blanksCSV} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {plinthFeet} from '../../backend/v2/cabinet_assets/planner/plinth-options.mjs';
import {drawModusFrame,frameMaterial} from '../../backend/v2/cabinet_assets/planner/modus-frame-mesh.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {Group,MeshStandardMaterial} from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';

function setup(feet,front={},extra={}){
 const spec=wardrobeSpec({width:900,height:2100,depth:580,thickness:18,sections:1,sectionShelves:[1],
   back:false,front:{swing:'pair',offset:90,...front},feet:{article:'86502',front:48,rear:50,...feet},...extra});
 const built=buildCarcass(spec,{idPrefix:'floor',bodyMaterialId:'case',frontMaterialId:'face'});
 const position={x:850,z:970,rotation:0,elevation_mm:0};
 const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{spec,group_id:'floor',position}}));
 const part=key=>items.find(i=>i.item_id==='floor:'+key);
 return {built,items,part};
}
const frontZ=i=>i.z+i.depth/2;
for(const height of [60,100,120,150]){
 test('floor doors preserve the envelope and keep hinge drilling above the bottom · '+height,()=>{
  const article=plinthFeet.find(f=>f.height===height).article;
  const orig=setup({article});
  for(const gap of [5,10,12,30])for(const front of [48,80,138]){
   const {part,items,built}=setup({article,floorGap:gap,front,plinthMaterial:'front'});
   assert.equal(part('door-left').elevation_mm,gap);
   assert.equal(part('bottom').elevation_mm,height);
   assert.equal(part('door-right').height+gap,2100+height-1.5);
   assert.equal(built.envelope.height,orig.built.envelope.height);
   const p=part('plinth');
   assert.equal(p.body_variant_id,'face');
   assert.equal(p.height,height-3);
   assert.equal(p.blank_edge_code,'1111');
   assert.equal(frontZ(part('bottom'))-frontZ(p),front-48);
   const legs=nativeFeet(items);
   assert.equal(legs.length,6);
   assert.equal(Math.max(...legs.map(l=>l.position.z)),frontZ(p)-48);
   for(const side of ['left','right']){
    const hinges=doorHinges(part('door-'+side),items);
    assert.ok(hinges.length>=4);
    assert.ok(hinges.every(h=>h.position.y>=height+18+32));
    assert.ok(hinges.every(h=>h.host_blank_id===part(side).item_id));
   }
  }
 });
}
test('M6 no double lift, drilling hosts and shelf elevations stay put, no automatic plinth',()=>{
 for(const bottomFit of ['inset','overlay']){
  const feet={article:'118779',front:50};
  const a=setup(feet,{},{bottomFit}),b=setup({...feet,floorGap:4},{},{bottomFit});
  assert.equal(b.part('door-right').elevation_mm,4);
  assert.equal(b.part('plinth'),undefined);
  for(const key of ['bottom','top','left','right','shelf-0-0']){
   assert.equal(b.part(key).elevation_mm,a.part(key).elevation_mm);
  }
  assert.deepEqual(nativeFeet(b.items),nativeFeet(a.items));
  assert.equal(nativeFeet(b.items).filter(x=>x.host_blank_id.endsWith(':bottom')).length,bottomFit==='overlay'?6:2);
 }
});
test('lower band only, preserve shelf seam, manual toe board and both edge returns',()=>{
 const division={scope:'all',shelf:0,section:0,above:'pair',below:'pair'};
 const trim={kind:'filler',width:50,start:'plinth',heightMode:'assembly',bottom:0,split:'auto'};
 const extra={overallWidth:1000,surround:{left:trim,right:trim}};
 const a=setup({},{division},extra);
 const b=setup({floorGap:12,left:'side',right:'side',plinthMaterial:'custom'},{division},extra);
 for(const side of ['left','right']){
   const key='door-upper-'+side;
   assert.equal(a.part(key).elevation_mm,b.part(key).elevation_mm);
   assert.equal(a.part(key).height,b.part(key).height);
   assert.equal(b.part('door-lower-'+side).elevation_mm,12);
   assert.equal(b.part('plinth-'+side).body_variant_id,'custom');
   assert.equal(b.part('plinth-'+side).blank_edge_code,'1111');
 }
});
test('impossible mounting positions fail explicitly',()=>{
 for(const floorGap of [0,101,-1,1.5])assert.throws(()=>setup({floorGap}),/зазор от пола/i);
 assert.throws(()=>setup({front:47}),/отступы/i);
 const lower=setting=>setup({floorGap:12},{hinges:{'door-left':setting}});
 assert.throws(()=>lower(frameSetting('MF 10')),/крепятся к дну/);
 assert.throws(()=>lower(frameSetting('MZ 13',null,{finish:'A21',mount:'inset',glass:['reeded']})),/вкладная/i);
 assert.throws(()=>frameSetting('MF 70',null,{finish:'A21',mount:'overlay',glass:['reeded']}));
});
test('reeded inserts in 3D, drawing, and parts list',()=>{
 for(const id of ['reeded','reeded-bronze','reeded-graphite']){
  const hinge=frameSetting('MZ 13',null,{finish:'A21',mount:'overlay',glass:[id]});
  const {built,items}=setup({floorGap:12},{hinges:{'door-left':hinge}});
  assert.ok(wardrobeDrawing(built,'fronts').svg.includes('data-reeded="'+id+'"'));
  assert.match(blanksCSV(items),/рифлёное/);
 }
 const view={materials:new Map()},base=new MeshStandardMaterial();
 const material=frameMaterial(view,base,['#b5d5db',.43,45],false);
 assert.equal(material.map.repeat.x,45);
 assert.equal(material.bumpMap,material.map);
 assert.equal(frameMaterial(view,base,['#b5d5db',.43],false).map,null);
});
test('Modus ribs follow the uprights on both faces of each glass pane',()=>{
 const factory=new MeshFactory({material:()=>null},()=>{});
 for(const id of ['reeded','reeded-bronze','reeded-graphite','clear']){
  const hinge=frameSetting('MZ 13',null,{finish:'A21',mount:'overlay',glass:[id]});
  const {part}=setup({floorGap:12},{hinges:{'door-left':hinge,'door-right':hinge}});
  for(const side of ['left','right']){
   const group=new Group();
   drawModusFrame(factory,group,part('door-'+side),false,.001);
   const pane=group.children.find(m=>m.userData.role==='glass');
   const map=pane.material.map;
   if(id==='clear'){assert.equal(map,null);continue;}
   const {position,normal,uv}=pane.geometry.attributes;
   assert.equal(pane.material.bumpMap,map);
   for(const z of [-1,1]){
    const corners=Array.from({length:position.count},(_,i)=>i).filter(i=>normal.getZ(i)===z);
    assert.equal(corners.length,4);
    for(const i of corners){
     const dx=position.getX(i)-position.getX(corners[0]);
     const cycles=(uv.getX(i)-uv.getX(corners[0]))*map.repeat.x;
     assert.ok(Math.abs(cycles-dx*80)<1e-4,'the pattern must vary only across the width, at a constant 12.5 mm pitch');
    }
   }
  }
 }
});
