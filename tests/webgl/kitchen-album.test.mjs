import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {randomUUID} from 'node:crypto';
const source=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/kitchen-album-ui.mjs',import.meta.url),'utf8');
const photo='data:image/jpeg;base64,cGFpZC1waG90bw==',view='data:image/png;base64,dmlldw==';
const price={caption:'Стоимость заказа — 2 005,51 BYN',label:'Стоимость заказа',total_label:'Итого',amount:'2 005,51 BYN',groups:{hardware:'1 207,30 BYN',materials:'386,40 BYN',work:'411,81 BYN'},note:''};
function harness({saveIssue=null,expectedStyle='lived_in',workshopAllowed=false,summary=price,existing={state:'none'},pdfFails=false,renderPending=false,preflightFails=false,geometryFails=false,retryFirst=false,glass}={}){
  let dialog,paid=0,pdfAttempts=0,current=existing,version=1,timers=new Map(),serial=0;
  const exports=[],downloads=[],gets=[],requests=[],captures=[],state={id:'project',version:1,user:'owner',scene:{width:600,albumSettings:{order_number:"QA-125"}}};
  class Element{
    constructor(){this.hidden=false;this.disabled=false;this.checked=false;this.parent={};this.dataset={};this.elements=new Map();}
    set innerHTML(html){this.html=html;for(const match of html.matchAll(/<[^>]+\b(data-[\w-]+)[^>]*>/g)){
      const e=new Element();e.hidden=/\bhidden\b/.test(match[0]);e.disabled=/\bdisabled\b/.test(match[0]);this.elements.set(`[${match[1]}]`,e);
    }}
    querySelector(selector){assert.ok(this.elements.has(selector),selector);return this.elements.get(selector);}
    closest(){return this.parent;}
    setAttribute(){} addEventListener(){} showModal(){} close(){} click(){downloads.push(this.download);} remove(){if(dialog===this)dialog=null;}
    scrollIntoView(){this.scrolled=true;}
    getContext(){return {fillRect(){},drawImage(){},getImageData(){return {data:[220,220,220,255]};}};}
  }
  const context=vm.createContext({Blob,Uint8Array,atob,structuredClone,crypto:{randomUUID},
    URL:{createObjectURL:()=>`blob:${++serial}`,revokeObjectURL(){}},
    document:{createElement:()=>new Element(),body:{append:d=>{if(!dialog)dialog=d;}},getElementById:()=>dialog},
    createImageBitmap:async()=>({width:1536,height:1024,close(){}}),
    setTimeout:fn=>{const id=++serial;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id),
    fetch:async(url,opts)=>{
      if(!opts.method){gets.push(url);return {ok:true,blob:async()=>new Blob(['PDF'])};}
      assert.match(url,/sales-album.pdf$/);const body=JSON.parse(opts.body);exports.push(body);pdfAttempts++;
      return {ok:!pdfFails||pdfAttempts>1,headers:{get:key=>key==='X-MF-Album-Price'?JSON.stringify(summary):null},json:async()=>({}),blob:async()=>new Blob(['PDF'])};}
  });
  vm.runInContext(source.replace('export async function','async function'),context);
  const options={workshopAllowed,hasCurrentView:true,
    roomStylePicker:(node,choose)=>{node.choose=choose;return (key,busy)=>{node.key=key;node.disabled=busy;};},
    setOrderNumber:value=>{state.scene.albumSettings={order_number:value};},save:async()=>{if(saveIssue)throw saveIssue;state.version=++version;},snapshot:()=>structuredClone(state),capture:async(mode,angle,style,thumbnail,large,room)=>{
      captures.push({mode,angle,style,thumbnail,room});
      if(large)return {canvas:{toBlob(cb,type){assert.equal(type,'image/png');cb(new Blob(['4K']));}}};
      return {hero:angle==='current'?'data:image/png;base64,Y3VycmVudA==':angle==='right'?'data:image/png;base64,cmlnaHQ=':view,detail:view,geometry:[{item_id:"a"}]};
    },
    request:async(path,method='GET',body)=>{requests.push({path,method,body});
      if(path==='/3d-sales-capabilities')return {automatic_render:true};
      if(path.endsWith('/sales-album/preflight')){
        if(preflightFails)throw Error('Добавьте мебель и вид проекта.');
        if(geometryFails&&body.elevation_geometry)throw Object.assign(Error('Чертёж не соответствует сцене'),{status:422});
        return {ok:true,reeded_glass:glass};
      }
      if(path.endsWith('/reuse')||method==='GET')return current;
      assert.match(path,/sales-photo$/);paid++;assert.equal(body.render_style,expectedStyle);
      if(retryFirst&&paid===1)return {state:'failed',message:'Сервис занят',retry_allowed:true};
      current=renderPending?{state:'pending'}:{state:'ready',image_data_url:photo};return current;
    }};
  return {captures,downloads,gets,open:(initialRoomStyle)=>context.openKitchenAlbum({...options,initialRoomStyle}),get d(){return dialog;},q:s=>dialog.querySelector(s),exports,requests,
    get paid(){return paid;},state,setResult:r=>current=r,tick:async()=>{const f=[...timers.values()][0];assert.ok(f);timers.clear();await f();}};
}
test('Room previews carry into the album, all views and PNG, and changing room clears consent',async()=>{
  const h=harness();await h.open('japandi');
  const picker=h.q('[data-room-options]');
  assert.equal(picker.key,'japandi');
  assert.ok(h.captures.every(c=>c.room==='japandi'));
  await h.q('[data-pick-right]').onclick();
  h.q('[data-consent]').checked=true;
  await picker.choose('loft');
  assert.equal(h.q('[data-consent]').checked,false);
  assert.equal(h.q('[data-view]').value,'right');
  assert.equal(h.paid,0);
  assert.equal(h.requests.filter(r=>r.path.endsWith('/preflight')).length,1);
  assert.equal(h.requests.filter(r=>r.path.endsWith('/reuse')).at(-1).body.preview_data_url,'');
  assert.ok(h.captures.slice(-3).every(c=>c.room==='loft'));
  await h.q('[data-view-large]').onclick();
  assert.equal(h.captures.at(-1).room,'loft');
  await picker.choose('project');
  assert.equal(picker.key,'project');
  assert.equal(h.requests.filter(r=>r.path.endsWith('/reuse')).at(-1).body.room_style,undefined);
  assert.equal(h.paid,0);
});
test('Switching from a saved photograph only bills on confirmation and checks the chosen room',async()=>{
  const h=harness({existing:{state:'ready',image_data_url:photo},renderPending:true});
  await h.open();
  const picker=h.q('[data-room-options]');
  h.setResult({state:'none'});
  await picker.choose('scandi');
  assert.equal(h.q('[data-photo]').hidden,true);assert.equal(h.q('[data-pdf]').hidden,true);
  assert.equal(h.paid,0);assert.equal(h.q('[data-create]').disabled,true);
  h.q('[data-consent]').checked=true;
  await h.q('[data-create]').onclick();
  assert.equal(h.paid,1);
  assert.equal(h.requests.at(-1).body.room_style,'scandi');
  assert.equal(picker.disabled,true);
  h.setResult({state:'ready',room_style:'scandi',image_data_url:photo});
  await h.tick();
  assert.ok(h.requests.at(-1).path.endsWith('?room_style=scandi'));
  assert.equal(h.q('[data-photo]').hidden,false);
  h.setResult({state:'ready',image_data_url:photo});
  await picker.choose('project');
  assert.equal(h.paid,1);assert.equal(picker.key,'project');
});
test('A standalone 4K download follows the chosen lighting and angle and never requests or replaces a paid render',async()=>{
  const h=harness();await h.open();
  await h.q('[data-pick-right]').onclick();
  h.q('[data-style]').value='evening';await h.q('[data-style]').onchange();
  const previous=h.q('[data-view-download]').href,requests=h.requests.length;
  assert.equal(h.q('[data-view-large]').hidden,false);
  await h.q('[data-view-large]').onclick();
  assert.equal(h.captures.at(-1).angle,'right');
  assert.equal(h.captures.at(-1).style,'evening');
  assert.deepEqual(h.downloads,['Martin_Forest_3D_3840x2700.png']);
  assert.equal(h.paid,0);assert.equal(h.requests.length,requests);
  assert.equal(h.q('[data-view-download]').href,previous);
  const ready=harness({existing:{state:'ready',image_data_url:photo}});
  await ready.open();assert.equal(ready.q('[data-view-large]').hidden,true);
});
test('Glass is identified before consent, never attributed to a previously paid image',async()=>{
 const glass=[{name:'Стекло рифлёное графит',count:2},{name:'Стекло рифлёное бронза',count:1}];
 const h=harness({glass});await h.open();
 const note=h.q('[data-reeded-glass]');
 assert.equal(note.hidden,false);
 assert.match(note.textContent,/Вертикальное рифление.*графит × 2.*бронза × 1/);
 assert.equal(h.paid,0);
 for(const other of [harness(),harness({glass,existing:{state:'ready',image_data_url:photo}})]){
  await other.open();
  assert.equal(other.q('[data-reeded-glass]').hidden,true);
  assert.equal(other.paid,0);
 }
});
test('One consent creates one photo and automatically uses the original in the full client PDF',async()=>{
  const h=harness();await h.open();assert.equal(h.paid,0);
  h.q('[data-consent]').checked=true;h.q('[data-consent]').onchange();
  await Promise.all([h.q('[data-create]').onclick(),h.q('[data-create]').onclick()]);
  assert.equal(h.paid,1);assert.equal(h.exports.length,1);
  assert.ok(h.requests.findIndex(r=>r.path.endsWith('/sales-album/preflight'))<h.requests.findIndex(r=>r.path.endsWith('/sales-photo')));
  assert.equal(h.exports[0].detail_data_url,undefined);assert.equal(h.exports[0].hero_data_url,photo);assert.equal(h.exports[0].layout,'client');assert.equal(h.exports[0].photo,true);
  assert.equal(h.q('[data-pdf]').hidden,false);assert.doesNotMatch(h.d.html,/data-technical|data-new|data-reviewed|data-hero|type="file"/);
  h.q('[data-close]').onclick();await h.open();
  assert.equal(h.paid,1);assert.equal(h.exports.length,2);assert.equal(h.exports[1].hero_data_url,photo);
  assert.equal(h.q('[data-create]').hidden,true);
});
test('a saved photo uses the company brand and downloads through the branded image route',async()=>{
  const requestId=randomUUID();
  const h=harness({existing:{state:'ready',image_data_url:photo,request_id:requestId,brand_name:'Уют мебель'}});
  await h.open();
  assert.equal(h.q('[data-cover-brand]').textContent,'Уют мебель');
  assert.equal(h.q('[data-cover-brand]').hidden,false);
  assert.equal(h.q('[data-brand-header]').hidden,true);
  assert.equal(h.q('[data-photo]').href,`/api/v2/3d-projects/project/sales-photo/${requestId}/image`);
  assert.equal(h.exports[0].hero_data_url,photo);
  assert.equal(h.paid,0);
});
test('one price caption accompanies the full client album and its saved 2D geometry',async()=>{
 const h=harness();await h.open();h.q('[data-consent]').checked=true;await h.q('[data-create]').onclick();
 assert.equal(h.q('[data-cover-price]').textContent,price.caption);
 assert.equal(h.q('[data-cover-price]').hidden,false);
 assert.equal(h.q('[data-cover-price]').dataset.ink,'dark');
 assert.match(h.d.html,/2D-чертежи с размерами/);assert.doesNotMatch(h.d.html,/data-breakdown|data-price-note/);
 const check=h.requests.find(r=>r.path.endsWith('/sales-album/preflight')).body;
 assert.equal(check.include_hardware,true);assert.equal(h.exports[0].include_hardware,true);
 assert.deepEqual(check.elevation_geometry,[{item_id:'a'}]);assert.deepEqual(h.exports[0].elevation_geometry,check.elevation_geometry);
 const noPrice=harness({summary:{...price,caption:''},existing:{state:'ready',image_data_url:photo}});
 await noPrice.open();assert.equal(noPrice.q('[data-cover-price]').hidden,true);
});
test('Rebuilding a failed PDF never calls the paid provider again',async()=>{
  const h=harness({existing:{state:'ready',image_data_url:photo},pdfFails:true});await h.open();
  assert.equal(h.q('[data-build]').hidden,false);assert.equal(h.q('[data-pdf]').hidden,true);
  assert.equal(h.q('[data-photo]').hidden,false);assert.equal(h.q('[data-photo]').href,photo);
  assert.equal(h.q('[data-message]').scrolled,true);
  assert.ok(h.d.html.indexOf('data-message')>h.d.html.indexOf('data-preview'));
  await h.q('[data-build]').onclick();assert.equal(h.paid,0);assert.equal(h.q('[data-pdf]').hidden,false);
});
test('Layout failure is visible and blocks charging before the paid image request',async()=>{
  const h=harness({preflightFails:true});await h.open();
  assert.match(h.q('[data-message]').textContent,/Добавьте мебель/);
  assert.equal(h.q('[data-message]').scrolled,true);
  h.q('[data-consent]').checked=true;h.q('[data-consent]').onchange();
  assert.equal(h.q('[data-create]').disabled,true);
  await h.q('[data-create]').onclick();assert.equal(h.paid,0);
});
test('Optional elevation details can fall back to saved dimensions and a kitchen tower keeps kitchen mode',async()=>{
  const h=harness({geometryFails:true});
  h.state.scene.items=[{module_type:'blank',assistant_carcass:{spec:{recipe:'shelves',kitchenModel:'tall-appliance'}}}];
  await h.open();
  assert.match(h.d.html,/Альбом вашей кухни/);
  const checks=h.requests.filter(r=>r.path.endsWith('/sales-album/preflight'));
  assert.equal(checks.length,2);
  assert.ok(checks[0].body.elevation_geometry);
  assert.equal(checks[1].body.elevation_geometry,undefined);
  assert.equal(h.q('[data-view-download]').href,view);
  h.q('[data-consent]').checked=true;
  await h.q('[data-create]').onclick();
  assert.equal(h.paid,1);
  assert.equal(h.exports[0].elevation_geometry,undefined);
  assert.equal(h.q('[data-view-download]').hidden,true);
});
test('A local refusal keeps the full preview and requires consent for the next submission',async()=>{
  const h=harness({retryFirst:true});await h.open();
  h.q('[data-consent]').checked=true;await h.q('[data-create]').onclick();
  assert.equal(h.q('[data-consent]').checked,false);
  assert.equal(h.q('[data-create]').disabled,true);
  assert.match(h.q('[data-message]').textContent,/Сервис занят/);
  assert.equal(h.q('[data-view-download]').href,view);
  h.q('[data-consent]').checked=true;await h.q('[data-create]').onclick();
  const ids=h.requests.filter(r=>r.path.endsWith('/sales-photo')&&r.method==='POST').map(r=>r.body.request_id);
  assert.equal(new Set(ids).size,2);
  assert.equal(h.exports.length,1);
});
test('Pending render is checked automatically using GET and then inserted into PDF',async()=>{
  const h=harness({renderPending:true});await h.open();h.q('[data-consent]').checked=true;
  await h.q('[data-create]').onclick();assert.equal(h.paid,1);assert.equal(h.exports.length,0);
  h.setResult({state:'ready',image_data_url:photo});await h.tick();
  assert.equal(h.paid,1);assert.equal(h.exports[0].detail_data_url,undefined);assert.equal(h.exports[0].hero_data_url,photo);
  assert.equal(h.requests.at(-1).method,'GET');
});
test('Uncertain existing charge is blocked and a changed project cannot download stale PDF',async()=>{
  const h=harness({existing:{state:'uncertain',message:'Check provider'}});await h.open();
  assert.equal(h.q('[data-create]').hidden,true);assert.equal(h.paid,0);
  h.setResult({state:'ready',image_data_url:photo});await h.q('[data-check]').onclick();
  h.state.scene.width=700;let prevented=false;h.q('[data-pdf]').onclick({preventDefault(){prevented=true;}});
  assert.equal(prevented,true);assert.equal(h.paid,0);
});
test('Changing the saved order number rebuilds the PDF with the same paid photo',async()=>{
  const h=harness({existing:{state:'ready',image_data_url:photo}});await h.open();
  h.q('[data-order]').value='МФ-2026-126';await h.q('[data-order]').onchange();
  assert.equal(h.state.scene.albumSettings.order_number,'МФ-2026-126');
  assert.equal(h.paid,0);assert.equal(h.exports.length,2);
  assert.equal(h.exports[1].hero_data_url,photo);
  assert.equal(h.exports[1].version,h.state.version);
});
test('A missing order number blocks payment and PDF until it has been saved',async()=>{
  const h=harness();h.state.scene.albumSettings.order_number='';await h.open();
  h.q('[data-consent]').checked=true;h.q('[data-consent]').onchange();
  assert.equal(h.q('[data-create]').disabled,true);await h.q('[data-create]').onclick();assert.equal(h.paid,0);
  h.q('[data-order]').value='МФ-127';await h.q('[data-order]').onchange();
  assert.equal(h.q('[data-create]').disabled,false);await h.q('[data-create]').onclick();
  assert.equal(h.paid,1);assert.equal(h.exports.length,1);
});

