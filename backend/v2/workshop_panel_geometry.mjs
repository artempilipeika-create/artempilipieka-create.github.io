import {boardProfileCuts,cornerFaceStep,cornerStepOutline,golaOutline,horizontalProfileCuts,gripShelfOutline}
  from './cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {workshopOpening} from './cabinet_assets/planner/panel-openings.mjs';

const axes={side:['z','y'],horizontal:['z','x'],front:['x','y'],back:['y','x']};
const tolerance=.02;
const equal=(a,b)=>Math.abs(a-b)<tolerance;
const line=(a,b)=>({line:[...a,...b]});
const first=segment=>(segment.arc||segment.line).slice(0,2);
const last=segment=>(segment.arc||segment.line).slice(-2);
const same=(a,b)=>equal(a[0],b[0])&&equal(a[1],b[1]);
const polyline=points=>points.slice(1).map((b,i)=>line(points[i],b));
const polygon=points=>polyline([...points,points[0]]);
const rectangle=(left,bottom,right,top)=>polygon([[left,bottom],[right,bottom],[right,top],[left,top]]);

function golaCut(path,width,kind,radii=[]){
  if(!path.length)return null;
  const a=first(path[0]),b=last(path.at(-1)),low=Math.min(a[1],b[1]),high=Math.max(a[1],b[1]);
  const left=Math.min(...path.flatMap(segment=>(segment.arc||segment.line).filter((_,i)=>i%2===0)));
  if(width-left<tolerance||high-low<tolerance)return null;
  const close=[[width,b[1]],[width,a[1]],a],outline=[...path];
  let from=b;
  for(const to of close){
    if(!same(from,to))outline.push(line(from,to));
    from=to;
  }
  return {kind:'gola',profile:kind,bounds:[left,low,width,high],outline,radii};
}

function arcs(path){
  return path.filter(segment=>segment.arc).map(segment=>{
    const [x,y,a,b,u,v]=segment.arc;
    const cross=Math.abs((a-x)*(v-y)-(b-y)*(u-x));
    const r=Math.hypot(a-x,b-y)*Math.hypot(u-a,v-b)*Math.hypot(u-x,v-y)/(2*cross);
    return {radius:Math.round(r*1e4)/1e4,at:[a,b]};
  });
}

export function blankWorkshop(item,items){
  const axis=item.blank_axis;
  const width=item.blank_width_mm,length=item.blank_length_mm;
  const shape={axis,width,length,hand:null,outline:[],through:[]};
  if(!axes[axis]||!(width>0&&length>0))return shape;
  const group=item.assistant_carcass?.group_id;
  const key=group?item.item_id.slice(group.length+1):null;
  if(axis==='side'){
    shape.hand=key==='left'?'left':key==='right'?'right':null;
    const cuts=boardProfileCuts(item,items);
    if(cuts.length){
      shape.outline=golaOutline(width,length,cuts);
      shape.through=cuts.map(cut=>{
        const path=golaOutline(width,length,[cut]).filter(segment=>segment.edge===-1);
        return golaCut(path,width,cut.kind==='S'?'C':'L',arcs(path));
      }).filter(Boolean);
    }
  }else if(axis==='horizontal'){
    const cuts=horizontalProfileCuts(item,items);
    if(cuts.length){
      shape.outline=gripShelfOutline(width,length,cuts);
      shape.through=cuts.map(({a,b,depth})=>{
        const bounds=[width-depth,a,width,b];
        return {kind:'gola-relief',bounds,outline:rectangle(...bounds)};
      });
    }
  }else if(axis==='front'){
    const step=cornerFaceStep(item,items);
    if(step){
      const bounds=step.side==='left'?[0,length-step.height,step.width,length]:
        [width-step.width,length-step.height,width,length];
      shape.outline=polygon(cornerStepOutline(width,length,step));
      shape.through=[{kind:'corner',bounds,outline:rectangle(...bounds)}];
    }
  }
  for(const op of item.blank_cutouts??[])shape.through.push(workshopOpening(op,width,length));
  if(item.blank_vent){
    // u and v use the same origin as the BAZIS panel contour, including
    // the inverted first axis on a back panel. Preserve the exact radius.
    const {u,v,diameter}=item.blank_vent,r=diameter/2;
    shape.through.push({kind:'vent',u,v,diameter,bounds:[u-r,v-r,u+r,v+r],
      outline:[{arc:[u-r,v,u,v-r,u+r,v]},{arc:[u+r,v,u,v+r,u-r,v]}]});
  }
  return shape;
}

