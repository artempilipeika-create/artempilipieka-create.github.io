import frames from './modus-frames.json' with {type:'json'};

export const frameCodes=Object.keys(frames);
export const frameInfo=code=>Object.hasOwn(frames,code)?frames[code]:null;
export const frameSetting=code=>({modusFrame:code,article:frames[code].article,plate:'175H3100'});
const mm=n=>Math.round(n*1000)/1000;

// Outside lengths in mm. MF 60 uses square butt joints. Its glass and its
// two different stiles mirror together, while the top and bottom stay put.
export function framePlan(code,width,height,right=false,massKg){
 const def=frameInfo(code);
 if(!def)throw Error('Выберите профиль Modus.');
 const {maxW,maxH,minH,dx,dy,gx,gz,bias,start,end,hingeStile,freeStile,rail,grip}=def;
 if(!(width>=200&&width<=maxW&&height>=minH&&height<=maxH))
  throw Error(code+' · ширина створки 200–'+maxW+' мм, высота '+minH+'–'+maxH+' мм. Измените габариты или профиль.');
 const [a,b,l,r]=right?[end,start,freeStile,hingeStile]:[start,end,hingeStile,freeStile];
 const stileLength=mm(height-2*bias),railLength=mm(width-a-b);
 const bars=[
  {...l,length:stileLength,x:0,y:height-bias,u:0,v:-1,offset:a},
  {...r,length:stileLength,x:width,y:bias,u:0,v:1,offset:b},
  {...rail,length:railLength,x:a,y:0,u:1,v:0,offset:0},
  {...rail,length:railLength,x:width-b,y:height,u:-1,v:0,offset:0}
 ];
 const handle=grip?{...bars[right?0:1],...grip,length:250,y:height/2+(right?125:-125)}:null;
 const glass={width:mm(width-dx),height:mm(height-dy),x:right?dx-gx:gx,y:dy/2,z:gz};
 const volume=bars.reduce((sum,p)=>sum+p.area*p.length,(grip?.area??0)*250);
 const mass=Math.max(massKg??0,glass.width*glass.height*.00001+volume*.0000027);
 const count=2+[[750,6],[1500,12],[2000,17],[2500,22]].findIndex(([h,m])=>height<=h&&mass<=m);
 if(count<2)throw Error(code+' · масса створки превышает диапазон петель Blum.');
 return {def,bars,handle,glass,count,mass,angle:bias?90:45};
}

export function frameRows(it){
 const {bars,glass,angle}=framePlan(it.blank_front_frame,it.width,it.height);
 return [['Стекло',glass.height,glass.width,4,'Стекло 4 мм',''],
  ...bars.map((p,i)=>[(i<2?'Стойка ':'Перекладина ')+p.sku,p.length,p.width,p.depth,'Профиль Modus '+p.sku+', рез '+angle+'°',p.sku])];
}
globalThis.MF_MODUS_FRAME={frameRows};
