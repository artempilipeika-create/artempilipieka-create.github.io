import * as THREE from './vendor/three.module.js';
import {testOpenings,hasMotion} from './opening-audit.mjs';
import {WardrobeMotion} from './wardrobe-motion.mjs';
import {placeCarcass} from './carcass-model.mjs';
import {installedPulls} from './project-checks.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});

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
 const handles=placed?installedPulls(others,room,it=>it.module_type==='blank'?null:adapter.template(it)):[];
 return testOpenings({group,items,entries,room,id,s,position,placed,built,handles});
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
 start(fittingId=null){
  const p=this.p;
  this.stop();this.active=true;this.button.textContent='Остановить';
  this.status.textContent='Проверяю траектории…';
  this.timer=setTimeout(()=>{
   try{
    const report=this.report=openingPass(this.built,p.entries,p.app.adapter,this.current?.metadata);
    if(fittingId){
     report.rows=report.rows.filter(row=>row.vento===fittingId||row.pullout?.id===fittingId);
     if(!report.rows.length)throw Error(report.issues.join(' ')||'Проверьте выбранный механизм.');
     report.focused=true;
    }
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
    for(const row of report.rows)add(row.text,!!row.hit||!!row.coupeTarget&&row.coupeTarget.status!=='ok',()=>this.review(row));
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
  if(row.coupeTarget){
   m.coupeTarget=row.coupeTarget;m.coupePose=row.coupeTarget.shift.map(v=>v*Math.min(1,progress*2));
   m.coupeBlocked=row.coupeTarget.contacts.map(c=>c.i);progress=Math.max(0,progress*2-1);
  }
  if(row.pullout){
   m.pullouts.set(row.pullout.id,{box:row.pullout.box,current:row.travel*progress,target:row.travel});
  }else if(row.vento){
   m.vento.set(row.vento,{current:row.degrees*progress,target:row.degrees});
  }else if(row.key){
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
   const interior=row.key||row.vento||row.pullout;
   const back=interior&&!reduced&&!this.report.focused?Math.min(1,Math.max(0,(elapsed-1040)/450)):0;
   this.pose(row,t*t*(3-2*t)*(1-back));this.p.invalidate();
   if(this.report.focused&&t===1){this.review(row);return;}
   if(reduced||elapsed>=(interior?1490:1040))this.timer=setTimeout(()=>this.next(index+1),reduced?160:60);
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
