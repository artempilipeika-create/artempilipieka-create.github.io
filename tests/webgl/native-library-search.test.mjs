import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const source=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
const code=source.slice(0,source.lastIndexOf('(function main()'));
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function fixture(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'mf-library-'));
 const root=path.join(temp,'Общая папка'),app=path.join(temp,'settings');fs.mkdirSync(root);
 return {temp,root,app,cleanup:()=>fs.rmSync(temp,{recursive:true,force:true})};
}
function runtime(f,choices=[],extra={}){
 const prompts=[],messages=[];
 const c=vm.createContext({require:name=>name==='fs'&&extra.fs?extra.fs:require(name),process:{env:{LOCALAPPDATA:f.app},platform:process.platform},console:{log:m=>messages.push(m)},UI:{dialogs:{RunDirectorySelectDialog:(title,initial)=>{prompts.push({title,initial});return choices.shift()||'';},ErrorBox:m=>messages.push(m)}}});
 vm.runInContext(code,c);return {c,prompts,messages};
}

test('loft spring locates the actual side drill pattern with and without a FR3D wrapper',()=>{
 const f=fixture();
 try{
  const {c}=runtime(f);
  for(const [article,height,depth] of [['115816',240,25],['115817',160,20]]){
   for(const [angle,anchor] of [[0,{x:100,y:0,z:0}],[90,{x:0,y:-30.5,z:0}],[-90,{x:0,y:0,z:0}]]){
    const raw=[{x:0,y:-height-5.25,z:-depth-9},{x:0,y:-height+10.5,z:-depth},
     {x:0,y:-height-5.25,z:-depth+9},{x:-15,y:-(height===240?61.5:31),z:0},{x:-15,y:-(height===240?86.5:56),z:0}];
    const children=raw.map(p=>({Name:'Саморез AKS 20646',ToGlobal(){
     const q=c.rotateScene(p,angle);
     return {x:q.x+anchor.x,y:q.y+anchor.y,z:q.z+anchor.z};
    }}));
    const root={Count:children.length,Objects:children,SetDefaultTransform(){},ToObject:p=>p};
    const found=c.loftSpringDatum(root,{article});
    assert.ok(c.distance(found.anchor,anchor)<1e-8);
    assert.ok(Math.abs(found.yaw-angle)<1e-8);
   }
  }
 }finally{f.cleanup();}
});
function donor(root,name='Модуль.fr3d',bytes='exact donor'){
 const file=path.join(root,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);
 return {file,item:{source_file:path.basename(name),source_sha256:digest(bytes)}};
}

