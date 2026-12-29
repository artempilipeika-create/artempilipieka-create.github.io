import test from 'node:test';
import assert from 'node:assert/strict';
import {bankCell,liftBank,relocateBank,destinations,checkedBank,copyBoxOptions} from '../../backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
import {newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {reshapeDrawerBand} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';

const bank=()=>({kind:'internal',layout:'equal',gap:30,swingPads:{},railLength:400,
 faces:[{height:null,box:{height:110}},{height:null}]});
const example=()=>({...newWardrobe(),width:1700,height:2100,depth:600,sections:2,sectionShelves:[2,1],clearLayout:true,
 drawerBanks:[bank()],nicheSplits:[{kind:'shelves',section:1,level:0,
 columns:[{gaps:[440,null]},{gaps:[480,null]}]}]});
const place=(section,level,column=null,opening=0)=>({section,level,column,opening});

test('selective drawer box options respect the target finish, rail and height',()=>{
 const f=example(),[a,b]=f.drawerBanks[0].faces;
 a.panels={sides:{thickness:18,edges:'1111'}};
 a.floorGroove={width:4,depth:5,offset:7,clearance:1};
 const material='71118e45-0ce3-534b-ad68-db1238304f18';
 b.panels={sides:{thickness:18,material}};
 b.box={height:115};
 const next=copyBoxOptions(f,0,0,[1],['floorGroove','panels']);
 const face=next.drawerBanks[0].faces[1];
 assert.deepEqual(face.panels.sides,{thickness:18,edges:'1111',material});
 assert.equal(face.box.height,115);
 assert.deepEqual(face.floorGroove,a.floorGroove);
 assert.equal(next.drawerBanks[0].railLength,400);
 assert.equal(b.floorGroove,undefined);
 b.system='other';
 assert.throws(()=>copyBoxOptions(f,0,0,[1],['floorGroove']),/системой/);
});

test('one move retains controls and manual material identity across two column slots and back',()=>{
 const f=example(),keys=new Map([['drawer-0-0-face','material'],['shelf-0-1','second']]);
 f.handleGroups={drawers:{manual:['drawer-0-0-face']}};
 const copy=structuredClone(f);
 const a=relocateBank(f,0,place(1,0,1,1),keys);
 assert.deepEqual(f,copy);assert.equal(a.added,true);
 assert.equal(a.fields.drawerBanks[0],null);
 assert.equal(a.fields.drawerBanks[34].columnOpening,1);
 assert.equal(a.fields.drawerBanks[34].railLength,400);
 assert.equal(a.keys.get('drawer-34-0-face'),'material');
 assert.deepEqual(a.fields.handleGroups.drawers.manual,['drawer-34-0-face']);
 assert.equal(a.built.drawerBanks[34].mountWidth,a.built.drawerBanks[34].right-a.built.drawerBanks[34].left);
 const b=relocateBank(a.fields,34,place(1,0,0,0),a.keys);
 assert.equal(b.fields.drawerBanks[1].height,440);
 assert.equal(b.fields.drawerBanks[1].faces[0].box.height,110);
 const c=relocateBank(b.fields,1,place(0,1),b.keys);
 assert.equal(c.fields.drawerBanks[3].columnOpening,undefined);
 assert.ok(c.built.drawerBanks[3].mountWidth>b.built.drawerBanks[1].mountWidth);
 assert.equal(c.keys.get('drawer-3-0-face'),'material');
});
test('lifting a floor block inserts its support once and moves both shelves on the second lift',()=>{
 const f=example(),before=checkedBank(f).drawerBanks[0],keys=new Map([['drawer-0-1-face','ash'],['shelf-0-1','nut']]);
 const a=liftBank(f,0,150,keys);
 assert.equal(a.added,true);
 assert.equal(a.fields.sectionShelves[0],3);
 assert.equal(a.keys.get('drawer-3-1-face'),'ash');
 assert.equal(a.keys.get('shelf-0-2'),'nut');
 assert.equal(a.built.drawerBanks[3].base,before.base+150);
 assert.equal(a.built.drawerBanks[3].top,before.top+150);
 const b=liftBank(a.fields,3,-40,a.keys);
 assert.equal(b.added,false);
 assert.equal(b.built.drawerBanks[3].base,before.base+110);
 assert.equal(b.built.drawerBanks[3].top,before.top+110);
 assert.equal(b.fields.sectionShelves[0],3);
});
test('shift within the same column does not alias source with neighbor, locked or occupied openings fail cleanly',()=>{
 const a=relocateBank(example(),0,place(1,0,0,0));
 const b=relocateBank(a.fields,1,place(1,0,0,1));
 assert.equal(b.fields.drawerBanks[1].columnOpening,1);
 assert.deepEqual(bankCell(b.fields,1),place(1,0,0,1));
 const other=relocateBank(b.fields,1,place(1,0,1),null,true);
 const snapshot=structuredClone(other.fields);
 assert.throws(()=>relocateBank(other.fields,1,place(1,0,1)),/уже есть/);
 assert.deepEqual(other.fields,snapshot);
 const available=destinations(other.fields,1).filter(p=>p.section===1&&p.level===0&&p.column===1);
 assert.deepEqual(available,[place(1,0,1,1)]);
 const locked=example();locked.gapLocks=[[0],[]];
 assert.throws(()=>liftBank(locked,0,120),/фиксацию/);
});
test('paired blocks retain their divider and can refill an empty half',()=>{
 const f=example();f.nicheSplits.push({kind:'drawers',section:0,level:0,edge:'open'});
 f.drawerBanks[33]=bank();
 const a=relocateBank(f,33,place(0,1));
 assert.equal(a.fields.nicheSplits.at(-1).emptySide,'right');
 assert.ok(a.built.drawerBanks[0]);assert.ok(!a.built.drawerBanks[33]);
 const b=relocateBank(a.fields,3,place(0,0,1));
 assert.equal(b.fields.nicheSplits.at(-1).emptySide,undefined);
 assert.equal(b.fields.drawerBanks[33].faces.length,2);
});
test('drawing only exposes row and block handles in the selected drawer editor',()=>{
 const f=example(),built=checkedBank(f);
 const draw=drawerDetail=>wardrobeDrawing(built,'sections',0,null,null,{editor:true,dimensions:true,level:0,column:0,opening:0,drawerDetail}).svg;
 assert.match(draw(true),/data-drawer-move="0"/);
 assert.match(draw(true),/data-drawer-band="0" data-row="1" data-left=/);
 assert.doesNotMatch(draw(false),/data-drawer-move/);
});
test('editor sheet keeps body handles and drawer gap annotations separate from the printable view',()=>{
 const built=checkedBank(example());
 const {svg}=wardrobeDrawing(built,'sections',0,null,null,{editor:true,bodySizing:true,dimensions:true,level:0,drawerDetail:true});
 assert.match(svg,/data-case-dimensions=/);
 for(const edge of ['left','right','top','bottom']){
  const grip=svg.split('data-body-edge="'+edge+'"')[1]?.split('</g>')[0];
  assert.match(grip,/<text[^>]*>[0-9]+<\/text>/);
 }
 for(const key of ['cover','between']){
  assert.ok(svg.includes('data-drawer-dimension="'+key+'" data-mm="30"'));
 }
 assert.doesNotMatch(wardrobeDrawing(built,'sections').svg,/data-case-dimensions=|data-body-edge=/);
});
test('manual column width and surviving drawer grooves follow the row through split, merge and transfer',()=>{
 const f=example(),groove={kind:'groove',edge:'x0',face:1,width:4,depth:5,offset:18};
 f.machining={'drawer-0-1-face':[groove]};
 const before=structuredClone(f);
 const split=reshapeDrawerBand(f,{section:0,level:0,column:0,index:1,mode:'pair',leftWidth:370});
 assert.equal(split.built.drawerBanks[3].mountWidth,370);
 assert.equal(split.built.drawerBanks[36].mountWidth,435);
 for(const slot of [3,36])assert.deepEqual(split.fields.machining['drawer-'+slot+'-0-face'],[groove]);
 const wide=()=>reshapeDrawerBand(split.fields,{section:0,level:1,column:1,index:0,mode:'wide'});
 assert.throws(wide,/обработка/);
 delete split.fields.machining['drawer-3-0-face'];
 const joined=wide();
 assert.deepEqual(joined.fields.machining,{'drawer-3-0-face':[groove]});
 const moved=relocateBank(joined.fields,3,place(1,0,1));
 assert.deepEqual(moved.fields.machining,{'drawer-34-0-face':[groove]});
 assert.deepEqual(f,before);
});
