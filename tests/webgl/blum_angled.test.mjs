import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {angledKits,angledRecord,anglePlan,angleDocument} from '../../backend/v2/cabinet_assets/planner/blum-angled.mjs';

const rows=JSON.parse(gunzipSync(readFileSync(new URL('../../backend/v2/mf_fittings.json.gz',import.meta.url))));
const selection={key:Object.keys(angledKits)[0],side:'left',span:320,height:720,depth:400};
const material={variant_id:'e549391e-1adc-4564-91ca-0267c9a80584',name:'QA',thickness:18};

test('Blum angled kits · exact hinge, wedge and mounting plate from the directory',()=>{
 const keys=new Set(rows.map(angledRecord).filter(Boolean));
 assert.equal(Object.keys(angledKits).length,84);
 assert.deepEqual([...keys].sort(),Object.keys(angledKits).sort());
 assert.equal(angledRecord(['Blum','Петли','Неверная планка (47)',['79B9454','173H7100','171A5500']]),undefined);
 for(const k of Object.values(angledKits)){
  assert.match(k.sha,/^[0-9a-f]{64}$/);
  assert.ok(k.file.includes(k.sha.slice(0,10)));
  assert.ok(readFileSync(new URL('../../backend/v2/cabinet_assets/'+k.photo.slice('/account/'.length),import.meta.url)).length>250);
 }
});

test('Blum angled kits · both hands, material, projection, clearance, drilling and mirrors',()=>{
 for(const [key,k]of Object.entries(angledKits)){
  const state={...selection,key},a=anglePlan(state),b=anglePlan({...state,side:'right'});
  assert.equal(a.width,b.width);
  assert.ok(a.end.x<=state.span+.001&&a.end.x>state.span-.501);
  assert.equal(-a.center.x,b.center.x);
  assert.equal(a.center.z,b.center.z);
  assert.equal(a.axes.length,2);
  assert.equal(anglePlan({...state,height:900}).axes.length,3);
  assert.equal(a.width,Math.floor((320/Math.cos(k.angle*Math.PI/180)+(k.cup??21.5)-k.radius)*2+.000001)/2);
  if(k.reverseBevel){
   assert.ok(k.axis>=28&&k.tb>=1&&k.axis+18*Math.tan(k.reverseBevel*Math.PI/180)>k.depth+k.diameter/2);
   assert.ok(k.cup>=18.5);
  }else if(k.shift){
   assert.ok(k.shift*Math.cos(k.angle*Math.PI/180)>.94);
   assert.equal(k.bevel,Math.max(0,k.angle));
   // Plate pilot ends behind the bevel, even when drilled through the thicker side.
   assert.ok(k.axis>Math.tan(k.bevel*Math.PI/180)*k.depth+k.diameter/2);
  }else assert.ok(a.start>=.9);
  for(const side of ['left','right']){
   const doc=angleDocument({...state,side},material,material,'Test','angle');
   const [wall,leaf,...hinges]=doc.items;
   assert.equal(leaf.target.width,a.width);assert.equal(leaf.target.height,717);
   assert.equal(leaf.blum_angular_source,k.sha);
   if(['glass','mirror'].includes(k.kind)){
    assert.equal(leaf.target.depth,6);assert.equal(leaf.blank.edge_code,'0000');
    assert.equal(leaf.blank.front_material,k.kind);assert.equal(leaf.material_assignments.body.thickness,6);
    assert.ok(leaf.production_note.includes(k.kind==='mirror'?'не сверлить':'до закалки'));
   }
   assert.equal(wall.blum_bevel_source,k.bevel||k.reverseBevel?k.sha:undefined);
   assert.equal(hinges.length,2);
   for(const h of hinges){
    assert.equal(h.position.z,k.shift||0);assert.equal(h.source_sha256,k.sha);
    assert.equal(h.door_side,side);assert.equal(h.article,k.article);
    assert.equal(h.joined_panel_id,leaf.blank_item_id);assert.equal(h.host_blank_id,wall.blank_item_id);
   }
  }
 }
 for(const v of [{height:720.1},{key:'constructor'},{depth:99},{side:'up'},{span:179}]){
  assert.throws(()=>anglePlan({...selection,...v}));
 }
 const large=Object.keys(angledKits).find(key=>angledKits[key].angle===50);
 assert.throws(()=>anglePlan({...selection,key:large,span:580}));
});
