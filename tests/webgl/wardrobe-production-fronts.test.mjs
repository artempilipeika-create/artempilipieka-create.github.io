import test from 'node:test';
import assert from 'node:assert/strict';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';

import {foldPose,hingePose,clearanceSession} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {hardwareReadiness} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';

const native=globalThis.MF_BLANKS_NATIVE;
function build(fields,rotation=0){
 const spec=wardrobeSpec({width:500,height:1400,depth:580,thickness:18,back:true,sections:1,sectionShelves:[2],...fields});
 const b=buildCarcass(spec,{idPrefix:'qa'}),position={x:850,z:930,rotation,elevation_mm:0};
 return placeCarcass(b,position).map(p=>({...p,assistant_carcass:{group_id:'qa',spec,position}}));
}
const upper=(opening,leaves,other={})=>({width:leaves*440+1,surround:{upper:{height:400,leaves,opening,side:'left',divider:false,
 push:{article:'72255',mount:'auto',support:'auto',heightMm:1050},...other}}});
test('one to four solid upper leaves retain real supports, mirrored pilots and tip-ons',()=>{
 for(const opening of ['swing','lift'])for(const n of [1,2,3,4])for(const rotation of [0,90,180,270]){
  const items=build(upper(opening,n),rotation);
  const doors=items.filter(i=>i.item_id.startsWith('qa:mezz-door-'));
  assert.equal(doors.length,n);
  assert.equal(doors.reduce((a,i)=>a+i.width,0)+n*3,440*n+1);
  const rows=native.hingeItems(JSON.parse(JSON.stringify(items)));
  assert.equal(rows.filter(p=>p.push_part==='body').length,n);
  for(const p of rows){
   assert.ok(items.some(i=>i.item_id===p.host_blank_id));
   assert.match(p.source_sha256,/^[a-f0-9]{64}$/);
  }
  for(const door of doors){
   const parts=rows.filter(p=>p.joined_panel_id===door.item_id);
   const inner=opening==='swing'&&/door-[12]-/.test(door.item_id);
   const axes=parts.filter(p=>p.article===(inner?'112708':'112706'));
   assert.equal(axes.length,2);
   assert.equal(parts.filter(p=>p.kitchen_loft_hardware==='spring').length,opening==='lift'?(n===1?2:1):0);
   assert.ok(axes.every(h=>h.host_blank_id.startsWith(opening==='lift'?'qa:mezz-top':inner?'qa:mezz-divider':'qa:mezz-')));
  }
 }
 assert.throws(()=>native.hingeItems(build(upper('lift',2,{height:180}))),/185/);
 assert.throws(()=>native.hingeItems(build(upper('lift',2,{massKg:15,spring:'118034'}))),/недостаточно/);
});

function application(kind,side='left',patch={}){
 const special={kind,production:true,material:kind==='thin'?'mdf':kind==='fold'?'chipboard':kind,
  thickness:kind==='thin'?12:kind==='fold'?18:6,...(kind==='fold'?{returnWidth:350,main:side==='left'?'71B7550':'170'}:{}),...patch};
 return {front:{swing:side,offset:90,hinges:{['door-'+side]:{article:'71B3550',manual:true,special}}}};
}
test('frameless stock and EXPANDO T use real thickness, independent Blum fixtures and no PVC',()=>{
 const hashes=new Set();
 for(const kind of ['glass','mirror','thin'])for(const side of ['left','right']){
  const items=build(application(kind,side),90);
  const door=items.find(i=>i.blank_axis==='front'),thickness=kind==='thin'?12:6;
  assert.equal(door.depth,thickness);
  assert.equal(door.blank_edge_code,'0000');
  const raw=native.blankNativeItem(door,null,items);
  assert.equal(raw.material_assignments.body.thickness,thickness);
  assert.deepEqual(raw.blank.cut,{width:door.width,length:door.height});
  const rows=native.hingeItems(items);
  assert.equal(rows.length,6);
  assert.equal(rows.filter(h=>h.article==='175H3100').length,3);
  assert.equal(rows.filter(h=>h.article===(kind==='thin'?'71B453T':'71B4500C')).length,3);
  hashes.add(rows[0].source_sha256);
  assert.deepEqual(hardwareReadiness({items}).issues.filter(p=>p.severity==='error'),[]);
 }
 assert.equal(hashes.size,3);
 assert.throws(()=>build(application('thin','left',{thickness:14})),/материал/);
 assert.throws(()=>native.hingeItems(build(application('glass','left',{production:undefined}))),/присадки/);
});
test('folded return uses the same four 1 mm tapes as the main leaf even with economy edging',()=>{
 for(const mode of ['economy','standard','premium']){
  const items=build({...application('fold'),edging:{mode,adhesive:'eva'},edgeThickness:2});
  const doors=items.filter(p=>p.item_id.includes('door-'));
  assert.equal(doors.length,2);
  assert.ok(doors.every(p=>p.blank_edge_code==='1111'&&p.blank_edge_thickness_mm===1));
  assert.equal(items.find(p=>p.item_id==='qa:left').blank_edge_thickness_mm,2);
 }
});
test('79T8500 keeps both cups in the primary leaf and directly supports the moving return',()=>{
 for(const side of ['left','right'])for(const rotation of [0,90,180,270]){
  const items=build(application('fold',side),rotation),sign=side==='left'?1:-1;
  const leaf=items.find(i=>i.blank_axis==='front'),other=items.find(i=>i.item_id.includes(':fold-return-'));
  assert.deepEqual([leaf.width,other.width,other.height,other.depth],[547,18,leaf.height,350]);
  const rows=native.hingeItems(items),joints=rows.filter(i=>i.article==='79T8500');
  assert.equal(joints.length,4);
  assert.equal(rows.filter(p=>p.article==='173L6100'&&p.mount_blank_id===other.item_id).length,4);
  for(const h of joints){
   const point=localPoint(h.position,rotation),face=localPoint(leaf,rotation),ret=localPoint(other,rotation);
   assert.equal(h.mount_blank_id,leaf.item_id);
   assert.equal((point.x-face.x)*sign-31.5,leaf.width/2-12.5);
   assert.equal(point.z-19,face.z-9);
   assert.equal(point.z,ret.z-175);
   assert.equal(point.x,ret.x+sign*9);
  }
  const p=foldPose(leaf,350,90);
  assert.ok(Math.abs((p.a-hingePose(leaf,90).a)*180/Math.PI+sign*60)<.00001);
  const saved=JSON.stringify(items);
  const session=clearanceSession(items,null,null,{id:'qa',degrees:()=>0});
  assert.equal(session.swing(leaf,0,90).degrees,90);
  assert.equal(JSON.stringify(items),saved);
  assert.throws(()=>native.hingeItems(items.filter(p=>p!==other)),/второй створки/);
 }
});
