import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {cellGeometry,setClearWidth,setClearHeight,toggleWidthLock,copyShelf,pasteShelf,distributeShelves} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {nicheSlot} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';

const pos={section:0,level:0};
const base=()=>({...newWardrobe(),sectionShelves:[2],width:1190,depth:600});
function ui(fields){return {fields,changed(){},output:{},sourceKeys:new Map()};}
test('additional post remaps keys and lighting on both halves, lock protects the adjacent span',()=>{
 const f=editPartition(base(),{...pos,through:1}).fields;
 const key='shelf-niche-0-0-0-0';
 f.lighting={[key]:[{system:'lira-1708',anchor:'front',offset:70,face:0}]};
 const {fields,keys}=editPartition(f,{...pos,addColumn:0},new Map([[key,'oak'],['niche-0-0-divider','elm']]));
 assert.equal(keys.get('shelf-niche-0-0-1-0'),'oak');
 assert.equal(keys.get('niche-0-0-1-divider'),'elm');
 assert.equal(fields.lighting['shelf-niche-0-0-1-0'][0].offset,70);
 const left={...pos,column:0,opening:0},middle={...left,column:1};
 setClearWidth(fields,left,240);
 toggleWidthLock(fields,middle);
 assert.throws(()=>setClearWidth(fields,left,220),/зафиксирована/);
 assert.throws(()=>editPartition(fields,{...pos,removeColumn:0}),/фиксацию/);
 fields.width+=100;
 assert.equal(cellGeometry(wardrobeSpec(fields),middle).widths[1],cellGeometry(fields,middle).widths[1]);
 toggleWidthLock(fields,middle);
 const back=editPartition(fields,{...pos,removeColumn:0},keys);
 assert.equal(back.keys.get('niche-0-0-divider'),'elm');
 assert.equal(wardrobeSpec(back.fields).nicheSplits[0].columns.length,2);
});
test('distribution and group paste leave other openings intact',()=>{
 const f={...base(),sectionShelves:[4]};
 setClearHeight(f,pos,220);
 const cells=[pos,{...pos,level:1}];
 const previous=cellGeometry(f,pos).sizes;
 distributeShelves(f,cells);
 const sizes=cellGeometry(f,pos).sizes;
 assert.deepEqual(sizes.slice(3),previous.slice(3));
 assert.ok(Math.max(...sizes.slice(0,3))-Math.min(...sizes.slice(0,3))<=1);
 const keys=new Map([['shelf-0-0','A'],['shelf-0-1','B']]);
 const copies=pasteShelf(f,{...pos,level:4},cells.map(c=>copyShelf(f,c,keys)),keys);
 assert.deepEqual([...copies.values()],['A','B','A','B']);
 assert.deepEqual(wardrobeSpec(f).sectionShelves,[6]);
});
test('side drawers only occupy the chosen local opening',()=>{
 const form=ui(editPartition(base(),{...pos,through:1}).fields);
 installBank(form,0,0,null,false,'internal',{column:1,opening:1,count:2});
 assert.equal(form.output.textContent,undefined);
 assert.equal(form.fields.drawerBanks[nicheSlot(0,0,1)].columnOpening,1);
 assert.equal(form.fields.drawerBanks[0],null);
 assert.deepEqual(form.fields.nicheSplits[0].columns.map(c=>c.gaps.length),[2,3]);
 const original=structuredClone(form.fields.drawerBanks[33]);
 installBank(form,0,0,null,false,'internal',{column:1,opening:0,count:1});
 assert.equal(form.output.textContent,undefined);
 assert.deepEqual(form.fields.drawerBanks[33],original);
 assert.equal(form.fields.drawerBanks[913].columnOpening,0);
 const saved=structuredClone(form.fields);
 installBank(form,0,0,null,false,'internal',{column:1,opening:0,count:1});
 assert.deepEqual(form.fields,saved);
 assert.match(form.output.textContent,/уже установлен/);
});
test('top anchored and elevated drawers retain material and manual handles when moved',()=>{
 for(const origin of ['top','offset']){
   const form=ui(base());
   installBank(form,0,0,null,false,'internal',{origin,height:400,offset:200});
   assert.equal(form.output.textContent,undefined);
   const from=nicheSlot(0,1),bank=form.fields.drawerBanks[from];
   assert.equal(bank.height,400);
   const key='drawer-'+from+'-0-face';
   form.sourceKeys.set(key,'oak');
   form.fields.handleGroups={drawers:{manual:[key]}};
   const level=origin==='offset'?3:2;
   installBank(form,0,level,bank,false,undefined,{moveFrom:from});
   assert.equal(form.output.textContent,undefined);
   assert.equal(form.fields.drawerBanks[from],null);
   assert.equal(form.fields.drawerBanks[nicheSlot(0,level)].faces.length,bank.faces.length);
   const target='drawer-'+nicheSlot(0,level)+'-0-face';
   assert.equal(form.sourceKeys.get(target),'oak');
   assert.deepEqual(form.fields.handleGroups.drawers.manual,[target]);
 }
});
