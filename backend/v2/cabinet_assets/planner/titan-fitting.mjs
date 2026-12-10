const supplier='https://duslar.biz/catalog/vydvizhnye-sistemy/volshebnyy-ugolok/';

export const titanInstructions={
 left:supplier+'volshebnyy-ugolok-nelio-vydvizhnoy-fasad-450-500-mm-levyy-antratsit.html',
 right:supplier+'volshebnyy-ugolok-nelio-vydvizhnoy-fasad-450-500-mm-pravyy-antratsit.html',
};

const titanProfiles={
 left:{article:'10050033',sign:-1,innerOffset:242.3,innerLevels:[96.1,310.1],outerLevels:[91.5,305.5]},
 right:{article:'10050034',sign:1,innerOffset:244.2,innerLevels:[96,310],outerLevels:[99.7,313.7]},
};

const panelThickness=18;
const facadeGap=3;
const quarterMillimetre=value=>Math.round(value*4)/4;

export const titanLimits={
 width:[900+2*panelThickness,968+2*panelThickness],
 height:[600+2*panelThickness,850],
 depth:[520,550],
 face:[450,500],
};

export function titanLayout({side,width,height,depth,face,filler,clearance}){
 const {article,sign,innerOffset,innerLevels,outerLevels}=titanProfiles[side];
 const innerSide=width/2-panelThickness;
 const front=depth/2;
 const facade={
  x:sign*(width/2-face/2),
  z:front+panelThickness/2,
  width:face,
  height:height-4,
 };
 // The offsets use the closed positions of the L and S baskets in the
 // supplier's individual left and right BAZIS fragments, relative to their
 // mounting side, the inside face of the door and the top of the bottom panel.
 const baskets=[
  {key:'outer',width:252,depth:454,x:sign*(innerSide-192.5),z:front-230,levels:outerLevels},
  {key:'inner',width:478,depth:364,x:-sign*(innerSide-innerOffset),z:front-293,levels:innerLevels},
 ].flatMap(({key,levels,...geometry})=>levels.map((level,index)=>({
  key:`titan-basket-${key}-${index}`,...geometry,
  x:quarterMillimetre(geometry.x),y:panelThickness+Math.round(level),
 })));
 return {
  reference:{side,article,facade_width:face,filler_width:filler,opening_clearance:clearance},
  facade,
  filler:{...facade,width:filler,x:facade.x-sign*(face/2+facadeGap+filler/2)},
  baskets,
 };
}
