// Martin Forest • Сверка открытой модели с сайтом, редакция 2.
// Откройте сохранённую модель, запустите сценарий и выберите исходную
// выгрузку *.mf-bazis.json. Отчёт создаётся рядом, данные остаются локально.
(function(){
'use strict';
const fs=require('fs');
function vector(p){
 if(!p||![p.x,p.y,p.z].every(Number.isFinite))throw Error('Не удалось определить оси панели.');
 return p;
}
function asList(obj) {
  try {
    if (typeof obj.AsList === 'function') return obj.AsList();
  } catch (_) {}
  return obj;
}
function childAt(list, index) {
  try { const child = list.Objects[index]; if (child) return child; } catch (_) {}
  try { if (typeof list.Objects === 'function') return list.Objects(index); } catch (_) {}
  return null;
}
function walkPanels(obj, callback, seen) {
  if (!obj) return;
  seen = seen || new Set();
  let key = null;
  try { key = obj; if (seen.has(key)) return; seen.add(key); } catch (_) {}
  // Do not swallow material-assignment/readback failures inside a type probe.
  let isPanel = false;
  try { isPanel = objectTypeChecker.ObjectIsPanel(obj); } catch (_) {}
  if (isPanel) callback(obj);
  let list = null;
  try { list = obj.AsList(); } catch (_) {}
  if (!list) return;
  let count = 0;
  try { count = Number(list.Count) || 0; } catch (_) { return; }
  for (let i = 0; i < count; i++) {
    const child = childAt(list, i);
    if (!child) throw new Error('Не прочитан вложенный объект ' + i + ': ' + String(obj.Name || 'блок'));
    if (child && child !== obj) walkPanels(child, callback, seen);
  }
}
function rotateScene(v, degrees) {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: v.x*c - v.z*s, y: v.y, z: v.x*s + v.z*c };
}
function profilePoint(root, obj, p) {
  return vector(root.ToObject(obj.ToGlobal(p)), 'profile.point');
}
function panelEdgeLocations(root,panel,rotation=0,tolerance=.1){
 const contour=panel.Contour,segments=[];
 for(let i=0;i<Number(contour?.Count||0);i++){
  const line=childAt(contour,i);
  if(!line?.Pos1||!line.Pos2)continue;
  const point=p=>rotateScene(profilePoint(root,panel,{x:p.x,y:p.y,z:0}),-rotation);
  segments.push({elem:i,a:point(line.Pos1),b:point(line.Pos2)});
 }
 if(!segments.length)return null;
 const points=segments.flatMap(({a,b})=>[a,b]);
 const limits=Object.fromEntries(['x','y','z'].map(axis=>{
  const values=points.map(p=>p[axis]);return [axis,[Math.min(...values),Math.max(...values)]];
 }));
 const size=Object.fromEntries(Object.entries(limits).map(([axis,[lo,hi]])=>[axis,hi-lo]));
 const axis=['x','y','z'].find(dir=>size[dir]<.1);
 if(!axis)return null;
 const plane=['x','y','z'].filter(dir=>dir!==axis);
 for(const segment of segments){
  segment.sides=plane.flatMap(dir=>limits[dir].flatMap((bound,i)=>
   Math.abs(segment.a[dir]-bound)<tolerance&&Math.abs(segment.b[dir]-bound)<tolerance?[dir+(i?'+':'-')]:[]));
 }
 return {axis,plane,size,segments};
}
const RELEASE_EDGE_SIDES={'x-':'Лево','x+':'Право','y-':'Низ','y+':'Верх','z-':'Зад','z+':'Перед'};

function releaseEdges(model,part){
  const {panel,rotation}=part;
  if(!panel.Butts?.Count)return [];
  const geometry=panelEdgeLocations(model,panel,rotation,2);
  return Array.from({length:panel.Butts.Count},(_,i)=>{
    const butt=panel.Butts.Butts[i];
    const sides=geometry?.segments.find(line=>line.elem===Number(butt.ElemIndex))?.sides;
    const side=sides?.length===1?RELEASE_EDGE_SIDES[sides[0]]:null;
    return {butt,side,thickness:Number(butt.Thickness),clip:butt.ClipPanel===true};
  });
}
function nativeDrilling(model, parts, release) {
  if(!parts.length)return null;
  const drilling=fastenerOperations.NewHoleDrilling();
  for(const {panel} of parts)drilling.AddBody(panel);
  drilling.AddFasteners(model);
  drilling.DrillHoles();
  const round=v=>Math.round(Number(v)*1e5)/1e5;
  return {schema:1,panels:parts.map(part=>{
    const {panel,module,mark,item}=part;
    const info=drilling.Bodies.FindBodyInfo(panel);
    if(!info)throw Error('БАЗИС не вернул данные панели «'+panel.Name+'».');
    const min=panel.Contour.Min,max=panel.Contour.Max,zMin=Number(panel.GMin.z);
    const size=[round(max.x-min.x),round(max.y-min.y),round(panel.Thickness)];
    if(size.some(v=>!Number.isFinite(v)||v<=0)||!Number.isFinite(zMin))throw Error('Некорректный контур панели.');
    const holes=[];
    for(let i=0;i<info.Holes.Count;i++){
      const h=info.Holes.Items[i],p=h.Position,n=h.Direction,a=panel.ToObject(p);
      const b=panel.ToObject({x:p.x+n.x,y:p.y+n.y,z:p.z+n.z});
      const coords=[a.x-min.x,a.y-min.y,a.z-zMin,b.x-a.x,b.y-a.y,b.z-a.z,h.Diameter,h.Depth].map(round);
      if(coords.some(v=>!Number.isFinite(v))||coords[6]<=0||coords[7]<=0)throw Error('Некорректная присадка панели.');
      const [x,y,z,dx,dy,dz,diameter,depth]=coords;
      holes.push({x,y,z,dx,dy,dz,diameter,depth});
    }
    return {mark,module,item,name:String(panel.Name).replace(/^(?:(?:M|Ц|СТ)\d+_)+/u,'').slice(0,250),
      material:String(panel.MaterialName||'').slice(0,250),size,holes,
      ...(release?{edges:releaseEdges(model,part).map(({side,thickness,clip})=>({side,thickness,clip}))}:{})};
  })};
}

function fittingReference(item,index){
  if(!item||!Number.isInteger(index)||index<0||!item.source_sha256||
     ![item.wardrobe_fitting,item.wardrobe_lira,item.wardrobe_gola_mount,item.wardrobe_handle,item.wardrobe_profile,
       item.wardrobe_rod,item.aks_kind,item.wardrobe_blum_part,item.kitchen_loft_hardware].some(Boolean))return '';
  return JSON.stringify([index,String(item.source_sha256),String(item.host_blank_id||item.joined_panel_id||item.cabinet_block?.key||'')]);
}
// A 100 mm local basis avoids Euler-angle ambiguity, even for reflected fittings.
// These fields are diagnostic. Never use them to rebuild the native model.
function referenceFrame(model,obj){
 try{
  return [[0,0,0],[100,0,0],[0,100,0],[0,0,100]].flatMap(([x,y,z])=>{
   const p=model.ToObject(obj.ToGlobal({x,y,z}));
   return [p.x,p.y,p.z].map(measure);
  });
 }catch{return null;}
}
function measure(v){
 if(!Number.isFinite(v)||Math.abs(v)>1e7)throw Error('Не прочитана координата модели.');
 return Math.round(v*1e5)/1e5;
}
function outline(list){
 const length=Number(list.Count);
 if(!Number.isInteger(length)||length<1||length>2048)throw Error('Не прочитан контур.');
 return Array.from({length},(_,i)=>{
  const segment=childAt(list,i),a=segment.Pos1,b=segment.Pos2;
  const flag=name=>typeof segment[name]==='function'?segment[name]():segment[name];
  if(flag('IsArc')===true||flag('IsCircle')===true||flag('IsLine')===false)
   throw Error('Криволинейный контур требует ручной сверки.');
  return [a.x,a.y,b.x,b.y].map(measure);
 });
}
function readGeometry(model,panel){
 const out={frame:referenceFrame(model,panel),outline:null,cuts:null};
 try{out.outline=outline(panel.Contour);}catch{}
 try{
  const count=Number(panel.Cuts.Count);
  if(Number.isInteger(count)&&count>=0&&count<=512){
   out.cuts=Array.from({length:count},(_,i)=>{
    const cut=panel.Cuts.Cuts[i];
    return {name:String(cut.Name||'').slice(0,160),type:String(cut.CutType).slice(0,60),
     path:outline(cut.Trajectory),section:outline(cut.Contour)};
   });
  }
 }catch{}
 return out;
}
function checkFittings(model,doc){
 const expected=new Map(),seen=new Set();
 if(doc.production_release||doc.assembly_delivery)return null;
 doc.items.forEach((item,index)=>{
  const key=fittingReference(item,index);
  if(key)expected.set(key,{number:index+1,label:String(item.name||'Фурнитура').slice(0,160),key,count:0,frame:null});
 });
 if(!expected.size)return null;
 let unknown=0,unreadable=0;
 function visit(obj){
  if(!obj||seen.has(obj))return;
  seen.add(obj);
  try{
   const key=objectData.GetObjectUserProperties(obj)?.get('MF.Fitting.Source');
   if(key&&expected.has(key)){
    const row=expected.get(key);
    row.count++;
    row.frame=row.count===1?referenceFrame(model,obj):null;
   }
   else if(key)unknown++;
  }catch{unreadable++;}
  const list=asList(obj);
  for(let i=0;i<Number(list.Count||0);i++){
   const child=childAt(list,i);
   if(child)visit(child);else unreadable++;
  }
 }
 visit(model);
 return {rows:[...expected.values()],unknown,unreadable};
}
// Source panels use the width as local X and length as local Y. Match
// both signed basis vectors, not only the normal of the original plane.
function originalAxes(frame,axis,rotation){
 const expected={side:[[0,0,1],[0,1,0]],horizontal:[[0,0,1],[1,0,0]],
  front:[[1,0,0],[0,1,0]],back:[[0,-1,0],[1,0,0]]}[axis];
 if(!frame||!Array.isArray(expected))return false;
 return expected.every((direction,i)=>{
  const [x,y,z]=direction.map((_,j)=>frame[(i+1)*3+j]-frame[j]);
  const local=rotateScene({x,y,z},-rotation);
  return [local.x,local.y,local.z].every((v,k)=>Math.abs(v-100*direction[k])<.001);
 });
}
function collect(model,doc){
 if(!/^martin-forest-bazis-native-v[1-9]\d*$/.test(doc?.format)||!Array.isArray(doc.items))
  throw Error('Выберите исходную выгрузку .mf-bazis.json.');
 const expected=new Map(),parts=[],seen=new Set();
 for(const entry of doc.items){
  const id=entry.blank_item_id;
  if(!id||!entry.blank)continue;
  if(typeof id!=='string'||expected.has(id)||id.length>400)throw Error('Неоднозначный код исходной панели.');
  expected.set(id,entry);
 }
 let other=0;
 walkPanels(model,panel=>{
  const properties=objectData.GetObjectUserProperties(panel),item=properties?.get('MF.Panel.ID');
  const source=expected.get(item);
  if(!source){other++;return;}
  if(seen.has(item))throw Error('В модели повторяется панель «'+panel.Name+'». Откройте одну редакцию и проверьте копии.');
  seen.add(item);
  const mark=properties.get('Позиция конструктора');
  if(typeof mark!=='string'||!mark||mark!==String(panel.Designation))
   throw Error('Отличается маркировка панели «'+panel.Name+'». Сверьте позицию вручную.');
  const rotation=Number(source.rotation||0);
  if(![0,90,180,270].includes(rotation))throw Error('Проверьте поворот панели.');
  parts.push({panel,module:mark.split('-')[0],mark,item,rotation});
 });
 if(!parts.length)throw Error('Нет панелей с кодами этой выгрузки. Используйте импортёр 9.9.103 или новее.');
 const report=nativeDrilling(model,parts,true);
 report.kind='mf-reopened-1';
 report.geometryVersion=2;
 report.outside=other;
 report.fittings=checkFittings(model,doc);
 report.missing=Array.from(expected.keys()).filter(id=>!seen.has(id));
 for(const [i,row] of report.panels.entries()){
  const {panel,item,rotation}=parts[i],axis=expected.get(item).blank.axis;
  row.geometry=readGeometry(model,panel);
  const geometry=panelEdgeLocations(model,panel,rotation);
  const grain=panel.TextureOrientation;
  const vertical=typeof TextureOrientation==='undefined'?2:TextureOrientation.Vertical;
  const horizontal=typeof TextureOrientation==='undefined'?1:TextureOrientation.Horizontal;
  if(grain===vertical||grain===horizontal)row.grain=grain===vertical?'length':'width';
  // Reject changed planes or non-rectangular outlines for automatic edits.
  const plane={horizontal:'y',side:'x',front:'z',back:'z'}[axis];
  row.axis=axis;
  row.axesVerified=originalAxes(row.geometry.frame,axis,rotation);
  row.rectangle=Boolean(row.axesVerified&&row.geometry.outline?.length===4&&geometry&&plane&&geometry.axis===plane&&geometry.segments.length===4&&
    geometry.segments.every(s=>s.sides.length===1)&&new Set(geometry.segments.flatMap(s=>s.sides)).size===4);
 }
 return report;
}
try{
 const file=UI.dialogs.RunOpenFileDialog({extensions:['json'],initialDir:'',title:'Martin Forest · Выберите исходный файл .mf-bazis.json'});
 if(!file)return;
 if(!/\.mf-bazis(?:\s*\(\d+\))?\.json$/i.test(file))throw Error('Выберите файл .mf-bazis.json.');
 const data=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
 const result=collect(currentFileData.model,data);
 const name=file.replace(/\.json$/i,'')+'.'+Date.now()+'.mf-return.json';
 const text=JSON.stringify(result);
 if((typeof Buffer!=='undefined'?Buffer.byteLength(text,'utf8'):text.length)>12*1024*1024)
  throw Error('Отчёт больше 12 МБ. Для сверки подготовьте отдельную модель выбранного шкафа.');
 fs.writeFileSync(name,text,{encoding:'utf8',flag:'wx'});
 if(fs.readFileSync(name,'utf8')!==text)throw Error('Не удалось проверить сохранение отчёта.');
 UI.dialogs.MessageBox('Отчёт для сверки на сайте\n'+name+'\nПанелей · '+result.panels.length+
  '\nНет в модели · '+result.missing.length+'\nВне сверки · '+result.outside+
  '\nОткройте в конструкторе «Сверка с БАЗИС».');
}catch(e){UI.dialogs.ErrorBox('Martin Forest · '+e.message);}
})();
