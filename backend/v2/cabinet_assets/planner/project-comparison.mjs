// Both inputs are read-only snapshots, never the active editor state.
const names={
 name:'Название',module_type:'Тип',width:'Ширина',height:'Высота',depth:'Глубина',
 overallWidth:'Общая ширина',overallHeight:'Общая высота',thickness:'Толщина',
 x:'X',z:'Z',rotation:'Поворот',elevation_mm:'Подъём',position:'Положение',room:'Помещение',
 front:'Фасады',fronts:'Фасады',frontMaterialId:'Фасады',body_variant_id:'Корпус',front_variant_id:'Фасады',
 back_variant_id:'Задняя стенка',part_materials:'Детали',plinthMaterialId:'Цоколь',countertopMaterialId:'Столешница',
 material_variant_id:'Материал',material_id:'Материал',blank_thickness_mm:'Толщина плиты',blank_width_mm:'Ширина заготовки',
 blank_length_mm:'Длина заготовки',blank_edge_code:'Кромка',blank_edge_overrides:'Ручная кромка',
 blank_machining:'Обработка',cutouts:'Вырезы',machining:'Обработка',wardrobe:'Шкаф',assistant_carcass:'Корпус',
 handles:'Ручки',handle:'Ручка',hinges:'Петли',lighting:'Подсветка',lightKit:'Электрика',rods:'Штанги',
 fittings:'Фурнитура',drawerBanks:'Шуфляды',feet:'Опоры',plinth:'Цоколь',drawers:'Шуфляды',
 shelves:'Полки',shelfChoices:'Крепёж полок',shelfLevels:'Уровни полок',sectionShelves:'Число полок',
 nicheSplits:'Перегородки',joints:'Крепёж',dividerJoints:'Крепёж перегородок',sections:'Секции',
 surround:'Обрамление',doorFittings:'Фурнитура фасадов',doorCount:'Створки',bazis_file:'Модель БАЗИС',
 article:'Артикул',offset:'Отступ',system:'Система',mode:'Режим',mm:'мм',variant:'Вариант',color:'Цвет',
 locked:'Фиксация',production_note:'Примечание',plinths:'Цоколи',wallPanels:'Стеновые панели',
 kitchenParameters:'Параметры кухни',hardwareBrands:'Фурнитура проекта',displaySettings:'Вид',installationCents:'Монтаж, коп.',layout:'Схема',
 assemblyCents:'Сборка, коп.',deliveryCents:'Доставка, коп.',estimateOffcuts:'Остатки плит',
 estimateSheetCounts:'Листы по карте цеха',
};
const priceText=price=>price?.with_hardware==null?'Нет расчёта':
 price.with_hardware.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(price.currency||'BYN')+
 (price.complete?'':' · неполная сумма');
const hardware=/hinge|handle|hardware|fitting|joint|fixing|pull|drawer|rod|feet|guide|light|article|holder|mechanism|shelfChoices|slide|support|lock|push|profile/i;
const material=/variant_id|material|edg(e|ing)|texture|grain|colour|color|decor|lamination/i;
const dimensions=/^(width|height|depth|x|y|z|elevation_mm|rotation|overallWidth|overallHeight|thickness|blank_(length|width|thickness)_mm)$/;
const exclude=new Set(['item_id','selected_item_id','schema_version','group_id','view_mode','bazis_sha256']);
function group(path){
 if(material.test(path.join('.')))return 'Материалы и кромка';
 if(hardware.test(path.join('.')))return 'Фурнитура и наполнение';
 if(dimensions.test(path.at(-1))||path[0]==='room')return 'Размеры и положение';
 return 'Конструкция';
}
const detailsPosition=(key,index)=>/^\d+$/.test(key)?'№ '+(index+1):names[key]||key;
const printable=(v,materials)=>{
 if(v===undefined||v===null||v==='')return '—';
 if(typeof v==='boolean')return v?'Да':'Нет';
 if(typeof v==='object')return Array.isArray(v)?v.length+' поз.':'Задано';
 if(typeof v==='string'&&Object.hasOwn(materials,v))return materials[v];
 return String(v);
};
const size=it=>[it.width,it.height,it.depth].map(n=>n??'—').join(' × ')+' мм';
function index(scene){
 const list=scene.items??[];
 const parts=new Map(),groups=new Map();
 list.forEach((it,i)=>{
   const {assistant_carcass:info,...part}=it;
   const key=it.item_id??'legacy-'+i;
   parts.set(key,part);
   if(info?.group_id&&!groups.has(info.group_id))groups.set(info.group_id,info);
 });
 const {items,...settings}=scene;
 return {parts,groups,settings};
}
export function compareRevisions(a,b){
 const left=index(a.scene),right=index(b.scene),rows=[];
 const add=(category,name,first,last)=>rows.push({category,name,first,last,changed:first!==last});
 add('Итоги','Проект',a.name,b.name);
 add('Итоги','Деталей и отдельных модулей',String(left.parts.size),String(right.parts.size));
 add('Итоги','Сумма с фурнитурой',priceText(a.price),priceText(b.price));
 const x=a.price,y=b.price;
 if(x?.complete&&y?.complete&&x.with_hardware!=null&&y.with_hardware!=null&&(x.currency||'BYN')===(y.currency||'BYN')){
   const cents=Math.round(y.with_hardware*100)-Math.round(x.with_hardware*100);
   add('Итоги','Разница по второй версии','—',(cents>0?'+':'')+priceText({...y,with_hardware:cents/100}));
 }
 const walk=(l,r,path,label)=>{
   if(l===r)return;
   if((l&&typeof l==='object')||(r&&typeof r==='object')){
     const own=v=>v&&typeof v==='object'?v:{};
     const first=own(l),last=own(r);
     const keys=new Set([...Object.keys(first),...Object.keys(last)]);
     if(keys.size){
       if(l!=null&&typeof l!=='object'||r!=null&&typeof r!=='object'){
         add(group(path),label,printable(l,a.materials||{}),printable(r,b.materials||{}));
       }
       for(const key of keys){
         if(exclude.has(key))continue;
         const title=detailsPosition(key,Number(key));
         walk(Object.hasOwn(first,key)?first[key]:undefined,Object.hasOwn(last,key)?last[key]:undefined,
           [...path,key],key==='spec'?label:[label,title].filter(Boolean).join(' · '));
       }
       return;
     }
   }
   const first=printable(l,a.materials||{}),last=printable(r,b.materials||{});
   if(first===last&&first==='—')return;
   add(group(path),label,first===last?String(l):first,first===last?String(r):last);
 };
 walk(left.settings,right.settings,[],'');
 for(const key of ['groups','parts']){
   let n=0;
   for(const id of new Set([...left[key].keys(),...right[key].keys()])){
     const l=left[key].get(id),r=right[key].get(id),it=l||r;
     const title=(key==='groups'?'Изделие ':'Поз. ')+(++n)+' · '+(it.name||'Без названия');
     if(!l||!r){
       const desc=key==='parts'?size(it):size(it.spec||{});
       add('Состав',title,l?desc:'—',r?desc:'—');
       // Also list nonempty characteristics for the absent side, so a change
       // of a panel identifier never hides a material or fitting replacement.
     }
     walk(l,r,[],title);
   }
 }
 return rows;
}

