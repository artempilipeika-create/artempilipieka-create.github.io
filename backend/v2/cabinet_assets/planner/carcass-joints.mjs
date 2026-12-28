import {returnJoints} from './wardrobe-return-joints.mjs';
import {dryerLayout} from './wall-dryer.mjs';
import {ductJointPanel,ductJoints} from './duct-joints.mjs';
import {makeRows,endMethod,paired,usesCam,fixedMethod} from './case-fasteners.mjs';
import {ovenBottomRecess} from './kitchen-workshop.mjs';
import aks from './aks-wardrobe.json' with {type:'json'};
import trimJoint from './wardrobe-trim-joint.json' with {type:'json'};
import {horizontalProfileCuts} from './wardrobe-door-hardware.mjs';
import {backTrim} from './panel-machining.mjs';
import {anchoredShelf,hasFacadeProfiles} from './wardrobe-door-layout.mjs';
import {rowFrontMode} from './wardrobe-row-fronts.mjs';
import {nicheSlot,supportsNicheDivider} from './wardrobe-layout.mjs';
import {localBaseShelf,postBridge} from './wardrobe-layout.mjs';
import {localPoint,worldPoint,shelfBearing} from './blank-bindings.mjs';
import {blankStockThickness} from './blanks-model.mjs';

import {fixedShelfScheme} from './shelf-choices.mjs';
import {shelfSupportPlan} from './sekura.mjs';
export const jointOptions = {
  none: 'Без крепежа',
  confirmat: 'Конфирмат 7×50',
  confirmat_dowel: 'Конфирмат 7×50 + шкант 8×35',
  cam: 'Эксцентрик',
  cam_dowel: 'Эксцентрик + шкант 8×35'
};
export const fittings = {
  confirmat: ['Конфермат.fr3d','af876819d041ee19ab0217cc9d266210c70480206a1de1652847c12d7af65783'],
  cam: ['Эксцентриковая Стяжка.fr3d','0f16c55b1530f9e49d3208b7e5b17d58076c491658bd01d5a3110850da36291c'],
  dowel: ['Шкант.fr3d','9b2679f72e617fd3eb989d95f65b5c2f5ac979380e2963d8cb272228597f6589']
};
export const shelfConfirmats = {
  16: ['MF_confirmat_7x50_side_16.fr3d','fcb9117249ea0270cdb9bf4e9fb0a7a1396a4d567fe66413743b1d3ae174551c'],
  25: ['MF_confirmat_7x50_side_25.fr3d','4a150593daa0c051c43999785038ee084a2f38cbdde758fede483902e4933b72']
};
export const supportsCarcassJoints=s=>[16,18,25].includes(s.thickness)&&(!s.kitchenModel||s.thickness===18||['base-swing','base-sink','wall-swing','tall-storage','tall-open'].includes(s.kitchenModel)&&s.thickness===16);
export const defaultDividerJoints=f=>({
 top:f?.assembly?.dividerTop??'cam_dowel',
 bottom:f?.assembly?.dividerBottom??'cam_dowel'
});
const standardCamInset=70,minimumCamInset=50,camPitch=32,betweenPairs=12;
export const minimumDividerCamDepth=s=>s?.kitchenModel?216:2*(minimumCamInset+camPitch)+betweenPairs;
export const minimumCamDepth=(s,level)=>s.dresser&&level==='top'?minimumDividerCamDepth(s):276;
export const compactCamInset=depth=>Math.min(standardCamInset,Math.floor((depth-betweenPairs)/2)-camPitch);
export function validateJoints(spec,depth=spec.depth-backTrim(spec.backMount)) {
  if (!spec.joints) return;
  if (!supportsCarcassJoints(spec) || !spec.kitchenModel&&!['shelves','divided'].includes(spec.recipe)) throw Error('Проверьте толщину деталей корпуса для выбранного крепежа.');
  for (const level of ['top','bottom']) {
    const scheme=spec.joints[level],minimum=minimumCamDepth(spec,level);
    if (!Object.hasOwn(jointOptions,scheme)) throw Error('Выберите схему крепежа крыши и дна.');
    if (paired(scheme) && depth < minimum && !spec.assembly && !spec.kitchenModel) throw Error('Для двух пар со шкантами нужна глубина детали от '+minimum+' мм.');
  }
}
export function jointQuantity(scheme,inset=100) {
  if (scheme==='cam_dowel') return '4 эксцентрика + 4 шканта · отступ '+inset+' мм, шаг пары 32 мм';
  if (scheme==='cam') return '4 эксцентрика';
  if (scheme==='confirmat_dowel') return '4 конфирмата + 4 шканта · шаг пары 32 мм';
  if (scheme==='confirmat') return '4 конфирмата · отступ 70 мм';
  return 'Без крепежа';
}

export function jointRows(scheme,depth,isShelf,shallow=false,compact=false,custom){
 const inset=compact&&paired(scheme)?compactCamInset(depth):
  shallow&&!usesCam(scheme)?50:isShelf||!usesCam(scheme)?70:100;
 if(!custom&&paired(scheme)&&depth<2*(inset+32)+betweenPairs)
  throw Error('Для пары со шкантом недостаточно глубины торца.');
 return makeRows(scheme,depth,inset,custom);
}

