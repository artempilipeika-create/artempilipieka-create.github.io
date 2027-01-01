// Runtime viewing poses in millimetres. The project items are read-only here.
import {magicOffset} from './kitchen-magic-corner.mjs';
import {drawerStroke,foldPose,hingePose,slidingKey,viewingDoor} from './wardrobe-clearance.mjs';
import {poseDishwasher} from './kitchen-machines.mjs';
import {poseLoftHardware} from './kitchen-loft-mesh.mjs';
import {poseVento} from './vento-preview.mjs';
import {posePullouts} from './pullout-view.mjs';
import {jointValue} from './joint-path.mjs';
export {slidingKey as drawerKey};
const rad=Math.PI/180,unit=.001;
const advance=(value,target,amount)=>value<target?Math.min(target,value+amount):Math.max(target,value-amount);
const smooth=v=>v*v*(3-2*v);
export class WardrobeMotion{
  constructor(){this.reset();}
  reset(keepPinned=false){
    if(!keepPinned)this.pinned=new Map();
    this.id=null;this.open=false;this.door=0;this.extension=0;
    this.angles=new Map();this.defaultDegrees=90;this.leaf=null;this.drawer=null;
    this.vento=new Map();this.pullouts=new Map();this.downward=new Set();
    this.contact=null;this.message='';this.limit=1;
    this.requested=null;this.shown=null;this.lastTime=null;this.changed=true;
    this.hostKey=null;this.hostLimit=1;this.innerExtension=0;
    this.coupeTarget=null;this.coupePose=[];this.coupeBlocked=[];
    this.joint=null;
  }
  bindHidden(hidden){
    const key=hidden?'0-'+hidden.behind:null;
    if(key===this.hostKey)return;
    if(this.requested==='0-2'||this.shown==='0-2')this.requested=null;
    this.innerExtension=0;this.hostKey=key;this.hostLimit=1;this.changed=true;
  }
  show(id){
    if(this.id!==id)this.reset(true);
    if(this.pinned.has(id)){
      const {pinned,...saved}=this.pinned.get(id);
      this.pinned.delete(id);
      Object.assign(this,saved);
    }
    this.id=id;this.open=true;this.changed=true;
  }
  // Frozen views live only in this preview. Discard them after scene edits.
  pin(items,room){
    if(!this.id||!this.open)return false;
    this.step(0,true);
    const saved=Object.assign(new WardrobeMotion(),this,{pinned:new Map()});
    this.pinned.set(this.id,saved);
    this.reset(true);
    this.signature=layoutKey(items,room);
    return true;
  }
  reconcile(items,room){
    if(this.pinned.size&&this.signature!==layoutKey(items,room))this.reset();
    else if(this.joint&&this.joint.signature!==layoutKey(items,room))this.reset(true);
  }
  degrees(id){
    const row=this.joint?.byKey.get('door:'+id);
    return row?jointValue(row,this.joint.current):this.angles.get(id)??this.defaultDegrees;
  }
  jointTravel(key){
    const row=this.joint?.byKey.get('drawer:'+key);
    return row?jointValue(row,this.joint.current):0;
  }
  beginJoint(plan,items,room){
    if(!this.open||this.joint||this.door!==1||this.coupeTarget||this.requested||this.shown)
      throw Error('Дождитесь остановки фасадов и задвиньте шуфляды.');
    if(!plan?.moves?.length||!(plan.limit>=0&&plan.limit<=1))throw Error('Проверьте выбранные движения.');
    this.joint={...plan,signature:layoutKey(items,room),current:0,target:plan.limit,byKey:new Map(plan.moves.map(row=>[row.token,row]))};
    for(const {kind,key,end,box} of plan.moves){
      const state={current:0,target:end*plan.limit};
      if(kind==='vento')this.vento.set(key,state);
      if(kind==='pullout')this.pullouts.set(key,{...state,box});
    }
    this.lastTime=null;this.message='';this.contact=null;this.changed=true;
  }
  seekJoint(value,instant=false){
    if(!this.joint||this.joint.finishing||!Number.isFinite(value))return;
    this.joint.target=Math.min(this.joint.limit,Math.max(0,value));
    if(instant)this.stepJoint(0,0,true);
    this.changed=true;
  }
  finishJoint(){
    if(!this.joint)return;
    this.joint.finishing=true;this.joint.target=0;this.contact=null;this.changed=true;
  }
  stepJoint(time,dt,reduced){
    const state=this.joint;
    state.current=reduced?state.target:advance(state.current,state.target,dt/1400);
    const moving=state.current!==state.target;
    this.contact=!state.finishing&&state.current===state.limit?state.contact:null;
    for(const r of state.moves){
      const group=r.kind==='pullout'?this.pullouts:r.kind==='vento'?this.vento:null;
      if(!group)continue;
      const entry=group.get(r.key);
      entry.current=jointValue(r,state.current);entry.target=jointValue(r,state.target);
      if(!moving&&state.finishing)group.delete(r.key);
    }
    if(!moving&&state.finishing)this.joint=null;
    this.lastTime=moving?time:null;this.changed=false;this.dirty=true;
    return moving;
  }
  setDegrees(id,degrees){
    this.angles.set(id,degrees);this.leaf=id;this.door=1;this.changed=true;
  }
  setVento(id,angle,access){
    if(!this.open||this.joint||!Number.isFinite(angle))return;
    if(access)this.useTracks(access,'vento',id);
    this.vento.set(id,{target:Math.max(0,Math.min(90,angle)),current:this.vento.get(id)?.current??0});
    this.changed=true;
  }
  setPullout(f,mm,access){
    if(!this.open||this.joint||!Number.isFinite(mm)||!Number.isFinite(f?.travelMm)||!f.box)return;
    if(access)this.useTracks(access,'pullout',f.id);
    this.pullouts.set(f.id,{box:f.box,target:Math.max(0,Math.min(mm,f.travelMm)),current:this.pullouts.get(f.id)?.current??0});
    this.changed=true;
  }
  useTracks(access,mechanism,id){
    if(this.coupeTarget||this.requested||this.shown)throw Error('Сначала верните двери и наполнение купе в исходное положение.');
    this.coupeTarget={...access,mechanism,hardwareId:id};
  }
  returnHardware(id){
    const row=this.coupeTarget;
    if(!row)return false;
    if(!row.mechanism||row.hardwareId!==id)throw Error('Сначала задвиньте открытый механизм или шуфляду купе.');
    if(row.returning)throw Error('Дождитесь возврата дверей купе.');
    const state=(row.mechanism==='vento'?this.vento:this.pullouts).get(id);
    state.target=0;row.returning=true;this.changed=true;this.contact=null;this.message='';
    return true;
  }
  close(){
    this.finishJoint();
    this.open=false;this.requested=null;this.contact=null;this.message='';this.changed=true;
    for(const state of this.vento.values())state.target=0;
    for(const state of this.pullouts.values())state.target=0;
  }
  toggleDrawer(key,limit=1){
    if(!this.open||this.joint||!key)return;
    this.requested=this.requested===key||this.requested==='0-2'&&key===this.hostKey?null:key;
    this.limit=Math.max(0,Math.min(1,limit));this.drawer=key;this.changed=true;
  }
  step(time,reduced=false){
    const dt=this.lastTime==null?0:Math.min(80,Math.max(0,time-this.lastTime));
    if(this.joint){
      const moving=this.stepJoint(time,dt,reduced);
      if(this.open||moving)return moving;
      this.changed=true;
    }
    if(this.coupeTarget?.mechanism)return this.stepHardware(time,dt,reduced);
    if(this.coupeTarget)return this.stepCoupe(time,dt,reduced);
    const oldDoor=this.door,oldExtension=this.extension,oldShown=this.shown,oldInner=this.innerExtension;
    let deploying=false,lowered=false;
    for(const state of this.pullouts.values()){
      const before=state.current;
      if(reduced)state.current=state.target;
      else if(this.door===1||state.target<state.current)state.current=advance(state.current,state.target,dt*.7);
      if(state.current!==before)this.changed=true;
      if(state.current!==state.target)deploying=true;
      if(state.current)lowered=true;
    }
    for(const state of this.vento.values()){
      const before=state.current;
      if(reduced)state.current=state.target;
      else if(this.door===1||state.target<state.current)state.current=advance(state.current,state.target,dt*90/950);
      if(state.current!==before)this.changed=true;
      if(state.current!==state.target)deploying=true;
      if(state.current)lowered=true;
    }
    const inner=this.hostKey&&this.requested==='0-2';
    const target=inner?this.hostKey:this.requested,limit=inner?this.hostLimit:this.limit;
    // Keep the outside front open while the inner runner moves in either direction.
    if(reduced){
      this.door=Number(this.open);this.shown=target;this.extension=target?limit:0;
      this.innerExtension=inner?this.limit:0;
    }else if(!inner&&this.innerExtension){
      this.innerExtension=advance(this.innerExtension,0,dt/300);
    }else{
      if(this.open||!this.extension&&!lowered)this.door=advance(this.door,Number(this.open),dt/380);
      if(this.shown!==target){
        this.extension=advance(this.extension,0,dt/(this.shown==='magic'?1350:300));
        if(!this.extension)this.shown=target;
      }
      if(this.shown&&this.shown===target&&this.door===1){
        if(inner&&this.extension===limit)this.innerExtension=advance(this.innerExtension,this.limit,dt/300);
        else this.extension=advance(this.extension,limit,dt/(this.shown==='magic'?1350:300));
      }
    }
    if(!this.open&&!this.door&&!this.extension)this.id=null;
    this.dirty=this.changed||oldDoor!==this.door||oldExtension!==this.extension||oldShown!==this.shown||oldInner!==this.innerExtension;
    this.changed=false;
    const moving=deploying||this.door!==Number(this.open)||this.shown!==target||this.extension!==(target?limit:0)||this.innerExtension!==(inner?this.limit:0);
    this.lastTime=moving?time:null;
    return moving;
  }
  // The door pose stays fixed throughout the actual stroke. A request to
  // close midway first returns the accessory, then sends both tracks home.
  stepHardware(time,dt,reduced){
    const row=this.coupeTarget,vento=row.mechanism==='vento';
    const state=(vento?this.vento:this.pullouts).get(row.hardwareId);
    const closing=!this.open||row.returning,shift=row.shift.map(v=>closing?0:v);
    if(closing)state.target=0;
    const amount=dt*(vento?90/950:.7);
    if(reduced)state.current=state.target;
    else if(closing)state.current=advance(state.current,0,amount);
    if(!closing||!state.current){
      const delta=shift.map((v,i)=>v-(this.coupePose[i]??0));
      const distance=Math.max(0,...delta.map(Math.abs));
      const progress=reduced||distance<.0001?1:Math.min(1,dt*2/distance);
      this.coupePose=shift.map((v,i)=>progress===1?v:v-delta[i]*(1-progress));
      this.coupeBlocked=closing?[]:row.contacts.map(c=>c.i);
      if(!closing&&!reduced&&progress===1)state.current=advance(state.current,state.target,amount);
    }
    this.door=Number(this.open);this.dirty=true;this.changed=false;
    const moving=state.current!==state.target||shift.some((n,i)=>n!==this.coupePose[i]);
    if(!moving&&closing){this.coupeTarget=null;if(!this.open)this.id=null;}
    this.lastTime=moving?time:null;
    return moving;
  }
  stepCoupe(time,dt,reduced){
    const row=this.coupeTarget,goal=this.open&&this.requested===row.key?row:null;
    const shift=row.shift.map((v,i)=>goal?v:0);
    const delta=shift.map((v,i)=>v-(this.coupePose[i]??0)),distance=Math.max(0,...delta.map(Math.abs));
    const key=goal?.key??null;
    // Keep both tracks stationary until the old drawer has retracted. Use
    // a common interpolation fraction so adjacent doors cannot overtake.
    if(!reduced&&this.extension&&(key!==this.shown||distance>.0001)){
      this.extension=advance(this.extension,0,dt/300);
    }else{
      const progress=reduced||distance<.0001?1:Math.min(1,dt*2/distance);
      this.coupePose=shift.map((v,i)=>progress===1?v:v-delta[i]*(1-progress));
      this.coupeBlocked=goal?.contacts.map(c=>c.i)??[];
      this.shown=progress===1?key:null;
      this.extension=advance(this.extension,this.shown?this.limit:0,reduced?1:dt/300);
    }
    this.door=Number(this.open);this.dirty=true;this.changed=false;
    const moving=this.shown!==key||this.extension!==(goal?this.limit:0)||shift.some((v,i)=>this.coupePose[i]!==v);
    if(!moving&&!goal){this.coupeTarget=null;if(!this.open)this.id=null;}
    this.lastTime=moving?time:null;
    return moving;
  }
  pose(entries,items){
    if(!this.pinned.size)return this.poseGroup(entries,items);
    const held=new Map();
    const active=[];
    for(const it of items){
      const id=it.assistant_carcass?.group_id;
      if(!this.pinned.has(id)){active.push(it);continue;}
      if(!held.has(id))held.set(id,[]);
      held.get(id).push(it);
    }
    this.poseGroup(entries,active);
    for(const [id,parts] of held)this.pinned.get(id).poseGroup(entries,parts);
  }
  poseGroup(entries,items){
    const innerTravel=this.innerExtension?drawerStroke(items,this.id,'0-2')*unit*this.innerExtension:0;
    const travel=this.shown?drawerStroke(items,this.id,this.shown)*unit*this.extension:0;
    for(const it of items){
      const g=entries.get(it.item_id)?.group;
      if(!g)continue;
      const active=Boolean(this.id)&&it.assistant_carcass?.group_id===this.id;
      if(!active&&!g.userData.wardrobePosed)continue;
      if(it.item_id.endsWith(':top')&&it.assistant_carcass?.spec?.fittings?.length){
        poseVento(g,active?this.vento:null);g.userData.wardrobePosed=active;
        const spec=it.assistant_carcass.spec;
        posePullouts(g,active?this.pullouts:null,spec.height-(it.height??spec.thickness));
      }
      if(g.slidingKit){
        const kit=g.slidingKit;
        // Show the actual sliding path and any blocked leaves during drawer checks.
        kit.visible=!(active&&this.open&&!this.coupeTarget);
        for(const piece of kit.children){
          const d=piece.userData.modus;
          if(!d||d.door<0)continue;
          d.home??=piece.position.x;
          piece.position.x=d.home+(active?(this.coupePose[d.door]??0)*unit:0);
        }
        kit.markBlocked?.(active?this.coupeBlocked:[]);
        g.userData.wardrobePosed=active;
      }
      if(g.userData.dishwasherDoor){poseDishwasher(g,active?smooth(this.door):0);g.userData.wardrobePosed=active;continue;}
      if(it.item_id.endsWith(':bottom')&&(it.assistant_carcass?.spec?.kitchenBasket||it.assistant_carcass?.spec?.workshop?.magicCorner)){
        for(const piece of g.children){
          const corner=piece.userData.magicCorner;
          if(corner){
            const shift=magicOffset(corner.role,corner.sign,active&&this.shown==='magic'?this.extension:0);
            piece.position.x=corner.x+shift.x*unit;piece.position.z=corner.z+shift.z*unit;
          }
          const inner=piece.userData.innerBasket;
          if(inner)piece.position.z=inner.closed+(active&&inner.key===this.shown?travel:0);
        }
        g.userData.wardrobePosed=active;
      }
      const main=it.item_id.includes(':fold-return-door-')&&items.find(p=>p.item_id===it.item_id.replace(':fold-return-',':'));
      const leaf=main||viewingDoor(it),key=slidingKey(it);
      if(!leaf&&!key)continue;
      let angle=0,pitch=0,dx=0,dy=0,dz=0;
      if(leaf&&active){
        const meta=it.assistant_carcass;
        const key=meta?.spec?.kitchenHF?meta.group_id+':door-upper-left':it.item_id;
        const p=main?foldPose(main,it.depth,this.degrees(main.item_id)*smooth(this.door)):hingePose(it,this.degrees(key)*smooth(this.door),this.downward.has(it.item_id));
        angle=p.a;pitch=p.pitch??0;dx=p.dx*unit;dy=(p.dy??0)*unit;dz=p.dz*unit;
      }
      const slide=active&&key&&this.joint?this.jointTravel(key)*unit:
        active&&key&&key===this.shown?travel:active&&key==='0-2'?innerTravel:0;
      if(key){
        dz+=slide;
        for(const part of g.children)if(part.userData.drawerRail)part.position.z=(part.userData.railClosedZ??0)+(part.userData.railTravel-1)*slide;
      }
      const base=-(it.rotation||0)*rad;
      g.position.x=it.x*unit+dx*Math.cos(base)+dz*Math.sin(base);
      g.position.z=it.z*unit-dx*Math.sin(base)+dz*Math.cos(base);
      if(leaf){
        g.rotation.order='YXZ';
        g.rotation.x=pitch;
        g.position.y=(it.elevation_mm??0)*unit+dy;
        poseLoftHardware(g,pitch,dy,dz);
      }
      g.rotation.y=base+angle;
      g.userData.wardrobePosed=active;
    }
  }
}

function layoutKey(items,room){
  return JSON.stringify([room?.width,room?.depth,room?.height,room?.features,room?.measurements?.contour,
    items.map(it=>[it.item_id,it.width,it.depth,it.height,it.x,it.z,it.elevation_mm,it.rotation,it.blank_front_frame,
      it.item_id?.endsWith(':top')?[it.assistant_carcass?.spec?.fittings,it.assistant_carcass?.spec?.coupeMS161]:null])]);
}
