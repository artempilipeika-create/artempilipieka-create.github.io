import catalogue from './blum-angled.json' with {type:'json'};
import {blankItem} from './blanks-model.mjs';
import {blankNativeItem} from './blanks-native.mjs';
import {hingeLoad,hingeAxes} from './wardrobe-fronts.mjs';

export const angledKits=catalogue;
export const angledCode=sku=>Object.entries(catalogue).find(([,k])=>[k.article,k.plate,k.wedge].includes(sku))?.[0];
export function angledRecord(row){
 if(row?.[0]!=='Blum'||row[1]!=='Петли')return;
 const match=row[2].match(/\((\d+)\)\s*$/),codes=row[3];
 if(!match)return;
 const n=Number(match[1]);
 return Object.entries(catalogue).find(([,k])=>k.number===(n===2?37:n===1?36:n)&&codes.includes(k.article)&&codes.includes(k.plate)&&(!k.wedge||codes.includes(k.wedge)))?.[0];
}
export const frontLabel=k=>k.kind==='glass'?'Стекло 6 мм':k.kind==='mirror'?'Зеркало 6 мм':k.kind==='mini'?'ЛДСП 18 мм · MINI':'ЛДСП 18 мм';
export const wedgeName=k=>k.wedges>1?k.wedges+' × '+k.wedge:k.wedge;
export function frontNote(k){
 const cup=(k.cup??21.5).toLocaleString('ru-RU',{maximumFractionDigits:3});
 if(k.reverseBevel)return 'Чашка Ø35 × 13, от длинного края до оси '+cup+' мм. На внутренней пласти от края до чашки '+String(k.tb).replace('.',',')+' мм. Два Ø2 × 10 мм, шаг 45 мм.';
 if(k.kind==='mirror')return '70T4568C 500SANI на клей. Линия наклейки '+cup+' мм от края. Зеркало не сверлить. Полировка четырёх торцов. Согласуйте покрытие и приклейку с изготовителем зеркала.';
 if(k.kind==='glass')return 'Сквозное Ø26, ось '+cup+' мм от края. Сверление и полировка до закалки. Заглушка 84.4140, крепёж чашки в комплекте.';
 return 'Чашка Ø'+(k.bore??35)+' × '+(k.plunge??13).toLocaleString('ru-RU')+', ось '+cup+' мм от края, два Ø2 × 10 мм, шаг '+(k.kind==='mini'?38:45)+' мм.';
}
export const angleLabel=k=>k.article+' · '+(k.angle>0?'+':'')+k.angle+'° · H'+k.high+' · '+(k.wedge?wedgeName(k)+' · ':'')+k.axis.toFixed(2).replace('.',',')+' мм';
export function anglePlan(input){
 const {key,span,height,depth,side}=input,k=catalogue[key];
 if(!Object.hasOwn(catalogue,key)||!['left','right'].includes(side))throw Error('Выберите узел Blum и сторону установки.');
 if(![[span,180,580],[height,360,1500],[depth,120,800]].every(([v,a,b])=>Number.isInteger(v)&&v>=a&&v<=b))
  throw Error('Укажите целые миллиметры. Проекция 180–580, высота 360–1500, глубина 120–800.');
 // Native FR3D axes start at the inside front arris of the supporting panel.
 // The back plane of the leaf follows the measured cup drilling direction.
 const rad=k.angle*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad),dir=side==='left'?1:-1;
 const thin=['glass','mirror'].includes(k.kind),thickness=thin?6:18;
 const cup=k.cup??21.5,start=k.radius-cup,width=Math.floor((span/cos-start)*2+1e-6)/2,h=height-3;
 if(width>600||width<150||(!k.shift&&start<.9))throw Error('Для этой петли нужна ширина фасада 150–600 мм. Измените проекцию.');
 const mass=thin?width*h*15/1e6:undefined;
 const {count}=hingeLoad(width,h,mass,null,false,'Blum'),axes=hingeAxes(h,count,90);
 if(count>3)throw Error('Для этой массы нужно больше трёх петель. Уменьшите габариты фасада.');
 if(k.kind==='mini'&&(width>450||h>950))throw Error('Для MINI доступен образец до 450 × 950 мм.');
 const point=(u,n)=>({x:dir*(u*cos-n*sin),z:u*sin+n*cos+(k.shift||0)});
 const end=point(start+width,0);
 const run=deg=>18*Math.tan((deg||0)*Math.PI/180);
 const wallRun=run(k.reverseBevel),leafRun=run(k.leafBevel);
 const wall=[{x:0,z:wallRun-depth},{x:0,z:0},{x:-18*dir,z:wallRun-run(k.bevel)},{x:-18*dir,z:wallRun-depth}];
 const leaf=[point(start+leafRun,0),point(start+width,0),point(start+width,thickness),point(start,thickness)];
 return {k,span,height,depth,side,dir,start,width,h,cup,axes,point,end,thickness,wallRun,leafRun,wall,leaf,center:point(start+width/2,thickness/2)};
}
export function angleDocument(input,body,face,project,id=crypto.randomUUID()){
 const {k,height,depth,side,dir,width,h,cup,axes,center,thickness,wallRun}=anglePlan(input);
 const name='Угловой фасад Blum '+k.article+' · '+k.angle+'°';
 const host=id+':'+side,door=id+':door-'+side;
 const panel=(key,label,axis,length,partWidth,x,y,z,mat)=>{
  const thin=axis==='front'&&thickness===6;
  const it=blankItem({item_id:key,name:label,axis,length,partWidth,thickness:thin?6:18,x,z,elevation:y,edges:thin?'0000':'1111',
    ...(thin?{blank_front_material:k.kind}:{}),
    blank_edge_thickness_mm:1,body_variant_id:thin?null:mat?.variant_id});
  return blankNativeItem(it,mat);
 };
 const wall=panel(host,'Боковина','side',height,depth,-dir*9,0,wallRun-depth/2,body);
 const leaf=panel(door,'Фасад','front',h,width,center.x,1.5,center.z,face);
 leaf.blum_angular_source=k.sha;
 if(k.bevel||k.reverseBevel)wall.blum_bevel_source=k.sha;
 const details=k.article+' + '+k.plate+(k.wedge?' + '+wedgeName(k):'')+' · '+k.angle+'°';
 wall.production_note=details+' · ось планки '+k.axis+' мм от переднего торца изнутри, шаг 32 мм.'+(k.bias?' Смещение оси планки по высоте '+(side==='left'?-k.bias:k.bias)+' мм.':'')+(k.bevel?' Скос боковины '+k.bevel+'° по наружной пласти.':'')+(k.reverseBevel?' Скос стойки '+k.reverseBevel+'° по внутренней пласти.':'')+' Отдельный узел. Проверить примыкание к корпусу.';
 leaf.production_note=k.reverseBevel?details+' · '+frontNote(k)+(k.leafBevel?' Скос фасада '+k.leafBevel+'° по тыльной пласти.':''):k.kind?details+' · '+frontNote(k):details+' · чашка Ø35 × 13, ось '+cup+' мм от края, два Ø2 × 10 мм.';
 const items=[wall,leaf,...axes.map(y=>({name:details,article:k.article,source_file:k.file,source_sha256:k.sha,door_side:side,
   host_blank_id:host,joined_panel_id:door,rotation:0,elastic_resize:false,position:{x:0,y:1.5+y,z:k.shift||0}}))];
 items.forEach((row,i)=>{
  row.index=i+1;row.cabinet_block={id,name,part_name:row.name};
  row.assembly_module={number:1,name,width:input.span,part:i<2?i+1:null,item:row.blank_item_id??host};
 });
 return {format:'martin-forest-bazis-native-v23',project_name:(project||name).slice(0,120),project_note:'',technical_notes:[],
  exported_at:new Date().toISOString(),room:{width:3000,depth:3000,height:2600},facade_gap_mm:1.5,production_schema:1,
  skipped_non_bazis:[],minimum_importer:k.reverseBevel?'9.9.140':k.kind?'9.9.139':k.file.startsWith('MF137_')?'9.9.137':'9.9.138',hierarchical_positions:false,items};
}
