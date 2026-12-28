// Wooden drawers inherit the complete block selection unless the user
// explicitly chooses a runner for this row. An omitted row length means auto.
export function drawerGuide(bank,index){
 return bank?.faces?.[Number(index)]?.guide??bank;
}
export function panelGuide(bank,panel){
 const key=/:drawer-\d+-(\d+)-/.exec(panel?.item_id??'');
 return key?drawerGuide(bank,key[1]):bank;
}
export const customGuides=bank=>bank?.faces?.some(f=>f.guide);
export function guideCode(guide){
 return guide?.railFamily==='concealed'?guide.opening??'soft':'ball';
}
export function withGuide(code,prior){
 if(code==='inherit')return undefined;
 const guide={railFamily:code==='ball'?'ball':'concealed'};
 if(code!=='ball'){
  guide.opening=code;guide.faceFixing=prior?.faceFixing??'cam';
 }
 if(prior?.railLength!=null)guide.railLength=prior.railLength;
 return guide;
}
export const minimumRailWidth=guide=>guideCode(guide)==='push'?226:guideCode(guide)==='soft'?200:163;
export function bankRailWidth(bank){
 if(!customGuides(bank))return minimumRailWidth(bank);
 return Math.max(163,...bank.faces.map((face,i)=>face.system?0:minimumRailWidth(drawerGuide(bank,i))));
}
export function anyConcealed(bank){
 return customGuides(bank)?bank.faces.some((face,i)=>!face.system&&drawerGuide(bank,i).railFamily==='concealed'):bank?.railFamily==='concealed';
}
export function anyPush(bank){
 return customGuides(bank)?bank.faces.some((face,i)=>!face.system&&guideCode(drawerGuide(bank,i))==='push'):guideCode(bank)==='push';
}
export function widestGuide(bank){
 if(!customGuides(bank))return bank;
 const rows=bank.faces.flatMap((f,i)=>f.system?[]:[drawerGuide(bank,i)]);
 const allPrime=rows.length===bank.faces.length&&rows.every(g=>g.railFamily==='concealed');
 const allPush=allPrime&&rows.every(g=>g.opening==='push');
 const length=Math.max(0,...rows.map(g=>(g.railLength??0)+(g.railLength&&g.opening==='push'&&!allPush&&bank.kind==='internal'?4:0)));
 return {railFamily:allPrime?'concealed':'ball',opening:allPush?'push':'soft',railLength:length||undefined};
}
export function assertGuide(bank,face,spec){
 const g=face.guide;
 if(!g)return;
 if(face.system||face.dryer||!bank.layout||spec.kitchenModel||spec.dresser||spec.desk)
  throw Error('Отдельные направляющие выбирают для деревянного короба в нише шкафа.');
 if(!['ball','concealed'].includes(g.railFamily)||
    (g.railFamily==='ball'?g.opening!=null||g.faceFixing!=null:
     !['soft','push'].includes(g.opening)||!['cam','plank'].includes(g.faceFixing)))
  throw Error('Проверьте систему направляющих и способ крепления фасада.');
}
export function railDescription(rail){
 if(!rail)return '';
 const name=rail.family==='concealed'?(rail.opening==='push'?'PRIME Push':'PRIME с доводчиком'):'Шариковые Soft Close';
 return name+' · '+rail.length+' мм · AKS '+rail.article;
}
