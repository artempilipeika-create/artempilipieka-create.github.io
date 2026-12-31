import {bounds,roomObstacles} from './furniture-core.mjs';

// The wall datum is independent of the service gap behind a cabinet.
// Use world coordinates: along C and D a survey offset runs opposite to the row.
export function kitchenAperture(it,room){
 if(!room.features?.some(f=>f.kind==='door'||f.kind==='window'))return null;
 const wall=['a','b','c','d'][((it.rotation||0)%360+360)%360/90];
 const horizontal=wall==='a'||wall==='c',axis=horizontal?'X':'Z',box=bounds(it,room,false);
 for(const f of room.features){
  if(f.wall!==wall||!['door','window'].includes(f.kind))continue;
  const [cut]=roomObstacles({...room,features:[{...f,elevation:f.elevation??0}]},true);
  const width=Math.min(box['max'+axis],cut['max'+axis])-Math.max(box['min'+axis],cut['min'+axis]);
  const height=Math.min(box.maxY,cut.maxY)-Math.max(box.minY,cut.minY);
  if(width>.5&&height>.5)return {kind:f.kind,width,height,
   message:cut.name+' · стена '+wall.toUpperCase()+' · перекрытие '+Math.round(width*10)/10+' × '+Math.round(height*10)/10+' мм'};
 }
 return null;
}
