import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {hangerCode,hangerPlan,hangerProduct,hangerCost,hangerCodes,nativeHangers,hangerMachining} from '../../backend/v2/cabinet_assets/planner/cabinet-hangers.mjs';
import {projectKitchenFields,normalizeKitchenPlanning} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {newDresser,syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';

const groove={kind:'groove',layout:'perimeter',width:4,depth:5,offset:18};
test('ABS PRIME overlay HDF keeps the AKS 18 + 32 pattern and a separate working hook',()=>{
 for(const hanger of ['auto','123813','123814'])for(const angle of [0,90,180,270]){
  const items=placed(upper({hanger,backMount:null}),angle);
  const side=items.find(p=>p.item_id==='qa:left'),plan=hangerPlan(side);
  const rear=localPoint(side,angle).z-side.depth/2;
  assert.equal(plan.fromRear,0);
  assert.deepEqual(plan.holes.map(b=>[b.fromRear,b.down-plan.top,b.diameter,b.depth]),[[18,16,3,2],[50,16,3,2]]);
  assert.ok(plan.windows.every(w=>w.w===21&&w.h===40));
  const [kit]=nativeHangers(items),reach=rear-localPoint(kit.position,angle).z;
  assert.ok(reach>=17&&reach<=37);
  assert.equal(kit.hanger_rails.length,2);
  assert.ok(kit.hanger_rails.every(r=>r.article==='123728'&&r.origin_mm.z<0));
 }
});
function placed(spec,rotation=0){
 const group_id='qa',b=buildCarcass(spec,{idPrefix:group_id});
 const position={x:212,z:237,rotation,elevation_mm:spec.elevation};
 return placeCarcass(b,position).map(it=>({...it,assistant_carcass:{spec,group_id,position}}));
}
const upper=(values={},id='wall-swing')=>kitchenSpec({...kitchenFields(id),...values});
test('new wall boxes follow the HDF, retain overrides and leave old projects unchanged',()=>{
 const s=upper();
 assert.equal(hangerCode(s),'123813');
 assert.equal(hangerCode(upper({backMount:groove})),'63467');
 assert.equal(hangerCode(upper({backMount:{...groove,layout:'sides',offset:8.5}})),'123813');
 assert.equal(hangerCode(upper({backMount:groove,hanger:'123814'})),'123814');
 const prior={...s};delete prior.hanger;
 assert.equal(hangerCode(kitchenSpec(kitchenFields('wall-swing',prior))),null);
 assert.throws(()=>placed(upper({hanger:'63467',backMount:{...groove,offset:12}})),/6 мм/);
 for(const id of ['wall-swing','wall-vitrine','wall-loft','wall-dryer','wall-corner']){
  const f=kitchenFields(id),prefs=normalizeKitchenPlanning({upperHanger:'123814'});
  const selected=projectKitchenFields(f,prefs,{height:2700});
  assert.equal(selected.hanger,'123814');
  assert.equal(projectKitchenFields({...selected,hanger:'126030',kitchenOverrides:['hanger']},prefs,{height:2700}).hanger,'126030');
  assert.equal(nativeHangers(placed(upper({},id)))[0].article,'123813');
 }
 assert.equal(hangerCost('123813').toFixed(2),'8.50');
 assert.equal(hangerCost('63467').toFixed(2),'12.12');
 assert.equal(hangerCost('105590'),25.57);
 assert.equal(hangerCost('106040'),null);
});
test('original hanger meshes, handed drill patterns and HDF windows remain fixed at each wall rotation',()=>{
 const hw=JSON.parse(readFileSync(new URL('../../backend/v2/estimate_data/hardware.json',import.meta.url)));
 for(const code of hangerCodes){
  const kit=hangerProduct(code);
  assert.equal(hw[code].price,kit.price);
  assert.equal(hw[code].source,kit.source);
  const bytes=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/'+kit.photo,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),kit.sha256);
  for(const angle of [0,90,180,270]){
   const s=upper({width:850,swing:'pair',hanger:code,backMount:['66754','63467'].includes(code)?groove:null});
   const items=placed(s,angle),rows=nativeHangers(items),row=rows[0];
   assert.equal(rows.length,1);assert.equal(row.rotation,angle);
   assert.equal(row.span_mm,code==='84457'?850:814);
   assert.equal(row.source_sha256,kit.sha);
   const get=k=>items.find(it=>it.item_id==='qa:'+k);
   const back=get('back'),left=get('left'),right=get('right'),top=get('top');
   const a=localPoint({...row.position},angle),b=localPoint(back,angle);
   assert.ok(Math.abs(a.x-localPoint(left,angle).x-(code==='84457'?-9:9))<.01);
   assert.ok(Math.abs(a.z-b.z-(code==='84457'||code==='66754'?-1.5:1.5)+kit.dz)<.01,code);
   assert.equal(row.position.y,top.elevation_mm-kit.dy+(code==='84457'?18:0));
   assert.deepEqual(hangerPlan(left).holes,hangerPlan(right).holes);
   if(code==='63467')assert.deepEqual(hangerPlan(left).holes,[{down:53,fromRear:42,diameter:5,depth:13},{down:53,fromRear:74,diameter:5,depth:13}]);
   if(code!=='84457')for(const cut of hangerMachining(back).hanger_windows){
    assert.ok(cut.x>0&&cut.y>0&&cut.x+(cut.w??cut.r)<back.width&&cut.y+(cut.h??cut.r)<back.height);
   }
   if(!angle){
    const factory=new MeshFactory({room:{width:4000,height:2700,depth:3500},items,material:()=>null});
    for(const panel of [left,right,back]){
     const group=factory.build(panel);
     if(panel!==back)assert.ok(group.children.some(m=>m.userData.cabinetHanger===code));
     else if(code!=='84457')assert.equal(group.children[0].geometry.parameters.shapes.holes.length,2);
     if(code==='84457'&&panel!==back){
      const mesh=group.children.find(m=>m.userData.cabinetHanger===code);
      const {shapes}=mesh.geometry.parameters,sign=panel===left?1:-1;
      assert.equal(shapes.holes.length,5);
      assert.equal(Math.round(Math.max(...shapes.getPoints().map(p=>p.y))*10000),188);
      assert.deepEqual(shapes.holes.slice(1).map(h=>[Math.round(h.curves[0].aX*1000),Math.round(h.curves[0].aY*10000)]),
       [[9*sign,-82],[9*sign,-282],[9*sign,-482],[29*sign,-82]]);
     }
     if(panel!==back){
      const rails=group.children.filter(m=>m.userData.hangerRail==='123728');
      assert.equal(rails.length,kit.mount==='rail'?3:0);
      if(rails.length){
       assert.equal(rails[0].geometry.parameters.shapes.holes.length,3);
       assert.equal(rails[0].userData.railSide,panel===left?'left':'right');
       for(const m of rails)m.geometry.computeBoundingBox();
       const bounds=(axis)=>Math.max(...rails.map(m=>m.geometry.boundingBox.max[axis]))-Math.min(...rails.map(m=>m.geometry.boundingBox.min[axis]));
       for(const [axis,mm] of [['x',58],['y',30],['z',7.5]])assert.ok(Math.abs(bounds(axis)*1000-mm)<.01);
      }
     }
     factory.release(group);
    }
    factory.dispose();
   }
  }
 }
});
test('hanging dresser and wall cupboard with extra mezzanine use independent pairs',()=>{
 const dresser=wardrobeSpec(syncDresser(newDresser('hanging')));
 assert.equal(nativeHangers(placed(dresser))[0].article,'116404');
 assert.equal(nativeHangers(placed(wardrobeSpec(syncDresser(newDresser())))).length,0);
 const boxes=placed(upper({height:1100,mezzanine:{height:300,projection:40}}));
 const rows=nativeHangers(boxes);assert.equal(rows.length,2);
 assert.equal(rows[1].position.y-rows[0].position.y,300);
 assert.ok(rows[1].host_blank_id.endsWith(':mezz-left'));
 assert.throws(()=>nativeHangers(boxes.filter(p=>p.item_id!=='qa:right')),/боковины/);
});

test('BAZIS positions each handed half without scaling the fragment, cuts both windows, and checks drilling',async()=>{
 const vm=await import('node:vm'),{createRequire}=await import('node:module');
 const source=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const c=vm.createContext({require:createRequire(import.meta.url),process:{env:{}},historyOperations:{RegisterObjectChanging(){}}});
 vm.runInContext(source.slice(0,source.lastIndexOf('(function main()')),c);
 for(const [code,d,h] of [['123813',3,2],['63467',5,13]]){
  const items=placed(upper({hanger:code,backMount:code==='63467'?groove:null})),row=nativeHangers(items)[0];
  const rule=vm.runInContext("WARDROBE_FITTING_SOURCES['hanger-"+code+"']",c);
  assert.equal(rule.sha,row.source_sha256);
  const objects=[];
  for(const x of [0,rule.ref]){
   for(const z of [40,72]){
    const at={x,y:-35,z},hole={Diameter:2,Depth:2};
    objects.push({Name:'2x2',Holes:{Count:1,Items:[hole]},at,ToGlobal:()=>at,TranslateGCS(delta){at.x+=delta.x;}});
   }
  }
  const root={Count:objects.length,Objects:objects,ToGlobal:v=>v,ToObject:v=>v};
  c.fitCabinetHanger(root,row,rule,[]);
  assert.deepEqual(objects.map(o=>o.at.x),[0,0,564,564]);
  for(const o of objects)assert.deepEqual(o.Holes.Items[0],{Diameter:d,Depth:h});
  assert.throws(()=>c.fitCabinetHanger({...root,Count:3},row,rule,[]),/четыре/);
  const edges=[],panel={Contour:{AddLine(...args){edges.push(args);}}};
  const b=items.find(i=>i.item_id==='qa:back');
  c.hangerWindows(panel,{axis:'back',...hangerMachining(b)},b.height,b.width,b.depth);
  assert.equal(edges.length,8);
  assert.equal(Math.max(...edges.slice(0,4).map(e=>e[0]))-Math.min(...edges.slice(0,4).map(e=>e[0])),40);
 }
});
test('a shelf in the upper corner requires moving the shelf or switching hangers',()=>{
 const spec=upper({hanger:'105590'});
 spec.shelves=1;spec.sectionShelves=[1];spec.topGaps=[62];spec.shelfChoices=[['board/95388']];
 assert.throws(()=>placed(spec),/Опустите деталь на 9 мм/);
});

function railObject(parent){
 const origin={x:0,y:0,z:0};
 const o={Objects:[],get Count(){return this.Objects.length;},SetDefaultTransform(){},Build(){},
  ToGlobal(v){
   const p=this.cross?{x:v.z,y:v.y,z:-v.x}:v;
   const q={x:p.x+origin.x,y:p.y+origin.y,z:p.z+origin.z};
   return parent?parent.ToGlobal(q):q;
  },
  ToObject(v){
   const p=parent?parent.ToObject(v):v;
   return {x:p.x-origin.x,y:p.y-origin.y,z:p.z-origin.z};
  },
  TranslateGCS(v){for(const k of ['x','y','z'])origin[k]+=v[k];},
  OrientGCS(z,y){assert.equal(z.x,1);assert.equal(y.y,1);this.cross=true;}
 };
 parent?.Objects.push(o);return o;
}
const railObjects3d={
 NewAssembly(name,parent){return Object.assign(railObject(parent),{Name:name});},
 NewExtrusionBody(width,height,depth,parent){
  const paths=[];
  return Object.assign(railObject(parent),{Thickness:depth,TriListsCount:1,
   Contour:{paths,Clear(){paths.length=0;},AddLine(...args){paths.push(['line',...args]);},
    AddArc3(...args){paths.push(['arc',...args]);},AddCircle(...args){paths.push(['circle',...args]);}}});
 }
};
test('AKS 123728 · two purchased rails, mirrored positions, old and new exports, no extra parts for integrated kits',async()=>{
 const vm=await import('node:vm'),{createRequire}=await import('node:module');
 const source=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const c=vm.createContext({require:createRequire(import.meta.url),process:{env:{}},objects3d:railObjects3d});
 vm.runInContext(source.slice(0,source.lastIndexOf('(function main()')),c);
 const {aksRailSections}=await import('../../backend/v2/cabinet_assets/planner/cabinet-hangers.mjs');
 assert.equal(JSON.stringify(aksRailSections()),JSON.stringify(c.aksRailSections()));
 for(const code of hangerCodes)for(const rotation of [0,90,180,270]){
  const spec=upper({width:800,swing:'pair',hanger:code,backMount:code==='84457'?null:{...groove,layout:'sides',offset:20}});
  const parts=placed(spec,rotation),[row]=nativeHangers(parts);
  const left=parts.find(p=>p.item_id===row.host_blank_id);
  const host={blank_item_id:left.item_id,blank:{axis:'side'},rotation,target:{depth:left.depth},position:{x:left.x,z:left.z}};
  if(hangerProduct(code).mount!=='rail'){
   assert.equal(row.hanger_rails,undefined);
   assert.equal(c.addHangerRails(railObject(),row,host,[]).length,0);
   continue;
  }
  assert.equal(row.hanger_rails.length,2);
  assert.deepEqual(row.hanger_rails.map(r=>r.origin_mm.x),[0,706]);
  assert.ok(row.hanger_rails.every(r=>r.article==='123728'&&r.thickness_mm===2));
  const old={...row};delete old.hanger_rails;
  for(const payload of [row,old]){
   const root=railObject(),pair=c.addHangerRails(root,payload,host,[]);
   assert.equal(pair.length,2);assert.equal(root.Count,2);
   for(const [i,check] of pair.entries()){
    const name=check.assembly.Name,plate=check.parts[0].body;
    assert.ok(name.endsWith('\r123728'));
    assert.equal(JSON.stringify(check.origin),JSON.stringify(row.hanger_rails[i].origin_mm));
    assert.equal(plate.Thickness,2);
    assert.equal(check.parts[1].body.Thickness,58);
    assert.deepEqual(plate.Contour.paths.filter(e=>e[0]==='circle'),[['circle',29,9.5,2.5]]);
    assert.equal(plate.Contour.paths.filter(e=>e[0]==='arc').length,4);
    if(code==='63467')assert.equal(row.position.y+check.origin.y+27,left.elevation_mm+left.height-18-20.32);
   }
   root.TranslateGCS({x:31,y:2,z:22});pair.forEach(p=>c.checkHangerRail(p));
   pair[1].assembly.TranslateGCS({x:1,y:0,z:0});
   assert.throws(()=>c.checkHangerRail(pair[1]),/положение/);
  }
  assert.throws(()=>c.addHangerRails(railObject(),{...row,hanger_rails:[]},host,[]),/Размеры/);
 }
});