export function shelfJointRows(panel,host,scheme){
 const spec=panel.assistant_carcass?.spec,compact=Boolean(spec&&!spec.kitchenModel);
 const shallow=spec?.workshop?.cornerFinish==='vmud'||spec?.kitchenModel==='base-swing'&&spec.depth<200;
 if(!panel.blank_binding?.gola_flush||!host)return jointRows(scheme,panel.depth,true,shallow,compact,spec?.assembly);
 const bearing=shelfBearing(panel,host);
 if(bearing.depth<(scheme==='cam_dowel'?minimumDividerCamDepth(spec):152))throw Error(panel.name+' · недостаточная глубина стойки для выбранного крепежа.');
 return jointRows(scheme,bearing.depth,true,false,compact,spec?.assembly).map(row=>({...row,z:row.z+bearing.mid}));
}

export function dividerScheme(spec,index){
 const saved=spec?.dividerJoints?.[index];
 if(saved)return {...saved};
 // Before stand-specific settings existed, each end followed the outer joint,
 // with confirmats also installed when the outer joint was disabled.
 const legacy=level=>spec?.joints?.[level]==='cam_dowel'?'cam_dowel':'confirmat';
 return {top:legacy('top'),bottom:legacy('bottom')};
}

import {branchHosts} from './wardrobe-layout.mjs';
export function dividerEnds(it){
 if(ductJointPanel(it))return [];
 if(it?.module_type!=='blank'||it.blank_axis!=='side'||![16,18,25].includes(blankStockThickness(it)))return [];
 const spec=it.assistant_carcass?.spec;
 const outerSide=['left','right'].find(side=>it.item_id===it.assistant_carcass?.group_id+':'+side);
 if(spec&&outerSide){
   const stepped=spec.workshop?.cornerFinish==='vmud'&&!spec.backMount&&!spec.backThickness&&outerSide===spec.front.swing;
   return ['bottom','top'].filter(level=>(spec[level+'Fit']==='overlay'||stepped&&level==='bottom')&&spec.joints?.[level]&&spec.joints[level]!=='none')
     .map(level=>({level,hostId:it.assistant_carcass.group_id+':'+level,scheme:endMethod(spec,spec.joints[level],outerSide),outer:true,
       roll:level==='bottom'?90:-90,mirror:usesCam(endMethod(spec,spec.joints[level],outerSide))&&((outerSide==='left')===(level==='top'))}));
 }
 const partial=/^(.*):niche-(\d+)-(\d+)(?:-(\d+))?-divider$/.exec(it.item_id);
 if(partial&&spec){
   const section=Number(partial[2]),level=Number(partial[3]),count=spec.sectionShelves[section];
   const first=level?'shelf-'+section+'-'+(level-1):spec.bottomFit==='none'?(localBaseShelf(spec,section)?'shelf-base-'+section:null):'bottom';
   const last=spec.kitchenDryer?.full?'top':level<count?'shelf-'+section+'-'+level:'top';
   const post=spec.nicheSplits?.find(z=>z.section===section&&z.level===level);
   const scheme=spec.kitchenDryer?'cam_dowel':post?.postFixings?.[Number(partial[4]??0)]??post?.fixing??fixedMethod(spec,spec.drawerFixing??'cam_dowel');
   const index=Number(partial[4]??0);
   if(index>=100){
     const branch=post?.branches?.find(b=>b.id===index-100);
     if(!branch)throw Error('Для перегородки не найдена вложенная ниша.');
     return branchHosts(post,branch,first,last).map((host,i)=>({
       hostId:partial[1]+':'+host,level:i?'top':'bottom',roll:i?-90:90,scheme:branch.fixing
     }));
   }
   return [[postBridge(post,index,'bottom')?.key??first,'bottom',90],[postBridge(post,index,'top')?.key??last,'top',-90]]
     .filter(([host])=>host).map(([host,level,roll])=>({hostId:partial[1]+':'+host,level,roll,scheme}));
 }
 const mezz=spec?.surround?.upper;
 if((mezz?.sharedSides||mezz?.followDividers||mezz?.postOffsets||mezz?.shelfCounts)&&/:mezz-divider(?:-own-\d+|-\d+)?$/.test(it.item_id)){
  const schemes=defaultDividerJoints(spec);
  return ['bottom','top'].filter(level=>schemes[level]!=='none').map(level=>({
   level,hostId:it.assistant_carcass.group_id+':mezz-'+level,scheme:schemes[level],roll:level==='bottom'?90:-90
  }));
 }
 const match=/^(.*):divider-(\d+)$/.exec(it.item_id);
 if(!match||(it.width!==18&&!spec?.dividerJoints))return [];
 const joints=dividerScheme(it.assistant_carcass?.spec,Number(match[2]));
 return ['bottom','top'].filter(level=>!spec?.builtIn?.omit.includes(level)&&joints[level]!=='none'&&(level!=='bottom'||spec?.bottomFit!=='none')).map(level=>({
   level,hostId:match[1]+':'+level,scheme:joints[level],roll:level==='bottom'?90:-90
 }));
}

