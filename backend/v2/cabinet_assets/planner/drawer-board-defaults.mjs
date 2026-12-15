// Select only real 16 mm catalogue variants; a manual panel assignment wins.
import catalogue from './workshop-drawer-kits.json' with {type:'json'};

const defaults=new Map();
const requests=new WeakMap();
const identity=m=>[m?.article,m?.name,m?.decor,m?.code].filter(Boolean).join(' ');
export function drawerBoardFinish(system){
 const finish=catalogue[system]?.finish||'';
 return /орион|серый|графит/i.test(finish)?'grey':/белый/i.test(finish)?'white':null;
}
export function chooseDrawerBoard(items,finish){
 const boards=items.filter(m=>m?.variant_id&&Number(m.thickness)===16&&/лдсп|дсп|chipboard/i.test(identity(m)));
 const candidates=boards.filter(m=>finish==='white'?/\bW?960\s*(?:SM|ST9)\b/i.test(identity(m)):
  /сер(?:ый|ая|ое)|графит|gr[ae]y/i.test(identity(m)));
 candidates.sort((a,b)=>(finish==='white'?Number(/\bW?960\s*SM\b/i.test(identity(b)))-Number(/\bW?960\s*SM\b/i.test(identity(a))):0)||
  String(a.variant_id).localeCompare(String(b.variant_id)));
 return candidates[0]??null;
}
export function defaultDrawerBoard(system){
 return defaults.get(drawerBoardFinish(system))?.variant_id??null;
}
export async function fetchDrawerBoardDefaults(bridge){
 if(requests.has(bridge))return requests.get(bridge);
 const pending=(async()=>{
  for(const [finish,queries] of [['white',['W960','960']],['grey',['серый','графит','grey']]]){
   for(const q of queries){
    const result=await bridge.request('/catalogue/materials?q='+encodeURIComponent(q)+'&thickness=16&limit=100');
    const material=chooseDrawerBoard(result.items||[],finish);
    if(!material)continue;
    bridge.cacheMaterial(material);defaults.set(finish,material);break;
   }
  }
  return defaults;
 })();
 requests.set(bridge,pending);
 try{return await pending;}catch(error){requests.delete(bridge);throw error;}
}

globalThis.MF_DRAWER_BOARD_DEFAULTS={defaultDrawerBoard,fetchDrawerBoardDefaults};
