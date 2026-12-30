import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {lightCrossings,resolveLightCrossing,shelfClearance} from '../../backend/v2/cabinet_assets/planner/wardrobe-light-crossings.mjs';
import {rodLightRuns} from '../../backend/v2/cabinet_assets/planner/wardrobe-lighting.mjs';
import {wireBore} from '../../backend/v2/cabinet_assets/planner/wardrobe-light-kit-ui.mjs';
import {movedRod} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods-ui.mjs';
import {planFitting,supportedFame} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
const cabinet=()=>({...newWardrobe(),sectionShelves:[2],depth:600});
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'light-test'});
const row={system:'lira-1708',anchor:'front',offset:70,face:0,circuit:'g1',start:40,end:50};
test('Paired LIRA profiles reduce a shelf once, clearing the rim and retaining its existing finish',()=>{
 const left={system:'lira-17.5x6.5',anchor:'front',offset:50,face:0,pairId:crypto.randomUUID()};
 const f={...cabinet(),partFits:{'shelf-0-0':{depth:570,anchor:'back',grain:'width'}},lighting:{left:[left],right:[{...left,face:1}]}};
 const built=build(f),hits=lightCrossings(built.parts,f.lighting);
 const {fields,changes}=shelfClearance(f,built,hits);
 assert.deepEqual(changes.map(c=>[c.before,c.depth]),[[570,529],[595,529]]);
 assert.equal(fields.partFits['shelf-0-0'].grain,'width');
 assert.equal(f.partFits['shelf-0-0'].depth,570);
 assert.deepEqual(lightCrossings(build(fields).parts,fields.lighting),[]);
});
test('Partial lighting leaves unrelated shelves untouched, including the next bay',()=>{
 const f={...cabinet(),width:900,sections:2,sectionShelves:[2,2],lighting:{left:[{...row,end:900}]}};
 const built=build(f),hits=lightCrossings(built.parts,f.lighting);
 const {fields}=shelfClearance(f,built,hits);
 assert.deepEqual(Object.keys(fields.partFits),['shelf-0-0']);
 assert.deepEqual(lightCrossings(build(fields).parts,fields.lighting),[]);
 assert.equal(f.partFits,undefined);
});
test('paired split respects original wiring, bounds, matching rooms and unrelated rows',()=>{
 const pairId=crypto.randomUUID();
 const f={...cabinet(),lighting:{left:[{...row,pairId}],right:[{...row,face:1,pairId,circuit:'g2'}]}};
 const b=build(f),hits=lightCrossings(b.parts,f.lighting);
 assert.equal(hits.length,2);
 const split=resolveLightCrossing(f,b,hits[0],'split');
 assert.equal(f.lighting.left.length,1);
 assert.equal(split.lighting.left.length,3);
 assert.deepEqual(split.lighting.left.map(r=>r.pairId),split.lighting.right.map(r=>r.pairId));
 assert.equal(new Set(split.lighting.left.map(r=>r.pairId)).size,3);
 assert.deepEqual(split.lighting.right.map(r=>[r.circuit,r.start,r.end]),[['g2',40,undefined],['g2',undefined,undefined],['g2',undefined,50]]);
 assert.deepEqual(lightCrossings(build(split).parts,split.lighting),[]);
});
test('right hand notches preserve manual operations and require a workshop depth',()=>{
 const f={...cabinet(),lighting:{right:[{...row,face:1}]}};
 const b=build(f),[a]=lightCrossings(b.parts,f.lighting);
 assert.throws(()=>resolveLightCrossing(f,b,a,'notch'),/глубину/);
 const next=resolveLightCrossing(f,b,a,'notch',{depth:4});
 assert.equal(next.cutouts['shelf-0-0'][0].fromY,true);
 assert.equal(next.cutouts['shelf-0-0'][0].w,21);
 assert.deepEqual(lightCrossings(build(next).parts,next.lighting),[]);
 assert.deepEqual(f.cutouts,undefined);
});
test('wire bore generates physical opening on the selected panel or rejects an overlap',()=>{
 const f={...cabinet(),lighting:{left:[row]}};
 const left=build(f).parts.find(p=>p.key==='left');
 const {next,point}=wireBore(f,left,50,400,12);
 assert.equal(next.cutouts.left[0].kind,'circle');
 assert.equal(point[1],400);
 assert.throws(()=>wireBore(next,left,50,400,12));
 assert.throws(()=>wireBore(f,left,left.item.blank_width_mm-78,400,10),/паз/);
});
test('only kits with a physical FAME\/2 support are suggested for longer spans',()=>{
 const f={...cabinet(),width:1300},cell={section:0,level:0};
 assert.deepEqual(supportedFame({...f,width:1036},cell),[]);
 const options=supportedFame(f,cell);
 assert.equal(options.length,3);
 for(const variant of options){
   const fit=planFitting(f,{...cell,variant,id:'x'});
   assert.equal(fit.host,'shelf-0-0');
   assert.equal(fit.p.components.find(c=>c.name.includes('FAME/2')).qty,1);
 }
});
test('moving an anchored rod across bays and changing depth keeps absolute references',()=>{
 const f={...cabinet(),sections:2,width:1300,sectionShelves:[2,0]};
 const rod={id:'a',article:'22109',section:0,level:0,anchor:'bottom',offset:100,floorMm:350,frontMm:280};
 const next=movedRod(f,rod,{section:1,level:0},1200);
 assert.equal(next.floorMm,1200);assert.equal(next.section,1);
 const b=build({...f,depth:650,rods:[next]});
 assert.equal(b.rods[0].y,1200);assert.equal(325-b.rods[0].z,280);
 assert.throws(()=>movedRod(f,{...rod,lockHeight:true},{section:1,level:0},1200),/фиксацию/);
 assert.equal(rodLightRuns(b).length,0);
 const synthetic={...b.rods[0],product:{...b.rods[0].product,lightSystem:'aq-4x8'}};
 assert.equal(rodLightRuns({rods:[synthetic]})[0].length,synthetic.cut);
});
