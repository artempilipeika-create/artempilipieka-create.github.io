import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {previewMounts} from '../../backend/v2/cabinet_assets/planner/panel-opening-hardware.mjs';
import {placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {openingContacts,openingZones,openingWarning} from '../../backend/v2/cabinet_assets/planner/panel-opening-checks.mjs';
import {checkProject} from '../../backend/v2/cabinet_assets/planner/project-checks.mjs';
import {mirrorOpening} from '../../backend/v2/cabinet_assets/planner/panel-openings.mjs';

const groove={kind:'groove',face:1,edge:'x0',offset:21,width:5,depth:4,start:47,end:85};
const blank={blank_axis:'horizontal',blank_width_mm:500,blank_length_mm:600,blank_thickness_mm:18,blank_edge_code:'0000'};
const cut=(x,y,w=10,h=10)=>({kind:'rect',x,y,w,h,fromX:false,fromY:false});
const check=(op,edit={})=>openingContacts({...blank,blank_machining:[{...groove,...edit}]},op);
test('The groove footprint uses the finished datum on each edge, both faces and both stops',()=>{
 for(const edge of ['x0','x1','y0','y1'])for(const face of [0,1]){
  const vertical=edge[0]==='x',span=vertical?600:500;
  const at=t=>{
   const op=vertical?cut(16,t,18,3):cut(t,16,3,18);
   return check(edge.endsWith('1')?mirrorOpening(op,edge[0].toUpperCase()):op,{face,edge});
  };
  assert.equal(at(43).length,0);
  assert.equal(at(46)[0].zone.edge,edge);
  assert.equal(at(span-86).length,1);
  assert.equal(at(span-84).length,0);
 }
 assert.equal(check(cut(20,80,40,40),{offset:28,end:485,start:85}).length,1);
 assert.match(check(cut(22,80),{lightSystem:'AQ'})[0].name,/Паз подсветки/);
 assert.equal(check(cut(5,80),{kind:'rabbet',width:4,offset:0}).length,0);
 assert.equal(check(cut(12,80),{kind:'miter',land:7}).length,0);
 assert.match(check(cut(10,80),{kind:'miter',land:7})[0].name,/Запил/);
});
test('Bounding boxes alone never mark a groove in a retained corner, arc or concave recess',()=>{
 for(const op of [
  {...cut(0,0,100,100),kind:'slope'},
  {...cut(0,0,100,100),kind:'round'},
  {...cut(10,10,90,90),kind:'circle'},
  {...cut(10,10,90,90),kind:'oval',h:89},
  {...cut(10,10,90,90),r:24},
  {...cut(10,10,90,90),kind:'polygon',vertices:[[0,0],[90,0],[90,22],[22,22],[22,90],[0,90]]}
 ]){
  assert.deepEqual(check(op,{start:96,end:502,offset:96,width:2}),[],op.kind);
  assert.equal(check(op,{start:20,end:530,offset:11,width:2}).length,1,op.kind);
 }
 const circle={...cut(10,10,200,200),kind:'circle'};
 const u=110+Math.cos(Math.PI/48)*104,v=110+Math.sin(Math.PI/48)*104;
 assert.equal(openingContacts(blank,circle,[{u,v,r:4}]).length,1);
 assert.equal(openingContacts(blank,circle,[{u,v,r:3.98}]).length,0);
 const oval={...circle,kind:'oval',h:60};
 assert.equal(openingContacts(blank,oval,[{u:110,v:75,r:5}]).length,1);
 assert.equal(openingContacts(blank,oval,[{u:110,v:75.01,r:5}]).length,0);
});
test('Only actual PVC strips warn, with correct side, thickness, origin and explicit inner tape',()=>{
 for(const [code,edge,op] of [['1000','x1',cut(489,100)],['0100','x0',cut(1,100)],['0010','y0',cut(100,1)],['0001','y1',cut(100,589)]]){
  const b={...blank,blank_edge_code:code,blank_edge_thickness_mm:2};
  assert.equal(openingContacts(b,op)[0].zone.edge,edge);
  assert.equal(openingContacts({...b,blank_edge_thickness_mm:.8},op).length,0);
  assert.equal(openingContacts(b,mirrorOpening(op,edge[0].toUpperCase())).length,0);
 }
 const b={...blank,blank_edge_code:'0100',blank_edge_thickness_mm:1};
 assert.equal(openingContacts(b,{...cut(0,30),kind:'notch'})[0].type,'edge');
 assert.deepEqual(openingZones({...b,blank_edge_code:'0000',blank_thickness_mm:3}),[]);
 assert.equal(openingContacts(b,{...cut(2,10),bands:{X0:0,X1:2}}).length,0);
 assert.equal(openingContacts(b,{...cut(2,10),bands:{X0:2}})[0].band.id,'X0');
 assert.equal(check({...cut(27,100),bands:{X0:2}})[0].band.id,'X0');
 assert.equal(openingContacts(blank,{...cut(20,20),bands:{Y1:2}},[{u:25,v:34,r:2}])[0].band.id,'Y1');
});
const fixture=coupe=>({...newWardrobe(),width:1036,height:2200,overallWidth:1036,overallHeight:2200,depth:600,
 clearLayout:true,...(coupe?{coupeMS161:msDefault()}:{}),sections:2,dividerPositions:[380],sectionShelves:[1,1],
 shelfLevels:[[700],[880]].map(a=>a.map(mm=>({mode:'gap',mm}))),shelfChoices:[['board/confirmat_dowel'],['board/cam_dowel']],
 partFits:{'shelf-0-0':{edges:'1101'},'shelf-1-0':{edges:'1010'}},machining:{'shelf-1-0':[groove]}});
for(const coupe of [false,true])test((coupe?'Coupe':'Swing')+' · preview and rotated saved project identify every collision on the right shelf',()=>{
 const key='shelf-1-0',op=cut(.5,31,77,80),safe=cut(120,140,80,90);
 const built=checkedBank({...fixture(coupe),cutouts:{[key]:[safe,op]}});
 const shelf=built.parts.find(p=>p.key===key),points=previewMounts(built,shelf).points;
 const original=structuredClone(shelf.item);
 assert.equal(openingWarning(shelf.item,safe,points),'');
 const hits=openingContacts(shelf.item,op,points);
 assert.deepEqual(hits.map(c=>c.type),['machining','edge','hardware']);
 assert.deepEqual(hits.map(c=>[c.u,c.v]),[[23.5,79],[.75,71],[70,34]]);
 assert.match(openingWarning(shelf.item,cut(77,31),points),/чашка эксцентрика Ø15/);
 assert.equal(openingWarning(shelf.item,cut(78,31),points),'');
 const other=built.parts.find(p=>p.key==='shelf-0-0'),fixed=previewMounts(built,other).points;
 assert.match(openingWarning(other.item,cut(68,18),fixed),/конфирмат/);
 assert.match(openingWarning(other.item,cut(100,12),fixed),/шкант/);
 assert.equal(openingWarning(other.item,cut(100,25),fixed),'');
 assert.deepEqual(shelf.item,original);
 const room={width:4000,depth:3000,height:2600,features:[],setup_complete:true};
 for(const rotation of [0,90,180,270]){
  const items=placeCarcass(built,{x:220,z:310,rotation,elevation_mm:90})
   .map(i=>({...i,assistant_carcass:{group_id:'drawer-placement',spec:built.spec}}));
  const saved=JSON.parse(JSON.stringify({items,room})),snapshot=structuredClone(saved);
  const warnings=checkProject(saved,{template:()=>null}).issues.filter(i=>i.code==='cutout-hardware');
  assert.equal(warnings.length,1);
  assert.equal(warnings[0].severity,'warning');
  assert.equal(warnings[0].itemId,shelf.item.item_id);
  assert.match(warnings[0].message,/Полка 1 · секция 2 · вырез 2.*Паз.*Кромка ПВХ.*чашка эксцентрика.*X 70 · Y 34/);
  assert.deepEqual(saved,snapshot);
 }
});
test('Hinge cups on opposing leaves use the catalogue offset without inventing unknown plate pilots',()=>{
 const hinge={article:'112595',manual:true};
 const built=checkedBank({...fixture(false),dividerPositions:[491],
  front:{swing:'pair',offset:90,hinges:{'door-left':hinge,'door-right':hinge}}});
 for(const side of ['left','right']){
  const part=built.parts.find(p=>p.key==='door-'+side);
  const {points,unchecked}=previewMounts(built,part);
  assert.deepEqual(unchecked,['планки петель']);
  assert.equal(points[0].u,side==='left'?21:part.item.blank_width_mm-21);
  const op={...cut(38,88,3,4),fromX:side==='right'};
  assert.match(openingWarning(part.item,op,points),/чашка петли Ø35/);
  assert.equal(openingWarning(part.item,{...op,x:39},points),'');
 }
});
