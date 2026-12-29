// The return belongs to a widened row, not to the global undo stack. Only
// opening data that moved during the join is carried through a saved project.
import {bankCell,checkedBank} from './wardrobe-bank-move.mjs';
import {columnOpenings,splitAt,nicheSlot,levelOf,sectionOf} from './wardrobe-layout.mjs';
import {nicheOpenings,mmText} from './wardrobe-niches.mjs';
import {returnPositions} from './wardrobe-drawer-positions.mjs';
import {coupeReport,accessText} from './coupe-access.mjs';
import {insertShelves,keysAfterInsertion} from './wardrobe-cells.mjs';
import {shelfRows,defaultShelf} from './shelf-choices.mjs';

const geometry=['sections','sectionShelves','shelfLevels','dividerPositions','nicheSplits','nichePanels','topGaps','gapLocks','widthLocks'];
const finishes=['lighting','partFits','machining','cutouts'];
const content=['drawerBanks','shelfChoices','dividerJoints','drawerFixing','rods','fittings','backDivider','handleGroups',...finishes];
const names=[...geometry,...content];
const shape=value=>Array.isArray(value)?value.map(shape):value&&typeof value==='object'?
 Object.fromEntries(Object.keys(value).sort().filter(k=>value[k]!=null).map(k=>[k,shape(value[k])])):value;
const same=(a,b)=>a===b||JSON.stringify(shape(a??null))===JSON.stringify(shape(b??null));
const assign=(obj,k,v)=>{if(v==null)delete obj[k];else obj[k]=structuredClone(v);};
const subset=(s,keys)=>Object.fromEntries(keys.filter(k=>s[k]!=null).map(k=>[k,structuredClone(s[k])]));
const changed=()=>Error('После расширения изменились ниши или их наполнение. Проверьте положение перегородки и освободите место для полок. Настройки сохранены.');
const finishKeys=['body_variant_id','blank_edge_code','blank_edge_overrides','blank_edge_materials','blank_edge_thickness_mm','blank_grain'];

// Follow the physical parts even if there is no saved item ID yet. The same
// reindexing used for grooves and lighting supplies the reverse addresses.
export function joinDrawer(fields,slot,index,sourceKeys,current,join){
 const f=structuredClone(fields),start=checkedBank(f),face=start.drawerBanks[slot]?.faces[index];
 if(!face)throw Error('Сначала выберите шуфляду.');
 const addresses=new Map(start.parts.map(({key})=>[key,{key}]));
 for(const [key,id] of sourceKeys??[])addresses.set(key,{key,id});
 const original=subset(start.spec,names);
 const result=join(f,addresses,start);
 const to=nicheSlot(result.cell.section,result.cell.level);
 const end=checkedBank(result.fields);
 const included=names.filter(k=>!['handleGroups','dividerJoints','drawerFixing','backDivider'].includes(k)||!same(original[k],end.spec[k]));
 const record={slot:to,origin:slot,row:index,width:face.width,
  before:subset(original,included),joined:subset(end.spec,included)};
 const links={},retained=new Set(),keys=sourceKeys?new Map():null;
 for(const [key,ref] of result.keys){
  if(ref.key!==key)links[key]=ref.key;
  retained.add(ref.key);
  if(ref.id!=null)keys.set(key,ref.id);
 }
 if(Object.keys(links).length)record.links=links;
 for(const [key,id] of sourceKeys??[]){
  if(retained.has(key))continue;
  // This half has no physical part in the wide assembly. Keep its finishes
  // separately so a later save cannot replace them with the other half's.
  const item=current?.items?.find(i=>i.item_id===id);
  if(item&&key.startsWith('shelf-')){
   const detail=subset(item,finishKeys);
   const original=current.originalItems?.find(i=>i.item_id===id);
   if(original&&original.name!==item.name)detail.name=item.name;
   (record.panels??={})[key]=detail;
  }
  (record.released??=[]).push(key);
  (keys.released??=new Map()).set(key,id);
 }
 const history=result.fields.drawerReturns??=[];
 result.fields.drawerReturns=[...history.filter(v=>v.slot!==to),record];
 result.keys=keys;
 return result;
}

export function drawerReturn(f,slot,index){
 if(index!==0||f.drawerBanks?.[slot]?.faces.length!==1)return null;
 return f.drawerReturns?.find(r=>r.slot===slot)??null;
}

