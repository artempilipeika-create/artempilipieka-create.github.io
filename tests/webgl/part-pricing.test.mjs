import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyBores,linkRegister,registerColumns} from '../../backend/v2/cabinet_assets/planner/part-pricing-ui.mjs';
import {boreWorkbook} from '../../backend/v2/cabinet_assets/planner/register-bore-export.mjs';
import {inflateRawSync} from 'node:zlib';

const row={id:'a',source:'a',position:'M1-01',size:[600,400,18],operations:[],cost:null};
const hole={x:0,y:8,z:2,dx:1,dy:0,dz:0,depth:8,diameter:5};
const p={item:'a',mark:'М1-01',name:'test',material:'А',size:[400,600,18],holes:[hole]};
const doc=(...panels)=>({schema:1,panels});

test('Local drilling only binds on a unique ID, mark and actual ordered dimensions',()=>{
 const exact=verifyBores([row],doc(p));
 assert.equal(exact.matched,1);
 assert.deepEqual(exact.entries[0].holes,[hole]);
 for(const patch of [{item:'b'},{mark:'M1-02'},{size:[600,400,18]}])
  assert.equal(verifyBores([row],doc({...p,...patch})).matched,0);
 assert.equal(verifyBores([row,row],doc(p)).matched,0);
 assert.throws(()=>verifyBores([row],doc(p,p)));
 assert.throws(()=>verifyBores([row],doc({...p,holes:[{...hole,dx:0}]})));
});
test('Pricing never follows an ambiguous row or changed dimensions',()=>{
 const r={itemId:'a',it:{module_type:'blank'},length:600,width:400,thickness:18,terms:''};
 const changed={...r,length:605};
 linkRegister([changed],[row]);assert.equal(changed.settled,undefined);
 linkRegister([r],[row,row]);assert.equal(r.settled,undefined);
 linkRegister([r],[row]);assert.equal(r.settled,row);
 const cols=registerColumns(r,{currency:'BYN'});
 assert.equal(cols[0],'M1-01');assert.equal(cols.at(-1),'Нет отдельной суммы');
});
test('local Excel includes only matched positions and literal text from the workshop',async()=>{
 const rows=[{...row,name:'=HYPERLINK("local")',cost:{cents:65654521}},{...row,id:'b',position:'M1-02'}];
 const map=verifyBores(rows,doc({...p,name:'Панель <&>'},{...p,item:'b',holes:[{...hole,x:3456}]}));
 const zip=Buffer.from(await (await boreWorkbook(rows,map)).arrayBuffer());
 const docs=new Map();let start=0;
 while(zip.readUInt32LE(start)===0x04034b50){
  const length=zip.readUInt32LE(start+18),offset=start+30+zip.readUInt16LE(start+26);
  const name=zip.subarray(start+30,offset).toString();
  docs.set(name,inflateRawSync(zip.subarray(offset,offset+length)).toString());start=offset+length;
 }
 assert.equal(zip.readUInt32LE(start),0x02014b50);
 const parts=docs.get('xl/worksheets/sheet1.xml'),holes=docs.get('xl/worksheets/sheet2.xml');
 assert.match(parts,/Панель &lt;&amp;&gt;/);assert.match(parts,/Другая позиция/);
 assert.doesNotMatch(parts,/<f>|65654521/);
 assert.match(holes,/M1-01/);assert.doesNotMatch(holes,/3456|M1-02/);
 assert.match(holes,/<c r="J2"><v>8<\/v>/);
 await assert.rejects(boreWorkbook(rows,{...map,matched:0}));
});
