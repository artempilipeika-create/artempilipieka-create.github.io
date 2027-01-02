import {clone} from './furniture-core.mjs';
import {ActionArchive} from './history-archive.mjs';
const key=s=>JSON.stringify([s.name,s.scene.room,s.scene.items,s.scene.upper_row_elevation_mm,s.scene.displaySettings,s.scene.countertopSettings,s.scene.kitchenShelfFixing,s.scene.kitchenParameters,s.scene.hardwareBrands,s.scene.blumAngle,s.scene.kitchenModus,s.scene.plinths,s.scene.wallPanels,s.scene.wallLights,s.scene.presentationViews,s.scene.production_note||'',s.scene.estimateCurrency,s.scene.materialPriceOverrides,s.scene.estimateDecisions,s.scene.installationCents,s.scene.assemblyCents,s.scene.deliveryCents,s.scene.estimateOffcuts,s.scene.estimateSheetCounts,s.scene.kitchenRowMargins,s.scene.albumSettings,s.scene.upperMountingRule]);
export class History{
  constructor(adapter,limit=80){this.adapter=adapter;this.limit=limit;this.undoStack=[];this.redoStack=[];this.pending=null;this.onChange=()=>{};this.archive=new ActionArchive(adapter.bridge);}
  reset(){this.undoStack=[];this.redoStack=[];this.pending=null;this.archive.reset();this.onChange();}
  begin(label){if(!this.pending)this.pending={label,before:clone(this.adapter.snapshot())};}
  commit(){
    if(!this.pending)return;
    const {label,before}=this.pending,after=clone(this.adapter.snapshot());this.pending=null;
    if(key(before)!==key(after)){
      const time=Date.now();
      this.undoStack.push({label,before,after,time});if(this.undoStack.length>this.limit)this.undoStack.shift();this.redoStack=[];
      this.archive.record(label,after,time,before);
    }
    this.onChange();
  }
  cancel(){const p=this.pending;this.pending=null;if(p)this.adapter.restore(p.before);this.onChange();}
  run(label,fn){
    if(this.running)return fn();
    this.begin(label);this.running=true;
    try{const result=fn();this.commit();return result;}
    catch(error){this.cancel();throw error;}
    finally{this.running=false;}
  }
  timeline(){return [...this.undoStack,...this.redoStack.slice().reverse()];}
  jump(index){
    if(this.pending)throw Error('Сначала завершите текущее изменение.');
    const all=this.timeline();
    if(!Number.isInteger(index)||index<0||index>all.length)throw Error('Этот шаг больше недоступен.');
    if(index===this.undoStack.length)return false;
    // Applying a single snapshot also avoids refreshing all intermediate scenes.
    const snapshot=index?all[index-1].after:all[0].before;
    this.adapter.restore(clone(snapshot));
    this.undoStack=all.slice(0,index);this.redoStack=all.slice(index).reverse();
    this.archive.record('Переход к шагу '+index,snapshot);
    this.onChange();return true;
  }
  undo(){this.commit();const e=this.undoStack.pop();if(!e)return;this.adapter.restore(e.before);this.redoStack.push(e);this.archive.record('Отмена · '+e.label,e.before);this.onChange();}
  redo(){this.commit();const e=this.redoStack.pop();if(!e)return;this.adapter.restore(e.after);this.undoStack.push(e);this.archive.record('Повтор · '+e.label,e.after);this.onChange();}
}
