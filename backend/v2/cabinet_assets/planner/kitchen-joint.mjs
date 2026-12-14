import {assembledWorktopMember,kitchenSettings} from './furniture-core.mjs';

export function setKitchenJoint(adapter,joint){
 if(!['standard','euro'].includes(joint))throw Error('Выберите соединение столешницы.');
 adapter.state.countertopSettings={joint};
 for(const item of adapter.items){
  if(kitchenSettings(item)||assembledWorktopMember(item,adapter.items))item.countertopJoint=joint;
 }
}
