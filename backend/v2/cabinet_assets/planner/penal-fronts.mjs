import {appliancePenalLowerGap} from './kitchen-workshop.mjs?v=20261211-constructive-fixes';
import {penalLowerArticle} from './kitchen-handles.mjs?v=20261211-constructive-fixes';

const round=n=>Math.round(n*1000)/1000;
const intervals=fronts=>[...new Map(fronts.map(f=>[f.join('/'),f])).values()].sort((a,b)=>a[0]-b[0]);

export function penalReferences(items,exclude){
 const result=new Map(),core=globalThis.MF_FURNITURE_CORE;
 for(const it of items){
  const group=it.assistant_carcass,id=group?.group_id??it.item_id;
  if(id===exclude)continue;
  if(group){
   const type=group.spec.kitchenModel;
   if(!/^(base|wall)-/.test(type??'')||it.blank_axis!=='front')continue;
   const kind=type.startsWith('wall-')?'upper':it.item_id.endsWith('-face')&&/:drawer-/.test(it.item_id)?'drawer':'door';
   if(!result.has(id))result.set(id,{id,name:group.name,upper:[],drawer:[],door:[]});
   result.get(id)[kind].push([it.elevation_mm,it.elevation_mm+it.height]);
   continue;
  }
  if(!['base_cabinet','wall_cabinet'].includes(it.module_type)||!core?.PRODUCTION_MODELS[it.bazis_id])continue;
  const production=core.PRODUCTION_MODELS[it.bazis_id];
  const parts=core.productionParts(it,{production})??[];
  const ref={id,name:it.name,upper:[],drawer:[],door:[]};
  for(const p of parts.filter(p=>p.role==='front')){
   const y=(it.elevation_mm??0)+p.position.y,half=p.size.y/2;
   const kind=it.module_type==='wall_cabinet'?'upper':p.drawer_index!=null||it.layout==='drawers'?'drawer':'door';
   ref[kind].push([round(y-half),round(y+half)]);
  }
  result.set(id,ref);
 }
 return [...result.values()].map(ref=>({...ref,upper:intervals(ref.upper),drawer:intervals(ref.drawer),door:intervals(ref.door)}));
}

export function alignedPenalFields(fields,items,floor,exclude){
 const saved=fields.workshop?.alignment;
 if(fields.id!=='tall-appliance'||!saved)return fields;
 const {lower,upper,index}=saved,n=fields.workshop.drawers,gola=penalLowerArticle(fields)==='118124';
 const refs=penalReferences(items,exclude);
 const alignment={...(lower?{lower,index:index??0}:{}),...(upper?{upper}:{})};
 const workshop={...fields.workshop,alignment};
 let height=fields.height;
 if(lower){
  const ref=refs.find(r=>r.id===lower),fronts=n?ref?.drawer:ref?.door;
  const selected=n===2&&fronts?.length===2?fronts:n<2&&fronts?.[index??0]?[fronts[index??0]]:[];
  if(!selected.length)throw Error(n===2?'Выберите тумбу с двумя наружными шуфлядами для привязки фасадов.':'Выберите шкаф с подходящим фасадом для привязки.');
  alignment.lowerFaces=selected.map(([a,b])=>[round(a-floor),round(b-floor)]);
  const [first,second]=alignment.lowerFaces;
  if(second){
   const middle=(first[1]+second[0])/2,halfGap=gola?15:1.5;
   first[1]=round(middle-halfGap);second[0]=round(middle+halfGap);
  }
  if(first[0]<0||alignment.lowerFaces.some(([bottom,top])=>bottom>=top))
   throw Error('Для выравнивания выберите тумбу с фасадами подходящей высоты.');
  workshop.ovenLevel=alignment.lowerFaces.at(-1)[1]+appliancePenalLowerGap(gola);
 }
 if(upper){
  const top=Math.max(...(refs.find(r=>r.id===upper)?.upper??[]).map(([,y])=>y));
  if(!Number.isFinite(top))throw Error('Выберите навесной шкаф для привязки верха пенала.');
  alignment.upperTop=round(top-floor);
  height=Math.ceil(alignment.upperTop+1.5);
 }
 if(!lower&&!upper)delete workshop.alignment;
 return {...fields,height,workshop};
}

// Section looking at the cabinet from the side. The two rear panels
// end at the platforms, leaving the oven and microwave unobstructed.
export function penalSectionPicture(o,section){
 const canvas=document.createElement('canvas');canvas.width=230;canvas.height=148;canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d'),rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const board=o.upperBack==='board'||o.upperBack==='auto'&&o.upperVitrine;
 const middle=o.microwave?49:66,base=102,timber='#ae865a',accent='#17624d';
 rect(0,0,230,148,'#f3efe7');
 for(const y of [8,middle,base,135])rect(y===8||y===135?60:72,y,y===8||y===135?102:90,4,timber);
 if(o.microwave)rect(72,69,90,3,timber);
 for(const [y,h] of o.microwave?[[53,16],[72,30]]:[[70,32]]){
  rect(86,y+1,76,h-2,'#83908c');rect(158,y+1,8,h-2,'#394942');
 }
 rect(72,12,board?8:3,middle-12,section==='upperBack'?accent:timber);
 if(o.lowerBack)rect(72,106,3,29,section==='lowerBack'?accent:timber);
 const start=o.lowerBack?80:63;
 if(o.drawers)for(let i=0;i<o.drawers;i++){
  const h=28/o.drawers;rect(start,108+i*h,159-start,h-4,'#c7ae89');
 }
 rect(163,106,4,29,timber);rect(163,9,5,middle-6,o.upperVitrine?'#456761':timber);
 if(o.upperVitrine)rect(164,14,3,middle-16,'#cce8ec');
 const y=section==='lowerBack'?119:28,x=section==='upperVitrine'?165:72;
 c.strokeStyle=accent;c.lineWidth=2;c.strokeRect(x-7,y-12,19,24);
 return canvas;
}

export function penalPicture(drawers,microwave,gola,handles){
 const canvas=document.createElement('canvas');canvas.width=230;canvas.height=148;canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');ctx.fillStyle='#eeeae2';ctx.fillRect(0,0,230,148);
 ctx.fillStyle='#684f3a';ctx.fillRect(85,9,60,130);
 ctx.fillStyle='#d5bc9b';ctx.fillRect(87,11,56,microwave?39:55);
 const y=microwave?73:67;
 if(microwave){ctx.fillStyle='#435752';ctx.fillRect(87,52,56,19);ctx.fillStyle='#bbcbc5';ctx.fillRect(132,58,4,5);}
 ctx.fillStyle='#393e3d';ctx.fillRect(87,y,56,28);
 ctx.fillStyle='#b8c5c0';ctx.fillRect(93,y+6,44,2);
 ctx.fillStyle='#566761';ctx.fillRect(93,y+12,44,11);
 const count=Math.max(1,drawers),floor=135,from=y+30,space=(floor-from)/count;
 for(let i=0;i<count;i++){
  ctx.fillStyle='#d5bc9b';ctx.fillRect(87,from+i*space+(gola?3:1),56,space-(gola?4:2));
  if(handles){ctx.fillStyle='#50514a';ctx.fillRect(drawers?107:138,from+i*space+6,drawers?16:2,drawers?2:11);}
 }
 return canvas;
}
