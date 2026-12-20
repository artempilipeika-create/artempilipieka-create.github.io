import {handleFor,handlePlan} from './modus-handle.mjs';
import {factoryInfo,factoryCodes,selection,optionsFor,glass} from './modus-options.mjs';
import frames from './modus-frames.json' with {type:'json'};

export const frameCodes=Object.keys(frames);
export const allFrameCodes=[...frameCodes,...factoryCodes];
export const frameInfo=code=>Object.hasOwn(frames,code)?frames[code]:factoryInfo(code);
export const frameSetting=(code,option,options)=>{
 const {article,mount}=selection(code,option,options);
 if(factoryInfo(code))return {modusFrame:code,article,...(options?{modusOptions:options}:{})};
 return {modusFrame:code,...(option?{modusHandle:option}:{}),...(options?{modusOptions:options}:{}),
  ...(mount==='inner'?{central:true}:{}),article,plate:'175H3100'};
};
const mm=n=>Math.round(n*1000)/1000;

// Outside lengths in mm. MF 60 uses square butt joints. Its glass and its
// two different stiles mirror together, while the top and bottom stay put.
export function framePlan(code,width,height,right=false,massKg,option){
 const def=frameInfo(code);
 if(!def)throw Error('Выберите профиль Modus.');
 const {maxW,maxH,minH,dx,dy,gx,gz,bias,start,end,hingeStile,freeStile,rail,grip}=def;
 if(!(width>=(def.minW??200)&&width<=maxW&&height>=minH&&height<=maxH))
  throw Error(code+' · ширина створки '+(def.minW??200)+'–'+maxW+' мм, высота '+minH+'–'+maxH+' мм. Измените габариты или профиль.');
 const [a,b,l,r]=right?[end,start,freeStile,hingeStile]:[start,end,hingeStile,freeStile];
 const stileLength=mm(height-2*bias),railLength=mm(width-a-b);
 const bars=[
  {...l,length:stileLength,x:0,y:height-bias,u:0,v:-1,offset:a},
  {...r,length:stileLength,x:width,y:bias,u:0,v:1,offset:b},
  {...rail,length:railLength,x:a,y:0,u:1,v:0,offset:0},
  {...rail,length:railLength,x:width-b,y:height,u:-1,v:0,offset:0}
 ];
 const glass={width:mm(width-dx),height:mm(height-dy),x:right?dx-gx:gx,y:dy/2,z:gz};
 const {panes,rails,pull,center}=handlePlan(code,width,height,right,glass,def.depth,option);
 const handle=grip?{...bars[right?0:1],...grip,length:250,y:center+(right?125:-125)}:null;
 const volume=[...bars,...rails].reduce((sum,p)=>sum+p.area*p.length,(grip?.area??0)*250);
 const mass=Math.max(massKg??0,glass.width*panes.reduce((sum,p)=>sum+p.height,0)*.00001+volume*.0000027);
 if(def.limitKg&&mass>def.limitKg)throw Error(code+' · масса створки превышает '+def.limitKg+' кг.');
 const count=def.factory?(code==='MF 70'?Math.max(2,Math.ceil(height/750)):2):2+[[750,6],[1500,12],[2000,17],[2500,22]].findIndex(([h,m])=>height<=h&&mass<=m);
 if(count<2)throw Error(code+' · масса створки превышает диапазон петель Blum.');
 return {def,bars,handle,glass,panes,rails,pull,count,mass,angle:bias?90:45};
}

export function frameRows(it){
 const {bars,panes,rails,angle}=framePlan(it.blank_front_frame,it.width,it.height,false,null,handleFor(it));
 const selected=optionsFor(it),suffix=selected.finish;
 return [...panes.map((p,i)=>[panes.length>1?'Стекло '+(i+1)+' снизу':'Стекло',p.height,p.width,4,selected.glass[i]==='clear'?'Стекло 4 мм':glass[selected.glass[i]][0]+' 4 мм','']),
  ...rails.map(p=>[p.sku==='MZS 01'?'Разделитель':'Накладка',p.length,p.width,p.depth,'Профиль Modus '+p.sku+' · '+suffix+', рез 90°',p.sku]),
  ...bars.map((p,i)=>[(i<2?'Стойка ':'Перекладина ')+p.sku,p.length,p.width,p.depth,'Профиль Modus '+p.sku+' · '+suffix+', рез '+angle+'°',p.sku])];
}
globalThis.MF_MODUS_FRAME={frameRows};
