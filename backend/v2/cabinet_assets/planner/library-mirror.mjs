import {columnWidths,writeColumnWidths,levelOf,nicheSlot,bankColumn,postBridge} from './wardrobe-layout.mjs';
import {mirrorHandle} from './wardrobe-door-layout.mjs';
import {mirrorOpening} from './panel-openings.mjs';

function swap(obj,a,b){
 if(!obj)return;
 const left=obj[a],right=obj[b];
 if(left==null)delete obj[b];else obj[b]=left;
 if(right==null)delete obj[a];else obj[a]=right;
}
function mirrorBank(bank){
 for(const obj of [bank.perimeter,bank.swingPads,bank.swingReturn,bank.coupeReturn])swap(obj,'left','right');
 for(const key of ['Width','Depth'])swap(bank.swingPads,'left'+key,'right'+key);
 swap(bank.swingPads,'extraLeft','extraRight');
 swap(bank,'spacerLeftMm','spacerRightMm');
 swap(bank,'coupeLeft','coupeRight');
 for(const face of bank.faces){
  if(face.handle?.edge)face.handle=mirrorHandle(face.handle);
  swap(face.panels,'side-left','side-right');
 }
}

export function mirrorContents(original,width){
 const s=structuredClone(original);
 const zones=new Map(s.splits.map(z=>[z.level,z]));
 const last=level=>(zones.get(level)?.columns?.length??2)-1;
 for(const z of s.splits){
  const widths=columnWidths(z,width),right=widths.length-1;
  const slots=new Map(widths.map((w,i)=>[i,w]));
  for(const b of z.branches??[]){
   const origin=b.parent==null?b.column:100+b.parent*2+b.column;
   const [l,r]=columnWidths(b,slots.get(origin),z.postStock);
   slots.set(100+b.id*2,l);slots.set(101+b.id*2,r);
   b.column=(b.parent==null?right:1)-b.column;
   b.columns.reverse();b.leftWidth=r;
  }
  const locks=(z.columnLocks??[]).map(c=>right-c).sort((a,b)=>a-b);
  if(z.lockedLeft)locks.push(1);
  if(z.lockedRight!=null)locks.push(0);
  z.columns?.reverse();z.postFixings?.reverse();z.postRanges?.reverse();
  if(z.emptySide)z.emptySide=z.emptySide==='left'?'right':'left';
  writeColumnWidths(z,widths.reverse(),locks);
 }
 for(const r of [...s.rods,...s.fittings])if(r.column!=null)r.column=last(r.level)-r.column;
 for(const b of s.banks){
  if(zones.has(b.level))b.column=last(b.level)-b.column;
  mirrorBank(b.bank);
 }
 const part=key=>{
  if(!key)return key;
  let m=/^shelf-niche-0-(\d+)-(\d+)-(\d+)$/.exec(key);
  if(m&&Number(m[2])>=100)return 'shelf-niche-0-'+m[1]+'-'+(Number(m[2])^1)+'-'+m[3];
  if(m)return 'shelf-niche-0-'+m[1]+'-'+(last(+m[1])-Number(m[2]))+'-'+m[3];
  m=/^shelf-niche-0-(\d+)-cap-(\d+)-(top|bottom)$/.exec(key);
  if(m)return postBridge(zones.get(+m[1]),last(+m[1])-1-Number(m[2]),m[3])?.key??key;
  m=/^niche-0-(\d+)(?:-(\d+))?-divider$/.exec(key);
  if(m&&Number(m[2])>=100)return key;
  if(m){
   const i=last(+m[1])-1-Number(m[2]??0);
   return 'niche-0-'+m[1]+(i?'-'+i:'')+'-divider';
  }
  m=/^drawer-(\d+)-(.*)$/.exec(key);
  if(m){
   const slot=+m[1],level=levelOf(slot);
   const id=zones.has(level)?nicheSlot(0,level,last(level)-bankColumn(slot),slot):slot;
   return 'drawer-'+id+'-'+m[2].replace(/-(left|right)(?=-|$)/,(_,x)=>x==='left'?'-right':'-left');
  }
  return key;
 };
 function light(line,side){
  if(line.route?.length)throw Error('Трасса провода задана вручную. Перед отражением секции проверьте её и уберите промежуточные точки.');
  if(line.niche)line.niche=part(line.niche);
  if(side)line.face=1-line.face;
  else{
   swap(line,'start','end');
   line.exitEnd=!line.exitEnd;
   if(line.dragLocks)line.dragLocks=line.dragLocks.map(k=>({start:'end',end:'start'})[k]??k);
  }
 }
 if(s.sideLights){
  swap(s.sideLights,'left','right');
  for(const rows of Object.values(s.sideLights))for(const line of rows)light(line,true);
 }
 for(const key of ['lighting','machining','cutouts','partFits']){
  if(!s[key])continue;
  const next={};
  for(const [id,rows] of Object.entries(s[key])){
   const side=id.startsWith('niche-');
   if(id.startsWith('drawer-')&&key!=='partFits')
    throw Error('Для шуфляды с индивидуальной обработкой короба используйте обычную копию.');
   if(key==='lighting')for(const line of rows)light(line,side);
   if(key==='machining')for(const op of rows){
    if(side)op.face=1-op.face;
    else if(op.edge==='y0'||op.edge==='y1')op.edge=op.edge==='y1'?'y0':'y1';
    else swap(op,'start','end');
   }
   if(key==='partFits'&&!side&&rows.edges)rows.edges=rows.edges.slice(0,2)+rows.edges[3]+rows.edges[2];
   const target=part(id);
   if(Object.hasOwn(next,target))throw Error('На общей полке совпали две схемы обработки. Сверьте детали.');
   next[target]=key==='cutouts'&&!side?rows.map(op=>mirrorOpening(op,'Y')):rows;
  }
  s[key]=next;
 }
 return s;
}