// A slot can hold several faces before the join, but the selected wide face
// is always alone. Preserve changes to guides, boxes and handles made later.
function restoreBanks(f,now,r){
 const joined=r.joined.drawerBanks,actual=now.drawerBanks??[];
 for(const [slot,bank] of actual.entries()){
  if(!bank)continue;
  const was=joined[slot];
  if(!was||was.faces.length!==bank.faces.length||was.columnOpening!==bank.columnOpening||was.kind!==bank.kind)throw changed();
  for(const [i,face] of bank.faces.entries()){
   const key='drawer-'+slot+'-'+i+'-face';
   const match=/^drawer-(\d+)-(\d+)-face$/.exec(r.links?.[key]??key);
   if(!match)throw changed();
   const target=f.drawerBanks[+match[1]],row=target?.faces[+match[2]];
   if(!row)throw changed();
   const update=(old,item,into,skip)=>{
    for(const k of new Set([...Object.keys(old),...Object.keys(item)])){
     if(!skip.includes(k)&&!same(old[k],item[k]))assign(into,k,item[k]);
    }
   };
   update(was,bank,target,['faces','coverFixing','height','bottomOffset','columnOpening']);
   update(was.faces[i],face,row,slot===r.slot?['width']:[]);
  }
 }
 if(joined.some((bank,i)=>bank&&!actual[i]))throw changed();
}

function sameLayout(a,b,key){
 if(key!=='nicheSplits')return same(a[key],b[key]);
 const dimensions=s=>s.nicheSplits?.map(zone=>({...zone,columns:zone.columns?.map(({choices,...col})=>col)}));
 return same(dimensions(a),dimensions(b));
}
function restoreHardware(f,now,r,name){
 const was=r.joined[name]??[],active=now[name]??[];
 if(same(was,active))return;
 if(active.length!==was.length)throw changed();
 const coords=['section','level','column','opening','bridge','nested'];
 for(const item of active){
  const before=was.find(old=>old.id===item.id),target=f[name]?.find(old=>old.id===item.id);
  if(!before||!target||coords.some(k=>!same(item[k],before[k])))throw changed();
  for(const key of new Set([...Object.keys(before),...Object.keys(item)]))
   if(!coords.includes(key)&&!same(before[key],item[key]))assign(target,key,item[key]);
 }
}

function shelfMap(spec){
 const table=new Map();
 for(const [s,row] of shelfRows(spec).entries())
  for(const [l,value] of row.entries())table.set('shelf-'+s+'-'+l,value);
 for(const z of spec.nicheSplits??[])for(const [c,col] of (z.columns??[]).entries())
  for(let i=0;i<col.gaps.length-1;i++)table.set('shelf-niche-'+z.section+'-'+z.level+'-'+c+'-'+i,col.choices?.[i]??defaultShelf);
 return table;
}
function restoreSettings(f,now,r){
 const level=levelOf(r.slot);
 const common=key=>key==='shelf-'+sectionOf(r.slot)+'-'+level||key==='shelf-'+sectionOf(r.slot)+'-'+(level-1);
 const old=shelfMap(r.joined),rows=shelfRows(f);
 for(const [key,value] of shelfMap(now)){
  if(same(old.get(key),value)||common(key))continue;
  const dest=r.links?.[key]??key;
  const addr=dest.match(/\d+/g)?.map(Number);
  if(!addr)throw changed();
  const [s,l,c,i]=addr;
  if(c==null){
   if(!rows[s]?.[l])throw changed();
   rows[s][l]=value;f.shelfChoices=rows;
  }else{
   const col=splitAt(f,s,l)?.columns?.[c];
   if(!col||i>=col.gaps.length-1)throw changed();
   (col.choices??=Array(col.gaps.length-1).fill(defaultShelf))[i]=value;
  }
 }
 for(const name of finishes){
  const was=r.joined[name]??{},active=now[name]??{};
  for(const key of new Set([...Object.keys(was),...Object.keys(active)])){
   if(same(was[key],active[key]))continue;
   const dest=r.links?.[key]??key;
   const table=f[name]??={};
   if(name==='partFits'){
    // Keep each half's own fastening, including the removable opposite half.
    const fit={...table[dest]};
    for(const prop of new Set([...Object.keys(was[key]??{}),...Object.keys(active[key]??{})])){
     if((prop!=='shelfFixing'||!common(key))&&!same(was[key]?.[prop],active[key]?.[prop]))assign(fit,prop,active[key]?.[prop]);
    }
    assign(table,dest,Object.keys(fit).length?fit:null);
   }else{
    assign(table,dest,active[key]);
    if(name==='lighting')for(const line of table[dest]??[])if(line.niche)line.niche=r.links?.[line.niche]??line.niche;
   }
  }
  if(f[name]&&!Object.keys(f[name]).length)delete f[name];
 }
}

