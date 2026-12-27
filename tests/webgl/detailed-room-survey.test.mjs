import test from 'node:test';
import assert from 'node:assert/strict';
import {openingClearSize,measurementError,reconcileMeasurements} from '../../backend/v2/cabinet_assets/planner/room-survey.mjs';
import {installationIssues,measuredCeiling,nearestPlinth} from '../../backend/v2/cabinet_assets/planner/module-installation.mjs';
import {PRODUCTION_MODELS,rotateXZ} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {openingCheck} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {newNiche,nicheEnvelope,nichePlacement,nicheWallPoint,setSlope} from '../../backend/v2/cabinet_assets/planner/room-niche.mjs';

const room={width:4200,depth:3600,height:2700,setup_complete:true,survey:'none',features:[]};

test('signed niche sliders retain independent middle readings and compute a fitting allowance',()=>{
 const n=newNiche(room,'a');n.widths_mm=[2000,2000,2000];
 setSlope(n.widths_mm,13);setSlope(n.heights_mm,12);
 assert.deepEqual(n.widths_mm,[2000,1993,1987]);
 assert.deepEqual(n.heights_mm,[2700,2694,2688]);
 n.gaps={left:12,right:18,bottom:3,top:15,rear:20};
 const e=nicheEnvelope(n);
 assert.equal(e.width,1957);assert.equal(e.height,2670);
 assert.deepEqual(e.trim,{blank:31,allowance:13,finished:18});
 n.widths_mm[1]=1983;setSlope(n.widths_mm,-10);
 assert.deepEqual(n.widths_mm,[2000,1995,2010]);
 n.lean_side='left';assert.equal(nicheEnvelope(n).left,27);
});

test('confirmed standalone niches survive project changes and validate location, lift and clearance',()=>{
 const niche={...newNiche(room,'c'),widths_mm:[2000,1993,1987],heights_mm:[2300,2294,2288],offset_mm:500,assembly:'lift'};
 const measurements={walls:[{wall:'c',niche,levels:[],openings:[]}],confirmation:{measurer:'Тест',measured_on:'2026-12-10'}};
 const r={...room,measurements};assert.equal(measurementError(r),'');
 const box={minX:-1500,maxX:400,minY:0,maxY:2250,minZ:1200,maxZ:1800};
 assert.equal(nicheWallPoint(niche,'c',0),2500);
 assert.equal(nicheWallPoint(niche,'a',0),500);
 assert.match(nichePlacement(r,'c',box).problems[0],/подъёма/);
 niche.assembly='upright';assert.deepEqual(nichePlacement(r,'c',box).problems,[]);
 assert.equal(nichePlacement(r,'a',box),null);
 reconcileMeasurements(measurements,[]);assert.equal(measurements.confirmation,undefined);
 assert.equal(measurements.walls[0].niche,niche);
 niche.offset_mm=2500;assert.match(measurementError(r),/размер/);
 niche.offset_mm=500;niche.gaps.left=niche.gaps.right=1000;assert.match(measurementError(r),/зазоры/);
});
const sourceItem=(extra={})=>({item_id:'qa',name:'Шкаф',module_type:'base_cabinet',x:0,z:0,rotation:0,
  width:600,height:820,depth:600,base:'plinth',base_height:100,layout:'doors',...extra});

test('opening takes the measured clear span and a wall move invalidates confirmation without losing measured points',()=>{
  const feature={id:'door',kind:'door',wall:'a',height:2060,width:900,elevation:0};
  const opening={feature_id:'door',widths_mm:[900,895,890],heights_mm:[2060,2053,2059]};
  const measurements={walls:[{wall:'a',levels:[],openings:[opening],photo:'photo'}],
    confirmation:{measurer:'Тест',measured_on:'2026-12-10'}};
  assert.deepEqual(openingClearSize(opening),{width:890,height:2053});
  assert.equal(measurementError({...room,features:[feature],measurements}),'');
  feature.wall='d';
  assert.match(measurementError({...room,features:[feature],measurements}),/привязк/);
  reconcileMeasurements(measurements,[feature]);
  assert.equal(measurements.confirmation,undefined);
  assert.equal(measurements.walls[0].photo,'photo');
  assert.deepEqual(measurements.walls[1].openings,[opening]);
});

