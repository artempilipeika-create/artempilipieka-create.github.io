import test from 'node:test';
import assert from 'node:assert/strict';
import {slopedPanels,slopeDefaults} from '../../backend/v2/cabinet_assets/planner/sloped-panels.mjs';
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
