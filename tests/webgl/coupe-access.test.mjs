import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {msCabinetPlan,msDefault,tracks} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {planReadyLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-ready-layouts.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {sectionWidths} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {accessWindows,bestAccess,groupAccess,requireCoupeAccess} from '../../backend/v2/cabinet_assets/planner/coupe-access.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {validateBlank} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {suggestions,evaluateLayout,sectionAccess,setPads} from '../../backend/v2/cabinet_assets/planner/coupe-options.mjs';
import {clearanceSession} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {hardwareReadiness} from '../../backend/v2/cabinet_assets/planner/hardware-readiness.mjs';
import {defaultFitting} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';

function setup(pattern='01',opts={}){
  const coupeMS161={...msDefault(),pattern,leaves:[...pattern].map(()=>[{kind:'wood',mm:null}])};
  const {fields}=planReadyLayout({...newWardrobe(),width:1800,depth:600,height:2200,coupeMS161,...opts},{id:'couple'});
  return fields;
}

const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' / '+b);
const room={width:5000,depth:3400,height:2700,features:[]};
function assembly(fields,rotation=0){
  const spec=wardrobeSpec(fields),position={x:0,z:0,elevation_mm:0,rotation};
  const b=buildCarcass(spec,{idPrefix:'qa',bodyMaterialId:'panel',frontMaterialId:'panel',backMaterialId:'hdf'});
  const items=placeCarcass(b,position).map(it=>({...it,assistant_carcass:{spec,group_id:'qa',position}}));
  const materials=Object.fromEntries(items.map(it=>[it.body_variant_id,{name:'QA',article:'qa',thickness:it.blank_thickness_mm}]));
  return {scene:{items,room},materials,name:'QA',editableB3d:true};
}

test('Two tracks preserve door order, limits and clearance on all 2 to 5 door patterns',()=>{
  for(const pattern of Object.values(tracks).flat()){
    const s=wardrobeSpec(setup(pattern)),plan=msCabinetPlan(s);
    const windows=accessWindows(plan);
    assert.ok(windows.length);
    for(const {lo,hi,shift} of windows){
      const last=[0,0];
      for(const [i,{x,lane}] of plan.leaves.entries()){
        const pos=x+shift[i];
        assert.ok(pos>=last[lane]-.00001&&pos+plan.W<=plan.B+.00001);
        assert.ok(pos>=hi-.00001||pos+plan.W<=lo+.00001);
        last[lane]=pos+plan.W;
      }
    }
    const locked=accessWindows(plan,plan.leaves.map(()=>[0,0]));
    assert.equal(bestAccess(plan,locked,100,300).status,'error');
  }
  const plan=msCabinetPlan(wardrobeSpec(setup()));
  const limit=accessWindows(plan,[[null,380],[0,null]]);
  assert.equal(bestAccess(plan,limit,1,375).status,'ok');
  assert.equal(bestAccess(plan,limit,1,376).status,'warning');
  assert.equal(bestAccess(plan,limit,1,380).status,'error');
  assert.throws(()=>msCabinetPlan({...setup(),coupeMS161:{...msDefault(),travel:[[3,-1]]}}),/ход/);
});

test('Two doors, three sections: park to either side with a measured L, swap sections or add doors',()=>{
  const f=setup(),before=structuredClone(f),{built,rows}=evaluateLayout(f);
  assert.deepEqual(sectionAccess(built.spec).map(x=>x.status),['ok','error','ok']);
  close(rows[0].gap,-293);
  close(evaluateLayout(setPads(f,1,50,50)).rows[0].gap,-243);
  const variants=suggestions(f,rows[0],rows);
  assert.deepEqual(variants.map(v=>v.kind),['pads','pads','swap','swap','doors']);
  assert.deepEqual(variants.slice(0,2).map(v=>[v.fields.drawerBanks[1].coupeLeft??0,v.fields.drawerBanks[1].coupeRight??0]),
    [[298,0],[0,298]]);
  for(const v of variants){
    const checked=evaluateLayout(v.fields);
    assert.equal(checked.rows.length,3);
    assert.ok(checked.rows.every(r=>r.status==='ok'));
    assert.equal(v.fields.rods.length,f.rods.length);
    if(v.kind==='swap')assert.equal(v.fields.rods.find(r=>r.section===1&&r.anchor==='top').offset,116);
  }
  assert.deepEqual(f,before);
  f.coupeMS161.travel=[[null,700],[null,null]];
  const stop=evaluateLayout(f);
  assert.ok(!suggestions(f,stop.rows[0],stop.rows).some(o=>o.kind==='doors'));
});

