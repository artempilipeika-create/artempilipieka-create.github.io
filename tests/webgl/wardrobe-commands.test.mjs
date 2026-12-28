import test from 'node:test';
import assert from 'node:assert/strict';
import {nicheBindings,nicheCommand} from '../../backend/v2/cabinet_assets/planner/wardrobe-commands.mjs';
test('niche shortcuts use top row and numeric keypad, ignoring text input modifiers and repeats',()=>{
 for(const [i,name] of ['shelf','split','drawer','rod','front','lighting','fitting'].entries()){
   const key=String(i+1);
   for(const prefix of ['Digit','Numpad']){
     const ev={code:prefix+key,key};
     assert.equal(nicheCommand(ev),name);
     for(const flag of ['ctrlKey','metaKey','altKey','shiftKey','isComposing','repeat','defaultPrevented'])assert.equal(nicheCommand({...ev,[flag]:true}),undefined);
     assert.equal(nicheCommand({...ev,key:'End'}),undefined);
   }
 }
});
test('bindings remain unique and fall back when a saved layout is invalid',()=>{
 const keys=nicheBindings();[keys[0],keys[6]]=['7','1'];
 assert.equal(nicheCommand({key:'7',code:'Digit7'},keys),'shelf');
 keys[6]='7';assert.deepEqual(nicheBindings(keys),nicheBindings());
 assert.deepEqual(nicheBindings({}),nicheBindings());
});
