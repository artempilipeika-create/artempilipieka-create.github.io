import {lightBeam} from './cabinet-inspection.mjs';

export const stripModes=[['original','Как в проекте'],['off','Погасить'],['k2700','2700 К'],['k3000','3000 К'],['k4000','4000 К'],['k5000','5000 К'],['k6500','6500 К']];
export const hasStrips=items=>items.some(it=>it.blank_machining?.some(c=>c.lightSystem));
export const stripCaption='Цвет для показа. До четырёх источников освещают соседние поверхности, остальные линии светятся. Заказ и настройки ленты сохраняются.';

// Keep the shapes, light kit and per-board machining untouched. Clones are
// scoped to the current presentation, including exceptional exit from a capture.
export function previewStrips(scene,mode){
 const lamps=[],materials=new Map(),swaps=[];
 const clear=()=>{
  for(const lamp of lamps){lamp.removeFromParent();lamp.target.removeFromParent();lamp.dispose();}
  for(const [mesh,old,current] of swaps)if(mesh.material===current)mesh.material=old;
  for(const mat of materials.values())mat.dispose();
  lamps.length=swaps.length=0;materials.clear();
 };
 if(!mode||mode==='original'||!stripModes.some(([key])=>key===mode)||!scene.entries?.get)return clear;
 try{
  for(const item of scene.adapter.items){
   const lines=item.blank_machining?.filter(c=>c.lightSystem);
   const group=scene.entries.get(item.item_id)?.group;
   if(!lines?.length||!group?.visible)continue;
   const source=mode==='off'?null:lightBeam(item,lines[0],mode);
   if(mode!=='off'&&!source)continue;
   group.traverseVisible(mesh=>{
    const data=mesh.userData,old=mesh.material;
    if(!mesh.isMesh||!data?.wardrobeLight||!['led','liraScreen'].includes(data.role)||!old?.emissive)return;
    if(!materials.has(old)){
     const m=old.clone();
     if(source){m.color.copy(source.color);m.emissive.copy(source.color);}
     else{m.color.set('#bec4c2');m.emissive.set(0);}
     m.emissiveIntensity=source?1.35:0;
     materials.set(old,m);
    }
    const current=materials.get(old);swaps.push([mesh,old,current]);mesh.material=current;
   });
   if(!source)continue;
   if(lamps.length===4){source.dispose();continue;}
   for(const [i,line] of lines.entries()){
    if(lamps.length>=4)break;
    const lamp=i?lightBeam(item,line,mode):source;
    if(lamp){lamps.push(lamp);group.add(lamp,lamp.target);}
   }
  }
  return clear;
 }catch(error){clear();throw error;}
}
