import {buildCarcass,placeCarcass} from './carcass-model.mjs?v=20261211-constructive-fixes';
import {installedPulls,openingCheck} from './project-checks.mjs';
import {angleLimit} from './wardrobe-clearance.mjs';
import {frameInfo} from './modus-frame.mjs';
import {frameSolids} from './modus-swing.mjs';

// Replace the edited group in memory. An unplaced cabinet has no known
// wall clearance, so in that case report only its internal contacts.
export function checkFrameDraft(spec,key,adapter,metadata){
 const id=metadata?.group_id??'modus-preview',placed=Boolean(metadata?.position);
 const built=buildCarcass(structuredClone(spec),{idPrefix:id});
 const position={x:0,z:0,rotation:0,...metadata?.position,elevation_mm:built.spec.elevation};
 const assistant_carcass={group_id:id,spec:built.spec,position,name:metadata?.name??'Проверяемый шкаф'};
 const group=placeCarcass(built,position).map(it=>({...it,assistant_carcass}));
 const door=group.find(it=>it.item_id===id+':'+key);
 if(!door||!frameInfo(door.blank_front_frame))throw Error('Для проверки выберите рамочный фасад Modus.');
 frameSolids(door);
 const items=placed?[...adapter.items.filter(it=>it.assistant_carcass?.group_id!==id),...group]:group;
 const room=placed?adapter.room:{height:Math.max(3000,position.elevation_mm+built.height+200)};
 const pulls=installedPulls(items,room,it=>it.module_type==='blank'?null:adapter.template(it));
 const report=openingCheck(door,null,items,room,[],pulls);
 if(!report.checked||report.unknown.length)throw Error('Проверьте параметры петель и размещение створки.');
 const hit=report.collisions[0];
 const obstacle=hit?.targetId&&items.find(it=>it.item_id===hit.targetId);
 const neighbor=obstacle?.assistant_carcass;
 return {placed,limit:angleLimit(door),hit,other:neighbor?.group_id===id?'':neighbor?.name??obstacle?.name??'',
  conflicts:built.hingeConflicts??[]};
}

export function reportFrame(result){
 const {placed,limit,hit,other,conflicts}=result;
 const summary=hit?[hit.text,other?'Препятствие в модуле «'+other+'».':'',hit.tip]:
  ['Рамка открывается до '+limit+'°. Помех по ходу створки не найдено.'];
 if(conflicts.length)summary.push('Проверьте присадку петель. Замечаний по шкафу — '+conflicts.length+'.');
 summary.push(placed?'Учтены ручки, соседние закрытые фасады и стены.':
  'Проверен только шкаф. После размещения повторите проверку с учётом стен и соседей.');
 return summary.filter(Boolean).join(' ');
}