test('wardrobe album chooses its reference for free and reuses the single confirmed photo',async()=>{
  const h=harness();h.state.scene.items=[{module_type:'blank',assistant_carcass:{spec:{recipe:'divided'}}}];
  await h.open();assert.match(h.d.html,/Альбом шкафа/);assert.equal(h.paid,0);
  h.q('[data-view]').value='current';await h.q('[data-view]').onchange();assert.equal(h.paid,0);
  h.q('[data-consent]').checked=true;await h.q('[data-create]').onclick();
  const request=h.requests.find(r=>r.method==='POST'&&r.path.endsWith('/sales-photo'));
  assert.equal(request.body.preview_data_url,'data:image/png;base64,Y3VycmVudA==');assert.equal(h.paid,1);
  assert.equal(h.q('[data-photo]').href,photo);assert.equal(h.q('[data-photo]').download,'Martin_Forest_Wardrobe.jpg');
  assert.equal(h.exports[0].hero_data_url,photo);assert.equal(h.q('[data-pdf]').download,'Martin_Forest_Wardrobe_Album.pdf');
  h.q('[data-close]').onclick();await h.open();assert.equal(h.paid,1);assert.equal(h.q('[data-view-label]').hidden,true);
});

test('The approved five-page client layout accepts the free 3D view without a paid request',async()=>{
  const h=harness();await h.open();
  assert.equal(h.q('[data-assembly-book]').hidden,true);
  assert.equal(h.q('[data-manual-book]').hidden,true);
  assert.equal(h.q('[data-steps-book]').hidden,true);
  await h.q('[data-steps-book]').onclick();
  await h.q('[data-manual-book]').onclick();
  assert.equal(h.gets.length,0);
  assert.equal(h.q('[data-xray-book]').hidden,true);
  assert.equal(h.q('[data-purchase-book]').disabled,false);
  await h.q('[data-client-book]').onclick();
  assert.equal(h.paid,0);
  assert.equal(h.exports.length,1);
  assert.equal(h.exports[0].hero_data_url,view);
  assert.equal(h.exports[0].edition,'r05');
  assert.equal(h.exports[0].photo,false);
  assert.match(h.q('[data-message]').textContent,/Альбом готов/);
  assert.deepEqual(h.downloads,['MF_01_Client_A3.pdf']);
});


