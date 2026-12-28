import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {slopedPanels,slopeDefaults,measuredProfile,parseProfile} from '../../backend/v2/cabinet_assets/planner/sloped-panels.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {openingPoints,openingSegments,openingError,mirrorOpening,workshopOpening} from '../../backend/v2/cabinet_assets/planner/panel-openings.mjs';
const room={width:5000,height:2700,depth:3600};
const op={kind:'slope',w:400,h:300,fromX:false,fromY:true,x:0,y:0,bands:{slope:1}};
test('the removed corner and retained diagonal mirror about either axis',()=>{
 for(const item of [op,mirrorOpening(op,'X'),mirrorOpening(op,'Y'),mirrorOpening(mirrorOpening(op,'X'),'Y')]){
  const pts=openingPoints(item,400,1200);
  assert.equal(pts.length,3);
  assert.equal(workshopOpening(item,400,1200).outline.length,3);
  assert.ok(pts.some(([x,y])=>x===(item.fromX?400:0)&&y===(item.fromY?1200:0)));
  const [[a,b],[c,d]]=openingSegments(item,400,1200)[0].points;
  assert.equal(Math.hypot(c-a,d-b),500);
  assert.equal(openingError({blank_width_mm:400,blank_length_mm:1200,blank_thickness_mm:18,blank_cutouts:[item]}),'');
 }
 assert.ok(openingError({blank_width_mm:399,blank_length_mm:1200,blank_thickness_mm:18,blank_cutouts:[op]}));
});
test('both eaves and stair profiles follow the installed height and horizontal clearances',()=>{
 for(const axis of ['across','along'])for(const reverse of [true,false]){
  const config={...slopeDefaults,axis,...(reverse?{high:1450,low:2300}:{})};
  const {items}=slopedPanels(config,room,'stock');
  assert.equal(items.length,12);
  const cuts=items.filter(i=>i.blank_cutouts);
  assert.equal(cuts.length,axis==='across'?2:3);
  assert.ok(cuts.every(i=>i.blank_cutouts[0].fromX===reverse));
  assert.ok(items.every(i=>i.elevation_mm+i.height<=2270));
  assert.ok(items.every(i=>i.body_variant_id==='stock'));
 }
});
test('oversize, invalid and overcrowded sloped cabinets are refused before insert',()=>{
 for(const props of [{width:3600},{high:2950},{rear:-1},{low:470,shelves:11},{columns:0},{width:450,columns:8}]){
  assert.throws(()=>slopedPanels({...slopeDefaults,...props},room,'stock'));
 }
});
const survey={...room,measurements:{confirmation:true,walls:[{wall:'a',levels:[
 {offset_mm:650,ceiling_delta_mm:-300,floor_delta_mm:8},
 {offset_mm:50,ceiling_delta_mm:-900,floor_delta_mm:-4},
 {offset_mm:1850,ceiling_delta_mm:-600,floor_delta_mm:2},
]}]}};
function exportPanels(plan,label){
 if(process.env.MF_SLOPE_OUTPUT)writeFileSync(process.env.MF_SLOPE_OUTPUT+'/'+label+'.json',JSON.stringify({
  schema_version:2,room:{...room,setup_complete:true},items:plan.items}));
}
test('Steep slopes never put a rear rail or a shelf above the shorter supporting post',()=>{
 for(const span of [18,100,280])for(const columns of [1,2,4]){
  const frontProfile=[{x:0,height:1400},{x:span,height:2300},{x:1200-span,height:2300},{x:1200,height:1400}];
  const plan=slopedPanels({...slopeDefaults,frontProfile,columns},room,DEFAULT_MATERIALS.body_variant_id);
  const sides=plan.items.filter(i=>i.blank_axis==='side').map(p=>p.height+p.elevation_mm);
  for(const [i,bay] of plan.openings.entries()){
   assert.ok(bay.ceiling<=Math.min(sides[i],sides[i+1]));
   assert.ok(bay.levels.every(y=>y+18<bay.ceiling));
   const rib=plan.items.find(p=>p.name.endsWith('ребро '+(i+1)));
   assert.ok(rib.elevation_mm+rib.height<=Math.min(sides[i],sides[i+1]));
  }
 }
});
test('One or several front leaves follow the same flat summit without posts forced at the eaves',()=>{
 for(const columns of [1,2,3,5,7]){
  const profile=parseProfile('0 1600\n480 2400\n730 2400\n1200 1840');
  const plan=slopedPanels({...slopeDefaults,columns,frontProfile:profile},room,DEFAULT_MATERIALS.body_variant_id);
  const faces=plan.items.filter(i=>i.blank_axis==='front');
  assert.equal(faces.length,columns);
  assert.equal(plan.items.filter(i=>i.blank_axis==='side').length,columns+1);
  for(const leaf of faces){
   assert.equal(openingError(leaf),'');
   const W=leaf.blank_width_mm,start=leaf.x+room.width/2-slopeDefaults.offset-W/2;
   for(const dx of [0,W/2,W,...profile.map(p=>p.x-start).filter(v=>v>0&&v<W)]){
    let h=leaf.elevation_mm+leaf.height;
    for(const c of leaf.blank_cutouts??[]){
     const dist=c.fromX?W-dx:dx;
     if(dist<c.w)h-=c.h*(1-dist/c.w);
    }
    assert.ok(h<=plan.height(start+dx)-3+1e-6&&h>=plan.height(start+dx)-4.1);
   }
  }
  if(columns===1){
   assert.equal(faces[0].blank_cutouts.length,2);
   assert.deepEqual(faces[0].blank_cutouts.map(c=>c.w),[478.5,468.5]);
   exportPanels(plan,'summit');
  }
 }
});
test('Opposing depth slopes use the body depth at the front, distinct PVC diagonals and a shared level top',()=>{
 const params={...slopeDefaults,axis:'along',depth:600,columns:3,depthProfile:[
   {x:0,height:1800},{x:120,height:2450},{x:380,height:2450},{x:600,height:1900}]};
 const plan=slopedPanels(params,room,DEFAULT_MATERIALS.body_variant_id);
 const sides=plan.items.filter(i=>i.blank_axis==='side');
 assert.equal(sides.length,4);
 assert.equal(plan.maxHeight,2420);
 for(const side of sides){
  assert.equal(side.blank_width_mm,580);
  assert.equal(side.elevation_mm+side.height,2420);
  assert.equal(openingError(side),'');
  assert.deepEqual(side.blank_cutouts.map(c=>[c.fromX,c.w,c.h,c.bands.slope]),
    [[false,120,650,1],[true,200,500,1]]);
  assert.equal(side.elevation_mm+side.height-side.blank_cutouts[1].h,plan.height(580));
 }
 assert.equal(plan.openings.length,3);
 assert.ok(plan.openings.every(b=>b.ceiling===1770));
 assert.ok(plan.items.filter(i=>i.blank_axis==='front').every(p=>p.height===1864&&!p.blank_cutouts));
 assert.notEqual(sides[0].blank_cutouts,sides[1].blank_cutouts);
 const bare=slopedPanels({...params,doors:false},room,'stock');
 assert.equal(bare.items[0].blank_cutouts[1].h,550);
 assert.equal(bare.items[0].blank_cutouts[1].w,220);
 exportPanels(plan,'crown');
 for(const text of ['0 1800\n320 2300\n600 1900','0 1800\n130 1700\n330 1700\n600 1900',
   '0 1800\n100 2450\n350 2440\n600 1900','0 1800\n100 2450\n590 2450\n600 1900']){
  assert.throws(()=>slopedPanels({...params,depthProfile:parseProfile(text)},room,'stock'));
 }
});
test('A measured roof profile is cropped to the cabinet and levelled from the highest floor mark',()=>{
 const previous=structuredClone(survey);
 assert.deepEqual(measuredProfile(survey,250,1200),{rise:8,profile:[
  {x:0,height:1992},{x:400,height:2392},{x:1200,height:2192}]});
 const plan=slopedPanels({...slopeDefaults,offset:250,measured:true},survey,DEFAULT_MATERIALS.body_variant_id);
 assert.equal(plan.height(400),2362);
 assert.equal(plan.maxHeight,2362);
 const post=plan.items.find(i=>i.name.endsWith('Перегородка 1'));
 assert.equal(post.x,250-room.width/2+400);
 assert.equal(post.elevation_mm+post.height,2362+8-9);
 assert.ok(plan.items.every(i=>i.elevation_mm>=8));
 assert.deepEqual(plan.items.filter(i=>i.blank_cutouts).map(i=>i.blank_cutouts[0].fromX),[false,true]);
 assert.deepEqual(survey,previous);
 assert.throws(()=>measuredProfile(survey,40,1200),/охватывает/);
 assert.throws(()=>measuredProfile(room,40,1200),/Подтвердите/);
 exportPanels(plan,'survey');
});
test('Staircase tops and leaves follow each individual bay and optional manual breaks',()=>{
 const profile=parseProfile('0 1400\n420 2060\n900 2260\n1200 1700');
 const plan=slopedPanels({...slopeDefaults,profile,steps:true},room,DEFAULT_MATERIALS.body_variant_id);
 assert.equal(plan.items.length,20);
 assert.ok(plan.items.every(i=>!i.blank_cutouts));
 const caps=plan.items.filter(i=>i.name.includes('Крыша секции'));
 const leaves=plan.items.filter(i=>i.name.includes('Фасад'));
 assert.equal(caps.length,3);assert.equal(leaves.length,3);
 for(const [i,bay] of plan.openings.entries()){
  assert.equal(caps[i].width,bay.right-bay.left);
  assert.equal(caps[i].elevation_mm+18,bay.ceiling);
  assert.equal(leaves[i].height+6,bay.ceiling);
  assert.ok(bay.ceiling<=plan.height(bay.left)&&bay.ceiling<=plan.height(bay.right));
 }
 exportPanels(plan,'steps');
 for(const text of ['0 500','0 1200\n1200 NaN','0 1200\n1200 1400 200'])assert.throws(()=>parseProfile(text));
 for(const text of ['0 1500\n60 1700\n1200 1500','10 1300\n1200 1900','0 1100\n1100 1400','0 2000\n700 1800\n600 1100\n1200 1200']){
  assert.throws(()=>slopedPanels({...slopeDefaults,profile:parseProfile(text)},room,'stock'));
 }
});
