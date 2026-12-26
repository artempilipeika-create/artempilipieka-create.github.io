// This scene is built from the same questionnaire, blanks and hardware as the editor.
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';

const scene={schema_version:2,room:{width:3600,depth:3300,height:2400,setup_complete:true},items:[]};
const adapter=new StateAdapter({state:()=>scene,projectId:()=>null,selected:()=>null,material:()=>null});
import {frameSetting} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
const glass=process.argv.includes('--glass');
const covered=process.argv.includes('--covered');
const frame=()=>frameSetting('MF 60',undefined,{glass:['fluted'],mount:'overlay',finish:'A25'});
const spec=wardrobeSpec({...newWardrobe(),width:1000,overallWidth:1000,overallHeight:2000,depth:glass?573.5:579,
  feet:{article:'86502',front:80,rear:60,...(covered?{floorGapMm:10}:{})},
  sections:2,sectionShelves:[5,2],clearLayout:true,
  front:{swing:'pair',offset:90,...(glass?{hinges:{'door-left':frame(),'door-right':frame()}}:{})}});
const plan=prepareAssistantPlan(adapter,{action:'create',spec},{
  cabinetName:'Шкаф 1000 × 2000',bodyMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',
  frontMaterialId:'5415b381-3866-5111-8855-e69a584d1da2',drawerMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',
  rowPosition:{x:0,z:-1200,elevation_mm:0,rotation:0}});
scene.items=plan.items;
scene.selected_item_id=scene.items.find(p=>p.item_id.endsWith(':left')).item_id;
scene.displaySettings={environmentPreset:'showroom',wallColor:'#eeeae2',floorMaterial:'concrete',lightingPreset:'neutral'};
process.stdout.write(JSON.stringify(scene));
