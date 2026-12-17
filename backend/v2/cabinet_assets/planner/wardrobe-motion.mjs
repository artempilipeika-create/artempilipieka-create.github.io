// Runtime viewing poses in millimetres. The project items are read-only here.
import {magicOffset} from './kitchen-magic-corner.mjs';
import {drawerStroke,foldPose,hingePose,slidingKey,viewingDoor} from './wardrobe-clearance.mjs';
import {poseDishwasher} from './kitchen-machines.mjs';
import {poseLoftHardware} from './kitchen-loft-mesh.mjs';
export {slidingKey as drawerKey};
const rad=Math.PI/180,unit=.001;
const advance=(value,target,amount)=>value<target?Math.min(target,value+amount):Math.max(target,value-amount);
const smooth=v=>v*v*(3-2*v);
export class WardrobeMotion{
  constructor(){this.reset();}
  reset(){
    this.id=null;this.open=false;this.door=0;this.extension=0;
    this.angles=new Map();this.defaultDegrees=90;this.leaf=null;this.drawer=null;
    this.contact=null;this.message='';this.limit=1;
    this.requested=null;this.shown=null;this.lastTime=null;this.changed=true;
    this.hostKey=null;this.hostLimit=1;this.innerExtension=0;
  }
  bindHidden(hidden){
    const key=hidden?'0-'+hidden.behind:null;
    if(key===this.hostKey)return;
    if(this.requested==='0-2'||this.shown==='0-2')this.requested=null;
    this.innerExtension=0;this.hostKey=key;this.hostLimit=1;this.changed=true;
  }
  show(id){
    if(this.id!==id)this.reset();
    this.id=id;this.open=true;this.changed=true;
  }
  degrees(id){return this.angles.get(id)??this.defaultDegrees;}
  setDegrees(id,degrees){
    this.angles.set(id,degrees);this.leaf=id;this.door=1;this.changed=true;
  }
  close(){this.open=false;this.requested=null;this.contact=null;this.message='';this.changed=true;}
  toggleDrawer(key,limit=1){
    if(!this.open||!key)return;
    this.requested=this.requested===key||this.requested==='0-2'&&key===this.hostKey?null:key;
    this.limit=Math.max(0,Math.min(1,limit));this.drawer=key;this.changed=true;
  }
  step(time,reduced=false){
    const dt=this.lastTime==null?0:Math.min(80,Math.max(0,time-this.lastTime));
    const oldDoor=this.door,oldExtension=this.extension,oldShown=this.shown,oldInner=this.innerExtension;
    const inner=this.hostKey&&this.requested==='0-2';
    const target=inner?this.hostKey:this.requested,limit=inner?this.hostLimit:this.limit;
    // Keep the outside front open while the inner runner moves in either direction.
    if(reduced){
      this.door=Number(this.open);this.shown=target;this.extension=target?limit:0;
      this.innerExtension=inner?this.limit:0;
    }else if(!inner&&this.innerExtension){
      this.innerExtension=advance(this.innerExtension,0,dt/300);
    }else{
      if(this.open||!this.extension)this.door=advance(this.door,Number(this.open),dt/380);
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
    const moving=this.door!==Number(this.open)||this.shown!==target||this.extension!==(target?limit:0)||this.innerExtension!==(inner?this.limit:0);
    this.lastTime=moving?time:null;
    return moving;
  }
  pose(entries,items){
    const innerTravel=this.innerExtension?drawerStroke(items,this.id,'0-2')*unit*this.innerExtension:0;
    const travel=this.shown?drawerStroke(items,this.id,this.shown)*unit*this.extension:0;
    for(const it of items){
      const g=entries.get(it.item_id)?.group;
      if(!g)continue;
      const active=Boolean(this.id)&&it.assistant_carcass?.group_id===this.id;
      if(!active&&!g.userData.wardrobePosed)continue;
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
        const p=main?foldPose(main,it.depth,this.degrees(main.item_id)*smooth(this.door)):hingePose(it,this.degrees(it.item_id)*smooth(this.door));
        angle=p.a;pitch=p.pitch??0;dx=p.dx*unit;dy=(p.dy??0)*unit;dz=p.dz*unit;
      }
      const slide=active&&key&&key===this.shown?travel:active&&key==='0-2'?innerTravel:0;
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
