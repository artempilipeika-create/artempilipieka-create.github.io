import assert from 'node:assert/strict';
import test from 'node:test';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';
import {estimateMoney,purchaseAmount,purchasePrice} from '../../backend/v2/cabinet_assets/planner/pricing-currency.mjs';

test('material price input keeps decimal precision and distinguishes free material from a blank price',()=>{
  assert.equal(purchaseAmount(' 120,125001 '),'120.125001');
  assert.equal(purchaseAmount('0'),'0');
  assert.equal(purchaseAmount(''),null);
  assert.equal(purchaseAmount('12.3,4'),null);
  assert.equal(purchaseAmount('1000000000'),null);
  assert.equal(purchaseAmount('12.1234567'),null);
  assert.equal(purchasePrice('120.125001','PLN','sheet'),'120,125001 PLN за лист');
  assert.equal(estimateMoney('55.2575','EUR'),'55,26 EUR');
  assert.equal(estimateMoney(null,'EUR'),'—');
});

test('undo and redo restore the estimate currency and one-off material price with the project draft',()=>{
  const key='sheet:9b758b10-1a49-4a2d-b90b-18c5357e32e0:18';
  let project={name:'Мастерская',scene:{items:[]}};
  const history=new History({snapshot:()=>project,restore:next=>{project=next;}});
  history.run('Валюта сметы',()=>{project.scene.estimateCurrency='EUR';});
  history.run('Цена материала',()=>{project.scene.materialPriceOverrides={
    [key]:{amount:'120.125001',currency:'PLN',unit:'sheet'},
  };});
  history.undo();
  assert.equal(project.scene.materialPriceOverrides,undefined);
  assert.equal(project.scene.estimateCurrency,'EUR');
  history.undo();
  assert.equal(project.scene.estimateCurrency,undefined);
  history.redo();
  history.redo();
  assert.equal(project.scene.estimateCurrency,'EUR');
  assert.equal(project.scene.materialPriceOverrides[key].amount,'120.125001');
});
