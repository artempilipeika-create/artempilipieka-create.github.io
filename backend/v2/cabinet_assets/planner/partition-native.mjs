import {partitionPlan} from './modus-partition.mjs';
const sources={
  "MS 140.fr3d": "8d796be3443c5d8a737ce0ff4096119a2d57406dcf1e4d38f120e21d589413ef",
  "MS 150.fr3d": "3fbf3d25d4ed851458218595fcea2edd054d4ef6621bd1aff6edac954693f72b",
  "MS 155.fr3d": "056ba4419f5cbb4bd0c1495a95538fc1c9cc8b4c9ae17a07a580cd08690b38b1",
  "MS 160.fr3d": "09239d7374ac6ee4d49ed7ed25558ef43db4ed431232c58889e0a0bcacd67042",

  "TS 101N.fr3d": "8c2392e05700875f50829677cf77334d934968078d7200a392534b1db9954a0b",
  "TSL 101.fr3d": "35a3e98956f859ea6ebb40cc237cb58b3f078424b6e9079474529daadc4d7800"
};
export function partitionNative(it){
  const p=partitionPlan(it.width,it.height,it.modus_partition);
  if(p.D!==it.depth)throw Error('Проверьте глубину перегородки.');
  const source_file=it.modus_partition.profile?'MS '+it.modus_partition.profile+'.fr3d':it.modus_partition.system==='TSL'?'TSL 101.fr3d':'TS 101N.fr3d';
  if(!sources[source_file])throw Error('Требуется установка библиотеки перегородок на станции.');
  return {source_file,source_sha256:sources[source_file],name:it.name,production_note:it.production_note||'',
    width:it.width,height:it.height,rotation:it.rotation,x:it.x,z:it.z,modus_partition:it.modus_partition};
}
globalThis.MF_MODUS_PARTITION={partitionPlan,partitionNative};
