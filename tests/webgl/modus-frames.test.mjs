import test from 'node:test';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import assert from 'node:assert/strict';
import {mirrorKey,mirrorSetting,checkMirror} from '../../backend/v2/cabinet_assets/planner/modus-frame-ui.mjs';
import {frameInfo,framePlan,frameSetting,frameCodes} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {drawModusFrame} from '../../backend/v2/cabinet_assets/planner/modus-frame-mesh.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {selectLeafFrame} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {blanksCSV,validateBlank} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {kitchenFields,kitchenSpec,vitrineWidths} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';

const id='3b4c4804-3abe-420e-b0ff-519483511056';
function place(spec,rotation=0){
 const built=buildCarcass(spec,{idPrefix:id}),position={x:850,z:970,rotation,elevation_mm:0};
 return placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,group_id:id,position}}));
}
const front=code=>({swing:'pair',offset:90,autoHinges:true,hinges:{'door-left':frameSetting(code),'door-right':frameSetting(code)}});
const wardrobe=code=>wardrobeSpec({width:806,height:1003,depth:570,thickness:18,sections:2,sectionShelves:[1,1],back:true,front:front(code)});

test('Modus · only the 17 verified Blum combinations, both hands and all four room rotations',()=>{
 assert.equal(frameCodes.length,17);
 for(const code of ['MF 10','MF 20','MF 50','MF 70','constructor','__proto__'])assert.equal(frameInfo(code),null);
 for(const [i,code] of frameCodes.entries()){
  const items=place(wardrobe(code),90*(i%4));
  const adapter=new StateAdapter({state:()=>({items,room:{width:6000,depth:4500,height:3000}}),material:()=>null});
  for(const item of items)assert.equal(adapter.validate(item,items),'');
  const def=frameInfo(code),plan=framePlan(code,400,1000);
  for(const side of ['left','right']){
   const door=items.find(it=>it.item_id.endsWith(':door-'+side));
   assert.equal(door.blank_front_frame,code);
   assert.deepEqual([door.width,door.height,door.depth,door.blank_edge_code,door.body_variant_id],[400,1000,def.depth,'0000',null]);
   assert.ok(!validateBlank(door),validateBlank(door));
   const b=blankNativeItem(door,null,items);
   assert.deepEqual(b.modus_frame,{code,side});
   assert.match(b.source_file,/^[^\\/]+\.fr3d$/);
   assert.match(b.source_sha256,/^[a-f0-9]{64}$/);
   assert.equal(blanksCSV([door]).trim().split('\n').length,6);
   const rows=nativeDoorHinges(door,items);
   assert.equal(rows.length,2*plan.count);
   assert.ok(rows.every((r,j)=>r.door_side===side&&r.article===(j%2?'175H3100':def.article.split('-')[0])));
   const meshes=[];
   drawModusFrame({acquire:(k,g)=>g(),mesh:(g,m,geo)=>{geo.computeBoundingBox();meshes.push(geo.boundingBox);},
    box:(g,m,w,h,t)=>assert.deepEqual([w,h,t],[plan.glass.width,plan.glass.height,4])},{},door,false,.001);
   assert.equal(meshes.length,def.grip?5:4);
   assert.ok(meshes.every(b=>!b.isEmpty()&&Number.isFinite(b.max.z)));
   assert.ok(validateBlank({...door,blank_thickness_mm:18}));
  }
 }
});
test('Modus · dimensions, handed MF 60, grip, mass and return to existing Z1',()=>{
 const l=framePlan('MF 60',400,1000),r=framePlan('MF 60',400,1000,true);
 assert.deepEqual(l.bars.map(b=>b.length),[986.4,986.4,396.9,396.9]);
 assert.deepEqual([l.glass.width,l.glass.height,l.glass.x,r.glass.x,l.glass.z],[334,994,51.5,14.5,3.1]);
 assert.equal(r.bars[1].sku,'MF 62');
 assert.equal(framePlan('MF 32',400,1000).bars[2].length,378.8);
 assert.equal(framePlan('MZ 07',400,1000).def.article,'71B950A');
 assert.equal(framePlan('MF 35',400,1000).handle.length,250);
 assert.throws(()=>framePlan('MF 35',400,379));
 assert.throws(()=>framePlan('MZ 07',451,1000));
 assert.throws(()=>framePlan('MZ 07',450,1501));
 assert.throws(()=>framePlan('MF 10',400,1000));
 assert.equal(framePlan('MZ 01',400,1000,false,18).count,5);
 const f=front('MF 60');
 assert.ok(selectLeafFrame(f,'door-left','Z1'));
 assert.deepEqual(f.hinges['door-left'],{article:'71T950A-ONS',plate:'175H3100'});
 assert.ok(selectLeafFrame(f,'door-right','board'));
 assert.equal(f.hinges['door-right'].modusFrame,undefined);
});
test('Modus · kitchen retains different profiles when reopened',()=>{
 for(const id of ['base-vitrine','wall-vitrine']){
  const fields=kitchenFields(id);
  fields.hingeSettings={'door-left':frameSetting('MF 35'),'door-right':frameSetting('MF 60')};
  const spec=kitchenSpec(fields),again=kitchenSpec(kitchenFields(id,spec));
  assert.deepEqual(again.front.hinges,fields.hingeSettings);
  const items=place(again);
  assert.deepEqual(items.filter(p=>p.blank_front_frame).map(p=>p.blank_front_frame),['MF 35','MF 60']);
 }
});

