// Server-only single cabinet for fitting review. No client-supplied paths,
// native rows, machining instructions, materials or production actions.
import {pathToFileURL} from 'node:url';
import {wingLinePlan} from './cabinet_assets/planner/wingline-l.mjs';
import {buildCarcass,placeCarcass} from './cabinet_assets/planner/carcass-model.mjs';
import {blankItem} from './cabinet_assets/planner/blanks-model.mjs';
import './cabinet_assets/planner/blanks-native.mjs';

export function nativeWingLine(input){
 const p=wingLinePlan(input);
 const {width,height,depth,elevation}=input;
 const id='61f27402-c862-49f9-9339-00000'+input.article;
 const name='Проба WingLine L '+p.article+' · '+width+'×'+height;
 const spec={recipe:'shelves',width,height,depth,thickness:18,shelves:0,sections:1,sectionShelves:[0],
  back:true,elevation,shelfSetback:5,dividerSetback:1,shelfGap:1,edgeThickness:1,edgePolicy:'front',
  joints:{top:'confirmat',bottom:'confirmat'}};
 const model=buildCarcass(spec,{idPrefix:id,name,bodyMaterialId:'case'});
 const position={x:0,z:0,rotation:0,elevation_mm:elevation};
 const items=placeCarcass(model,position).map(it=>({...it,body_variant_id:it.blank_thickness_mm===3?'back':'case',
  assistant_carcass:{group_id:id,spec,position,name}}));
 const top=items.find(it=>it.item_id===id+':top');
 // Do not run the standard swing door size and hinge rules on a folding pair.
 for(const side of ['left','right']){
  items.push(blankItem({item_id:id+':door-'+side,name:'Створка',rotation:0,
   x:(side==='left'?-1:1)*(p.width+3)/2,z:top.z+depth/2+11,elevation_mm:p.floor,
   blank_axis:'front',blank_thickness_mm:18,blank_edge_code:'1111',blank_edge_thickness_mm:1,
   blank_length_mm:p.height,blank_width_mm:p.width}));
 }
 const api=globalThis.MF_BLANKS_NATIVE;
 const rows=[...api.nativeItems(items,key=>key==='back'?{name:'ХДФ белый 3 мм',thickness:3}:
  {name:'ЛДСП 18 мм · образец',thickness:18}),...api.jointItems(items)];
 const labels={'left':'Боковина левая','right':'Боковина правая','bottom':'Дно','top':'Крыша',
  'door-left':'Фасад левый','door-right':'Фасад правый','back':'Задняя стенка ХДФ 3 мм'};
 let part=0;
 for(const [i,row] of rows.entries()){
  const key=row.blank_item_id?.split(':').at(-1);
  row.name=key?labels[key]:'Конфермат';
  row.index=i+1;
  row.cabinet_block={id,name,part_name:row.name};
  row.assembly_module={number:1,name,width,part:key?++part:null,item:row.blank_item_id??row.host_blank_id};
  if(!row.production_note)delete row.production_note;
 }
 if(part!==7||rows.length!==15)throw Error('Проверьте состав корпуса и крепёж.');
 const note='Проверочный модуль. Условные корпуса механизмов. Статичное положение. Перед изготовлением сверить образец, массу и крепление шкафа. Профили сверлить по месту. Без опор, навесов и ручки.';
 return {format:'martin-forest-bazis-native-v15',minimum_importer:'9.9.117',project_name:name,
  project_note:note,technical_notes:[note,...p.bom.map(([sku,label,n])=>sku+' · '+label+' × '+n)],
  exported_at:new Date().toISOString(),room:{width:5000,depth:3600,height:Math.max(2700,height+elevation),setup_complete:true,survey:null,features:[]},
  facade_gap_mm:3,production_schema:1,kitchen_production:{native_accessories_supported:false,runs:[],native_plinths_included:0,native_wall_panels_included:0,native_countertops_included:0,countertops_requiring_adjustment:[]},
  skipped_non_bazis:[],wall_finishes:{panels:[],lights:[]},hierarchical_positions:false,
  wardrobe_ids:[id],wingline_l:p.input,items:rows};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  let body='';
  process.stdin.setEncoding('utf8');
  for await(const chunk of process.stdin){body+=chunk;if(body.length>2048)throw Error('size')}
  process.stdout.write(JSON.stringify(nativeWingLine(JSON.parse(body))));
 }catch{process.exitCode=1}
}
