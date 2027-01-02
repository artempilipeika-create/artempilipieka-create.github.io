import catalog from './kitchen-magic-corners.json' with {type:'json'};
import {rearClearance} from './panel-machining.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';

export const magicCorners=catalog;
export const magicSide=swing=>swing==='right'?'left':'right';
export const magicLabel=p=>'Магический угол '+p.series+' 900 · графит · арт. '+p.article;

// The outer edge of the left ICON return basket sweeps past the bottom
// hinge cup at 90°. The two AKS source files are not exact mirror images.
export function magicOpening(article,swing,hinge){
 return article==='112515'&&swing==='right'?(/^(?:79|78|99)/.test(hinge)?453:452):450;
}

// The AKS 450 datum starts at the inside face of the open side, not at the door edge.
export function magicLayout(s){
 const o=s.workshop,article=o?.magicCorner;
 if(!article)return null;
 const p=catalog[article],t=s.thickness,side=magicSide(s.front?.swing);
 if(!p?.sides||s.kitchenModel!=='base-corner'||!(s.kitchenStandard>=4)||o.sink||s.shelves||s.kitchenBasket||
    !['left','right'].includes(s.front?.swing)||t!==18||!Number.isFinite(o.blind))
  throw Error('Для магического угла нужна нижняя угловая тумба из плиты 18 мм без мойки и полок.');
 const clear=s.width-2*t,opening=s.width-o.blind-t,height=s.height-2*t,rear=rearClearance(s),depth=s.depth-rear;
 const hinge=s.front.hinges?.['door-'+s.front.swing]?.article;
 const required=magicOpening(article,s.front.swing,hinge);
 const missing=[['ширине внутри',clear,p.clearWidth],[required>450?'проёму с петлёй '+hinge:'проёму',opening,required],['глубине',depth,530],['высоте',height,650]]
  .filter(([,actual,min])=>actual<min).map(([label,actual,min])=>'по '+label+' '+(min-actual)+' мм ('+actual+' из '+min+' мм)');
 if(missing.length){
  const fit={width:Math.ceil(Math.max(s.width,p.clearWidth+2*t,o.blind+t+required)),depth:Math.max(s.depth,530+rear),height:Math.max(s.height,650+2*t)};
  const e=Error('Для '+p.series+' не хватает '+missing.join(', ')+'. '+(fit.width>1200?
   'Уменьшите глухую часть до '+(1200-t-required)+' мм или выберите другое наполнение.':'Увеличьте корпус или измените наполнение.'));
  if(fit.width<=1200)e.magicFit=fit;
  throw e;
 }
 const sign=side==='left'?-1:1;
 return {p,side,sign,opening,required,clear,height,depth,variant:p.sides[side],x:sign*clear/2};
}

// Opening sequence in the preview. The long pair must clear both the side and
// the adjoining 18 mm fascia before the transverse carriage can translate.
export const magicStages=[550,325,495];
export function magicOffset(role,sign,extension){
 const part=i=>Math.max(0,Math.min(1,extension*3-i))*magicStages[i];
 return {x:role==='base'?0:sign*part(1),z:role==='near'?part(0):role==='far'?part(2):0};
}
export function nativeMagicCorners(items){
 const ids=new Set(items.map(it=>it.item_id)),out=[];
 for(const it of items){
  const g=it.assistant_carcass;
  if(!g?.spec.workshop?.magicCorner||it.item_id!==g.group_id+':bottom')continue;
  const {p,side,x,variant,opening,required,depth,height,clear}=magicLayout(g.spec),rotation=it.rotation??0,at=localPoint(it,rotation);
  if(!['left','right','corner-filler','door-'+g.spec.front.swing].every(k=>ids.has(g.group_id+':'+k)))
   throw Error('Проверьте боковины, бленду и фасад для '+p.series+'.');
  out.push({name:magicLabel(p),article:p.article,wardrobe_fitting:variant.key,fitting_id:'magic-corner',
   source_file:variant.file,source_sha256:variant.sha,host_blank_id:it.item_id,joined_panel_id:g.group_id+':'+side,
   rotation,magic_corner:{side,opening,required,depth,height,clear},
   position:{...worldPoint({x:at.x+x,z:at.z+it.depth/2},rotation),y:it.elevation_mm+it.height}});
 }
 return out;
}
