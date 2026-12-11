import assert from 'node:assert/strict';
import test from 'node:test';
import {ProjectSalesUI} from '../../backend/v2/cabinet_assets/planner/project-sales-ui.mjs';

function controller(request){
  const ui=Object.create(ProjectSalesUI.prototype);
  Object.assign(ui,{
    project:'sales-project',request,
    app:{adapter:{state:{estimateCurrency:'EUR'}}},
    bridge:{estimateCurrency:()=> 'BYN'},
    valid:()=>true,
    fetchTab:async()=>{},
    content:{querySelector:()=>null},
    run(action){this.pending=action(1);},
  });
  return ui;
}

test('proposal uses the saved variant views and retries a lost response with the same request ID',async t=>{
  const currentCSS=globalThis.CSS;
  globalThis.CSS={escape:String};
  t.after(()=>{globalThis.CSS=currentCSS;});
  const views=['saved perspective','saved plan'],requests=[];
  const ui=controller(async(path,method,payload)=>{
    if(path==='/variants/B')return {views,project_version:9,saved_at:'2026-12-10T12:00Z'};
    requests.push({path,method,payload});
    if(requests.length===1)throw Error('response lost');
    return {id:'issued-quote'};
  });
  ui.publishQuote('B',false,'Монтаж отдельно');
  await assert.rejects(ui.pending,/response lost/);
  ui.publishQuote('B',false,'Монтаж отдельно');
  await ui.pending;
  assert.equal(requests[0].path,'/quotes');
  assert.equal(requests[0].method,'POST');
  assert.deepEqual(requests[0].payload,requests[1].payload);
  assert.deepEqual(requests[1].payload.views,views);
  assert.equal(requests[1].payload.variant,'B');
  assert.equal(ui.pendingPublish,null);
});

test('release sends the drilling from BAZIS and the hash of the matching export',async()=>{
  const requests=[],report={schema:1,panels:[{mark:'М1.01'}]};
  const ui=controller(async(path,method,payload)=>{requests.push({path,method,payload});});
  ui.releaseQuoteId='approved';
  ui.nativeReport={sha:'matching-source-hash',quoteId:'approved',report};
  ui.release();
  await ui.pending;
  assert.deepEqual(requests,[{path:'/releases',method:'POST',
    payload:{quote_id:'approved',native_report:report,native_sha256:'matching-source-hash'}}]);
});

test('technical finding can be added to the card for explicit confirmation',()=>{
  const ui=controller(null);
  ui.data={questions:[],card:{responsible:'Менеджер'}};
  const check={id:'quote-specific-check',category:'appliance',module_id:'dishwasher',
    reason:'Сверить монтажную схему ПММ.',owner:'Технолог'};
  ui.selectTab=tab=>{ui.tab=tab;};
  ui.confirmationQuestion(check);
  ui.confirmationQuestion(check);
  assert.equal(ui.questionDraft.length,1);
  assert.equal(ui.questionDraft[0].check_key,check.id);
  assert.equal(ui.questionDraft[0].resolved,false);
  assert.equal(ui.questionDraft[0].owner,'Технолог');
  assert.equal(ui.tab,'card');
});

test('refreshing another section does not silently rebase an unsaved project card',()=>{
  const ui=controller(null);
  ui.data={revision:1,questions:[],card:{client_name:'Первый клиент'}};
  ui.startCardDraft();
  ui.cardDraft.client_name='Черновик';
  ui.data={revision:2,questions:[],card:{client_name:'Правка из другой вкладки'}};
  ui.startCardDraft();
  assert.equal(ui.cardRevision,1);
  assert.equal(ui.cardDraft.client_name,'Черновик');
});