test('long FR3D paths use one verified temporary file per native insertion',()=>{
 const f=fixture(),{c}=runtime(f),owner={},paths=[],log=[];
 try{
  const deep=path.join(f.root,...Array(6).fill('Библиотека фрагментов и петель кухонных тумб'));
  fs.mkdirSync(deep,{recursive:true});
  const file=path.join(deep,'sample.fr3d'),bytes=Buffer.from('native fragment');
  fs.writeFileSync(file,bytes);
  const item={article:'79B9550',source_sha256:digest(bytes)};
  c.modelIOOperations={LoadFastenerOrFragment(filename,target){
   paths.push(filename);
   assert.equal(target,owner);assert.ok(filename.length<260);
   assert.deepEqual(fs.readFileSync(filename),bytes);return owner;
  }};
  for(let i=0;i<6;i++)assert.equal(c.loadWardrobeFragment(file,owner,item,log),owner);
  assert.equal(new Set(paths).size,6);
  assert.ok(paths.every(p=>!fs.existsSync(p)));
  assert.equal(log.length,6);
  assert.throws(()=>c.loadWardrobeFragment(file,owner,{...item,source_sha256:'a'.repeat(64)}),/SHA-256/);
  c.modelIOOperations.LoadFastenerOrFragment=p=>{paths.push(p);throw Error('CAD refused');};
  assert.throws(()=>c.loadWardrobeFragment(file,owner,item),/CAD refused/);
  assert.equal(paths.length,7);
  assert.ok(!fs.existsSync(paths.at(-1)));
  assert.deepEqual(fs.readFileSync(file),bytes);
 }finally{f.cleanup();}
});
test('Published and packaged importer are byte-identical',()=>{
 assert.equal(source,fs.readFileSync(new URL('../../tools/bazis_import/Martin_Forest_Import_v9_9_8_BLANKS.js',import.meta.url),'utf8'));
});
test('opens a numbered wardrobe export from Downloads and distinguishes upgrade, format and content errors',()=>{
 const f=fixture();
 try{
  const {c}=runtime(f);
  c.process.env.USERPROFILE=f.temp;
  const dir=path.join(f.temp,'Downloads');fs.mkdirSync(dir);
  const file=path.join(dir,'QA_AKS_27_17.11.2026.mf-bazis (4).json');
  const save=p=>fs.writeFileSync(file,'\uFEFF'+JSON.stringify(p));
  const item={source_file:'MF_Trim_Left.fr3d',wardrobe_trim:{kind:'left'},production_note:'Стык по антресоли'};
  const current={format:'martin-forest-bazis-native-v21',minimum_importer:'9.9.42',items:[item]};
  save(current);
  const loaded=c.loadProjectFile();assert.equal(loaded.filename,file);assert.equal(loaded.automatic,true);
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.payload)),current);
  for(let v=2;v<=24;v++){
   const format='martin-forest-bazis-native-v'+v;save({format,items:[item]});assert.equal(c.loadProjectFile().payload.format,format);
  }
  const release=vm.runInContext('IMPORTER_RELEASE',c);
  const upcoming=release.replace(/\d+$/,n=>String(Number(n)+1));
  save({...current,minimum_importer:release});assert.equal(c.loadProjectFile().payload.minimum_importer,release);
  for(const [patch,reason] of [
   [{format:'martin-forest-bazis-native-v22',minimum_importer:upcoming},new RegExp('нужен импортёр '+upcoming.replaceAll('.','\\.')+'.+Запущена версия')],
   [{minimum_importer:'10.0.0'},/нужен импортёр 10\.0\.0/],
   [{format:'martin-forest-bazis-native-v25'},/не поддерживает формат martin-forest-bazis-native-v25/],
   [{format:'other'},/другой тип файла/],[{items:[]},/нет деталей и модулей/],[{items:null},/отсутствует список/]
  ]){
   save({...current,...patch});assert.throws(()=>c.loadProjectFile(),e=>reason.test(e.message)&&e.message.includes(file));
  }
 }finally{f.cleanup();}
});

test('opening an old corner export omits both fixing battens and their notes while retaining unrelated boards',()=>{
 const f=fixture();
 try{
  const {c}=runtime(f);c.process.env.USERPROFILE=f.temp;
  const dir=path.join(f.temp,'Downloads');fs.mkdirSync(dir);
  const panel=(id,key,axis)=>({cabinet_block:{id,name:id,part_name:key},blank_item_id:id+':'+key,blank:{axis},source_file:'board.fr3d'});
  const keep=[panel('base','corner-filler','front'),panel('wall','corner-filler','front'),panel('base','corner-strip-edge-face','front'),panel('base','rail-rear','back'),panel('manual','corner-batten-upper','back')];
  const old=keep.concat(['base','wall'].flatMap(id=>['lower','upper'].map(end=>({...panel(id,'corner-batten-'+end,'back'),production_note:'старое крепление'}))));
  fs.writeFileSync(path.join(dir,'Gola_1050.mf-bazis.json'),JSON.stringify({format:'martin-forest-bazis-native-v24',minimum_importer:'9.9.54',items:old}));
  assert.deepEqual(JSON.parse(JSON.stringify(c.loadProjectFile().payload.items)),keep);
 }finally{f.cleanup();}
});

