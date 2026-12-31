import * as THREE from './vendor/three.module.js';
import {panelRods} from './wardrobe-rod-mesh.mjs';
import {cabinetKit,SLIDING_RESERVE} from './modus-ms161.mjs';
import {featureBox} from './room-plan.mjs';
import {footprint,offset,overlap} from './interior-layout.mjs';

const mm=n=>Math.round(n*1e4)/10;
function objectBox(m){
  // Furniture can be rebuilt or moved between frames. Include its current parent pose.
  m.updateWorldMatrix(true,false);
  const b=new THREE.Box3().setFromObject(m);
  if(b.isEmpty())return null;
  return {minX:mm(b.min.x),maxX:mm(b.max.x),minY:mm(b.min.y),maxY:mm(b.max.y),minZ:mm(b.min.z),maxZ:mm(b.max.z)};
}
function support(s,kind,x,y,z,w,d,extra={}){
  return {...offset(s,x,z),kind,y:s.y+y,w,d,owner:s.owner,angle:s.angle,...extra};
}
function rail(s,r,y,clear){
  const depth=2*Math.min(r.z-r.rear,r.rear+r.usableDepth-r.z)-22;
  return support(s,'rail',r.left+r.width/2,y,r.z,r.width-28,depth,{clear});
}
function scanCounters(scene,surfaces,obstacles){
  for(const g of scene.dressing?.children||[]){
    if(g.userData.role==='worktop-fixture'){
      const box=objectBox(g);
      if(box)obstacles.push({...box,minX:box.minX-70,maxX:box.maxX+70,minZ:box.minZ-65,maxZ:box.maxZ+65,maxY:box.maxY+440});
      continue;
    }
    if(!g.visible)continue;
    for(const m of g.children){
      if(!m.isMesh||m.userData.role!=='counter')continue;
      const b=objectBox(m);if(!b)continue;
      const angle=Math.round(-g.rotation.y*180/Math.PI),rotated=Math.abs(angle)%180===90;
      const dx=b.maxX-b.minX,dz=b.maxZ-b.minZ;
      const s={x:(b.minX+b.maxX)/2,z:(b.minZ+b.maxZ)/2,y:b.maxY,angle,kind:'counter',
        w:rotated?dz:dx,d:rotated?dx:dz,owner:g.userData.members?.[0]};
      // A concave corner worktop cannot be represented by its bounding rectangle.
      if(m.userData.part?.contour?.length>4||s.d>1050||s.d<160)continue;
      const room=scene.adapter.room,around=footprint({...s,h:100},650);
      s.island=around.minX>-room.width/2&&around.maxX<room.width/2&&
        around.minZ>-room.depth/2&&around.maxZ<room.depth/2;
      surfaces.push(s);
    }
  }
}

