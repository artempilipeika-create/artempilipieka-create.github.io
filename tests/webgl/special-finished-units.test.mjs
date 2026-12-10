import assert from 'node:assert/strict';
import test from 'node:test';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {kitchenRuns} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {checkProject,openingCheck} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {buildReadySolution} from '../../backend/v2/cabinet_assets/planner/ready-solutions.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';

const catalog={material:()=>null,template:()=>null,estimate:{missing:0}};
const load=(id,values,original={})=>buildReadySolution({bridge:{...catalog,state:()=>original}},'executions',id,values).scene;
const parts=(scene,key)=>scene.items.filter(item=>item.item_id.endsWith(':'+key));

test('island keeps a full-depth counter and finished 18 mm backs machined into their rear rails',()=>{
 const island=load('island',{width:1550,depth:900,height:910});
 const [run]=kitchenRuns(island.items,island.room);
 const [counter]=run.parts;
 assert.deepEqual(counter.size,{x:1550,y:38,z:900});
 assert.equal(run.position.z+counter.position.z,0);
 assert.equal(counter.position.y+counter.size.y/2,910);
 const backs=parts(island,'back');
 assert.equal(backs.length,2);
 for(const back of backs){
  const {group_id:group,spec}=back.assistant_carcass;
  assert.equal(back.blank_thickness_mm,18);
  assert.equal(back.body_variant_id,spec.kitchenMaterials.front);
  assert.equal(kitchenSpec(kitchenFields(spec.kitchenModel,spec)).backThickness,18);
  assert.equal(back.z-back.depth/2,run.position.z+20);
  const joints=nativeCarcassJoints(island.items).filter(j=>j.joined_panel_id===back.item_id);
  assert.deepEqual(new Set(joints.map(j=>j.host_blank_id)),new Set(['left','right','bottom','rail-rear'].map(id=>group+':'+id)));
 }
 const [plinth]=parts(island,'plinth');
 assert.deepEqual([plinth.width,plinth.height,plinth.blank_edge_code],[1550,97,'1111']);
});

test('both hands of a full-width peninsula keep their end door clear of the actual room wall',()=>{
 const room={width:3870,depth:2700,height:2500,features:[],setup_complete:true};
 const original={items:[{item_id:'existing'}],room};
 for(const [side,sign,swing] of [['left',-1,'right'],['right',1,'left']]){
  const scene=load('peninsula',{side,width:2400,depth:900,height:1050},original);
  const [run]=kitchenRuns(scene.items,scene.room);
  const [counter]=run.parts;
  assert.equal(scene.room.width,room.width);
  assert.notEqual(scene.room.features,room.features);
  assert.equal(run.position.x+counter.position.x+sign*counter.size.x/2,sign*room.width/2);
  assert.equal(parts(scene,'back').length,3);
  const wallDoor=scene.items.filter(i=>i.blank_axis==='front').sort((a,b)=>sign*(b.x-a.x))[0];
  assert.equal(wallDoor.assistant_carcass.spec.front.swing,swing);
  assert.equal(openingCheck(wallDoor,null,scene.items,room).checked,1);
  assert.ok(!checkProject(scene,catalog).issues.some(i=>i.code==='opening'));
 }
 assert.deepEqual(original,{items:[{item_id:'existing'}],room});
 assert.throws(()=>load('peninsula',{width:2400}, {...original,room:{...room,width:2300}}),/не помещается/);
 assert.equal(load('peninsula',{}, {room:{...room,setup_complete:false}}).room.width,3400);
});

test('closed bench supports its glued seat in the middle and checks the actual pair of swinging doors',()=>{
 const scene=load('shoe-bench',{width:900,depth:380,height:460});
 const [top]=parts(scene,'top'),[divider]=parts(scene,'divider-0'),[bottom]=parts(scene,'bottom');
 assert.deepEqual([top.width,top.height,top.depth,top.elevation_mm+top.height],[900,36,380,460]);
 assert.equal(top.blank_lamination,'glued_18_18');
 assert.equal(bottom.elevation_mm,0);
 assert.equal(divider.elevation_mm,bottom.elevation_mm+bottom.height);
 assert.equal(divider.elevation_mm+divider.height,top.elevation_mm);
 const shelves=scene.items.filter(item=>/:shelf-\d+-\d+$/.test(item.item_id));
 assert.deepEqual(shelves.map(({width,depth})=>[width,depth]),[[423,340],[423,340]]);
 assert.equal(nativeCarcassJoints(scene.items).filter(j=>j.joined_panel_id===divider.item_id).length,8);
 const doors=scene.items.filter(i=>i.blank_axis==='front');
 assert.equal(doors.length,2);
 for(const door of doors){
  assert.equal(doorHinges(door,scene.items).length,2);
  assert.deepEqual(openingCheck(door,null,scene.items,scene.room),{checked:1,collisions:[],unknown:[]});
 }
 const [left]=parts(scene,'door-section-0-left');
 const obstacle=blankItem({name:'Соседняя панель',axis:'back',length:80,partWidth:220,x:left.x,z:left.z+100,elevation:80});
 scene.items.push(obstacle);
 const hits=checkProject(scene,catalog).issues;
 assert.ok(hits.some(i=>i.code==='opening'&&i.itemId===left.item_id&&i.message.includes(obstacle.name)));
 assert.ok(!hits.some(i=>i.code==='placement'));
});