export const stages=['Заявка','Замер','Проектирование','Расчёт','Согласование','Предоплата','Проверка конструктором','Производство','Готовность','Доставка','Монтаж','Завершён'];
const workNames={draft:'Черновик',submitted:'Передан',approved:'Согласован',completed:'Завершён',cancelled:'Отменён',in_production:'В производстве'};
export const isoDay=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const schedules=[['measure_date','Замер','measure_done'],['production_due','Производство','production_done'],
 ['installation_date','Монтаж','installation_done'],['contact_at','Контакт','contact_done']];
export function deskItem(row,today=isoDay(new Date())){
 const c=row.card||{},agreed=Boolean(row.accepted_at),pending=Boolean(row.proposal&&!agreed);
 const status=c.project_stage||workNames[row.workflow]||row.workflow||(pending?'Согласование':agreed?'Согласовано':'Проектирование');
 const finished=['Завершён','Отменён'].includes(status);
 const tasks=[];
 for(const [field,title,check] of schedules){
   if(!c[field])continue;
   const day=field==='contact_at'&&c[field].includes('T')?isoDay(new Date(c[field])):c[field];
   const done=finished||Boolean(c[check]);
   tasks.push({field,title,day,done,overdue:!done&&day<today});
 }
 tasks.sort((x,y)=>Number(x.done)-Number(y.done)||x.day.localeCompare(y.day));
 return {...row,tasks,finished,status,pending:!finished&&(pending||status==='Согласование'&&!agreed),
   order:String(row.number||c.order_reference||''),manager:c.responsible||'',client:c.client_name||'',address:c.address||'',
   day:isoDay(new Date(row.updated_at)),next:tasks.find(t=>!t.done)?.day||'',overdue:tasks.some(t=>t.overdue)};
}
export function groupDesk(list,{filter='',by='',query=''}={}){
 const groups=new Map(),term=query.trim().toLocaleLowerCase('ru');
 const matches=it=>{
   if(term&&![it.name,it.order,it.card?.order_reference,it.address,it.manager,it.client,it.status,...it.tasks.map(t=>t.day)].some(v=>String(v||'').toLocaleLowerCase('ru').includes(term)))return false;
   if(filter==='open')return !it.finished;
   if(filter==='orders')return Boolean(it.order)&&!it.finished;
   if(filter==='overdue'||filter==='pending')return it[filter];
   if(filter)return it.tasks.some(t=>t.field===filter&&!t.done);
   return true;
 };
 const date=it=>it.tasks.find(t=>!t.done&&t.field===filter)?.day||it.next||'9999-12-31';
 for(const item of list.filter(matches).sort((a,b)=>date(a).localeCompare(date(b)))){
   const title=by?item[by]||'Не указано':'Все проекты';
   if(!groups.has(title))groups.set(title,[]);
   groups.get(title).push(item);
 }
 return groups;
}
