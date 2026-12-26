import * as THREE from './vendor/three.module.js';
import {angleLimit,clearanceSession,drawerStroke,slidingKey,viewingDoor,viewingDoorLabel} from './wardrobe-clearance.mjs';
import {WardrobeMotion} from './wardrobe-motion.mjs';
import {placeCarcass} from './carcass-model.mjs';
import {localPoint} from './blank-bindings.mjs';
import {installedPulls} from './project-checks.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const number=n=>String(Math.round(n*10)/10).replace('.',',');
const hasMotion=it=>viewingDoor(it)||slidingKey(it);

// Work in world coordinates with the new geometry replacing the saved cabinet.
// The preview's meshes supply local handle and hinge geometry, never its pose.
export function openingPass(built,entries,adapter,metadata){
 const placed=Boolean(metadata?.position),s=built.spec;
 const id=built.items[0].item_id.split(':')[0];
 const position={x:0,z:0,rotation:0,...metadata?.position,elevation_mm:s.elevation??0};
 const meta={group_id:id,spec:s,position};
 const group=placeCarcass(built,position).map(it=>({...it,assistant_carcass:meta}));
 const others=placed?adapter.items.filter(it=>it.assistant_carcass?.group_id!==metadata.group_id):[];
 const items=[...group,...others],room=placed?adapter.room:null;
 const angles=new Map(),motion={id,audit:true,degrees:key=>angles.get(key)??0};
 if(placed)motion.externalPulls=installedPulls(others,room,it=>it.module_type==='blank'?null:adapter.template(it));
 const session=clearanceSession(items,entries,room,motion),rows=[];
 const mark=hit=>{
  if(!hit?.point)return null;
  const [x,y,z]=hit.point,p=localPoint({x:x-position.x,z:z-position.z},position.rotation);
  return [p.x,y-position.elevation_mm,p.z];
 };
 const issues=[...new Set([...(built.drawerIssues??[]),...(built.rodIssues??[])])];
 if(built.hingeConflicts?.length&&!issues.length)issues.push('Проверьте пересечения петель с наполнением.');
 for(const leaf of group.filter(viewingDoor)){
  const limit=angleLimit(leaf),{degrees,contact}=session.swing(leaf,0,limit);
  const extra=contact&&session.wallAllowance(leaf,contact.obstacle,limit);
  const name=viewingDoorLabel(leaf);
  angles.set(leaf.item_id,degrees);
  rows.push({id:leaf.item_id,angles:new Map(angles),hit:contact,point:mark(contact),
   text:name+' · '+number(degrees)+'° из '+limit+'°'+(contact?' · '+contact.moving+' задевает '+contact.obstacle+(extra?' · добавьте у стены '+extra+' мм':''):'')});
 }
 // Keep each leaf's full opening check above. For internal drawers use
 // 90° on both doors, or the real stop if a wall/limiter intervenes.
 const fullAngles=new Map(angles);
 const keys=new Set(group.map(slidingKey).filter(Boolean));
 const hidden=s.drawerBanks?.[0]?.hidden;
 if(hidden)motion.hostKey='0-'+hidden.behind;
 if(s.workshop?.magicCorner)keys.add('magic');
 if(s.kitchenBasket?.article==='115611')for(let i=1;i<=s.kitchenBasket.count;i++)keys.add('inner-basket-'+i);
 for(const key of keys){
  const stroke=drawerStroke(items,id,key);
  const item=group.find(it=>slidingKey(it)===key&&it.item_id.endsWith('-face'))??group.find(it=>slidingKey(it)===key);
  const name=/^\d+-\d+$/.test(key)?'Шуфляда '+(Number(key.split('-')[1])+1)+' · блок '+(Number(key.split('-')[0])+1):
   key==='cargo'?'Карго':key==='hutch'?'Шуфляда над столешницей':key==='magic'?'Угловая корзина':'Корзина '+key.split('-').at(-1);
  if(!stroke){issues.push(name+' · ход неизвестен.');continue;}
  const behindReturn=s.drawerBanks?.[Number(key.split('-')[0])]?.hingeInsetMm;
  for(const [id,value] of fullAngles)angles.set(id,behindReturn?Math.min(value,90):value);
  const hit=session.drawer(key),limit=hit?.time??1;
  const check=behindReturn&&[...angles.values()].every(deg=>deg===90)?' · двери 90°':'';
  rows.push({key,id:item?.item_id,hit,point:mark(hit),angles:new Map(angles),limit,hostLimit:motion.hostLimit,
    coupeTarget:motion.coupeTarget,text:name+check+' · '+number(stroke*limit)+' из '+number(stroke)+' мм'+(hit?' · '+(hit.moving??name)+' задевает '+hit.obstacle+(behindReturn?' · остаток хода '+number(stroke*(1-limit))+' мм':''):'')});
 }
 return {id,rows,issues,placed,hidden};
}

