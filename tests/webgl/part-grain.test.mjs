import test from 'node:test';
import assert from 'node:assert/strict';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {assignGroup,layout,grainOffset,grainEdit,grainIssues,grainAxis} from '../../backend/v2/cabinet_assets/planner/part-grain.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';

const material={variant_id:'decor',thickness:18,length:2800,width:2070,name:'Дуб'};
function panels(){
 return [0,1,2,3].map(i=>blankItem({item_id:'p'+i,blank_axis:'front',blank_thickness_mm:18,
  blank_length_mm:700,blank_width_mm:400,blank_edge_code:'1111',body_variant_id:'decor',x:i%2*403,
  elevation_mm:Math.floor(i/2)*703,z:240}));
}
test('four front panels follow physical order independently of selection and keep kerf',()=>{
 const items=panels(),before=structuredClone(items);
 const group=assignGroup(items,[items[3],items[0],items[2],items[1]],'length',material);
 const plan=layout(group,'length',material);
 assert.equal(plan.fits,true);assert.equal(plan.width,804.4);assert.equal(plan.length,1404.4);
 assert.deepEqual(grainOffset(group[0],group),{x:404.4,y:704.4});
 assert.deepEqual(grainIssues(group,()=>material),[]);
 assert.deepEqual(items,before);
 assert.equal(grainIssues(group.slice(1),()=>material).length,1);
 const turned=grainEdit(group,group[0],'turn',material);
 assert.ok(turned.every(it=>grainAxis(it)==='x'));
 assert.equal(layout(turned,'width',material).width,1404.4);
 assert.match(blankNativeItem(turned[0],material,turned).production_note,/Волокна по ширине.*ряд снизу 2/);
 assert.ok(grainEdit(turned,turned[0],'release').every(it=>!it.blank_grain.grid));
 assert.ok(grainEdit(turned,turned[0],'reset').every(it=>!it.blank_grain));
});
test('guard against invalid grids, decor changes and oversize sheets',()=>{
 const items=panels();
 assert.throws(()=>assignGroup(items,items.slice(1),'length',material),/прямоугольный/);
 assert.throws(()=>assignGroup(items,items,'length',{length:1420,width:2070}),/не помещается/);
 items[0].body_variant_id='x';
 assert.throws(()=>assignGroup(items,items,'length',material),/декор/);
});
test('WebGL facade meshes keep sheet coordinates and invalidate on rotation',()=>{
 const items=panels(),group=assignGroup(items,items,'length',material);
 const factory=new MeshFactory({items:group,material:()=>material,room:{height:2600}},()=>{});
 const meshes=group.map(it=>factory.buildBlank(it));
 try{
  const face=mesh=>mesh.children.find(m=>m.isMesh&&m.userData.role==='front'&&!m.userData.blankEdge);
  const uv=mesh=>face(mesh).geometry.attributes.uv;
  const normal=face(meshes[0]).geometry.attributes.normal;
  const i=Array.from({length:normal.count},(_,i)=>i).find(i=>normal.getZ(i)>.99);
  assert.ok(i!=null);
  assert.ok(Math.abs(uv(meshes[1]).getX(i)-uv(meshes[0]).getX(i)-.4044)<.00001);
  assert.ok(Math.abs(uv(meshes[2]).getY(i)-uv(meshes[0]).getY(i)-.7044)<.00001);
  const turned=grainEdit(group,group[1],'turn',material);
  assert.notEqual(factory.signature(group[1]),factory.signature(turned[1]));
 }finally{for(const m of meshes)factory.release(m);factory.dispose();}
});