test('Four A3 documents and manual assembly A4 share a revision without requesting a photo',async()=>{
  const h=harness({workshopAllowed:true});await h.open();
  for(const key of ['client','assembly','xray','purchase']){
    const button=h.q('[data-'+key+'-book]');
    assert.equal(button.hidden,false);assert.equal(button.disabled,false);await button.onclick();
  }
  assert.deepEqual(h.gets,['assembly-book','xray-2d','purchase'].map(
    s=>'/api/v2/3d-projects/project/'+s+'.pdf?version='+h.exports[0].version));
  assert.deepEqual(h.downloads,['01_Client','02_Assembly','03_Xray_2D','04_Purchase'].map(n=>'MF_'+n+'_A3.pdf'));
  const manual=h.q('[data-manual-book]');
  assert.equal(manual.hidden,false);assert.equal(manual.disabled,false);
  await manual.onclick();
  assert.equal(h.gets.at(-1),'/api/v2/3d-projects/project/manual-assembly.pdf?version='+h.exports[0].version);
  assert.equal(h.downloads.at(-1),'MF_05_Manual_Assembly_A4.pdf');
  h.state.version++;await h.q('[data-xray-book]').onclick();await manual.onclick();
  assert.equal(h.gets.length,4);assert.equal(h.paid,0);
});