test('both generations of saved Z1 assemblies resolve to separate, byte-pinned parts at every original axis',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/wardrobe-z1-data.json',import.meta.url)));
 const front=catalog.front,hinge=catalog.hinges.find(h=>h.article==='71T950A'),plate=catalog.plates.find(p=>p.article==='175H3100');
 const oldFront='e9fa21aa56315fb5f463793e812cbe0129da0b062b546f70c0b9901113cf174e';
 const oldSets=['aa1337ec405cb5a2301e4d54790554c737fb8bdb62a23febfb192c099c44762c','2589520907b8c8a1a178226390cf70ff6d576cc9f2024252da1cdb8e43b2dcf9'];
 const f=fixture();
 try{
  const {c}=runtime(f);c.sha256File=file=>fs.readFileSync(file,'utf8');
  for(const p of [front,hinge,plate])donor(f.root,'original/'+p.source_file,p.sha256);
  for(const old of oldSets){
   donor(f.root,'old/'+old+'.fr3d',old);
   const project={items:[]};
   for(const side of ['left','right']){
    project.items.push({source_file:front.source_file,source_sha256:oldFront,wardrobe_z1_front:true,blank_item_id:side});
    for(let j=0;j<5;j++)project.items.push({source_file:'old.fr3d',source_sha256:old,wardrobe_z1_hinge:true,article:hinge.sku,finish:hinge.finish,
     host_blank_id:side+'-wall',joined_panel_id:side,door_side:side,position:{x:0,y:100+150*j,z:280},rotation:90});
   }
   const saved=JSON.stringify(project);const {entries}=c.prepareProject(project,f.root);assert.equal(entries.length,22);
   const components=Array.from(entries,e=>e.item).filter(e=>e.wardrobe_blum_part);
   assert.equal(components.length,20);
   for(let n=0;n<20;n+=2){
    const [h,p]=components.slice(n,n+2);assert.equal(h.source_sha256,hinge.sha);assert.equal(p.source_sha256,plate.sha);
    assert.deepEqual(h.position,p.position);assert.equal(h.mount_blank_id,h.joined_panel_id);assert.equal(p.mount_blank_id,h.host_blank_id);
   }
   assert.equal(JSON.stringify(project),saved);assert.ok(entries.every(e=>path.dirname(e.source)===path.join(f.root,'original')));
   assert.throws(()=>c.separateBlumItems([components[0]]),/одна выбранная/);
   assert.throws(()=>c.separateBlumItems([components[1],components[0],components[1]]),/Повторная/);
   assert.throws(()=>c.separateBlumItems([{...components[0],finish:'ONS'},components[1]]),/отделка/);
  }
  const native={source_sha256:oldFront};assert.equal(c.z1OriginalItem(native).source_sha256,oldFront);
 }finally{f.cleanup();}
});

test('a native failure loading the plate removes the hinge at that point',()=>{
 const f=fixture();try{const {c}=runtime(f);const objects=[],removed=[];
 c.asList=()=>({IndexOf:()=>0});c.placeByFrame=()=>{};
 c.loadWardrobeFragment=(file)=>{if(file==='plate')throw Error('CAD load failed');const ob={};objects.push(ob);return ob;};
 c.objects3d={DeleteObject:obj=>removed.push(obj)};
 assert.throws(()=>c.loadBlumPair([{item:{name:'hinge'},source:'hinge'},{item:{name:'plate'},source:'plate'}],{},[]),/CAD load failed/);
 assert.deepEqual(removed,objects);
 }finally{f.cleanup();}
});

