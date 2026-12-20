import {frameCodes,frameInfo,framePlan} from './modus-frame.mjs';
import {sections} from './modus-frame-sections.mjs';
import {hingeCatalogue} from './wardrobe-hinge-layout.mjs';

export function framePicker(ui,box,code,change,leaf,withZ1=false){
 const options=frameCodes.map(id=>[id,'Modus '+id]);
 if(withZ1)options.unshift(['Z1','Z1 · алюминиевая рамка']);
 const area=document.createElement('fieldset');
 box.append(area);
 const picker=ui.select(area,'Профиль рамки',options,code,change);
 picker.dataset.modusFrame='';
 const def=frameInfo(code);
 if(!def)return;
 const {freeStile,grip,article}=def;
 const sku=grip?.sku??freeStile.sku;
 const content=document.createElement('div');
 content.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px';
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 const coords=sections[sku].flat();
 const xs=coords.filter((_,i)=>!(i%2)),ys=coords.filter((_,i)=>i%2);
 const bounds=axis=>[Math.min(...axis)-2,Math.max(...axis)-Math.min(...axis)+4];
 const [x,w]=bounds(xs),[y,h]=bounds(ys);
 svg.setAttribute('viewBox',[x,y,w,h].join(' '));
 svg.setAttribute('width',108);svg.setAttribute('height',86);
 svg.setAttribute('role','img');svg.setAttribute('aria-label','Сечение '+freeStile.sku);
 path.setAttribute('fill-rule','evenodd');path.setAttribute('fill','#233f36');
 path.setAttribute('d',sections[sku].map(loop=>'M'+loop.join(' ')+'Z').join(' '));
 svg.append(path);
 const img=document.createElement('img');img.src=hingeCatalogue[article].photo;
 img.alt='Петля Blum '+article;img.width=88;img.height=80;img.style.objectFit='contain';
 const desc=document.createElement('div');desc.style.flex='1 1 155px';
 let quantity='';
 try{
  const plan=framePlan(code,leaf.width,leaf.height);
  quantity=' × '+plan.count;
  desc.textContent='Стекло 4 мм · '+plan.glass.width+' × '+plan.glass.height+' мм. ';
 }catch{desc.textContent='Стекло 4 мм. ';}
 desc.textContent+='Blum '+article+quantity+' и прямая планка 175H3100. Створка до '+def.maxW+' × '+def.maxH+' мм.';
 const hint=document.createElement('small');
 hint.textContent='Накладная дверь на боковине 18 мм. '+(def.bias?'Стык 90°. ':'Запил 45°. ')+
  (['MZ 07','MZ 17'].includes(code)?'Зону склейки сделать непрозрачной. ':['MZ 10','MZ 12'].includes(code)?'Обработать торцы стекла и вклеить. ':'')+
  'Смета включает сборку и обработку под каждую петлю. Ориентировочные цены отмечены. В БАЗИС фасонная выборка и зенковка выполняются отдельно.';
 content.append(svg,img,desc);area.append(content,hint);
}
