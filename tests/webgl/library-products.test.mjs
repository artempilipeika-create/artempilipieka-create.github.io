import test from 'node:test';
import assert from 'node:assert/strict';
import {newDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {newDesk} from '../../backend/v2/cabinet_assets/planner/desk-layout.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {copyProduct,checkedProduct,productSpec,captureUpper,installUpper,captureModule,freshModule} from '../../backend/v2/cabinet_assets/planner/library-products.mjs';
import {mirrorContents} from '../../backend/v2/cabinet_assets/planner/library-mirror.mjs';
import {duplicateSection} from '../../backend/v2/cabinet_assets/planner/wardrobe-section-presets.mjs';
import {planReadyLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-ready-layouts.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan,applyAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';

for(const [kind,f] of [['dresser',newDresser()],['desk',newDesk('left')],['desk',newDesk('both')]]){
 test('independent questionnaire and placed copies · '+kind+' '+(f.desk??''),()=>{
  const spec=productSpec(kind,f),r={kind,spec},original=structuredClone(r);
  const fields=copyProduct(r),s=productSpec(kind,fields);
  const panels=v=>checkedProduct(kind,v).parts.map(({key,item})=>[key,item.width,item.depth,item.height,item.blank_edge_code]);
  assert.deepEqual(panels(spec),panels(s));
  const state={room:{width:7200,depth:3400,height:2600,setup_complete:true},items:[]};
  const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
   select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
  for(let i=0;i<2;++i){
   const plan=prepareAssistantPlan(adapter,{action:'create',spec:s},{selectedMaterials:{body:'white',front:'wood',back:'hdf'}});
   applyAssistantPlan(adapter,plan);
  }
  assert.equal(new Set(adapter.items.map(i=>i.assistant_carcass.group_id)).size,2);
  assert.equal(new Set(adapter.items.map(i=>i.item_id)).size,adapter.items.length);
  fields.width+=18;
  assert.deepEqual(r,original);
 });
}
test('mezzanine takes recipient width and installed height, keeps top settings, no lower cabinet data in template',()=>{
 const source=wardrobeSpec({...newWardrobe(),surround:{upper:{height:380,divider:false,leaves:2,side:'left',opening:'swing',
  push:{article:'70787',mount:'auto',support:'auto',heightMm:1050},shelfCounts:[1]}}});
 const target={...newWardrobe(),width:1100};
 const record=captureUpper(source),previous=structuredClone(target);
 assert.equal(record.spec,undefined);
 const plan=installUpper(target,record);
 assert.equal(plan.fields.height,1820);assert.equal(plan.built.width,1100);
 assert.ok(plan.built.parts.some(p=>p.key==='mezz-shelf-0-0'));
 plan.fields.surround.upper.height=200;
 assert.equal(record.upper.height,380);assert.deepEqual(target,previous);
 assert.throws(()=>installUpper(newDresser(),record));
});
test('mirrored drawer bank and light runs keep their source untouched and adapt positions',()=>{
 const fields=planReadyLayout({...newWardrobe(),clearLayout:true,width:1850},{id:'couple'}).fields;
 const before=structuredClone(fields);
 const copy=duplicateSection(fields,1,0,true);
 assert.equal(copy.fields.drawerBanks[0].faces.length,3);
 assert.deepEqual(fields,before);
 const raw={splits:[{section:0,level:0,columns:[{gaps:[null]},{gaps:[null,null]}],kind:'shelves',leftWidth:326}],
  banks:[{column:0,level:0,bank:{faces:[{}],swingPads:{left:'straight',leftDepth:400},perimeter:{right:5}}}],rods:[],fittings:[],
  lighting:{'shelf-niche-0-0-1-0':[{face:0,start:44,end:10,dragLocks:['end']}]},
  machining:{'shelf-0-0':[{edge:'y0',face:0}]},sideLights:{left:[{face:0,niche:'shelf-0-0'}]},
  partFits:{'shelf-0-0':{depth:480,edges:'1010'}}};
 const s=mirrorContents(raw,800);
 assert.equal(s.splits[0].leftWidth,456);assert.equal(s.banks[0].column,1);
 assert.deepEqual(s.banks[0].bank.swingPads,{right:'straight',rightDepth:400});
 assert.equal(s.banks[0].bank.perimeter.left,5);
 assert.equal(s.sideLights.right[0].face,1);
 assert.equal(s.partFits['shelf-0-0'].edges,'1001');
 assert.equal(s.machining['shelf-0-0'][0].edge,'y1');
 assert.deepEqual(s.lighting['shelf-niche-0-0-0-0'][0],{face:0,start:10,end:44,exitEnd:true,dragLocks:['start']});
});
test('a copy transfers measured shelf lighting to the new niche and a mirror changes only the relevant face',()=>{
 const line={system:'lira-1708',face:0,anchor:'front',offset:40,start:25,end:62};
 const fields={...newWardrobe(),width:1700,sections:2,sectionShelves:[1,0],
   lighting:{left:[{...line,niche:'shelf-0-0'}],'shelf-0-0':[line]},partFits:{'shelf-0-0':{depth:480,anchor:'back',edges:'1010'}}};
 const before=structuredClone(fields);
 const mirrored=duplicateSection(fields,0,1,true).built.spec;
 const copied=duplicateSection(fields,0,1).built.spec;
 assert.equal(mirrored.lighting.right[0].face,1);
 assert.equal(mirrored.lighting.right[0].niche,'shelf-1-0');
 assert.equal(mirrored.lighting['shelf-1-0'][0].start,62);
 assert.equal(mirrored.partFits['shelf-1-0'].edges,'1001');
 assert.equal(copied.lighting['divider-0'][0].face,0);
 assert.equal(copied.lighting['divider-0'][0].niche,'shelf-1-0');
 assert.equal(copied.lighting['shelf-1-0'][0].start,25);
 assert.deepEqual(fields,before);
});
test('loose panel has fresh identities and does not inherit scene coordinates or dependent bindings',async()=>{
 const selected=blankItem({item_id:'loose',name:'test',axis:'side',length:600,partWidth:400,edges:'1000',x:200,z:30});
 const adapter={persistent:structuredClone,selected};
 const item=captureModule(adapter);
 assert.equal(item.x,undefined);assert.equal(item.item_id,undefined);
 assert.notEqual((await freshModule({item},{})).item_id,(await freshModule({item},{})).item_id);
 selected.blank_binding={left_id:'old'};
 assert.throws(()=>captureModule(adapter),/самостоятельный/);
});
