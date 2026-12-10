export const sinkGuideLengths=[350,400,450,500,550,600];

export const sinkLegraboxReferences=[
 ['Blum LEGRABOX M · комплект DQBONY','https://publications.blum.com/2026/catalogue/en/220/'],
 ['Blum LEGRABOX M · детали и присадка','https://publications.blum.com/2026/catalogue/en/221/'],
 ['Blum LEGRABOX · крепление корпусных направляющих','https://publications.blum.com/2026/catalogue/en/248/'],
];

export const sinkLegraboxDimensions={bottomThickness:16,backHeight:63,sideHeight:90.5,sideThickness:12.8};

// DQBONY specifies two drawer sections. Its ordering list is a reference for
// checking a sample, not the bill of materials for the custom U-shaped board.
export function sinkLegraboxFittings(guideLength){
 if(!sinkGuideLengths.includes(guideLength))throw Error('Выберите каталожную длину направляющих Blum.');
 return [
  {article:`750.${guideLength}1S`,name:'Направляющие BLUMOTION S',quantity:1,unit:'пара'},
  {article:`770M${guideLength}2S`,name:'Стальные царги LEGRABOX M',quantity:2,unit:'пары'},
  {article:'ZB7M000S',name:'Держатели задних стенок',quantity:2,unit:'пары'},
  {article:'ZF7M7002',name:'Накладные крепления фасада под шуруп',quantity:4,unit:'шт.'},
 ];
}

export const sinkLegraboxFasteners=[
 {part:'Царги и держатели задних стенок',article:'61D.1500',diameter:4,length:15,reference:sinkLegraboxReferences[1][1]},
 {part:'Крепления фасада под шуруп',article:'609.1500',diameter:3.5,length:15,reference:sinkLegraboxReferences[1][1]},
 {part:'Корпусные направляющие',diameter:4,length:15,reference:sinkLegraboxReferences[2][1]},
];

// Coordinates are in the bottom's own plane, centred on its bounding box.
// Positive Z faces the room. Positive offset moves the opening to the right.
export function sinkBottomOutline(width,depth,{cutout_width,cutout_depth,cutout_offset}){
 const openingLeft=cutout_offset-cutout_width/2,openingRight=cutout_offset+cutout_width/2;
 const front=depth/2,rear=-front,cutFront=rear+cutout_depth,left=-width/2,right=width/2;
 return [[left,front],[right,front],[right,rear],[openingRight,rear],[openingRight,cutFront],
  [openingLeft,cutFront],[openingLeft,rear],[left,rear]];
}

export function planSinkDrawer({width,height,depth,guideLength,cutWidth,cutDepth,cutOffset}){
 const sidePanelThickness=18;
 const internalWidth=width-2*sidePanelThickness;
 const bottomWidth=internalWidth-35,bottomDepth=guideLength-10;
 if(guideLength+5>depth)throw Error('Для выбранных направляющих оставьте в корпусе ещё 5 мм монтажного запаса.');
 const leftWing=(bottomWidth-cutWidth)/2+cutOffset,rightWing=bottomWidth-cutWidth-leftWing;
 if(Math.min(leftWing,rightWing)<100)throw Error('С обеих сторон выреза под сифон оставьте не менее 100 мм для эскиза шуфляды.');
 const frontWeb=bottomDepth-cutDepth;
 if(frontWeb<100)throw Error('Перед вырезом под сифон оставьте не менее 100 мм для эскиза шуфляды.');
 const frontSetback=Math.min(20,depth-bottomDepth-5);
 return {
  elevation:Math.round(height*.48),bottomWidth,bottomDepth,leftWing,rightWing,frontWeb,
  bottomCentreZ:depth/2-frontSetback-bottomDepth/2,
  draft:{cutout_width:cutWidth,cutout_depth:cutDepth,cutout_offset:cutOffset,guide_length:guideLength},
 };
}
