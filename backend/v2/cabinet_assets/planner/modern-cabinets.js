/* Reviewed FR3D package: source bytes are immutable; target dimensions are separate. */
(function(root){
'use strict';
const variants=root.MF_MODERN_CABINET_VARIANTS||[],byId=new Map(variants.map(v=>[v.id,v]));
const titles={upper1:'ВМД1 · верхний шкаф',upper2:'ВМД2 · верхний шкаф',gaslift:'ВМД1 · газлифты',fridge:'ПН-600 · холодильник',horizontal_lift:'Подъёмные фасады ВШГД'};
const horizontal=v=>v.family==='horizontal_lift';
const keys=['side','execution','filling','dryer','back','fridge_layout'];
function defaultVariant(key){
  if(key==='horizontal_lift')return variants.find(v=>horizontal(v)&&v.lift_layout==='niche');
  return variants.find(v=>v.family===key&&v.execution==='handles'&&v.filling!=='dryer'&&v.side!=='right'&&(v.back==='groove'||key==='fridge')&&v.fridge_layout==='single');
}
const families=Object.fromEntries(Object.entries(titles).map(([key,label])=>[key,{key,label,default_id:defaultVariant(key)?.id}]));
const choice=id=>byId.get(id)||null;
function info(it){
  const v=choice(it?.bazis_id);
  if(!v||v.source_sha256!==it.bazis_sha256)return null;
  return horizontal(v)&&it.bazis_file&&it.bazis_file!==v.source_file?null:v;
}
function available(v,patch={}){
  if(!v)return null;
  if(horizontal(v))return variants.find(n=>horizontal(n)&&n.lift_layout===(patch.lift_layout??v.lift_layout))||null;
  const t={...v,...patch};
  if(patch.dryer)t.filling='dryer';
  if(patch.filling)t.dryer=patch.filling==='dryer'?(v.dryer==='none'?'mount':v.dryer):'none';
  return variants.find(n=>n.family===v.family&&keys.every(k=>n[k]===t[k]))||null;
}
function limits(v){
  if(horizontal(v)){
    const [w,h,d]=v.native_frame.size,depth=d-v.rear_inset_mm;
    return {w:[w,w],h:[h,h],d:[depth,depth]};
  }
  return {w:v.family==='fridge'||v.filling==='dryer'?[600,600]:[300,v.door_count===2?1200:600],h:v.family==='fridge'?[1800,2800]:v.family==='gaslift'?[300,720]:[v.filling==='dryer'?600:300,1400],d:v.family==='fridge'?[300,700]:[250,600]};
}
function model(v){
  const [w,h,d]=v.native_frame.size,base=v.family==='fridge'?100:0;
  const first=v.panels.find(p=>p.role==='front');
  return {modern:v,label:horizontal(v)?v.label:titles[v.family],key:'modern.'+v.family+'.'+v.id,source_file:v.source_file,source_sha256:v.source_sha256,
    tier:base?'tall':'wall',resize:!horizontal(v),native_defaults:{width:w,height:h,depth:d-v.rear_inset_mm},
    body_height:v.default_height-base,base_height:base,worktop_thickness:0,scene_depth:d-v.rear_inset_mm,limits:limits(v),
    carcass:{type:'native_modern',panel_thickness:18,material_name:'ЛДСП- БЕЛЫЙ'},
    back:v.back==='none'?null:{type:v.back==='groove'?'groove':'overlay_nails',thickness:3,groove_width_mm:v.back==='groove'?4:null,groove_depth_mm:v.back==='groove'?5:null},
    facade:{thickness:18,gap_mm:horizontal(v)?first.lo[0]:1.5,clearance_mm:first.lo[2]-d},
    doors:Array.from({length:v.door_count},(_,i)=>({side:v.family==='fridge'?'left':v.side==='double'?(i?'right':'left'):v.side,open_angle:90})),
    front:{kind:'doors',count:v.door_count},shelves:[],hardware:{hinges_in_items:true,native_fixed_items:true,items:v.hardware_items}};
}
function dimensionError(it){const v=info(it);if(!v)return 'Фрагмент не совпадает с проверенным исходником';const l=limits(v);for(const [k,a]of [['width','w'],['height','h'],['depth','d']])if(!Number.isInteger(it[k])||it[k]<l[a][0]||it[k]>l[a][1])return ({width:'Ширина',height:'Высота',depth:'Глубина'}[k])+': '+l[a].join('–')+' мм';if(v.family==='fridge'?(it.module_type!=='tall_cabinet'||it.base==='wall'||it.base_height!==100):(it.module_type!=='wall_cabinet'||it.base!=='wall'||it.base_height!==0))return v.family==='fridge'?'Пенал устанавливается на основание 100 мм':'Верхний шкаф — навесной, без основания';return '';}
function select(it,patch,catalogue){
  const v=available(info(it),patch);
  if(!v||catalogue&&!catalogue.some(n=>n.id===v.id&&n.source_sha256===v.source_sha256))throw Error('Такого сочетания нет среди присланных моделей');
  const next={...structuredClone(it),bazis_id:v.id,bazis_file:v.source_file,bazis_sha256:v.source_sha256,bazis_resize:!horizontal(v),
    handles:v.family!=='fridge'&&v.execution==='handles'?'handles':'handleless',shelves:[]};
  if(horizontal(v)&&v.id!==it.bazis_id){
    // Panel identifiers belong to the selected source. Preserve the role materials.
    delete next.part_materials;
  }
  const error=dimensionError(next);if(error)throw Error(error);
  return next;
}
function shelfCount(it,v=info(it)){return !v||!['upper1','upper2'].includes(v.family)?0:it.height>850?(v.filling==='dryer'?1:2):(v.filling==='dryer'?0:1);}
const axes=['x','y','z'],round=n=>Math.round(n*10000)/10000;
function parts(it,p=model(info(it)),lookup=()=>null){const v=p.modern,[W,H,D]=v.native_frame.size,delta=[it.width-W,it.height-H,it.depth-(D-v.rear_inset_mm)],fronts=v.panels.filter(s=>s.role==='front').sort((a,b)=>v.family==='fridge'||horizontal(v)?a.lo[1]-b.lo[1]:a.lo[0]-b.lo[0]);
 const transfer=(s,q)=>q.map((x,a)=>{let n=x;const plane=v.global_planes.find(t=>t.Axis===a)?.Pos??[W/2,H/2,D/2][a];if(a===0&&s.role==='front'&&v.family==='upper2'){const i=fronts.indexOf(s);n+=delta[0]*(i/2+(x>(i+.5)*W/2?.5:0));}else if(x>plane)n+=delta[a];return round(n-(a===0?it.width/2:a===2?v.rear_inset_mm+it.depth/2:0));});
 const result=v.panels.filter(s=>s.role!=='shelf'||horizontal(v)).map(s=>{const lo=transfer(s,s.lo),hi=transfer(s,s.lo.map((x,i)=>x+s.size[i])),size=Object.fromEntries(axes.map((a,i)=>[a,round(hi[i]-lo[i])])),position=Object.fromEntries(axes.map((a,i)=>[a,round((lo[i]+hi[i])/2)]));const id=it.part_materials?.[s.key]??(s.role==='front'?it.front_variant_id:s.role==='back'?it.back_variant_id:it.body_variant_id),mat=id?lookup(id):null;const [length_axis,width_axis,thickness_axis]=s.axes.map(a=>axes[a]);const part={key:s.key,part_id:it.item_id+':'+s.key,module_id:it.item_id,name:s.name,role:s.role,type:'panel',size,position,length:size[length_axis],width:size[width_axis],thickness:s.thickness,orientation:{length_axis,width_axis,thickness_axis},material:{variant_id:id||null,name:mat?.name||(id?null:s.material_name),article:mat?.article||null},source_panel_id:s.key,source_edges:structuredClone(s.edges||[]),texture_direction:s.texture_direction};if(s.role==='back')part.back_type=v.back==='groove'?'groove':'overlay_nails';if(s.cuts.length)part.machining=s.cuts.map(c=>({kind:'back_groove',name:c.name,width_mm:4,depth_mm:5,offset_mm:10,trajectory:c.trajectory_world_surface.map(q=>transfer(s,q))}));if(s.role==='front'){const index=fronts.indexOf(s),side=p.doors[index].side;part.facade={kind:'door',w:size.x,h:size.y,cx:position.x,cy:position.y};part.hinge_side=side;part.open_angle=90;part.pivot={x:side==='up'?position.x:position.x+(side==='left'?-1:1)*size.x/2,y:side==='up'?position.y+size.y/2:0,z:position.z};}return part;});
 const count=shelfCount(it,v);for(let i=0;i<count;i++){const source=v.panels.find(s=>s.role==='shelf'),gap=source?W-source.size[0]:v.filling==='dryer'?36:38,rear=v.back==='groove'?14:0,depthClear=source?D-v.rear_inset_mm-source.size[2]:v.back==='groove'?15:0,size={x:it.width-gap,y:18,z:it.depth-depthClear},position={x:0,y:v.filling==='dryer'?Math.round(it.height*2/3):Math.round(it.height*(i+1)/(count+1)*2)/2-.5,z:-it.depth/2+rear+size.z/2},id=it.part_materials?.['shelf-'+(i+1)]||it.body_variant_id;result.push({key:'shelf-'+(i+1),part_id:it.item_id+':shelf-'+(i+1),module_id:it.item_id,name:'Полка',role:'shelf',type:'panel',size,position,length:size.x,width:size.z,thickness:18,orientation:{length_axis:'x',width_axis:'z',thickness_axis:'y'},material:{variant_id:id||null,name:id?lookup(id)?.name:null}});}
 return result;}
function facades(it){return parts(it).filter(p=>p.role==='front').map(p=>p.facade);}
function hardware(it){const v=info(it),items=v.hardware_items.map(h=>({...h})),count=shelfCount(it,v),sourceCount=v.panels.filter(p=>p.role==='shelf').length;for(const h of items){if(h.article==='PK 5.0X16B'&&!horizontal(v))h.quantity=4*count;if(v.filling==='dryer'&&h.name.startsWith('Конфермат'))h.quantity+=4*(count-sourceCount);}return {items,hinges_in_items:true,native_fixed_items:true,hinge_count:items.filter(h=>/Петля/.test(h.name)).reduce((n,h)=>n+h.quantity,0)};}
function adjustment(it){
  const v=info(it),native=v.native_frame.size;
  const kronos=v.lift_layout==='kronos';
  return {kind:'modern_cabinet',requires_manual_native_adjustment:kronos||it.height!==native[1]||it.depth!==native[2]-v.rear_inset_mm,
    source_file:v.source_file,centers_from_bottom_mm:parts(it).filter(p=>p.role==='shelf').map(p=>p.position.y),note:
      kronos?'KRONOS Push H 113191 · корпус образца 820 мм. В таблице AKS для H указано 400–500 мм. Сверьте ход и нагрузку по рабочему образцу.':
      horizontal(v)?'Фасады вверх на AKS 115816, петли PRIME 112602. Крепления и размеры по фрагменту БАЗИС.':
      v.family==='gaslift'?'Газлифты: целевая высота '+it.height+' мм; после эластичного изменения проверить крепления и ход фасада.':
      v.family==='fridge'?'Пенал без промежуточных полок и задней стенки. Монтаж и вентиляция — по инструкции выбранного холодильника.':
      'Задняя стенка '+(v.back==='groove'?'в пазу 4 × 5 мм; отступ 10 мм; навесы 806.':'накладная 3 мм.')+' После изменения размеров проверить полки и крепления в БАЗИС.'};
}
function brief(it){const v=info(it);return v?titles[v.family]+' · '+(v.filling==='dryer'?'Сушка '+v.dryer.toUpperCase()+' 600 · ':'')+adjustment(it).note:'';}
function sync(it){
  const el=document.getElementById('modern-cabinet-controls');if(!el)return;
  const v=info(it);el.hidden=!v;if(!v)return;
  el.querySelector('h3').textContent=titles[v.family];
  for(const g of el.querySelectorAll('[data-modern-group]')){
    const key=g.dataset.modernGroup;
    g.hidden=horizontal(v)?key!=='lift_layout':key==='lift_layout'?true:
      key==='fridge_layout'?v.family!=='fridge':key==='side'?v.family!=='upper1':
      ['filling','back','dryer'].includes(key)?!['upper1','upper2'].includes(v.family):v.family==='fridge';
  }
  for(const b of el.querySelectorAll('[data-modern-option]')){
    const key=b.dataset.modernOption,value=b.dataset.modernValue;
    b.disabled=b.closest('[data-modern-group]').hidden||!available(v,{[key]:value});
    b.setAttribute('aria-pressed',String(v[key]===value));
  }
  el.querySelector('.modern-note').textContent=brief(it);
}
root.MF_MODERN_CABINETS=Object.freeze({variants,choice,info,available,families,model,limits,dimensionError,select,parts,facades,hardware,shelfCount,adjustment,brief,sync});
})(globalThis);