test('A4 step book retains version and does not request another render',async()=>{
  const h=harness({workshopAllowed:true});
  await h.open();
  const b=h.q('[data-steps-book]');
  assert.equal(b.hidden,false);assert.equal(b.disabled,false);
  await b.onclick();
  assert.equal(h.downloads.at(-1),'MF_06_Step_by_step_A4.pdf');
  assert.equal(h.gets.at(-1),'/api/v2/3d-projects/project/assembly-steps.pdf?version='+h.state.version);
  h.state.version++;await b.onclick();
  assert.equal(h.gets.length,1);assert.equal(h.paid,0);
});

test('The A4 book also opens after a confirmed wardrobe render, without a second charge',async()=>{
  const h=harness({workshopAllowed:true});
  h.state.scene.items=[{module_type:'blank',assistant_carcass:{spec:{recipe:'divided'}}}];
  await h.open();h.q('[data-consent]').checked=true;await h.q('[data-create]').onclick();
  const button=h.q('[data-manual-book]');
  assert.equal(button.hidden,false);assert.equal(button.disabled,false);
  await button.onclick();
  assert.equal(h.downloads.at(-1),'MF_05_Manual_Assembly_A4.pdf');
  assert.equal(h.paid,1);
});

for(const style of ['catalog','lived_in','premium','evening'])test('Free shot picker and confirmed '+style+' photo',async()=>{
  const h=harness({expectedStyle:style});await h.open();
  assert.equal(h.q('[data-style]').value,'lived_in');
  assert.deepEqual(h.captures.map(c=>c.angle).sort(),['full','left','right']);
  assert.ok(h.captures.filter(c=>c.thumbnail).length===2);
  h.q('[data-consent]').checked=true;
  await h.q('[data-pick-right]').onclick();
  assert.equal(h.q('[data-consent]').checked,false);
  assert.equal(h.q('[data-view]').value,'right');
  h.q('[data-style]').value=style;await h.q('[data-style]').onchange();
  assert.equal(h.paid,0);
  assert.equal(h.q('[data-view-download]').href,'data:image/png;base64,cmlnaHQ=');
  assert.equal(h.q('[data-create]').disabled,true);
  h.q('[data-consent]').checked=true;
  await Promise.all([h.q('[data-create]').onclick(),h.q('[data-create]').onclick()]);
  assert.equal(h.paid,1);
  const post=h.requests.find(r=>r.path.endsWith('/sales-photo')&&r.method==='POST');
  assert.equal(post.body.render_style,style);assert.equal(post.body.preview_data_url,'data:image/png;base64,cmlnaHQ=');
  assert.equal(h.exports[0].photo,true);
});

