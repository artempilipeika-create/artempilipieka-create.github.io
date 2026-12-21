import {kitchenFootHeight,kitchenSpec} from './ai-kitchen.mjs';
import {saveKitchen,standardFields} from './ai-kitchen-project.mjs';
import {syncDresser} from './dresser-layout.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';

const topThickness=38,backSetback=20,frontSetback=40;

function splitWidth(width){
 const half=Math.floor(width/2);
 return [half,width-half];
}

function kitchenBlockWidths(width,wall,side){
 if(!wall)return splitWidth(width);
 // A single door next to the wall has its hinges on the far edge.
 // Leave the remaining cabinets within the usual 1200 mm double-door limit.
 const wallCabinet=Math.min(600,Math.floor(width/2)),remaining=width-wallCabinet;
 const widths=[wallCabinet,...(remaining>1200?splitWidth(remaining):[remaining])];
 return side==='left'?widths:widths.reverse();
}

export function buildKitchenBlock(adapter,name,p,wall){
 const room=adapter.room;
 if(p.width>room.width||p.depth>room.depth||p.height>room.height)
  throw Error(name+' не помещается в помещение с указанными габаритами.');
 const widths=kitchenBlockWidths(p.width,wall,p.side);
 let edge=wall?(p.side==='left'?-room.width/2:room.width/2-p.width):-p.width/2;
 const wallIndex=p.side==='left'?0:widths.length-1;
 let focus;
 for(const [index,width] of widths.entries()){
  const fields=standardFields(adapter,'base-swing');
  const swing=width>600?'pair':wall&&index===wallIndex&&p.side==='left'?'right':'left';
  Object.assign(fields,{width,height:p.height-topThickness-kitchenFootHeight(fields),
   worktopDepth:p.depth,worktopThickness:topThickness,depth:p.depth-backSetback-frontSetback,
   rearGap:backSetback,backThickness:18,backMount:null,swing});
  fields.materials.parts.back=fields.materials.front;
  const {centerZ}=surroundLayout(kitchenSpec(fields));
  const z=centerZ+(backSetback-frontSetback)/2;
  focus=saveKitchen(adapter,{fields,rowPosition:{x:edge+width/2,z,rotation:0,elevation_mm:0}});
  edge+=width;
 }
 adapter.select(focus+':left');
}

export function buildShoeBench(adapter,name,p,buildCase){
 const topOverhang=3,doorThickness=18;
 const dimensions={...p,depth:p.depth-topOverhang-doorThickness};
 const fields=syncDresser({...dimensions,thickness:18,bottomFit:'overlay',backThickness:18,
  gluedPanels:['top'],joints:{top:'cam_dowel',bottom:'confirmat'},assembly:{dividerTop:'cam_dowel',dividerBottom:'cam_dowel'},
  dresser:{installation:'floor',topOverhang,bays:[
   {kind:'shelves',shelves:1,swing:'left',doorPull:'79080'},
   {kind:'shelves',shelves:1,swing:'right',doorPull:'79080'},
  ]}});
 const group=buildCase(adapter,name,dimensions,fields);
 adapter.select(group.group_id+':left');
}
