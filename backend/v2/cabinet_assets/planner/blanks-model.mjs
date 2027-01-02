import {tapeIssue} from './panel-tapes.mjs';
import {toeNotchNote} from './wardrobe-plinth-link.mjs';
import {validSetup} from './modus-options.mjs';
import {frameInfo,framePlan,frameRows} from './modus-frame.mjs';
import {onHalfMm,halfMm} from './part-size.mjs';
import {machiningError} from './panel-machining.mjs';
import {openingError} from './panel-openings.mjs';
import {blankEdgeCode} from './furniture-core.mjs';
import {isEdgePull,validateEdgePull} from './wardrobe-edge-pulls.mjs';
/** Universal rectangular board. Dimensions in mm, never inferred from a cabinet. */
import {drawerBottom,drawerSide,drawerMember} from './wardrobe-drawers.mjs';
import {hookError} from './blank-hook.mjs';
import {choice} from './shelf-choices.mjs';
export const SOURCE_EDGE_CODES=Object.freeze(['0000','1000','1010','1110','1011','1111']);
export const AXES=Object.freeze(['horizontal','side','back','front']);
export const EDGES=Object.freeze([
  ['longFront','Длинный торец 1'],
  ['longRear','Длинный торец 2'],
  ['shortLeft','Короткий торец 1'],
  ['shortRight','Короткий торец 2']
]);
export function geometryFromBlank(length,width,thickness,axis='horizontal',ceilingStep){
  if(axis==='front')return {width,height:length,depth:thickness};
  // Stock includes the top tab. Hardware and shelf bindings reference the
  // uninterrupted body of the post, not the tab above the roof.
  if(axis==='side')return {width:thickness,height:length,depth:width-(ceilingStep?.projection??0)};
  if(axis==='back')return {width:length,height:width,depth:thickness};
  return {width:length,height:thickness,depth:width};
}
export function normalizeBlank(input={}){
  const length=Number(input.blank_length_mm??input.length??720);
  const width=Number(input.blank_width_mm??input.partWidth??400);
  const thickness=Number(input.blank_thickness_mm??input.thickness??18);
  const axis=input.blank_axis??input.axis??'horizontal';
  const code=blankEdgeCode({...input,module_type:'blank',blank_axis:axis},String(input.blank_edge_code??input.edges??'1000'));
  const elevation=Number(input.elevation_mm??input.elevation??0);
  return {length,width,thickness,axis,code,elevation,edgeThickness:Number(input.blank_edge_thickness_mm??1)};
}
export const blankStockThickness=item=>item?.blank_lamination==='glued_18_18'?18:Number(item?.blank_thickness_mm);
export function blankMaterialError(item,material){
  const actual=Number(material?.thickness),required=blankStockThickness(item);
  if(!(actual>0)||actual===required)return '';
  const name=material.name||material.article;
  return (name?'Материал «'+name+'»':'Назначенный материал')+' имеет толщину '+actual+' мм. Для детали требуется '+required+' мм.';
}
export function retainedBlankMaterial(item,previous,lookup){
  if(item.blank_front_frame||previous?.blank_front_frame)return item.body_variant_id;
  const saved=previous?.body_variant_id,selected=item.body_variant_id;
  if(!saved||saved===selected||blankStockThickness(previous)!==blankStockThickness(item))return selected;
  // A compatible manual decor wins. Repair a known mismatch only with a verified replacement.
  if(blankMaterialError(item,lookup(saved))&&selected&&Number(lookup(selected)?.thickness)===blankStockThickness(item))return selected;
  return saved;
}
export function validateBlank(input,room,mount=input.assistant_carcass?.spec.backMount,kb=input.assistant_carcass?.spec.kitchenKB,installed=input.assistant_carcass?.spec.kitchenModusFit,spec=input.assistant_carcass?.spec){
  const b=normalizeBlank(input);
  const tape=tapeIssue(input,b.code,b.edgeThickness,b.thickness);if(tape)return tape;
  if(input.blank_install||input.blank_site_trim){
    if(b.thickness<10||input.blank_front_frame||input.blank_front_material||input.blank_shelf&&!input.blank_shelf.startsWith('board/'))
      return 'Подрезка по месту и монтажная планка предназначены для плитных деталей.';
    if(input.blank_install&&(input.assistant_carcass||input.kitchen_trim||input.blank_binding))return 'Монтажная планка должна быть отдельной деталью.';
    if(input.blank_site_trim){
      const {length_mm:l,width_mm:w}=input.blank_site_trim;
      if(![l,w].every(v=>Number.isInteger(v)&&v>=0&&v<=1000)||!l&&!w)return 'Припуски от 0 до 1000 мм. Заполните хотя бы один.';
      if(b.length+l>3000||b.width+w>3000)return 'Размер заготовки с припуском не больше 3000 мм.';
    }
  }
  const step=input.blank_ceiling_step;
  if(step&&(b.axis!=='side'||b.thickness!==18||!Number.isInteger(step.height)||step.height<40||step.height>1200||
    step.height>=b.length||!Number.isInteger(10*step.projection)||step.projection<=0||step.projection>100||b.width-step.projection<40))
    return 'Проверьте высоту и глубину верхнего выступа стойки.';
  if(input.blank_lamination&&b.thickness!==36)return 'Склейка 18 + 18 мм даёт готовую деталь 36 мм.';
  if(input.blank_backing_variant_id&&!input.blank_lamination)return 'Второй материал возможен только для склейки 18 + 18 мм.';
  const post=b.axis==='side'&&/:(?:niche-\d+-\d+(?:-\d+)?-divider|fold-return-door-(?:left|right))$/.test(input.item_id);
  const key=input.item_id?.split(':').at(-1);
  const carcassKey=key==='back-right'?'back':key?.replace(/^mezz-/,'');
  const hdf=(mount?.layout||[3,4].includes(b.thickness))&&(carcassKey==='back'||/^back-grid-[0-5]-[0-5]$/.test(key))&&b.axis==='back';
  const sidePart=/^trim-(left|right)(?:-([2-9]|[1-9]\d+))?-(face|return|end)$/.exec(key);
  const trimFace=sidePart?.[3]==='face'&&b.axis==='back';
  const trimPost=sidePart&&sidePart[3]!=='face'&&b.axis==='side';
  if((sidePart?.[2]||input.assistant_carcass?.spec?.surround?.[sidePart?.[1]]?.split)&&
    (trimFace||trimPost)&&(trimFace?b.width:b.length)>2780)return 'Длина одной части боковой планки не может превышать 2780 мм.';
  const toe=input.kitchen_trim?.part===-1&&b.axis==='front'&&key==='kitchen-toe';
  // This strip is cut and bored by the native shelf assembly, never exported as a loose blank.
  const strip=b.width===38&&b.thickness===16&&b.axis==='back'&&b.length>=560&&b.length<=760&&
   /^drawer-(\d+)-(\d+)-front$/.exec(key);
  const bank=strip&&spec?.drawerBanks?.[+strip[1]];
  const quadroStrip=bank?.kind==='internal'&&['ht-q25-shelf-i','ht-q25hd-shelf-i'].includes(bank.faces?.[+strip[2]]?.system);
  const short=/^drawer-(\d+)-(\d+)-rear$/.exec(key);
  const box=short&&spec?.drawerBanks?.[+short[1]]?.faces?.[+short[2]]?.system;
  const minWidth=short&&b.axis==='back'&&/^(lb|mb)-n-/.test(box)&&b.width===55-b.thickness?b.width:toe?10:key==='trim-cap-upright'?22:quadroStrip?38:40;
  const kitchenFascia=b.axis==='front'&&/^kitchen-fascia-\d+$/.test(input.item_id);
  const bayShelf=b.axis==='horizontal'&&/^shelf-dryer-(?:floor|[0-4])$/.test(key);
  const turnPart=/^corner-(strip-edge-(body|face|end)|insert-(top|bottom))$/.test(key);
  const returnStrip=b.axis==='back'&&b.length===50&&b.thickness===18&&/^drawer-\d+-spacer-(left|right)-(nose|heel)$/.test(key);
  const toeEnd=b.axis==='back'&&b.code==='1111'&&b.thickness===18&&/^plinth-(left|right)$/.test(key);
  const toeReturn=b.axis==='side'&&b.code==='1111'&&/^plinth-return-(left|right)$/.test(key);
  const sinkRear=/^sink-(left|right)-rear$/.test(key)&&b.axis==='back'&&[16,18].includes(b.thickness)&&b.width===84&&b.code==='0000';
  const minLength=sinkRear?88:toeReturn?57:toeEnd?(b.length===18?18:40):key==='oven-fixed'&&b.axis==='front'?40:/^vent-(?:mezz-)?[lr]\d$/.test(key)?40:bayShelf||/^shelf-(?:hood-floor|vent)-(?:left|right)(?:-\d+)?$/.test(key)?80:trimFace||returnStrip||kitchenFascia||toe||drawerSide(input.item_id)||/:drawer-0-0-face$/.test(input.item_id)||input.blank_edge_pull?40:100;
  const drawerFace=b.axis==='front'&&(input.blank_edge_pull||drawerMember(input.item_id,'\\d+-face'));
  const mv=b.thickness===18&&/^drawer-(\d+)-(\d+)-(side-left|side-right|rear|bottom)$/.exec(key);
  const workshopDrawer=mv&&spec?.drawerBanks?.[+mv[1]]?.faces?.[+mv[2]]?.system?.match(/^(blum|tb|mb)-/)&&onHalfMm(b.elevation);
  const innerFront=/^drawer-(\d+)-(\d+)-front$/.exec(key);
  const metaboxPanel=b.thickness===16&&innerFront&&/^mb-[mkh]-i-c16$/.test(spec?.drawerBanks?.[+innerFront[1]]?.faces?.[+innerFront[2]]?.system);
  const metalBoard=metaboxPanel||workshopDrawer||b.thickness===8&&drawerBottom(input.item_id)&&onHalfMm(b.elevation)||b.thickness===16&&(drawerMember(input.item_id,'\\d+-(bottom|rear)')||/^sink-(base|bridge|(left|right)-(bottom|rear))$/.test(key));
  const applianceShelf=/^(oven-support|micro-support|appliance-cap|appliance-back-(upper|lower)|appliance-insert)$/.test(key);
  const precise=value=>Number.isFinite(value)&&Math.abs(value*1000-Math.round(value*1000))<.000001;
  const door=b.axis==='front'&&(/:basket-face-[1-3]$/.test(input.item_id)||/:(?:mezz-door-(?:[12]-)?|door-(?:(?:lower|upper|section-[0-3])-)?)(?:left|right)$/.test(input.item_id??''));
  const applianceDoor=door&&/^door-(lower|upper)-(left|right)$/.test(key);
  // Existing shared plinths can have quarter-millimetre joints. New joins are quantized by joinPlinths.
  const legacyPlinth=input.blank_plinth_joint&&b.axis==='back'&&key==='plinth'&&b.code==='1111';
  if(!(drawerFace||trimPost||applianceDoor?precise(b.length):legacyPlinth?Number.isInteger(4*b.length):onHalfMm(b.length))||b.length<minLength||b.length>3000)return 'Длина заготовки от '+minLength+' до 3000 мм с шагом 0,5 мм.';
  const maxWidth=kitchenFascia?2680:b.axis==='back'?3000:1200;
  const kbBottom=b.axis==='horizontal'&&(kb?.mount==='bottom'&&key==='bottom'||/^kitchen-false-bottom-/.test(input.item_id))&&[16,18].includes(b.thickness)&&precise(b.width)&&[2,7].includes(Math.round(b.width*10)%10)&&Math.abs(b.width*10-Math.round(b.width*10))<1e-6;
  if(!kbBottom&&!(step?Number.isInteger(10*b.width):trimFace?precise(b.width):onHalfMm(b.width))||b.width<minWidth||b.width>maxWidth)return 'Ширина заготовки от '+minWidth+' до '+maxWidth+' мм с шагом 0,5 мм.';
  if(input.assistant_carcass&&/^plinth(?:-left|-right)?$/.test(key)&&b.code!=='1111')
    return 'У цоколя шкафа ПВХ обязателен по четырём торцам.';
  if(input.assistant_carcass?.spec?.backThickness&&input.item_id===input.assistant_carcass.group_id+':back'){
    const all=(input.edging??input.assistant_carcass.spec.edging)?.mode==='premium';
    if(b.axis!=='back'||b.code!==blankEdgeCode(input,all?'1111':'0000')||b.thickness!==input.assistant_carcass.spec.backThickness)return 'Проверьте толщину вкладной задней стенки и кромку вдоль выборки.';
  }
  if(input.blank_edge_pull){
    const h=input.blank_edge_pull;
    if(b.axis!=='front'||!isEdgePull(h))return 'Проверьте врезную ручку фасада.';
    const issue=validateEdgePull(h,b.width,b.length,b.thickness);
    if(issue)return issue;
  }
  const framed=!!input.blank_front_frame,modus=frameInfo(input.blank_front_frame);
  if(framed&&input.blank_front_frame!=='Z1'){
    const setup=input.assistant_carcass?.spec?.front?.hinges?.[key];
    if(!modus||(input.assistant_carcass&&(setup?.modusFrame!==input.blank_front_frame||!validSetup(setup)))||!door||b.thickness!==modus.depth||
       b.code!=='0000'||input.blank_edge_pull||input.blank_machining?.length||input.body_variant_id||input.blank_lamination)
      return 'Проверьте профиль, петлю и стекло 4 мм для Modus.';
    try{framePlan(input.blank_front_frame,b.width,b.length,false,null,setup?.modusHandle);}catch(e){return e.message;}
  }
  if(framed&&!modus&&(!door||b.thickness!==20.5||b.code!=='0000'||input.blank_edge_pull||input.blank_machining?.length||input.body_variant_id))return 'Для витрины Z1 нужны рамка 20,5 мм и стекло 4 мм.';
  const raw=input.blank_front_material;
  if(raw&&(!door||!['glass','mirror','mdf'].includes(raw)||b.thickness!==(raw==='mdf'?12:6)||b.code!=='0000'||framed||
     input.body_variant_id||input.blank_edge_pull||input.blank_machining?.length))return 'Проверьте материал специального фасада без ПВХ.';
  const cornerTrim=key==='corner-strip-edge-end'||key==='corner-strip-edge-face';
  const tw=door&&/^door-(left|right)$/.test(key)&&['TW 08','TW 09'].includes(installed?.sku);
  if(tw&&(b.code!=='1111'||b.thickness!==16||b.edgeThickness!==1||input.blank_edge_pull||framed||raw))return 'TW 08 / 09 · нужна плита 16 мм с ПВХ 1 мм.';
  if(!tw&&!framed&&!raw&&!input.kitchen_trim&&b.axis==='front'&&(b.code!=='1111'||!(cornerTrim?[1]:[1,2]).includes(b.edgeThickness)||b.thickness!==18))return 'Для фасада нужна плита 18 мм и ПВХ по всем торцам. На новых фасадах ПВХ 1 мм.';
  const machining=machiningError(input);if(machining)return machining;
  const cutout=openingError(input);if(cutout)return cutout;
  const thinBack=b.axis==='back'&&[3,4].includes(b.thickness)&&b.code==='0000';
  let glass=false;
  if(input.blank_shelf){
    try{
      const c=choice(input.blank_shelf,input.blank_lamination?blankStockThickness(input):b.thickness);glass=c.kind==='glass';
      if(b.axis!=='horizontal'||(glass&&(b.code!=='0000'||b.thickness!==c.thickness||input.body_variant_id)))return 'Стеклянная полка должна сохранять толщину стекла и быть без ПВХ.';
    }catch(e){return e.message;}
  }
  const thinBottom=drawerBottom(input.item_id)&&b.axis==='horizontal'&&[3,4,8].includes(b.thickness)&&b.code==='0000';
  if(!framed&&!raw&&!glass&&!thinBack&&!thinBottom&&(!Number.isInteger(b.thickness)||b.thickness<10||b.thickness>40))return 'Толщина ЛДСП: от 10 до 40 мм; ХДФ: 3 или 4 мм, только задняя панель без ПВХ.';
  if(!AXES.includes(b.axis))return 'Неизвестная ориентация заготовки.';
  if(!/^[01]{4}$/.test(b.code))return 'Код ПВХ должен содержать четыре цифры 0/1.';
  if(!(drawerFace||trimFace||trimPost||metalBoard||b.thickness===16&&drawerMember(input.item_id,'\\d+-(side-left|side-right|front)')&&onHalfMm(b.elevation)||applianceShelf||applianceDoor?precise(b.elevation):Number.isInteger(b.elevation*(b.axis==='front'||turnPart||key==='back'&&b.axis==='back'&&b.thickness===3||post||hdf||/^kitchen-false-bottom-/.test(input.item_id)||input.blank_binding?.gola_flush?2:1)))||b.elevation<0||b.elevation>5000)return 'Проверьте высоту низа детали в мм.';
  if(!Number.isFinite(b.edgeThickness)||b.edgeThickness<0.4||b.edgeThickness>3)return 'Толщина ПВХ: от 0,4 до 3 мм.';
  const d=geometryFromBlank(b.length,b.width,b.thickness,b.axis,step);
  const hardwareError=hookError({...input,...d,blank_axis:b.axis});
  if(hardwareError)return hardwareError;
  if(room&&b.elevation+d.height>room.height)return 'Верх детали выходит за высоту помещения.';
  return '';
}
export function blankItem(input={}){
  const b=normalizeBlank(input),dims=geometryFromBlank(b.length,b.width,b.thickness,b.axis,input.blank_ceiling_step);
  return {
    ...dims,
    module_type:'blank',template_id:null,bazis_id:null,
    ...(input.blank_front_material?{blank_front_material:input.blank_front_material}:{}),
    ...(input.blank_front_frame?{blank_front_frame:input.blank_front_frame}:{}),
    ...(input.blank_vent?{blank_vent:{...input.blank_vent}}:{}),
    ...(input.blank_cutouts?.length?{blank_cutouts:structuredClone(input.blank_cutouts)}:{}),
    ...(input.blank_site_trim?{blank_site_trim:{...input.blank_site_trim}}:{}),
    ...(input.blank_install?{blank_install:{...input.blank_install}}:{}),
    ...(input.blank_grain?{blank_grain:structuredClone(input.blank_grain)}:{}),
    ...(input.blank_edge_materials?{blank_edge_materials:structuredClone(input.blank_edge_materials)}:{}),
    ...(input.blank_ceiling_step?{blank_ceiling_step:{...input.blank_ceiling_step}}:{}),
    ...(input.blank_machining?.length?{blank_machining:structuredClone(input.blank_machining)}:{}),
    ...(input.blank_edge_pull?{blank_edge_pull:{...input.blank_edge_pull}}:{}),
    ...(input.blank_shelf?{blank_shelf:input.blank_shelf}:{}),
    ...(input.edging?{edging:{...input.edging}}:{}),
    ...(input.blank_lamination?{blank_lamination:input.blank_lamination}:{}),
    ...(input.blank_backing_variant_id?{blank_backing_variant_id:input.blank_backing_variant_id}:{}),
    ...(input.blank_hook?{blank_hook:{...input.blank_hook}}:{}),
    ...(input.blank_binding?{blank_binding:structuredClone(input.blank_binding)}:{}),
    item_id:input.item_id||crypto.randomUUID(),name:(input.name||'Заготовка ЛДСП').slice(0,160),
    x:input.x??0,z:input.z??0,rotation:input.rotation??0,elevation_mm:b.elevation,
    blank_length_mm:b.length,blank_width_mm:b.width,blank_thickness_mm:b.thickness,blank_axis:b.axis,blank_edge_code:b.code,blank_edge_thickness_mm:b.edgeThickness,
    base:'wall',base_height:0,body_height:dims.height,worktop_thickness:0,
    layout:'doors',drawers:0,handles:'handleless',shelves:[],
    body_variant_id:input.body_variant_id??null,front_variant_id:null
  };
}
export function updateBlank(source,patch){
  const fresh=blankItem({...source,...patch,item_id:source.item_id});
  return {...source,...fresh,...(patch.blank_hook===null?{blank_hook:null}:{}),...(patch.blank_binding===null?{blank_binding:null}:{})};
}
export function ceilingStepNote(it){
  const step=it.blank_ceiling_step;
  return step?'Цельная боковина. У переднего верхнего угла оставить выступ '+step.projection+' × '+step.height+
   ' мм. Глубина ниже выступа '+it.depth+' мм.':'';
}
export function edgeMeters(blank){
  // On a ceiling step the front spans total the blank length.
  // The shortened bottom plus the ledge total the full stock width.
  const b=normalizeBlank(blank);
  if(blank.blank_site_trim)Object.assign(b,cuttingSize(blank));
  const r=blank.blank_plinth_notch?.radius??0;
  return Math.round((r*((Math.PI/2-1)*Number(b.code[0])-Number(b.code[2]))+b.length*(Number(b.code[0])+Number(b.code[1]))+
    b.width*(Number(b.code[2])+Number(b.code[3])))/10)/100;
}
export function blanksCSV(items,materialLookup=()=>null){
  const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const header=['Название','Длина, мм','Ширина, мм','Толщина, мм','Кромка 1','Кромка 2','Кромка 3','Кромка 4','Код ПВХ','ПВХ, м','Материал','Артикул','Материал (ID)','Распил длина, мм','Распил ширина, мм','ПВХ толщина, мм'];
  const rows=items.filter(it=>it.module_type==='blank').flatMap(it=>{
    if(frameInfo(it.blank_front_frame))return frameRows(it).map(([name,h,w,t,material,sku])=>
      [it.name+' · '+name,h,w,t,0,0,0,0,'0000','0,00',material,sku,'',h,w,'']);
    if(it.blank_front_frame==='Z1'){
      const glassH=it.height-27.5,glassW=it.width-27.5;
      const row=(name,h,w,t,material,sku)=>[it.name+' · '+name,h,w,t,0,0,0,0,'0000','0,00',material,sku,'',h,w,''];
      return [row('Стекло',glassH,glassW,4,'Стекло 4 мм',''),
       ...[it.height,it.height,it.width,it.width].map((l,i)=>row((i<2?'Стойка':'Перекладина')+' Z1',l,19,20.5,'Алюминиевый профиль, рез 45°','Z1'))];
    }
    const b=normalizeBlank(it),material=it.body_variant_id?materialLookup(it.body_variant_id):null;
    if(it.blank_backing_variant_id){
      const backing=materialLookup(it.blank_backing_variant_id),role=it.blank_axis==='side'?'снаружи / внутри':'сверху / снизу';
      const layers=it.item_id.endsWith(':top')||it.blank_axis==='side'?[material,backing]:[backing,material];
      return [[it.name+' · Склейка 18 + 18 мм · '+role+' · общая кромка',b.length,b.width,b.thickness,
        ...b.code.split(''),b.code,edgeMeters(it).toFixed(2).replace('.',','),
        ...['name','article','variant_id'].map(field=>layers.map(m=>m?.[field]||'—').join(' / ')),
        cuttingSize(it).length,cuttingSize(it).width,b.edgeThickness]];
    }
    return [[[it.name,it.blank_site_trim?'Подрезать по месту':'',ceilingStepNote(it),toeNotchNote(it)].filter(Boolean).join(' · '),b.length,b.width,b.thickness,...b.code.split(''),b.code,edgeMeters(it).toFixed(2).replace('.',','),material?.name||(it.blank_shelf&&!it.blank_shelf.startsWith('board/')?'Стекло '+b.thickness+' мм':''),material?.article||'',it.body_variant_id||'',cuttingSize(it).length,cuttingSize(it).width,b.edgeThickness]];
  });
  return '\ufeff'+[header,...rows].map(row=>row.map(quote).join(';')).join('\r\n')+'\r\n';
}

