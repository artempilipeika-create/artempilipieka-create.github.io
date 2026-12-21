const get=id=>document.getElementById(id);
const info=get('info'),publish=get('publish'),file=get('source'),summary=get('summary');
let pending;
async function request(data){
 const r=await fetch('/api/v2/catalogue/boards',{credentials:'same-origin',cache:'no-store',method:data?'POST':'GET',
  ...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
 if(!r.ok)throw Error(({401:'Войдите в кабинет администратора.',403:'Нужны права на импорт и публикацию каталога.',
   409:'Каталог изменился или найден конфликт. Выберите файл заново.',422:'Проверьте карточки, формат и текстуры файла.'})[r.status]||
   'Не удалось получить подтверждение от сервера. Повторите сверку.');
 return r.json();
}
async function load(data){
 const expected=Boolean(data.expected);
 pending=null;file.disabled=true;publish.disabled=true;summary.replaceChildren();
 info.textContent=expected?'Публикуем и проверяем каталог…':'Сверяем артикулы с каталогом…';
 try{
  const result=await request(data);
  const added=result.add.length;
  info.textContent=(expected?'Добавлено '+result.written:'Новых плит '+added)+' · с образцом '+result.visual+' · пропущено '+result.skip.length+'.';
  const ul=document.createElement('ul'),found=new Set(result.add);
  for(const c of data.snapshot.cards){
   const li=document.createElement('li');
   li.textContent=(found.delete(c.article)?expected?'Добавлено':'Добавить':'Пропуск')+' · '+c.article+' · '+c.name;
   ul.append(li);
  }
  summary.append(ul);
  if(!expected&&added){pending={...data,expected:result.release};publish.disabled=false}
 }catch(e){info.textContent=e.message}
 finally{file.disabled=false;file.value=''}
}
file.onchange=async()=>{
 pending=null;publish.disabled=true;summary.replaceChildren();
 try{
  const f=file.files[0];
  if(!f||f.size>10*1024*1024)throw Error();
  const {snapshot,images}=JSON.parse(await f.text());
  await load({snapshot,images});
 }catch{info.textContent='Выберите пакет ЛДСП в JSON размером до 10 МБ.'}
};
publish.onclick=()=>{if(pending)load(pending)};
request().then(()=>{file.disabled=false;info.textContent='Выберите файл для предварительной сверки.'}).catch(e=>{info.textContent=e.message});