export function dividerJointRows(it,host,{level,scheme,outer,roll,mirror}){
 const spec=it.assistant_carcass?.spec,bottom=level==='bottom';
 const wrapped=bottom&&spec?.kitchenModel&&host&&it.depth-host.depth<=4&&it.depth>host.depth;
 const shortenedCap=outer&&(wrapped||bottom&&spec?.kitchenKB?.mount==='bottom'||backTrim(spec?.backMount)>0||spec?.kitchenModel==='tall-fridge'||bottom&&spec&&ovenBottomRecess(spec)>0);
 const bearing=shortenedCap&&host?shelfBearing(it,host):{depth:it.depth,mid:0};
 const compact=spec&&!spec.kitchenModel&&(!outer||spec.dresser&&level==='top'&&bearing.depth<276);
 const shallow=spec?.kitchenModel==='base-swing'&&spec.depth<200;
 const camSide=(mirror?-1:1)*roll/90;
 // Attach a laminated upright through one layer, clear of the glue line.
 const x=usesCam(scheme)||it.blank_lamination?camSide*(it.width/2-9):0;
 const shift=!outer&&spec?.kitchenDryer?.side?standardCamInset-minimumCamInset:0;
  const rows=jointRows(scheme,bearing.depth,!outer,shallow||spec?.workshop?.cornerFinish==='vmud',compact,spec?.assembly).map(row=>({...row,z:row.z+bearing.mid+Math.sign(row.z)*shift}));
 return {rows,x,camSide,depth:bearing.depth,shortenedCap,minimum:scheme==='cam_dowel'?(compact?minimumDividerCamDepth(spec):216):shallow?112:152};
}

function dividerJoints(it,byId){
 const result=[],rotation=it.rotation||0,centre=localPoint(it,rotation);
 for(const end of dividerEnds(it)){
   const {level,hostId,roll,mirror}=end;
   const host=byId.get(hostId),bottom=level==='bottom',y=it.elevation_mm+(bottom?0:it.height);
   const at=host&&localPoint(host,rotation);
   const spec=it.assistant_carcass?.spec;
   const {rows,x,shortenedCap,depth,minimum}=dividerJointRows(it,host,end);
   if(!host||host.blank_axis!=='horizontal'||host.blank_shelf&&!host.blank_shelf.startsWith('board/')||![16,18,25].includes(blankStockThickness(host))||rotation!==(host.rotation||0)||
       y!==host.elevation_mm+(bottom?host.height:0)||Math.abs(centre.x-at.x)+it.width/2>host.width/2+.01||
       ((shortenedCap||it.item_id.includes(':niche-')||!bottom&&(spec?.front?.topProfile||spec&&hasFacadeProfiles(spec)))?rows.some(r=>Math.abs(centre.z+r.z-at.z)+8>host.depth/2):Math.abs(centre.z-at.z)+it.depth/2>host.depth/2+.01)||depth<minimum)
     throw Error(it.name+' · проверьте контакт с '+(bottom?'дном':'крышей')+' и глубину для крепежа.');
   const cuts=horizontalProfileCuts(host,[...byId.values()]);
   for(const {kind,z} of rows){
     const fromLeft=centre.x+x-at.x+host.width/2,fromFront=at.z+host.depth/2-centre.z-z;
     if(cuts.some(c=>fromLeft+8>c.a&&fromLeft-8<c.b&&fromFront-8<c.depth))throw Error('Крепёж стойки попадает в вырез Gola. Измените положение профиля.');
     const point=worldPoint({x:centre.x+x,z:centre.z+z},rotation);
     const adapt16=kind==='confirmat'&&host.height===16&&spec?.kitchenKB?.sku==='KB 94';
     const [source_file,source_sha256]=(kind==='confirmat'&&!adapt16&&shelfConfirmats[host.height])||fittings[kind];
     result.push({name:source_file.slice(0,-5)+' · '+it.name+' · '+(bottom?'снизу':'сверху'),
       joint_part:kind,joined_panel_id:it.item_id,host_blank_id:hostId,...(adapt16?{joint_side_mm:16}:{}),source_file,source_sha256,
       rotation:(rotation+(mirror?180:0))%360,joint_roll_deg:roll,position:{x:point.x,y,z:point.z},elastic_resize:false});
   }
 }
 return result;
}

