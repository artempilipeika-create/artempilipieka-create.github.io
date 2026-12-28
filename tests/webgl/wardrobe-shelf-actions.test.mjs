import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {copyShelf,pasteShelf,deleteShelf,toggleWidthLock,cellGeometry} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
import {sectionWidths,columnWidths} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {cleanSpec} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
const a={section:0,level:0,column:null,opening:0};
test('locks keep clear width when resizing, with remaining width shared across free spans',()=>{
 const f={...newWardrobe(),width:1272,sections:3,sectionShelves:[1,0,0]};
 toggleWidthLock(f,{...a,section:1});f.width+=150;
 const s=cleanSpec(wardrobeSpec(f));
 assert.deepEqual(s.widthLocks,[null,400,null]);assert.deepEqual(sectionWidths(s),[475,400,475]);
 assert.deepEqual(s.dividerPositions,[475,893]);
 toggleWidthLock(f,{...a,section:1});assert.equal(f.widthLocks,undefined);assert.deepEqual(sectionWidths(f),[475,400,475]);
});
test('a pinned right opening survives resize and reload',()=>{
 const f=editPartition(newWardrobe(),a).fields;
 toggleWidthLock(f,{...a,column:1});f.width+=100;
 const s=wardrobeSpec(f);
 assert.deepEqual(columnWidths(s.nicheSplits[0],864),[473,373]);
 assert.equal(s.nicheSplits[0].leftWidth,473);
});
test('copy and delete re-index saved material, machining and light settings',()=>{
 const f={...newWardrobe(),sectionShelves:[2],lighting:{'shelf-0-0':[{system:'lira-1708',anchor:'front',offset:70,face:0}]}};
 const k=new Map([['shelf-0-0','A'],['shelf-0-1','B']]),clip=copyShelf(f,a,k);
 const to={...a,level:1},out=pasteShelf(f,to,clip,k);
 const spec=wardrobeSpec(f);assert.equal(spec.sectionShelves[0],3);
 assert.deepEqual(out,new Map([['shelf-0-0','A'],['shelf-0-1','A'],['shelf-0-2','B']]));
 assert.equal(f.lighting['shelf-0-1'][0].offset,70);f.lighting['shelf-0-1'][0].offset=90;
 assert.equal(f.lighting['shelf-0-0'][0].offset,70);
 assert.deepEqual(deleteShelf(f,to,out),k);assert.deepEqual(Object.keys(f.lighting),['shelf-0-0']);wardrobeSpec(f);
});
test('editing one column leaves the other side and neighboring boards alone',()=>{
 const f=editPartition({...newWardrobe(),sectionShelves:[3]},{...a,through:2}).fields;
 const to={...a,column:0},others=structuredClone(f.nicheSplits[0].columns[1]);
 const k=new Map([['shelf-niche-0-0-0-0','A'],['shelf-0-0','top']]);
 const out=deleteShelf(f,to,k);
 assert.equal(out.get('shelf-0-0'),'top');assert.equal(cellGeometry(f,to).sizes.length,2);
 assert.deepEqual(others,f.nicheSplits[0].columns[1]);wardrobeSpec(f);
});
