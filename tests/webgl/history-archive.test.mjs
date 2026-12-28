import test from 'node:test';
import assert from 'node:assert/strict';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';
import {archiveKey,ActionArchive,restoreArchivedStep,sortedSteps} from '../../backend/v2/cabinet_assets/planner/history-archive.mjs';

function setUp(){
 let value={name:'Шкаф',scene:{room:{width:3300},items:[{bazis_file:'A.fr3d',bazis_sha256:'012345',width:380}]}};
 let user='manager',project='one',enabled=false;
 const notices=[],saved=[];
 const bridge={projectId:()=>project,userId:()=>user,status:message=>notices.push(message)};
 const adapter={bridge,snapshot:()=>structuredClone(value),restore:s=>{value=structuredClone(s);}};
 const history=new History(adapter,3);
 history.archive=new ActionArchive(bridge,(key,label,doc)=>saved.push({key,label,doc}),()=>enabled);
 return {bridge,history,adapter,notices,saved,interaction:{editable:()=>true},
   edit:x=>history.run('Ширина '+x,()=>{value.scene.items[0].width=x;}),
   switchTo:(u,p)=>{user=u;project=p;},enable:()=>{enabled=true;}};
}
test('local history is opt-in and keeps actions beyond the undo window, including abandoned branches',async()=>{
 const app=setUp(),h=app.history;
 app.edit(400);app.edit(410);
 await h.archive.writing;assert.equal(app.saved.length,0);
 app.enable();h.archive.start(h);
 for(let i=0;i<100;i++)app.edit(420+i);
 h.undo();h.undo();app.edit(500);
 await h.archive.writing;
 assert.equal(h.undoStack.length,2);
 assert.equal(h.redoStack.length,0);
 assert.equal(app.saved.length,106);
 assert.equal(app.saved[0].doc.scene.items[0].width,380);
 assert.equal(app.saved.at(-4).doc.scene.items[0].width,519);
 assert.equal(app.saved.at(-1).doc.scene.items[0].width,500);
 assert.equal(sortedSteps([{time:1,seq:4},{time:2,seq:1},{time:2,seq:2}])[0].seq,2);
});
test('recovery requires the same account and project, supports undo and preserves native source',async()=>{
 const app=setUp(),key=archiveKey(app.bridge),old=app.adapter.snapshot();
 app.enable();app.edit(700);app.switchTo('manager','two');
 await app.history.archive.writing;
 assert.equal(app.saved[0].key,key);
 assert.throws(()=>restoreArchivedStep(app,key,old));
 app.switchTo('technician','one');assert.throws(()=>restoreArchivedStep(app,key,old));
 app.switchTo('manager','one');app.safety={engine:{conflict:true}};
 assert.throws(()=>restoreArchivedStep(app,key,old));
 app.safety.engine.conflict=false;
 restoreArchivedStep(app,key,old);
 assert.deepEqual(app.adapter.snapshot(),old);
 app.history.undo();assert.equal(app.adapter.snapshot().scene.items[0].width,700);
});
test('quota errors leave normal undo and saving available',async()=>{
 const app=setUp();
 app.history.archive=new ActionArchive(app.bridge,async()=>{throw Error('quota');},()=>true);
 app.edit(950);await app.history.archive.writing;
 assert.equal(app.notices.length,1);
 app.history.undo();await app.history.archive.writing;
 assert.equal(app.notices.length,1);
 assert.equal(app.adapter.snapshot().scene.items[0].width,380);
});
