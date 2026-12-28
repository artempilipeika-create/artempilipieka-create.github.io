import test from 'node:test';
import assert from 'node:assert/strict';
import {bookmarked,mark,family,favourites} from '../../backend/v2/cabinet_assets/planner/favourites.mjs';
import {syncFavourites} from '../../backend/v2/cabinet_assets/planner/favourites.mjs';

test('category and account isolate the stored catalogue references',()=>{
 const map=new Map();
 globalThis.localStorage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 globalThis.MF_FAVOURITES_OWNER='first';
 assert.equal(mark('handle','72','Ручка'),true);
 assert.equal(mark('material','72','Плита'),true);
 assert.equal(mark('handle','72','Ручка'),false);
 assert.equal(bookmarked('material',72),true);
 globalThis.MF_FAVOURITES_OWNER='next';
 assert.equal(favourites().length,0);
 globalThis.MF_FAVOURITES_OWNER='first';
 assert.deepEqual(favourites().map(r=>r.group),['material']);
 assert.equal(family('Профильная ручка Gola'),'profile');
 assert.equal(family('Петля Blum'),'hinge');
 assert.equal(family('Направляющие скрытого монтажа'),'runner');
 assert.equal(family('Шкант 8 мм'),'fix');
});

test('blocked browser storage only keeps session references',()=>{
 globalThis.localStorage={getItem:()=>{throw Error()},setItem:()=>{throw Error()}};
 globalThis.MF_FAVOURITES_OWNER='guest';
 assert.equal(mark('handle','321','Ручка'),true);
 assert.equal(bookmarked('handle','321'),true);
 assert.equal(bookmarked('pattern','321'),false);
});

test('merge on first sync, edits in flight, server removal and owner change',async()=>{
 const storage=new Map();
 globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 globalThis.MF_FAVOURITES_OWNER='owner15';
 const ok=items=>({ok:true,json:async()=>({items})});
 const a={group:'hinge',code:'05',label:'Петля'};
 const b={group:'runner',code:'04',label:'Направляющая'};
 const c={group:'pattern',code:'01',label:'Шкаф'};
 mark(a.group,a.code,a.label);
 await syncFavourites(async(_,options)=>{
  assert.deepEqual(JSON.parse(options.body),{account:'owner15',add:[a],remove:[]});
  mark(b.group,b.code,b.label);
  return ok([a,c]);
 });
 assert.deepEqual(favourites(),[b,a,c]);
 mark(a.group,a.code,a.label);
 await syncFavourites(async(_,options)=>{
  assert.deepEqual(JSON.parse(options.body),{account:'owner15',add:[b],remove:[{group:'hinge',code:'05'}]});
  return ok([b]);
 });
 assert.deepEqual(favourites(),[b]);
 await assert.rejects(syncFavourites(async()=>({ok:false})));
 assert.deepEqual(favourites(),[b]);
 await assert.rejects(syncFavourites(async()=>{globalThis.MF_FAVOURITES_OWNER='changed';return ok([c]);}));
 assert.deepEqual(favourites(),[]);
});
