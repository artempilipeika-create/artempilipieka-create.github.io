import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {backPieces,backFit,rearSupports} from '../../backend/v2/cabinet_assets/planner/wardrobe-back.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';

const options={idPrefix:'wardrobe',bodyMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',frontMaterialId:'389a2abc-c6e2-5214-a41b-60054320d0ff'};
const build=extra=>buildCarcass(wardrobeSpec({width:1000,overallWidth:1000,overallHeight:2400,height:2400,depth:580,thickness:18,
 sections:2,sectionShelves:[1,1],back:true,clearLayout:true,...extra}),options);
function placed(b,name){
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec:b.spec},{...options,rowPosition:{x:0,z:0,elevation_mm:0,rotation:90}});
 assert.ok(plan.next.length);
 if(process.env.MF_REAR_TEST_DIR)writeFileSync(process.env.MF_REAR_TEST_DIR+'/'+name+'.json',JSON.stringify({...state,schema_version:2,items:plan.next}));
 return plan.next;
}
const grid={x:[499.5],y:[600,1199.5]};
const circle={kind:'circle',x:120,y:150,w:70,h:70,fromX:false,fromY:false};
test('HDF vertical and horizontal cuts preserve extents, material and coordinates',()=>{
 const b=build({backGrid:grid,cutouts:{'back-grid-1-0':[circle]}});
 const tiles=backPieces(b.spec),parts=b.parts.filter(p=>p.key.startsWith('back-grid-'));
 assert.equal(tiles.length,6);
 assert.equal(tiles.reduce((v,p)=>v+p.width*p.length,0),998*2398);
 assert.deepEqual(tiles.map(p=>p.y),[1,1,601,601,1200.5,1200.5]);
 assert.equal(parts.length,6);
 const diagram=wardrobeDrawing(b,'back').svg;
 assert.match(diagram,/<polygon/);
 assert.doesNotMatch(diagram,/NaN/);
 assert.ok(parts.every(p=>p.item.body_variant_id&&p.item.blank_edge_code==='0000'));
 const items=placed(b,'grid');
 assert.deepEqual(items.find(it=>it.item_id.endsWith(':back-grid-1-0')).blank_cutouts,[circle]);
});
test('Original sheet and original fixed divider retain their keys',()=>{
 const full=build({cutouts:{back:[circle]}});
 assert.equal(full.spec.backGrid,undefined);
 assert.ok(placed(full,'full').some(it=>it.item_id.endsWith(':back')&&it.blank_cutouts));
 assert.equal(build({backDivider:0}).parts.filter(p=>['back','back-right'].includes(p.key)).length,2);
});
test('Reject empty, duplicate or unsafe splits, off-panel holes and conflicting methods',()=>{
 for(const backGrid of [{x:[],y:[]},{x:[10],y:[]},{x:[500,500],y:[]},{x:[],y:[2450]}])assert.throws(()=>build({backGrid}));
 assert.throws(()=>build({backGrid:grid,backDivider:0}));
 assert.throws(()=>build({cutouts:{back:[{...circle,y:990}]}}));
 assert.throws(()=>build({cutouts:{back:[{...circle,bands:{loop:1}}]}}));
});
test('Only aligned shelves support a horizontal seam across every section',()=>{
 const b=build({});
 assert.deepEqual(rearSupports(b).x,[499]);
 assert.equal(rearSupports(b).y.length,1);
 const a=build({sectionShelves:[1,0]});
 assert.deepEqual(rearSupports(a).y,[]);
 const fit=backFit(b.spec,{length:1500,width:1500,grain:'length'});
 assert.equal(fit.full,false);
 assert.ok(backPieces({...b.spec,backGrid:{x:[],y:rearSupports(b).y}}).every(fit.fits));
});