test('Automatic L supports track the selected profile, stops and actual drawer envelope; manual widths stay fixed',async()=>{
  const f=setup('010');f.dividerPositions=[490,1256];
  const auto={width:'auto'};
  const a=setPads(f,1,auto,auto),before=structuredClone(a);
  const {built,rows}=evaluateLayout(a);
  assert.deepEqual(a,before);
  assert.ok(rows.every(r=>r.status==='ok'&&r.gap>=5&&r.gap<6));
  assert.deepEqual([built.drawerBanks[1].spacerL,built.drawerBanks[1].spacerR],[93,93]);
  const saved=built.spec;
  assert.equal(wardrobeSpec(saved).drawerBanks[1].coupeLeft,93);
  saved.coupeMS161.profile='120';
  assert.equal(wardrobeSpec(saved).drawerBanks[1].coupeLeft,101);
  const locked=setPads(setup('010'),1,auto,0);
  locked.dividerPositions=[502,1145];
  locked.drawerBanks[1].faces.forEach(face=>face.width=536);
  const fixed=evaluateLayout(locked);
  assert.equal(fixed.built.drawerBanks[1].spacerL,75);
  assert.ok(fixed.rows.every(r=>r.gap>=5&&r.gap<5.5));
  assert.equal(fixed.built.drawerBanks[1].faces[0].width,536);
  const mixed=setPads(saved,1,{width:112},auto);
  mixed.coupeMS161.profile='161';
  const b=wardrobeSpec(mixed).drawerBanks[1];
  assert.deepEqual([b.coupeLeft,b.coupeRight],[112,93]);
  const short=setPads(mixed,1,{width:92},auto);
  assert.equal(evaluateLayout(short).rows[0].status,'error');
  await assert.rejects(nativeDocument(assembly(short)),/зазор|профил/);
  for(const width of [49,51.25,1201])assert.throws(()=>wardrobeSpec(setPads(f,1,{width},auto)),/Ширина/);
  const stopped=setPads(setup('010'),1,auto,auto);
  stopped.coupeMS161.travel=[[null,null],[370,470],[null,null]];
  const limited=wardrobeSpec(stopped).drawerBanks[1];
  assert.deepEqual([limited.coupeLeft,limited.coupeRight],[50,120]);
  stopped.coupeMS161.travel[1]=[370,0];
  const reversed=wardrobeSpec(stopped).drawerBanks[1];
  assert.deepEqual([reversed.coupeLeft,reversed.coupeRight],[220,50]);
  stopped.coupeMS161.travel=[[0,0],[0,0],[0,0]];
  assert.throws(()=>requireCoupeAccess(assembly(stopped).scene.items),/не освобождают/);
  a.drawerBanks[1].faces.forEach(face=>face.system='legrabox-inner-m');
  const metal=evaluateLayout(a);
  assert.equal(metal.built.drawerBanks[1].spacerL,87);
  assert.ok(metal.rows.every(r=>r.status==='ok'&&r.gap>=5));
  await nativeDocument(assembly(a));
});

test('Sliding L posts have two free strip ends, four vertical confirmats and no AKS screws or heel',async()=>{
  for(const rotation of [0,90,180,270]){
    const f=setPads(setup('010'),1,{width:68},{width:'auto'});
    if(rotation%180)Object.assign(f.drawerBanks[1],{railFamily:'concealed',opening:'push'});
    const {built}=evaluateLayout(f);
    const data=assembly(f,rotation);
    const {items}=JSON.parse(await nativeDocument(data));
    for(const side of ['left','right']){
      const id='qa:drawer-1-spacer-'+side,post=data.scene.items.find(p=>p.item_id===id);
      const nose=data.scene.items.find(p=>p.item_id===id+'-nose');
      assert.equal(nose.width,side==='left'?68:50);
      assert.equal(post.depth,built.drawerBanks[1].rail.length+(rotation%180?4:0));
      assert.equal(built.drawerBanks[1].returnFixings[side].points.length,10);
      assert.equal(nose.blank_axis,'front');
      assert.ok(!data.scene.items.some(p=>p.item_id===id+'-heel'));
      const joints=items.filter(j=>[id,id+'-nose'].includes(j.joined_panel_id));
      assert.equal(joints.length,10);
      assert.deepEqual(joints.filter(j=>j.host_blank_id===nose.item_id).map(j=>j.joint_part).sort(),['cam','cam','dowel','dowel']);
      assert.deepEqual(joints.filter(j=>j.joined_panel_id===id&&j.joint_part==='confirmat')
        .map(j=>j.joint_roll_deg).sort(),[-90,-90,90,90]);
      assert.equal(joints.filter(j=>j.joined_panel_id===nose.item_id&&j.joint_part==='confirmat'&&j.joint_roll_deg%180===0).length,2);
      assert.ok(!joints.some(j=>j.article==='12867'));
    }
  }
  const mixed=setPads(setup('010'),1,18,{width:'auto'});
  const {items}=JSON.parse(await nativeDocument(assembly(mixed)));
  assert.equal(items.filter(j=>j.host_blank_id?.endsWith('-spacer-left')&&j.aks_kind==='spacer').length,6);
  assert.equal(items.filter(j=>j.joined_panel_id?.includes('-spacer-right')&&j.joint_part).length,10);
});

