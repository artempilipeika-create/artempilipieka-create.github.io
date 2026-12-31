import test from 'node:test';
import assert from 'node:assert/strict';
import {rowEdging,bandRule} from '../../backend/v2/cabinet_assets/planner/edging.mjs';

test('Kitchen tiers retain independent banding, adhesive and custom edges',()=>{
 const edging={mode:'standard',adhesive:'eva'};
 const prefs={edging,lowerEdging:{mode:'premium',adhesive:'pur',groups:{side:{edges:'1011',thickness:2}}},
  upperEdging:{mode:'standard',adhesive:'eva',groups:{side:{edges:'1101',thickness:.8}}}};
 const lower=rowEdging(prefs,'lower'),upper=rowEdging(prefs,'upper');
 assert.equal(lower.adhesive,'pur');
 assert.equal(upper.adhesive,'eva');
 assert.deepEqual(bandRule({edging:lower},'left','side'),{edges:'1011',thickness:2});
 assert.deepEqual(bandRule({edging:upper},'left','side'),{edges:'1101',thickness:.8});
 lower.groups.side.edges='1111';
 assert.equal(rowEdging(prefs,'lower').groups.side.edges,'1011');
 assert.deepEqual(rowEdging(prefs,'tall'),edging);
 assert.deepEqual(rowEdging({edging},'upper'),edging);
 assert.equal(rowEdging({},'lower'),undefined);
});
import {strips} from '../../backend/v2/cabinet_assets/planner/forest-light.mjs';

test('Light follows contiguous top cabinets without spanning a gap or mezzanine',()=>{
 const box={width:600,depth:320,z:180,module_type:'wall_cabinet',rotation:0};
 const segments=strips([{...box,x:300},{...box,x:900},{...box,x:2100},
  {...box,x:1500,assistant_carcass:{spec:{kitchenModel:'wall-loft'}}},
  {...box,x:2700,module_type:'base_cabinet'}],()=>1460);
 assert.deepEqual(segments.map(r=>[r.start,r.end,r.z]),[[0,1200,285],[1800,2400,285]]);
 const custom={...box,x:2400,z:500,rotation:90,module_type:'blank',assistant_carcass:{spec:{kitchenModel:'wall-swing'}}};
 assert.equal(strips([custom],()=>1500)[0].start,200);
 assert.equal(strips([custom],()=>700).length,0);
});

import '../../backend/v2/cabinet_assets/planner/furniture-core.js';
test('Native row rules use physical cabinet axes, keep required edges and leave donors intact',()=>{
 const source={item_id:'qa',module_type:'wall_cabinet',width:600,height:720,depth:317,base:'wall',
  bazis_file:'qa.fr3d',bazis_sha256:'a'.repeat(64),rotation:90,
  edging:{mode:'standard',adhesive:'eva',groups:{side:{edges:'1010',thickness:.8},base:{edges:'1000',thickness:1}}}};
 const original=structuredClone(source);
 const template={front:{kind:'doors',count:2},production:{carcass:{type:'wall_box',panel_thickness:18},
  shelves:[{id:'shelf-1',thickness:18,offset_mm:350,width_clearance:2,depth_clearance:10}]}};
 const project=it=>globalThis.MF_FURNITURE_CORE.productionParts(it,template);
 assert.equal(project(source)[0].edge_plan,undefined);
 const plan=Object.fromEntries(project({...source,kitchenRowBands:true}).map(p=>[p.key,p.edge_plan]));
 assert.deepEqual(plan['side-L'],{sides:['z+','y-'],replace:true,thickness:.8});
 assert.deepEqual(plan.bottom.sides,['z+']);
 assert.equal(plan['door-1'].sides.length,4);
 assert.equal(plan['shelf-1'].sides.length,4);
 assert.deepEqual(source,original);
});

import {projectBackMount} from '../../backend/v2/cabinet_assets/planner/panel-machining.mjs';
import '../../backend/v2/cabinet_assets/planner/kitchen-filling-geometry.mjs';

test('Upper perimeter grooves protect the back edge and do not touch the lower row',()=>{
 const drawers=globalThis.MF_DRAWERS;
 try{
  globalThis.MF_DRAWERS={familyInfo:()=>null};
  const item={item_id:'qa',module_type:'wall_cabinet',width:600,height:720,depth:317,base:'wall',
    kitchenRowBands:true,edging:{mode:'standard',adhesive:'eva',groups:{side:{edges:'1000',thickness:.8}}}};
  const template={front:{kind:'doors',count:2},production:{carcass:{type:'wall_box',panel_thickness:18},
    back:{type:'overlay_nails',thickness:3,inset:2}}};
  const mount={...projectBackMount('perimeter',18),width:4.5,depth:6};
  const parts=globalThis.MF_FURNITURE_CORE.productionParts({...item,kitchenBackMount:mount},template);
  const side=parts.find(p=>p.key==='side-L');
  assert.equal(side.panel_machining[0].width,4.5);
  assert.equal(side.panel_machining[0].depth,6);
  assert.equal(side.panel_machining[0].offset,18);
  assert.deepEqual(side.edge_plan.sides,['z+','z-']);
  assert.ok(parts.find(p=>p.key==='top').panel_machining.length);
  assert.equal(globalThis.MF_FURNITURE_CORE.productionParts(item,template)[0].panel_machining,undefined);
 }finally{if(drawers)globalThis.MF_DRAWERS=drawers;else delete globalThis.MF_DRAWERS;}
});