test('MZR · mirror the grip, keep real cut lengths, glass and end clearances',()=>{
 for(const [code,B,E] of [['MZ 01',19,19],['MZ 02',19,8],['MZ 04',50,15],['MZ 13',45,8]]){
  for(const style of ['MZR 01','MZR 02']){
   const option={style,divs:[330,650],row:1};
   const plans=[false,true].map(right=>framePlan(code,440,1000,right,null,option));
   assert.equal(plans[0].pull.x+80+plans[1].pull.x,440);
   for(const p of plans){
    assert.equal(p.pull.y,330);
    assert.equal(p.pull.projection,style==='MZR 01'?28:15);
    assert.equal(p.panes.length,3);
    assert.equal(p.panes[1].height,310);
    assert.equal(p.panes.reduce((sum,g)=>sum+g.height,0),p.glass.height-20);
    assert.deepEqual(p.rails.filter(b=>b.sku==='MZS 01').map(b=>b.length),[440-2*B,440-2*B]);
    assert.equal(p.rails.filter(b=>b.sku==='MZS 02').reduce((n,b)=>n+b.length,0),2*(440-2*E)-80);
   }
  }
 }
 const grip={style:'MZ 13-01',center:370};
 for(const right of [false,true]){
  const p=framePlan('MZ 13-01',440,1000,right,null,grip);
  assert.equal(p.panes.length,1);
  assert.equal(p.handle.y+p.handle.v*125,370);
  assert.equal(p.bars[right?0:1].sku,grip.style);
 }
 assert.throws(()=>framePlan('MZ 13-01',400,2100,false,null,grip));
 for(const divs of [[50],[980],[300,339],[300,200],[]])
  assert.throws(()=>framePlan('MZ 04',400,1000,false,null,{style:'MZR 01',row:1,divs}));
});

test('MZR · preview, paired Blum axes and native order use the same physical leaf',()=>{
 const option={style:'MZR 01',divs:[90,500],row:2};
 const spec=wardrobe('MZ 01');
 spec.front.hinges['door-left']=frameSetting('MZ 01',option);
 const drawing=wardrobeDrawing(buildCarcass(spec,{idPrefix:id}),'fronts');
 assert.match(drawing.svg,/data-modus-grip="door-left"/);
 assert.doesNotMatch(drawing.svg,/data-modus-grip="door-right"/);
 const items=place(spec,270),[left,right]=['left','right'].map(side=>items.find(p=>p.item_id.endsWith(':door-'+side)));
 const axes=d=>nativeDoorHinges(d,items).filter(h=>h.wardrobe_blum_part==='hinge').map(h=>h.position.y-d.elevation_mm);
 assert.equal(axes(left).length,3);
 assert.deepEqual(axes(left),axes(right));
 for(const y of axes(left))assert.ok(option.divs.every(axis=>Math.abs(axis-y)>55));
 assert.deepEqual(blankNativeItem(left,null,items).modus_frame.handle,option);
 assert.ok(!blankNativeItem(right,null,items).modus_frame.handle);
 const meshes=[],boxes=[];
 drawModusFrame({acquire:(k,g)=>g(),mesh:(g,m,geo)=>{geo.computeBoundingBox();meshes.push(geo.boundingBox);},
  box:(g,m,w,h,t)=>boxes.push([m,w,h,t])},{},left,false,.001);
 assert.equal(meshes.length,8);
 assert.ok(meshes.every(b=>!b.isEmpty()&&Number.isFinite(b.max.z)));
 assert.equal(boxes.filter(p=>p[0]==='glass').length,3);
 assert.match(blanksCSV([left]),/MZS 02/);
});

test('Mirror only across an actual pair or the outer sides of the same row',()=>{
 const f={swing:'pair',division:{scope:'all',above:'pair',below:'pair'}};
 assert.equal(mirrorKey(f,'door-lower-left'),'door-lower-right');
 assert.equal(mirrorKey(f,'door-upper-right'),'door-upper-left');
 f.division.below='left';
 assert.equal(mirrorKey(f,'door-lower-left'),undefined);
 assert.equal(mirrorKey({swing:'left'},'door-left'),undefined);
 assert.equal(mirrorKey({swing:'pair'},'door-upper-left'),undefined);
 for(const swing of ['triple','four']){
  assert.equal(mirrorKey({swing},'door-section-0-left'),'door-section-1-right');
  assert.equal(mirrorKey({swing},'door-section-0-right'),undefined);
 }
});

