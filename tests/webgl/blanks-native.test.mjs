import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {blankItem,cuttingSize} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {BLANK_SOURCES,blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {newDresser,setDresserLayout,syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
const source=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
const material={name:'ЛДСП тест',article:'T',thickness:18};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
function setup(code){
 const panel={isPanel:true,Name:'Заготовка_Вертикальная',Thickness:18,PositionX:18,Build(){},
 Contour:{lines:[],Clear(){this.lines=[];},AddLine(...l){this.lines.push(l);}},
 Butts:{Butts:[1,3,0,2].filter((_,i)=>code[i]==='1').map(ElemIndex=>({ElemIndex})),get Count(){return this.Butts.length;},Clear(){this.Butts=[];},Add(){const b={};this.Butts.push(b);return b;}}};
 const frame={isFrame:true,Width:18,Height:600,Depth:510};
 const obj={Name:'Заготовка',Count:2,Objects:[frame,panel],rotations:[],PositionX:0,PositionY:0,PositionZ:0,AsList(){return this;},Build(){},
 SetDefaultTransform(){this.rotations=[];this.PositionX=this.PositionY=this.PositionZ=0;},
 ToGlobal(p){let v={...p};for(const [ax,deg] of this.rotations){const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),{x,y,z}=v;
 v=ax.x?{x,y:c*y-s*z,z:s*y+c*z}:ax.y?{x:c*x+s*z,y,z:-s*x+c*z}:{x:c*x-s*y,y:s*x+c*y,z};}
 return {x:v.x+this.PositionX,y:v.y+this.PositionY,z:v.z+this.PositionZ};}};
 const c=vm.createContext({require:createRequire(import.meta.url),process,console,
 objectTransformation:{RotateObject:(o,a,d)=>o.rotations.push([a,d])},
 objectTypeChecker:{ObjectIsPanel:p=>p.isPanel,ObjectIsLimits:p=>p.isFrame},historyOperations:{RegisterObjectChanging(){}},
 materialData:{CreateMaterialData:(name,thickness)=>({name,thickness}),SetupObjectMaterial:(p,m)=>{p.MaterialName=m.name;}}});
 vm.runInContext(source.slice(0,source.lastIndexOf('(function main()')),c);
 return {c,obj,panel,frame};
}
test('9.9.102 imports short 16 mm drawer sides and 4 mm HDF bottoms without changing older blanks',()=>{
 for(const rotation of [0,90,180,270]){
  for(const [role,axis,length,partWidth,thickness,edges] of [
   ['side-left','side',77,450,16,'0101'],['side-right','side',95,400,16,'0101'],
   ['front','back',604,77,16,'0100'],['bottom','horizontal',615,428,4,'0000']
  ]){
   const {c,obj,panel}=setup(BLANK_SOURCES[edges]?edges:'1111');
   const piece=blankItem({item_id:'case:drawer-0-0-'+role,axis,length,partWidth,thickness,edges,rotation});
   const row=blankNativeItem(piece,{...material,thickness});
   c.validateProjectExport({format:'martin-forest-bazis-native-v21',minimum_importer:'9.9.102',items:[row]});
   c.resizeAndPlace(obj,row,[]);
   assert.equal(panel.Thickness,thickness);assert.equal(panel.Butts.Count,edges.split('1').length-1);
   if(thickness===4){
    const invalid=structuredClone(row);invalid.blank_item_id='case:shelf-0-0';
    assert.throws(()=>c.resizeAndPlace(setup('0000').obj,invalid,[]),/параметры/);
   }
  }
 }
});
test('PVC references follow each real contour side and grain direction survives material assignment',()=>{
 const piece=blankItem({item_id:'case:left',length:2100,partWidth:595,axis:'side',edges:'1111'});
 const tape={edge_id:'00000000-0000-4000-8000-000000000001',article:'M1',name:'PVC 1',thickness:1,width:23};
 const stock={...material,auto_edges:{1:{...tape,article:'AUTO'}}};
 for(const axis of ['length','width']){
  const {c,obj,panel}=setup('1111');
  const row=blankNativeItem({...piece,blank_edge_thickness_mm:1,blank_grain:{axis},blank_edge_materials:[tape,null,{...tape,article:'M2'},null]},stock);
  c.validateProjectExport({format:'martin-forest-bazis-native-v21',minimum_importer:'9.9.101',items:[row]});
  c.resizeAndPlace(obj,row,[]);
  assert.equal(panel.TextureOrientation,axis==='length'?2:1);
  assert.deepEqual([1,3,0,2].map(n=>panel.Butts.Butts.find(b=>b.ElemIndex===n).Sign),['M1','AUTO','M2','AUTO']);
  row.blank.edge_materials[0].width=12;
  assert.throws(()=>c.resizeAndPlace(obj,row,[]),/ПВХ/);
 }
});
test('flush ceiling joint imports one stepped post with continuous PVC and unchanged back datum',()=>{
 for(const code of ['1000','1011','1111'])for(const rotation of [0,90,180,270]){
  const {c,obj,panel,frame}=setup(code);
  const post=blankItem({item_id:'case:left',length:2100,partWidth:595,axis:'side',edges:code,
   rotation,x:800,z:150,elevation:100,blank_ceiling_step:{height:80,projection:18}});
  const row=blankNativeItem(post,material);
  c.validateProjectExport({format:'martin-forest-bazis-native-v21',minimum_importer:'9.9.100',items:[row]});
  c.resizeAndPlace(obj,row,[]);
  assert.equal(frame.Depth,595);
  assert.deepEqual(panel.Contour.lines,[[0,0,577,0],[577,0,577,2020],[577,2020,595,2020],
   [595,2020,595,2100],[595,2100,0,2100],[0,2100,0,0]]);
  assert.deepEqual(panel.Butts.Butts.map(b=>b.ElemIndex),code==='1000'?[1,3]:code==='1011'?[0,1,2,3,4]:[0,1,2,3,4,5]);
  close(localPoint(obj.ToGlobal({x:9,y:0,z:0}),rotation).z,localPoint(post,rotation).z-577/2);
  row.blank.ceiling_step.height=2100;
  assert.throws(()=>c.resizeAndPlace(setup(code).obj,row,[]),/выступ/);
 }
});
test('Cutting keeps finished dimensions and BAZIS matches milling without changing the tape SKU',()=>{
 for(const actual of [.4,.8,1,1.8,2,3])for(const code of ['0000','1000','1100','0011','1111']){
  const {c,obj,panel}=setup(BLANK_SOURCES[code]?code:'1111');
  const stock={name:'ПВХ QA',article:'SKU'+(actual*10),thickness:actual,width:22};
  const item=blankItem({length:600,partWidth:400,axis:'horizontal',edges:code,blank_edge_thickness_mm:actual});
  const row=blankNativeItem(item,{...material,auto_edges:{[actual]:stock}});
  c.resizeAndPlace(obj,row,[]);
  assert.deepEqual(row.blank.cut,{length:600,width:400});
  assert.equal(row.blank.edge_thickness,actual);
  assert.equal(panel.Butts.Count,code.split('1').length-1);
  const gauge=actual===2?2:1;
  for(const band of panel.Butts.Butts){
   assert.ok(band.Material.includes(stock.article));
   assert.deepEqual([band.Thickness,band.Allowance,band.ClipPanel],[gauge,gauge,true]);
  }
  const checks=c.applyEdgeMilling([{panel}]);
  c.verifyEdgeMilling(checks,[]);
  if(panel.Butts.Count){
   panel.Butts.Butts[0].Allowance=0;
   assert.throws(()=>c.verifyEdgeMilling(checks,[]),/прифуговку/);
  }
 }
});
test('Imported panels keep existing stock and receive matched milling on each edge',()=>{
 const {c,panel}=setup('1100');
 Object.assign(panel.Butts.Butts[0],{Material:'ПВХ 0,8\rA',Thickness:.8,Allowance:0,ClipPanel:false});
 Object.assign(panel.Butts.Butts[1],{Material:'ПВХ 2\rB',Thickness:2,Allowance:0,ClipPanel:true});
 c.verifyEdgeMilling(c.applyEdgeMilling([{panel}]),[]);
 assert.deepEqual(panel.Butts.Butts.map(b=>[b.Material,b.Thickness,b.Allowance,b.ClipPanel]),
  [['ПВХ 0,8\rA',1,1,true],['ПВХ 2\rB',2,2,true]]);
});
test('BAZIS bands both returns of a sink false-panel step and the rounded Gola cut on the sink side',()=>{
 for(const hand of ['left','right'])for(const kind of ['step','gola']){
  const stepped=kind==='step',part=stepped?'corner-filler':hand,{c,obj,panel}=setup('1111');
  panel.Contour.AddArc3=function(...points){this.lines.push(points);};
  const item=blankItem({item_id:'sink:'+part,length:688,partWidth:stepped?120:510,axis:stepped?'front':'side',edges:'1111',blank_edge_thickness_mm:stepped?2:1});
  const row=blankNativeItem(item,material);
  row.blank.full_perimeter=true;
  if(stepped)row.blank.corner_step={side:hand,width:82,height:27};
  else row.blank.gola_cuts=[{kind:'L',depth:27,rawLow:631,rawHigh:688}];
  c.resizeAndPlace(obj,row,[]);
  assert.ok(panel.Contour.lines.length>=6);
  assert.deepEqual(panel.Butts.Butts.map(b=>b.ElemIndex),panel.Contour.lines.map((_,i)=>i));
  if(!stepped)assert.ok(panel.Contour.lines.some(points=>points.length===3));
 }
});

test('Fractional plinths and pull-out fronts reach BAZIS at full length with all four bands',()=>{
 for(const [key,axis,length,partWidth,gauge] of [
  ['plinth','back',2418.5,97,1],['plinth','back',1500.25,97,1],
  ['basket-face-1','front',730.5,447,2],['basket-face-1','front',730.5,297,2],
  ['basket-face-2','front',365.5,447,1],['dishwasher-face','front',719.5,597,1]
 ]){
  const it=blankItem({item_id:'qa:'+key,axis,length,partWidth,edges:'1111',blank_edge_thickness_mm:gauge});
  if(key==='plinth')it.blank_plinth_joint=true;
  const row=blankNativeItem(it,material),{c,obj,panel,frame}=setup('1111');
  c.resizeAndPlace(obj,row,[]);
  assert.deepEqual([frame.Width,frame.Height,frame.Depth],[18,length,partWidth]);
  assert.equal(panel.Butts.Count,4);
  assert.deepEqual(row.blank.cut,{length,width:partWidth});
 }
});
test('Fractional lengths remain restricted by part and mounting axis in the importer',()=>{
 for(const [key,axis,length] of [['basket-face-1','front',730.25],['plinth','back',920.125],['other','front',730.5],['basket-face-1','side',730.5]]){
  const row=blankNativeItem(blankItem({item_id:'qa:'+key,axis,length:730,partWidth:297,edges:'1111'}),material);
  row.blank.length=length;
  const {c,obj,panel}=setup('1111');
  assert.throws(()=>c.resizeAndPlace(obj,row,[]),/Некорректные параметры заготовки/);
  assert.equal(panel.Contour.lines.length,0);
 }
});

test('VMUD preserves both half-mm returns and the three double fascia screws in BAZIS',()=>{
 for(const swing of ['left','right'])for(const rotation of [0,90,180,270]){
  const f=kitchenFields('wall-corner');
  Object.assign(f,{swing,width:800,height:862,depth:317,handle:'none',hinge:'18845'});
  Object.assign(f.workshop,{cornerFinish:'vmud',blindMode:'auto',returnDepth:317,returnProjection:18});
  const spec=kitchenSpec(f),items=placeCarcass(buildCarcass(spec,{idPrefix:'turn'}),{x:350,z:-400,elevation_mm:1520,rotation})
   .map(p=>({...p,assistant_carcass:{group_id:'turn',spec}}));
  const loaded=new Set();
  for(const key of ['face','body','end']){
   const strip=items.find(p=>p.item_id==='turn:corner-strip-edge-'+key),row=blankNativeItem(strip,material,items);
   const length=key==='face'?859:842.5;
   const {c,obj,panel,frame}=setup('1111');
   for(const minimum_importer of ['9.9.74','9.9.75'])
    c.validateProjectExport({format:'martin-forest-bazis-native-v3',items:[row],minimum_importer},'turn.json');
   c.resizeAndPlace(obj,row,[]);
   assert.deepEqual([frame.Width,frame.Height,frame.Depth],[18,length,50]);
   assert.deepEqual(row.blank.cut,{length,width:50});
   assert.equal(panel.Butts.Count,4);
   const centre=obj.ToGlobal({x:9,y:0,z:25});
   for(const axis of ['x','y','z'])close(centre[axis],row.position[axis]);
   loaded.add(row.blank_item_id);
   if(key==='face')continue;
   const invalid={...row,blank:{...row.blank,length:842.25},target:{...row.target,height:842.25}};
   assert.throws(()=>c.resizeAndPlace(obj,invalid,[]),/Некорректные параметры заготовки/);
   assert.throws(()=>c.resizeAndPlace(obj,{...row,blank_item_id:'turn:left'},[]),/Некорректные параметры заготовки/);
  }
  const screws=nativeCarcassJoints(items).filter(k=>k.article==='12867');
  assert.equal(screws.length,3);
  for(const screw of screws){
   assert.ok(loaded.has(screw.host_blank_id)&&loaded.has(screw.joined_panel_id));
   const {c,obj}=setup('1111');
   c.resizeAndPlace(obj,screw,[]);
   const anchor=obj.ToGlobal({x:0,y:0,z:0});
   for(const k of ['x','y','z'])close(anchor[k],screw.position[k]);
  }
 }
});

test('9.9.57 still imports the 48.5 mm single-strip corner from previous exports',()=>{
 for(const swing of ['left','right'])for(const handle of ['118124','79080']){
  const f=kitchenFields('base-corner');
  Object.assign(f,{swing,handle,width:1050,height:720,shelves:0});
  Object.assign(f.workshop,{blind:648,cornerFinish:'edge',cornerLayout:'handles',sink:true});
  const spec={...kitchenSpec(f),kitchenStandard:5},rotation=swing==='left'?90:270;
  const items=placeCarcass(buildCarcass(spec,{idPrefix:'corner'}),{x:350,z:-400,elevation_mm:0,rotation})
   .map(p=>({...p,assistant_carcass:{group_id:'corner',spec}}));
  const strip=items.find(p=>p.item_id==='corner:corner-strip-edge-face');
  const row=blankNativeItem(strip,material,items);
  assert.deepEqual([row.blank.axis,row.blank.length,row.blank.width,row.blank.thickness],['side',handle==='118124'?688:716,48.5,18]);
  const {c,obj,panel,frame}=setup('1111');
  for(const minimum_importer of ['9.9.56','9.9.57'])c.validateProjectExport({format:'martin-forest-bazis-native-v24',minimum_importer,items:[row]},'Gola_1050.mf-bazis (6).json');
  c.resizeAndPlace(obj,row,[]);
  assert.deepEqual([frame.Width,frame.Height,frame.Depth],[18,row.blank.length,48.5]);
  assert.deepEqual(panel.Contour.lines,[[0,0,48.5,0],[48.5,0,48.5,row.blank.length],[48.5,row.blank.length,0,row.blank.length],[0,row.blank.length,0,0]]);
  assert.deepEqual(panel.Butts.Butts.map(b=>[b.ElemIndex,b.Thickness,b.ClipPanel]),[0,1,2,3].map(i=>[i,1,true]));
  const centre=obj.ToGlobal({x:9,y:0,z:24.25});
  for(const axis of ['x','y','z'])close(centre[axis],row.position[axis]);
  const invalid=structuredClone(row);invalid.blank.width=48.25;invalid.target.depth=48.25;
  assert.throws(()=>c.resizeAndPlace(obj,invalid,[]),/Ширина заготовки|Некорректные параметры заготовки/);
  assert.throws(()=>c.resizeAndPlace(obj,{...row,blank_item_id:'corner:left'},[]),/Ширина заготовки|Некорректные параметры заготовки/);
 }
});

test('9.9.57 builds three full-width 50 mm return strips with matching 50 mm cuts',()=>{
 for(const swing of ['left','right']){
  const f=kitchenFields('base-corner');
  Object.assign(f,{swing,handle:'118124',shelves:0});Object.assign(f.workshop,{sink:true,cornerLayout:'handles',returnDepth:400});
  const spec=kitchenSpec(f),rotation=swing==='left'?90:270;
  const items=placeCarcass(buildCarcass(spec,{idPrefix:'corner'}),{x:350,z:-400,elevation_mm:0,rotation})
   .map(p=>({...p,assistant_carcass:{group_id:'corner',spec}}));
  for(const key of ['face','body','end']){
   const strip=items.find(p=>p.item_id==='corner:corner-strip-edge-'+key),row=blankNativeItem(strip,material,items);
   const {c,obj,panel,frame}=setup('1111');
   c.resizeAndPlace(obj,row,[]);
   assert.deepEqual([frame.Width,frame.Height,frame.Depth],[18,688,50]);
   assert.deepEqual(row.blank.cut,{length:688,width:50});
   assert.deepEqual(panel.Butts.Butts.map(b=>[b.ElemIndex,b.Thickness,b.ClipPanel]),[0,1,2,3].map(i=>[i,1,true]));
   const centre=obj.ToGlobal({x:9,y:0,z:25});
   for(const axis of ['x','y','z'])close(centre[axis],row.position[axis]);
  }
 }
});

test('blind hinge cups enter the door from the back and the arm faces into the cabinet in BAZIS and WebGL',async()=>{
 const {hingeGeometry}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-hinge-mesh.mjs');
 const {hingeCatalogue}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs');
 const {c,obj}=setup('0000');
 for(const article of ['18845','65559','117003','79B9550'])for(const side of ['left','right']){
  const fit=hingeCatalogue[article],sign=side==='left'?1:-1;
  const cup=hingeGeometry(fit.mesh,sign,'cup'),arm=hingeGeometry(fit.mesh,sign,'body');
  cup.computeBoundingBox();arm.computeBoundingBox();
  const cupDepth=article==='79B9550'?12.8:11.7;
  close(cup.boundingBox.max.z*1000,cupDepth);
  assert.ok(arm.boundingBox.min.z*1000 < -20 && arm.boundingBox.max.z*1000 < (article==='79B9550'?7.3:6));
  assert.ok((sign===1?cup.boundingBox.min.x:-cup.boundingBox.max.x)>0);
  for(const rotation of [0,90,180,270]){
   const origin={x:400,y:192,z:-619},zero={x:0,y:0,z:0};
   c.placeByFrame(obj,null,{source_sha256:fit.sha,article,door_side:side,rotation,position:origin},[],zero);
   const fromAnchor=(x,z)=>{
    const world=obj.ToGlobal({x,y:0,z});
    return localPoint({x:world.x-origin.x,z:world.z-origin.z},rotation);
   };
   const tip=fromAnchor(article==='18845'?-24.5:-25.5,-cupDepth),armTip=fromAnchor(0,-arm.boundingBox.min.z*1000);
   close(tip.z,cup.boundingBox.max.z*1000);assert.ok(tip.x*sign>17.5&&tip.z<18);
   close(armTip.z,arm.boundingBox.min.z*1000);
   const plate=fromAnchor(fit.plateAxis,-8);close(plate.x,-sign*fit.plateAxis);close(plate.z,8);
  }
  cup.dispose();arm.dispose();
 }
});

for(const code of Object.keys(BLANK_SOURCES))for(const axis of ['side','horizontal','back'])for(const rotation of [0,90,180,270])test(`native blank ${code} ${axis} ${rotation}: edges, cut allowance, dimensions and pose`,()=>{
 const item=blankItem({length:764,partWidth:430,axis,edges:code,rotation,elevation:650,x:-1200,z:345,blank_edge_thickness_mm:2});
 const out=blankNativeItem(item,material),{c,obj,panel,frame}=setup(code);
 const result=c.resizeAndPlace(obj,out,[]);
 assert.equal(result.materialChecks.length,1);assert.equal(panel.Contour.lines.length,4);
 assert.deepEqual(panel.Contour.lines,[[0,0,430,0],[430,0,430,764],[430,764,0,764],[0,764,0,0]]);
 assert.equal(frame.Height,764);assert.equal(frame.Depth,430);assert.equal(frame.Width,18);
 assert.equal(panel.Butts.Count,code.split('1').length-1);
 panel.Butts.Butts.forEach(e=>{assert.equal(e.ClipPanel,true);assert.equal(e.Thickness,2);assert.equal(e.Allowance,2);});
 const corners=[];for(const x of [0,18])for(const y of [0,764])for(const z of [0,430])corners.push(obj.ToGlobal({x,y,z}));
 const min=k=>Math.min(...corners.map(p=>p[k])),max=k=>Math.max(...corners.map(p=>p[k]));
 close(min('y'),650);close((min('x')+max('x'))/2,-1200);close((min('z')+max('z'))/2,345);
 close(max('y')-min('y'),item.height);close(max('x')-min('x'),rotation%180?item.depth:item.width);
});
test('donor bytes match pins and unsupported source fails before mutation',()=>{
 for(const donor of Object.values(BLANK_SOURCES)){const bytes=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/blank-sources/'+donor.file,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),donor.sha256);}
 const {c,obj,panel}=setup('1000'),out=blankNativeItem(blankItem(),material);out.source_sha256='bad';assert.throws(()=>c.resizeAndPlace(obj,out,[]),/исходник/);assert.equal(panel.Contour.lines.length,0);
});
test('cut size matches the finished dimensions on adjacent and opposite edges; any four bits export',()=>{
 assert.deepEqual(cuttingSize(blankItem({length:800,partWidth:500,edges:'1011',blank_edge_thickness_mm:2})),{length:800,width:500});
 const out=blankNativeItem(blankItem({edges:'0101'}),material);assert.equal(out.source_sha256,BLANK_SOURCES['1111'].sha256);
 assert.throws(()=>blankNativeItem(blankItem(),null),/материал/);
});

// Use the rebuilt panel contour and the actual donor's local transform (not the
// service frame) to check adjoining faces after the importer has placed them.
for(const rotation of [0,90,180,270])for(const thickness of [16,18,25])
test(`carcass shelves keep finished clearances after native import: ${rotation}°, ${thickness} mm`,()=>{
 for(const shelfGap of [undefined,0,2])for(const edgePolicy of ['front','all']){
  const built=buildCarcass({recipe:'divided',width:1001,sections:3,thickness,edgePolicy,
    ...(shelfGap===undefined?{}:{shelfGap})});
  const items=placeCarcass(built,{x:-400,z:700,elevation_mm:100,rotation});
  const imported=new Map();
  for(const item of items){
   const out=blankNativeItem(item,{name:'Материал тест',thickness:item.blank_thickness_mm});
   const {c,obj,panel}=setup(item.blank_edge_code);c.resizeAndPlace(obj,out,[]);
   const points=panel.Contour.lines.flatMap(([u,v])=>[0,panel.Thickness].map(w=>{
    const global=obj.ToGlobal({x:panel.PositionX-w,y:v,z:u});
    return localPoint(global,rotation);
   }));
   imported.set(item.item_id,{min:Math.min(...points.map(p=>p.x)),max:Math.max(...points.map(p=>p.x))});
  }
  for(const shelf of items.filter(i=>i.blank_binding)){
   const b=shelf.blank_binding,p=imported.get(shelf.item_id);
   const gap=shelf.name.includes('Полка')?(shelfGap??1):0;
   close(p.min-imported.get(b.left_id).max,gap);
   close(imported.get(b.right_id).min-p.max,gap);
  }
 }
});

for(const spec of [{axis:'back',length:598,partWidth:2198,thickness:3,edges:'0000'},
 {axis:'horizontal',length:564,partWidth:80,thickness:18,edges:'1000'},
 {axis:'back',length:564,partWidth:80,thickness:18,edges:'1100'}])
test('corpus panel native rebuild '+JSON.stringify(spec),()=>{
 const item=blankItem(spec),out=blankNativeItem(item,{name:'Материал тест',thickness:spec.thickness});
 const {c,obj,panel}=setup(BLANK_SOURCES[spec.edges]?spec.edges:'1111');
 c.resizeAndPlace(obj,out,[]);
 assert.equal(panel.Thickness,spec.thickness);
 assert.equal(panel.Butts.Count,spec.edges.split('1').length-1);
 assert.deepEqual(panel.Contour.lines,[[0,0,spec.partWidth,0],[spec.partWidth,0,spec.partWidth,spec.length],
   [spec.partWidth,spec.length,0,spec.length],[0,spec.length,0,0]]);
});

test('back cam entry is on rear face and blind bore remains inside 16/18 mm stock at every edge and yaw',async()=>{
 const {nativeCarcassJoints}=await import('../../backend/v2/cabinet_assets/planner/carcass-joints.mjs');
 for(const thickness of [16,18])for(const rotation of [0,90,180,270]){
  const spec={recipe:'shelves',width:920,back:true,backThickness:thickness};
  const items=placeCarcass(buildCarcass(spec,{idPrefix:'g'}),{x:1000,z:750,elevation_mm:80,rotation})
   .map(it=>({...it,assistant_carcass:{group_id:'g',spec}}));
  const back=items.find(i=>i.item_id==='g:back'),centre=localPoint(back,rotation),rear=centre.z-thickness/2;
  for(const joint of nativeCarcassJoints(items).filter(i=>i.joint_part==='cam'&&i.joint_back_face)){
   const {obj,c}=setup('0000');c.placeByFrame(obj,null,joint,[],{x:0,y:0,z:0});
   const entry=obj.ToGlobal({x:34,y:-9,z:0}),end=obj.ToGlobal({x:34,y:4,z:0});
   close(localPoint(entry,rotation).z,rear);close(localPoint(end,rotation).z,rear+13);
   close(localPoint(entry,rotation).x,localPoint(end,rotation).x);close(entry.y,end.y);
   const x=localPoint(entry,rotation).x-centre.x,y=entry.y-back.elevation_mm;
   assert.ok(Math.abs(x)+7.5<back.width/2 && y>7.5 && y<back.height-7.5);
   assert.ok(thickness-13>=3);
  }
 }
});

test('visible dresser lid mounts on cams inside both side walls in every rotation',async()=>{
 const {nativeCarcassJoints}=await import('../../backend/v2/cabinet_assets/planner/carcass-joints.mjs');
 for(const [thickness,depth] of [[16,200],[18,450]])for(const rotation of [0,90,180,270]){
  const fields={...newDresser(),thickness,depth};
  setDresserLayout(fields,['open','open']);
  const spec=wardrobeSpec(syncDresser(fields));
  const items=placeCarcass(buildCarcass(spec,{idPrefix:'g'}),{x:1000,z:750,elevation_mm:80,rotation})
   .map(it=>({...it,assistant_carcass:{spec,group_id:'g'}}));
  const joints=nativeCarcassJoints(items);
  assert.deepEqual(spec.joints,{top:'cam_dowel',bottom:'confirmat'});
  const lid=joints.filter(j=>j.host_blank_id==='g:top');
  assert.equal(lid.length,12);
  for(const cam of lid.filter(j=>j.joint_part==='cam')){
   const post=items.find(i=>i.item_id===cam.joined_panel_id);
   const {obj,c}=setup('0000');c.placeByFrame(obj,null,cam,[],{x:0,y:0,z:0});
   const origin=localPoint(post,rotation),face=post.item_id==='g:left'?1:-1;
   const entry=obj.ToGlobal({x:34,y:-9,z:0}),end=obj.ToGlobal({x:34,y:4,z:0});
   close(localPoint(entry,rotation).x,origin.x+face*thickness/2);
   close(localPoint(end,rotation).x,origin.x+face*(thickness/2-13));
   close(entry.y,post.elevation_mm+post.height-34);
   const distance=post.depth/2-Math.abs(localPoint(entry,rotation).z-origin.z);
   assert.ok(distance>=50);
  }
 }
});

test('BAZIS places return dowels through the strip back, cams towards the drawer and screws from outside',async()=>{
 const {msDefault}=await import('../../backend/v2/cabinet_assets/planner/modus-ms161.mjs');
 const {obj,c}=setup('0000');
 for(const sliding of [false,true])for(const rotation of [0,90,180,270]){
  const visibleLeft=rotation%180===0;
  const spec=wardrobeSpec({width:900,height:1800,depth:600,thickness:18,sections:1,sectionShelves:[1],
   back:true,clearLayout:true,shelfLevels:[[{mode:'floor',mm:680}]],
   assembly:{visibleLeft,visibleRight:!visibleLeft},
   ...(sliding?{coupeMS161:msDefault()}:{front:{swing:'pair',offset:90,hinges:{'door-left':{article:'71B7550',manual:true},'door-right':{article:'71B7550',manual:true}}}}),
   drawerBanks:[{kind:'internal',layout:'equal',gap:20,faces:[{height:null},{height:null},{height:null}],
    ...(sliding?{coupeReturn:{left:60,right:'auto'}}:{swingReturn:{left:60,right:65}})}]});
  const items=placeCarcass(buildCarcass(spec,{idPrefix:'g'}),{x:745,z:320,elevation_mm:140,rotation})
   .map(it=>({...it,assistant_carcass:{spec,group_id:'g'}}));
  const joints=nativeCarcassJoints(items);
  const local=(x,y=0)=>{const a=obj.ToGlobal({x,y,z:0});return {...localPoint(a,rotation),y:a.y};};
  for(const [side,sign] of [['left',1],['right',-1]]){
   const id='g:drawer-0-spacer-'+side,post=items.find(p=>p.item_id===id),nose=items.find(p=>p.item_id===id+'-nose');
   const center=localPoint(post,rotation),face=localPoint(nose,rotation),front=center.z+post.depth/2;
   const visible=side==='left'?visibleLeft:!visibleLeft;
   const rows=joints.filter(j=>[id,nose.item_id].includes(j.joined_panel_id));
   assert.equal(rows.length,visible?12:10);
   for(const j of rows){
    c.resizeAndPlace(obj,j,[]);
    const a=local(0),b=local(1);
    if(j.joined_panel_id===nose.item_id){
     assert.equal(j.host_blank_id,'g:'+side);
     close(a.x,face.x-sign*nose.width/2);close(a.z,face.z);
     close(b.x-a.x,sign);close(b.y,a.y);close(b.z,a.z);
     if(j.joint_part==='cam')close(local(34,-9).z,face.z-9);
    }else if(j.host_blank_id===nose.item_id){
     assert.ok(['cam','dowel'].includes(j.joint_part));
     close(a.x,center.x);close(a.z,face.z-9);close(a.z,front);
     close(b.x,a.x);close(b.y,a.y);close(b.z-a.z,-1);
     if(j.joint_part==='cam'){
      const cup=local(34,-9);
      close(cup.x,center.x+sign*9);close(cup.z,front-34);
     }
    }else{
     assert.equal(j.joint_part,'confirmat');
     const host=items.find(p=>p.item_id===j.host_blank_id);
     const bottom=host.item_id==='g:bottom',dir=bottom?1:-1;
     assert.equal(host.blank_axis,'horizontal');
     close(a.y,post.elevation_mm+(bottom?0:post.height));close(a.x,center.x);
     close(b.x,a.x);close(b.z,a.z);close(b.y-a.y,dir);
     close(local(-host.height).y,host.elevation_mm+(bottom?0:host.height));
     assert.ok([70,post.depth-70].includes(front-a.z));
    }
   }
  }
 }
});

test('PRIME 112595 native blank, cup and two plate holes on each side after all room rotations',async()=>{
 const {doorHinges}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs');
 for(const rotation of [0,90,180,270]){
  const spec={recipe:'shelves',width:801,height:1500,sections:1,shelves:0,front:{swing:'pair',offset:130}};
  const items=placeCarcass(buildCarcass(spec,{idPrefix:'g'}),{x:800,z:700,elevation_mm:80,rotation}).map(it=>({...it,assistant_carcass:{group_id:'g',spec}}));
  for(const door of items.filter(it=>it.blank_axis==='front')){
   const {c,obj}=setup('1111'),pos=localPoint(door,rotation),out=blankNativeItem(door,material);
   c.resizeAndPlace(obj,out,[]);
   const rear=localPoint(obj.ToGlobal({x:18,y:0,z:0}),rotation);
   close(rear.x,pos.x-door.width/2);close(rear.z,pos.z-9);
   for(const joint of doorHinges(door,items)){
    const {c,obj}=setup('0000');c.resizeAndPlace(obj,joint,[]);
    const sign=joint.door_side==='left'?1:-1,edge=pos.x-sign*door.width/2;
    const pt=(x,y,z)=>localPoint(obj.ToGlobal({x,y,z}),rotation);
    close(pt(0,4.5,0).x,edge+sign*21);close(pt(0,4.5,0).z,rear.z);
    close(pt(-12,4.5,0).z,rear.z+12);
    for(const z of [-16,16]){
     close(pt(37,0,z).x,edge+sign*16.5);close(pt(37,0,z).z,rear.z-37);
     close(obj.ToGlobal({x:37,y:0,z}).y,joint.position.y-sign*z);
    }
   }
  }
 }
});

test('wardrobe spacer through cut, split PVC, clipped corners and real thin drawer blanks',()=>{
 for(const [cuts,edges,segments] of [[[[74,144]],2,8],[[[74,144,51]],2,8],[[[0,35]],1,6],[[[180,200]],1,6],[[],1,4]]){
  const {c,obj,panel}=setup('1000'),out=blankNativeItem(blankItem({item_id:'g:drawer-0-spacer-left',length:200,partWidth:550,axis:'side',edges:'1000'}),material);
  out.blank.spacer_cuts=cuts;c.resizeAndPlace(obj,out,[]);
  assert.equal(panel.Contour.lines.length,segments);assert.equal(panel.Butts.Count,edges);
  if(cuts.length){
   const [lo,hi,depth=60]=cuts[0];
   assert.ok(panel.Contour.lines.some(([x,y,a,b])=>x===550-depth&&a===x&&y===lo&&b===hi));
  }
  for(const e of panel.Butts.Butts){const [x,,a]=panel.Contour.lines[e.ElemIndex];assert.equal(x,550);assert.equal(a,550);}
 }
 for(const [key,axis,L,T] of [['0-bottom','horizontal',463,3],['0-side-left','side',77,18]]){
  const out=blankNativeItem(blankItem({item_id:'g:drawer-0-'+key,length:L,partWidth:500,thickness:T,axis,edges:'0000'}),{name:'board',thickness:T});
  const {c,obj}=setup('0000');assert.doesNotThrow(()=>c.resizeAndPlace(obj,out,[]));
 }
});

test('the importer mills through clipped PVC on each AKS edge and accepts existing unbanded exports',()=>{
 const contour=()=>({Objects:[],get Count(){return this.Objects.length;},
  AddLine(x,y,a,b){this.Objects.push({Pos1:{x,y},Pos2:{x:a,y:b}});},
  AddRectangle(x,y,a,b){this.AddLine(x,y,a,y);this.AddLine(a,y,a,b);this.AddLine(a,b,x,b);this.AddLine(x,b,x,y);}});
 for(const article of ['67698','75975'])for(const [index,edge] of ['right','left','bottom','top'].entries()){
  const item=blankItem({axis:'front',edges:'1111',length:700,partWidth:410,
   blank_edge_thickness_mm:2,blank_edge_pull:{article,edge}});
  const out=blankNativeItem(item,material),{c,obj,panel}=setup('1111');
  panel.Cuts={Cuts:[],get Count(){return this.Cuts.length;}};
  c.panelOperations={cutType:{freeForm:4},AddCut(p,type,name){
   const cut={CutType:type,Name:name,Contour:contour(),Trajectory:contour()};p.Cuts.Cuts.push(cut);return cut;
  }};
  const plan=c.edgeGripGroovePlan(out.blank),depth=article==='67698'?10.5:13.5;
  const line=index<2?[edge==='right'?410-depth/2:depth/2,0,edge==='right'?410-depth/2:depth/2,700]:
   [0,edge==='top'?700-depth/2:depth/2,410,edge==='top'?700-depth/2:depth/2];
  assert.deepEqual([...plan.line],line);
  c.resizeAndPlace(obj,out,[]);
  assert.equal(panel.Cuts.Count,1);assert.equal(panel.Butts.Count,4);
  assert.ok(panel.Butts.Butts.every(b=>b.Thickness===2 && b.ClipPanel));
  const oldCode=['0111','1011','1101','1110'][index];
  assert.deepEqual([...c.edgeGripGroovePlan({...out.blank,edge_code:oldCode}).line],line);
 }
});

test('standalone half-mm blanks resize on the original donor and reject off-grid cuts',()=>{
 for(const axis of ['back','side','horizontal','front']){
  const item=blankItem({item_id:'panel',axis,length:500.5,partWidth:360.5,edges:'1111'});
  const row=blankNativeItem(item,material);
  assert.equal(row.blank.size_step_mm,.5);
  const {c,obj,frame}=setup('1111');
  c.resizeAndPlace(obj,row,[]);
  assert.deepEqual([frame.Width,frame.Height,frame.Depth],[18,500.5,360.5]);
  assert.deepEqual(row.blank.cut,{length:500.5,width:360.5});
  const bad=structuredClone(row);bad.blank.width=360.3;
  assert.throws(()=>c.resizeAndPlace(obj,bad,[]),/0,5 мм/);
 }
});
