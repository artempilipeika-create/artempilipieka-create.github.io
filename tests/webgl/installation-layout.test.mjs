import test from 'node:test';
import assert from 'node:assert/strict';
import {rotateXZ,bounds} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {blankItem,blanksCSV,cuttingSize,updateBlank} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {installationIssues} from '../../backend/v2/cabinet_assets/planner/module-installation.mjs';
import {newNiche,readInstallationGaps,saveInstallationGaps} from '../../backend/v2/cabinet_assets/planner/room-niche.mjs';
import {installationBoard,installationBox,wallFrame,checkLift,liftIntersects,nicheTrimFor,withSiteTrim} from '../../backend/v2/cabinet_assets/planner/installation-layout.mjs';
import {siteTrimControls} from '../../backend/v2/cabinet_assets/planner/installation-controls.mjs';
import {operation,registerEdges} from '../../backend/v2/cabinet_assets/planner/part-register.mjs';

const room={width:4000,depth:4000,height:2700,features:[],setup_complete:true};
const cabinet=(rotation=0)=>({item_id:'w:left',name:'Шкаф',module_type:'blank',rotation,
 ...rotateXZ(0,-1600,rotation),width:1000,depth:600,height:2300,elevation_mm:100,
 assistant_carcass:{group_id:'w',name:'Шкаф',position:{rotation,elevation_mm:0},spec:{feet:{article:'86502'}}}});
