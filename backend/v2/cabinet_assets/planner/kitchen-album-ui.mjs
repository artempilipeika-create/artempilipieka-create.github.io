// One saved project, one paid original per chosen room for the client PDF.
function albumSubject(items=[]){
 const spec=it=>it.assistant_carcass?.spec;
 const wardrobe=items.some(it=>it.module_type==='wardrobe'||it.module_type==='blank'&&!spec(it)?.kitchenModel&&
  (['shelves','divided'].includes(spec(it)?.recipe)||/^Шкаф с (полками|перегородкой) ·/.test(it.name)));
 if(!wardrobe)return 'kitchen';
 return items.some(it=>!['blank','wardrobe'].includes(it.module_type)||spec(it)?.kitchenModel)?'mixed':'wardrobe';
}
function albumProblem(error,scene){
  if(error?.message!=='VALIDATION_ERROR'&&!error?.issues?.length)return error.message;
  const details=(error.issues||[]).slice(0,3).map(issue=>{
    const item=Number.isInteger(issue.item_index)&&scene?.items?.[issue.item_index];
    // The validation index refers to a part, not to the M1/M2/M3 cabinet number.
    const reason=String(issue.message||'');
    return item?.name?item.name+' · '+reason.replace(/^Модуль \d+ · /,'').replace(/^Параметры: /,''):reason;
  }).filter(Boolean);
  return details.join(' ')||'Проверьте размеры и комплектацию проекта.';
}
export async function openKitchenAlbum({save,snapshot,capture,request,setOrderNumber,hasCurrentView=false,workshopAllowed=false,preferCurrent=false,
  roomStylePicker,initialRoomStyle='project'}){
  if(document.getElementById('kitchen-album-dialog'))return;
  const d=document.createElement('dialog');d.id='kitchen-album-dialog';d.className='mf-sales-dialog mf-kitchen-album';
  d.setAttribute('aria-labelledby','kitchen-album-title');
  const orderView=document.body?.classList?.contains?.('lb-active') && !document.body.classList.contains('planner-client');
  const mode=albumSubject(snapshot()?.scene?.items),wardrobe=mode==='wardrobe';
  const title={wardrobe:'Альбом шкафа',kitchen:'Альбом вашей кухни',mixed:'Альбом проекта'}[mode];
  d.innerHTML=`<div class="mf-sales-heading"><div><small data-brand-header>MARTIN FOREST</small><h2 id="kitchen-album-title">${orderView?'Заказ · ':''}${title}</h2></div><button type="button" data-close aria-label="Закрыть">×</button></div>
    <div data-draft-warning class="mf-photo-check" role="alert" hidden>
      <strong>Не удалось сохранить проект на сервере</strong>
      <p data-problem></p>
      <button type="button" class="secondary" data-return>Вернуться к проекту</button>
    </div>
    <nav class="mf-docs" aria-label="Документы проекта">
      <button type="button" class="secondary" data-client-book disabled><strong>01 · Для заказчика</strong><small>5 листов · текущий вид 3D</small></button>
      <button type="button" class="secondary" data-assembly-book disabled hidden><strong>${orderView?'02 · Сборочные чертежи':'02 · Сборка'}</strong><small>Детали, узлы и монтаж</small></button>
      <button type="button" class="secondary" data-xray-book disabled hidden><strong>03 · Прозрачные 2D</strong><small>Виды и размеры в свету</small></button>
      <button type="button" class="secondary" data-purchase-book disabled><strong>04 · Закупка</strong><small>Артикулы, фасовки и цены</small></button>
      <button type="button" class="secondary" data-manual-book disabled hidden><strong>05 · Ручная сборка · А4</strong><small>Уровни, выборки и крепёж</small></button>
      <button type="button" class="secondary" data-steps-book disabled hidden><strong>06 · Сборка по шагам · А4</strong><small>Монтаж, разнесённые виды и вырезы</small></button>
    </nav>
    <p class="mf-docs-help">Документы для одной версии. Выгрузка PDF не запускает платную генерацию.</p>
    <div data-room-options></div>
    <div class="mf-photo-stage">
      <section class="mf-photo-paper" aria-label="Обложка альбома">
        <div class="mf-album-cover">
          <canvas data-preview width="1191" height="842" aria-label="Предпросмотр обложки A3"></canvas>
          <span class="mf-album-cover-brand" data-cover-brand hidden></span>
          <span data-cover-price class="mf-album-cover-price" hidden></span>
        </div>
        <div class="mf-compare" data-compare hidden>
          <div class="mf-compare-label"><span>Исходная модель</span><span>Фоторендер</span></div>
          <canvas data-diff width="1024" height="720" aria-label="Слева модель, справа фоторендер"></canvas>
          <input type="range" min="0" max="100" value="50" data-split aria-label="Сравнить модель и фоторендер">
        </div>
        <div class="mf-paper-meta"><span>Обложка A3</span><span data-preview-kind>Бесплатный вид 3D</span></div>
      </section>
      <section class="mf-photo-options" aria-label="Настройка фоторендера">
        <label>Номер заказа для обложки<input data-order maxlength="60" autocomplete="off" placeholder="Например, МФ-2026-125"></label>
        <div data-angles>
          <div class="mf-photo-kicker">Три бесплатных ракурса</div>
          <div class="mf-angle-options">
            <button type="button" class="secondary" data-pick-left><canvas data-img-left width="320" height="225" aria-hidden="true"></canvas><span>Слева</span></button>
            <button type="button" class="secondary" data-pick-full><canvas data-img-full width="320" height="225" aria-hidden="true"></canvas><span>По центру</span></button>
            <button type="button" class="secondary" data-pick-right><canvas data-img-right width="320" height="225" aria-hidden="true"></canvas><span>Справа</span></button>
          </div>
        </div>
        <label data-view-label>${wardrobe?'Ракурс шкафа':'Ракурс проекта'}<select data-view><option value="full">По центру</option><option value="left">Слева</option><option value="right">Справа</option>${hasCurrentView?'<option value="current">Текущий ракурс из 3D</option>':''}</select></label>
        <label>Стиль фоторендера<select data-style><option value="lived_in">Живой интерьер</option><option value="catalog">Каталожный</option><option value="premium">Премиум</option><option value="evening">Вечерний</option></select></label>
        <p data-style-info></p>
        <p data-reeded-glass class="mf-photo-check" hidden></p>
        <p data-material-note hidden></p>
        <p class="mf-photo-check" data-inspection hidden></p>
        <button type="button" data-compare-toggle class="secondary" hidden>Сравнить с 3D</button>
        <button type="button" data-accept class="secondary" hidden>Сверил, использовать рендер</button>
        <button type="button" data-alternate class="secondary" hidden>Взять 3D-вид для PDF</button>
        <label class="mf-sales-check"><input data-consent type="checkbox">Разрешаю одну платную генерацию выбранного кадра и стиля комнаты.</label>
      </section>
    </div>
    <ul class="mf-album-pages" aria-label="Содержание альбома"><li>Обложка</li><li>План модулей</li><li>Прозрачные 2D-чертежи с размерами</li><li data-hardware>Материалы и фурнитура</li><li data-cost-page>Стоимость и подписи</li></ul>
    <p data-message role="status" aria-live="polite">Сохраняем проект и проверяем готовый фоторендер…</p>
    <div class="mf-sales-actions"><button data-create disabled>Создать фоторендер и PDF</button><button data-check class="secondary" hidden>Обновить статус</button><button data-build class="secondary" hidden>Собрать PDF из готового рендера</button><a data-view-download class="presentation-download" hidden>Скачать 3D-вид</a><button data-view-large class="secondary" hidden>Скачать 3D в 4К · PNG</button><a data-photo class="presentation-download" hidden>Скачать фоторендер</a><a data-pdf class="presentation-download" hidden>Скачать альбом · PDF</a></div>`;
  document.body.append(d);d.showModal();
  const q=s=>d.querySelector(s),say=t=>q('[data-message]').textContent=t;
  const showError=error=>{
    say(albumProblem(error,snapshot()?.scene));q('[data-message]').setAttribute('role','alert');
    q('[data-message]').scrollIntoView?.({block:'nearest'});
  };
  let draftOnly=false;
  let frozen,views,angle='full',hero=null,pdfURL=null,busy=true,automatic=false,closed=false,requested=false,timer=null;
  let style='lived_in',cover=null,reference=null,review=false,useFree=false,splitFrames=null,geometryAllowed=true;
  let room=initialRoomStyle,preflightCache=null;
  const roomBody=()=>room==='project'?{}:{room_style:room};
  const showRoom=roomStylePicker?.(q('[data-room-options]'),key=>changeRoom(key));
  const angles=['left','full','right'];
  if(preferCurrent&&hasCurrentView)angle='current';
  const styleTips={
    lived_in:'Мягкий дневной свет. В готовом фото появятся предметы интерьера на свободных местах.',
    catalog:'Ровный свет и чистый интерьер без дополнительного декора.',
    premium:'Направленный свет, выразительная фактура и мягкие отражения.',
    evening:'Тёплый вечерний свет. Подсветка мебели только по проекту.'
  };
  const orderNumber=()=>String(q('[data-order]').value||'').trim();
  const imageExtension=data=>data.startsWith('data:image/png;')?'png':data.startsWith('data:image/webp;')?'webp':'jpg';
  const same=()=>frozen&&JSON.stringify(snapshot())===JSON.stringify(frozen);
  const assertSame=()=>{if(!same())throw Error('Проект изменился. Закройте альбом и откройте заново, чтобы использовать сохранённую версию.');};
  const books=[
    ['[data-assembly-book]','assembly-book.pdf','02_Assembly',true],
    ['[data-xray-book]','xray-2d.pdf','03_Xray_2D',true],
    ['[data-purchase-book]','purchase.pdf','04_Purchase',false],
    ['[data-manual-book]','manual-assembly.pdf','05_Manual_Assembly',true,'A4'],
    ['[data-steps-book]','assembly-steps.pdf','06_Step_by_step',true,'A4']
  ];
  // Keep the original brief, checks and explicit order confirmation.
  const prepare=orderView&&document.getElementById('to-order');
  let next;
  if(prepare&&!prepare.hidden){
    next=document.createElement('button');next.type='button';next.className='secondary';
    next.textContent='Подготовить заказ';next.disabled=true;
    next.onclick=()=>{if(!prepare.disabled&&!prepare.hidden){close();prepare.click();}};
    q('.mf-sales-actions').append(next);
  }
  const refresh=()=>{
    if(next)next.disabled=busy||draftOnly||!frozen||prepare.disabled||prepare.hidden;
    for(const [key,,,restricted] of books){
      const el=q(key);
      el.hidden=restricted&&!workshopAllowed;
      el.disabled=draftOnly||busy||!frozen||el.hidden;
    }
    const client=q('[data-client-book]');
    client.disabled=draftOnly||busy||!views?.hero||(review&&!useFree);
    if(client.children?.length)client.children[1].textContent=hero&&!useFree?'5 листов · с фоторендером':'5 листов · текущий вид 3D';
    q('[data-create]').disabled=draftOnly||busy||requested||views?.surfaces==='loading'||!automatic||!q('[data-consent]').checked||!frozen||!orderNumber();
    q('[data-create]').hidden=draftOnly||requested||Boolean(hero);
    q('[data-consent]').disabled=draftOnly||busy||!automatic;
    q('[data-consent]').closest('label').hidden=draftOnly||requested||Boolean(hero);
    q('[data-check]').hidden=!requested||Boolean(hero);q('[data-check]').disabled=busy;
    q('[data-build]').hidden=!hero||Boolean(pdfURL)||useFree||review;q('[data-build]').disabled=busy||!orderNumber();
    q('[data-order]').disabled=draftOnly||busy;
    q('[data-photo]').hidden=!hero;q('[data-pdf]').hidden=!pdfURL;
    const viewLink=q('[data-view-download]');
    viewLink.hidden=!views?.hero||Boolean(hero);
    if(views?.hero){
      viewLink.href=views.hero;
      viewLink.download='Martin_Forest_3D.'+imageExtension(views.hero);
    }
    const frozenPhoto=requested||Boolean(hero)||!views?.hero;
    const fallback=views?.surfaces==='fallback';
    q('[data-room-options]').hidden=fallback;
    showRoom?.(room,busy||!views?.hero||(requested&&!hero));
    q('[data-view-large]').hidden=frozenPhoto||fallback;
    q('[data-view-large]').disabled=busy||views?.surfaces==='loading';
    q('[data-view-label]').hidden=frozenPhoto||fallback;
    q('[data-view]').disabled=busy||frozenPhoto;
    q('[data-style]').disabled=busy||frozenPhoto||fallback;
    q('[data-style]').value=style;
    q('[data-view]').value=angle;
    q('[data-angles]').hidden=frozenPhoto||fallback;
    for(const key of angles){
      const button=q('[data-pick-'+key+']');
      button.disabled=busy||frozenPhoto||fallback;
      button.setAttribute('aria-pressed',String(key===angle));
    }
    q('[data-style-info]').textContent=hero?'Сохранённый фоторендер. Повторной оплаты нет.':
      styleTips[style]+(room!=='project'&&!draftOnly&&automatic?' Новый фоторендер в другом стиле оплачивается отдельно.':'');
    const glass=q('[data-reeded-glass]');
    glass.hidden=!glass.textContent||Boolean(hero);
    const note={loading:'Текстуры загружаются. Откройте альбом после загрузки.',missing:'Для части деталей нет образца. Перед оплатой проверьте цвет в 3D.',color:'Часть материалов показана однотонным цветом без текстуры.',fallback:'Для выбора ракурса нужен режим 3D с WebGL.'}[views?.surfaces];
    q('[data-material-note]').hidden=!note||Boolean(hero);
    q('[data-material-note]').textContent=note||'';
    q('[data-preview-kind]').textContent=draftOnly?'Черновик на устройстве':hero&&!useFree?'Фоторендер':'Бесплатный вид 3D';
    q('[data-compare-toggle]').hidden=!hero||!reference;
    q('[data-compare-toggle]').disabled=busy;
    q('[data-accept]').hidden=!review||useFree;
    q('[data-accept]').disabled=busy;
    q('[data-alternate]').hidden=!hero;
    q('[data-alternate]').disabled=busy;
    q('[data-alternate]').textContent=useFree?'Вернуть фоторендер':'Взять 3D-вид для PDF';

    d.setAttribute('aria-busy',String(busy));
  };
  const close=()=>{closed=true;clearTimeout(timer);splitFrames?.forEach(f=>f.close());splitFrames=null;if(pdfURL)URL.revokeObjectURL(pdfURL);d.close();d.remove();};
  q('[data-return]').onclick=close;
  q('[data-close]').onclick=close;d.addEventListener('cancel',e=>{e.preventDefault();close();});
  q('[data-consent]').onchange=refresh;
  const bitmapOf=data=>createImageBitmap(new Blob([Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))]));
  const showPrice=price=>{
    const label=q('[data-cover-price]');
    label.textContent=frozen?.scene?.albumSettings?.hide_prices?'':price?.caption||'';label.hidden=!label.textContent;label.dataset.ink='dark';
    if(price?.cover)cover=price.cover;
  };
  const draw=async data=>{
    const bitmap=await bitmapOf(data);
    try{
      if(closed)return;
      // Same A3 coordinates, sidebar breakpoint and contain fit as album_r05.cover.
      const canvas=q('[data-preview]'),ctx=canvas.getContext('2d');
      const wide=bitmap.width/bitmap.height>=1.30,iw=wide?893:785,ih=wide?Math.min(649,iw*bitmap.height/bitmap.width):716;
      const scale=Math.min(iw/bitmap.width,ih/bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;
      const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
      const ink=(str,x,y,width,size,color='#123c34')=>{
        ctx.fillStyle=color;ctx.font='600 '+size+'px Arial, sans-serif';ctx.fillText?.(String(str||''),x,y,width);
      };
      rect(0,0,1191,842,'#faf8f3');
      if(!q('[data-cover-brand]').textContent||q('[data-cover-brand]').hidden)ink('MARTIN FOREST',34,35,428,18);
      const photo=Boolean(hero&&!useFree);
      ink(photo?'ФОТОРЕНДЕР':'ВИД ИЗ КОНСТРУКТОРА',928,34,220,14);
      rect(34,55,wide?218:326,ih,'#123c34');
      ctx.drawImage(bitmap,(wide?264:372)+(iw-w)/2,55+(ih-h)/2,w,h);
      const left=wide?49:56,span=wide?188:281;
      ink(draftOnly?'Черновик':orderNumber()?'Заказ № '+orderNumber():'Версия '+frozen.version,left,96,span,14,'#e7f1ec');
      rect(left,128,54,1,'#e7f1ec');
      const words=String(cover?.title||frozen.name||title).split(/\s+/);
      let line='',yy=186;
      for(const word of words){
        if(line&&line.length+word.length>(wide?13:18)){ink(line,left,yy,span,wide?23:28,'white');line='';yy+=34;}
        if(yy>350)break;
        line+=(line?' ':'')+word;
      }
      ink(line,left,yy,span,wide?23:28,'white');
      const dimY=wide?55+ih-160:432;
      if(cover?.extent){
        ink('Ш × В × Г, мм',left,dimY,span,13,'#c7e0d6');
        ink(cover.extent,left,dimY+31,span,18,'white');
        ink('Модулей в проекте  ·  '+cover.modules,left,dimY+63,span,14,'#e7f1ec');
        ink(cover.finish,left,dimY+93,span,13,'#e7f1ec');
      }
      const hidden=frozen?.scene?.albumSettings?.hide_prices;
      ['План и расположение','Прозрачные виды и размеры','Материалы и фурнитура','Комплектация и стоимость'].slice(0,hidden?3:4).forEach((caption,i)=>{
        const x=wide?34+(hidden?374:281)*i:56,y=wide?(55+ih+790)/2+5:594+i*46;
        ink('0'+(i+2)+'   '+caption,x,y,wide?260:278,15,wide?'#123c34':'#e7f1ec');
      });
      rect(34,790,1123,1,'#bfccc6');ink(hidden?'A3   /   01 из 04':'A3   /   01 из 05',34,819,230,14);
    }finally{bitmap.close();}
  };
  const compare=async show=>{
    if(show&&reference&&hero&&!splitFrames){
      const frames=await Promise.all([bitmapOf(reference),bitmapOf(hero)]);
      if(closed){frames.forEach(f=>f.close());return;}
      splitFrames=frames;
    }
    q('[data-compare]').hidden=!show;
    q('[data-preview]').closest('.mf-album-cover').hidden=show;
    q('[data-compare-toggle]').textContent=show?'Показать обложку':'Сравнить с 3D';
    if(show)paintSplit();
  };
  const paintSplit=()=>{
    if(!splitFrames)return;
    const c=q('[data-diff]'),ctx=c.getContext('2d');
    const x=Math.round(c.width*Number(q('[data-split]').value||50)/100);
    ctx.drawImage(splitFrames[1],0,0,c.width,c.height);
    if(x>0)ctx.drawImage(splitFrames[0],0,0,x*splitFrames[0].width/c.width,splitFrames[0].height,0,0,x,c.height);
    ctx.fillStyle='#fff';ctx.fillRect(x-2,0,4,c.height);
    ctx.fillStyle='#123c34';ctx.fillRect(x-1,0,2,c.height);
  };
  q('[data-split]').oninput=paintSplit;
  q('[data-compare-toggle]').onclick=()=>perform(()=>compare(q('[data-compare]').hidden),true);
  const invalidatePDF=()=>{if(pdfURL)URL.revokeObjectURL(pdfURL);pdfURL=null;q('[data-pdf]').hidden=true;};
  const build=async(preview=false)=>{
    if(draftOnly)return;
    assertSame();if(review&&!useFree){say('Сначала сверьте фоторендер с моделью.');return;}if(!preview&&!orderNumber()){say('Укажите номер заказа для обложки. Готовый рендер сохранён.');return;}say(preview?'Собираем пять листов по текущему проекту…':'Фоторендер готов. Автоматически помещаем его в PDF-альбом…');
    const r=await fetch(`/api/v2/3d-projects/${frozen.id}/sales-album.pdf`,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:frozen.version,layout:'client',edition:'r05',include_hardware:true,elevation_geometry:views.geometry,hero_data_url:hero&&!useFree?hero:views.hero,photo:Boolean(hero&&!useFree)})});
    if(!r.ok){const b=await r.json().catch(()=>({}));throw Error(b.detail?.code||(hero?'Не удалось собрать PDF. Фоторендер сохранён. Повторная сборка PDF бесплатна.':'Не удалось собрать PDF. Повторите выгрузку для сохранённой версии.'));}
    const blob=await r.blob();assertSame();if(closed)return;
    const price=JSON.parse(r.headers.get('X-MF-Album-Price'));
    if(!price)throw Error('Не удалось получить стоимость заказа. Соберите PDF ещё раз.');
    showPrice(price);if(price.cover)await draw(hero&&!useFree?hero:views.hero);
    if(price.hardwarePages>1)q('[data-hardware]').textContent=`Фурнитура в проекте · ${price.hardwarePages} стр.`;
    if(pdfURL)URL.revokeObjectURL(pdfURL);pdfURL=URL.createObjectURL(blob);
    q('[data-pdf]').href=pdfURL;q('[data-pdf]').download=wardrobe?'Martin_Forest_Wardrobe_Album.pdf':mode==='mixed'?'Martin_Forest_Album.pdf':'Martin_Forest_Kitchen_Album.pdf';
    say(price.pages ? `Альбом готов · ${price.pages} стр.` : 'Альбом готов.');
  };
  const consume=async result=>{
    if(closed)return;assertSame();
    if(result.state==='ready'&&(result.room_style||'project')!==room)throw Error('Для этой комнаты получен другой снимок. Откройте альбом заново.');
    const brand=q('[data-cover-brand]');
    brand.textContent=result.brand_name||'';
    brand.hidden=!brand.textContent||brand.textContent==='MARTIN FOREST';
    q('[data-brand-header]').hidden=!brand.hidden;
    if(result.state==='none'){
      if(requested)throw Error('Сохранённый результат пока не найден. Новая платная генерация не запущена.');
      say(automatic?'Проект сохранён. Выберите PDF выше или подтвердите платный фоторендер для обложки.':'Сервис фоторендера сейчас недоступен. Ранее оплаченные изображения будут доступны после восстановления сервиса.');return;
    }
    if(result.state==='failed'&&result.retry_allowed){
      requested=false;
      q('[data-consent]').checked=false;
      showError(new Error(result.message));
      return;
    }
    requested=true;
    if(result.state==='pending'){
      say('Фоторендер создаётся. PDF соберётся автоматически. Проверка готовности бесплатна.');
      clearTimeout(timer);timer=setTimeout(poll,3000);return;
    }
    if(result.state!=='ready')throw Error(result.message||'Рендер не получен. Повторный платный запрос не запускается.');
    clearTimeout(timer);if(pdfURL){URL.revokeObjectURL(pdfURL);pdfURL=null;}hero=result.image_data_url;
    const photo=q('[data-photo]');
    photo.href=result.request_id
      ? `/api/v2/3d-projects/${frozen.id}/sales-photo/${encodeURIComponent(result.request_id)}/image`
      : hero;
    photo.download=result.request_id?'Render.jpg':'Martin_Forest_'+(wardrobe?'Wardrobe':'Render')+'.'+imageExtension(hero);
    style=result.render_style||style;
    reference=result.reference_data_url||null;
    const check=result.geometry_check;
    review=Boolean(check&&check.state!=='aligned');
    const condition=q('[data-inspection]');
    condition.hidden=!check;
    condition.dataset.level=review?'review':'ok';
    condition.textContent=check?.state==='aligned'?'Основные линии совпали. Вручную сверьте количество фасадов, ящиков, полок и расположение техники.':
      check?.state==='review'?'Возможны отличия от модели. '+(check.axes?.includes('vertical')?'Проверьте стойки и двери. ':'')+
      (check.axes?.includes('horizontal')?'Проверьте полки и ящики. ':'')+'Сравните изображение с 3D перед сборкой альбома.':
      'Недостаточно контрастных линий для проверки. Сверьте изображение с 3D.';
    await draw(hero);
    if(review){
      say('Рендер сохранён. Подтвердите результат после сверки или выберите бесплатный 3D-вид.');
      if(reference&&!closed)await compare(true);
      return;
    }
    if(!closed)await build();
  };
  const perform=async (action,keepTimer=false)=>{
    if(busy||closed)return;if(!keepTimer)clearTimeout(timer);busy=true;refresh();
    try{assertSame();await action();}catch(error){if(!closed)showError(error);}finally{busy=false;if(!closed)refresh();}
  };
  const file=async (url,filename)=>{
    const a=document.createElement('a');a.href=url;a.download=filename;
    document.body.append(a);a.click();a.remove();
  };
  q('[data-client-book]').onclick=()=>perform(async()=>{
    if(draftOnly||review&&!useFree)return;
    if(!pdfURL)await build(!hero||useFree);
    assertSame();
    if(!closed&&pdfURL)await file(pdfURL,'MF_01_Client_A3.pdf');
  },true);
  for(const [key,path,name,restricted,format='A3'] of books){
    q(key).onclick=()=>perform(async()=>{
      if(draftOnly||restricted&&!workshopAllowed)return;
      say('Готовим PDF для версии '+frozen.version+'…');
      const response=await fetch('/api/v2/3d-projects/'+frozen.id+'/'+path+'?version='+frozen.version,
         {credentials:'same-origin',cache:'no-store'});
      if(!response.ok){
        const body=await response.json().catch(()=>({}));
        throw Error(response.status===403?'Для этого документа требуется доступ к сборочным чертежам.':body.detail?.code||'Не удалось подготовить документ.');
      }
      const blob=await response.blob();assertSame();if(closed)return;
      const url=URL.createObjectURL(blob);
      try{await file(url,'MF_'+name+'_'+format+'.pdf');}finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
      say('PDF готов · версия '+frozen.version+'.');
    },true);
  }
  const poll=()=>{if(closed||hero||!requested)return;if(busy)timer=setTimeout(poll,1000);else return perform(check);};
  const check=async()=>{
    say('Проверяем сохранённый результат без новой генерации…');
    const query=room==='project'?'':'?room_style='+encodeURIComponent(room);
    await consume(await request(`/3d-projects/${frozen.id}/sales-photo`+query));
  };
  q('[data-create]').onclick=()=>perform(async()=>{
    if(draftOnly||requested||views?.surfaces==='loading'||!automatic||!q('[data-consent]').checked||!orderNumber())return;
    requested=true;refresh();say('Создаём один фоторендер. Затем сверим его с исходным видом.');
    await consume(await request(`/3d-projects/${frozen.id}/sales-photo`,'POST',{version:frozen.version,preview_data_url:views.hero,request_id:crypto.randomUUID(),paid_confirmed:true,render_style:style,...roomBody()}));
  });
  q('[data-order]').onchange=()=>perform(async()=>{
    if(draftOnly)return;
    if(pdfURL){URL.revokeObjectURL(pdfURL);pdfURL=null;showPrice(null);}
    const value=orderNumber();if(!value)throw Error('Укажите номер заказа для обложки.');
    if(typeof setOrderNumber!=='function')throw Error('Обновите страницу, чтобы сохранить номер заказа.');
    setOrderNumber(value);await save();frozen=structuredClone(snapshot());
    if(hero&&!useFree&&!review)await build();else{await draw(hero&&!useFree?hero:views.hero);say('Номер заказа сохранён.');}
  });
  const refreshShots=async()=>{
    if(views?.surfaces==='fallback'||closed)return;
    for(const key of angles){
      if(closed)return;
      const preview=key===angle?views:await capture(mode,key,style,true,false,room);
      if(closed)return;
      // Use the same in-memory decoder as the cover. The editor only allows
      // same-origin image URLs, and no camera frame should require an upload.
      const bitmap=await bitmapOf(preview.hero);
      try{
        if(closed)return;
        const tile=q('[data-img-'+key+']');
        tile.getContext('2d').drawImage(bitmap,0,0,tile.width,tile.height);
      }finally{bitmap.close();}
    }
  };
  const loadRoom=async()=>{
    // A failed save must never look up an old receipt or send unsaved edits as
    // a paid frame, estimate or production document for an older revision.
    if(draftOnly){await refreshShots();if(!closed)say(draftNotice);return;}
    // Only receipts predating room styles can require a full image signature.
    const result=await request(`/3d-projects/${frozen.id}/sales-photo/reuse`,'POST',{
      version:frozen.version,preview_data_url:room==='project'?views.hero:'',...roomBody()
    });
    if(closed)return;
    // A missing provider/key must not prevent retrieval of an already paid image.
    if(result.state==='none'&&preflightCache?.version!==frozen.version){
      say('Проверяем сборку PDF до платной генерации…');
      const preflight=`/3d-projects/${frozen.id}/sales-album/preflight`, options={version:frozen.version,edition:'r05',include_hardware:true};
      let details;
      try{
        details=await request(preflight,'POST',{...options,elevation_geometry:views.geometry});
      }catch(error){
        if(!views.geometry||![400,413,422].includes(error.status))throw error;
        details=await request(preflight,'POST',options);geometryAllowed=false;
        views.geometry=undefined;
      }
      if(details?.preview){showPrice(details.preview);await draw(views.hero);}
      if(details?.reeded_glass?.length){
        const panes=details.reeded_glass.map(p=>p.name+' × '+p.count).join(' · ');
        q('[data-reeded-glass]').textContent='Вертикальное рифление · '+panes;
      }
      const capabilities=await request('/3d-sales-capabilities');
      preflightCache={version:frozen.version,automatic:capabilities.automatic_render};
    }
    automatic=Boolean(preflightCache?.version===frozen.version&&preflightCache.automatic);
    await consume(result);
    if(!closed&&!hero&&!requested)await refreshShots();
  };
  const changeRoom=async key=>{
    if(key===room||!views?.hero||busy||(requested&&!hero))return;
    return perform(async()=>{
      say('Примеряем отделку и проверяем готовый снимок…');
      q('[data-consent]').checked=false;
      const next=await capture(mode,angle,style,false,false,key);
      if(closed)return;
      assertSame();
      if(!geometryAllowed)next.geometry=undefined;
      await compare(false);splitFrames?.forEach(frame=>frame.close());splitFrames=null;
      invalidatePDF();
      requested=false;hero=null;reference=null;review=false;useFree=false;
      automatic=false;
      q('[data-inspection]').hidden=true;
      q('[data-message]').setAttribute('role','status');
      views=next;room=key;refresh();
      await draw(views.hero);
      if(!closed)await loadRoom();
    });
  };
  const changeShot=async(chosen,look)=>{
    if(requested||hero||!frozen||busy)return;
    return perform(async()=>{
      say('Обновляем освещение и ракурс в 3D…');
      q('[data-consent]').checked=false;
      try{
        const next=await capture(mode,chosen,look,false,false,room);assertSame();
        if(closed)return;
        if(!geometryAllowed)next.geometry=undefined;
        await draw(next.hero);invalidatePDF();
        const lightingChanged=style!==look;
        views=next;angle=chosen;style=look;
        if(lightingChanged)await refreshShots();
        say(draftOnly?draftNotice:'Ракурс готов. Выберите бесплатный PDF или подтвердите одну генерацию.');
      }finally{
        q('[data-view]').value=angle;q('[data-style]').value=style;
      }
    });
  };
  q('[data-view]').onchange=()=>changeShot(q('[data-view]').value,style);
  q('[data-style]').onchange=()=>changeShot(angle,q('[data-style]').value);
  for(const key of angles)q('[data-pick-'+key+']').onclick=()=>changeShot(key,style);
  q('[data-accept]').onclick=()=>perform(async()=>{
    review=false;useFree=false;invalidatePDF();await compare(false);await draw(hero);await build();
  },true);
  q('[data-alternate]').onclick=()=>perform(async()=>{
    useFree=!useFree;invalidatePDF();await compare(false);await draw(useFree?views.hero:hero);
    if(!useFree&&review){say('Сверьте детали с моделью перед сборкой PDF.');return;}
    await build(useFree);
  },true);
  q('[data-check]').onclick=()=>perform(check);
  q('[data-build]').onclick=()=>perform(build);
  q('[data-photo]').onclick=e=>{if(!hero||!same()){e.preventDefault();say('Проект изменился. Откройте альбом заново.');}};
  q('[data-view-download]').onclick=e=>{if(!views?.hero||!same())e.preventDefault();};
  q('[data-view-large]').onclick=()=>perform(async()=>{
    if(requested||hero||!views?.hero)return;
    say('Готовим PNG 3840 × 2700 на вашем устройстве…');
    const {canvas}=await capture(mode,angle,style,false,true,room);
    if(closed)return;
    if(!canvas)throw Error('Для этого ракурса доступен только обычный 3D-вид.');
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(closed)return;
    assertSame();
    if(!blob)throw Error('Не удалось сохранить PNG. Скачайте обычный 3D-вид.');
    const url=URL.createObjectURL(blob);
    try{await file(url,'Martin_Forest_3D_3840x2700.png');}
    finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
    say('3D-вид готов. PNG 3840 × 2700 сохранён без платной генерации.');
  });
  q('[data-pdf]').onclick=e=>{if(!same()||!pdfURL){e.preventDefault();say('Проект изменился. Откройте альбом заново для сохранённой версии.');}};
  const draftNotice='Можно выбрать и скачать бесплатный 3D-вид. Исправьте указанные параметры и заново откройте альбом для выгрузки PDF.';
  refresh();
  try{
    try{await save();}
    catch(error){
      if(closed)return;
      if(error.status!==422&&error.message!=='VALIDATION_ERROR')throw error;
      draftOnly=true;
      q('[data-problem]').textContent=albumProblem(error,snapshot()?.scene);
      q('[data-draft-warning]').dataset.level='review';
      q('[data-draft-warning]').hidden=false;
      say('Готовим бесплатные ракурсы с устройства…');
      refresh();
    }
    if(closed)return;
    frozen=structuredClone(snapshot());
    if(frozen.scene?.albumSettings?.hide_prices){
      q('[data-cost-page]').hidden=true;
      q('[data-client-book] small').textContent='4 листа · без цен';
    }
    q('[data-order]').value=frozen.scene?.albumSettings?.order_number||'';
    views=await capture(mode,angle,style,false,false,room);
    if(closed)return;
    await draw(views.hero);
    await loadRoom();
  }catch(error){if(!closed)showError(error);}finally{busy=false;if(!closed)refresh();}
}
