import test from 'node:test';
import assert from 'node:assert/strict';
import {drawerSystemLocks} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';

test('Changing the system must explicitly account for each dropped guide lock',()=>{
 const source={railLength:450,faces:[{guide:{railLength:400}},{system:'a',guideLength:500},{}]};
 const old=structuredClone(source);
 assert.deepEqual(drawerSystemLocks(source,structuredClone(source)),[]);
 const conversion={faces:[{system:'b'},{system:'b',guideLength:500},{system:'b'}]};
 assert.deepEqual(drawerSystemLocks(source,conversion),['Шуфляда 1 снизу · 400 мм','Длина направляющих блока · 450 мм']);
 assert.deepEqual(drawerSystemLocks(source,{railLength:450,faces:[source.faces[0],{},{}]}),['Шуфляда 2 снизу · 500 мм']);
 assert.deepEqual(drawerSystemLocks(source,{faces:[source.faces[0],source.faces[1],{}]}),[]);
 assert.deepEqual(source,old);
});