const design={kind:'rail',vertical:false,length:900,width:60,thickness:18,offset:40,rise:600,gap:12};
const storage=()=>{const store=new Map();return {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};};
test('Five account defaults only seed a new niche, leaving previous projects independent',()=>{
 const store=storage(),before=newNiche(room,'a'),gaps={left:35,right:30,top:25,bottom:0,rear:48};
 saveInstallationGaps('test',gaps,store);
 const copy=readInstallationGaps('test',store);
 assert.deepEqual(copy,gaps);
 assert.equal(readInstallationGaps('another',store),null);
 const after=newNiche(room,'b',copy);after.gaps.left=50;
 assert.equal(before.gaps.left,0);assert.equal(copy.left,35);
 assert.deepEqual(readInstallationGaps('test',store),gaps);
 assert.throws(()=>saveInstallationGaps('test',{...gaps,rear:-1},store));
 assert.throws(()=>saveInstallationGaps('test',{...gaps,top:0.5},store));
 assert.equal(readInstallationGaps('test',{getItem:()=>'{invalid'}),null);
});
for(const [index,wall] of ['a','b','c','d'].entries())test('Separate mounting boards along wall '+wall,()=>{
 const parent=[cabinet(index*90)],frame=wallFrame(wall,room,installationBox(parent,room));
 assert.equal(frame.gap,100);assert.equal(frame.low,0);
 for(const vertical of [false,true]){
  const it=installationBoard(room,parent,parent,{...design,wall,vertical});
  const f=wallFrame(wall,room,bounds(it,room));
  assert.deepEqual(it.blank_install,{kind:'rail',wall});
  assert.equal(it.assistant_carcass,undefined);
  assert.equal(f.lo,frame.lo+40);
  assert.equal(f.gap,12);assert.equal(f.depth,18);
  assert.equal(f.low,600);assert.equal(f.height,vertical?900:60);
  assert.equal(f.hi-f.lo,vertical?60:900);
  assert.throws(()=>installationBoard(room,parent,[...parent,it],{...design,wall,vertical}),/пересекает/);
 }
 assert.throws(()=>installationBoard(room,parent,parent,{...design,wall,gap:90}),/не хватает/);
 assert.throws(()=>installationBoard(room,parent,parent,{...design,wall,offset:110}),/габарит/);
});
test('Reject occupied walls and openings before inserting the board',()=>{
 const parts=[cabinet()],features=[{kind:'pipe',wall:'a',elevation:0,projection:75,width:80,height:2700,offset:1800}];
 assert.throws(()=>installationBoard({...room,features},parts,parts,{...design,wall:'a'}),/объект/);
 const outlet={...features[0],kind:'socket',projection:25,elevation:590,height:85};
 assert.throws(()=>installationBoard({...room,features:[outlet]},parts,parts,{...design,wall:'a'}),/Розетка/);
});
test('Long and wide stock allowances stay separate from the installed dimensions',()=>{
 const before=blankItem({length:925,partWidth:220,thickness:18,axis:'back',edges:'0000'});
 const item=withSiteTrim(before,40,8);
 assert.deepEqual(cuttingSize(item),{length:965,width:228});
 assert.equal(item.width,925);assert.equal(item.height,220);
 assert.match(operation(item),/Подрезать по месту/);
 assert.deepEqual(registerEdges(item).stock,[965,228]);
 assert.match(blanksCSV([item]),/Подрезать по месту/);
 assert.deepEqual(updateBlank(item,{blank_length_mm:930}).blank_site_trim,item.blank_site_trim);
 assert.deepEqual(withSiteTrim(item,0,0),before);
 assert.throws(()=>withSiteTrim(before,-1,8));
 assert.throws(()=>withSiteTrim(before,2.5,8));
 assert.throws(()=>withSiteTrim({...before,blank_length_mm:2920},100,8));
});
test('Stock allowance editor previews, applies and removes without mutating earlier item',()=>{
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.textContent='';}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(name,val){this[name]=val;}
  get valueAsNumber(){return Number(this.value);}
  nodes(){return [this,...this.children.flatMap(n=>n.nodes())];}
 }
 const prev=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 try{
  const before=blankItem({length:850,partWidth:90,thickness:18,axis:'back',edges:'0000'});
  const api={items:[before],room,material:()=>null};
  const register={app:{adapter:api},edit:(title,fn)=>{api.items=fn();}};
  const root=new Node('div');siteTrimControls(register,before,root);
  const controls=root.nodes(),length=controls.find(n=>n['aria-label']==='Припуск по длине, мм');
  length.value=16;length.oninput();
  assert.ok(controls.some(n=>n.textContent.includes('866 × 90')));
  controls.find(n=>n.textContent==='Применить припуск').onclick();
  assert.equal(api.items[0].blank_site_trim.length_mm,16);
  assert.equal(before.blank_site_trim,undefined);
  const reopen=new Node('div');siteTrimControls(register,api.items[0],reopen);
  reopen.nodes().find(n=>n.textContent==='Снять припуск').onclick();
  assert.deepEqual(api.items[0],before);
 }finally{globalThis.document=prev;}
});
test('The lift checks the moving cabinet, floor supports, headroom and the wall opposite',()=>{
 const c=cabinet();
 const a=checkLift(room,[c],[c],'a');
 assert.equal(a.diagonal,Math.ceil(Math.hypot(2400,600)));
 assert.deepEqual(a.problems,[]);
 assert.equal(checkLift(room,[c],[c],'a',2400).problems.length,1);
 assert.equal(liftIntersects(2400,600,{near:900,far:940,low:1250,high:1300}),true);
 assert.equal(liftIntersects(2400,600,{near:2250,far:2290,low:2200,high:2250}),false);
 const shallow={...room,depth:2400},p={...c,z:-800};
 assert.match(checkLift(shallow,[p],[p],'a').problems[0],/противоположной/);
});
test('A measured lifting niche reports a beam and a neighbouring cabinet on the path',()=>{
 const c=cabinet(),niche={...newNiche(room,'a'),assembly:'lift'};
 const second={...c,item_id:'new',assistant_carcass:undefined,name:'Тумба',width:550,height:740,elevation_mm:0,z:-600};
 const r={...room,measurements:{walls:[{wall:'a',niche,levels:[]}]},
   features:[{kind:'beam',wall:'a',elevation:1270,projection:100,width:120,height:100,offset:1900,wall_gap:1000}]};
 const result=checkLift(r,[c],[c,second],'a');
 assert.deepEqual(result.obstacles,['Балка','Тумба']);
 const scene={room:r,items:[c,second]};
 assert.ok(installationIssues(scene).some(issue=>issue.code==='niche-lift'&&issue.message.includes('Балка')));
 niche.assembly='upright';
 assert.ok(!installationIssues(scene).some(issue=>issue.code==='niche-lift'));
});
test('A measured taper can be applied on the matching filler only',()=>{
 const n=newNiche(room,'a');n.widths_mm=[4000,3980,3970];
 const r={...room,measurements:{walls:[{wall:'a',niche:n,levels:[]}]}};
 const p={...cabinet(),item_id:'w:trim-right-face',blank_axis:'back'};
 assert.equal(nicheTrimFor(p,[p],r),30);
 assert.equal(nicheTrimFor({...p,item_id:'w:trim-left-face'},[p],r),null);
});
