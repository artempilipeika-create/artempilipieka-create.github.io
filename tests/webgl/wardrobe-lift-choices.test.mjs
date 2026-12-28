import test from 'node:test';
import assert from 'node:assert/strict';
import {clearanceSession,hingePose} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {upperMass,upperLiftPlan,upperPosts,planLoftHardware} from '../../backend/v2/cabinet_assets/planner/kitchen-loft-hardware.mjs';
import {independentLift} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {liftDrawing,liftEnvelope,springRows} from '../../backend/v2/cabinet_assets/planner/opening-envelope.mjs';
import {surroundDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-drawing.mjs';
import {isVento,poseVento,ventoPreviewPart,ventoTransform} from '../../backend/v2/cabinet_assets/planner/vento-preview.mjs';
import {fittingCatalogue} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {loftFragmentIssue} from '../../backend/v2/cabinet_assets/planner/kitchen-loft-hardware.mjs';
import {hardwareReadiness} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';

const upper={height:410,divider:false,leaves:2,side:'left',opening:'lift',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050}};
const liftMass={density:730,glassG:0,profileG:0,handleG:0,extraG:110};
const base={width:1000,height:2080,depth:580,thickness:18,sections:1,sectionShelves:[0],back:true,clearLayout:true};
const room={width:4200,depth:3600,height:2800,setup_complete:true};
function sample(settings){
 const s=wardrobeSpec({...base,...settings});
 const built=buildCarcass(s,{idPrefix:'q'});
 const items=built.items.map(i=>({...i,assistant_carcass:{spec:s,group_id:'q'}}));
 const motion=new WardrobeMotion();motion.show('q');
 return {s,built,items,motion};
}
test('legacy automatic choice stays unchanged, exact component weights and forces agree',()=>{
 const ordinary=upperLiftPlan({...upper,leaves:1},497);
 assert.equal(ordinary.count,2);
 assert.equal(ordinary.mass,497*407*18*700/1e9);
 const selected={...upper,liftMass,springSide:'right'};
 assert.equal(upperMass(selected,497),(497*407*18*730/1e6+110)/1000);
 assert.equal(upperLiftPlan(selected,497).article,'115812');
 assert.equal(upperLiftPlan({...selected,spring:'118034'},497),null);
 assert.equal(upperLiftPlan({...selected,spring:'118034',springSide:'both'},497).count,2);
 assert.equal(upperMass({...upper,liftMass:{panelG:1000,glassG:250,profileG:120,handleG:42,extraG:20}},400),1.432);
 assert.throws(()=>upperMass({...selected,massKg:3},497));
 assert.throws(()=>upperLiftPlan({...selected,liftAngle:91},497));
 assert.equal(independentLift(410,{...selected,liftAngle:63}).liftAngle,63);
});
for(const springSide of ['left','right','both'])test('chosen AKS side uses the actual outer or centre panel and matching native side · '+springSide,()=>{
 const u={...upper,liftMass,springSide,liftAngle:58};
 const {built,items}=sample({surround:{upper:u}});
 assert.equal(upperPosts(1000,u).get('divider'),0);
 const graphic=liftDrawing(built,surroundDrawing(built,'upper-fronts'));
 assert.match(graphic.svg,/data-lift-diagram/);
 assert.match(graphic.svg,/346 мм/);
 for(const row of springRows(u,1000)){
  const door=items.find(i=>i.item_id==='q:'+row.key);
  const plan=planLoftHardware(door,items);
  assert.equal(plan.issue,'');
  const springs=plan.parts.filter(r=>r.kitchen_loft_hardware==='spring');
  assert.equal(springs.length,springSide==='both'?2:1);
  assert.equal(plan.parts.length,springs.length+2);
  assert.equal(loftFragmentIssue(plan.parts),'');
  assert.match(loftFragmentIssue([{...springs[0],source_sha256:''}]),/заблокирована/);
  assert.match(loftFragmentIssue([{...springs[0],loft_side:'other'}]),/заблокирована/);
  assert.deepEqual(springs.map(r=>r.loft_side),row.sides);
  for(const p of springs){
   assert.equal(p.article,row.article);
   assert.ok(items.some(i=>i.item_id===p.host_blank_id));
   const host=row.key.endsWith(p.loft_side)?p.loft_side:'divider';
   assert.equal(p.host_blank_id,'q:mezz-'+host);
   assert.match(p.source_sha256,/^[a-f0-9]{64}$/);
   assert.ok(p.source_file.includes(p.loft_side==='left'?'слева':'справа'));
  }
  assert.ok(planLoftHardware(door,items.filter(i=>i.item_id!==springs[0].host_blank_id)).issue);
 }
});
test('lift side view uses the same moving corners as the 3D leaf and checks trim, ceiling and neighbour',()=>{
 const {items,motion}=sample({surround:{upper:{...upper,liftAngle:58}}});
 const leaf=items.find(i=>i.item_id==='q:mezz-door-left');
 for(const angle of [0,15,58,90]){
  const pose=hingePose(leaf,angle),q=liftEnvelope(leaf.height,leaf.depth,angle);
  const front=pose.dz+leaf.depth/2*(Math.cos(pose.pitch)-1);
  assert.ok(Math.abs(q.corners[1][0]-front)<.001);
  assert.ok(q.reach>=front-.001&&q.reach-front<1.01);
 }
 motion.defaultDegrees=0;motion.audit=true;
 assert.equal(clearanceSession(items,null,room,motion).swing(leaf,0,90).contact,null);
 const ceiling=clearanceSession(items,null,{...room,height:leaf.elevation_mm+leaf.height-2},motion).swing(leaf,0,90);
 assert.match(ceiling.contact?.obstacle??'',/Потолок/);
 for(const name of ['Закладная','Ручка соседнего модуля']){
  const obstacle={item_id:'q:trim-test',name,x:leaf.x,z:leaf.z+240,elevation_mm:leaf.elevation_mm+170,width:70,depth:28,height:90,
   ...(name==='Закладная'?{assistant_carcass:leaf.assistant_carcass}:{})};
  const hit=clearanceSession([...items,obstacle],null,room,motion).swing(leaf,0,90);
  assert.ok(hit.degrees>0&&hit.degrees<90);
  assert.equal(hit.contact.obstacle,name);
 }
});
test('VENTO nine catalogue models share an articulated preview, grip stays vertical, close restores original pose',()=>{
 assert.equal(Object.keys(fittingCatalogue).filter(variant=>isVento({variant})).length,9);
 const r={variant:'123793',id:'test'},motion=new WardrobeMotion();
 const m=()=>({userData:{},position:{x:.5,y:.25,z:.4},rotation:{x:0}});
 const group={children:Array.from({length:6},m)};
 group.children.forEach((v,i)=>ventoPreviewPart(v,r,i));
 motion.show('q');motion.setVento(r.id,90);motion.step(0,true);
 poseVento(group,motion.vento);
 assert.equal(group.children[0].position.z,.4);assert.equal(group.children[1].rotation.x,0);
 assert.ok(group.children[3].rotation.x>1.5);
 assert.equal(group.children[5].rotation.x,0);assert.ok(group.children[5].position.z>1);
 assert.ok(Math.abs(ventoTransform(5,90).z-607.9)<1e-6);
 motion.close();motion.step(0,true);poseVento(group,motion.vento);
 for(const v of group.children){assert.equal(v.rotation.x,0);assert.equal(v.position.z,.4);}
});
test('VENTO lowering stops at doors, nearby cupboard and room wall and leaves production data intact',()=>{
 const f={id:crypto.randomUUID(),variant:'123793',section:0,level:0,offset:0};
 const {items,motion}=sample({width:600,fittings:[f]});
 const saved=structuredClone(items);
 const reach=(rows,r=room)=>clearanceSession(rows,null,r,motion).vento(f.id,0,90);
 assert.equal(reach(items).degrees,90);
 const wall=reach(items,{...room,depth:1000});
 assert.ok(wall.degrees<90&&wall.contact);
 const side={item_id:'other',name:'Сосед',width:600,height:2080,elevation_mm:0,depth:100,x:0,z:475};
 const hit=reach([...items,side]);
 const report=hardwareReadiness({items:[...items,side],room});
 assert.ok(report.issues.some(i=>i.code==='opening-vento'&&i.severity==='warning'));
 assert.equal(hit.contact.obstacle,'Сосед');assert.ok(hit.degrees>0&&hit.degrees<90);
 motion.setVento(f.id,hit.degrees);motion.step(0,true);
 assert.equal(clearanceSession([...items,side],null,room,motion).vento(f.id,hit.degrees,0).degrees,0);
 const door={...side,item_id:'q:door-left',assistant_carcass:items[0].assistant_carcass,blank_axis:'front',depth:18,z:301};
 motion.defaultDegrees=0;
 assert.ok(reach([...items,door]).contact);
 assert.deepEqual(items,saved);
});