function capturedRadii(points,left,low,high){
  return [low+5,high-5].flatMap((cy,i)=>{
    const cx=left+5, sample=points.filter(([x,y])=>x>left+tolerance&&x<cx-tolerance&&
      (i===0?y>low+tolerance&&y<cy-tolerance:y>cy+tolerance&&y<high-tolerance));
    if(sample.length<3||sample.some(([x,y])=>!equal(Math.hypot(x-cx,y-cy),5)))return [];
    return [{radius:5,at:sample[Math.floor(sample.length/2)]}];
  });
}

function capturedGola(points,width,length){
  const outer=(a,b)=>[0,width].some(x=>equal(a[0],x)&&equal(b[0],x))||
    [0,length].some(y=>equal(a[1],y)&&equal(b[1],y));
  const start=points.findIndex((a,i)=>outer(a,points[(i+1)%points.length]));
  if(start<0)return [];
  const cuts=[];
  let chain=[];
  for(let n=1;n<=points.length;n++){
    const a=points[(start+n)%points.length],b=points[(start+n+1)%points.length];
    if(!outer(a,b)){
      if(!chain.length)chain.push(a);
      chain.push(b);
      continue;
    }
    if(chain.length>1){
      const begin=chain[0],end=chain.at(-1),atFront=p=>equal(p[0],width),atEnd=p=>equal(p[1],0)||equal(p[1],length);
      if(begin[1]>end[1])chain.reverse();
      const low=chain[0][1],high=chain.at(-1)[1];
      const left=Math.min(...chain.map(p=>p[0]));
      const standard=[57,73,74].find(value=>equal(high-low,value));
      if(standard&&left>tolerance&&width-left<=80&&
         (atFront(begin)&&atFront(end)||atFront(begin)&&atEnd(end)||atFront(end)&&atEnd(begin))){
        const radii=capturedRadii(chain,left,low,high);
        if(radii.length===(standard===57?1:2))cuts.push(golaCut(polyline(chain),width,standard===57?'L':'C',radii));
      }
    }
    chain=[];
  }
  return cuts.filter(Boolean);
}

export function pinnedWorkshop(p,profileSource){
  const axis=p.machining_axis||{x:'side',y:'horizontal',z:'front'}[p.orientation?.thickness_axis];
  if(!axes[axis]||!p.size)return null;
  const [x,y]=axes[axis],[width,length]=[p.size[x],p.size[y]];
  const hand=axis==='side'?(/(?:^left$|-L$|-left$)/i.test(p.key)?'left':/(?:^right$|-P$|-R$|-right$)/i.test(p.key)?'right':null):null;
  const shape={axis,width,length,hand,outline:[],through:[]};
  const holes=p.native_polygon?.holes??[];
  const points=axis==='side'&&p.contour_yz?.length>4?p.contour_yz.map(([y,z])=>[z,y]):
    p.native_polygon?.front?.map(q=>[q['xyz'.indexOf(x)],q['xyz'.indexOf(y)]]);
  if(!points?.length||(points.length<5&&!holes.length)||points.some(p=>!p.every(Number.isFinite)))return shape;
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),minX=Math.min(...xs),minY=Math.min(...ys);
  if(!equal(Math.max(...xs)-minX,width)||!equal(Math.max(...ys)-minY,length))return shape;
  const local=points.map(([x,y])=>[x-minX,y-minY]);
  shape.outline=polygon(same(local[0],local.at(-1))?local.slice(0,-1):local);
  if(hand&&profileSource)shape.through=capturedGola(local,width,length);
  for(const hole of holes){
    const ring=hole.front.map(q=>[q['xyz'.indexOf(x)]-minX,q['xyz'.indexOf(y)]-minY]);
    const hx=ring.map(q=>q[0]),hy=ring.map(q=>q[1]);
    shape.through.push({kind:'native-opening',bounds:[Math.min(...hx),Math.min(...hy),Math.max(...hx),Math.max(...hy)],outline:polygon(ring)});
  }
  return shape;
}
