// The mounting face of the catch bears on a rail. Its keeper lies on
// the rear of the removable screen. All dimensions include finished edges.
export const magnet={article:'38440',width:45,height:13,depth:17.6,rail:40,
 file:'01 AKS 38440 - Магнит с ответной планкой.fr3d',
 sha:'ef3848c9a121c9519558023c55e89ac63894d61e26f77ae399f94dc746098de6'};
export const screenModes=[['magnet4','4 магнита AKS'],['magnet2','2 магнита AKS'],['magnet6','6 магнитов AKS'],['cam','Эксцентрики']];
export const screenKey=k=>/^vent-(?:mezz-)?(?:face[0-4]|screen)$/.test(k);
export const railKey=k=>/^vent-(?:mezz-)?(?:face[0-4]|screen)-rail-(top|bottom)$/.exec(k);
export function fixing(s,k){
 const h=s.kitchenHood??s.kitchenVent;
 if(!h?.shieldMount)return null;
 const mode=h.shieldOverrides?.[k]??h.shieldMount;
 if(!screenModes.some(([key])=>mode===key))throw Error('Проверьте крепление щита.');
 return mode;
}
export function centers(mode,width){
 const n={magnet2:1,magnet4:2,magnet6:3}[mode];
 if(!n)return [];
 if(width<n*(magnet.width+8))throw Error('Ширина щита недостаточна. Уменьшите количество магнитов.');
 const inset=Math.min(75,width/(2*n));
 return n===1?[width/2]:Array.from({length:n},(_,i)=>inset+i*(width-2*inset)/(n-1));
}