export function surveyInterior(scene){
  const {items,room}=scene.adapter,surfaces=[],obstacles=[];
  for(const f of room.features||[]){
    const q=featureBox(f,room,f.kind==='door'?900:1);
    obstacles.push(footprint({...q,y:q.y-q.h/2}));
  }
  for(const it of items){
    const owner=it.item_id,group=scene.entries.get(owner)?.group;
    if(!group)continue;
    const {width:w,depth:d,height:h}=it;
    const s={owner,w,d,h,x:it.x,z:it.z,y:mm(group.position.y),angle:it.rotation||0};
    const meta=it.assistant_carcass,spec=meta?.spec;
    const box=footprint(s);box.ignore=owner;obstacles.push(box);
    if(spec?.coupeMS161){
      const kit=cabinetKit(it);
      if(kit){
        const face={x:kit.x,z:kit.z,angle:kit.rotation};
        obstacles.push(footprint({...face,...offset(face,0,(kit.depth-SLIDING_RESERVE)/2),
          w:kit.width,d:SLIDING_RESERVE,y:kit.elevation_mm,h:kit.height}));
      }
    }
    if(!group.visible)continue;
    if(spec){
      const key=owner.slice(meta.group_id.length+1);
      const wall=spec.recipe==='wall'||spec.kitchenModel?.startsWith('wall-')||spec.kitchenDryer;
      const dishShelf=scene.questionnaire&&/^(base|wall)-(swing|vitrine)$/.test(spec.kitchenModel)&&
        !spec.workshop?.magicCorner&&!spec.sinkDrawer&&!spec.kitchenBasket;
      if(key==='top'&&(spec.desk||spec.dresser||spec.recipe==='cap')&&s.y+h<1550)
        surfaces.push({...s,kind:spec.desk?'desk':'top',y:s.y+h});
      if(it.blank_axis==='horizontal'&&(key.startsWith('shelf-')||key==='bottom')&&
        (wall||dishShelf||(!spec.kitchenModel&&!spec.desk&&!spec.dresser&&(scene.questionnaire||spec.height>=1400)))&&
        !(key==='bottom'&&(spec.kitchenDryer||spec.kitchenSample==='microwave'))&&
        !(key==='shelf-0-0'&&spec.kitchenSample==='drawer-doors')){
        // MS 161 shelves are already recessed. Only the full-depth bottom carries the tracks.
        const reserve=key==='bottom'&&spec.coupeMS161?SLIDING_RESERVE:0;
        const kind=wall||dishShelf||it.blank_shelf?.startsWith('glass/')?'glass':'shelf';
        surfaces.push(support(s,kind,0,h,-reserve/2,w-32,d-28-reserve));
      }
      if(spec.rods?.length||spec.surround?.upper?.rods?.length){
        const rods=panelRods(it,items);
        for(const r of rods){
          let clear=r.y-r.low-12;
          // Two hanging levels can share one opening without an intervening shelf.
          if(spec.coupeMS161||scene.questionnaire)for(const other of rods){
            if(other.y<r.y&&other.left<r.left+r.width&&other.left+other.width>r.left)
              clear=Math.min(clear,r.y-other.y-35);
          }
          surfaces.push(rail(s,r,r.hostY+18,clear));
        }
      }
      for(const m of group.children){
        const rod=m.userData.displayRail;
        if(rod&&m.visible)surfaces.push(rail(s,rod,rod.y,rod.clear));
        const racks=m.userData.displayRacks;if(!racks)continue;
        for(const r of racks)surfaces.push(support(s,'rack',mm(m.position.x),mm(m.position.y)+r.y,
          mm(m.position.z),r.width,r.depth,{upper:r.upper}));
      }
    }else{
      const prod=scene.adapter.template(it)?.production;
      const rack=prod?.modern?.filling==='dryer'&&globalThis.MF_MODERN_CABINETS?.dryerRacks(it);
      if(rack){
        const levels=[...rack.levels].sort((a,b)=>a-b);
        levels.forEach((y,i)=>surfaces.push(support(s,'rack',0,y+2,(rack.depths[0]+rack.depths[1])/2,
          rack.width,d-30,{upper:i>0,inner:owner,clear:(levels[i+1]??h-18)-y-6})));
      }
      if(!rack&&(prod?.vitrine||it.module_type==='wall_cabinet'||it.module_type==='wardrobe'||prod?.open_tall)){
        const shelves=[];
        for(const m of group.children){
          if(!m.isMesh)continue;
          const part=m.userData.part;
          if(!m.userData.shelfId&&!['shelf','bottom','glassShelf'].includes(part?.role??m.userData.role))continue;
          const b=objectBox(m);if(!b)continue;
          shelves.push({x:(b.minX+b.maxX)/2,z:(b.minZ+b.maxZ)/2,y:b.maxY,w:(part?.size?.x??w-36)-30,
            d:(part?.size?.z??d)-38,angle:s.angle,owner,inner:owner,kind:it.module_type==='wardrobe'?'shelf':'glass'});
        }
        shelves.sort((a,b)=>a.y-b.y);
        shelves.forEach((a,i)=>surfaces.push({...a,clear:(shelves[i+1]?.y??s.y+h)-a.y-22}));
      }
    }
  }
  scanCounters(scene,surfaces,obstacles);
  // Keep the entire footprint clear, including the space behind the island.
  for(const s of surfaces.filter(s=>s.island)){
    const behind=footprint({...s,...offset(s,0,-s.d/2-390),d:760,y:0,h:1150});
    if(obstacles.some(o=>overlap(o,behind)))s.island=false;
  }
  return {room,surfaces,obstacles};
}
