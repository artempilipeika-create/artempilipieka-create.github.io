import test from 'node:test';
import assert from 'node:assert/strict';
import {shiftPanelDepth,updatePanelFit} from '../../backend/v2/cabinet_assets/planner/panel-machining-ui.mjs';
import {stepOpening} from '../../backend/v2/cabinet_assets/planner/panel-openings-ui.mjs';
import {panelDepthSpan} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {openingError} from '../../backend/v2/cabinet_assets/planner/panel-openings.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {stepRod} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods-ui.mjs';
import {executeNicheAction} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells-ui.mjs';

test('menu actions follow the clicked shelf above a split and the local shelf independently',()=>{
 const fields={...newWardrobe(),sectionShelves:[1],nicheSplits:[{section:0,level:0,columns:[{gaps:[100,null]},{gaps:[null]}]}]};
 const ui={fields,activeSection:0,nicheIndex:0,column:0,gapIndex:0,render(){},form:{querySelector(){}}};
 const outer={section:'0',shelfIndex:'0'};
 const local={...outer,niche:'0',column:'0',opening:'0'};
 executeNicheAction(ui,'machining',local);
 assert.equal(ui.partKey,'shelf-niche-0-0-0-0');
 executeNicheAction(ui,'machining',outer);
 assert.equal(ui.partKey,'shelf-0-0');
});

test('moving an installed rod respects its anchor, lock, other rods and real margins',()=>{
 const rod={id:'a',article:'22109',section:0,level:0,anchor:'top',offset:100};
 const spec={width:1300,height:2100,depth:500,thickness:18,sections:2,sectionShelves:[1,0],back:true,clearLayout:true,rods:[rod]};
 assert.equal(stepRod(spec,rod,1).offset,99);
 assert.equal(stepRod(spec,{...rod,anchor:'bottom'},10).offset,110);
 assert.throws(()=>stepRod(spec,{...rod,lockHeight:true},10),/фиксацию/);
 assert.throws(()=>stepRod(spec,rod,1000),/места/);
 assert.throws(()=>stepRod({...spec,rods:[rod,{...rod,id:'b',offset:110}]},rod,-10));
 assert.equal(rod.offset,100);
});

test('front and rear depth grips keep the other edge fixed, respecting the real bearing',()=>{
 const span={rear:-199.5,front:246.5};
 const base={depth:300,anchor:'center'};
 const edges=value=>{
  const {depth,z}=panelDepthSpan(value,span.rear,span.front);
  return [z-depth/2,z+depth/2];
 };
 assert.deepEqual(edges(shiftPanelDepth(base,span,'front',-14)),[-126.5,159.5]);
 assert.deepEqual(edges(shiftPanelDepth(base,span,'back',-14)),[-140.5,173.5]);
 assert.deepEqual(edges(shiftPanelDepth(base,span,'move',.5)),[-126,174]);
 assert.equal(shiftPanelDepth(base,span,'front',73).anchor,'front');
 assert.equal(shiftPanelDepth(base,span,'back',-73).anchor,'back');
 assert.equal(shiftPanelDepth(base,span,'move',.1),base);
 assert.throws(()=>shiftPanelDepth(base,span,'move',73.5),/Отступ/);
 assert.throws(()=>shiftPanelDepth(base,span,'back',201),/Глубина/);
 assert.throws(()=>shiftPanelDepth({...base,depth:299.5},span,'move',1),/Глубина/);
});

test('depth changes keep unrelated data and continue to reject interfering panel edits',()=>{
 const f={...newWardrobe(),width:900,height:2000,depth:600,sectionShelves:[2]};
 const key='shelf-0-0',saved={anchor:'back',depth:400,grain:'length',edges:'1101'};
 const first=updatePanelFit(f,key,saved);
 const build=fields=>buildCarcass(wardrobeSpec(fields),{idPrefix:'depth'});
 const initial=build(first),span=initial.depthBounds.get(key);
 const draft=shiftPanelDepth(saved,span,'move',.5);
 const next=updatePanelFit(first,key,draft),after=build(next);
 const item=(built,id)=>built.parts.find(p=>p.key===id).item;
 assert.equal(item(after,key).z-item(initial,key).z,.5);
 assert.equal(next.partFits[key].edges,saved.edges);
 assert.equal(next.partFits[key].grain,saved.grain);
 assert.deepEqual(first.partFits[key],saved);
 assert.deepEqual(item(after,'shelf-0-1'),item(initial,'shelf-0-1'));
 assert.throws(()=>updatePanelFit(f,'left',draft),/Задняя стенка/);
});

test('cutout keyboard movement is exact in screen axes, including reversed dimensions and existing decimal offsets',()=>{
 const base={kind:'rect',x:10.125,y:55.25,w:70,h:90,fromX:false,fromY:true,bands:{X0:.8}};
 const step=(op,k,n=.1)=>stepOpening(op,'Arrow'+k,n,500,700);
 const moved=step(base,'Right');
 assert.deepEqual(moved,{...base,x:10.225});
 assert.deepEqual(step(moved,'Left'),base);
 assert.deepEqual(step(base,'Up'),{...base,y:55.15});
 assert.deepEqual(step(base,'Down',10),{...base,y:65.25});
 assert.equal(step({...base,fromX:true},'Right',1).x,9.125);
 assert.equal(step({...base,fromY:false},'Up').y,55.35);
 assert.equal(openingError({blank_width_mm:500,blank_length_mm:700,blank_cutouts:[moved]}),'');
 const notch={...base,x:0,kind:'notch'};
 assert.throws(()=>step(notch,'Left'),/привязана/);
 assert.equal(step(notch,'Up').y,55.15);
 assert.throws(()=>step({...base,x:429.9},'Right'),/не хватает/);
 assert.throws(()=>step({...base,x:.1},'Left'),/не хватает/);
});