test('confirmed wall levels limit mezzanine clearance only in the measured interval',()=>{
  const measurements={walls:[{wall:'a',openings:[],levels:[{offset_mm:1700,floor_delta_mm:0,ceiling_delta_mm:0},
    {offset_mm:2500,floor_delta_mm:5,ceiling_delta_mm:-20}]}],confirmation:{measurer:'Тест',measured_on:'2026-12-10'}};
  const surveyed={...room,measurements};
  const box={minX:-300,maxX:300,minZ:-1800,maxZ:-1500};
  assert.equal(measuredCeiling(surveyed,box,'a'),2678.125);
  assert.equal(measuredCeiling(surveyed,{...box,minX:900,maxX:1500},'a'),2700);
  const item=sourceItem({module_type:'wall_cabinet',base:'wall',height:600,depth:300,
    elevation_mm:1800,z:-1650,kitchenMezzanine:{height:280,projection:0}});
  const issues=installationIssues({room:surveyed,items:[item]});
  assert.equal(issues.find(issue=>issue.code==='mezzanine-ceiling').item,item);
  assert.ok(!installationIssues({room,items:[item]}).some(issue=>issue.code==='mezzanine-ceiling'));
});

test('a rotated dishwasher uses actual plinth setback and installation dimensions for its own module',()=>{
  const [id,production]=Object.entries(PRODUCTION_MODELS).find(([,source])=>source.dishwasher);
  const item=sourceItem({bazis_id:id,bazis_sha256:production.source_sha256,rotation:90,x:120,z:240});
  const panel=globalThis.MF_ACCESSORIES.parts(item,production)[0],front=panel.position.z+panel.size.z/2;
  const at=rotateXZ(0,front-30,item.rotation);
  const plan={rotation:item.rotation,position:{x:item.x+at.x,y:0,z:item.z+at.z},
    parts:[{position:{x:0,y:50,z:0},size:{x:600,y:100,z:18}}]};
  assert.deepEqual(nearestPlinth(item,front,[plan]),{setback:21,height:100});
  item.installation_checks={appliances:{dishwasher:{model:'Проверочная ПММ',documentation_url:'https://example.test/guide',
    required_niche:{width:605,height:820,depth:560},plinth_max_height:80,plinth_setback:40}}};
  const conflicts=installationIssues({room,items:[item]},[plan]);
  assert.deepEqual(conflicts.map(issue=>issue.code),['dishwasher-plinth','appliance-niche']);
  assert.ok(conflicts.every(issue=>issue.item===item&&issue.severity==='error'));
  Object.assign(item.installation_checks.appliances.dishwasher,{required_niche:{width:590,height:810,depth:560},plinth_max_height:110,plinth_setback:20});
  assert.deepEqual(installationIssues({room,items:[item]},[plan]),[]);
});

test('manufacturer lift rating and genuine hinge solver explain conflicts',()=>{
  const item=sourceItem({module_type:'wall_cabinet',base:'wall',height:600,kitchenMezzanine:{height:280,projection:0},
    installation_checks:{lift:{article:'TEST',documentation_url:'https://example.test/lift',front_mass_kg:7,min_mass_kg:2,max_mass_kg:5}}});
  assert.match(installationIssues({room,items:[item]})[0].message,/7 кг.*2–5 кг/);
  const spec=wardrobeSpec({width:600,depth:600,height:800,thickness:18,sections:1,sectionShelves:[0],back:true,
    front:{swing:'left',offset:90},drawerBanks:[{kind:'internal',layout:'equal',gap:3,faces:[{height:null},{height:null},{height:null}]}]});
  const built=buildCarcass(spec,{idPrefix:'hinge-case'}),position={x:0,z:0,elevation_mm:0,rotation:0};
  const items=placeCarcass(built,position).map(item=>({...item,assistant_carcass:{group_id:'hinge-case',spec,position}}));
  const conflict=installationIssues({room,items}).find(issue=>issue.code==='drawer-hinge');
  assert.match(conflict.message,/левая дверь/);
  assert.equal(conflict.item.assistant_carcass.group_id,'hinge-case');
});

test('opening sweep attributes a collision to the neighbouring filler',()=>{
  const moving=sourceItem(),filler=sourceItem({item_id:'neighbour:trim-left',name:'Бленда соседа',
    module_type:'blank',x:80,z:630,width:150,depth:200,kitchen_trim:{cabinet_id:'neighbour'}});
  const door={facade:{kind:'door'},size:{x:596,y:716,z:18},position:{x:0,y:460,z:266},
    pivot:{x:-298,z:266},hinge_side:'left',open_angle:90};
  const hit=openingCheck(moving,null,[moving,filler],room,[door]).collisions.find(collision=>collision.targetId===filler.item_id);
  assert.deepEqual(hit,{kind:'door',target:'Бленда соседа',targetId:filler.item_id,targetKind:'filler'});
});
