export const kitchenWallRange=[1600,6000];
export const wardrobeRanges={width:[300,2400],height:[200,3000],depth:[250,900]};

export function readQuickIntake(query){
  const params=new URLSearchParams(query),product=params.get('quick');
  if(params.getAll('quick').length!==1||!['kitchen','wardrobe'].includes(product))return null;
  const values={};
  const ranges=product==='kitchen'?{wall:kitchenWallRange}:wardrobeRanges;
  for(const [key,[min,max]] of Object.entries(ranges)){
    const raw=params.get(key);
    if(params.getAll(key).length>1)return null;
    if(!raw)continue;
    const value=Number(raw);
    if(!/^\d{1,4}$/.test(raw)||value<min||value>max)return null;
    values[key]=value;
  }
  if(Object.keys(values).length<(product==='kitchen'?1:2))return null;
  return {product,values};
}

export function quickIntakeQuery({product,values}){
  return new URLSearchParams({quick:product,...values}).toString();
}
