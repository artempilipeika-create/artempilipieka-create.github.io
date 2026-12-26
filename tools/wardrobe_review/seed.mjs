// This scene is built from the same questionnaire, blanks and hardware as the editor.
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';

const scene={schema_version:2,room:{width:3600,depth:3300,height:2400,setup_complete:true},items:[]};
const adapter=new StateAdapter({state:()=>scene,projectId:()=>null,selected:()=>null,material:()=>null});
const side=()=>({kind:'filler',width:50,start:'plinth',heightMode:'assembly',bottom:0,split:'auto'});
const bank=()=>({kind:'internal',layout:'equal',gap:30,faces:Array.from({length:3},()=>({height:null}))});
const spec=wardrobeSpec({...newWardrobe(),width:1000,overallWidth:1000,overallHeight:2400,depth:600,
  feet:{article:'86502',front:70,rear:60},surround:{left:side(),right:side(),cap:{height:80}},
  sections:2,sectionShelves:[3,3],clearLayout:true,
  shelfLevels:[[{mode:'floor',mm:680},null,null],[{mode:'floor',mm:680},null,null]],
  front:{swing:'pair',offset:90}, drawerBanks:[bank(),{...bank(),railFamily:'concealed',opening:'soft'}]});
const plan=prepareAssistantPlan(adapter,{action:'create',spec},{
  cabinetName:'Шкаф 1000 × 2400',bodyMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',
  frontMaterialId:'5415b381-3866-5111-8855-e69a584d1da2',drawerMaterialId:'71118e45-0ce3-534b-ad68-db1238304f18',
  rowPosition:{x:0,z:-1340,elevation_mm:0,rotation:0}});
scene.items=plan.items;
scene.selected_item_id=scene.items.find(p=>p.item_id.endsWith(':left')).item_id;
scene.displaySettings={environmentPreset:'showroom',wallColor:'#eeeae2',floorMaterial:'concrete',lightingPreset:'neutral'};
process.stdout.write(JSON.stringify(scene));