// Positions are on the mating edge, measured from the back panel centre in X
// and from its lower edge in Y. The cam and dowel of each pair are 32 mm apart.
export function backRows(panel){
 const meta=panel.assistant_carcass,s=meta?.spec;
 if(panel.item_id===meta?.group_id+':rear-brace'){
   const rows=[];
   for(const [edge,sign] of [['left',1],['right',-1]]){
     const method=endMethod(s,fixedMethod(s,s.drawerFixing??'cam_dowel'),edge);
     const points=paired(method)?[[usesCam(method)?'cam':'confirmat',34],['dowel',66]]:
        [25,75].map(y=>[usesCam(method)?'cam':'confirmat',y]);
     for(const [kind,y] of points)rows.push({edge,kind,x:-sign*panel.width/2,y,dx:sign,dy:0,roll:sign>0?0:180});
   }
   return rows;
 }
 const upper=panel.item_id===meta?.group_id+':mezz-back'&&s?.surround?.upper;
 const insert=s?.kitchenModel==='tall-appliance'&&panel.item_id===meta.group_id+':appliance-insert';
 if(!insert&&(upper?!(s.back?s.backThickness:18):!s?.backThickness||panel.item_id!==meta.group_id+':back'))return [];
 const w=panel.width,h=panel.height,rows=[];
 function pair(edge,x,y,dx,dy,roll,alongX,alongY){
   rows.push({edge,kind:'cam',x,y,dx,dy,roll},
             {edge,kind:'dowel',x:x+32*alongX,y:y+32*alongY,dx,dy,roll});
 }
 // Keep opposing dowels clear on shallow-height panels, then distribute
 // integer cam axes evenly between the end offsets.
 const margin=Math.min(100,Math.floor((h-80)/2));
 const span=h-2*margin,intervals=Math.max(1,Math.ceil(span/400));
 for(let i=0;i<=intervals;i++){
   const y=margin+Math.round(i*span/intervals),alongY=y<=h/2?1:-1;
   pair('left',-w/2,y,1,0,0,0,alongY);
   pair('right',w/2,y,-1,0,180,0,alongY);
 }
 for(const edge of (!upper&&s.bottomFit==='none'?['top']:['bottom','top'])){
   const length=!upper&&s[edge+'Fit']==='overlay'?s.width:w;
   for(const x of length>800?[-w/4,w/4]:[0]){
     const bottom=edge==='bottom';
     pair(edge,x,bottom?0:h,0,bottom?1:-1,bottom?90:-90,x<=0?1:-1,0);
   }
 }
 return rows;
}

function nativeBackJoints(panel,byId){
 const angle=panel.rotation||0,centre=localPoint(panel,angle);
 return backRows(panel).map(({edge,kind,x,y,dx,dy,roll})=>{
   const upper=panel.item_id.endsWith(':mezz-back'),spec=panel.assistant_carcass.spec;
   const insert=panel.item_id.endsWith(':appliance-insert');
   const thickness=insert||upper&&!spec.back?18:panel.item_id.endsWith(':rear-brace')?spec.thickness:spec.backThickness;
   // The upper support of a base cabinet with a laminated back is its rear rail.
   const hostKey=insert&&edge==='bottom'?'appliance-cap':!upper&&edge==='top'&&spec.recipe==='base'?'rail-rear':edge;
   const shared=upper&&spec.surround?.upper?.sharedSides&&['left','right'].includes(hostKey);
   const hostId=panel.assistant_carcass.group_id+(upper&&!shared?':mezz-':':')+hostKey,host=byId.get(hostId);
   const mount={x:centre.x+x,z:centre.z-panel.depth/2+(kind==='confirmat'?panel.depth/2:9)},height=panel.elevation_mm+y;
   const at=host&&localPoint(host,angle),side=dx!==0;
   if(!host||host.rotation!==panel.rotation||host.blank_axis!==(side?'side':'horizontal')||
       (side?host.width:host.height)<16||panel.depth!==thickness||
       Math.abs(mount.z-at.z)+4>host.depth/2+.01||
       (side?(Math.abs(at.x+dx*host.width/2-mount.x)>.01||height-4<host.elevation_mm||height+4>host.elevation_mm+host.height):
       (Math.abs(host.elevation_mm+(dy>0?host.height:0)-height)>.01||Math.abs(mount.x-at.x)+4>host.width/2+.01)))
     throw Error(panel.name+' · проверьте прилегание к детали «'+(host?.name||edge)+'».');
   const [source_file,source_sha256]=(kind==='confirmat'&&shelfConfirmats[host.width])||fittings[kind];
   return {name:source_file.slice(0,-5)+' · '+panel.name,joint_part:kind,joint_back_face:true,
     joint_roll_deg:roll,joined_panel_id:panel.item_id,host_blank_id:hostId,source_file,source_sha256,
     rotation:angle,position:{...worldPoint(mount,angle),y:height},elastic_resize:false};
 });
}

function isDrawerCover(part){
  const key=/:shelf-(\d+)-(\d+)$/.exec(part.item_id);
  const s=part.assistant_carcass?.spec,slot=key?nicheSlot(Number(key[1]),Number(key[2])):-1;
  if(key&&s?.front?.division&&anchoredShelf(s)?.matches.some(b=>b.section===Number(key[1])&&b.shelf===Number(key[2])))return true;
  const bank=s?.drawerBanks?.[slot];
  return Boolean(key&&(bank?.coverFixing||s?.drawerFixing&&(bank?.layout||
    s?.drawerBanks?.[nicheSlot(Number(key[1]),Number(key[2])+1)]?.layout))||s&&part.item_id.includes(':shelf-base-'));
}

