import test from 'node:test';
import assert from 'node:assert/strict';
import meshes from '../../backend/v2/cabinet_assets/planner/wardrobe-fitting-meshes.json' with {type:'json'};
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {defaultFitting,fittingCatalogue,fittingTransfer,nativeFittings,planFitting,oppositeFitting,supportedFame} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {fameAxisDrop,fameAxisRange,fittingLimits,fittingSupport,fittingPlacement,alternativeFame,occupiedHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-fitting-motion.mjs';
import {rodLightRuns} from '../../backend/v2/cabinet_assets/planner/wardrobe-lighting.mjs';
import {freePosition,hardwareCard,placementProblem} from '../../backend/v2/cabinet_assets/planner/personal-hardware.mjs';
const a={section:0,level:0},b={section:1,level:0};
const fields=(variant='113750-side')=>({...newWardrobe(),width:2050,height:2100,depth:600,sections:2,
 dividerPositions:[800],sectionShelves:[1,1],clearLayout:true,fittings:[defaultFitting(variant,a)]});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'qa'});
test('axis, bearing widths and depth limits match all twelve supplied FAME models',()=>{
 let checked=0;
 for(const [key,p] of Object.entries(fittingCatalogue))if(p.series==='FAME'){
  const group=meshes.models[key],bar=group.find(v=>v.stretch),profile=meshes.shapes[bar.g].rings[0];
  const y=profile.map(([x,y])=>bar.m[4]*x+bar.m[5]*y+bar.m[7]);
  assert.equal((Math.min(...y)+Math.max(...y))/2,-fameAxisDrop(p.mount));
  if(p.mount==='spanTop'){
   const bracket=group.find(part=>!part.f&&!part.stretch);
   const coords=new Int16Array(Uint8Array.from(Buffer.from(meshes.shapes[bracket.g][0],'base64')).buffer);
   const xs=Array.from(coords).filter((_,i)=>i%3===0).map(v=>v/10);
   assert.equal(Math.max(...xs)-Math.min(...xs),12);
  }
  const f=fields(key),built=build(f),fit=built.fittings[0],limits=fittingLimits(p,fit.room);
  const drawing=wardrobeDrawing(built,'sections',0,null,null,{editor:true,dimensions:true,level:0,fameId:fit.id});
  assert.ok(drawing.svg.includes('data-fame-dimension="'+fit.id+'"'));
  assert.equal(fittingSupport(fit,built.parts).length,p.mount==='spanTop'?1:2);
  assert.ok(fit.depth>=limits.near&&fit.depth<=limits.far);
  assert.throws(()=>planFitting(f,{...f.fittings[0],frontInset:limits.near-1}),/глубину/);
  assert.equal(group.filter(v=>!v.stretch).length,p.components.reduce((n,c)=>n+c.qty,0));
  checked++;
 }
 assert.equal(checked,12);
});
test('FAME/3 accepts a whole centreline from a legacy offset, preserves half-mm mounts and snaps the axis during drag',()=>{
 const f=fields('113673-side'),source=f.fittings[0],drop=fameAxisDrop('spanSide');
 Object.assign(source,{offset:194,frontInset:281});
 const before=build(f),fit=before.fittings[0],limits=fittingLimits(fit.p,fit.room);
 const legacy=fameAxisRange(limits,fit.offset+drop);
 assert.equal(fit.offset+drop,207.5);
 for(const mm of [207.5,150])assert.equal((mm-legacy.min)%legacy.step,0);
 const spec=JSON.parse(JSON.stringify({...f,fittings:[{...source,offset:150-drop}]}));
 const built=build(spec),rod=built.fittings[0],range=fameAxisRange(limits,rod.offset+drop);
 assert.equal(rod.offset,136.5);
 assert.equal(rod.room.high-(rod.y-drop),150);
 assert.equal(range.step,1);
 assert.equal((150-range.min)%range.step,0);
 function exportedY(model,fields){
  const position={x:650,z:1100,rotation:90,elevation_mm:113};
  const meta={group_id:'qa',spec:wardrobeSpec(fields),position};
  return nativeFittings(placeCarcass(model,position).map(it=>({...it,assistant_carcass:meta})))[0].position.y;
 }
 assert.equal(exportedY(built,spec)-exportedY(before,f),57.5);
 const drawing=wardrobeDrawing(built,'sections',0,null,null,{editor:true,dimensions:true,level:0,fameId:rod.id});
 assert.match(drawing.svg,/data-fame-dimension="[^"]+"[^>]*><path[^>]+><text[^>]+>150<\/text>/);
 for(const [delta,expected] of [[0,150],[1.2,151],[-3000,range.min],[3000,range.max]]){
  const {item}=fittingPlacement(spec,spec.fittings[0],a,{axis:rod.y-delta,snapFameAxis:true});
  assert.equal(item.offset+drop,expected);
  assert.equal(item.frontInset,281);
 }
 assert.equal(source.offset,194);
});
test('a wider niche proposes real long stock with the same finish and never changes the original',()=>{
 const f=fields(),source=f.fittings[0];
 Object.assign(source,{frontInset:242,lockDepth:true});
 const before=structuredClone(f),parts=build(f).parts;
 assert.throws(()=>fittingPlacement(f,source,b,{copy:true}),/FAME\/2/);
 const options=alternativeFame(f,source,b,{copy:true},undefined,parts);
 assert.deepEqual(options.map(row=>row.item.variant),['113675-side','113675-top']);
 const chosen=options[1];
 assert.equal(chosen.fittings.length,2);
 assert.deepEqual(chosen.fit.p.components.map(c=>[c.sku,c.qty]),[['113734',2],['113738',1]]);
 assert.equal(chosen.fit.host,'shelf-1-0');assert.equal(chosen.fit.depth,242);
 assert.equal(chosen.item.lockDepth,true);assert.notEqual(chosen.item.id,source.id);
 assert.deepEqual(f,before);
 f.shelfChoices=[['board/95388'],['8/48846']];
 assert.deepEqual(supportedFame(f,b),[]);
 assert.deepEqual(alternativeFame(f,source,b,{}).map(r=>r.item.variant),['113675-side']);
});
test('actual support depth, individual locks and manual motion into a column are checked',()=>{
 const f=fields(),source=f.fittings[0];
 f.nicheSplits=[{section:1,level:0,kind:'shelves',columns:[{gaps:[520,null]},{gaps:[null]}]}];
 const target={...b,column:0,opening:0},built=build(f);
 const next=fittingPlacement(f,source,target,{axis:170},undefined,built.parts);
 assert.equal(next.fit.y,170);
 assert.equal(next.fit.joined,'niche-1-0-divider');
 assert.equal(next.id,source.id);
 const fake=structuredClone(built.parts);fake.find(v=>v.key===next.fit.joined).item.z=480;
 assert.throws(()=>fittingSupport(next.fit,fake),/глубину держателя/);
 source.lockHeight=true;
 assert.throws(()=>fittingPlacement(f,source,a,{axis:800}),/фиксацию/);
 assert.equal(fittingPlacement(f,source,target,{axis:170}).item.offset,source.offset);
 assert.throws(()=>fittingPlacement(f,source,target,{variant:'113750-top'}),/фиксацию/);
});
test('measured positions reject collisions with other fittings and ordinary rods',()=>{
 const f=fields(),source=f.fittings[0];
 f.fittings.push({...defaultFitting('113750-side',a),offset:250});
 const fit=planFitting(f,f.fittings[1]);
 assert.throws(()=>fittingPlacement(f,source,a,{axis:fit.y}),/пересекаются/);
 f.rods=[{id:'one',article:'22109',anchor:'top',offset:250,...b}];
 assert.throws(()=>fittingPlacement(f,source,b,{variant:'113675-side',axis:fit.y}),/штанга/);
 const current=occupiedHardware(f,a);
 assert.equal(current.length,2);assert.equal(current[0].card.article,'113750');
 assert.equal(occupiedHardware(f,b)[0].card.article,'22109');
});
test('only real mirrored assemblies are used and controls survive switching sides',()=>{
 for(const key of ['115593','115595','113941-left']){
  const f=fields(key),source=f.fittings[0];source.lockDepth=true;source.frontInset=20;
  const swapped=fittingTransfer(f,source,a,'mirror').fittings[0];
  assert.equal(oppositeFitting(swapped.variant),key);
  assert.equal(swapped.lockDepth,true);
  assert.notEqual(fittingCatalogue[swapped.variant].sha,fittingCatalogue[key].sha);
 }
});
test('a short post uses its real cap for top-mounted fittings, never the roof above the next opening',()=>{
 const f=fields('113750-top');
 f.nicheSplits=[{section:0,level:0,kind:'shelves',columns:[{gaps:[null]},{gaps:[null]},{gaps:[null]}],
   postRanges:[{top:700},{}]}];
 Object.assign(f.fittings[0],{column:1,opening:0});
 assert.equal(planFitting(f,f.fittings[0]).host,'shelf-niche-0-0-cap-0-top');
 const fit=build(f).fittings[0];
 assert.equal(fit.y,718);
 assert.equal(fit.room.high-fit.room.low,700);
 assert.equal(fit.host,'shelf-niche-0-0-cap-0-top');
});
test('private fitting placement considers installed hardware and the complete straight exit',()=>{
 const room={width:800,height:500,depth:600,clearance:400,occupied:[
  {x:0,y:0,z:100,card:{width:480,height:500,depth:50,article:'A01'}}]};
 const c=hardwareCard({category:'shoes',name:'Обувница',maker:'Мастерская',article:'S1',width:310,height:200,depth:280,clearance:350});
 assert.match(placementProblem(c,room,{x:10,y:15,z:0}),/A01/);
 assert.match(placementProblem(c,room,{x:10,y:15,z:200}),/Выдвижению/);
 assert.deepEqual(freePosition(c,room,[]),{x:480,y:0,z:0});
 assert.equal(freePosition(c,{...room,width:780},[]),undefined);
 assert.equal(freePosition(c,{...room,clearance:300},[]),undefined);
 assert.deepEqual(freePosition({...c,clearance:0},{...room,width:780},[]),{x:0,y:0,z:150});
});
test('rod lighting appears only for declared sets, and a projected circuit uses the new span',()=>{
 const f=fields('113675-top'),fit=planFitting(f,f.fittings[0]);
 assert.deepEqual(rodLightRuns({fittings:[fit]}),[]);
 const planned=fittingPlacement(f,f.fittings[0],b,{}).fit;
 const tracked=[];
 const run=rodLightRuns({fittings:[{...planned,circuit:'g2',p:{...planned.p,lightSystem:'lira-1708',lightAllowance:10}}]},(line,f)=>tracked.push([line.circuit,f.id]));
 assert.deepEqual(tracked,[['g2',planned.id]]);
 assert.equal(run[0].length,planned.width-10);
 assert.match(run[0].label,/113675.*2/);
});