test('Modus · asymmetric pair retains finished widths, independent dividers, opposite drilling and grip',()=>{
 const spec=wardrobe('MZ 01'),f=spec.front;
 const option={style:'MZR 02',divs:[90,600],row:2};
 f.hinges['door-left']=frameSetting('MZ 01',option);
 f.hinges['door-right']={article:'112595'};
 f.widthMode='manual';f.leafWidths={'door-left':372.5};
 const [left,right]=buildCarcass(spec).doors;
 assert.deepEqual([left.width,right.width],[372.5,427.5]);
 const before=structuredClone(f);
 assert.throws(()=>mirrorSetting(f,left,{...right,width:451}),/450/);
 assert.throws(()=>mirrorSetting(f,left,{...right,key:'door-upper-right'}),/парную/);
 assert.deepEqual(f,before);
 const copy=mirrorSetting(f,left,right);
 assert.deepEqual(copy,f.hinges['door-left']);
 assert.notEqual(copy.modusHandle.divs,option.divs);
 f.hinges['door-right']=copy;
 const built=buildCarcass(spec);
 checkMirror(built,left,right);
 assert.deepEqual(built.doors.map(p=>p.width),[372.5,427.5]);
 const items=place(spec,90);
 const levels=[];
 for(const d of built.doors){
  const leaf=items.find(p=>p.item_id.endsWith(':'+d.key));
  const native=blankNativeItem(leaf,null,items).modus_frame;
  assert.deepEqual([native.code,native.side,native.handle],['MZ 01',d.side,option]);
  const hinges=nativeDoorHinges(leaf,items).filter(p=>p.wardrobe_blum_part==='hinge');
  assert.equal(hinges.length,3);
  assert.ok(hinges.every(h=>h.host_blank_id.endsWith(':'+d.side)));
  levels.push(hinges.map(h=>h.position.y));
  const plan=framePlan(native.code,d.width,d.height,d.side==='right',null,native.handle);
  assert.ok(plan.panes.every(p=>p.width===d.width-30));
  assert.deepEqual(plan.rails.filter(r=>r.sku==='MZS 01').map(r=>r.length),[d.width-38,d.width-38]);
  assert.equal(plan.pull.x,d.side==='left'?d.width-99:19);
  assert.equal(plan.pull.y,600);
 }
 assert.deepEqual(levels[0],levels[1]);
 copy.modusHandle.divs[1]=500;
 assert.equal(option.divs[1],600);
});

test('Modus · mirror all profiles right to left without scaling grip or copying the opposite leaf width',()=>{
 for(const code of frameCodes){
  const f=front(code);
  const option=code==='MZ 13-01'?{style:code,center:320}:undefined;
  f.hinges['door-right']=frameSetting(code,option);
  const [a,b]=['right','left'].map((side,i)=>({key:'door-'+side,width:i?390:420,height:1000}));
  const next=mirrorSetting(f,a,b);
  assert.deepEqual(next,f.hinges[a.key]);
  const plan=framePlan(next.modusFrame,b.width,b.height,false,null,next.modusHandle);
  assert.equal(plan.glass.width,390-frameInfo(code).dx);
  if(option)assert.deepEqual([plan.handle.x,plan.handle.y],[390,195]);
 }
});

test('Kitchen vitrines · asymmetric widths persist, recalculate after resizing, no manual split for other cabinets',()=>{
 for(const id of ['base-vitrine','wall-vitrine','tall-vitrine']){
  const fields={...kitchenFields(id),swing:'pair',width:606,vitrineLeftWidth:260};
  fields.hingeSettings={'door-left':frameSetting('MZ 04'),'door-right':frameSetting('MZ 13-01')};
  assert.deepEqual(vitrineWidths(fields),[260,340]);
  const spec=kitchenSpec(fields),[left,right]=buildCarcass(spec).doors;
  assert.deepEqual([left.width,right.width],[260,340]);
  fields.hingeSettings['door-left']=mirrorSetting(spec.front,right,left);
  const saved=kitchenSpec(fields);
  checkMirror(buildCarcass(saved),right,left);
  const next=kitchenFields(id,saved);
  assert.equal(next.vitrineLeftWidth,260);
  assert.deepEqual(kitchenSpec(next).front,saved.front);
  next.width=600;
  assert.deepEqual(buildCarcass(kitchenSpec(next)).doors.map(p=>p.width),[260,334]);
  next.vitrineLeftWidth=599;
  assert.throws(()=>kitchenSpec(next),/остаток/);
  delete next.vitrineLeftWidth;
  assert.equal(kitchenSpec(next).front.widthMode,undefined);
  assert.deepEqual(buildCarcass(kitchenSpec(next)).doors.map(p=>p.width),[297,297]);
 }
 const other={...kitchenFields('wall-swing'),swing:'pair',vitrineLeftWidth:260};
 assert.equal(kitchenSpec(other).front.widthMode,undefined);
});
