// The desk is a consumer of successful saves. Never enqueue project writes from here.
import {fingerprint} from './project-autosave.mjs';
import {albumSurfaceStatus,capturePresentation} from './presentation-capture.mjs';

function jpg(canvas){
  for(const quality of [.86,.73,.55]){
    const data=canvas.toDataURL('image/jpeg',quality);
    if(data.startsWith('data:image/jpeg;base64,')&&data.length<=327700)return data.split(',')[1];
  }
  throw Error('Размер обложки превышен.');
}

export function projectViews(scene,capture=capturePresentation){
  const flags={displayMode:scene.displayMode,layer:scene.layer,xrayEnabled:scene.xrayEnabled,
    displayItemId:scene.displayItemId,partMask:scene.partMask};
  const restore=flags.xrayEnabled||flags.displayMode!=='normal'||flags.layer!=='all'||flags.partMask?.size;
  try{
    // Do not save an inspection filter or the selected tier as the project picture.
    if(restore){
      Object.assign(scene,{displayMode:'normal',layer:'all',xrayEnabled:false,partMask:null});
      scene.sync();
    }
    const pair=capture(scene,{width:800,height:520,albumAngle:'right',projectCover:true});
    const preview=jpg(pair.preview);
    if(pair.alternate){
      try{return {preview,alternate:jpg(pair.alternate)};}catch{ /* Main view is still usable. */ }
    }
    return {preview};
  }finally{
    if(restore){Object.assign(scene,flags);scene.sync();}
  }
}

export function scheduleCover(ui,engine,{manual=false,opened=false}={}){
  const meta=engine.meta,scene=ui.app.scene;
  if(!meta?.project_id||!scene?.renderer||scene.isFallback||!scene.adapter?.items?.length||engine.dirty)return;
  const {project_id:id,version}=meta,key=id+':'+version;
  if(ui.lastCover===key||ui.coverSending===key||opened&&ui.bridge.coverReady?.(id,version))return;
  const baseline=engine.baseline;
  const current=()=>!ui.abort.signal.aborted&&!scene.dead&&scene===ui.app.scene&&
    ui.engine===engine&&engine.meta?.project_id===id&&engine.meta.version===version&&!engine.dirty&&
    !ui.app.history.pending&&fingerprint(ui.snapshot())===baseline;
  clearTimeout(ui.coverTimer);
  const generate=async()=>{
    if(!current()||ui.lastCover===key||ui.coverSending===key)return;
    ui.coverSending=key;
    try{
      // The project's own renderer resolves catalogue textures and appearance overrides.
      let status=await albumSurfaceStatus(scene);
      if(status==='loading'&&current())status=await albumSurfaceStatus(scene);
      if(!current())return;
      if(status==='loading')throw Error('Материалы ещё загружаются.');
      const frames=projectViews(scene);
      if(!current())return;
      const body=JSON.stringify({version,...frames});
      const response=await fetch('/api/v2/3d-projects/'+encodeURIComponent(id)+'/cover',{
        method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
        keepalive:body.length<62000,body
      });
      if(response.status===409||response.status===404)return;
      if(!response.ok)throw Error('Обложка не загружена.');
      ui.lastCover=key;
    }finally{
      if(ui.coverSending===key)ui.coverSending=null;
    }
  };
  const attempt=retry=>generate().catch(()=>{
    if(ui.abort.signal.aborted||ui.engine!==engine||engine.meta?.version!==version)return;
    if(retry)ui.coverTimer=setTimeout(()=>attempt(false),3500);
    else if(!opened&&!engine.dirty)ui.bridge.status('Проект сохранён. Чтобы обновить обложку, нажмите «Сохранить» ещё раз.');
  });
  if(manual)void attempt(true);
  else {
    // Defer background shots while a design dialog or a pointer gesture is active.
    // The timer is replaced on a newer save. Explicit saves never wait for a dialog.
    const later=(remaining=15)=>{
      if(ui.abort.signal.aborted||ui.engine!==engine||engine.meta?.version!==version)return;
      if(remaining>0&&(ui.app.history.pending||document.querySelector('dialog[open]'))){
        ui.coverTimer=setTimeout(()=>later(remaining-1),500);return;
      }
      void attempt(true);
    };
    ui.coverTimer=setTimeout(later,opened?1100:550);
  }
}
