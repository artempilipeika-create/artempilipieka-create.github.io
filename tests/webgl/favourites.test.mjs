import test from 'node:test';
import assert from 'node:assert/strict';
import {bookmarked,mark,family,favourites} from '../../backend/v2/cabinet_assets/planner/favourites.mjs';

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
