import {PROPS} from './interior-catalog.mjs';

// Input is a read-only survey of the current scene. Dimensions are mm,
// y is the support plane, +z the front. Angles follow the planner's yaw.
export function offset(s,x,z){
  const a=(s.angle||0)*Math.PI/180,c=Math.cos(a),q=Math.sin(a);
  return {x:s.x+c*x-q*z,z:s.z+q*x+c*z};
}
export function footprint(p,margin=0){
  const a=(p.angle||0)*Math.PI/180,c=Math.abs(Math.cos(a)),q=Math.abs(Math.sin(a));
  const w=(p.w*c+p.d*q)/2+margin,d=(p.d*c+p.w*q)/2+margin;
  return {minX:p.x-w,maxX:p.x+w,minZ:p.z-d,maxZ:p.z+d,minY:p.y,maxY:p.y+p.h};
}
export function overlap(a,b){
  return a.minX<b.maxX-.01&&a.maxX>b.minX+.01&&a.minZ<b.maxZ-.01&&a.maxZ>b.minZ+.01&&a.minY<b.maxY-.01&&a.maxY>b.minY+.01;
}
function inside(b,room){
  return b.minX>=-room.width/2&&b.maxX<=room.width/2&&b.minZ>=-room.depth/2&&b.maxZ<=room.depth/2&&
    b.minY>=0&&b.maxY<=(room.height||3000);
}
function rotate(a,n){return a.slice(n%a.length).concat(a.slice(0,n%a.length));}
export function arrangeInterior({room,surfaces=[],obstacles=[]}){
  const result=[],occupied=[],used=new Set();
  function place(s,candidates,x=0,z=0,{floor=false,hang=false,yaw=0,margin=12}={}){
    if(result.length>=48)return false;
    for(const id of candidates){
      const {w,h,d}=PROPS[id];
      if(!floor&&(2*Math.abs(x)+w+margin>s.w||2*Math.abs(z)+d+margin>s.d||h>s.clear))continue;
      const p={id,w,h,d,...offset(s,x,z),y:floor?0:hang?s.y-h:s.y,angle:(s.angle||0)+yaw,
        support:s.kind,owner:s.owner};
      const box=footprint(p,margin/2);
      if(!inside(box,room)||occupied.some(b=>overlap(box,b))||
          obstacles.some(b=>(!s.inner||b.ignore!==s.inner)&&overlap(box,b)))continue;
      if(floor){
        const clearance=footprint({...p,h:Math.max(h,1100)},110);
        if(!inside(clearance,room)||obstacles.some(b=>overlap(clearance,b)))continue;
      }
      result.push(p);occupied.push(box);used.add(id);return true;
    }
    return false;
  }
  let onTop=0,glass=0,pile=0,garment=0,seats=0;
  // Actual fixtures, overhead cupboards and other props reserve their footprint.
  for(const s of surfaces.filter(s=>s.kind==='counter')){
    if(onTop>=6)break;
    const slots=Math.min(5,Math.max(1,Math.floor(s.w/525)));
    const menu=['espresso','plant','kettle','boards','jars','coffee','toaster','multicooker','mixer','mugs'];
    for(let i=0;i<slots&&onTop<6;i++){
      const n=i%2?slots-1-Math.floor(i/2):i/2;
      const x=(n+.5)*s.w/slots-s.w/2;
      const list=menu.filter(id=>!used.has(id));
      for(const dx of [0,80,-80]){
        if(place(s,list,x+dx,-Math.max(0,Math.min(70,(s.d-430)/2)),{margin:42})){onTop++;break;}
      }
    }
    // Only the free back side of a genuine island can take stools.
    if(s.island&&s.w>=960&&s.y>=820&&s.y<=1150){
      const count=Math.min(3,Math.floor(s.w/580));
      for(let i=0;i<count&&seats<3;i++)
        if(place(s,['bar'],(i-(count-1)/2)*600,-s.d/2-360,{floor:true,margin:65}))seats++;
    }
  }
  for(const s of surfaces.filter(s=>s.kind==='rail')){
    const count=Math.min(6,Math.floor((s.w-42)/150));
    for(let i=0;i<count;i++){
      const set=rotate(['coat','shirt','jacket','blouse','trousers'],garment++);
      place(s,set,(i-(count-1)/2)*153,0,{hang:true,margin:8});
    }
  }
  for(const s of surfaces){
    if(s.kind==='rack')place(s,s.upper?['glasses','mugs','bowls']:['dryplates','plates']);
    if(s.kind==='glass'){
      const set=rotate(['glasses','mugs','plates','bowls','jars'],glass++);
      if(s.w>515){place(s,set,-s.w*.24);place(s,rotate(set,1),s.w*.24);}
      else place(s,set);
    }
    if(s.kind==='shelf'){
      const set=s.y<390?rotate(['sneakers','boots'],pile++):rotate(['sweaters','jeans','tees'],pile++);
      if(s.w>=650){place(s,set,-s.w*.24);place(s,rotate(set,1),s.w*.24);}
      else place(s,set);
    }
    if(s.kind==='top'){
      const x=Math.max(0,s.w/2-200);
      place(s,['lamp','vase','plant'],-x);
      if(s.w>730)place(s,['flowers','plant','vase'],x);
    }
    if(s.kind==='desk'){
      place(s,['lamp','plant'],Math.max(0,s.w/2-185),-45);
      place(s,['chair'],0,s.d/2+420,{floor:true,yaw:180});
    }
  }
  return result;
}
