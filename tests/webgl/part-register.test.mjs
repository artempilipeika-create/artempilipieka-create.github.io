import test from 'node:test';
import assert from 'node:assert/strict';
import {registerEdges,edgeEdit,replaceDecor,estimateScene,rename,groupRows,productId,elevationRects,enclosed} from '../../backend/v2/cabinet_assets/planner/part-register.mjs';
function board(group,key,props={}){
 return {module_type:'blank',item_id:group+':'+key,name:key,width:600,height:18,depth:450,x:20,z:0,elevation_mm:100,rotation:0,
  body_variant_id:'white',blank_axis:'horizontal',blank_width_mm:450,blank_length_mm:600,blank_thickness_mm:18,
  blank_edge_code:'1000',blank_edge_thickness_mm:1,assistant_carcass:{group_id:group,name:group,spec:{}},...props};
}
test('batch edges preserve other manual decisions and shield the groove side',()=>{
 const a=board('one','base',{blank_edge_overrides:'1---',blank_machining:[{kind:'groove',edge:'x0'}]});
 assert.throws(()=>edgeEdit(a,1,false),/защищён/);
 const b=edgeEdit(a,3,true,2);
 assert.equal(b.blank_edge_overrides,'1--1');
 assert.equal(a.blank_edge_code,'1000');
 assert.equal(b.blank_edge_code,'1101');
 const metrics=registerEdges(b);
 assert.deepEqual(metrics.stock,[600,450]);
 assert.equal(metrics.meters,1.65);
 assert.equal(metrics.sides[1].name,'Задний');assert.equal(metrics.sides[3].t,2);
 assert.throws(()=>edgeEdit(board('two','door',{blank_axis:'front'}),0,false),/защищён/);
 assert.throws(()=>edgeEdit(board('two','glass',{blank_shelf:'6/glass'}),0,true),/не назначается/);
});
test('decorate only selected cabinets at compatible thickness, retaining notes, cutouts, manual edges and the original scene',()=>{
 const a=board('one','base',{blank_cutouts:[{kind:'rect'}],production_note:'метка'});
 const b=board('two','base'),c=board('one','shelf',{body_variant_id:'blue'}),scene={items:[a,b,c],materialIdentities:{}};
 const material={variant_id:'oak',manufacturer:'board',article:'01',thickness:18};
 const edited=replaceDecor(scene.items,['one'],'white',material);
 assert.deepEqual(edited,[{...a,body_variant_id:'oak'}]);
 const after=estimateScene(scene,edited,material);
 assert.equal(after.body_variant_id,'oak');assert.equal(after.materialIdentities.oak.article,'01');
 assert.deepEqual(after.items.slice(1),[b,c]);assert.equal(a.body_variant_id,'white');assert.deepEqual(scene.materialIdentities,{});
 assert.throws(()=>replaceDecor(scene.items,['one'],'white',{...material,thickness:16}),/толщину/);
 assert.throws(()=>replaceDecor(scene.items,[],'white',material),/нет таких/);
});
test('elevation and window selection use the cabinet local axes even after rotation',()=>{
 const a=board('one','base',{x:0,z:100,rotation:90}),b={...a,item_id:'one:top',elevation_mm:580};
 const view=elevationRects([a,b]);
 assert.equal(view.x,-200);
 assert.deepEqual(enclosed(view.rects,{x:405,y:-91},{x:-210,y:-120}),[a.item_id]);
 assert.equal(productId(a),productId(b));
 assert.equal(groupRows([{owner:'A'},{owner:'A'},{owner:'B'}],'product').length,2);
});
test('renaming has bounded labels, stable id and no duplicated prefix',()=>{
 const a=board('two','left'),b=rename(a,' Опора ',' Наружу ','A1');
 assert.equal(b.name,'A1 · Опора');assert.equal(b.item_id,a.item_id);assert.equal(b.production_note,'Наружу');
 assert.equal(rename(b,b.name,'','A1').name,b.name);assert.throws(()=>rename(a,' ','',''),/название/);
});