export class OpeningTour{
 constructor(preview){
  this.p=preview;
  const box=this.box=element('section');box.dataset.openingTour='';
  box.style.cssText='padding:6px 10px 10px;background:#f4f8f4;font-size:13px;overflow-wrap:anywhere';
  this.button=element('button','Проверить открывание');this.button.type='button';
  this.button.dataset.checkOpening='';this.button.className='secondary';
  this.button.onclick=()=>this.active?this.stop():this.start();
  this.status=element('div');this.status.setAttribute('aria-live','polite');this.status.setAttribute('aria-atomic','true');
  this.results=element('div');this.results.style.cssText='max-height:138px;overflow:auto';
  box.append(this.button,this.status,this.results);preview.root.append(box);box.hidden=true;
 }
 sync(built,current){
  this.stop();this.built=built;this.current=current;
  this.box.hidden=!this.p.adapter.items.some(hasMotion)&&!built.spec.workshop?.magicCorner&&!built.spec.kitchenBasket;
 }
 stop(){
  if(this.timer)clearTimeout(this.timer);
  this.timer=null;
  if(this.original){
   this.p.motion=this.original.motion;this.p.motion.changed=true;
   this.p.facesHidden=this.original.facesHidden;
   this.p.outline.visible=this.original.outline;
   this.original=null;this.p.invalidate();
  }
  this.active=false;this.mark=null;this.report=null;
  this.status.textContent='';this.results.replaceChildren();this.button.textContent='Проверить открывание';
 }
 start(){
  const p=this.p;
  this.stop();this.active=true;this.button.textContent='Остановить';
  this.status.textContent='Проверяю траектории…';
  this.timer=setTimeout(()=>{
   try{
    const report=this.report=openingPass(this.built,p.entries,p.app.adapter,this.current?.metadata);
    this.original={motion:p.motion,facesHidden:p.facesHidden,outline:p.outline.visible};
    p.motion=new WardrobeMotion();p.facesHidden=false;p.outline.visible=false;
    const problems=report.rows.filter(row=>row.hit);
    const scope=report.placed?'Проверены шкаф, стены и соседние модули.':'Проверен сам шкаф. Для проверки стен и соседей разместите его в комнате и откройте на редактирование.';
    const add=(text,bad,review)=>{
     const line=element(review?'button':'div',text);
     if(review){line.type='button';line.onclick=review;}
     line.style.cssText='display:block;width:100%;text-align:left;white-space:normal;height:auto;padding:5px;border:0;border-bottom:1px solid #dfe5df;font-size:12px;background:transparent;color:'+(bad?'#a32312':'#1f513e');
     this.results.append(line);
    };
    add(scope,false);
    for(const issue of report.issues)add(issue,true);
    for(const row of report.rows)add(row.text,!!row.hit,()=>this.review(row));
    this.summary='Проверено движений · '+report.rows.length+' · препятствий '+problems.length+(report.issues.length?' · требуют внимания '+report.issues.length:'');
    this.next(0);
   }catch(e){this.stop();this.status.textContent='Проверка не завершена. '+e.message;}
  },25);
 }
 review(row){
  clearTimeout(this.timer);this.button.textContent='Закрыть проверку';
  this.status.textContent=this.summary+' · '+row.text;
  this.pose(row,1);this.p.invalidate();
 }
 pose(row,progress){
  const m=this.p.motion,r=this.report;
  m.reset();m.show(r.id);m.bindHidden(r.hidden);m.defaultDegrees=0;m.door=1;
  m.angles=new Map(row.angles);
  if(row.key){
   if(row.coupeTarget){m.coupeTarget=row.coupeTarget;m.coupePose=row.coupeTarget.shift.map(v=>v*Math.min(1,progress*2));progress=Math.max(0,progress*2-1);}
   m.requested=row.key;m.limit=row.limit;
   if(m.hostKey&&row.key==='0-2'){
    m.shown=m.hostKey;m.hostLimit=row.hostLimit??1;m.extension=m.hostLimit*Math.min(1,progress*2);
    m.innerExtension=row.limit*Math.max(0,progress*2-1);
   }else{m.shown=row.key;m.extension=row.limit*progress;}
  }else m.angles.set(row.id,row.angles.get(row.id)*progress);
  this.mark=progress===1&&row.hit?row:null;
 }
 next(index){
  const row=this.report.rows[index];
  if(!row){
   const problem=this.report.rows.find(r=>r.hit);
   if(problem)this.review(problem);
   else{this.status.textContent=this.summary;this.button.textContent='Закрыть проверку';}
   return;
  }
  this.status.textContent=(index+1)+' / '+this.report.rows.length+' · '+row.text;
  const reduced=this.p.owner?.reducedMotion?.matches;
  const start=performance.now();
  const animate=()=>{
   const elapsed=performance.now()-start,t=reduced?1:Math.min(1,elapsed/620);
   const back=row.key&&!reduced?Math.min(1,Math.max(0,(elapsed-1040)/450)):0;
   this.pose(row,t*t*(3-2*t)*(1-back));this.p.invalidate();
   if(reduced||elapsed>=(row.key?1490:1040))this.timer=setTimeout(()=>this.next(index+1),reduced?160:60);
   else this.timer=setTimeout(animate,33);
  };
  animate();
 }
 paint(camera){
  const row=this.mark,p=this.p;
  if(!row)return;
  const group=p.entries.get(row.id)?.group;
  if(!row.point&&!group)return;
  const v=row.point?new THREE.Vector3(...row.point).multiplyScalar(.001):new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
  v.project(camera);
  const ctx=p.ctx,w=p.canvas.width,h=p.canvas.height,x=(v.x+1)*w/2,y=(1-v.y)*h/2;
  const size=Math.max(10,w*.022);
  ctx.save();ctx.beginPath();ctx.arc(x,y,size,0,2*Math.PI);
  ctx.fillStyle='#cc271cdc';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='bold '+size*1.6+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('!',x,y);ctx.restore();
 }
}