function canStaggerShelf(part){
  const spec=part.assistant_carcass?.spec,key=/:shelf-(\d+)-(\d+)$/.exec(part.item_id);
  return Boolean(spec?.dresser&&fixedShelfScheme(part)||spec&&key&&(rowFrontMode(spec.front?.swing)||
    supportsNicheDivider(spec,Number(key[1]),Number(key[2]))))||isDrawerCover(part);
}

// A fixed separator can survive changing 2+2 to a single row. The same
// divider pattern must be used for the rendered fittings and the native drill.
export function installedShelfRows(panel,host,scheme,side,items){
 const spec=panel.assistant_carcass?.spec,meta=panel.assistant_carcass;
 const outer=host?.item_id===meta?.group_id+':'+side;
 scheme=endMethod(spec,fixedMethod(spec,scheme,panel.item_id?.split(':').at(-1)),outer?side:null);
 const rows=shelfJointRows(panel,host,scheme);
 if(!host||!canStaggerShelf(panel)||!items.some(other=>
    fixedShelfScheme(other)&&other.blank_binding?.[side==='left'?'right_id':'left_id']===host.item_id&&
    Math.abs(other.elevation_mm-panel.elevation_mm)<10&&(side==='left'||!canStaggerShelf(other))))return rows;
 const tight=rows.some(row=>Math.abs(row.z)<16+betweenPairs/2);
 // Leave the original pattern for the opposing-joint validator if neither
 // shift fits within the available edge margins.
 if(tight&&rows.some(row=>panel.depth/2-Math.abs(row.z)<minimumCamInset+16))return rows;
 return rows.map(row=>({...row,z:row.z+(tight?16:-16)*Math.sign(row.z)}));
}

