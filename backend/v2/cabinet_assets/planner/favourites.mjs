// Local bookmarks are references. Resolve the current catalogue entry on every use.
const prefix='mf:constructor:favourites:v1:';
export const lists={fix:'Крепёж',hinge:'Петли',handle:'Ручки',runner:'Направляющие',profile:'Профили',other:'Другая фурнитура',material:'Материалы',pattern:'Готовые конструкции'};
export function family(label,context='',code=''){
 const words=(label+' '+code+' '+context).toLowerCase();
 if(/профил|gola|гол[аы]|modus|монблан|monblan|118129|118124/.test(words))return 'profile';
 if(/петл|ответн.{1,4}планк/.test(words))return 'hinge';
 if(/направля|тандем|скрыт.{1,4}монтаж|tandem|metabox|movento|legrabox|antaro|boxsim|шуфля/.test(words))return 'runner';
 if(/эксцентрик|стяжк|саморез|держател|шкант|креп[её]|конфирмат|шуруп/.test(words))return 'fix';
 if(/ручк|рейлинг|скоб/.test(words))return 'handle';
 return 'other';
}
const name=()=>prefix+String(globalThis.MF_FAVOURITES_OWNER||'session');
const memory=new Map();
const syncMemory=new Map();
const key=r=>JSON.stringify([r.group,r.code]);
function remember(rows){
 try{
  if(!globalThis.MF_FAVOURITES_OWNER)throw Error();
  globalThis.localStorage.setItem(name(),JSON.stringify(rows));memory.delete(name());
 }catch{memory.set(name(),rows);}
}
export function favouriteChanges(prior,active){
 const current=new Map(active.map(r=>[key(r),r])),previous=new Set(prior.map(key));
 return {
  add:[...current.values()].filter(r=>!previous.has(key(r))).map(({group,code,label})=>({group,code,label})),
  remove:prior.filter(r=>!current.has(key(r))).map(({group,code})=>({group,code}))
 };
}
export async function syncFavourites(request=globalThis.fetch){
 const account=globalThis.MF_FAVOURITES_OWNER,snapshot=name()+':synced';
 if(!account)throw Error('Войдите в аккаунт и повторите.');
 let prior=syncMemory.get(snapshot);
 if(!prior)try{prior=JSON.parse(globalThis.localStorage.getItem(snapshot)||'[]');}catch{}
 const before=favourites();
 const changes=favouriteChanges(Array.isArray(prior)?prior:[],before);
 const response=await request('/api/v2/constructor-presets/favourites',{method:'POST',credentials:'same-origin',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({account,...changes})});
 if(!response.ok)throw Error('Не удалось сверить списки. Проверьте вход в аккаунт и повторите.');
 const {items}=await response.json();
 if(account!==globalThis.MF_FAVOURITES_OWNER||!Array.isArray(items))throw Error('Аккаунт изменился. Откройте избранное заново.');
 const edits=favouriteChanges(before,favourites()),removed=new Set(edits.remove.map(key));
 const merged=new Map(edits.add.map(r=>[key(r),r]));
 for(const r of items)if(!removed.has(key(r))&&!merged.has(key(r)))merged.set(key(r),r);
 remember([...merged.values()]);
 const base=items.map(({group,code})=>({group,code}));
 try{globalThis.localStorage.setItem(snapshot,JSON.stringify(base));syncMemory.delete(snapshot);}
 catch{syncMemory.set(snapshot,base);}
 return edits.add.length||edits.remove.length?'Сохранены и записи на этом устройстве. Повторите сверку для последних изменений.':'Списки сверены · '+items.length;
}
export function favourites(group){
 let result;
 try{result=JSON.parse(globalThis.localStorage.getItem(name())||'[]');}catch{}
 const rows=memory.get(name())??result;
 if(!Array.isArray(rows))return [];
 return rows.filter(r=>r&&Object.hasOwn(lists,r.group)&&typeof r.code==='string'&&typeof r.label==='string'&&(!group||r.group===group));
}
export function bookmarked(group,code){
 return favourites(group).some(r=>r.code===String(code));
}
export function mark(group,code,label){
 if(!Object.hasOwn(lists,group)||code==null||!String(code).trim())return false;
 const id=String(code),rows=favourites(),index=rows.findIndex(r=>r.code===id&&r.group===group);
 if(index>=0)rows.splice(index,1);
 else rows.unshift({group,code:id,label:String(label).trim().slice(0,200)});
 remember(rows);
 return index<0;
}
export function star(group,code,label,update){
 const b=document.createElement('button');b.type='button';b.className='mf-fav-star';
 const show=()=>{
  const marked=bookmarked(group,code);
  b.textContent=marked?'★':'☆';b.setAttribute('aria-pressed',String(marked));
  b.title=(marked?'Убрать из избранного · ':'В избранное · ')+lists[group]+' · '+label;
  b.setAttribute('aria-label',b.title);
 };
 b.refreshFavourite=show;
 b.onclick=e=>{e.stopPropagation();mark(group,code,label);show();update?.();};show();return b;
}
export function withStar(choice,group,code,label,onChange){
 const row=document.createElement('div');row.className='mf-fav-row';
 row.append(choice,star(group,code,label,onChange));return row;
}
export function favouritePanel(parent,search){
 const details=document.createElement('details'),head=document.createElement('summary'),box=document.createElement('div');
 head.textContent='Избранное';details.className='mf-fav-panel';
 const sync=document.createElement('button'),status=document.createElement('small');
 sync.type='button';sync.textContent='Сверить с аккаунтом';status.setAttribute('aria-live','polite');
 status.textContent='Для переноса всех списков нажмите на этом устройстве, затем на другом. При первой сверке избранное объединится.';
 sync.onclick=async()=>{
  if(sync.disabled)return;
  sync.disabled=true;status.textContent='Сверяем списки…';
  try{
   status.textContent=await syncFavourites();redraw();
   for(const b of document.querySelectorAll('.mf-fav-star'))b.refreshFavourite?.();
  }catch{status.textContent='Сверка недоступна. Список остался в этом браузере.';}
  finally{sync.disabled=false;}
 };
 details.append(head,sync,status,box);parent.append(details);
 let selected='';
 function redraw(){
  box.replaceChildren();
  const tabs=document.createElement('div');tabs.className='mf-fav-tabs';
  const all=favourites().filter(r=>!['pattern','material'].includes(r.group));
  for(const [key,title] of Object.entries({all:'Все',...lists})){
   if(['pattern','material'].includes(key))continue;
   const b=document.createElement('button');b.type='button';b.textContent=title+' · '+all.filter(r=>key==='all'||r.group===key).length;
   b.setAttribute('aria-pressed',String((selected||'all')===key));
   b.onclick=()=>{selected=key==='all'?'':key;redraw();};tabs.append(b);
  }
  box.append(tabs);
  const rows=all.filter(r=>!selected||r.group===selected);
  const note=document.createElement('small');
  note.textContent=rows.length?'Нажмите на позицию, чтобы найти её среди доступных вариантов.':'Нажмите звезду рядом с результатом поиска. Избранные декоры и конструкции доступны в их разделах.';
  box.append(note);
  for(const {group,code,label} of rows){
   const b=document.createElement('button');b.type='button';b.textContent=label.includes(code)?label:label+' · '+code;
   b.onclick=()=>{details.open=false;search(code);};box.append(withStar(b,group,code,label,redraw));
  }
 }
 details.ontoggle=()=>{if(details.open)redraw();};
 return ()=>{if(details.open)redraw();};
}
