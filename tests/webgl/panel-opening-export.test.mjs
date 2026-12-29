import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {openingReviews,assertApprovedOpenings} from '../../backend/v2/cabinet_assets/planner/panel-opening-export.mjs';
import {openingSegments} from '../../backend/v2/cabinet_assets/planner/panel-openings.mjs';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
const groove={kind:'groove',face:1,edge:'x0',offset:21,width:5,depth:4,start:47,end:85};
const fixture=coupe=>({...newWardrobe(),width:1036,height:2200,overallWidth:1036,overallHeight:2200,depth:600,clearLayout:true,...(coupe?{coupeMS161:msDefault()}:{}),sections:2,dividerPositions:[380],sectionShelves:[1,1],shelfLevels:[[700],[880]].map(a=>a.map(mm=>({mode:'gap',mm}))),shelfChoices:[['board/confirmat_dowel'],['board/cam_dowel']],partFits:{'shelf-0-0':{edges:'1101'},'shelf-1-0':{edges:'1010'}},machining:{'shelf-1-0':[groove]}});
import {placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
const safe={kind:'rect',x:100,y:120,w:100,h:50,r:6,fromX:false,fromY:true,bands:{X0:0.8,X1Y1:2}};
function make(coupe,ops=[safe],rotation=0){
 const built=checkedBank({...fixture(coupe),cutouts:{'shelf-1-0':ops}});
 return placeCarcass(built,{x:220,z:310,rotation,elevation_mm:90}).map(i=>({...i,assistant_carcass:{group_id:'drawer-placement',spec:built.spec}}));
}

const load=name=>readFileSync(new URL('../../backend/v2/cabinet_assets/planner/'+name,import.meta.url),'utf8').replaceAll('\r','');
const importer=load('bazis-drawers-import.js');
const block=(a,b)=>importer.slice(importer.indexOf(a),importer.indexOf(b,importer.indexOf(a)));
const outline=Function(block('function approvedOpeningOutline','function blankOutline')+'return approvedOpeningOutline')();
const blank=ops=>({width:495,length:602,thickness:18,axis:'horizontal',edge_code:'1101',openings_confirmed:true,openings:ops});
const shapes=[
 {kind:'rect',x:120,y:140,w:80,h:90,r:10,cutterDiameter:12,bands:{X0:.8,X1Y1:2,Y1:0}},
 {kind:'circle',x:235,y:110,w:50,h:50,bands:{loop:.4}},
 {kind:'notch',x:0,y:211,w:49,h:71,r:8,fromX:true,bands:{X0:1,X0Y0:2}},
 {kind:'round',x:0,y:0,w:13,h:13,bands:{round:2}},
 {kind:'oval',x:141,y:180,w:81,h:40,fromY:true},
 {kind:'slope',x:0,y:0,w:22,h:29,fromX:true,fromY:true},
 {kind:'corner',x:0,y:0,w:11,h:21,r:5,fromY:true},
 {kind:'polygon',x:245,y:211,w:140,h:115,r:7,vertices:[[0,0],[140,8],[66,115]],bands:{A2:.8,P3:1}},
].map(op=>({fromX:false,fromY:false,...op}));

test('Offline BAZIS and the drawing use the same validated contours',()=>{
 const source=load('panel-openings.mjs');
 assert.equal(block('// BEGIN panel-openings\n','// END panel-openings').split('\n').slice(1).join('\n'),
  source.slice(source.indexOf('export const openingTitles'),source.indexOf('export function workshopOpening'))
   .replace(/export /g,'').replace(/([a-zA-Z]+)\.at\(-1\)/g,'$1[$1.length-1]').replaceAll('Object.hasOwn(','Object.prototype.hasOwnProperty.call('));
 assert.throws(()=>outline({...blank(shapes),openings_confirmed:false}),/согласования/);
 assert.throws(()=>outline(blank([safe,safe])),/пересекаются/);
 assert.throws(()=>outline(blank([{...safe,r:30}])),/радиус/);
 assert.throws(()=>outline(blank([{...safe,bands:{no:1}}])),/кромку/);
 assert.throws(()=>outline(blank([{...safe,cutterDiameter:13}])),/фрезы/);
});
const close=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6;
const head=s=>(s.arc||s.line).slice(0,2),tail=s=>(s.arc||s.line).slice(-2);
function closed(path){
 assert.ok(path.length);
 for(const [i,s] of path.entries())assert.ok(close(tail(s),head(path[(i+1)%path.length])));
}
test('Corners, edge notches and internal holes preserve radii, tape, side IDs and direction from all four anchors',()=>{
 for(const fromX of [true,false])for(const fromY of [true,false]){
  for(const op of shapes){
   const cut={...op,fromX,fromY};delete cut.bands;
   const segments=openingSegments(cut,495,602);
   cut.bands=Object.fromEntries(segments.map((seg,i)=>[seg.id,[0,.4,.8,1,2,3][(i+2)%6]]));
   const path=outline(blank([cut])),inner=path.filter(s=>s.opening===0),outer=path.filter(s=>s.opening==null);
   if(cut.x&&cut.y){closed(inner);closed(outer);}else closed(path);
   for(const seg of segments){
    const same=inner.filter(s=>s.side===seg.id);
    assert.equal(same.length,cut.kind==='oval'?48:cut.kind==='circle'?2:1);
    assert.ok(same.every(s=>s.edge===-1&&s.tape===cut.bands[seg.id]));
    if(cut.kind==='oval')continue;
    if(cut.kind==='circle'){assert.ok(same.every(s=>s.arc));continue;}
    const points=seg.points;
    const match=same[0];
    assert.ok([head(match),tail(match)].every(p=>close(p,points[0])||close(p,points.at(-1))));
    if(points.length>2)assert.ok(close(match.arc.slice(2,4),points[Math.floor(points.length/2)]));
   }
  }
 }
 const path=outline(blank(shapes));
 closed(path.filter(s=>s.opening==null||!shapes[s.opening].x||!shapes[s.opening].y));
 for(const [i,op] of shapes.entries())if(op.x&&op.y)closed(path.filter(s=>s.opening===i));
 assert.deepEqual(path.find(s=>s.opening===1).arc.map(Math.round),[285,135,260,110,235,135]);
 assert.equal(path.find(s=>s.side==='X1Y1'&&s.opening===0).tape,2);
});
test('Finishing pass retains fractional PVC on opening edges and uses workshop gauges elsewhere',()=>{
 const fn=Function(block('function millGauge','function assignCatalogueEdges')+block('function applyEdgeMilling','function nativeDrilling')+
  'return {applyEdgeMilling,verifyEdgeMilling}')();
 const list=[.4,.8,2,3].map((tape,i)=>({Thickness:tape,Allowance:tape,ElemIndex:i,ClipPanel:true}));
 const panel={Butts:{Butts:list,Count:list.length}};
 const path=list.map(e=>({tape:e.Thickness}));
 const checks=Function('verifyOpeningOutline',block('function millGauge','function assignCatalogueEdges')+
  block('function applyEdgeMilling','function nativeDrilling')+'return applyEdgeMilling')(()=>{})([{panel,openingPath:path}]);
 fn.verifyEdgeMilling(checks,[]);
 assert.deepEqual(list.map(e=>e.Thickness),[.4,.8,2,3]);
 list[1].Thickness=1;assert.throws(()=>fn.verifyEdgeMilling(checks,[]),/прифуговку/);
});
for(const coupe of [false,true])test('Panel review and native export, including changes after approval · '+(coupe?'coupe':'hinged'),async()=>{
 const items=make(coupe,shapes,90),materials={};
 for(const item of items){
  const thickness=item.blank_thickness_mm;
  item.body_variant_id='qa'+thickness;
  materials[item.body_variant_id]={name:'QA '+thickness,thickness,variant_id:item.body_variant_id};
  if(coupe){
   const kit=item.assistant_carcass.spec.coupeMS161;
   kit.leaves=[...kit.pattern].map(()=>[{kind:'wood',mm:null}]);
  }
 }
 const [row]=openingReviews(items);
 assert.equal(row.problem,'');
 assert.throws(()=>assertApprovedOpenings(items),/согласование/);
 row.item.blank_opening_review=row.stamp;
 const saved=JSON.parse(JSON.stringify(items));
 assert.equal(assertApprovedOpenings(saved).size,1);
 for(const change of [
  it=>it.blank_cutouts[0].x++,it=>it.blank_cutouts[0].r++,it=>it.blank_cutouts[0].bands.X0=2,
  it=>it.blank_machining[0].offset++,it=>it.blank_width_mm++,it=>it.blank_edge_code='0000',
  it=>it.blank_shelf='board/confirmat',it=>delete it.blank_cutouts,
 ]){
  const next=structuredClone(items);change(next.find(it=>it.blank_cutouts));
  assert.throws(()=>assertApprovedOpenings(next),/БАЗИС/);
 }
 const conflict=make(coupe,[{...safe,x:21,y:100,fromY:false}]);
 assert.match(openingReviews(conflict)[0].problem,/Паз/);
 const doc=JSON.parse(await nativeDocument({scene:{items:saved,room:{width:6000,height:3000,depth:4000},plinths:[],wallPanels:[]},
  name:'QA',materials,exportedAt:'2026-12-29T00:00:00Z',editableB3d:true}));
 assert.equal(doc.minimum_importer,'9.9.104');
 assert.equal(doc.items.some(it=>it.modus_ms161),coupe);
 const parts=doc.items.filter(it=>it.blank?.openings);
 assert.equal(parts.length,1);
 const part=parts[0];
 assert.equal(part.blank_item_id,row.item.item_id);
 assert.equal(part.blank.schema,3);
 assert.deepEqual(part.blank.openings,shapes);
 assert.equal(part.blank.openings_confirmed,true);
 assert.equal(part.blank.edge_code,row.item.blank_edge_code);
 assert.deepEqual(part.blank.machining,row.item.blank_machining);
 assert.ok(outline(part.blank).length>50);
 assert.ok(doc.items.some(it=>it.blank?.schema===1));
 assert.ok(!JSON.stringify(doc).includes('blank_opening_review'));
});
