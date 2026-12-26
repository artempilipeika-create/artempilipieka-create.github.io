import test from 'node:test';
import assert from 'node:assert/strict';
import {quickWardrobeDimensions} from '../../backend/v2/cabinet_assets/planner/quick-estimate.mjs';
import {assembledMeasures} from '../../backend/v2/cabinet_assets/planner/photo-dimensions.mjs';

test('Quick estimate fits up to three shelves in each section without changing finished dimensions',()=>{
  for(const [height,count] of [[200,1],[251,1],[252,2],[300,2],[329,2],[330,3],[2200,3]]){
    for(const width of [300,900,1000,1001,2400]){
      const measured={width,height,depth:600};
      const {spec,assumption}=quickWardrobeDimensions(measured);
      assert.equal(assumption,'');
      assert.deepEqual(spec.sectionShelves,Array(Math.ceil(width/1000)).fill(count));
      assert.deepEqual(assembledMeasures(spec).finished,measured);
    }
  }
});

test('Two dimensions preserve the short cabinet and identify only the missing measurement',()=>{
  const {spec,dimensions,assumption}=quickWardrobeDimensions({width:900,height:200});
  assert.deepEqual(spec.sectionShelves,[1]);
  assert.match(assumption,/^Глубина /);
  assert.deepEqual(assembledMeasures(spec).finished,dimensions);
});