test('MS 161 section changes preserve clearances, manual widths and existing fittings',()=>{
  const f=setup('010'),{rows}=evaluateLayout(f);
  close(rows[0].gap,-7/6);
  const choices=suggestions(f,rows[0],rows);
  assert.equal(choices[0].fields.drawerBanks[1].coupeLeft,18);
  assert.deepEqual(sectionWidths(choices.find(o=>o.kind==='dividers').fields),[583,562,583]);
  const bank=setPads(f,1,18,0);
  assert.equal(evaluateLayout(bank).rows[0].status,'error');
  const mixed=evaluateLayout(setPads(f,1,50,18));
  close(mixed.rows[0].a,50-7/6);close(mixed.rows[0].b,18-7/6);
  const manual=setPads(f,1,0,0);manual.drawerBanks[1].faces[0].width=570;
  assert.throws(()=>evaluateLayout(setPads(manual,1,50,0)),/ширина/);
  const thin=setPads(f,1,50,50);thin.thickness=16;
  assert.throws(()=>evaluateLayout(thin),/18 мм/);
  const swinging=setPads(f,1,18,18);delete swinging.coupeMS161;
  assert.throws(()=>evaluateLayout(swinging),/MS 161/);
  const metal=setPads(f,1,18,18);
  metal.drawerBanks[1].faces.forEach(face=>{face.system='legrabox-inner-m';});
  const data=assembly(metal);
  const m=new WardrobeMotion();m.show('qa');
  clearanceSession(data.scene.items,new Map(),null,m).drawer('1-0');
  assert.equal(m.coupeTarget.status,'ok');
});

test('Collision stops before the MS 161 post on every wall, even in the editable export',async()=>{
  for(const rotation of [0,90,180,270]){
    const data=assembly(setup('010'),rotation),{items}=data.scene;
    const rows=groupAccess(items);
    assert.equal(rows.length,3);close(rows[0].gap,-7/6);
    assert.equal(hardwareReadiness(data.scene).issues.filter(i=>i.code==='opening-coupe').length,3);
    assert.throws(()=>requireCoupeAccess(items),/Секция 2.*шуфляда 1/);
    const m=new WardrobeMotion();m.show('qa');
    const hit=clearanceSession(items,new Map(),null,m).drawer('1-0');
    close(hit.time*450,26.35);assert.ok(hit.point.every(Number.isFinite));
    await assert.rejects(nativeDocument(data),/Проверка фурнитуры.*упор/);
  }
});

test('Spacers change the box, support and hardware together, including rear depth and editable export',async()=>{
  for(const [pad,width,parts] of [[18,537,2],[50,473,6]]){
    const f=setPads(setup('010'),1,pad,pad);
    const data=assembly(f),{items}=data.scene;
    assert.equal(items.filter(a=>a.item_id.includes('-spacer-')).length,parts);
    assert.ok(items.every(i=>!validateBlank(i,room)));
    assert.equal(items.find(a=>a.item_id.endsWith('1-0-face')).width,width);
    close(groupAccess(items)[0].gap,pad-7/6);
    requireCoupeAccess(items);
    const hardware=wardrobeHardware(items);
    assert.equal(hardware.filter(i=>i.aks_kind==='spacer').length,pad===18?12:0);
    assert.equal(hardware.filter(i=>i.joint_part==='confirmat'&&i.joined_panel_id.includes('spacer')).length,0);
    assert.equal(hardware.filter(i=>i.aks_kind==='bolt').length,24);
    const doc=JSON.parse(await nativeDocument(data));
    assert.deepEqual(doc.b3d_warnings,[]);
    assert.deepEqual(doc.skipped_non_bazis,[]);
    f.depth=590;
    assert.equal(evaluateLayout(f).built.drawerBanks[1].rail.length,pad===18?450:400);
  }
});