// Physical fasteners shared by WebGL and the BAZIS export. Return null for ordinary panels.
export function cornerPanelJoints(panel,find,requireSides=true){
    const meta=panel.assistant_carcass,out=[];
    if(meta?.spec.kitchenModel==='base-oven'&&panel.item_id===meta.group_id+':oven-batten'){
      const angle=panel.rotation||0,at=localPoint(panel,angle);
      const face=find(meta.group_id+':oven-fixed');
      if(!face||face.rotation!==panel.rotation||Math.abs(localPoint(face,angle).z-face.depth/2-at.z-panel.depth/2)>.01){
        if(!requireSides)return [];
        throw Error('Проверьте примыкание планки к фальшфасаду духовки.');
      }
      const source=aks.joints.face;
      for(const sign of [-1,1]){
        const side=find(meta.group_id+(sign<0?':left':':right'));
        if(!side&&!requireSides)continue;
        const x=at.x+sign*panel.width/2;
        if(!side||side.rotation!==panel.rotation||Math.abs(localPoint(side,angle).x-sign*side.width/2-x)>.01)
          throw Error('Проверьте боковины у фальшфасада духовки.');
        const y0=Math.max(side.elevation_mm,panel.elevation_mm),y1=panel.elevation_mm+panel.height;
        if(y1-y0<24)throw Error('Для крепления планки фальшфасада недостаточно места.');
        const [source_file,source_sha256]=fittings.confirmat;
        for(const y of [y0+6,y1-6])out.push({name:'Конфирмат 7×50 · '+panel.name,joint_part:'confirmat',
          host_blank_id:side.item_id,joined_panel_id:panel.item_id,source_file,source_sha256,
          position:{...worldPoint({x,z:at.z},angle),y},rotation:(angle+(sign>0?180:0))%360,elastic_resize:false});
        for(const y of [panel.elevation_mm+10,y1-10])out.push({name:'Шуруп AKS 5×30 · '+face.name,article:'12867',aks_kind:'face',
          host_blank_id:panel.item_id,joined_panel_id:face.item_id,source_file:source.file,source_sha256:source.sha,
          position:{...worldPoint({x:x-sign*75,z:at.z-panel.depth/2},angle),y},rotation:angle,elastic_resize:false});
      }
      return out;
    }
    const turn=meta?.spec.workshop?.cornerFinish==='vmud';
    if((turn||meta?.spec.kitchenModel==='base-corner'&&meta.spec.kitchenStandard>=6)&&panel.item_id===meta.group_id+':corner-strip-edge-body'){
      const face=find(meta.group_id+':corner-strip-edge-face');
      if(!face)return [];
      const angle=panel.rotation||0,backAt=localPoint(panel,angle),faceAt=localPoint(face,angle);
      const delta=faceAt.x-backAt.x,sign=Math.sign(delta);
      if(face.rotation!==panel.rotation||panel.width!==18||face.width!==18||Math.abs(Math.abs(delta)-18)>.01||
         Math.abs(faceAt.z-backAt.z)>.01||panel.depth!==face.depth||(turn?Math.abs(panel.height+panel.elevation_mm-face.height-face.elevation_mm)>.01:panel.height!==face.height||panel.elevation_mm!==face.elevation_mm))return [];
      const entry=worldPoint({x:backAt.x-sign*panel.width/2,z:backAt.z},angle);
      const inset=Math.min(100,panel.height/4),source=aks.joints.face;
      for(const level of [inset,panel.height/2,panel.height-inset]){
        out.push({name:'Шуруп AKS 5×30 · двойная бленда',article:'12867',aks_kind:'face',
          source_file:source.file,source_sha256:source.sha,host_blank_id:panel.item_id,joined_panel_id:face.item_id,
          rotation:(angle+(sign>0?270:90))%360,position:{...entry,y:panel.elevation_mm+level},elastic_resize:false});
      }
      return out;
    }
    if((turn||meta?.spec.kitchenModel==='base-corner'&&meta.spec.kitchenStandard>=3)&&panel.item_id===meta.group_id+':corner-blind'){
      // The fixed shield overlays the front edge of the side at the blind end.
      // The other outer side borders the moving door and has no bearing here.
      const angle=panel.rotation||0,face=localPoint(panel,angle);
      for(const side of ['left','right']){
        const upright=find(meta.group_id+':'+side);
        if(!upright||upright.rotation!==panel.rotation)continue;
        const at=localPoint(upright,angle),jointZ=face.z-panel.depth/2;
        if(Math.abs(at.x-face.x)+upright.width/2>panel.width/2+.01||Math.abs(at.z+upright.depth/2-jointZ)>.01)continue;
        const bottom=Math.max(panel.elevation_mm,upright.elevation_mm),top=Math.min(panel.elevation_mm+panel.height,upright.elevation_mm+upright.height);
        const inset=Math.min(100,(top-bottom)/4);
        const [source_file,source_sha256]=fittings.confirmat;
        for(const y of [bottom+inset,top-inset]){
          out.push({name:'Конфирмат 7×50 · '+panel.name,joint_part:'confirmat',host_blank_id:panel.item_id,joined_panel_id:upright.item_id,
            source_file,source_sha256,rotation:(angle+270)%360,position:{...worldPoint({x:at.x,z:jointZ},angle),y},elastic_resize:false});
        }
      }
      return out;
    }
    if((meta?.spec.kitchenModel==='base-sink'||meta?.spec.kitchenModel==='base-corner'&&meta.spec.workshop?.sink)&&panel.blank_axis==='back'&&panel.item_id.startsWith(meta.group_id+':rail-')){
      const angle=panel.rotation??0,centre=localPoint(panel,angle);
      for(const side of ['left','right']){
        const host=find(meta.group_id+':'+side);
        if(!host){if(requireSides)throw Error('Отсутствует боковина шкафа под мойку.');continue;}
        const point=worldPoint({x:centre.x+(side==='left'?-1:1)*panel.width/2,z:centre.z},angle);
        const method=endMethod(meta.spec,meta.spec.joints?.top??'confirmat',side);
        const single=meta.spec.kitchenModel!=='base-corner'||panel.item_id===meta.group_id+':rail-front';
        for(const row of makeRows(method,panel.height,20,null,true,single)){
          const [source_file,source_sha256]=fittings[row.kind];
          out.push({name:source_file.slice(0,-5)+' · '+panel.name,joint_part:row.kind,joined_panel_id:panel.item_id,host_blank_id:host.item_id,
            ...(usesCam(method)?{joint_back_face:true,joint_roll_deg:side==='left'?0:180}:{}),
            source_file,source_sha256,rotation:(angle+(side==='left'?0:180))%360,position:{...point,y:panel.elevation_mm+panel.height/2+row.z},elastic_resize:false});
        }
      }
      return out;
    }
    return null;
}

import {deskHutchComponent} from './desk-layout.mjs';
// Vertical post meets the inner strip at its front end. Use the same
// 18 mm cam and 8×35 dowel family as the workshop's side returns.
export function kitchenPostRows(post){
 if(post.kitchen_trim?.component!=='post'||post.width!==18)return [];
 const inset=trimJoint.symmetric_end_inset_mm,span=post.height-2*inset;
 const count=trimJoint.pairs_by_clear_span.find(([limit])=>span<=limit)?.[1]??(1+Math.ceil(span/600));
 const rows=[];
 for(let i=0;i<count;i++){
  const y=count===1?Math.round(post.height/2)-16:Math.round((inset+i*span/(count-1))*10)/10;
  rows.push({kind:'cam',y},{kind:'dowel',y:y+(y<=post.height/2?32:-32)});
 }
 return rows;
}
function kitchenPostJoints(post,byId){
 const rows=kitchenPostRows(post);
 if(!rows.length)return [];
 const liner=byId.get(post.item_id.replace(/:kitchen-post$/,':kitchen-liner'));
 const angle=post.rotation||0,at=localPoint(post,angle),right=post.kitchen_trim.side==='right';
 const z=at.z+post.depth/2;
 if(!liner||liner.kitchen_trim?.component!=='liner'||liner.depth!==18||liner.rotation!==post.rotation||
    liner.elevation_mm!==post.elevation_mm||liner.height!==post.height||
    Math.abs(localPoint(liner,angle).z-liner.depth/2-z)>.01||
    Math.abs(localPoint(liner,angle).x-at.x)+post.width/2>liner.width/2+.01)
  throw Error(post.name+' · проверьте примыкание стойки к внутренней планке.');
 const point=worldPoint({x:at.x,z},angle);
 return rows.map(({kind,y})=>{
  const [source_file,source_sha256]=fittings[kind];
  return {name:source_file.slice(0,-5)+' · '+post.name,joint_part:kind,joint_back_face:true,
   joint_roll_deg:right?180:0,joined_panel_id:post.item_id,host_blank_id:liner.item_id,source_file,source_sha256,
   rotation:(angle+(right?90:270))%360,position:{...point,y:post.elevation_mm+y},elastic_resize:false};
 });
}

