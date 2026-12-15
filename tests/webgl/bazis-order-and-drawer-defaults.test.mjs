import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {chooseDrawerBoard,drawerBoardFinish,fetchDrawerBoardDefaults,defaultDrawerBoard} from '../../backend/v2/cabinet_assets/planner/drawer-board-defaults.mjs';

test('16 mm board finish follows the verified kit, never the carcass thickness',async()=>{
 const rows=[
  {variant_id:'000bad',name:'ЛДСП BYSPAN 960 SM',thickness:16},
  {variant_id:'001bad',name:'ЛДСП EGGER Бетон Чикаго темно-серый',thickness:16},
  {variant_id:'white18',name:'ЛДСП EGGER W960 SM',thickness:18},
  {variant_id:'white16',name:'ЛДСП EGGER W960 SM',thickness:16},
  {variant_id:'grey16',name:'ЛДСП серый 612 PE',thickness:16},
  {variant_id:'other16',name:'ЛДСП белый 601 PE',thickness:16},
 ];
 assert.equal(drawerBoardFinish('legrabox-c'),'grey');
 assert.equal(drawerBoardFinish('aq-88'),'white');
 assert.equal(drawerBoardFinish('aq-inner-88-graphite'),'grey');
 assert.equal(chooseDrawerBoard(rows,'white').variant_id,'white16');
 assert.equal(chooseDrawerBoard(rows,'grey').variant_id,'grey16');
 assert.equal(chooseDrawerBoard(rows.filter(m=>m.variant_id!=='white16'),'white'),null);
 assert.equal(chooseDrawerBoard([{variant_id:'st9',name:'ЛДСП EGGER W960 ST9',thickness:16}],'white').variant_id,'st9');
 const cached=[];
 await fetchDrawerBoardDefaults({request:async()=>({items:rows}),cacheMaterial:m=>cached.push(m.variant_id)});
 assert.deepEqual(cached,['white16','grey16']);
 assert.equal(defaultDrawerBoard('legrabox-f'),'grey16');
 assert.equal(defaultDrawerBoard('aq-88'),'white16');
 assert.equal(defaultDrawerBoard('unknown'),null);
});

test('native cabinet blocks are allocated numerically before fragments, shared blocks last',()=>{
 const src=readFileSync(new URL('../../tools/bazis_import/Martin_Forest_Import_v9_9_8_BLANKS.js',import.meta.url),'utf8');
 const mirror=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 assert.equal(src,mirror);
 const created=[];
 const context=vm.createContext({objects3d:{NewBlock:(name,owner)=>{created.push(name);return {name,owner};}}});
 vm.runInContext(src.slice(src.indexOf('function wardrobeChild('),src.indexOf('function wardrobeOwners(')),context);
 const row=(id,number,display_mark)=>({cabinet_block:{id,name:id,part_name:'board'},assembly_module:{number,display_mark}});
 const plan=context.wardrobeBlockPlan([row('M3',3),row('M2',2),row('M1',1),row('Ц1',1,'Ц1'),row('M4',4),row('СТ1',9,'СТ1')]);
 context.createOrderedCabinets(plan,{});
 assert.deepEqual(created,['M1','M2','M3','M4','Ц1','СТ1']);
});