test('50 mm spacers use the ball-slide face screws through each upright and both caps on every wall',async()=>{
  for(const rotation of [0,90,180,270]){
    const data=assembly(setPads(setup('010'),1,50,50),rotation);
    const parts=new Map(data.scene.items.map(i=>[i.item_id,i]));
    const {items}=JSON.parse(await nativeDocument(data));
    const faces=items.filter(i=>i.aks_kind==='face'&&i.joined_panel_id.endsWith('-face'));
    assert.equal(faces.length,9);
    const screws=items.filter(i=>i.joined_panel_id?.includes('-spacer-'));
    assert.equal(screws.length,24);
    const joints=new Map();
    for(const s of screws){
      assert.equal(s.article,'12867');
      assert.equal(s.aks_kind,'face');
      assert.equal(s.source_file,faces[0].source_file);
      assert.equal(s.source_sha256,faces[0].source_sha256);
      const host=parts.get(s.host_blank_id),target=parts.get(s.joined_panel_id);
      const entry=localPoint(s.position,rotation),from=localPoint(host,rotation),to=localPoint(target,rotation);
      const [dx,dz]=[[0,1],[-1,0],[0,-1],[1,0]][((s.rotation+360-rotation)%360)/90];
      // Check the head, the shared plane at 18 mm and the tip inside the receiving board.
      for(const [axis,span,dir] of [['x','width',dx],['z','depth',dz]]){
        if(dir){
          close(entry[axis],from[axis]-dir*host[span]/2);
          close(entry[axis]+dir*18,to[axis]-dir*target[span]/2);
        }
        assert.ok(Math.abs(entry[axis]+dir*30-to[axis])<target[span]/2);
        assert.ok(Math.abs(entry[axis]+dir*9-from[axis])<host[span]/2);
      }
      for(const part of [host,target])assert.ok(s.position.y>part.elevation_mm&&s.position.y<part.elevation_mm+part.height);
      const key=host.item_id+'>'+target.item_id;
      if(!joints.has(key))joints.set(key,new Set());
      joints.get(key).add(s.position.y);
    }
    assert.equal(joints.size,8);
    for(const levels of joints.values())assert.equal(levels.size,3);
  }
});

test('Doors move first, retract last and never mutate a saved assembly',()=>{
  const {scene}=assembly(setPads(setup('010'),1,18,18));
  const before=JSON.stringify(scene),m=new WardrobeMotion();
  m.show('qa');m.toggleDrawer('1-0');
  const session=clearanceSession(scene.items,new Map(),null,m);
  assert.equal(session.drawer('1-0'),null);
  const kit={children:[0,1,2,-1].map(door=>({userData:{modus:{door}},position:{x:1}}))};
  const entries=new Map([['qa:top',{group:{slidingKit:kit,userData:{}}}]]);
  let t=0;
  function tick(){const moving=m.step(t+=50);m.pose(entries,scene.items);return moving;}
  tick();tick();assert.equal(m.extension,0);assert.ok(m.coupePose.some(Boolean));
  for(let i=0;i<30&&tick();i++);
  assert.equal(m.extension,1);const pose=kit.children.map(p=>p.position.x);
  assert.notEqual(pose[1],1);assert.equal(pose[3],1);
  m.close();tick();tick();
  assert.ok(m.extension>0);assert.deepEqual(kit.children.map(p=>p.position.x),pose);
  for(let i=0;i<30&&tick();i++);
  assert.equal(m.id,null);assert.ok(kit.children.every(p=>p.position.x===1));
  assert.equal(JSON.stringify(scene),before);
});

test('A single obstructed edge needs only one support, on its own side',()=>{
  for(const [positions,left,right] of [[[560,1156],50,0],[[590,1186],0,50]]){
    const f=setup('010');f.dividerPositions=positions;
    const {rows}=evaluateLayout(f);
    const options=suggestions(f,rows[0],rows).filter(v=>v.kind==='pads');
    assert.equal(options.length,1);
    const bank=options[0].fields.drawerBanks[1];
    assert.deepEqual([bank.coupeLeft??0,bank.coupeRight??0],[left,right]);
    requireCoupeAccess(assembly(options[0].fields).scene.items);
  }
});

test('Physical access is checked for a tray and lift and considers the side of a narrow pull-out',()=>{
  for(const [sku,result] of [['115595','ok'],['115596','ok'],['115597','error'],['123799','error']]){
    const f=setup();
    delete f.drawerBanks;delete f.shelfChoices;delete f.shelfLevels;delete f.rods;
    f.sectionShelves=[1,1,1];f.dividerPositions=[583,1163];
    f.fittings=[defaultFitting(sku,{section:1,level:0})];
    const {rows}=evaluateLayout(f);
    assert.equal(rows[0].status,result);
    assert.equal(rows[0].key,f.fittings[0].id);
  }
});