export function cuttingSize(input){
  // Every band has equal trim and pre-milling allowance. Do not round a
  // finished dimension here: fractional shelves, plinths and fronts are valid.
  const {length,width}=normalizeBlank(input);
  return {length:length+(input.blank_site_trim?.length_mm??0),width:width+(input.blank_site_trim?.width_mm??0)};
}
export function detachCornerPlinth(source){
 if(!source.blank_plinth_joint)return source;
 const {assistant_carcass,blank_plinth_run,blank_plinth_joint,...detail}=source;
 return updateBlank(detail,{blank_length_mm:halfMm(detail.blank_length_mm),x:Math.round(detail.x*2)/2,z:Math.round(detail.z*2)/2});
}
export function blankCopies(source,count,step,axis){
  if(!Number.isInteger(count)||count<1||count>30)throw Error('Количество копий: от 1 до 30.');
  if(!Number.isFinite(step)||!Number.isInteger(step*2)||step===0||!['x','z','elevation_mm'].includes(axis))throw Error('Укажите ненулевой шаг с точностью 0,5 мм и направление.');
  const {assistant_carcass,blank_plinth_run,blank_cap_run,blank_plinth_notch,blank_gola_runs,...detail}=detachCornerPlinth(source);
  return Array.from({length:count},(_,i)=>({...structuredClone(detail),...(axis!=='elevation_mm'?{blank_binding:null}:{}),item_id:crypto.randomUUID(),[axis]:(detail[axis]||0)+step*(i+1)}));
}