function oppositeHalf(f,cell,r,keys){
 const {section:s,level:l,column:c,opening:i}=cell;
 const zone=splitAt(f,s,l);
 if(zone?.kind==='drawers')return keys;
 const span=nicheOpenings(f,s)[l];
 const column=side=>columnOpenings(span.bottom,span.top,zone.columns[side],f.thickness);
 const y=c==null?span.top:column(c)[i].top;
 const target=c==null?s+(sectionOf(r.origin)===sectionOf(r.slot)?1:-1):s;
 const rooms=c==null?nicheOpenings(f,target):column(1-c);
 // If the opposite half was an empty bay, split the common cover there too.
 // Never move an existing shelf or install a second board at the same height.
 const j=rooms.findIndex(v=>y-v.bottom>=60&&v.top-y>=60+f.thickness);
 if(j<0)return keys;
 const other=c==null?{section:target,level:j,column:null}:{section:s,level:l,column:1-c,opening:j};
 insertShelves(f,other,1,y-rooms[j].bottom);
 return keysAfterInsertion(keys,other,1);
}

// Build each option on an independent copy. Neither opening the dialog nor
// rejecting a candidate consumes the saved return or the user's source keys.
export function drawerReturnPlan(fields,slot,index,sourceKeys=null,requested=null,finish=result=>result){
 const r=drawerReturn(fields,slot,index);
 if(!r)return null;
 const f=structuredClone(fields),now=checkedBank(f).spec;
 const moved=geometry.some(name=>!sameLayout(now,r.joined,name));
 for(const name of names){
  if(!finishes.includes(name)&&!(name in r.before)&&!(name in r.joined)&&!geometry.includes(name))continue;
  if(['handleGroups','backDivider','dividerJoints'].includes(name)&&!same(now[name],r.joined[name]))throw changed();
  assign(f,name,r.before[name]);
 }
 f.drawerReturns=f.drawerReturns.filter(v=>v.slot!==slot);
 if(!f.drawerReturns.length)delete f.drawerReturns;
 restoreBanks(f,now,r);
 for(const name of ['rods','fittings'])restoreHardware(f,now,r,name);
 restoreSettings(f,now,r);
 let plan=null;
 if(moved){
  const joined={...now};
  for(const name of names)assign(joined,name,r.joined[name]);
  plan=returnPositions(f,joined,now,r,same);
 }
 if(!plan)return {result:finish(completeReturn(f,r,sourceKeys,requested).result)};
 const options=[],issues=[];
 for(const variant of plan.variants){
  try{
   const draft=structuredClone(f);
   const widths=variant.apply(draft);
   const {result,width,built}=completeReturn(draft,r,sourceKeys,requested);
   const shifted=widths[0]!==plan.originalWidths[0];
   const hit=coupeReport(built.spec,built.items,built.fittings).find(v=>v.status==='error'&&v.slot===r.origin&&v.index===r.row);
   // Original drafts remain editable. Do not propose a new post position
   // that would prevent the restored drawer from passing the sliding door.
   if(hit&&shifted)throw Error(accessText(hit));
   if(hit&&!issues.includes(accessText(hit)))issues.push(accessText(hit));
   const label=variant.label+(shifted?' · '+widths.join(' / ')+' мм · фасад '+mmText(width)+' мм':'');
   const next=finish(result);
   const parts=next.fields===draft?built.parts:checkedBank(next.fields).parts;
   options.push({label,result:next,parts,faceKey:'drawer-'+r.origin+'-'+r.row+'-face'});
  }catch(error){issues.push(variant.label+' — '+error.message);}
 }
 const title='Вернуть перегородку · проёмы слева и справа '+plan.originalWidths.join(' / ')+' мм';
 const note=plan.changes.join('. ')+'.'+(issues.length?' '+issues.join(' '):'');
 if(!options.length)throw Error(title+'. '+note);
 return {title,note,options};
}

export function restoreDrawer(fields,slot,index,sourceKeys=null,requested=null){
 const plan=drawerReturnPlan(fields,slot,index,sourceKeys,requested);
 if(plan?.options)throw Object.assign(Error(plan.title+'. '+plan.note),{returnOptions:plan.options});
 return plan?.result??null;
}

function completeReturn(f,r,sourceKeys,requested){
 const cell=bankCell(f,r.origin);
 const saved=f.drawerBanks[r.origin].faces[r.row];
 if(requested!=null&&requested<r.width)saved.width=requested;
 const keys=sourceKeys?new Map():null;
 for(const [key,id] of sourceKeys??[]){
  const original=r.links?.[key]??key;
  if(!keys.has(original)||r.links?.[key])keys.set(original,id);
 }
 for(const key of r.released??[]){
  const id=sourceKeys?.released?.get(key);
  if(id!=null)keys.set(key,id);
 }
 const result=oppositeHalf(f,cell,r,keys);
 if(result&&r.panels)result.returnedPanels=structuredClone(r.panels);
 const built=checkedBank(f);
 if(built.rodIssues?.length)throw Error(built.rodIssues[0]);
 for(const name of finishes)for(const key of Object.keys(f[name]??{}))if(!built.spec[name]?.[key])throw changed();
 return {result:{fields:f,keys:result,cell,index:r.row},width:built.drawerBanks[r.origin].faces[r.row].width,built};
}
