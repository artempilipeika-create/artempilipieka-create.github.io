import {kitchenGroup} from './furniture-core.mjs';
// The catalogue and questionnaire share a single editor. Until it is needed
// the toolbar only has the launcher; saved kitchens load it automatically.
export class KitchenLauncher{
  constructor(app){
    this.app=app;
    const button=this.button=document.createElement('button');
    button.id='kitchen-row-open';button.type='button';button.textContent='Собрать кухню';
    document.getElementById('reset-view').before(button);
    button.onclick=()=>this.run(ui=>ui.row.open());
    this.filling={add:(...args)=>this.run(ui=>ui.filling.add(...args))};
    this.request=()=>this.load();
    document.addEventListener('mf:kitchen-request',this.request);
    if(new URLSearchParams(location.search).get('catalog')==='ai'||
      document.querySelector('#module-scopes [data-catalogue-scope="kitchen"][aria-pressed="true"]'))this.load();
    this.loadIfUsed();
  }
  loadIfUsed(){
    if(!this.promise&&this.app.adapter.items.some(it=>it.assistant_carcass?.spec?.kitchenModel||it.kitchenFilling||kitchenGroup(it)))this.load();
  }
  load(){
    if(this.promise)return this.promise;
    this.button.disabled=true;
    this.button.textContent='Открываем кухню…';
    this.promise=import('./ai-kitchen-ui.mjs').then(({AIKitchenUI})=>{
      if(this.dead)return;
      const ui=new AIKitchenUI(this.app);
      this.app.aiKitchen=ui;
      this.detach();
      ui.row.updateOpenings?.();
      return ui;
    }).catch(error=>{
      this.promise=null;
      if(this.dead)return;
      this.button.disabled=false;
      this.button.textContent='Собрать кухню';
      console.warn('Kitchen editor',error);
      this.app.adapter.status('Не удалось открыть кухню. Проверьте соединение и повторите.');
    });
    return this.promise;
  }
  async run(action){
    const id=this.app.bridge.projectMeta()?.project_id;
    const editor=await this.load();
    if(editor&&this.app.aiKitchen===editor&&id===this.app.bridge.projectMeta()?.project_id)return action(editor);
  }
  edit(...args){return this.run(ui=>ui.edit(...args));}
  open(...args){return this.run(ui=>ui.open(...args));}
  add(...args){return this.run(ui=>ui.add(...args));}
  picker(...args){return this.run(ui=>ui.picker(...args));}
  showDryerIssue(message){return this.run(ui=>ui.showDryerIssue(message));}
  detach(){
    document.removeEventListener('mf:kitchen-request',this.request);
    this.button.remove();
  }
  dispose(){this.dead=true;this.detach();}
}
