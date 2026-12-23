import test from 'node:test';
import assert from 'node:assert/strict';
import {sample} from './kitchen-appliance-sample.mjs';
import {frameSample,fitSample,savedFrames,preferredFrame,storeFrame,deleteFrame} from '../../backend/v2/cabinet_assets/planner/modus-templates.mjs';
import {movedDivider} from '../../backend/v2/cabinet_assets/planner/modus-divider-editor.mjs';
import {standardFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {checkFrameDraft,reportFrame} from '../../backend/v2/cabinet_assets/planner/modus-check.mjs';
import {prefer} from '../../backend/v2/cabinet_assets/planner/production-profile.mjs';
import {replacementPlan} from '../../backend/v2/cabinet_assets/planner/modus-replace.mjs';
import {framePlan} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {resolveAxes} from '../../backend/v2/cabinet_assets/planner/modus-options.mjs';

const choice={style:'MZR 01',row:2,divs:[250,510]};
const options={finish:'A25',glass:['clear','bronze','clear'],mount:'overlay'};
const saved=(equal=false)=>frameSample('MZ 01',equal?{...choice,even:true}:choice,options,{width:400,height:720});
const row=()=>({part:'modus',product:'kitchen',preferred:true,settings:saved()});

test('Personal frame choices keep the receiving door and resolve equal panes independently',()=>{
 const source=saved(),leaf={key:'door-right',width:310,height:840};
 const dest=fitSample(source,leaf,['overlay']);
 assert.deepEqual(dest.modusHandle,choice);
 assert.deepEqual(dest.modusOptions,options);
 dest.modusHandle.divs[0]=201;dest.modusOptions.glass[1]='clear';
 assert.deepEqual(source,saved());
 const resized=fitSample(saved(true),leaf,['overlay']);
 assert.deepEqual(resized.modusHandle.divs,resolveAxes('MZ 01',840,{...choice,even:true}).divs);
 assert.throws(()=>fitSample(source,leaf,['half']),/посадка/);
 assert.throws(()=>fitSample(source,{...leaf,height:500},['overlay']));
 assert.equal(leaf.key,'door-right');
});

test('Frame standards remain independent of kitchen and wardrobe production defaults',async()=>{
 const original=globalThis.MF_CASE_DEFAULTS;
 try{
  const c={part:'hardware',product:'kitchen',settings:{other:true}};
  globalThis.MF_CASE_DEFAULTS=[c];
  const api=async url=>({items:url.includes('product=kitchen')?[row()]:[]});
  assert.equal((await savedFrames(api)).length,1);
  assert.deepEqual(prefer(globalThis.MF_CASE_DEFAULTS,'kitchen'),[c]);
  assert.equal(preferredFrame('wardrobe'),undefined);
  const a=sample().a;
  for(const id of ['base-vitrine','wall-vitrine']){
   const f=standardFields(a,id);
   for(const side of ['door-left','door-right'])assert.deepEqual(f.hingeSettings[side],saved().hinge);
  }
  assert.ok(!standardFields(a,'wall-swing').hingeSettings?.['door-left']?.modusFrame);
  const echo=async(...values)=>values;
  const post=await storeFrame(echo,null,{name:'  Витрина  ',settings:saved(),product:'kitchen'});
  assert.equal(post[1],'POST');assert.equal(post[2].name,'Витрина');assert.equal(post[2].part,'modus');
  const current={id:'a',version:7};
  assert.equal((await storeFrame(echo,current,post[2]))[0],'/constructor-presets/a?version=7');
  assert.deepEqual(await deleteFrame(echo,current),['/constructor-presets/a?version=7','DELETE']);
 }finally{globalThis.MF_CASE_DEFAULTS=original;}
});

test('Move one divider, retain pull row and never cross adjacent bars or corners',()=>{
 const source=saved(true).hinge.modusHandle;
 for(const right of [false,true])for(const index of [0,1])for(const y of [-20,301.73,9999]){
  const {min,max,next,plan}=movedDivider('MZ 01',400,720,right,source,index,y);
  assert.equal(next.divs[index],Math.min(max,Math.max(min,Math.round(y))));
  assert.equal(next.divs[1-index],source.divs[1-index]);
  assert.equal(next.row,2);assert.equal(next.even,undefined);
  assert.equal(plan.panes.length,3);assert.equal(plan.pull.sku,'MZR 01');
  assert.ok(plan.panes.every(p=>p.height>0));
  assert.deepEqual(plan,framePlan('MZ 01',400,720,right,null,next));
 }
 assert.throws(()=>movedDivider('MZ 01',400,720,false,source,3,200));
 const fractional={...source,divs:[207.5,511.625]};
 for(const [i,step] of [[0,10],[1,-1]]){
  const y=fractional.divs[i]+step;
  assert.equal(movedDivider('MZ 01',400,720,false,fractional,i,y,1000).next.divs[i],y);
  assert.equal(movedDivider('MZ 01',400,720,false,fractional,i,y).next.divs[i],Math.round(y));
 }
 assert.equal(source.even,true);
});

function kitchen(){
 const x=sample();
 x.add('wall-vitrine',{light:'off',hingeSettings:{'door-left':saved().hinge,
  'door-right':frameSample('MZ 01',null,null,{width:350,height:700}).hinge}});
 return x.a;
}
test('Unified finish respects accessory compatibility, scope, sizes, filter and cloned group metadata',()=>{
 const a=kitchen(),items=JSON.parse(JSON.stringify(a.items)),before=structuredClone(items);
 const schedule=[{sku:'TW 05',color:'A26',span:600,count:1},{sku:'TW 06',color:'A26',span:600,count:1}];
 const draft=replacementPlan(items,'all','A00',null,schedule,true);
 assert.match(draft.skipped.join(' '),/разделител/);
 for(const it of draft.items){
  const hinges=it.assistant_carcass.spec.front.hinges;
  assert.equal(hinges['door-right'].modusOptions.finish,'A00');
  assert.equal(hinges['door-right'].article,'71T950A');
  assert.deepEqual(hinges['door-left'],saved().hinge);
 }
 assert.equal(schedule[0].color,'A26');
 const gold=replacementPlan(items,'all','A21',null,schedule,true);
 assert.equal(gold.items[0].assistant_carcass.spec.front.hinges['door-left'].modusOptions.finish,'A21');
 assert.equal(gold.rows[0].color,'A21');assert.equal(gold.rows[1].color,'A26');
 assert.deepEqual(items,before);
 assert.equal(replacementPlan(items,'all','A21','RT 200 A26').changes.length,0);
 for(const it of items)delete it.assistant_carcass.spec.kitchenModel;
 assert.equal(replacementPlan(items,'all','A21',null,[],true).changes.length,0);
});
test('Opening uses a draft instead of the saved leaf, with room only for placed modules',()=>{
 const a=kitchen(),m=a.items[0].assistant_carcass,before=structuredClone(a.items);
 const report=checkFrameDraft(m.spec,'door-left',a,m);
 assert.ok(report.hit?.degrees<report.limit);
 assert.match(reportFrame(report),/стена/i);
 const solo=checkFrameDraft(m.spec,'door-left',a);
 assert.ok(!solo.hit&&!solo.placed);
 assert.match(reportFrame(solo),/только шкаф/);
 assert.deepEqual(a.items,before);
});
