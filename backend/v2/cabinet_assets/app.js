'use strict';
const $=id=>document.getElementById(id), content=$('content');
const cutSubmitLabel='Отправить в работу',cutSentLabel='Заявка на распил отправлена';
const projectRouteNames={cut:'Распил',cut_with_drilling:'Распил с присадкой'};
let currentUser=null,pendingVerificationEmail='';
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function message(text,error=false){$('message').dataset.source=text;$('message').textContent=text;$('message').classList.toggle('error',error);if(error)$('message').focus();}
function button(text,fn,secondary=false){const e=node('button',text,secondary?'secondary':'');e.type='button';e.onclick=()=>run(async()=>{e.disabled=true;try{await fn();}finally{if(e.isConnected)e.disabled=false;}});return e;}
function value(v){return v===null||v===undefined?'Уточняется':String(v);}
function date(v){return new Date(v).toLocaleDateString(globalThis.MF_I18N?.language||'ru-RU');}
async function api(path,method='GET',body,headers={}){const r=await fetch('/api/v2'+path,{method,credentials:'same-origin',headers:{'Content-Type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});if(!r.ok){const e=await r.json().catch(()=>({}));const code=e.detail?.code;const labels={LOGIN_FAILED:'Не удалось войти. Проверьте email и пароль.',EMAIL_NOT_VERIFIED:'Email ещё не подтверждён. Откройте письмо от Martin Forest или отправьте его повторно.',EMAIL_DELIVERY_FAILED:'Аккаунт создан, но письмо сейчас не отправилось. Повторите отправку ниже.',REGISTRATION_UNAVAILABLE:'Аккаунт с таким email уже существует.',RATE_LIMITED:'Слишком много попыток. Подождите немного и повторите.',REVISION_CONFLICT:'Заказ изменился. Обновите страницу.',PROBLEMATIC_HANDOFF_REQUIRED:'Подтвердите передачу проблемных позиций менеджеру.',SOURCE_FILE_REQUIRED:'Добавьте исходный файл в подготовке заказа.',CLIENT_ACCOUNT_REQUIRED:'Этот кабинет предназначен для клиента.',VALIDATION_ERROR:'Проверьте заполненные поля.',DOCUMENT_RENDER_LIMIT:'Документ требует проверки специалистом.',DOCUMENT_INTEGRITY_FAILED:'Документ временно недоступен. Обратитесь к менеджеру.'};const err=new Error(labels[code]||adminMfaMessages[code]||workspaceErrors[code]||'Действие недоступно. Проверьте данные и доступ к заказу.');if(code==='VALIDATION_ERROR'&&Array.isArray(e.detail?.fields))err.message='Проверьте заполненные поля: '+e.detail.fields.join(', ');err.status=r.status;err.code=code;throw err;}return r.status===204?null:r.json();}
let busy=false;
async function run(fn){if(busy)return;busy=true;content.inert=true;content.setAttribute('aria-busy','true');try{message('Выполняется…');await fn();if($('message').dataset.source==='Выполняется…')message('');}catch(e){message(e.message,true);}finally{busy=false;content.inert=false;content.setAttribute('aria-busy','false');}}
function warmPlanner(account){
 const connection=navigator.connection;
 const shell=document.querySelector('meta[name="planner-assets"]')?.content;
 if(!shell||connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType))return;
 const warm=()=>{
  if(currentUser!==account||document.hidden||document.querySelector('link[data-planner-warm]'))return;
  for(const href of shell.split(' ')){
   if(!href.startsWith('/account/planner/mf-build-'))continue;
   const link=document.createElement('link');
   link.rel='prefetch';link.fetchPriority='low';link.href=href;link.dataset.plannerWarm='';
   document.head.append(link);
  }
 };
 if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:3500});
 else setTimeout(warm,1000);
}
let restoreFieldNav;
async function start(){
 restoreFieldNav?.();
 restoreFieldNav=null;
 try{currentUser=await api('/auth/me');}catch(e){$('auth').hidden=false;$('account').hidden=true;$('logout').hidden=true;if(e.status!==401)message(e.message,true);return;}
 await globalThis.MF_I18N?.applyAccount(currentUser);
 const needsMfa=currentUser.admin_mfa==='required';
 $('account-nav').hidden=needsMfa;
 if(needsMfa){
  $('auth').hidden=true;$('account').hidden=false;$('logout').hidden=false;$('verification').hidden=true;$('staff-link').hidden=true;
  showAdminMfa();
  return;
 }
 const product=new URLSearchParams(location.search).get('product');
 if(location.pathname==='/login'&&['kitchen','wardrobe','coupe','dressing'].includes(product)&&
    (currentUser.capabilities.constructor_edit??currentUser.capabilities.draft_create)&&currentUser.account_status==='active'){
  location.replace('/constructor?product='+product);return;
 }
 if(location.pathname==='/login'&&new URLSearchParams(location.search).get('from')==='tools'){location.replace('/#prepare');return;}
 if(['/login','/login.html'].includes(location.pathname)&&new URLSearchParams(location.search).has('quick')){
  const {readQuickIntake,quickIntakeQuery}=await import('/account/planner/quick-intake.mjs');
  const intake=readQuickIntake(location.search);
  const allowed=currentUser.capabilities.constructor_edit??currentUser.capabilities.draft_create;
  const active=currentUser.account_status==='active'&&currentUser.email_verified;
  if(intake&&active&&allowed){location.replace('/constructor?'+quickIntakeQuery(intake));return;}
  if(intake&&active&&!allowed){location.replace('/account#constructor-access');return;}
 }
 $('auth').hidden=true;$('account').hidden=false;$('logout').hidden=false;$('registration-pending').hidden=true;pendingVerificationEmail='';$('verification').hidden=currentUser.email_verified;
 const staff=!currentUser.roles.includes('client');$('staff-link').hidden=!staff;$('profile').hidden=staff;$('orders').textContent=staff?'Рабочая очередь':'Мои заказы';
 const design=currentUser.capabilities.constructor_edit??currentUser.capabilities.draft_create;
 $('commercial-cut-link').hidden=!currentUser.capabilities.commercial_cut;
 $('three-d-link').hidden=!design;
 if(design&&currentUser.account_status==='active')warmPlanner(currentUser);
 const productionAccess=!!(design&&currentUser.account_status==='active'&&currentUser.email_verified);
 $('my-production').hidden=!productionAccess;
 await syncAccountB3d(currentUser,true);
 $('customer-projects').hidden=staff&&!(design&&currentUser.roles.some(r=>['admin','manager'].includes(r)));
 const pricing=currentUser.account_status==='active'&&
   (staff?design&&currentUser.roles.some(r=>r==='manager'||r==='admin'):currentUser.email_verified);
 $('estimate-settings').hidden=!pricing;
 $('material-prices').hidden=!pricing;
 if(currentUser.roles.some(role=>['surveyor','fabricator','assembler','installer'].includes(role))){
  const constructorLink=document.querySelector('header a[href="/constructor"]');
  const original={orders:$('orders').hidden,href:$('staff-link').href,title:$('staff-link').textContent,constructorHidden:constructorLink?.hidden};
  restoreFieldNav=()=>{
   $('orders').hidden=original.orders;
   $('staff-link').href=original.href;
   $('staff-link').textContent=original.title;
   $('staff-link').hidden=true;
   if(constructorLink)constructorLink.hidden=original.constructorHidden;
   $('assigned-docs-link')?.remove();
  };
  $('orders').hidden=true;
  $('staff-link').href='/production-reviews';
  $('staff-link').textContent='Документы для моей работы';
  document.querySelector('header a[href="/constructor"]')?.setAttribute('hidden','');
  $('staff-link').hidden=!currentUser.email_verified;
  if(currentUser.email_verified&&['/login','/login.html','/staff','/admin.html'].includes(location.pathname)){
    location.replace('/production-reviews');
  }
  if(currentUser.email_verified){
   const link=document.createElement('a');link.className='button';link.textContent='Открыть назначенные документы';
   link.id='assigned-docs-link';link.href='/production-reviews';$('account').append(link);
  }
  return;
 }
 if(productionAccess&&/^#production(?:-|$)/.test(location.hash)){
  await openMyProduction(location.hash.slice('#production-'.length));
  return;
 }
 if(location.hash==='#material-prices'&&pricing){await materialPrices();return;}
 if(location.pathname==='/account'&&new URLSearchParams(location.search).get('view')==='projects'&&!$('customer-projects').hidden){
  await customerProjects();return;
 }
 await workspaceStart();
 if(location.hash==='#language')showLanguagePreferences();
 if(location.hash==='#estimate-settings'&&pricing)await estimateSettings();
 if(location.hash==='#admin-mfa'&&currentUser.admin_mfa)showAdminMfa();
}
function showLoginFactor(visible){
 $('login-factor').hidden=!visible;
 const input=$('login-code');
 input.required=visible;
 input.value='';
 if(visible)input.focus();
}
const adminMfaMessages={
 ADMIN_MFA_REQUIRED:'Введите код из приложения-аутентификатора или резервный код.',
 ADMIN_MFA_INVALID:'Код недействителен или уже использован. Попробуйте новый.',
 ADMIN_MFA_SETUP_REQUIRED:'Подключите двухфакторный вход, чтобы открыть рабочий кабинет.',
 ADMIN_MFA_SETUP_EXPIRED:'QR-код устарел. Нажмите «Начать заново» и отсканируйте новый.',
 ADMIN_MFA_SETUP_CODE_MISMATCH:'Код не совпал. Выберите запись с указанным именем и проверьте автоматическую дату и время на телефоне.',
 REAUTH_REQUIRED:'Проверьте текущий пароль.'
};
function showAdminMfa(){
 const enrolled=currentUser.admin_mfa==='enabled';
 const form=node('form',undefined,'panel');
 const password=node('input');password.type='password';password.autocomplete='current-password';password.required=true;password.maxLength=128;
 const passwordLabel=node('label','Текущий пароль');passwordLabel.append(password);form.append(passwordLabel);
 const oldCode=node('input');oldCode.autocomplete='one-time-code';oldCode.required=true;oldCode.maxLength=40;
 if(enrolled){
  const label=node('label','Код из текущего приложения или резервный код');
  label.append(oldCode);form.append(label);
 }
 const submit=node('button',enrolled?'Подключить другой телефон':'Показать QR-код');
 submit.type='submit';form.append(submit);
 const details=enrolled?'Двухфакторный вход подключён. Здесь можно перенести его на другой телефон.':
  'Для входа в админку понадобится пароль и код из приложения-аутентификатора на телефоне.';
 content.replaceChildren(node('h1','Двухфакторный вход'),node('p',details),form);
 form.onsubmit=event=>{
  event.preventDefault();
  run(async()=>{
   const setup=await api('/auth/admin-mfa/setup','POST',{password:password.value,current_code:oldCode.value});
   form.reset();
   confirmAdminMfa(setup);
  });
 };
}
function confirmAdminMfa({secret,version,authenticator_name='Martin Forest'}){
 const form=node('form',undefined,'panel'), picture=node('img'),code=node('input');
 picture.alt='QR-код для приложения-аутентификатора';
 picture.src='/api/v2/auth/admin-mfa/setup-qr?version='+encodeURIComponent(version);
 picture.width=220;picture.height=220;
 const manual=node('details');
 manual.append(node('summary','Ввести ключ вручную'),
  node('p','Добавьте запись «'+authenticator_name+'» с типом «По времени».'),node('code',secret));
 const label=node('label','Шестизначный код из приложения');
 code.inputMode='numeric';code.autocomplete='one-time-code';code.pattern='[0-9]{6}';code.required=true;code.maxLength=6;
 label.append(code);
 const submit=node('button','Подключить двухфакторный вход');submit.type='submit';
 form.append(node('p','Отсканируйте QR-код в приложении-аутентификаторе. Затем выберите запись «'+authenticator_name+'». QR-код действителен 10 минут.'),
  picture,manual,label,submit,button('Начать заново',async()=>showAdminMfa(),true));
 content.replaceChildren(node('h1','Подключение аутентификатора'),form);
 form.onsubmit=event=>{
  event.preventDefault();
  run(async()=>{
   const {recovery_codes}=await api('/auth/admin-mfa/confirm','POST',{code:code.value.trim(),version});
   const codes=node('ul');
   for(const recovery of recovery_codes){const item=node('li');item.append(node('code',recovery));codes.append(item);}
   content.replaceChildren(node('h1','Двухфакторный вход подключён'),
    node('p','Сохраните эти резервные коды в безопасном месте. Они показываются один раз. Каждый код можно использовать для одного входа с паролем.'),
    codes,link('Открыть рабочий кабинет','/staff','button'));
  });
 };
}
async function syncAccountB3d(account,openFromHash=false){
 const mayLabel=account?.user_id===currentUser?.user_id&&account?.capabilities?.workshop_labels===true;
 if(!mayLabel)$('mf-labels-link')?.remove();
 else if(!$('mf-labels-link')){
  const link=document.createElement('a');
  link.id='mf-labels-link';link.href='/birki';link.textContent='Бирки БАЗИС';
  link.className=$('three-d-link').className;
  $('three-d-link').after(link);
 }
 const existing=$('b3d-account');
 if(account?.user_id!==currentUser?.user_id||!account?.capabilities?.constructor_edit||
    account.capabilities.constructor_b3d!==true){
  existing?.remove();
  $('mf-b3d')?.close();
  return;
 }
 const showB3d=async(target='')=>{
  const {openB3d}=await import('/account/planner/b3d-ui.mjs');
  if(files.isConnected)openB3d(null,{target,labels:mayLabel});
 };
 const files=existing||button('БАЗИС .b3d',showB3d,true);
 if(!existing){
  files.id='b3d-account';
  $('three-d-link').after(files);
 }
 const link=/^#b3d(?:\/([a-f0-9]{32}))?$/.exec(location.hash);
 if(openFromHash&&link){
  const old=$('mf-b3d');
  if(old){old.close();old.remove();}
  await showB3d(link[1]);
 }
}
window.addEventListener('hashchange',()=>{
 if(currentUser&&!$('account').hidden&&currentUser.admin_mfa!=='required'&&location.hash.startsWith('#b3d')){
  api('/auth/me').then(account=>syncAccountB3d(account,true)).catch(error=>message(error.message,true));
 }
});
let refreshingSession=false;
async function keepClientSession(){
 if(refreshingSession||!currentUser||document.hidden||$('account').hidden||currentUser.admin_mfa==='required')return;
 refreshingSession=true;
 try{await syncAccountB3d(await api('/auth/me'));}
 catch(error){if(error.status===401)await syncAccountB3d(null);}
 finally{refreshingSession=false;}
}
window.setInterval(keepClientSession,60000);
document.addEventListener('visibilitychange',keepClientSession);
window.addEventListener('focus',keepClientSession);
function showVerificationPending(email){
 pendingVerificationEmail=email;$('registration-pending').hidden=false;
 $('registration-pending-text').textContent='Мы отправили письмо на '+email+'. Перейдите по ссылке из письма, затем войдите в кабинет.';
}
async function login(register=registrationMode){
 if(!$('login').reportValidity())return;
 const f=new FormData($('login')),email=String(f.get('email')||'').trim(),password=f.get('password');
 try{
  if(register){
   await api('/auth/register','POST',{email,password,language:globalThis.MF_I18N?.language||'ru',currency:f.get('currency')||'BYN'});
   $('login').reset();registrationMode=false;authMode();$('email').value=email;showVerificationPending(email);
   message('Письмо с подтверждением отправлено. До подтверждения email вход в кабинет закрыт.');
   return;
  }
  const verification_code=$('login-factor').hidden?'':String(f.get('verification_code')||'').trim();
  await api('/auth/login','POST',{email,password,verification_code});
  $('login').reset();showLoginFactor(false);$('registration-pending').hidden=true;pendingVerificationEmail='';await start();
 }catch(e){
  if(e.code==='ADMIN_MFA_REQUIRED'){
   message(adminMfaMessages.ADMIN_MFA_REQUIRED);showLoginFactor(true);return;
  }
  if(e.code==='ACCOUNT_IN_USE'){
   e.message='Аккаунт уже открыт на другом компьютере или в другом браузере. Выйдите из него там и попробуйте снова.';
  }
  if(e.code==='EMAIL_NOT_VERIFIED')showVerificationPending(email);
  if(register&&e.code==='EMAIL_DELIVERY_FAILED'){
   registrationMode=false;authMode();$('password').value='';$('email').value=email;showVerificationPending(email);
   $('registration-pending-text').textContent='Аккаунт создан, но письмо не отправлено. Нажмите «Отправить повторно» после небольшой паузы.';
  }
  throw e;
 }
}
$('login').onsubmit=e=>{e.preventDefault();run(()=>login());};
$('register').onclick=()=>{registrationMode=!registrationMode;$('registration-pending').hidden=true;pendingVerificationEmail='';showLoginFactor(false);authMode();};
$('email').addEventListener('input',()=>{if(!$('login-factor').hidden)showLoginFactor(false);});
$('resend-verification').onclick=()=>run(async()=>{
 const email=pendingVerificationEmail||String($('email').value||'').trim();
 if(!email){message('Введите email, на который нужно повторно отправить письмо.',true);return;}
 await api('/auth/email-verification/resend','POST',{email});showVerificationPending(email);
 message('Новое письмо с подтверждением отправлено. Проверьте также папку «Спам».');
});
$('logout').onclick=()=>run(async()=>{await api('/auth/logout','POST',{});content.replaceChildren();currentUser=null;await start();});
$('verify').onclick=()=>run(async()=>{await api('/auth/email-verification/request','POST',{});message('Письмо с подтверждением отправлено. Проверьте почту и папку «Спам».');});
$('orders').onclick=()=>run(()=>currentUser.roles.includes('client')?list():staffHome());
async function openMyProduction(product){
 heading('Моё производство','Сохраните свои правила сборки. В конструкторе выбирайте вариант и меняйте его для конкретного заказа.');
 const root=node('div');root.id='mf-production';content.append(root);
 if(!$('production-style')){
  const sheet=node('link');
  Object.assign(sheet,{id:'production-style',rel:'stylesheet',href:'/account/planner/production.css'});
  document.head.append(sheet);
 }
 const {productionPage}=await import('/account/planner/production-ui.mjs');
 if(root.isConnected)await productionPage(root,api,product,()=>currentUser?.user_id);
}
$('my-production').onclick=()=>run(()=>openMyProduction('kitchen'));
$('customer-projects').onclick=()=>run(customerProjects);
$('profile').onclick=()=>run(async()=>{const p=await api('/account/profile');content.replaceChildren(node('h1','Данные клиента'));const f=node('form');for(const [key,label]of[['display_name','Имя клиента'],['company_name','Компания']]){const l=node('label',label),i=node('input');i.name=key;i.maxLength=200;i.value=p[key];l.append(i);f.append(l);}const save=node('button','Сохранить');f.append(save);f.onsubmit=e=>{e.preventDefault();run(async()=>{await api('/account/profile','PATCH',Object.fromEntries(new FormData(f)));message('Данные сохранены. Ранее созданные документы не изменены.');});};content.append(f);});
function showLanguagePreferences(){
 const i18n=globalThis.MF_I18N;
 const form=node('form'),label=node('label','Язык'),select=node('select');
 select.id='account-language';label.htmlFor=select.id;
 i18n.options(select,currentUser.language);
 form.append(label,select,node('p','Язык сайта, конструктора, каталога и новых документов.','muted'));
 select.onchange=()=>run(async()=>{
  try{
   const result=await api('/auth/language','PATCH',{language:select.value});
   currentUser.language=result.language;
   await i18n.apply(result.language);
   message('Язык сохранён.');
  }catch(error){
   select.value=currentUser.language;
   throw error;
  }
 });
 content.replaceChildren(node('h1','Язык'),form);
}
$('language-preferences').onclick=showLanguagePreferences;
async function list(after='',append=false){const data=await api('/account/orders?after='+encodeURIComponent(after));if(!append){content.replaceChildren(node('h1','Мои заказы'));if(!data.items.length)content.append(node('p','Пока нет заказов. Начните с исходного Excel или создайте деталировку самостоятельно.','empty'));if(currentUser.capabilities.draft_create)content.append(link('Подготовить заказ','/editor','button'));}for(const o of data.items){const el=node('article',undefined,'order'),a=node('a',o.number+' · '+o.name);a.href='#'+o.order_id;a.onclick=e=>{e.preventDefault();run(()=>detail(o.order_id));};el.append(a,node('p',[date(o.created_at),o.preparation_label,o.status_label,o.revision_number?'Редакция '+o.revision_number:''].filter(Boolean).join(' · '),'meta'),node('p',o.amount!==null?value(o.amount)+' BYN · предварительно':o.calculation_label));el.append(node('p',o.next_step,'order-next-step'));content.append(el);}if(data.next){const more=button('Показать ещё',async()=>{more.remove();await list(data.next,true);},true);content.append(more);}}
function table(headers,rows){const t=node('table'),head=node('tr');headers.forEach(x=>head.append(node('th',x)));const thead=node('thead');thead.append(head);t.append(thead);const body=node('tbody');rows.forEach(row=>{const tr=node('tr');row.forEach(x=>tr.append(node('td',value(x))));body.append(tr);});t.append(body);head.querySelectorAll('th').forEach(th=>th.scope='col');const wrap=node('div',undefined,'table-wrap');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Таблица — горизонтальная прокрутка');wrap.append(t);return wrap;}
async function pdf(id){const doc=await api('/calculations/'+id+'/documents/preliminary','POST',{});const a=node('a');a.href='/api/v2/documents/'+doc.file_id;a.download='';document.body.append(a);a.click();a.remove();}
async function orderWorkshopPdf(id,file,empty){
 const href='/api/v2/account/orders/'+encodeURIComponent(id)+'/'+file;
 const check=await fetch(href,{method:'HEAD',credentials:'same-origin',cache:'no-store'});
 if(check.status===403)throw Error('Доступ к схемам выдаёт администратор.');
 if(check.status===422)throw Error(empty);
 if(!check.ok)throw Error('Не удалось скачать PDF.');
 const a=node('a');a.href=href;a.download='';document.body.append(a);a.click();a.remove();
}
async function detail(id){const o=await api('/account/orders/'+id),timeline=await api('/account/orders/'+id+'/timeline');content.replaceChildren(node('p',o.number,'eyebrow'),node('h1',o.name),node('p',[o.preparation_label,o.status_label,'Редакция '+(o.revision_number||'ещё не создана')].join(' · '),'meta'));if(o.problem_message)content.append(node('p',o.problem_message,'notice'));
 const draft=o.workflow_status==='draft'||o.status==='draft',actions=node('div',undefined,'actions');
 if(o.assembly_pdf)actions.append(
  link('Комплект чертежей · A3','/api/v2/account/orders/'+encodeURIComponent(id)+'/drawing-package.zip','button'),
  link('Ручная сборка · А4','/api/v2/account/orders/'+encodeURIComponent(id)+'/manual-assembly.pdf','button secondary'),
  link('Сборка по шагам · А4','/api/v2/account/orders/'+encodeURIComponent(id)+'/assembly-steps.pdf','button secondary'),
  button('Деталь · А4',()=>{
    const mark=window.prompt('Введите позицию из сборочного чертежа этой редакции, например М1-01')?.trim();
    if(mark)return orderWorkshopPdf(id,'panel-a4.pdf?mark='+encodeURIComponent(mark),'Сверьте номер детали в сборочном чертеже этой редакции.');
  },true),
  button('Чертежи деталей · A3',()=>orderWorkshopPdf(id,'machining.pdf','В заказе нет деталей с вырезами, пазами или другими выборками.'),true),
  link('Сборка и присадка · PDF','/api/v2/account/orders/'+encodeURIComponent(id)+'/assembly.pdf','button secondary'));
 if(draft)actions.append(link('Продолжить деталировку','/editor?order='+encodeURIComponent(id),'button secondary'));
 if(o.project_production){
   const project=o.project_production;
   actions.append(link('Открыть 3D-проект','/constructor?project='+encodeURIComponent(project.project_id),'button secondary'));
 }else if(o.calculation_id){
   const b=button('Скачать предварительный расчёт',()=>o.commercial_cut?downloadCutPdf(o.calculation_id,o.number):pdf(o.calculation_id));
   b.disabled=!o.can_generate;actions.append(b);
 }
 if(!o.commercial_cut&&!o.project_production){const send=button('Отправить заказ на обработку',()=>submit(o),true);send.disabled=!o.can_submit;actions.append(send);}
 content.append(actions);
 const progress=node('section',undefined,'order-progress');progress.setAttribute('aria-label','Текущее состояние заказа');progress.append(node('strong',o.status_label,'order-status'),node('p',o.next_step));content.insertBefore(progress,actions);
 const c=o.calculation;
 if(o.project_production?.estimate)content.append(...productionPrice({...o.project_production.estimate,warnings:o.project_production.warnings}));
 else if(c){content.append(node('h2',c.title),node('p',c.status_label));if(c.synthetic)content.append(node('p','Тестовый пример с условными ценами.','notice'));if(c.materials.length){content.append(node('h3','Материалы'),calculatedMaterials(c.materials,c.materials.some(m=>m.unit==='m2')));if(c.materials.some(m=>m.supply_source==='customer'))content.append(node('p',c.customer_material_notice,'notice'));}if(c.edges.length)content.append(node('h3','Материал кромки'),table(['Кромка','Чистовой метраж, м','Оплачиваемый метраж, м','Цена / м, BYN','Сумма, BYN'],c.edges.map(e=>[[e.name||e.designation,e.article,e.width+' × '+e.thickness+' мм'].filter(Boolean).join(' · '),e.net_metres,e.billable_metres,e.unit_price,e.amount])));if(c.services.length)content.append(node('h3','Производственные услуги'),table(['Операция','Объём','Тариф, BYN','Сумма, BYN'],c.services.map(s=>[s.name,value(s.quantity)+' '+({m:'м',m2:'м²'}[s.unit]||''),s.unit_price,s.amount])));content.append(node('h3','Три независимые скидки'),table(['Категория','До скидки','Скидка, %','Скидка, BYN','После, BYN'],c.discounts.map(d=>[d.name,d.gross,d.percent,d.discount,d.net])));if(c.unresolved.length){const ul=node('ul');c.unresolved.forEach(x=>ul.append(node('li',x)));content.append(node('h3','Требует уточнения стоимости'),ul);}content.append(node('h3',c.amount_label),node('p',c.amount===null?'Уточняется':value(c.amount)+' BYN','amount'),node('p',c.disclaimer,'muted'));}else{content.append(node('h2',o.calculation_label));if(o.materials.length)content.append(table(['Материалы'],o.materials.map(m=>[[m.name,m.article].filter(Boolean).join(' · ')])));}
 content.append(node('h2','Документы'));if(!o.documents.length)content.append(node('p','Документы ещё не сформированы.','muted'));for(const d of o.documents){const p=node('p'),a=node('a',d.name+(d.document_version?' · версия '+d.document_version:'')+' · '+date(d.created_at));a.href=d.download_url;p.append(a);content.append(p);}if(!o.project_production&&o.calculations.length){content.append(node('h2','История расчётов'));for(const calc of o.calculations){const row=node('p','Редакция '+calc.revision_number+' · '+date(calc.created_at)+' · '+(calc.amount===null?'Требует уточнения стоимости':value(calc.amount)+' BYN')+' ');if(calc.can_generate)row.append(button('Скачать эту версию',()=>pdf(calc.calculation_id),true));content.append(row);}}
 await orderFiles(id);
 content.append(node('h2','История заказа'));const history=node('ol',undefined,'timeline');timeline.items.forEach(x=>history.append(node('li',date(x.date)+' · '+x.label)));content.append(history);
}
async function submit(o){
 const cut=o.commercial_cut;
 content.replaceChildren(node('h1',cut?cutSubmitLabel:'Передать заказ на обработку'),node('p',cut?o.number+' · '+o.name:'Проверьте комментарий. Передача сохраняет текущую редакцию и направляет её менеджеру для проверки.'));
 const f=node('form'),label=node('label',cut?'Комментарий к заявке':'Комментарий менеджеру'),text=node('textarea');
 text.name='comment';text.maxLength=2000;label.append(text);f.append(label);let check=null;
 if(['invalid','needs_confirmation','incomplete'].includes(o.calculation_state)){
  const l=node('label',cut?'Отправить заявку с позициями, требующими уточнения':'Передать позиции, требующие уточнения, на проверку менеджеру');
  check=node('input');check.type='checkbox';l.prepend(check);f.append(l);
 }
 f.append(node('button','Подтвердить отправку'));
 let key,lastBody;
 f.onsubmit=e=>{e.preventDefault();run(async()=>{
  const body={comment:text.value,handoff_problematic:check?.checked||false};
  if(o.revision_id)body.revision_id=o.revision_id;if(o.calculation_id)body.preliminary_calculation_id=o.calculation_id;
  const signature=JSON.stringify(body);if(lastBody!==signature){key=crypto.randomUUID();lastBody=signature;}
  await api('/orders/'+o.order_id+'/submit','POST',body,{'If-Match':String(o.optimistic_lock_version),'Idempotency-Key':key});
  await detail(o.order_id);message(cut?cutSentLabel+' · '+o.number:'Заказ передан на обработку.');
 });};
 content.append(f,button('Назад к заказу',()=>detail(o.order_id),true));
}
window.addEventListener('DOMContentLoaded',()=>{authMode();run(start);});

async function estimateSettings(){
  const settings=await api('/account/estimate-settings');
  content.replaceChildren(node('h1','Моя наценка'));
  const form=node('form'),label=node('label','Наценка к закупочной стоимости, %'),input=node('input');
  input.type='number';input.min='0';input.max='999999.99';input.step='0.01';input.required=true;input.value=settings.markup;
  label.append(input);form.append(label,node('p','Наценка применяется к материалам, фурнитуре и работам в смете. Монтаж можно добавить отдельной суммой.'));
  const submit=node('button','Сохранить наценку');submit.type='submit';form.append(submit);
  form.onsubmit=event=>{event.preventDefault();run(async()=>{
    const saved=await api('/account/estimate-settings','PUT',{markup:input.valueAsNumber});
    input.value=saved.markup;message('Наценка сохранена: '+saved.markup.toLocaleString('ru-BY')+' %.');
  });};
  content.append(form);
}
$('estimate-settings').onclick=()=>run(estimateSettings);

const priceUnits={pcs:'за штуку',pair:'за пару',set:'за комплект',stock:'за хлыст',sheet:'за лист',m2:'за м²',m:'за погонный метр'};
const materialPriceRoute='/account/material-prices';
function accountCurrency(label,value){
 const options=Array.from($('register-currency').options,option=>[option.value,option.textContent]);
 return selectField(label,'currency',options,value);
}
function editAccountPrice(item,refresh){
 const dialog=node('dialog'),title=node('h2','Закупочная цена'),form=node('form');
 title.id='material-price-title';dialog.setAttribute('aria-labelledby',title.id);
 const material=node('p',[item.name,item.article].filter(Boolean).join(' · '));
 material.setAttribute('data-mf-no-translate','');
 const [amountLabel,amount]=field('Цена','amount','text',item.amount??'',true);
 amount.inputMode='decimal';amount.autocomplete='off';amount.maxLength=16;
 amount.pattern='[0-9]{1,9}([.,][0-9]{1,6})?';
 const [currencyLabel,currency]=accountCurrency('Валюта цены',item.amount==null?currentUser.currency||'BYN':item.currency);
 const [unitLabel,unit]=selectField('Единица расчёта','unit',item.units.map(unit=>[unit,priceUnits[unit]]),item.unit);
 const actions=node('div',undefined,'actions'),save=node('button','Сохранить в мой прайс');
 const cancel=node('button','Отмена','secondary');cancel.type='button';cancel.onclick=()=>dialog.close();
 const reset=node('button','Убрать свою цену','secondary');reset.type='button';reset.hidden=item.amount==null;
 const notice=node('p',undefined,'error-text');notice.setAttribute('role','status');
 actions.append(cancel,reset,save);
 form.append(amountLabel,currencyLabel,unitLabel,notice,actions);
 dialog.append(title,material,form);
 let pending=false;
 async function store(amountValue){
  if(pending)return;
  pending=true;[save,reset,cancel].forEach(control=>{control.disabled=true;});
  try{
   const {key,name,article}=item;
   await api(materialPriceRoute,'PUT',{key,name,article,amount:amountValue,currency:currency.value,unit:unit.value});
  }catch(error){notice.textContent=error.message;return;}
  finally{
   pending=false;[save,reset,cancel].forEach(control=>{control.disabled=false;});
  }
  dialog.close();
  await run(async()=>{await refresh();message(amountValue===null?'Своя цена убрана.':'Цена сохранена.');});
 }
 dialog.addEventListener('cancel',event=>{if(pending)event.preventDefault();});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.onsubmit=event=>{event.preventDefault();void store(amount.value.trim().replace(',','.'));};
 reset.onclick=()=>store(null);
 document.body.append(dialog);dialog.showModal();amount.focus();
}

async function materialPrices(){
 const pageSize=36;
 heading('Мой прайс','Свои закупочные цены подставляются в новые сметы.');
 const settings=node('form',undefined,'account-currency-form');
 const [currencyLabel,currency]=accountCurrency('Валюта новых смет',currentUser.currency||'BYN');
 const save=node('button','Сохранить валюту');settings.append(currencyLabel,save);
 settings.onsubmit=event=>{
  event.preventDefault();
  run(async()=>{
   const result=await api('/auth/currency','PATCH',{currency:currency.value});
   currentUser.currency=currency.value=result.currency;
   message('Валюта сохранена.');
  });
 };
 const search=node('form',undefined,'material-price-search');
 const [queryLabel,query]=field('Название или артикул','q','search');
 query.maxLength=100;
 const missingLabel=node('label','Без своей цены','check-label'),missing=node('input');missing.type='checkbox';
 missingLabel.prepend(missing);
 const [sectionLabel,section]=selectField('Раздел','section',[['materials','Материалы'],['hardware','Фурнитура']],'materials');
 const baseLabel=node('label','Без цены поставщика','check-label'),base=node('input');base.type='checkbox';
 baseLabel.prepend(base);baseLabel.hidden=true;
 search.append(sectionLabel,queryLabel,node('button','Найти','secondary'),missingLabel,baseLabel);
 const results=node('div');results.id='material-price-results';
 const pager=node('div',undefined,'actions');
 let offset=0,searchTerm='',sequence=0;
 async function refresh(next=offset){
  const requestId=++sequence;
  const params=new URLSearchParams({section:section.value,no_base:String(base.checked),q:searchTerm,missing:String(missing.checked),offset:String(next),limit:String(pageSize)});
  const data=await api(materialPriceRoute+'?'+params);
  if(!results.isConnected||requestId!==sequence)return;
  if(next>0&&data.items.length===0)return refresh(Math.max(0,next-pageSize));
  offset=next;
  results.replaceChildren();pager.replaceChildren();
  if(!data.items.length){results.append(node('p','По этому запросу ничего не найдено.','muted'));return;}
  const listing=node('ul',undefined,'material-price-list');
  for(const item of data.items){
   const row=node('li'),description=node('div'),material=node('strong',item.name);
   material.setAttribute('data-mf-no-translate','');
   description.append(material);
   if(item.article)description.append(node('small',item.article,'muted'));
   if(item.key.startsWith('line:'))description.append(node('small','Из сметы · применяется при совпадении параметров позиции','muted'));
   if(section.value==='hardware'){
    description.append(node('small',item.catalogue_price==null?'Требуется цена поставщика':[
     'Общий каталог',projectMoney(item.catalogue_price,'BYN',6)+' '+priceUnits[item.unit],item.checked].filter(Boolean).join(' · '),'muted'));
   }
   const price=item.amount==null?'Указать цену':projectMoney(item.amount,item.currency,6)+' '+priceUnits[item.unit];
   const edit=node('button',price,'secondary');edit.type='button';edit.onclick=()=>editAccountPrice(item,refresh);
   edit.setAttribute('aria-label',(item.amount==null?'Указать цену':'Изменить цену')+' · '+item.name);
   row.append(description,edit);listing.append(row);
  }
  results.append(listing);
  if(offset>0)pager.append(button('Назад',()=>refresh(Math.max(0,offset-pageSize)),true));
  if(offset+data.items.length<data.total)pager.append(button('Дальше',()=>refresh(offset+pageSize),true));
 }
 search.onsubmit=event=>{event.preventDefault();searchTerm=query.value.trim();run(()=>refresh(0));};
 section.onchange=()=>{baseLabel.hidden=section.value!=='hardware';base.checked=false;search.requestSubmit();};
 missing.onchange=base.onchange=()=>search.requestSubmit();
 content.append(settings,search,results,pager);
 await refresh();
}
$('material-prices').onclick=()=>run(materialPrices);

async function customerProjectBin(){
  heading('Корзина проектов');
  content.append(button('К 3D-проектам',customerProjects,true));
  const {items}=await api('/3d-project-archive');
  if(!items.length)content.append(node('p','Корзина пуста.','empty'));
  for(const item of items){
    const row=node('article',undefined,'order');
    row.append(node('strong',item.name),node('p','В корзине с '+date(item.archived_at)+' · версия '+item.version,'meta'));
    if(item.links)row.append(node('p','После восстановления снова станут доступны ранее выданные ссылки на проект и предложения. Всего '+item.links+'.','notice'));
    row.append(button('Восстановить',async()=>{
      if(item.links&&!confirm('Восстановить «'+item.name+'» и снова открыть доступ по ранее выданным ссылкам? Количество ссылок — '+item.links+'.'))return;
      const {version,archived_at,links}=item;
      await api('/3d-projects/'+encodeURIComponent(item.project_id)+'/recover','POST',{version,archived_at,links});
      await customerProjects();
      message('Проект «'+item.name+'» восстановлен.');
    },true));
    content.append(row);
  }
}

async function customerProjects(){
  heading('Мои 3D-проекты');
  if(!currentUser.capabilities.constructor_edit){
    content.append(node('p','Доступ к 3D-конструктору закрыт. Обратитесь к администратору Martin Forest.','notice'));
    return;
  }
  const {items}=await api('/3d-projects?summary=true&desk=true');
  const selected=new URLSearchParams(location.search).get('project');
  let selectedCard;
  content.append(link('Создать 3D-проект','/constructor','button'),button('Корзина проектов',customerProjectBin,true));
  if(!items.length)content.append(node('p','Сохранённых 3D-проектов пока нет.','empty'));
  const catalog=projectCatalog(items);
  for(const item of items){
    const row=node('article',undefined,'order forest-project');
    catalog.add(item,row);
    const showPrices=({with_hardware,without_hardware,complete,currency})=>[
      node('p','С фурнитурой — '+projectMoney(with_hardware,currency)+' · Без фурнитуры — '+projectMoney(without_hardware,currency),'meta'),
      ...(complete?[]:[node('p','Предварительный расчёт','muted')])
    ];
    if(item.project_prices)row.append(...showPrices(item.project_prices));
    else {
      const control=button('Показать стоимость',async()=>{
        const prices=await api('/3d-projects/'+item.project_id+'/prices?version='+item.version);
        control.replaceWith(...showPrices(prices));
      },true);
      row.append(control);
    }
    if(item.production_order){
      const order=item.production_order;
      const status=cutReviewLabel(order)||statusLabels[order.workflow_status];
      row.append(link([order.number,projectRouteNames[order.route],status].filter(Boolean).join(' · '),
        '/account#'+encodeURIComponent(order.order_id),'meta'));
    }
    if(item.has_items??item.scene?.items?.length){
      const actions=node('div',undefined,'actions');
      for(const [route,label] of Object.entries(projectRouteNames)){
        actions.append(button(label,()=>prepareProduction(item,route),true));
      }
      if(currentUser.capabilities.constructor_excel_export){
        const xlsx='/api/v2/3d-projects/'+encodeURIComponent(item.project_id)+'/detalization.xlsx?version='+item.version;
        actions.append(button('Скачать деталировку Excel',()=>downloadExcel(xlsx),true));
      }
      row.append(actions);
    }
    if(item.project_id===selected)selectedCard=row;
  }
  catalog.draw();
  if(selectedCard)selectedCard.scrollIntoView({block:'nearest'});
}

function projectMoney(value,currency='BYN',precision=2){
  return value==null?'Уточняется':Number(value).toLocaleString(globalThis.MF_I18N?.language||'ru-BY',
    {minimumFractionDigits:2,maximumFractionDigits:precision})+' '+currency;
}

function productionPrice(estimate){
  const result=[node('h2','Предварительный расчёт')];
  if(estimate.total!=null)result.push(node('p',projectMoney(estimate.total),'amount'));
  else {
    if(Number(estimate.calculated_part)>0)
      result.push(node('p','Рассчитанная часть — '+projectMoney(estimate.calculated_part),'amount'));
    result.push(node('p','Итоговую стоимость уточнит мастерская.','notice'));
  }
  for(const warning of estimate.warnings||[])result.push(node('p',warning,'meta'));
  return result;
}

function projectProductionError(error){
  if(typeof error.code==='string'&&/[а-яё]/i.test(error.code))error.message=error.code;
  return error;
}

async function prepareProduction(item,route){
  const drill=route==='cut_with_drilling';
  const base='/3d-projects/'+encodeURIComponent(item.project_id)+'/production';
  heading(projectRouteNames[route],item.name+' · версия '+item.version);
  const box=node('section',undefined,'panel'),price=node('div'),actions=node('div',undefined,'actions');
  const back=button('К 3D-проектам',customerProjects,true);
  box.append(node('p',drill?'Распил, кромление по проекту и присадка.':'Распил и кромление по проекту.'));
  let supply,note,quote,key,lastBody;
  if(drill){
    const [label,control]=selectField('Кто комплектует фурнитурой','hardware_supply',
      Object.entries(hardwareSupplyNames),'martin_forest');
    const [noteLabel,input]=field('Примечание по фурнитуре','hardware_note','textarea');
    supply=control;note=input;note.maxLength=500;
    supply.onchange=()=>run(refresh);
    box.append(label,noteLabel);
  }
  const choice=()=>({version:item.version,route,hardware_supply:supply?.value||null});
  const send=button(cutSubmitLabel,async()=>{
    if(!quote)return;
    const data={...choice(),fingerprint:quote.fingerprint,hardware_note:note?.value.trim()||''};
    const signature=JSON.stringify(data);
    if(lastBody!==signature){key=crypto.randomUUID();lastBody=signature;}
    let order;
    try{order=await api(base+'/submit','POST',{...data,request_id:key});}
    catch(error){
      if(error.code==='PROJECT_PRODUCTION_QUOTE_CHANGED')await refresh();
      throw projectProductionError(error);
    }
    history.replaceState(null,'','/account#'+encodeURIComponent(order.order_id));
    await detail(order.order_id);
    message('Заявка '+order.number+' отправлена.');
  });
  async function refresh(){
    quote=null;send.hidden=true;
    price.replaceChildren(node('p','Рассчитываем стоимость…','muted'));
    try{quote=await api(base+'/preview','POST',choice());}
    catch(error){price.replaceChildren();throw projectProductionError(error);}
    price.replaceChildren(...productionPrice(quote));
    send.hidden=false;
  }
  actions.append(back,send);box.append(price,actions);content.append(box);
  await refresh();
}

function projectCatalog(items){
 const kinds={kitchen:'Кухни',wardrobe:'Распашные шкафы',coupe:'Шкафы-купе',dressing:'Гардеробные системы',other:'Другие изделия'};
 const timezone='Europe/Minsk';
 const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
 const clock=new Intl.DateTimeFormat('ru-RU',{timeZone:timezone,dateStyle:'medium',timeStyle:'short'});
 const toDay=v=>v?calendar.format(new Date(v)):'';
 const dateTime=v=>v?clock.format(new Date(v)):'Дата неизвестна';
 const next=v=>v&&/(?:Z|[+-]\d\d:\d\d)$/.test(v)?toDay(v):(v||'').slice(0,10);
 const team=items.some(i=>i.sales_card);
 const status=i=>statusLabels[i.production_order?.workflow_status]||i.sales_card?.project_stage||'Черновик';
 const manager=i=>i.sales_card?.responsible||'Не назначен';
 const client=i=>i.sales_card?.client_name||'Не указан';
 const number=i=>i.sales_card?.order_reference||i.production_order?.number||i.project_id.slice(0,8).toUpperCase();
 const section=node('section',undefined,'forest-catalog'),list=node('div',undefined,'forest-list'),counter=node('p',undefined,'meta');
 const shortcuts=node('div',undefined,'forest-start');
 for(const [kind,title] of Object.entries(kinds)){
  const a=link(title+(kind==='other'?'':' ↗'),kind==='other'?'/constructor':'/constructor?product='+kind);
  a.title='Создать проект · '+title;shortcuts.append(a);
 }
 const bar=node('div',undefined,'forest-filters'),q=node('input'),panel=node('details',undefined,'forest-extra'),fields=node('div',undefined,'forest-fields');
 q.type='search';q.placeholder=team?'Название, номер, клиент или менеджер':'Название или номер проекта';q.setAttribute('aria-label','Поиск проектов');
 bar.append(q);panel.append(node('summary','Фильтры'),fields);
 section.append(shortcuts,bar,panel,counter,list);content.append(section);
 const filter=(where,label,options)=>{
  const s=node('select');s.setAttribute('aria-label',label);
  for(const [value,title] of options)s.add(new Option(title,value));where.append(s);return s;
 };
 const distinct=(title,fn)=>[['',title],...Array.from(new Set(items.map(fn))).sort().map(v=>[v,v])];
 const sort=filter(bar,'Сортировка',[['recent','Недавно обновлены'],['first','Сначала старые'],['last','Сначала новые'],['stale','Давно не менялись']]);
 const kind=filter(fields,'Направление',[['','Все направления'],...Object.entries(kinds)]);
 const stage=filter(fields,'Статус',distinct('Все статусы',status));
 const person=team?filter(fields,'Менеджер',distinct('Все менеджеры',manager)):null;
 const period=filter(fields,'Следующий шаг',[['','Все сроки'],['still','Без движения от 14 дней'],['unknown','Неизвестна дата создания'],...(team?[['late','Просрочено'],['today','Сегодня'],['planned','Запланировано']]:[])]);
 function bound(title){
  const l=node('label',title),i=node('input');i.type='date';l.append(i);fields.append(l);return i;
 }
 const from=bound('Создан с'),to=bound('По');
 const reset=node('button','Сбросить','secondary');reset.type='button';fields.append(reset);
 reset.onclick=()=>{q.value=from.value=to.value='';for(const s of section.querySelectorAll('select'))s.selectedIndex=0;draw();};
 const cards=new Map();
 function add(i,row){
  const type=Object.hasOwn(kinds,i.product_kind)?i.product_kind:'other';
  const head=node('div',undefined,'forest-ident');
  const cover=node('img');cover.src='/ui/forest/'+type+'.webp';cover.alt='';cover.loading='lazy';cover.title='Пример изделия · '+kinds[type];
  const info=node('div'),timeline=node('div',undefined,'forest-dates');
  info.append(node('small','№ '+number(i)+'  ·  '+kinds[type]),link(i.name,'/constructor?project='+encodeURIComponent(i.project_id),'forest-name'));
  if(team)info.append(node('p','Клиент · '+client(i)+'     /     Менеджер · '+manager(i),'forest-people'));
  timeline.append(node('b',status(i)),node('span','Создан · '+dateTime(i.created_at)),node('span','Обновлён · '+dateTime(i.updated_at)));
  head.append(cover,info,timeline);row.append(head);
  const c=i.sales_card;
  if(c?.contact_at&&!c.contact_done){
   const note=node('p','Следующий шаг · '+next(c.contact_at).split('-').reverse().join('.')+' · '+(c.contact_note||'Связаться с клиентом'),'forest-next');
   if(next(c.contact_at)<toDay(Date.now()))note.classList.add('late');
   row.append(note);
  }
  cards.set(i,row);
 }
 function draw(){
  const term=q.value.toLocaleLowerCase().trim(),now=Date.now(),today=toDay(now);
  const result=items.filter(i=>{
   const d=toDay(i.created_at),c=i.sales_card,due=next(c?.contact_at);
   if(term&&![i.name,i.project_id,number(i),c?.client_name,c?.responsible,i.production_order?.number].join(' ').toLocaleLowerCase().includes(term))return false;
   if(kind.value&&kind.value!==i.product_kind||stage.value&&stage.value!==status(i)||person?.value&&person.value!==manager(i))return false;
   if(from.value&&(!d||d<from.value)||to.value&&(!d||d>to.value))return false;
   if(!period.value)return true;
   if(period.value==='unknown')return !d;
   if(['issued','completed','cancelled'].includes(i.production_order?.workflow_status)||/^(архив|закрыт|готово|выполнен|заверш[её]н|отмен[её]н)$/i.test(status(i)))return false;
   if(period.value==='still')return !!i.updated_at&&now-Date.parse(i.updated_at)>=14*86400000;
   return !!due&&!c.contact_done&&(period.value==='today'?due===today:period.value==='late'?due<today:due>today);
  });
  const key=['first','last'].includes(sort.value)?'created_at':'updated_at';
  const order=['first','stale'].includes(sort.value)?1:-1;
  result.sort((a,b)=>a[key]&&b[key]?order*(Date.parse(a[key])-Date.parse(b[key])):Number(!!b[key])-Number(!!a[key]));
  counter.textContent='Найдено '+result.length+' из '+items.length+(items.length&&!result.length?' · Попробуйте изменить фильтры':'');
  list.replaceChildren(...result.map(i=>cards.get(i)));
 }
 bar.oninput=fields.oninput=draw;
 return {add,draw};
}

