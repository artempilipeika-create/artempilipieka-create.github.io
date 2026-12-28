import test from 'node:test';
import assert from 'node:assert/strict';
import {compactSteps,saveSteps} from '../../backend/v2/cabinet_assets/planner/cabinet-workspace.mjs';
test('The previous step layout is respected and new choices are account-specific',()=>{
 const original=globalThis.localStorage;
 const values=new Map();
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
  assert.equal(compactSteps('a'),false);
  values.set('mf.wardrobe.compactSteps','1');
  assert.equal(compactSteps('a'),true);
  assert.equal(saveSteps('a',false),true);
  assert.equal(compactSteps('b'),true);
  assert.equal(compactSteps('a'),false);
  assert.equal(values.get('mf.wardrobe.compactSteps'),'1');
  assert.equal(values.get('mf.wardrobe.compactSteps.a'),'0');
 }finally{
  if(original===undefined)delete globalThis.localStorage;
  else Object.defineProperty(globalThis,'localStorage',{configurable:true,value:original});
 }
});