test('native plate and hinge transforms put the pilots into their actual boards for either side and each room rotation',()=>{
 const f=fixture();try{
  const {c}=runtime(f);const catalog=JSON.parse(fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/wardrobe-z1-data.json',import.meta.url)));
  const rot=(v,axis,degrees)=>{const a=degrees*Math.PI/180,co=Math.cos(a),si=Math.sin(a),{x,y,z}=v;
   return axis.x?{x,y:y*co-z*si,z:y*si+z*co}:axis.y?{x:x*co+z*si,y,z:-x*si+z*co}:{x:x*co-y*si,y:x*si+y*co,z};};
  c.objectTransformation={RotateObject(obj,axis,deg){obj.rotations.push([axis,deg]);}};
  for(const product of [catalog.hinges[0],...catalog.plates])for(const side of ['left','right'])for(const rotation of [0,90,180,270]){
   const role=product.shape?'plate':'hinge',sign=side==='left'?1:-1,position={x:427,y:183,z:519};
   const item={source_sha256:product.sha,article:product.sku,finish:product.finish,wardrobe_blum_part:role,
    wardrobe_z1_hinge:role==='hinge',door_side:side,rotation,position};
   const obj={rotations:[],PositionX:0,PositionY:0,PositionZ:0,SetDefaultTransform(){},
    ToGlobal(v){let q=v;for(const [a,d] of this.rotations)q=rot(q,a,d);return {x:q.x+this.PositionX,y:q.y+this.PositionY,z:q.z+this.PositionZ};}};
   c.placeByFrame(obj,null,item,[],{x:0,y:0,z:0});
   const samples=product.shape?product.pilots.map(([depth,height])=>({local:{x:depth,y:height,z:-10},expected:{x:-10*sign,y:height*sign,z:-depth}})):
     [{local:{x:-10,y:6.5,z:0},expected:{x:6.5*sign,y:0,z:10}}];
   for(const {local,expected} of samples){
    const dx=rot(expected,{y:1},-rotation),out=obj.ToGlobal(local);
    for(const a of ['x','y','z'])assert.ok(Math.abs(out[a]-position[a]-dx[a])<.001);
   }
  }
 }finally{f.cleanup();}
});

test('First run chooses the common folder; later script instances remember it without prompting',()=>{
 const f=fixture();try{
  const d=donor(f.root,'Нижние/Ящики/Корпус.FR3D'),before=fs.readFileSync(d.file),{c,prompts}=runtime(f,[f.root]);
  const p=c.prepareProjectWithLibrary({items:[d.item]});assert.equal(p.root,f.root);assert.equal(p.prepared.entries[0].source,d.file);assert.equal(prompts.length,1);
  assert.match(prompts[0].title,/ОБЩУЮ папку/);
  const saved=JSON.parse(fs.readFileSync(path.join(f.app,'MartinForest','bazis-import-settings.json'),'utf8'));assert.equal(saved.libraryRoot,f.root);
  const next=runtime(f);assert.equal(next.c.libraryRoot(),f.root);assert.equal(next.prompts.length,0);assert.deepEqual(fs.readFileSync(d.file),before);
  assert.deepEqual(fs.readdirSync(f.root),['Нижние']);
 }finally{f.cleanup();}
});
test('Moving the whole library triggers re-selection and updates only the per-user preference',()=>{
 const f=fixture();try{
  const first=runtime(f,[f.root]);first.c.libraryRoot();const moved=path.join(f.temp,'Библиотека на новом месте');fs.renameSync(f.root,moved);
  const next=runtime(f,[moved]);assert.equal(next.c.libraryRoot(),moved);assert.equal(next.prompts.length,1);assert.equal(next.c.savedLibraryRoot(),moved);
 }finally{f.cleanup();}
});
test('A still-existing narrow folder can be replaced by its common parent when another donor is missing',()=>{
 const f=fixture();try{
  const a=donor(f.root,'Нижние/А.fr3d','A'),b=donor(f.root,'Верхние/Б.fr3d','B'),{c,prompts}=runtime(f,[path.dirname(a.file),f.root]);
  const payload={items:[a.item,b.item]},before=JSON.stringify(payload),p=c.prepareProjectWithLibrary(payload);
  assert.equal(p.root,f.root);assert.equal(p.prepared.entries.length,2);assert.equal(prompts.length,2);assert.equal(c.savedLibraryRoot(),f.root);assert.equal(JSON.stringify(payload),before);
 }finally{f.cleanup();}
});
test('Cancellation at first selection or at missing-source recovery leaves the model untouched',()=>{
 const f=fixture();try{
  const {c}=runtime(f,['']);assert.equal(c.prepareProjectWithLibrary({items:[{source_file:'missing.fr3d',source_sha256:'a'.repeat(64)}]}),null);
  const recovery=runtime(f,[f.root,'']);assert.equal(recovery.c.prepareProjectWithLibrary({items:[{source_file:'missing.fr3d',source_sha256:'a'.repeat(64)}]}),null);
  let loads=0;c.loadProjectFile=()=>({filename:'/synthetic.json',payload:{items:[{source_file:'missing.fr3d'}]}});c.projectBrief=()=>'';c.saveHandoffText=()=>'';c.assertEmptyTestModel=()=>{};c.importProject=()=>{loads++;};
  vm.runInContext(source.slice(source.lastIndexOf('(function main()')),c);assert.equal(loads,0);
 }finally{f.cleanup();}
});
test('Invalid or corrupt settings recover via selection; choosing a file fails without overwriting settings',()=>{
 const f=fixture();try{
  const {c}=runtime(f,[f.root]);const settings=c.librarySettingsFile();fs.mkdirSync(path.dirname(settings),{recursive:true});fs.writeFileSync(settings,'{broken');assert.equal(c.libraryRoot(),f.root);
  const original=fs.readFileSync(settings),d=donor(f.root),next=runtime(f,[d.file]);assert.throws(()=>next.c.libraryRoot(true),/Папка недоступна/);assert.deepEqual(fs.readFileSync(settings),original);
 }finally{f.cleanup();}
});
test('An unwritable preference folder does not block a valid import or write into the source library',()=>{
 const f=fixture();try{
  fs.writeFileSync(f.app,'not a directory');const d=donor(f.root),r=runtime(f,[f.root]);assert.equal(r.c.prepareProjectWithLibrary({items:[d.item]}).prepared.entries[0].source,d.file);assert.ok(r.messages.some(m=>m.includes('ПАПКА НЕ ЗАПОМНЕНА')));assert.deepEqual(fs.readdirSync(f.root),['Модуль.fr3d']);
 }finally{f.cleanup();}
});
test('Deep nesting, Cyrillic, uppercase extensions, old full paths and renamed files keep exact source bytes',()=>{
 const f=fixture();try{
  const deep=Array.from({length:40},(_,i)=>'п'+i).join('/'),d=donor(f.root,deep+'/Новое имя.FR3D'),r=runtime(f);const original={source_file:'D:\\старое место\\шкаф.fr3d',source_sha256:d.item.source_sha256};
  const prepared=r.c.prepareProject({items:[original]},f.root);assert.equal(prepared.entries[0].source,d.file);assert.equal(prepared.scan.directories,41);assert.equal(r.c.normalizeSourceName('D:\\old\\МОДУЛЬ (2).FR3D'),'модуль.fr3d');
 }finally{f.cleanup();}
});
test('Directory links are searched, cycles and duplicate aliases terminate, broken links are reported',()=>{
 const f=fixture();try{
  const target=path.join(f.temp,'linked-library');fs.mkdirSync(target);const d=donor(target);
  fs.symlinkSync(target,path.join(f.root,'Ссылка'),'junction');fs.symlinkSync(f.root,path.join(target,'Цикл'),'junction');fs.symlinkSync(target,path.join(f.root,'Дубликат'),'junction');fs.symlinkSync(path.join(f.temp,'missing'),path.join(f.root,'Сломанная'),'junction');
  const r=runtime(f),scan=r.c.collectSourceFiles(f.root);assert.equal(scan.files.length,1);assert.equal(scan.directories,2);assert.equal(scan.unreadable.length,1);assert.ok(r.c.resolveSourceFile(f.root,d.item,scan));
 }finally{f.cleanup();}
});
test('Unreadable folders are explained separately from missing files, with no silent partial search',()=>{
 const f=fixture();try{
  const d=donor(f.root,'Закрыто/Модуль.fr3d');const wrapped=Object.create(fs);wrapped.readdirSync=(dir,...args)=>{if(dir===path.dirname(d.file))throw Object.assign(Error('blocked'),{code:'EACCES'});return fs.readdirSync(dir,...args);};
  const {c}=runtime(f,[],{fs:wrapped});assert.throws(()=>c.prepareProject({items:[d.item]},f.root),e=>e.code==='MF_LIBRARY_SOURCES_MISSING'&&e.message.includes('EACCES')&&e.message.includes('Закрыто'));
 }finally{f.cleanup();}
});
test('Different same-named legacy donors are never selected at random; identical copies remain usable',()=>{
 const f=fixture();try{
  const a=donor(f.root,'А/Шкаф.fr3d','A'),b=donor(f.root,'Б/Шкаф.fr3d','B'),{c}=runtime(f);
  assert.throws(()=>c.prepareProject({items:[{source_file:'Шкаф.fr3d'}]},f.root),/несколько разных/);
  assert.equal(c.prepareProject({items:[a.item]},f.root).entries[0].source,a.file);
  fs.writeFileSync(b.file,'A');assert.equal(c.prepareProject({items:[{source_file:'Шкаф.fr3d'}]},f.root).entries.length,1);
 }finally{f.cleanup();}
});
test('A path in the export cannot make the resolver read files outside the selected search tree',()=>{
 const f=fixture();try{
  const d=donor(f.temp,'outside.fr3d'),{c}=runtime(f);assert.equal(c.resolveSourceFile(f.root,{...d.item,source_file:'../outside.fr3d'},c.collectSourceFiles(f.root)),'');
 }finally{f.cleanup();}
});
test('Repeated project items hash each candidate only once per scan',()=>{
 const f=fixture();try{
  donor(f.root,'old.fr3d','old');const d=donor(f.root,'new.fr3d','exact');let reads=0;const wrapped=Object.create(fs);wrapped.readFileSync=(file,...args)=>{if(String(file).endsWith('.fr3d'))reads++;return fs.readFileSync(file,...args);};
  const {c}=runtime(f,[],{fs:wrapped});const item={...d.item,source_file:'renamed.fr3d'};assert.equal(c.prepareProject({items:[item,item,item]},f.root).entries.length,3);assert.ok(reads<=2);
 }finally{f.cleanup();}
});

test('Add a separate donor folder without losing the original library and reuse both after restart',()=>{
 const f=fixture();try{
  const a=donor(f.root,'Нижние/Корпус.fr3d','original');
  donor(f.root,'Верхние/ВМУД1L-1000.ГЛ-340мм.fr3d','previous revision');
  const second=path.join(f.temp,'Новые модули'),b=donor(second,'Верхние/ВМУД1L-1000.ГЛ-340мм.fr3d','corrected');
  const payload={items:[a.item,{...b.item,source_file:'ВМУД1L-1000.ГЛ-340мм(1).fr3d'}]};
  const first=runtime(f,[f.root,second]);const imported=first.c.prepareProjectWithLibrary(payload);
  assert.deepEqual(Array.from(imported.prepared.entries,e=>e.source),[a.file,b.file]);
  const again=runtime(f);assert.equal(again.c.prepareProjectWithLibrary(payload).prepared.entries.length,2);
  assert.equal(again.prompts.length,0);
 }finally{f.cleanup();}
});
test('A repeat selection rescans when the requested FR3D was just added to the same folder',()=>{
 const f=fixture();try{
  const {c}=runtime(f,[f.root]);c.libraryRoot();const content='just copied',name='Новый.fr3d';
  c.UI.dialogs.RunDirectorySelectDialog=()=>{donor(f.root,name,content);return f.root;};
  assert.equal(c.prepareProjectWithLibrary({items:[{source_file:name,source_sha256:digest(content)}]}).prepared.entries.length,1);
 }finally{f.cleanup();}
});
test('a standard 38 mm worktop uses the measured rectangle for each narrower shoulder of the corner',()=>{
 const f=fixture();
 try{
  const {c}=runtime(f),frame={Width:1800,Depth:600},panel={Name:'Столешница'},root={Count:1,SetDefaultTransform(){},Build(){}};
  const points=[[0,0],[1800,0],[1800,0],[1800,600],[1800,600],[0,600],[0,600],[0,0]].map(([x,z])=>({x,y:0,z}));
  c.asList=()=>root;c.walkPanels=(o,visit)=>visit(panel);c.childAt=()=>frame;c.isServiceFrame=()=>true;
  c.historyOperations={RegisterObjectChanging(){}};
  c.readFrame=()=>({min:{x:0,y:0,z:0},size:{x:frame.Width,y:38,z:frame.Depth}});
  let actual,placed;
  c.trimOutline=()=>actual??points;
  c.fitTrimOutline=(r,check)=>{actual=check.points;};c.applyProjectMaterials=()=>[];c.placeByFrame=(r,after,item)=>{placed=item.position;};
  const item={source_sha256:'fea514f1f7c608a2e81ddaf4d5c473451ec0f341b463c4479fb40d7f7b0b3c8f',target:{width:823,height:38,depth:200},position:{x:0,y:820,z:1011.5}};
  c.fitStraightWorktop(root,item,[]);
  assert.equal(frame.Width,823);assert.equal(frame.Depth,200);assert.equal(placed,item.position);
  assert.deepEqual(Array.from(actual,p=>[p.x,p.z]),[[0,0],[823,0],[823,0],[823,200],[823,200],[0,200],[0,200],[0,0]]);
  assert.throws(()=>c.fitStraightWorktop(root,{...item,source_sha256:'wrong'},[]),/столешниц/);
 }finally{f.cleanup();}
});

test('Blum C 550 · the two direct FR3D files only expand in width with two machined 16 mm boards',async()=>{
 const {metalDrawerSystems}=await import('../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs');
 const {c}=runtime({app:os.tmpdir()});
 for(const key of ['legrabox-c','legrabox-inner-c']){
  const {fragment}=metalDrawerSystems[key].sizes[0].kits.find(k=>k.length===550);
  const height=key==='legrabox-c'?195:191;
  const item={source_sha256:fragment.sha,runner_article:'750.5501S',source_file:fragment.source,
   elastic_resize:true,source_default:{width:160,height,depth:10},target:{width:564,height,depth:10},
   metal_drawer_materials:{bottom:{thickness:16},rear:{thickness:16}}};
  const board=(Name,x,y)=>({Name,Thickness:16,Contour:{Min:{x:0,y:0},Max:{x,y}}});
  const panels=[board('Полик',529,540),board('Задняя ст.',526,148)];
  const root={SetDefaultTransform(){},AsList(){return this;},Count:2,Objects:panels};
  let size={x:160,y:height,z:10},anchor;
  c.objectTypeChecker={ObjectIsPanel:o=>panels.includes(o)};
  c.elasticTransformation={GetObjectLocalSize:()=>size,ObjectIsElasticBlock:()=>true,
    ResizeObject:(_,v)=>{size=v;}};
  c.applyProjectMaterials=()=>[];c.applyDonorEdging=()=>{};
  c.placeByFrame=(_,frame,i,log,v)=>{anchor=v;};
  const log=[];
  c.placeDirectRunner(root,item,log);
  assert.deepEqual({...size},{x:564,y:height,z:10});
  assert.deepEqual({...anchor},{x:282,y:0,z:5});
  assert.match(log[0],/529 × 540.*526 × 148/);
  assert.throws(()=>c.placeDirectRunner(root,{...item,target:{...item.target,depth:550}},[]),/исходник/);
  panels[0].Contour.Max.y=490;
  assert.throws(()=>c.placeDirectRunner(root,item,[]),/размеры дна/);
 }
});

test('Blum C 550 · lookup in a sibling library requires the pinned bytes and exact runner identity',async()=>{
 const {metalDrawerSystems}=await import('../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs');
 const f=fixture();
 try{
  const {c}=runtime(f);
  const root=path.join(f.temp,'#_Фрагменты','Kitchen','Modules');
  for(const key of ['legrabox-c','legrabox-inner-c']){
   const {fragment}=metalDrawerSystems[key].sizes[0].kits.find(k=>k.length===550);
   const item={source_sha256:fragment.sha,source_file:fragment.source,runner_article:'750.5501S'};
   const dir=path.join(f.temp,'#_Фрагменты','Крепеж_Фурнитура blum','Antarion','LEGRABOX',fragment.source.split(', L=')[0]+'_BLUMOTION_серый ОРИОН');
   fs.mkdirSync(dir,{recursive:true});
   const file=path.join(dir,fragment.source);
   fs.writeFileSync(file,'Different revision');
   const scan={files:[],roots:[root]};
   assert.equal(c.resolveSourceFile(root,item,scan),'');
   scan.hashes.set(file,fragment.sha);
   assert.equal(c.resolveSourceFile(root,{...item,runner_article:'other'},scan),'');
   assert.equal(c.resolveSourceFile(root,item,scan),file);
  }
 }finally{f.cleanup();}
});

test('24 pinned internal LineBox donors resize across width, correct H88 NL450 on copies only and reject another SKU',async()=>{
 const {metalDrawerSystems}=await import('../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs');
 const {c}=runtime({app:os.tmpdir()});
 const seen=new Set();
 for(const product of Object.values(metalDrawerSystems).filter(p=>p.hiddenOnly)){
  for(const kit of product.sizes[0].kits){
   const {fragment:f,length}=kit,[width,height,depth]=f.frame;
   const item={source_sha256:f.sha,runner_article:kit.hardware[0].article,source_file:f.source,
    elastic_resize:true,source_default:{width,height,depth},target:{width:564,height,depth},
    metal_drawer_materials:{bottom:{thickness:16},rear:{thickness:16}}};
   const needsFix=length===450&&height===143;
   const board=(Name,x,y)=>({Name,Thickness:16,Build(){},Contour:{Min:{x:0,y:-12-y},Max:{x,y:-12},
    Clear(){this.Min={x:Infinity,y:Infinity};this.Max={x:-Infinity,y:-Infinity};},
    AddLine(u,v){this.Min.x=Math.min(this.Min.x,u);this.Min.y=Math.min(this.Min.y,v);
                 this.Max.x=Math.max(this.Max.x,u);this.Max.y=Math.max(this.Max.y,v);}}});
   const panels=[board('Дно AQ LineBox',489,needsFix?431:length-10),board('З/С AQ LineBox',477,height===143?68:183),
    {Name:'Наполнение AQ LineBox',Thickness:.1}];
   const root={SetDefaultTransform(){},AsList(){return this;},Count:3,Objects:panels};
   let size={x:164,y:height,z:depth};
   c.objectTypeChecker={ObjectIsPanel:o=>panels.includes(o)};
   c.elasticTransformation={GetObjectLocalSize:()=>size,ObjectIsElasticBlock:()=>true,ResizeObject:(_,v)=>{size=v;}};
   c.applyProjectMaterials=()=>[];c.applyDonorEdging=()=>{};c.placeByFrame=()=>{};
   const log=[];
   c.placeDirectRunner(root,item,log);
   assert.deepEqual({...size},{x:564,y:height,z:depth});
   assert.equal(panels[0].Contour.Max.y,-12);
   assert.equal(panels[0].Contour.Min.y,-12-(length-10));
   assert.equal(log.some(line=>line.includes('431 → 440')),needsFix);
   assert.equal(c.assemblyPanels(root,item,log).length,2);
   assert.throws(()=>c.placeDirectRunner(root,{...item,runner_article:'other'},[]),/исходник/);
   seen.add(f.sha);
  }
 }
 assert.equal(seen.size,24);
});
