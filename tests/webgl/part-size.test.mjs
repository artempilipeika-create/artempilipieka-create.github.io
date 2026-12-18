import test from 'node:test';
import assert from 'node:assert/strict';
import {divideParts,halfMm,onHalfMm,snapPartField} from '../../backend/v2/cabinet_assets/planner/part-size.mjs';
import {blankItem,validateBlank,blanksCSV,cuttingSize} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {fittedFaceHeights} from '../../backend/v2/cabinet_assets/planner/wardrobe-niches.mjs';
import {trimPieces} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-layout.mjs';

test('sizes are snapped at entry, coordinates, tape and cutting compensation keep their precision',()=>{
 for(const [x,wanted] of [[500,500],[500.25,500.5],[500.3,500.5],[500.5,500.5],[500.8,501]]){
   const f={valueAsNumber:x,value:String(x),validity:{}};
   snapPartField(f);assert.equal(Number(f.value),wanted);assert.equal(halfMm(x),wanted);
 }
 for(const axis of ['horizontal','side','back','front']){
   const panel=blankItem({length:500.5,partWidth:360.5,axis,edges:'1111',x:250.25,
     blank_edge_thickness_mm:axis==='front'?1:.8});
   assert.equal(validateBlank(panel),'');
   assert.equal(panel.x,250.25);
   assert.deepEqual(cuttingSize(panel),{length:500.5,width:360.5});
   assert.match(blanksCSV([panel],()=>null),/500[.,]5/);
 }
});

test('balanced panels keep every opening, every seam and both end reveals',()=>{
 assert.deepEqual(divideParts(659,3),[219.5,220,219.5]);
 assert.deepEqual(divideParts(356.5,2),[178.5,178]);
 for(let count=1;count<=24;count++)for(let r=0;r<count*2;r++){
    const total=100*count+r/2;
    const sizes=divideParts(total,count);
    assert.ok(sizes.every(onHalfMm));
    assert.equal(sizes.reduce((a,b)=>a+b,0),total);
    assert.ok(Math.max(...sizes)-Math.min(...sizes)<=.5);
 }
 const result=fittedFaceHeights({layout:'manual',height:725,gap:3,faces:[{height:250.5},{height:201},{height:null}]},1);
 assert.deepEqual(result,[250.5,201,264.5]);
 assert.deepEqual(trimPieces(0,2780.5,'auto',null),[{bottom:0,height:1390.5},{bottom:1390.5,height:1390}]);
});
