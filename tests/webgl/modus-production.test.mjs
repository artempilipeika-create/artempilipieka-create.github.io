import test from 'node:test';
import assert from 'node:assert/strict';
import {allFrameCodes,framePlan,frameSetting,frameInfo} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {factoryAxes,factoryWork} from '../../backend/v2/cabinet_assets/planner/modus-factory.mjs';
import {selection} from '../../backend/v2/cabinet_assets/planner/modus-options.mjs';
import {productionSheet,framePages,projectFrames,stockPages} from '../../backend/v2/cabinet_assets/planner/modus-production.mjs';
import {stockPlan} from '../../backend/v2/cabinet_assets/planner/modus-stock.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';

function example(code,rotation=0,kitchen){
 const hinges={'door-left':frameSetting(code),'door-right':frameSetting(code)};
 const spec=kitchen?kitchenSpec({...kitchenFields(kitchen),light:'off',hingeSettings:hinges}):
  wardrobeSpec({width:886,height:code==='MF 50'?2103:723,depth:570,thickness:18,sections:2,
    sectionShelves:[0,0],back:true,front:{swing:'pair',offset:90,autoHinges:true,hinges}});
 const group_id='7c361c1d-7f6a-4455-aa28-78edefea0ac0',position={x:850,z:970,rotation,elevation_mm:0};
 return placeCarcass(buildCarcass(spec,{idPrefix:group_id}),position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
}

test('Modus · all 26 layouts use measured axes in both hands and give printable, finite sheets',async()=>{
 assert.equal(allFrameCodes.length,26);
 for(const code of allFrameCodes){
  const def=frameInfo(code);
  for(const rot of [0,90,180,270]){
   const items=example(code,rot),cards=await projectFrames(items);
   assert.deepEqual(cards.map(d=>d.right),[false,true]);
   const doors=items.filter(d=>d.blank_front_frame);
   for(const [i,d] of cards.entries()){
    const s=productionSheet(d,i);
    assert.deepEqual(s.glassParts.map(p=>[p.width,p.height]),[[d.width-def.dx,d.height-def.dy]]);
    assert.equal(s.parts[2].length,Math.round((d.width-def.start-def.end)*1000)/1000);
    assert.equal(s.parts[+d.right].sku,def.hingeStile.sku);
    assert.equal(s.parts[0].angle,def.bias?90:45);
    if(def.factory){
     assert.deepEqual(nativeDoorHinges(doors[i],items),[]);
     assert.deepEqual(s.axes,factoryAxes(def,d.height));
     assert.ok(!s.accessories.join().includes('175H'));
     assert.throws(()=>selection(code,null,{finish:d.options.finish,mount:'half',glass:d.options.glass}));
    }
    const pages=framePages(s);
    assert.ok(pages.length>=2);
    assert.match(pages[1],/Оси петель/);
    assert.match(pages[1],code==='MF 60'?/Торец нижней рейки/:/Нижний левый угол/);
    assert.doesNotMatch(pages.join(),/NaN|undefined|Infinity|<script/);
   }
  }
 }
});

test('Factory hinges · exact supports, fixed window pitch, restricted fill and safe boundaries',async()=>{
 for(const kitchen of ['base-vitrine','wall-vitrine']){
  const cards=await projectFrames(example('MF 20',90,kitchen));
  assert.equal(cards.length,2);
  assert.equal(productionSheet(cards[0]).ops.seats[0].w,57.5);
 }
 const items=example('MF 11');
 assert.equal(items.filter(p=>p.item_id.includes(':mf-pad-')).length,4);
 await assert.rejects(projectFrames(items.filter(p=>!p.item_id.endsWith('mf-pad-bottom-left'))));
 const h=frameInfo('MF 50');
 assert.deepEqual(factoryAxes(h,2100),[178.9,1921.1]);
 assert.throws(()=>framePlan('MF 50',400,1919));
 assert.throws(()=>framePlan('MF 20',410,1100,false,21));
 assert.throws(()=>framePlan('MF 10',410,1200,false,36));
 assert.equal(selection('MF 70').glass[0],'tempered');
 assert.throws(()=>selection('MF 70',null,{finish:'A26',mount:'overlay',glass:['clear']}));
 const pin=factoryWork('MF 70',frameInfo('MF 70'),400,1000,true);
 assert.equal(pin.bores.length,16);
 assert.equal(pin.mills.length,6);
 assert.ok(pin.bores.every(p=>p.rim===8.5));
 assert.equal(pin.mills[0].x,399);
});

test('A3 · multiple fillings and divider rails are numbered bottom up',()=>{
 const handle={style:'MZR 02',row:2,divs:[260,570]};
 const card={code:'MZ 01',width:430,height:1000,axes:[90,460,910],right:false,handle,
  options:{mount:'overlay',finish:'A25',glass:['bronze','clear','satin']},selected:1};
 const report=productionSheet(card);
 assert.deepEqual(report.glassParts.map(p=>p.height),[240,300,410]);
 assert.equal(report.parts.filter(p=>p.sku==='MZS 01').length,2);
 const pages=framePages(report).join('');
 assert.match(pages,/MZR 02/);assert.match(pages,/С3/);assert.match(pages,/MZS 02/);
 assert.throws(()=>productionSheet({...card,axes:[40,430,850]}));
});

test('Stock · never pool finishes, reuse compatible lengths only once, charge cuts and trim',()=>{
 const p={id:'Ф1.3',sku:'MZ 02',finish:'A25',length:490,angle:45};
 const o={trim:5,kerf:5,remnants:[{...p,length:1000}]};
 const rows=stockPlan([p,p,p,{...p,finish:'A00'}],o);
 assert.equal(rows.length,3);
 assert.deepEqual(rows.map(b=>b.left),[0,5495,5495]);
 assert.equal(rows[0].pieces.length,2);
 assert.equal(rows[1].used,false);
 assert.equal(rows[2].finish,'A00');
 assert.match(stockPages(rows,o)[0],/Раскрой/);
 const locks=stockPlan([{...p,sku:'MF 52',length:2100},{...p,sku:'MZ 13-01',center:500,length:1450}],o);
 assert.equal(locks.length,2);assert.ok(locks.every(r=>r.reserved&&!r.used));
 assert.deepEqual(locks[0].trimAt,[275,275]);
 assert.throws(()=>stockPlan([{...p,length:5995}],o));
 assert.throws(()=>stockPlan([p],{kerf:-1}));
});

test('Mirroring MF 11 only adjusts outer reveals, not the meeting edge', async()=>{
 const {checkMirror}=await import('../../backend/v2/cabinet_assets/planner/modus-frame-ui.mjs');
 const left={key:'door-left',frame:'MF 11',left:2,bottom:2,width:350,height:999};
 const right={key:'door-right',left:355,bottom:1.5,width:449.5,height:1000};
 const copy={...right,frame:'MF 11',bottom:2,height:999,width:449};
 const built={hingeConflicts:[],doors:[left,copy]};
 checkMirror(built,left,right);
 copy.left-=.5;
 assert.throws(()=>checkMirror(built,left,right));
 copy.left+=.5;
 copy.width-=.5;
 assert.throws(()=>checkMirror(built,left,right));
});
