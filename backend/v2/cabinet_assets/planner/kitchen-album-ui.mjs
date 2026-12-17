// One saved project, one paid original for the client PDF.
function albumSubject(items=[]){
 const spec=it=>it.assistant_carcass?.spec;
 const wardrobe=items.some(it=>it.module_type==='wardrobe'||it.module_type==='blank'&&!spec(it)?.kitchenModel&&
  (['shelves','divided'].includes(spec(it)?.recipe)||/^Шкаф с (полками|перегородкой) ·/.test(it.name)));
 if(!wardrobe)return 'kitchen';
 return items.some(it=>!['blank','wardrobe'].includes(it.module_type)||spec(it)?.kitchenModel)?'mixed':'wardrobe';
}
export async function openKitchenAlbum({save,snapshot,capture,request,setOrderNumber,hasCurrentView=false,workshopAllowed=false}){
  if(document.getElementById('kitchen-album-dialog'))return;
  const d=document.createElement('dialog');d.id='kitchen-album-dialog';d.className='mf-sales-dialog mf-kitchen-album';
  d.setAttribute('aria-labelledby','kitchen-album-title');
  const mode=albumSubject(snapshot()?.scene?.items),wardrobe=mode==='wardrobe';
  const title={wardrobe:'Альбом шкафа',kitchen:'Альбом вашей кухни',mixed:'Альбом проекта'}[mode];
  d.innerHTML=`<div class="mf-sales-heading"><div><small data-brand-header>MARTIN FOREST</small><h2 id="kitchen-album-title">${title}</h2></div><button type="button" data-close aria-label="Закрыть">×</button></div>
    <nav class="mf-docs" aria-label="Документы проекта">
      <button type="button" class="secondary" data-client-book disabled><strong>01 · Для заказчика</strong><small>5 листов · текущий вид 3D</small></button>
      <button type="button" class="secondary" data-assembly-book disabled hidden><strong>02 · Сборка</strong><small>Детали, узлы и монтаж</small></button>
      <button type="button" class="secondary" data-xray-book disabled hidden><strong>03 · Прозрачные 2D</strong><small>Виды и размеры в свету</small></button>
      <button type="button" class="secondary" data-purchase-book disabled><strong>04 · Закупка</strong><small>Артикулы, фасовки и цены</small></button>
    </nav>
    <p class="mf-docs-help">Документы A3 для одной версии. Выгрузка PDF не запускает платную генерацию.</p>
    <label>Номер заказа для обложки<input data-order maxlength="60" autocomplete="off" placeholder="Например, МФ-2026-125"></label>
    ${wardrobe?'<label data-view-label>Ракурс шкафа<select data-view><option value="full">Шкаф целиком</option>'+(hasCurrentView?'<option value="current">Текущий ракурс из 3D</option>':'')+'</select></label>':''}
    <div class="mf-album-cover">
      <canvas data-preview width="1200" height="849" aria-label="Рендер проекта"></canvas>
      <span class="mf-album-cover-brand" data-mf-no-translate data-cover-brand hidden></span>
      <span data-cover-price class="mf-album-cover-price" hidden></span>
    </div>
    <ul class="mf-album-pages" aria-label="Содержание альбома"><li>Обложка</li><li>План модулей</li><li>Прозрачные 2D-чертежи с размерами</li><li data-hardware>Материалы и фурнитура</li><li>Стоимость и подписи</li></ul>
    <label class="mf-sales-check"><input data-consent type="checkbox">Разрешаю одну платную генерацию фоторендера для альбома.</label>
    <p data-message role="status" aria-live="polite">Сохраняем проект и проверяем готовый фоторендер…</p>
    <div class="mf-sales-actions"><button data-create disabled>Создать фоторендер и PDF</button><button data-check class="secondary" hidden>Обновить статус</button><button data-build class="secondary" hidden>Собрать PDF из готового рендера</button><a data-view-download class="presentation-download" hidden>Скачать 3D-вид</a><a data-photo class="presentation-download" hidden>Скачать фоторендер</a><a data-pdf class="presentation-download" hidden>Скачать альбом · PDF</a></div>`;
  document.body.append(d);d.showModal();
  const q=s=>d.querySelector(s),say=t=>q('[data-message]').textContent=t;
  const showError=error=>{
    say(error.message);q('[data-message]').setAttribute('role','alert');
    q('[data-message]').scrollIntoView?.({block:'nearest'});
  };
  let frozen,views,angle='full',hero=null,pdfURL=null,busy=true,automatic=false,closed=false,requested=false,timer=null;
  const orderNumber=()=>String(q('[data-order]').value||'').trim();
  const imageExtension=data=>data.startsWith('data:image/png;')?'png':data.startsWith('data:image/webp;')?'webp':'jpg';
  const same=()=>frozen&&JSON.stringify(snapshot())===JSON.stringify(frozen);
  const assertSame=()=>{if(!same())throw Error('Проект изменился. Закройте альбом и откройте заново, чтобы использовать сохранённую версию.');};
  const books=[
    ['[data-assembly-book]','assembly-book.pdf','02_Assembly',true],
    ['[data-xray-book]','xray-2d.pdf','03_Xray_2D',true],
    ['[data-purchase-book]','purchase.pdf','04_Purchase',false]
  ];
  const refresh=()=>{
    for(const [key,,,restricted] of books){
      const el=q(key);
      el.hidden=restricted&&!workshopAllowed;
      el.disabled=busy||!frozen||el.hidden;
    }
    const client=q('[data-client-book]');
    client.disabled=busy||!views?.hero;
    if(client.children?.length)client.children[1].textContent=hero?'5 листов · с фоторендером':'5 листов · текущий вид 3D';
    q('[data-create]').disabled=busy||requested||!automatic||!q('[data-consent]').checked||!frozen||!orderNumber();
    q('[data-create]').hidden=requested||Boolean(hero);
    q('[data-consent]').disabled=busy||!automatic;
    q('[data-consent]').closest('label').hidden=requested||Boolean(hero);
    q('[data-check]').hidden=!requested||Boolean(hero);q('[data-check]').disabled=busy;
    q('[data-build]').hidden=!hero||Boolean(pdfURL);q('[data-build]').disabled=busy||!orderNumber();
    q('[data-order]').disabled=busy;
    q('[data-photo]').hidden=!hero;q('[data-pdf]').hidden=!pdfURL;
    const viewLink=q('[data-view-download]');
    viewLink.hidden=!views?.hero||Boolean(hero);
    if(views?.hero){
      viewLink.href=views.hero;
      viewLink.download='Martin_Forest_3D.'+imageExtension(views.hero);
    }
    if(wardrobe){q('[data-view-label]').hidden=requested||Boolean(hero);q('[data-view]').disabled=busy||requested||Boolean(hero);}
    d.setAttribute('aria-busy',String(busy));
  };
  const close=()=>{closed=true;clearTimeout(timer);if(pdfURL)URL.revokeObjectURL(pdfURL);d.close();d.remove();};
  q('[data-close]').onclick=close;d.addEventListener('cancel',e=>{e.preventDefault();close();});
  q('[data-consent]').onchange=refresh;
  const draw=async data=>{
    const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))]));
    try{
      if(closed)return;
      const canvas=q('[data-preview]'),ctx=canvas.getContext('2d');ctx.fillStyle='#f6f3ed';ctx.fillRect(0,0,canvas.width,canvas.height);
      const scale=Math.max(canvas.width/bitmap.width,canvas.height/bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;
      ctx.drawImage(bitmap,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
      const pixels=ctx.getImageData(canvas.width*.64,canvas.height*.90,canvas.width*.325,canvas.height*.06).data;
      let luminance=0;
      for(let i=0;i<pixels.length;i+=4)luminance+=.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2];
      q('[data-cover-price]').dataset.ink=luminance/(pixels.length/4)>135?'dark':'light';
    }finally{bitmap.close();}
  };
  const showPrice=price=>{
    const label=q('[data-cover-price]');
    label.textContent=price?.caption||'';
    label.hidden=!label.textContent;
  };
  const build=async(preview=false)=>{
    assertSame();if(!preview&&!orderNumber()){say('Укажите номер заказа для обложки. Готовый рендер сохранён.');return;}say(preview?'Собираем пять листов по текущему проекту…':'Фоторендер готов. Автоматически помещаем его в PDF-альбом…');
    const r=await fetch(`/api/v2/3d-projects/${frozen.id}/sales-album.pdf`,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:frozen.version,layout:'client',edition:'r05',include_hardware:true,elevation_geometry:views.geometry,hero_data_url:hero||views.hero,photo:Boolean(hero)})});
    if(!r.ok){const b=await r.json().catch(()=>({}));throw Error(b.detail?.code||(hero?'Не удалось собрать PDF. Фоторендер сохранён. Повторная сборка PDF бесплатна.':'Не удалось собрать PDF. Повторите выгрузку для сохранённой версии.'));}
    const blob=await r.blob();assertSame();if(closed)return;
    const price=JSON.parse(r.headers.get('X-MF-Album-Price'));
    if(!price)throw Error('Не удалось получить стоимость заказа. Соберите PDF ещё раз.');
    showPrice(price);
    if(price.hardwarePages>1)q('[data-hardware]').textContent=`Фурнитура в проекте · ${price.hardwarePages} стр.`;
    if(pdfURL)URL.revokeObjectURL(pdfURL);pdfURL=URL.createObjectURL(blob);
    q('[data-pdf]').href=pdfURL;q('[data-pdf]').download=wardrobe?'Martin_Forest_Wardrobe_Album.pdf':mode==='mixed'?'Martin_Forest_Album.pdf':'Martin_Forest_Kitchen_Album.pdf';
    say(price.pages ? `Альбом готов · ${price.pages} стр.` : 'Альбом готов.');
  };
  const consume=async result=>{
    if(closed)return;assertSame();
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
    await draw(hero);if(!closed)await build();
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
    if(!pdfURL)await build(true);
    assertSame();
    if(!closed&&pdfURL)await file(pdfURL,'MF_01_Client_A3.pdf');
  },true);
  for(const [key,path,name,restricted] of books){
    q(key).onclick=()=>perform(async()=>{
      if(restricted&&!workshopAllowed)return;
      say('Готовим PDF для версии '+frozen.version+'…');
      const response=await fetch('/api/v2/3d-projects/'+frozen.id+'/'+path+'?version='+frozen.version,
         {credentials:'same-origin',cache:'no-store'});
      if(!response.ok){
        const body=await response.json().catch(()=>({}));
        throw Error(response.status===403?'Для этого документа требуется доступ к сборочным чертежам.':body.detail?.code||'Не удалось подготовить документ.');
      }
      const blob=await response.blob();assertSame();if(closed)return;
      const url=URL.createObjectURL(blob);
      try{await file(url,'MF_'+name+'_A3.pdf');}finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
      say('PDF готов · версия '+frozen.version+'.');
    },true);
  }
  const poll=()=>{if(closed||hero||!requested)return;if(busy)timer=setTimeout(poll,1000);else return perform(check);};
  const check=async()=>{say('Проверяем сохранённый результат без новой генерации…');await consume(await request(`/3d-projects/${frozen.id}/sales-photo`));};
  q('[data-create]').onclick=()=>perform(async()=>{
    if(requested||!automatic||!q('[data-consent]').checked||!orderNumber())return;
    requested=true;refresh();say('Создаём один фоторендер в стиле «Живой интерьер», затем автоматически соберём PDF.');
    await consume(await request(`/3d-projects/${frozen.id}/sales-photo`,'POST',{version:frozen.version,preview_data_url:views.hero,request_id:crypto.randomUUID(),paid_confirmed:true,render_style:'lived_in'}));
  });
  q('[data-order]').onchange=()=>perform(async()=>{
    if(pdfURL){URL.revokeObjectURL(pdfURL);pdfURL=null;showPrice(null);}
    const value=orderNumber();if(!value)throw Error('Укажите номер заказа для обложки.');
    if(typeof setOrderNumber!=='function')throw Error('Обновите страницу, чтобы сохранить номер заказа.');
    setOrderNumber(value);await save();frozen=structuredClone(snapshot());
    if(hero)await build();else say('Номер заказа сохранён. Подтвердите одну генерацию фоторендера.');
  });
  if(wardrobe)q('[data-view]').onchange=()=>perform(async()=>{
    const select=q('[data-view]'),chosen=select.value;
    say('Готовим предпросмотр выбранного ракурса…');
    try{
      const next=await capture(mode,chosen);assertSame();if(pdfURL){URL.revokeObjectURL(pdfURL);pdfURL=null;showPrice(null);}await draw(next.hero);views=next;angle=chosen;
      say('Ракурс готов. Для создания фоторендера подтвердите одну платную генерацию.');
    }catch(error){select.value=angle;throw error;}
  });
  q('[data-check]').onclick=()=>perform(check);
  q('[data-build]').onclick=()=>perform(build);
  q('[data-photo]').onclick=e=>{if(!hero||!same()){e.preventDefault();say('Проект изменился. Откройте альбом заново.');}};
  q('[data-view-download]').onclick=e=>{if(!views?.hero||!same())e.preventDefault();};
  q('[data-pdf]').onclick=e=>{if(!same()||!pdfURL){e.preventDefault();say('Проект изменился. Откройте альбом заново для сохранённой версии.');}};
  refresh();
  try{
    await save();if(closed)return;frozen=structuredClone(snapshot());views=await capture(mode);if(closed)return;await draw(views.hero);q('[data-order]').value=frozen.scene?.albumSettings?.order_number||'';
    const result=await request(`/3d-projects/${frozen.id}/sales-photo/reuse`,'POST',{version:frozen.version,preview_data_url:views.hero});
    if(closed)return;
    // A missing provider/key must not prevent retrieval of an already paid image.
    if(result.state==='none'){
      say('Проверяем сборку PDF до платной генерации…');
      const preflight=`/3d-projects/${frozen.id}/sales-album/preflight`, options={version:frozen.version,edition:'r05',include_hardware:true};
      try{
        await request(preflight,'POST',{...options,elevation_geometry:views.geometry});
      }catch(error){
        if(!views.geometry||![400,413,422].includes(error.status))throw error;
        await request(preflight,'POST',options);
        views.geometry=undefined;
      }
      const capabilities=await request('/3d-sales-capabilities');automatic=capabilities.automatic_render;
    }
    await consume(result);
  }catch(error){if(!closed)showError(error);}finally{busy=false;if(!closed)refresh();}
}
