import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import {PRODUCTION_MODELS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const script=readFileSync(new URL('../../backend/v2/cabinet_assets/3d.js',import.meta.url),'utf8');
const start=script.indexOf('/* module-catalogue:search */');
const end=script.indexOf('/* module-catalogue:search-end */');
const registry=JSON.parse(readFileSync(new URL('../../backend/v2/estimate_data/drilling.json',import.meta.url)));
const hashes=Object.entries(registry).filter(([key,rows])=>key.startsWith('module:')&&rows.length)
  .map(([key])=>key.split(':')[1]);
const {catalogueText,enrichCatalogueSearch,matchesCatalogueText,exactCatalogueModels,dryerCatalogueModels,catalogueModelLabel,nativeCatalogueScope,catalogueCardFacts}=vm.runInNewContext(
  script.slice(start,end)+';({catalogueText,enrichCatalogueSearch,matchesCatalogueText,exactCatalogueModels,dryerCatalogueModels,catalogueModelLabel,nativeCatalogueScope,catalogueCardFacts});',
  {MF_FURNITURE_CORE:globalThis.MF_FURNITURE_CORE,MF_CATALOGUE_DRILLING:hashes,mmText:n=>String(n).replace('.',',')});

const models=Object.entries(PRODUCTION_MODELS).map(([id,production])=>({id,production,...production,
  defaults:{w:production.native_defaults.width,h:production.native_defaults.height,d:production.scene_depth}}));

test('one catalogue query finds purposes and common names without mislabelling unrelated furniture',()=>{
  const cards=[
    ['Антресоль','Подъёмный фасад','wall-loft'],
    ['Пенал под технику','Духовка и СВЧ','tall-appliance'],
    ['Каминная вытяжка','Оборудование над варочной','worktop-hood'],
    ['Верхний шкаф','Посуда · MOUNT','ВМД1-600 (сушка).fr3d'],
    ['Шкаф с полками','Распашной фасад','wall-swing']
  ].map(card=>enrichCatalogueSearch(...card));
  for(const [index,query] of ['ШКАФ ПОД ПОТОЛОК','колонна для духовки','вытяжка','посудосушитель'].entries()){
    assert.equal(matchesCatalogueText(cards[index],catalogueText(query)),true,query);
    assert.equal(matchesCatalogueText(cards[4],catalogueText(query)),false,query);
  }
  assert.equal(matchesCatalogueText(cards[0],catalogueText('?!')),false);
  assert.equal(matchesCatalogueText(enrichCatalogueSearch('Тумба с шуфлядами'),catalogueText('шухляда')),true);
});

test('BAZIS code search resolves source-pinned variants and tolerates punctuation',()=>{
  const donor=models.find(model=>model.modern?.filling==='dryer'&&model.modern.side==='right');
  assert.ok(donor);
  const byId=exactCatalogueModels(catalogueText(donor.id.toUpperCase()),models);
  assert.equal(byId.length,1);
  assert.equal(byId[0].source_sha256,donor.source_sha256);
  const bySourceName=exactCatalogueModels(catalogueText(donor.source_file.replaceAll(' ','-')),models);
  assert.ok(bySourceName.some(model=>model.source_sha256===donor.source_sha256));
  assert.ok(exactCatalogueModels(catalogueText('ВМД1-600'),models).some(model=>model.modern?.family==='upper1'));
  assert.equal(exactCatalogueModels(catalogueText('сушка'),models).length,0);
});

test('module cards distinguish known drilling, mounting instructions and discrete stock sizes',()=>{
  const gas=models.find(model=>model.modern?.family==='gaslift'&&hashes.includes(model.source_sha256));
  assert.ok(gas);
  const known=catalogueCardFacts(gas,gas.defaults);
  assert.match(known[0],/Ш 300–600 · В 300–720 · Г 250–600 мм/);
  assert.match(known[1],/Вверх, подъёмное/);
  assert.match(known[2],/есть проверенные операции/);
  const donor=models.find(model=>model.pullout_dryer?.allowed_widths?.length>2&&!hashes.includes(model.source_sha256));
  assert.ok(donor);
  const separate=catalogueCardFacts(donor,donor.defaults,true);
  assert.match(separate[0],/Ш 600 \/ 700 \/ 800/);
  assert.match(separate[1],/Выдвижное/);
  assert.match(separate[2],/сверка по фрагменту БАЗИС/);
});

test('a purpose search offers source-pinned upper dryers as direct one- and two-door choices',()=>{
  const choices=dryerCatalogueModels('сушка',models);
  assert.equal(choices.length,4);
  for(const entry of choices){
    assert.match(catalogueModelLabel(entry),/^Верхний шкаф с сушкой · [12] двер/);
    assert.ok(entry.source_sha256);
  }
  const [inox]=dryerCatalogueModels('сушка inox 2 двери',models);
  assert.equal(inox.production.modern.door_count,2);
  assert.equal(inox.production.modern.dryer,'inox');
  assert.equal(dryerCatalogueModels('выдвижная сушка 700',models).length,0);
});

test('native upper dryers belong to Mine, while the legacy hood stays out of both catalogues',()=>{
  const definedHood=models.find(model=>model.production.wall_special?.family==='hood');
  assert.ok(definedHood);
  assert.equal(nativeCatalogueScope(definedHood),null);
  const dryers=dryerCatalogueModels('сушка',models);
  assert.equal(dryers.length,4);
  const mine=models.filter(m=>nativeCatalogueScope(m)==='mine');
  const kitchen=models.filter(m=>nativeCatalogueScope(m)==='kitchen');
  for(const scope of [mine,kitchen]){
    for(const query of [definedHood.id,definedHood.source_file,'ВМД2','ВМД2-600']){
      assert.ok(!exactCatalogueModels(catalogueText(query),scope).includes(definedHood));
    }
  }
  assert.ok(dryers.every(model=>mine.includes(model)));
  for(const query of ['сушка','сушка inox 2 двери','mount 600']){
    assert.ok(dryerCatalogueModels(query,mine).length);
    assert.equal(dryerCatalogueModels(query,kitchen).length,0);
  }
  for(const entry of dryers){
    assert.equal(exactCatalogueModels(entry.id,mine)[0],entry);
    assert.equal(exactCatalogueModels(entry.id,kitchen).length,0);
  }

  const originalUppers=models.filter(model=>['upper1','upper2'].includes(model.production.modern?.family)&&
    model.production.modern.filling!=='dryer');
  assert.ok(originalUppers.length>0);
  assert.ok(originalUppers.every(model=>nativeCatalogueScope(model)==='mine'));
  assert.ok(models.filter(model=>model.production.pullout_dryer).every(model=>nativeCatalogueScope(model)==='mine'));
});
