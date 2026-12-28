import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {editPartition,snapPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {setClearHeight,setClearWidth} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nicheOpenings} from '../../backend/v2/cabinet_assets/planner/wardrobe-niches.mjs';
import {dividerEnds} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';

const make=n=>({...newWardrobe(),width:1036,sectionShelves:[n]});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'test'});
const edit=(fields,opts={},keys)=>editPartition(fields,{section:0,level:0,...opts},keys);
const light={system:'lira-17.5x6.5',anchor:'front',offset:50,face:0};
const groove={kind:'groove',face:1,edge:'x0',offset:21,width:5,depth:4};
test('pull a divider through shelves with grooves, lighting and retained source IDs',()=>{
 const original=make(3),before=nicheOpenings(original,0);
 original.lighting={'shelf-0-0':[light],left:[{...light,niche:'shelf-0-0'}],right:[{...light,face:1,niche:'shelf-0-0'}]};
 original.machining={'shelf-0-0':[groove]};
 const keys=new Map([['shelf-0-0','A'],['shelf-0-2','B']]);
 const first=edit(original,{},keys);
 const {fields:f,keys:out}=edit(first.fields,{end:'top',mm:before[2].top},first.keys);
 assert.deepEqual(original.sectionShelves,[3]);assert.deepEqual(f.sectionShelves,[1]);
 setClearWidth(f,{section:0,level:0,column:0,opening:0},300);
 const built=build(f);
 const {svg}=wardrobeDrawing(built,'sections',0,null,null,{editor:true,level:0});
 assert.match(svg,/data-post-end="top"/);assert.match(svg,/data-post-end="bottom"/);
 for(const c of [0,1]){
   const k='shelf-niche-0-0-'+c+'-0',item=built.parts.find(x=>x.key===k).item;
   assert.equal(item.width,(c?682:300)-2*built.spec.shelfGap);
   assert.equal(item.blank_binding.mounting,'sekura-95388');
   assert.equal(item.blank_machining.length,2);
   assert.equal(out.get(k),'A');assert.deepEqual(f.lighting[k],[light]);assert.deepEqual(f.machining[k],[groove]);
   assert.equal(f.lighting[c?'right':'left'][0].niche,k);
 }
 assert.equal(out.get('shelf-0-0'),'B');
 const post=built.parts.find(x=>x.key==='niche-0-0-divider').item;
 assert.deepEqual(dividerEnds({...post,assistant_carcass:{spec:built.spec}}).map(e=>e.scheme),['cam_dowel','cam_dowel']);
 const back=edit(f,{end:'top',mm:before[0].top},out);
 assert.deepEqual(nicheOpenings(back.fields,0),before);
 assert.deepEqual(back.fields.lighting,original.lighting);assert.deepEqual(back.fields.machining,original.machining);
 assert.deepEqual(back.keys,keys);build(back.fields);
});
test('independent shelves at different heights extend full width and same heights require a choice on conflict',()=>{
 const original=make(1),y=nicheOpenings(original,0)[0].top;
 const {fields:f}=edit(original,{through:1});f.lighting={'shelf-niche-0-0-1-0':[light]};
 assert.throws(()=>edit(f,{remove:true}),e=>e.chooseSide===true);
 assert.deepEqual(edit(f,{remove:true,prefer:1}).fields.lighting,{'shelf-0-0':[light]});
 assert.equal(edit(f,{remove:true,prefer:0}).fields.lighting,undefined);
 setClearHeight(f,{section:0,level:0,column:0,opening:0},y-18-300);
 const {fields:back}=edit(f,{remove:true});
 assert.deepEqual(nicheOpenings(back,0).slice(0,-1).map(r=>r.top),[y-300,y]);
 assert.deepEqual(back.lighting,{'shelf-0-1':[light]});build(back);
});
test('free ends create T shelves, with independent fixing and optional retention',()=>{
 const f=edit(make(0)).fields;
 const first=edit(f,{end:'bottom',mm:400});
 const next=edit(first.fields,{level:1,end:'top',mm:1650});
 const zone=next.fields.nicheSplits[0];
 assert.deepEqual(zone.autoEnds,['bottom','top']);assert.equal(zone.level,1);
 zone.fixing='confirmat';
 const built=build(next.fields),post=built.parts.find(x=>x.key==='niche-0-1-divider').item;
 assert.equal(post.height,1250);
 assert.deepEqual(dividerEnds({...post,assistant_carcass:{spec:built.spec}}).map(e=>e.scheme),['confirmat','confirmat']);
 for(const dropCaps of [true,false]){
   const r=edit(next.fields,{level:1,remove:true,dropCaps});
   assert.deepEqual(r.fields.sectionShelves,[dropCaps?0:2]);build(r.fields);
 }
});
test('bottom drag, locks and indexed neighbors survive round trips',()=>{
 const f=make(4),rooms=nicheOpenings(f,0);
 f.gapLocks=[[2]];f.lighting={'shelf-0-3':[light]};
 const {fields:part}=edit(f,{level:3});
 assert.equal(snapPartition(part,0,3,'bottom',rooms[1].bottom-18),rooms[1].bottom);
 const changed=edit(part,{level:3,end:'bottom',mm:rooms[1].bottom});
 assert.equal(changed.level,1);assert.deepEqual(changed.fields.nicheSplits[0].columns[0].locks,[1]);
 assert.deepEqual(changed.fields.lighting,{'shelf-0-1':[light]});
 const result=edit(changed.fields,{level:1,remove:true}).fields;
 assert.deepEqual(nicheOpenings(result,0),rooms);assert.deepEqual(result.gapLocks,[[2]]);build(result);
});
test('blocked changes leave fields and source maps untouched',()=>{
 const f=make(2);f.rods=[{section:0,level:1}];
 const before=structuredClone(f);
 assert.throws(()=>edit(f,{through:2}),/штанга/);assert.deepEqual(f,before);
});
test('merging two saved shelf decors asks which one to keep and carries the chosen ID',()=>{
 const f=edit(make(1),{through:1}).fields;
 const keys=new Map([['shelf-niche-0-0-0-0','A'],['shelf-niche-0-0-1-0','B']]);
 const req={remove:true,assigned:key=>keys.get(key)};
 assert.throws(()=>edit(f,req,keys),e=>e.chooseSide===true);
 assert.equal(edit(f,{...req,prefer:1},keys).keys.get('shelf-0-0'),'B');
});
