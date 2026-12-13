import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {kitchenFields,kitchenModels} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {rotateXZ} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {kitchenTrimDatums} from '../../backend/v2/cabinet_assets/planner/kitchen-trims.mjs';
import {kitchenTopTrimPlans,corniceConflict} from '../../backend/v2/cabinet_assets/planner/kitchen-top-trims.mjs';
import {saveKitchen,standardFields,tallAlignmentTargets,alignTallFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';

function project(){
 const state={room:{width:5200,depth:5200,height:2700,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,material:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),select:id=>{state.selected_item_id=id;},refresh(){},status(){}});
}
function add(a,model,x,depth,rotation=0,overrides={}){
 const fields={...standardFields(a,model),...overrides};
 return saveKitchen(a,{fields,rowPosition:{...rotateXZ(x,-2600+depth,rotation),rotation,elevation_mm:fields.elevation??0}});
}
function selected(a,id){
 a.select(id+':bottom');
 return selectedCarcass(a);
}
const local=(it,rotation)=>rotateXZ(it.x,it.z,-rotation);
const trim={upperTop:'trim',upperTrim:{width:80,projection:20}};
for(const {id} of kitchenModels.filter(m=>m.id.startsWith('tall-'))){
 test(id+' chooses independent upper and lower references, including after rotation and editing',()=>{
  for(const rotation of [0,90,180,270]){
   const a=project();
   const low=add(a,'base-swing',-900,345,rotation);
   const other=add(a,'base-swing',-300,324,rotation);
   const upper=add(a,'wall-swing',-900,190,rotation,{height:622,elevation:1460});
   const near=add(a,'wall-swing',-300,190,rotation,{height:720,elevation:1500});
   const gid=add(a,id,300,330,rotation),current=selected(a,gid),targets=tallAlignmentTargets(a,current);
   assert.deepEqual(targets.front.map(t=>t.id),[other,low]);
   assert.deepEqual(targets.top.map(t=>t.id),[near,upper]);
   const original=kitchenFields(id,current.metadata.spec);
   let f=alignTallFields(original,targets,'top',upper);
   assert.equal(original.tallAlignment,undefined);
   assert.equal(f.depth,original.depth);
   f=alignTallFields(f,targets,'front',low);
   saveKitchen(a,{fields:f,current});
   function check(top,front){
    const c=selected(a,gid),s=c.metadata.spec;
    assert.deepEqual(s.kitchenTallAlignment,{top:upper,front:low});
    assert.deepEqual(kitchenFields(id,s).tallAlignment,s.kitchenTallAlignment);
    const pos=kitchenTrimDatums(c.items[0],'left',a.items,a.room);
    assert.equal(pos.top,top);
    const faces=c.items.filter(it=>it.blank_axis==='front');
    const line=faces.length?Math.max(...faces.map(p=>local(p,rotation).z+p.depth/2)):pos.z;
    assert.ok(Math.abs(line-front)<.001,id+' '+line+' != '+front);
    const rear=Math.min(...c.items.map(it=>local(it,rotation).z-it.depth/2));
    assert.ok(rear>=-2600-.001&&rear<-2599, id+' back '+rear);
   }
   const plane=targets.front.find(t=>t.id===low).front;
   check(2082,plane);
   if(rotation===0){
    const wall=selected(a,upper),uf=kitchenFields('wall-swing',wall.metadata.spec);
    saveKitchen(a,{fields:{...uf,height:uf.height+20},current:wall});
    check(2102,plane);
    const lower=selected(a,low),lf=kitchenFields('base-swing',lower.metadata.spec);
    saveKitchen(a,{fields:{...lf,depth:lf.depth+30,worktopDepth:lf.worktopDepth+30},current:lower});
    const line=tallAlignmentTargets(a,selected(a,gid)).front.find(t=>t.id===low).front;
    assert.notEqual(plane,line);
    check(2102,line);
    const tower=selected(a,gid),detached=kitchenFields(id,tower.metadata.spec);
    delete detached.tallAlignment;
    saveKitchen(a,{fields:detached,current:tower});
    const free=selected(a,gid).metadata.spec;
    assert.equal(free.kitchenTallAlignment,undefined);
    assert.equal(free.depth,detached.depth);
   }
  }
 });
}
test('missing targets cannot hijack a tower and perpendicular base cabinets are excluded',()=>{
 const a=project(),id='tall-storage';
 assert.throws(()=>alignTallFields(standardFields(a,id),tallAlignmentTargets(a),'top','missing'),/Выберите шкаф/);
 add(a,'base-swing',0,330,90);
 assert.equal(tallAlignmentTargets(a,null,{x:0,z:0,rotation:0}).front.length,0);
});

function trims(gap,rotation=0,sign=1,depth=550){
 const a=project();
 const placement=(model,width,x,z,height,elevation)=>({module_type:model,item_id:model,
  ...rotateXZ(sign*x,z,rotation),width,height,body_height:height,depth:model==='wall_cabinet'?317:depth,
  elevation_mm:elevation,upper_mount_offset_mm:2,rotation,base:'wall',base_height:0,worktop_thickness:0});
 // The actual 300 mm column stands 12 mm from the rear wall, next to the dryer.
 const tower=placement('tall_cabinet',300,-841.5,-1500+12+depth/2,2082,0);
 const dryer=placement('wall_cabinet',700,-691.5+gap+350,-1341.5,622,1460);
 return kitchenTopTrimPlans([tower,dryer],a.room,trim);
}
test('a 15.5 mm gap preserves the layout of the 300 mm column and dryer and cuts the common mitre on either hand',()=>{
 for(const r of [0,90,180,270])for(const sign of [-1,1]){
  const plans=trims(15.5,r,sign);
  const side=plans.find(({item})=>item.rotation===(r+(sign===1?270:90))%360);
  assert.equal(side.item.width,325);
  assert.ok(side.ends.left&&side.ends.right);
  assert.equal(plans.find(p=>p.members.includes('wall_cabinet')).item.width,sign>0?775:776);
  assert.equal(plans.find(p=>p.members.includes('tall_cabinet')&&p.item.rotation===r).item.width,340);
  assert.equal(corniceConflict(plans),null);
 }
});
test('parallel cornices bridge mounting gaps only, while isolated runs stay separate',()=>{
 for(const gap of [0,15.5,20,45]){
  const plans=trims(gap,0,1,305);
  assert.equal(plans.filter(p=>p.item.rotation===0).length,gap<=20?1:2);
  assert.equal(corniceConflict(plans),null);
 }
});
test('true intersections fail preflight while touching cuts and separated levels are safe',()=>{
 const plans=trims(15.5);
 assert.equal(corniceConflict(plans),null);
 const original=plans[0],copy=structuredClone(original);
 copy.item.x+=copy.item.width-5;
 assert.match(corniceConflict([original,copy]),/Пересекаются планки/);
 copy.item.elevation_mm+=18;
 assert.equal(corniceConflict([original,copy]),null);
});
