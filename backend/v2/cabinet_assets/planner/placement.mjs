import {bounds,elevation,tier,rotateXZ,placementError,dimensionError,kitchenSettings,kitchenGroup,isTallModule,tallRearExtension,cabinetFrontExtension,alignTallFront,cornerSpec,cornerReturnPlacement,roomObstacles} from './furniture-core.mjs';
import {connectedReturn} from './corner-layout.mjs';
const rounded=it=>{const scale=isTallModule(it)||it.assemblyWallOffset!=null?4:2;return {...it,x:Math.round(it.x*scale)/scale,z:Math.round(it.z*scale)/scale,elevation_mm:Math.round(it.elevation_mm)};};
const wallOffsetFor=(it,options)=>it.assemblyWallOffset??kitchenSettings(it)?.rearServiceGapMm??(isTallModule(it)?tallRearExtension(it):(Number(options.wallOffset)||0));
function fitTallBesideLower(it,items,room){
  if(!isTallModule(it))return it;
  const local=rotateXZ(it.x,it.z,-(it.rotation||0)),span=(it.rotation||0)%180?room.width:room.depth;
  const lower=items.find(other=>{
    if(other.item_id===it.item_id||kitchenGroup(other)!=='lower'||other.rotation!==it.rotation)return false;
    const k=kitchenSettings(other);if(!k)return false;
    const p=rotateXZ(other.x,other.z,-(it.rotation||0));
    return Math.abs(Math.abs(p.x-local.x)-(other.width+it.width)/2)<.6&&
      Math.abs(p.z-other.depth/2-k.rearServiceGapMm+span/2)<.6&&Math.abs(local.z-p.z)<Math.max(it.depth,other.depth);
  });
  return lower?alignTallFront(it,lower,room):it;
}
const assemblyModel=it=>it.assistant_carcass?.spec.kitchenModel;
const wallTier=it=>assemblyModel(it)?.startsWith('wall-')||tier(it)==='wall';
// An assembly footprint already includes the closed front. Native catalogue
// cabinets measure depth to the sides, so add their known front projection.
const frontExtension=it=>it.assemblyWallOffset!=null?0:cabinetFrontExtension(it);
function rowDatum(it){
 if(assemblyModel(it)?.startsWith('base-'))return it.assemblyWallOffset;
 return kitchenSettings(it)?.rearServiceGapMm;
}
function neighbourDepth(it,other,cross,line){
 const sign=rotateXZ(0,1,it.rotation)[cross],a=rowDatum(it),b=rowDatum(other);
 if(a!=null&&b!=null)return other[cross]+sign*((it.depth-other.depth)/2+a-b);
 const delta=line==='back'?(it.depth-other.depth)/2:(other.depth-it.depth)/2+frontExtension(other)-frontExtension(it);
 return other[cross]+sign*delta;
}
const verticalPeers=(a,b,room)=>{
  const aw=wallTier(a),bw=wallTier(b);if(aw!==bw)return false;
  const ay=elevation(a,room),by=elevation(b,room);
  return Math.abs(ay-by)<180||(aw&&Math.abs((ay+a.height)-(by+b.height))<180);
};
function cornerAgainstMate(raw,other,side){
  const rotation=((other.rotation||0)+(side==='right'?270:90))%360;
  const offset=cornerReturnPlacement({...raw,x:0,z:0,rotation},other);
  return offset&&{...raw,x:other.x-offset.x,z:other.z-offset.z,rotation};
}
function snapCorner(raw,items,room,options,previous,threshold){
  const moving=cornerSpec(raw);
  let best;
  for(const other of items){
    if(other.item_id===raw.item_id||!verticalPeers(raw,other,room))continue;
    let corner=other,target;
    if(moving){
      target=cornerAgainstMate(raw,other,moving.side);
      if(!target)continue;
      corner=target;
    }else target=cornerReturnPlacement(other,raw);
    if(!target||options.autoRotate===false&&raw.rotation!==target.rotation)continue;
    const spec=moving??cornerSpec(corner),held=previous.corner===other.item_id;
    const distance=Math.hypot(raw.x-target.x,raw.z-target.z);
    if(distance>threshold*(held||spec.side_clearance_mm==null?1.65:1))continue;
    if(best&&(best.held&&!held||best.held===held&&best.distance<=distance))continue;
    if(placementError(target,items,room))continue;
    best={target,other,corner,spec,distance,held};
  }
  if(!best)return null;
  const {target,other,corner,spec}=best,axis=corner.rotation%180?'x':'z';
  const d=corner.assistant_carcass?.spec.depth??corner.depth;
  const face=d/2+spec.front_extension_mm-(corner.assemblyCenter?.z??0);
  const text=spec.front_reveal_mm!=null?'Стык 90° · выступ ФП от соседнего фасада '+spec.front_reveal_mm+' мм':spec.side_clearance_mm==null?'Угловой стык 90° · по бленде':'Стык 90° · от ФП до боковины '+spec.side_clearance_mm+' мм';
  return {item:rounded(target),anchors:{corner:other.item_id},error:dimensionError(target),
    guides:[{axis,value:corner[axis]+rotateXZ(0,face,corner.rotation)[axis],text}]};
}
/** A drag retains anchors, not mutations of the saved model. Release radius > capture. */
export function snapItem(raw,items,room,options={},previous={}){
  let it={...raw,elevation_mm:elevation(raw,room)};
  const threshold=Math.max(12,Math.min(100,options.threshold??45));
  const anchors={},guides=[];
  if(options.enabled===false)return{item:rounded(it),anchors,error:placementError(it,items,room),guides};
  const joint=snapCorner(it,items,room,options,previous,threshold);
  if(joint)return joint;
  const walls=[{r:0,axis:'z',edge:-room.depth/2,sign:1},{r:90,axis:'x',edge:room.width/2,sign:-1},
    {r:180,axis:'z',edge:room.depth/2,sign:-1},{r:270,axis:'x',edge:-room.width/2,sign:1}];
  for(const o of roomObstacles(room).filter(o=>['shaft','column'].includes(o.kind))){
    if(it.elevation_mm>=o.maxY-.5||it.elevation_mm+it.height<=o.minY+.5)continue;
    for(const face of [{r:0,axis:'z',edge:o.maxZ,sign:1,min:o.minX,max:o.maxX},{r:180,axis:'z',edge:o.minZ,sign:-1,min:o.minX,max:o.maxX},{r:90,axis:'x',edge:o.minX,sign:-1,min:o.minZ,max:o.maxZ},{r:270,axis:'x',edge:o.maxX,sign:1,min:o.minZ,max:o.maxZ}]){
      const along=it[face.axis==='x'?'z':'x'];if(along+it.width/2>face.min&&along-it.width/2<face.max)walls.push({...face,id:o.id+':'+face.r,name:o.name});
    }
  }
  const kitchen=kitchenSettings(it),wallOffset=wallOffsetFor(it,options);
  const candidates=[];
  for(const wall of walls){
    const position=wall.edge+wall.sign*(it.depth/2+wallOffset);
    const distance=Math.abs(it[wall.axis]-position);
    const limit=previous.wall===wall.r&&(!wall.id||previous.boundary===wall.id)?threshold*1.65:threshold;
    if(distance<limit&&(options.autoRotate!==false||it.rotation===wall.r))candidates.push({wall,position,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  if(candidates.length){
    const {wall,position}=candidates[0];it.rotation=wall.r;it[wall.axis]=position;
    anchors.wall=wall.r;anchors[wall.axis]=position;
    if(wall.id)anchors.boundary=wall.id;
    guides.push({axis:wall.axis,value:wall.edge,text:wall.id?'К выступу · '+wall.name+' · отступ '+wallOffset+' мм':kitchen?'К стене · задний край столешницы · зазор '+wallOffset+' мм':'К стене · отступ '+wallOffset+' мм'});
  }
  if(cornerSpec(it)){
    const along=rotateXZ(1,0,it.rotation||0),sideAxis=along.x?'x':'z',span=along.x?room.width:room.depth;
    const sign=cornerSpec(it).side==='right'?-1:1,side=sign*(-span/2+it.width/2)*along[sideAxis];
    if(Math.abs(it[sideAxis]-side)<threshold){it[sideAxis]=side;anchors[sideAxis]=side;guides.push({axis:sideAxis,value:side-sign*it.width/2*along[sideAxis],text:'Угловой корпус · стык 90°'});}
  }
  const b=bounds(it,room,false),axis=it.rotation===90||it.rotation===270?'z':'x',cross=axis==='x'?'z':'x';
  const min=axis==='x'?'minX':'minZ',max=axis==='x'?'maxX':'maxZ';
  const peers=items.filter(x=>x.item_id!==it.item_id&&x.rotation===it.rotation&&verticalPeers(it,x,room));
  const choices=[],line=options.alignment==='back'?'back':'front';
  for(const other of peers){
    const ob=bounds(other,room,false),half=(b[max]-b[min])/2;
    const aligned=neighbourDepth(it,other,cross,line),depthDistance=Math.abs(it[cross]-aligned);
    for(const value of [ob[min]-half,ob[max]+half]){
      const held=previous.neighbour===other.item_id&&previous[axis]===value;
      const limit=threshold*(held?1.65:1),distance=Math.abs(it[axis]-value);
      const nearRow=depthDistance<=limit*2;
      if(distance>limit||Math.abs(it[cross]-other[cross])>=Math.max(it.depth,other.depth)+threshold)continue;
      if(!nearRow&&(assemblyModel(it)||assemblyModel(other)))continue;
      choices.push({value,other,ob,aligned,nearRow,held,distance,depthDistance});
    }
  }
  choices.sort((a,b)=>Number(b.nearRow)-Number(a.nearRow)||Number(b.held)-Number(a.held)||
    a.distance-b.distance||a.depthDistance-b.depthDistance);
  for(const choice of choices){
    const {value,other,ob,aligned,nearRow}=choice;
    const alignedDepth=anchors[cross]===undefined&&nearRow;
    const target={...it,[axis]:value,...(alignedDepth?{[cross]:aligned}:{})};
    if(placementError(target,items,room))continue;
    it=target;anchors[axis]=value;anchors.neighbour=other.item_id;
    guides.push({axis,value:value<other[axis]?ob[min]:ob[max],text:'Стык боковин · 0 мм'});
    if(alignedDepth){
      anchors[cross]=aligned;
      const sign=rotateXZ(0,1,it.rotation)[cross],a=rowDatum(it),back=a!=null&&rowDatum(other)!=null;
      const offset=back?-it.depth/2-a:line==='back'?-it.depth/2:it.depth/2+frontExtension(it);
      guides.push({axis:cross,value:aligned+sign*offset,text:back?'Задний край столешницы':line==='front'?'Линия фасадов':'Линия задних стенок'});
    }
    break;
  }
  if(options.fitTallFront!==false){const fitted=fitTallBesideLower(it,items,room);if(fitted!==it){it=fitted;anchors[cross]=it[cross];guides.push({axis:cross,value:it[cross]+rotateXZ(0,1,it.rotation)[cross]*(it.depth/2+cabinetFrontExtension(it)),text:'Пенал: фасады в линию · у стены 0 мм'});}}
  if(wallTier(it)&&options.allowElevation!==false){
    const ys=[...new Set([options.upperRow??1500,...peers.map(x=>elevation(x,room))])];
    ys.sort((a,b)=>Math.abs(a-it.elevation_mm)-Math.abs(b-it.elevation_mm));
    if(ys.length&&Math.abs(ys[0]-it.elevation_mm)<(previous.y===ys[0]?threshold*1.65:threshold)){
      it.elevation_mm=ys[0];anchors.y=ys[0];guides.push({axis:'y',value:ys[0],text:'Навеска · '+ys[0]+' мм'});
    }
  }
  it=rounded(it);
  return{item:it,anchors,error:dimensionError(it)||placementError(it,items,room),guides};
}
/** Click/duplicate placement never silently moves an existing cabinet. */
export function findSpace(draft,items,room,selected,options={}){
  const initial={...draft,elevation_mm:elevation(draft,room)};
  const starts=[],clearance=wallOffsetFor(initial,options);
  // A row at right angles may have been installed first. Reuse its end only
  // when the inverse joint puts the new corner flush against both walls.
  if(assemblyModel(initial)==='wall-corner'&&initial.assistant_carcass.spec.workshop?.cornerFinish==='vmud'){
    const side=cornerSpec(initial).side;
    for(const peer of new Set([selected,...items])){
      if(!peer||Math.abs(elevation(initial,room)-elevation(peer,room))>.6)continue;
      const p=cornerAgainstMate(initial,peer,side);
      if(!p)continue;
      const at=rotateXZ(p.x,p.z,-p.rotation);
      const span=p.rotation%180?room.depth:room.width,cross=p.rotation%180?room.width:room.depth;
      if(Math.abs(at.z+(cross-p.depth)/2)<.6&&Math.abs(at.x+(side==='left'?1:-1)*(span-p.width)/2)<.6)starts.push(p);
    }
  }
  if(selected){
    const turned=cornerReturnPlacement(selected,initial);
    if(turned)starts.push(turned);
    else if(assemblyModel(initial)?.startsWith('base-')){
      const arm=connectedReturn(selected,items,room);
      if(arm){
        const {direction}=arm,rotation=selected.rotation||0;
        const along=it=>direction*rotateXZ(it.x,it.z,-rotation).x+it.width/2;
        const last=arm.members.reduce((a,b)=>along(a)>along(b)?a:b);
        const delta=rotateXZ(direction*(last.width+initial.width)/2,0,rotation);
        const cand={...initial,rotation,x:last.x+delta.x,z:last.z+delta.z},cross=rotation%180?'x':'z';
        cand[cross]=neighbourDepth(cand,last,cross,'back');starts.push(cand);
      }
    }
  }
  // Click placement follows a deterministic local left-to-right row. The first
  // cabinet starts at the left room boundary; later cabinets extend that row to
  // the right. "Left/right" is local to the cabinet front, so side walls work too.
  const rotations=[selected?.rotation??0,0].filter((r,i,a)=>a.indexOf(r)===i);
  for(const r of rotations){
    const along=rotateXZ(1,0,r),front=rotateXZ(0,1,r);
    const alongSpan=r%180===0?room.width:room.depth,frontSpan=r%180===0?room.depth:room.width;
    const v=-frontSpan/2+initial.depth/2+clearance;
    const rowPeers=items.filter(peer=>{
      if(peer.rotation!==r||!verticalPeers(initial,peer,room))return false;
      const peerV=peer.x*front.x+peer.z*front.z;
      const peerClearance=wallOffsetFor(peer,options);
      const expected=-frontSpan/2+peer.depth/2+peerClearance;
      return Math.abs(peerV-expected)<2;
    });
    const firstU=(cornerSpec(initial)?.side==='right'?-1:1)*(-alongSpan/2+initial.width/2);
    const make=u=>({...initial,rotation:r,x:along.x*u+front.x*v,z:along.z*u+front.z*v});
    starts.push(make(firstU));
    if(rowPeers.length){
      const right=Math.max(...rowPeers.map(peer=>peer.x*along.x+peer.z*along.z+peer.width/2));
      starts.push(make(right+initial.width/2));
    }
  }
  const peers=[selected,...items].filter((x,i,a)=>x&&a.indexOf(x)===i&&verticalPeers(initial,x,room));
  for(const peer of peers){
    const r=peer.rotation||0,axis=r===90||r===270?'z':'x',cross=axis==='x'?'z':'x';
    for(const sign of[1,-1]){
      const p={...initial,rotation:r,x:peer.x,z:peer.z};
      p[axis]+=sign*(peer.width+p.width)/2;
      p[cross]=neighbourDepth(p,peer,cross,'front');
      starts.push(p);
    }
  }
  for(const p of starts){const fitted=fitTallBesideLower(p,items,room);if(!dimensionError(fitted)&&!placementError(fitted,items,room))return rounded(fitted);}
  // A bounded grid search is used only for click placement, never in pointermove.
  for(const r of[0,90,180,270]){
    const sample={...initial,rotation:r};const b=bounds(sample,room);const ww=b.maxX-b.minX,dd=b.maxZ-b.minZ;
    for(let z=-room.depth/2+dd/2+clearance;z<=room.depth/2-dd/2;z+=Math.max(100,Math.min(dd,300)))
      for(let x=-room.width/2+ww/2;x<=room.width/2-ww/2;x+=Math.max(100,Math.min(ww,300))){
        const p={...sample,x,z};if(!placementError(p,items,room))return rounded(p);
      }
  }
  return null;
}
export function conflictList(items,room){return items.map(it=>({id:it.item_id,error:placementError(it,items,room)})).filter(x=>x.error);}