test('Geometry alert before photo PDF, original 3D remains free',async()=>{
  const existing={state:'ready',image_data_url:photo,reference_data_url:view,render_style:'premium',
    geometry_check:{state:'review',axes:['vertical','horizontal']}};
  const h=harness({existing});await h.open();
  assert.equal(h.q('[data-compare]').hidden,false);
  assert.equal(h.q('[data-client-book]').disabled,true);
  assert.equal(h.q('[data-accept]').hidden,false);
  assert.equal(h.exports.length,0);
  await h.q('[data-alternate]').onclick();
  assert.equal(h.exports[0].hero_data_url,view);assert.equal(h.exports[0].photo,false);
  await h.q('[data-alternate]').onclick();
  assert.equal(h.exports.length,1);
  await h.q('[data-accept]').onclick();
  assert.equal(h.exports[1].hero_data_url,photo);assert.equal(h.exports[1].photo,true);
  assert.equal(h.paid,0);
});

test('Approved edges support automatic PDF and a voluntary before/after comparison',async()=>{
  const h=harness({existing:{state:'ready',image_data_url:photo,reference_data_url:view,render_style:'evening',
    geometry_check:{state:'aligned',axes:[]}}});
  await h.open();
  assert.equal(h.exports.length,1);
  assert.equal(h.q('[data-style]').value,'evening');
  await h.q('[data-compare-toggle]').onclick();
  assert.equal(h.q('[data-compare]').hidden,false);
  h.q('[data-split]').value=0;h.q('[data-split]').oninput();
  await h.q('[data-compare-toggle]').onclick();assert.equal(h.q('[data-compare]').hidden,true);
  assert.equal(h.paid,0);
});

