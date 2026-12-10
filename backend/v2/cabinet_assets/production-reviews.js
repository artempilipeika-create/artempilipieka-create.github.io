'use strict';

const byId=id=>document.getElementById(id);
const project=byId('review-project'),quote=byId('review-quote'),status=byId('review-status');
const issues=byId('review-issues'),historyList=byId('review-history'),section=byId('review-content');
const native=byId('review-native'),ready=byId('review-ready');
const categories={size:'Размеры',appliance:'Техника',collision:'Коллизия',article:'Артикул',
  edging:'Кромка',manual:'Ручная обработка',price:'Цена',other:'Прочее'};
let revision=0;

async function request(path) {
  const response=await fetch('/api/v2'+path,{cache:'no-store'});
  if(!response.ok)throw Error('Не удалось получить данные. Проверьте доступ к проекту и обновите страницу.');
  return response.json();
}

function row(text) {
  const element=document.createElement('li');
  element.textContent=text;
  return element;
}

async function show() {
  const current=++revision;
  section.hidden=true;
  status.textContent='Проверяем готовность проекта…';
  const endpoint='/3d-projects/'+encodeURIComponent(project.value)+'/sales';
  const selected=quote.value||project.selectedOptions[0]?.dataset.quote||'';
  const query=selected?'?quote_id='+encodeURIComponent(selected):'';
  try {
    const [data,releases]=await Promise.all([request(endpoint+'/readiness'+query),request(endpoint+'/releases')]);
    if(current!==revision)return;
    status.textContent='';
    if(data.quotes?.length){
      quote.replaceChildren(...data.quotes.map(item=>new Option(
        'КП №'+item.number+' · '+item.variant+(item.accepted_at?' · согласовано':''),item.id)));
      quote.value=selected;
    }else quote.replaceChildren();
    quote.hidden=!quote.options.length;
    byId('review-quote-label').hidden=quote.hidden;
    ready.hidden=!data.ready;
    issues.replaceChildren(...data.issues.map(it=>row([
      it.module_mark,categories[it.category],it.reason,it.owner?'Ответственный — '+it.owner:null
    ].filter(Boolean).join(' · '))));
    native.hidden=!data.native_url;
    if(data.native_url)native.href=data.native_url;
    historyList.replaceChildren(...releases.items.map(it=>{
      const link=document.createElement('a');
      link.href=it.download_url;
      link.textContent='Выпуск №'+it.number+' · КП №'+it.quote_number;
      const line=row('');
      line.append(link);
      return line;
    }));
    if(!releases.items.length)historyList.append(row('Выпусков пока нет.'));
    section.hidden=false;
  }catch(error){
    if(current===revision)status.textContent=error.message;
  }
}

project.onchange=()=>{
  quote.replaceChildren();
  void show();
};
quote.onchange=show;
request('/production-reviews').then(data=>{
  for(const item of data.items){
    const option=new Option(item.name,item.id);
    if(item.quote_id)option.dataset.quote=item.quote_id;
    project.add(option);
  }
  if(project.options.length){
    project.hidden=false;
    return show();
  }
  status.textContent='Назначенных проектов пока нет.';
}).catch(error=>{status.textContent=error.message;});
