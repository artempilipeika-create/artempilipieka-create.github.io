// A private layout is an account-local list of card references and offsets.
// It is deliberately separate from the assistant's settings and order payload.
import {placementProblem} from './personal-hardware.mjs';

function requireTrial(ok,message){if(!ok)throw Error(message);}
export function trialBox(bay,box){
 const {card:c,x,y,z}=box,front=bay.rear+bay.usableDepth-z;
 return [[bay.left+x,bay.low+y,front-c.depth],[bay.left+x+c.width,bay.low+y+c.height,front]];
}
export function trialLayout(name,boxes,cards,room){
 name=String(name??'').trim();
 requireTrial(name&&name.length<=90,'Укажите название схемы до 90 знаков.');
 requireTrial(boxes.length&&boxes.length<=24,'Поместите на схему от 1 до 24 моделей.');
 const refs=boxes.map((b,i)=>{
  const row=cards.find(r=>r.card===b.card&&!r.card.archived);
  requireTrial(row,'Карточка недоступна. Откройте каталог заново.');
  const issue=placementProblem(b.card,room,b,boxes.slice(0,i));
  requireTrial(!issue,issue);
  return {id:row.id,revision:row.revision,x:b.x,y:b.y,z:b.z};
 });
 return {name,refs,size:[room.width,room.height,room.depth]};
}
export function placeLayout(saved,cards,room,existing=[],mirror=false){
 requireTrial(Array.isArray(saved?.refs)&&saved.refs.length&&saved.refs.length+existing.length<=24,'На схеме допускается до 24 моделей.');
 const boxes=[...existing],changed=new Set();
 for(const ref of saved.refs){
  const row=cards.find(r=>r.id===ref.id&&!r.card.archived);
  requireTrial(row,'Карточка отсутствует или в архиве. Схема не добавлена.');
  const {card}=row;
  const x=mirror?room.width-ref.x-card.width:ref.x;
  const b={card,x:Math.abs(x)<.00001?0:x,y:ref.y,z:ref.z};
  const issue=placementProblem(card,room,b,boxes);
  requireTrial(!issue,card.article+' · '+issue);
  if(row.revision!==ref.revision)changed.add(card.article);
  boxes.push(b);
 }
 return {boxes,changed:[...changed]};
}
export function measuredStroke(box,slot,check){
 const stroke=box.card.travelMm;
 if(!stroke)return null;
 const result=check(box,stroke);
 const measured=Number.isFinite(slot.clearance)?slot.clearance+box.z:Infinity;
 if(measured<result.travel){
  return {...result,travel:Math.max(0,Math.floor(measured*10)/10),obstacle:'введённый запас места перед нишей'};
 }
 return {...result,obstacle:result.contact?.obstacle};
}

// The owner is captured once. An account switch invalidates all pending edits.
// Keep a separate database so existing card archives and open tabs stay valid.
export function privateSchemes(account){
 const owner=account();
 const verify=()=>requireTrial(typeof owner==='string'&&owner&&account()===owner,'Учётная запись изменилась. Откройте каталог заново.');
 verify();
 function access(kind,value){
  verify();
  return new Promise((resolve,reject)=>{
   const open=indexedDB.open('mf-private-fitting-layouts',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('plans',{keyPath:['owner','name']}).createIndex('owner','owner');
   open.onerror=()=>reject(Error('Не удалось открыть хранилище схем в браузере.'));
   open.onsuccess=()=>{
    const db=open.result,tx=db.transaction('plans',kind==='list'?'readonly':'readwrite');
    const store=tx.objectStore('plans'),req=store.index('owner').getAll(owner);
    let list,failure;
    req.onsuccess=()=>{
     try{
      verify();
      list=req.result.map(({name,refs,size})=>({name,refs,size}));
      if(kind==='add'){
       requireTrial(!list.some(p=>p.name===value.name),'Такое название уже есть. Укажите другое имя.');
       requireTrial(list.length<100,'В браузере уже сохранено 100 личных схем.');
       const {name,refs,size}=value;
       store.add({owner,name,refs:refs.map(({id,revision,x,y,z})=>({id,revision,x,y,z})),size});
       list.push({name,refs,size});
      }else if(kind==='remove'){
       store.delete([owner,value]);list=list.filter(p=>p.name!==value);
      }
     }catch(e){failure=e;tx.abort();}
    };
    tx.oncomplete=()=>{db.close();try{verify();resolve(list);}catch(e){reject(e);}};
    tx.onabort=()=>{db.close();reject(failure??Error('Не удалось сохранить схему. Проверьте свободное место в браузере.'));};
   };
  });
 }
 return {list:()=>access('list'),save:data=>access('add',data),remove:name=>access('remove',name)};
}
