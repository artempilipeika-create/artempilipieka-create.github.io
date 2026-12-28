import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {contourError,segments,nextPoint,presetContour} from '../../backend/v2/cabinet_assets/planner/room-contour.mjs';
import {relativePosition,movementLimits,sameSurface} from '../../backend/v2/cabinet_assets/planner/room-contour-ui.mjs';
import {installationSheet} from '../../backend/v2/cabinet_assets/planner/room-installation.mjs';
import {placementError} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {newEquipment} from '../../backend/v2/cabinet_assets/planner/room-equipment.mjs';
import {featureError} from '../../backend/v2/cabinet_assets/planner/room-plan.mjs';
import {buildRoomSurfaces, wallVisible} from '../../backend/v2/cabinet_assets/planner/room-surfaces.mjs';
import {finishSettings} from '../../backend/v2/cabinet_assets/planner/room-state.mjs';

const dimensions={width:4200,depth:3000,height:2700,features:[],setup_complete:true};
const room=key=>({...dimensions,measurements:{walls:[],contour:presetContour(dimensions,key)}});
const cabinet={item_id:'cabinet',module_type:'chest',name:'<b>Шкаф</b>',width:600,height:820,depth:510,x:0,z:0,rotation:0,base:'plinth',layout:'doors',drawers:0};

test('measured contours support templates, acute and obtuse corners and reject crossed walls',()=>{
  for(const key of ['rectangle','l','u','single','corner','alcove','niche'])
    assert.equal(contourError(room(key).measurements.contour,dimensions),'');
  for(const angle of [87,93]){
    const points=[[0,0],[3000,0]];
    points.push(nextPoint(points,1000,angle));
    const edge=segments({points,closed:false})[1];
    assert.ok(Math.abs(edge.angle-angle)<.001&&Math.abs(edge.length-1000)<.001);
  }
  assert.match(contourError({points:[[0,0],[2000,2000],[0,2000],[2000,0]],closed:true},dimensions),/Пересеклись/);
});
test('a module inside the bounding box but beyond the recess cannot be placed',()=>{
  const item={...cabinet,x:1300,z:900};
  assert.ok(!placementError(item,[],room('rectangle')));
  assert.match(placementError(item,[],room('l')),/контур/);
});
test('3D walls face inward and cut away when viewed from behind',()=>{
  const r=room('rectangle'),settings=finishSettings({floorMaterial:'concrete'});
  const surfaces=buildRoomSurfaces(r,settings,new THREE.BoxGeometry(),4,()=>{});
  assert.equal(surfaces.walls.length,4);
  for(const w of surfaces.walls){
    assert.ok(wallVisible(w,r,{x:0,z:0}));
    assert.equal(wallVisible(w,r,{x:2*w.position.x,z:2*w.position.z}),false);
  }
  surfaces.disposeMaps();
});
test('survey features use actual distances from reference or ceiling',()=>{
  const r=room('rectangle');
  for(const k of ['sill','beam','switch','column','pipe','power_panel','baseboard','coving','stretch_ceiling','curtain_rail','curtain'])
    assert.ok(!featureError(newEquipment(r,k,k),r),k);
  const f=newEquipment(r,'switch','s');
  assert.deepEqual(relativePosition(f,r,null,100,200),{offset:100,elevation:2418});
  assert.deepEqual(relativePosition(f,r,{...f,offset:50},10,-20),{offset:142,elevation:920});
});
test('socket dimensions are local to the same face and retain the floor datum',()=>{
 const r=room('rectangle'),column={id:'col',wall:'a',kind:'column',width:504,projection:310,height:2000,elevation:120,offset:300};
 const plug={id:'a',wall:'a',mount_id:'col',mount_face:'end',kind:'socket',width:82,height:82,offset:55,elevation:810,projection:10};
 r.features=[column,plug];
 assert.deepEqual(movementLimits(plug,r),{width:310,base:120,top:2120});
 const front={...plug,mount_face:'front'};
 assert.equal(movementLimits(front,r).width,504);
 assert.ok(!sameSurface(front,plug));
 assert.throws(()=>relativePosition(plug,r,front,18,0),/поверхности/);
 const second={...plug,id:'b',...relativePosition(plug,r,plug,18,-100)};
 assert.equal(second.elevation,910);assert.equal(second.offset,155);
 assert.ok(!featureError(second,r));
});
test('printable plan includes every wall, escapes item names and leaves project unchanged',()=>{
  const r=room('l'),before=structuredClone(r),html=installationSheet(r,[cabinet]);
  assert.equal(html.match(/<section>/g).length,7);
  assert.match(html,/&lt;b&gt;Шкаф/);
  assert.doesNotMatch(html,/<b>Шкаф/);
  assert.deepEqual(r,before);
});