export function horizontalRows(panel,host,side,items){
 if(ductJointPanel(panel))return [];
 const spec=panel.assistant_carcass?.spec,shelf=fixedShelfScheme(panel);
 if(shelf)return installedShelfRows(panel,host,shelf,side,items);
 if(!spec?.joints||!panel.blank_binding||panel.blank_axis!=='horizontal')return [];
 const raw=panel.item_id.slice(panel.assistant_carcass.group_id.length+1);
 const key=spec.surround?.upper?.sharedSides?raw.replace(/^mezz-(top|bottom)$/,'$1'):raw,rail=key==='rail-front'||key==='rail-rear';
 if(!rail&&key!=='top'&&key!=='bottom')return [];
 const method=endMethod(spec,spec.joints[rail?'top':key],side);
 if(rail)return makeRows(method,panel.depth,20,null,true);
 return jointRows(method,panel.depth,false,spec.workshop?.cornerFinish==='vmud',false,spec.assembly);
}

export function nativeCarcassJoints(items,{checkOpposing=true}={}) {
  items=items.map(deskHutchComponent);
  const byId=new Map(items.map(it=>[it.item_id,it])),out=[];
  for (const panel of items) {
    const meta=panel.assistant_carcass;
    if(ductJointPanel(panel))continue;
    const fasteners=cornerPanelJoints(panel,id=>byId.get(id));
    if(fasteners){out.push(...fasteners);continue;}
    const shelfScheme=fixedShelfScheme(panel);
    if (!shelfScheme && !meta?.spec.joints) continue;
    const rail=['base-swing','base-vitrine','base-drawer-unit','base-corner','base-cargo','base-geo','base-basket'].includes(meta?.spec.kitchenModel)&&['rail-front','rail-rear'].some(key=>panel.item_id===meta.group_id+':'+key);
    const shared=meta?.spec.surround?.upper?.sharedSides&&/:mezz-(bottom|top)$/.test(panel.item_id);
    const level=rail?'top':['top','bottom'].find(key=>panel.item_id===meta?.group_id+(shared?':mezz-':':')+key);
    if (!shelfScheme && (!level||!shared&&meta.spec[level+'Fit']==='overlay')) continue;
    const scheme=shelfScheme || meta.spec.joints[level];
    if (scheme==='none') continue;
    const stock=blankStockThickness(panel);
    if(shelfScheme){
      const shallow=meta?.spec.kitchenModel==='base-swing'&&meta.spec.depth<200;
      if(![16,18,25].includes(stock) || panel.depth<(scheme==='cam_dowel'?minimumDividerCamDepth(meta?.spec):shallow?112:152))throw Error(panel.name+' · проверьте толщину и глубину полки.');
    }else if(!rail)validateJoints({...meta.spec,thickness:stock},panel.depth);
    const binding=panel.blank_binding, angle=panel.rotation||0;
    const centre=localPoint(panel,angle);
    for (const side of ['left','right']) {
      const asymmetric=level==='bottom'&&meta.spec.workshop?.cornerFinish==='vmud'&&!meta.spec.backMount&&!meta.spec.backThickness;
      if(asymmetric&&side===meta.spec.front.swing)continue;
      const wallEdge=level&&meta?.spec.builtIn;
      if(wallEdge&&wallEdge.omit.includes(side))continue;
      const host=byId.get(asymmetric||wallEdge?meta.group_id+':'+side:binding?.[side+'_id']), sign=side==='left'?-1:1;
      const face=centre.x+sign*panel.width/2;
      if (!host || host.blank_axis!=='side' || ![16,18,25].includes(blankStockThickness(host)) || host.rotation!==panel.rotation ||
          (binding?.['gap_'+side+'_mm']||0)!==0 ||
          Math.abs(localPoint(host,angle).x-sign*host.width/2-face)>0.01 ||
          (binding?.gola_flush?shelfBearing(panel,host).rear>-panel.depth/2+.01:Math.abs(centre.z-localPoint(host,angle).z)+panel.depth/2>host.depth/2+.01) ||
          panel.elevation_mm<host.elevation_mm || panel.elevation_mm+panel.height>host.elevation_mm+host.height)
        throw Error(panel.name+' · проверьте толщину и привязку боковин.');
      function place(kind,z) {
        const point=worldPoint({x:face,z},angle);
        const adapt16=kind==='confirmat'&&host.width===16&&meta?.spec.kitchenKB?.sku==='KB 94';
        const [source_file,source_sha256]=(kind==='confirmat'&&!adapt16&&shelfConfirmats[host.width])||fittings[kind];
        const offset=panel.blank_lamination?(level==='top'?9:panel.height-9):kind==='confirmat'||kind==='dowel'&&endMethod(meta?.spec,scheme,side)==='confirmat_dowel'?panel.height/2:9;
        out.push({name:source_file.slice(0,-5)+' · '+panel.name,joint_part:kind,joined_panel_id:panel.item_id,
          host_blank_id:host.item_id,...(adapt16?{joint_side_mm:16}:{}),source_file,source_sha256,rotation:(angle+(side==='left'?0:180))%360,
          position:{x:point.x,y:panel.elevation_mm+offset,z:point.z},elastic_resize:false});
      }
      const rows=asymmetric?jointRows(endMethod(meta.spec,scheme,side),panel.depth,false,true,false,meta.spec.assembly):
        horizontalRows(panel,host,side,items);
      for(const row of rows)place(row.kind,centre.z+row.z);
    }
  }
  if(checkOpposing)checkOpposingJoints(out,items);
  for(const joint of ductJoints(items)){
    if(joint.joint_part==='magnet'){out.push(joint);continue;}
    const stock=blankStockThickness(byId.get(joint.host_blank_id));
    const [source_file,source_sha256]=joint.joint_part==='cam'?fittings.cam:shelfConfirmats[stock]??fittings.confirmat;
    out.push({...joint,source_file,source_sha256});
  }
  for(const it of items)out.push(...dividerJoints(it,byId),...nativeBackJoints(it,byId),...kitchenPostJoints(it,byId));
  out.push(...returnJoints(items,out,fittings,shelfConfirmats));
  return out;
}
// The dryer is drilled from the opposite side of the common post.
// Work in the same local datum as the native fittings, even on rotated walls.
function dryerSeats(items){
 const seats=new Map();
 for(const post of items){
  const g=post.assistant_carcass,d=g?.spec.kitchenDryer;
  if(!d?.side||(!d.lift&&d.setback==null)||post.item_id!==g.group_id+':niche-0-0-divider')continue;
  const left=items.find(i=>i.item_id===g.group_id+':left');
  if(!left)continue;
  const front=localPoint(left,left.rotation).z+left.depth/2;
  const {holes}=dryerLayout(g.spec);
  seats.set(post.item_id,holes.map(h=>({y:left.elevation_mm+h.y,z:front-h.fromFront,r:h.diameter/2,depth:h.depth})));
 }
 return seats;
}
function checkOpposingJoints(out,items){
  const rack=dryerSeats(items);
  function checkRack(part,radius,depth){
    const hits=rack.get(part.host_blank_id);
    if(!hits)return;
    const z=localPoint(part.position,items.find(i=>i.item_id===part.host_blank_id).rotation).z;
    for(const h of hits)if(h.depth+depth>=18&&Math.hypot(part.position.y-h.y,z-h.z)<h.r+radius)
      throw Error('В стойке сушки встречаются отверстия комплекта и крепления боковой полки. Измените отступ или подъём сушки.');
  }
  for(const part of out)checkRack(part,4,part.joint_part==='confirmat'?18:13);
  // On a shared divider the two drilling patterns enter from opposite faces.
  const seats=new Map();
  for(const part of out){
    const list=seats.get(part.host_blank_id)??[];
    list.push(part);seats.set(part.host_blank_id,list);
  }
  function check(a,b,radius){
    if(a.rotation!==b.rotation && Math.hypot(a.position.y-b.position.y,
       localPoint(a.position,a.rotation).z-localPoint(b.position,a.rotation).z)<4+radius){
      const shift=Math.ceil(4+radius-Math.abs(a.position.y-b.position.y));
      const error=Error('Встречная присадка в общей перегородке. Разнесите оси по высоте ещё на '+shift+' мм или смените крепление соседней секции.');
      error.drillConflict={id:a.host_blank_id,panels:[a.joined_panel_id,b.joined_panel_id],
        y:a.position.y,otherY:b.position.y,distance:4+radius};
      throw error;
    }
  }
  for(const list of seats.values())for(let i=0;i<list.length;i++)for(const other of list.slice(i+1))check(list[i],other,4);
  for(const shelf of items){
    if(!shelf.blank_binding||fixedShelfScheme(shelf))continue;
    for(const mount of shelfSupportPlan(shelf,items).parts){
      const list=seats.get(mount.host);if(!list&&!rack.has(mount.host))continue;
      const q=worldPoint(mount,shelf.rotation);
      const pt={joined_panel_id:shelf.item_id,rotation:((shelf.rotation||0)+(mount.side==='left'?0:180))%360,
        position:{x:shelf.x+q.x,z:shelf.z+q.z,y:shelf.elevation_mm+mount.y}};
      checkRack({...pt,host_blank_id:mount.host},10,12);
      for(const a of list??[])check(a,pt,10);
    }
  }
}
