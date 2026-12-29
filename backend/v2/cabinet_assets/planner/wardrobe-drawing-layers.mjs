import {boardLayer} from './cabinet-inspection.mjs';
import {branchPost,branchSlot,branchShelf,dividerKey} from './wardrobe-layout.mjs';

export const drawingParts=[
 '[data-layout-panel]','[data-panel]','[data-shelf-index]','[data-own-panel]','[data-door-id]','[data-cut-part]',
 '[data-post-end]','.divider-handle','[data-rod-id]','[data-fitting-id]','[data-fitted-article]',
 '[data-hinge-article]','[data-hinge]','[data-rod-dimension]','[data-fame-dimension]',
 '[data-sheet-drawer]','[data-drawer-band]','[data-drawer-move]','[data-drawer-dimension]','[data-spacer]',
 '[data-light-row]','[data-light-arrow]','[data-measurements]','[data-move-foot]','[data-branch-move]',
 '[data-profile-edge]','[data-front-height-seam]','[data-front-seam]','[data-door-shelf-pick]',
 '[data-assembly-layer]','[data-selected-niche]','.niche-target'
].join(',');

// Use the physical divider key for the visible plank, its horizontal handle,
// and both height handles. A main post can sit beside a divided niche.
export function postAddress(d){
 const section=Number(d.section),level=Number(d.splitSection??d.niche??0);
 const column=d.nestedIndex!=null?100+Number(d.nestedIndex):Number(d.postIndex??d.column??0),local=d.splitSection!=null||d.postEnd!=null&&d.mainPost==null;
 return {section,level,column,local,key:local?dividerKey({section,level},column):'divider-'+section};
}
export function equipmentKey(data){
 const rod=data.rodId??data.rodDimension,fitting=data.fittingId??data.fittingKey??data.fameDimension;
 return rod?'rod:'+rod:fitting?'fitting:'+fitting:null;
}
export function symbolInfo(d,shelf){
 const equipment=equipmentKey(d);
 if(equipment)return {key:equipment,layer:'hardware',dimension:d.rodDimension!=null||d.fameDimension!=null};
 if(d.measurements!=null)return {layer:'dimensions'};
 if(d.lightRow!=null||d.lightArrow!=null)return {layer:'light'};
 if(d.hingeArticle!=null||d.hinge!=null)return {layer:'hardware',key:d.hingeKey??d.hinge};
 if(d.fittedArticle!=null)return {layer:'hardware'};
 if(d.sheetDrawer!=null)return {key:'drawer-'+d.sheetDrawer+'-'+d.row+'-face',layer:'drawer'};
 if(d.drawerBand!=null||d.drawerMove!=null||d.drawerDimension!=null)
  return {layer:'drawer',dimension:d.drawerDimension!=null};
 if(d.moveFoot!=null)return {layer:'feet'};
 if(d.branchMove){
  const zone={section:+d.section,level:+d.niche},id=+d.nestedIndex;
  return d.branchMove==='width'?{key:branchPost(zone,id),layer:'divider'}:
   {key:branchShelf(zone,branchSlot(id,+d.branchSide),+d.branchLevel),layer:'shelf'};
 }
 if(d.frontHeightSeam!=null||d.frontSeam!=null||d.doorShelfPick!=null)return {layer:'front'};
 if(d.assemblyLayer)return {layer:d.assemblyLayer};
 const key=d.ownPanel?'custom-'+d.ownPanel:d.layoutPanel??d.spacer??d.cutPart??d.panel??d.doorId??d.profileEdge??
  (d.shelfIndex!=null?shelf(d):d.postEnd!=null||d.dragMm==='width'?postAddress(d).key:null);
 if(!key)return {};
 const layer=boardLayer({item_id:'diagram:'+key});
 return {key,layer,attachment:d.dragHandle!=null||d.insetHandle!=null||d.profileEdge!=null?'hardware':null};
}
export function visibleSymbol(d,settings,shelf){
 const {key,layer,attachment,dimension}=symbolInfo(d,shelf);
 const {hidden,suppressed,only}=settings;
 if(only&&!only.has(key)||suppressed.has(key))return false;
 if(hidden.has(layer)||attachment&&hidden.has(attachment)||dimension&&hidden.has('dimensions'))return false;
 if(key?.startsWith('drawer-')&&key.endsWith('-face')&&hidden.has('front'))return false;
 return true;
}
export function applyDrawingLayers(root,state,shelf){
 for(const node of root.querySelectorAll(drawingParts)){
  const show=visibleSymbol(node.dataset,state,shelf);
  if(!show){
   node.setAttribute('visibility','hidden');
   node.setAttribute('data-layer-hidden','');
  }else if(node.hasAttribute('data-layer-hidden')){
   node.removeAttribute('visibility');node.removeAttribute('data-layer-hidden');
  }
 }
}