test('Rejected edit names the rejected part, keeps free views and cannot use an older revision',async()=>{
  const saveIssue=Object.assign(Error('VALIDATION_ERROR'),{status:422,issues:[
    {item_index:8,message:'Модуль 9 · Параметры: Сверьте врезную ручку.'}
  ]});
  const h=harness({workshopAllowed:true,saveIssue,existing:{state:'ready',image_data_url:photo}});
  h.state.scene.items=Array.from({length:9},(_,i)=>({name:i===8?'Фасад посудомойки':'Деталь',module_type:'blank'}));
  await h.open();
  assert.equal(h.q('[data-draft-warning]').hidden,false);
  assert.match(h.q('[data-problem]').textContent,/Фасад посудомойки · Сверьте врезную ручку/);
  assert.doesNotMatch(h.q('[data-message]').textContent,/VALIDATION_ERROR/);
  assert.equal(h.captures.length,3);
  assert.equal(h.q('[data-order]').disabled,true);
  assert.equal(h.q('[data-consent]').disabled,true);
  assert.equal(h.q('[data-create]').hidden,true);
  assert.equal(h.q('[data-view-download]').hidden,false);
  await h.q('[data-pick-right]').onclick();
  assert.equal(h.q('[data-view]').value,'right');
  assert.match(h.q('[data-preview-kind]').textContent,/Черновик/);
  for(const name of ['client','xray','purchase','assembly']){
    const b=h.q('[data-'+name+'-book]');
    assert.equal(b.disabled,true);
    await b.onclick();
  }
  await h.q('[data-create]').onclick();
  assert.equal(h.paid+h.requests.length+h.exports.length+h.gets.length,0);
  h.q('[data-return]').onclick();
  assert.equal(h.d,null);
});
