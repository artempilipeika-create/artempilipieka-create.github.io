import test from 'node:test';
import assert from 'node:assert/strict';
import {hardwareCard,checkFit,placementProblem,packCards,unpackCards,mergeCards,personalCatalogue}
 from '../../backend/v2/cabinet_assets/planner/personal-hardware.mjs';
import {defaultFitting,fittingCatalogue,fittingTransfer,planFittings}
 from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';

const data={category:'shoes',name:'Обувница',maker:'Мастерская',article:'F1',finish:'Антрацит',
 width:260,height:190,depth:415,price:25.13,currency:'BYN',rule:'perWidth',step:400,
 minWidth:300,maxWidth:1050,maxHeight:750,clearance:350,
 fragment:{name:'example.fr3d',data:btoa('QA inert placeholder')}};
const niche={width:900,height:740,depth:420,clearance:350};
test('Private fitting dimensions, decimal price, clearances and box overlaps',()=>{
 const card=hardwareCard(data);
 assert.deepEqual(checkFit(card,niche),{qty:3,total:75.39,errors:[]});
 assert.equal(checkFit(hardwareCard({...data,price:0}),niche).total,0);
 assert.equal(checkFit(hardwareCard({...data,price:null}),niche).total,null);
 for(const patch of [{width:299},{width:1051},{height:751},{depth:410},{clearance:null},{clearance:349}]){
  const fit=checkFit(card,{...niche,...patch});assert.ok(fit.errors.length);assert.equal(fit.qty,null);assert.equal(fit.total,null);
 }
 const boxes=[{card,x:0,y:0,z:0}];
 assert.equal(placementProblem(card,niche,{x:260,y:0,z:0},boxes),'');
 assert.match(placementProblem(card,niche,{x:200,y:15,z:0},boxes),/уже есть/);
 assert.match(placementProblem(card,niche,{x:850,y:0,z:0}),/границу/);
});
test('Backups are data only. Import discards executable fields and refuses invalid images or dimensions',()=>{
 const card=hardwareCard({...data,price:0,drilling:'Описание',script:'ignored'});
 const json=packCards([{card,owner:'user',id:42}]),[next]=unpackCards(json);
 assert.equal(json.includes('owner'),false);assert.equal(json.includes('script'),false);assert.deepEqual(next,card);
 assert.equal(next.fragment.type,'application/octet-stream');
 assert.throws(()=>unpackCards('{"items":[]}'));
 assert.throws(()=>personalCatalogue(()=>null));
 for(const patch of [{rule:'eval'},{step:0},{qty:0,rule:'fixed'},{price:-1},{price:1.021},{minWidth:100},
   {maxWidth:290},{width:Infinity},{fragment:{name:'../model.fr3d',data:btoa('qa')}},
   {photo:{name:'test.png',data:btoa('not an image')}},{fragment:{name:'file.html',data:btoa('qa')}}]){
  assert.throws(()=>hardwareCard({...data,...patch}));
 }
});
test('Duplicate imports never overwrite edited cards. Revisions detect stale editor state',()=>{
 const card=hardwareCard(data),rows=mergeCards([], [card,card]).writes;
 assert.equal(rows.length,1);
 const second=mergeCards(rows,[{...card,name:'replacement',maker:'МАСТЕРСКАЯ'}]);
 assert.equal(second.writes.length,0);assert.equal(second.skipped,1);
 const edited=mergeCards(rows,[{...card,archived:true}],rows[0]).writes;
 assert.equal(edited[0].revision,2);assert.equal(edited[0].id,rows[0].id);
 assert.throws(()=>mergeCards(edited,[card],rows[0]),/другой вкладке/);
});
test('Moving, copying and handing native fittings uses only the real matching SKU and validates the target',()=>{
 const first={section:0,level:0},second={...first,level:1};
 const initial=defaultFitting('115593',first);
 const s={width:850,height:2200,depth:580,thickness:18,sections:1,sectionShelves:[1],back:true,clearLayout:true,fittings:[initial]};
 const mirrored=fittingTransfer(s,initial,first,'mirror');
 assert.equal(mirrored.fittings[0].variant,'115594');assert.equal(s.fittings[0].variant,'115593');
 assert.notEqual(fittingCatalogue['115593'].sha,planFittings({...s,fittings:mirrored.fittings})[0].p.sha);
 const copied=fittingTransfer(s,initial,second,'copy');
 assert.equal(copied.fittings.length,2);assert.notEqual(copied.id,initial.id);
 assert.equal(fittingTransfer(s,initial,second,'move').id,initial.id);
 assert.throws(()=>fittingTransfer(s,initial,first,'copy'),/пересекаются/);
 assert.throws(()=>fittingTransfer(s,initial,{...first,level:3},'move'));
 assert.equal(s.fittings.length,1);
});
