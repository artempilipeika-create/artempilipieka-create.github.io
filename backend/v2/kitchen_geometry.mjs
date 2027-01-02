import {ovenHeight,microHeight} from './cabinet_assets/planner/appliance-installation.mjs';
import {upperOvenFront} from './cabinet_assets/planner/kitchen-workshop.mjs';
import {routeIssue} from './cabinet_assets/planner/hood-route.mjs';
import {kitchenKBPlans} from './cabinet_assets/planner/kitchen-upper-kb.mjs';
// Server-side projection of the same pinned, elastic parts used by the planner and BAZIS export.
import {readFileSync} from 'node:fs';
import {sourceProduction, productionParts, kitchenRuns, kitchenLegs, elevation, rotateXZ} from './cabinet_assets/planner/furniture-core.mjs';
import {panelSegments, resolvedPanels, resolvedFinishError, panelNames} from './cabinet_assets/planner/wall-finishes.mjs';
import nativeBook from './estimate_data/kitchen_native.json' with {type:'json'};
import {fixturePlans} from './cabinet_assets/planner/worktop-fixtures.mjs';
import {boardProfileCuts, golaOutline, horizontalProfileCuts, gripShelfOutline, panelProfiles} from './cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {blankWorkshop, pinnedWorkshop} from './workshop_panel_geometry.mjs';
import {countertopContour, countertopSurfaces} from './cabinet_assets/planner/countertop-visuals.mjs';
import {albumGeometry,albumProfiles} from './cabinet_assets/planner/album-geometry.mjs';
import {doorHardware} from './cabinet_assets/planner/wardrobe-door-layout.mjs';
import {doorHinges,doorPush} from './cabinet_assets/planner/wardrobe-hinges.mjs';
import {feetCatalogue,panelFeet} from './cabinet_assets/planner/wardrobe-feet.mjs';
import {fitSavedCornerPlinths} from './cabinet_assets/planner/wardrobe-plinth-runs.mjs';
import {corniceConflict,corniceOutline,kitchenUpperAccessoryPlans} from './cabinet_assets/planner/kitchen-top-trims.mjs';

const round = value => Math.round(value * 1e5) / 1e5;
// BAZIS readback confirms four clipped 1 mm tapes on this straight donor,
// including its rectangular depth-adjusted workshop variants.
const STRAIGHT_38_WORKTOP_SHA = 'fea514f1f7c608a2e81ddaf4d5c473451ec0f341b463c4479fb40d7f7b0b3c8f';
function pathLength(points) {
  return points.slice(1).reduce((sum, point, i) => sum + Math.hypot(...point.map((n, j) => n - points[i][j])), 0);
}
function milledContourLength(points) {
  const bounds=[0,1].map(axis=>{
    const values=points.map(point=>point[axis]);
    return [Math.min(...values),Math.max(...values)];
  });
  // The bounding blank's four outside lines are already charged as straight saw cuts.
  return points.reduce((total,u,i)=>{
    const v=points[(i+1)%points.length];
    const onOutside=bounds.some((ends,axis)=>ends.some(edge=>Math.abs(u[axis]-edge)<.01 && Math.abs(v[axis]-edge)<.01));
    return onOutside?total:total+pathLength([u,v]);
  },0);
}
function seatLength(parts) {
  return parts.filter(part => part.edge === -1).reduce((n, part) => {
    if (part.arc) return n + 10 * Math.asin(Math.min(1,Math.hypot(part.arc[0]-part.arc[4],part.arc[1]-part.arc[5])/10));
    return n + pathLength([part.line.slice(0,2),part.line.slice(2,4)]);
  },0);
}
function ownerDrawer(part, drawers) {
  if (part.drawer_index) return part.drawer_index;
  const match = /^(?:drawer-(?:front-)?(\d+)(?:-|$)|front-(\d+)$)/.exec(part.key);
  if (match && (part.role !== 'front' || part.facade?.kind === 'drawer')) return Number(match[1] || match[2]);
  if (drawers === 1 && (part.role === 'drawer' || part.key.startsWith('drawer-') || part.facade?.kind === 'drawer')) return 1;
  return null;
}
function panelEdges(p, native) {
  const a = p.orientation;
  const edge = (span, thick=1, clip=true) => ({span,thick,clip});
  if (p.source_edges?.length && native?.front_vertices) {
    const verts=p.native_polygon?.front || native.front_vertices;
    return p.source_edges.map(e=>{
      const i=e.Elem, j=(i+1)%verts.length, points=[verts[i],verts[j]];
      if (!points.every(Boolean)) return null;
      if (p.native_polygon?.front.length>4) return {mm:round(pathLength(points)),thick:e.Thick,clip:false};
      const axis=['x','y','z'].find((_,k)=>Math.abs(points[0][k]-points[1][k])>.01);
      const span=axis===a.length_axis?'length':'width';
      const across='xyz'.indexOf(span==='length'?a.width_axis:a.length_axis);
      const minimum=Math.min(...verts.map(point=>point[across]));
      return {...edge(span,e.Thick,Boolean(e.Clip)),side:Math.abs(points[0][across]-minimum)<.01?0:1,article:e.Sign};
    }).filter(Boolean);
  }
  if (Array.isArray(p.source_edges)) {
    // The native rectangular contour runs in the panel's local X/Y axes.
    return p.source_edges.map(e=>({...edge(e.Elem%2===0?'length':'width',e.Thick,Boolean(e.Clip)),side:Math.floor(e.Elem/2),article:e.Sign}));
  }
  if (p.thickness<=4 || p.optical_material || p.role==='counter') return [];
  // Where a legacy donor has no recorded edging, use the shop's panel rules.
  const along=axis=>axis===a.length_axis?'length':'width';
  if (p.role==='front' || p.role==='plinth' || p.role==='shelf' && !p.fixed)
    return ['length','length','width','width'].map(s=>edge(s,p.role==='front'?2:1));
  if (p.role==='drawer' || p.back_type==='drawer_bottom') {
    if (a.thickness_axis==='y') return []; // Captured metal-system bottom or HDF.
    return [edge(along(a.thickness_axis==='x'?'z':'x'))];
  }
  if (p.role==='shelf' || p.role==='body') {
    const side=a.thickness_axis==='x';
    const axes=[side?'y':'x'];
    if(p.panel_machining?.some(op=>['groove','rabbet'].includes(op.kind)))axes.push(side?'y':'x');
    if(p.key==='bottom' && p.size.x===p.moduleWidth && !side)axes.push('z','z');
    return axes.filter(axis=>axis!==a.thickness_axis).map(axis=>edge(along(axis)));
  }
  return [];
}
function summarizePanel(p,native,drawer,drawings=false,profileSource=false) {
  const cuts=[];
  for(const cut of p.machining||[]){
    const length=cut.length_mm ?? (cut.trajectory?.length ? pathLength(cut.trajectory) : null);
    cuts.push({key:'mill16to18',name:cut.kind==='led_groove'?'Паз под подсветку':'Фрезеровка паза',mm:length==null?null:round(length)});
  }
  for(const cut of p.panel_machining||[]) {
    const span=cut.edge.startsWith('x')?(p.machining_axis==='side'?p.size.y:p.size.x):p.size.z;
    cuts.push({key:'mill16to18',name:cut.kind==='rabbet'?'Выборка четверти':'Фрезеровка паза',mm:round(span-(cut.start||0)-(cut.end||0))});
  }
  let contour=p.contour_yz;
  if(!contour && p.native_polygon?.front?.length>4){
    const axes=[p.orientation.length_axis,p.orientation.width_axis].map(axis=>'xyz'.indexOf(axis));
    contour=p.native_polygon.front.map(point=>axes.map(axis=>point[axis]));
  }
  if(contour?.length>4){
    const mm=milledContourLength(contour);
    if(mm)cuts.push({key:'curveCut',name:'Вырез по контуру детали',mm:round(mm)});
  }
  for(const hole of p.native_polygon?.holes||[]){
    cuts.push({key:'curveCut',name:'Сквозной вырез по фрагменту БАЗИС',mm:round(pathLength([...hole.front,hole.front[0]]))});
  }
  return {id:p.part_id,name:p.name,role:p.role,drawer,length:round(p.length),width:round(p.width),thickness:round(p.thickness),
    variant:p.material?.variant_id,materialName:p.material?.name,glass:p.optical_material==='glass',
    edges:panelEdges(p,native),cuts,...(drawings?{drawing:{
      key:p.key,axis:p.machining_axis,orientation:p.orientation,position:p.position,size:p.size,visualVariant:p.visual_variant_id,
      operations:p.panel_machining||[],nativeOperations:p.native_cuts||p.machining||[],contour:contour||[],
      workshop:pinnedWorkshop(p,profileSource),nativePolygon:p.native_polygon||null,
    }}:{})};
}
function moduleGeometry(it,lookup,drawings) {
  const production=sourceProduction(it);
  if (!it.bazis_sha256 || !production || it.bazis_sha256!==production.source_sha256) return null;
  const parts=productionParts(it,{production},lookup);
  if(!parts?.length)return null;
  const v=production.wall_special||production.modern;
  const verified=nativeBook[it.bazis_sha256]?.edges || {};
  const profileSource=Boolean(production.gola||production.tall?.execution==='gola'||production.corner?.execution==='gola');
  const panels=parts.filter(p=>p.type==='panel' && p.optical_material!=='frame').map(p=>{
    const source=v?.panels?.find(s=>s.key===p.key);
    const panel=summarizePanel({...p,moduleWidth:it.width},source,ownerDrawer(p,it.drawers),drawings,profileSource);
    const recorded=verified[p.key] ?? (p.role==='shelf' && /^shelf-[1-9]/.test(p.key)?verified['shelf-1']:null);
    if(recorded){
      const seen={length:0,width:0};
      panel.edges=recorded.map(edge=>{
        if(!edge.span)return edge;
        const source=panel.edges.filter(n=>n.span===edge.span)[seen[edge.span]++];
        return source?.side==null?edge:{...edge,side:source.side,article:source.article};
      });
      // A newly selected groove exposes the rear edge of the supporting panel.
      if(p.panel_machining?.length){
        const axis=p.machining_axis==='side'?'y':'x',span=p.orientation.length_axis===axis?'length':'width';
        if(panel.edges.filter(e=>e.span===span).length<2)
          panel.edges=[...panel.edges,{span,thick:1,clip:true}];
      }
    }else if(!Array.isArray(p.source_edges) && p.thickness>4 && !p.optical_material){
      panel.edgeReview=true;
    }
    if(p.edge_plan){
      const {length_axis,width_axis}=p.orientation,{sides,replace,thickness}=p.edge_plan;
      const edges=replace?[]:panel.edges.slice();
      for(const [axis,sign] of sides){
        if(axis!==length_axis&&axis!==width_axis)continue;
        const span=axis===width_axis?'length':'width',side=sign==='+'?1:0;
        if(!edges.some(edge=>edge.span===span&&edge.side===side))
          edges.push({span,side,thick:thickness,clip:true});
      }
      panel.edges=edges;
      if(replace)panel.edgeReview=false;
    }
    return panel;
  });
  return {panels,guideDepth:globalThis.MF_KITCHEN_FILLINGS.drawerDepth(it)};
}
import {caseSchedule} from './cabinet_assets/planner/blum-case.mjs';
function geometry(scene) {
  const {items,room}=scene, lookup=id=>scene.materialIdentities?.[id] || null;
  const modules={}, extraPanels=[],operations=[],issues=[],legacyPanels={},blankDrawings={},pushMounts={};
  const projectEdging=scene.kitchenParameters?.edging;
  const memberEdging=new Map(items.map(it=>[it.item_id,it.edging??it.assistant_carcass?.spec?.edging??projectEdging]));
  // Each shared physical panel gets one adhesive, even when it spans several modules.
  function sharedEdging(members){
    const choices=members.map(id=>memberEdging.get(id));
    return choices.every(v=>v?.adhesive===choices[0]?.adhesive)?choices[0]:projectEdging;
  }
  for (const it of items) {
    if(it.module_type==='blank') {
      const spec=it.assistant_carcass?.spec;
      if(spec && it.blank_axis==='front'){
        const key=it.item_id.slice(it.assistant_carcass.group_id.length+1);
        const push=key.startsWith('mezz-door-')?spec.surround?.upper?.push:spec.front?.hinges?.[key]?.push;
        if(push?.article){
          try{
            const body=doorPush(it,items).find(part=>part.push_part==='body' && part.article===push.article);
            if(body)pushMounts[it.item_id]={article:body.article,install:body.push_install};
          }catch(error){
            issues.push(it.name+' · '+error.message);
          }
        }
      }
      if(scene.includeDrawings){
        try { blankDrawings[it.item_id]=blankWorkshop(it,items); }
        catch(error) { issues.push(it.name+': '+error.message); }
      }
      if(it.assistant_carcass?.spec.front && ['side','horizontal'].includes(it.blank_axis)){
        const side=it.blank_axis==='side',cuts=side?boardProfileCuts(it,items):horizontalProfileCuts(it,items);
        if(cuts.length){
          const outline=side?golaOutline(it.depth,it.height,cuts):gripShelfOutline(it.depth,it.width,cuts);
          const mm=round(seatLength(outline));
          if(mm)operations.push({item:it.item_id,key:'curveCut',name:'Вырез под профиль Gola',mm});
        }
      }
      continue;
    }
    try {modules[it.item_id]=it.blum_case?caseSchedule(it):moduleGeometry(it,lookup,scene.includeDrawings);}
    catch(e){if(it.blum_case)throw e;modules[it.item_id]=null;}
    const edging=memberEdging.get(it.item_id);
    if(edging)for(const panel of modules[it.item_id]?.panels??[])panel.edging=edging;
    if(scene.includeLegacy&&!modules[it.item_id]&&!it.bazis_sha256&&!it.bazis_file)
      legacyPanels[it.item_id]=globalThis.MF_FURNITURE_CORE.legacyCutParts(it);
  }
  const runs=kitchenRuns(items,room,lookup);
  const surfaces=scene.includeProductionViews?countertopSurfaces(runs):null;
  // Match physical fragments in the BAZIS export, including split-depth tops.
  const worktopMarks=new Map();
  if(scene.includeDrawings){
    globalThis.MF_COUNTERTOPS.nativeItems(runs).forEach((row,index)=>{
      for(const id of row.construction.countertop.parts)worktopMarks.set(id,'СТ'+(index+1));
    });
    let count=new Set(worktopMarks.values()).size;
    for(const top of globalThis.MF_COUNTERTOPS.assemblies(runs))if(!top.native_supported){
      for(const id of top.parts)worktopMarks.set(id,'СТ'+(++count));
    }
  }
  const tapedWorktops=new Set(globalThis.MF_COUNTERTOPS.assemblies(runs).flatMap(top=>
    top.native_supported&&top.shape==='straight'&&top.source?.source_sha256===STRAIGHT_38_WORKTOP_SHA?top.parts:[]));
  for(const run of runs){
    for(const p of run.parts.filter(p=>p.role==='counter')){
      const panel=summarizePanel(p,null,null,scene.includeDrawings);
      panel.edging=sharedEdging(p.module_ids??run.members);
      const members=p.module_ids??run.members;
      if(members.length && members.every(id=>items.some(it=>it.item_id===id && it.assistant_carcass?.spec.kitchenModel)))
        panel.worktopMembers=members;
      if(worktopMarks.has(p.part_id))panel.display_mark=worktopMarks.get(p.part_id);
      if(tapedWorktops.has(p.part_id)){
        panel.edges=['length','width'].flatMap(span=>[0,1].map(side=>({span,side,thick:1,clip:true})));
        if(panel.drawing)panel.drawing.orientation={length_axis:'x',width_axis:'z',thickness_axis:'y'};
      }
      if(surfaces)Object.assign(panel.drawing,{frame:{position:run.position,rotation:run.rotation},
        worktopContour:countertopContour(p),euroBores:p.euro_bores||[],joints:surfaces.get(p)?.joints||[]});
      extraPanels.push(panel);
    }
    for(const op of run.countertop_operations||[])operations.push({key:op.key,name:op.label,qty:op.quantity,unit:'шт.',...(op.tie?{tie:op.tie}:{})});
  }
  let plinthCount=items.filter(it=>new Set(it.blank_plinth_run||[]).size>1).length;
  for(const plan of globalThis.MF_ACCESSORIES.plans(scene,lookup)){
    const mark='Ц'+(++plinthCount);
    if(plan.error)issues.push(plan.error);
    else for(const p of plan.parts){
      const panel=summarizePanel({...p,role:'plinth',key:p.key||'plinth'},null,null,scene.includeDrawings);
      panel.edging=sharedEdging(plan.members);
      if(scene.includeDrawings)panel.display_mark=mark;
      if(scene.includeProductionViews)panel.drawing.frame={position:plan.position,rotation:plan.rotation};
      extraPanels.push(panel);
    }
  }
  const upperKB=kitchenKBPlans(items).map(({item,kb,fit,members,falseBottom})=>{
    const host=falseBottom?members[0]+':bottom':item.item_id;
    const r=fit.layout;
    if(!falseBottom&&blankDrawings[host])blankDrawings[host].kbGroove=fit.groove;
    return {sku:r.sku,color:r.shade,span:r.cut,thickness:r.panel.thickness,depth:r.panel.finished,
      host,light:!!kb.light,mount:kb.mount,board:item.item_id,note:fit.note};
  });
  const topPlans=kitchenUpperAccessoryPlans(items,room,scene.kitchenParameters);
  const conflict=corniceConflict(topPlans);
  if(conflict)issues.push(conflict);
  for(const {item,ends,members,fit} of topPlans){
    const {item_id:id,name,blank_axis:axis,blank_length_mm:length,blank_width_mm:width,blank_thickness_mm:thickness}=item;
    if(item.elevation_mm+item.height>room.height){issues.push(name+' выше потолка. Проверьте высоту и положение шкафа.');continue;}
    const outline=ends&&(ends.left||ends.right)?corniceOutline(width,length,ends):[];
    const cuts=outline.length?[{key:'curveCut',name:'Запил 45°',mm:round(Math.SQRT2*width*(Number(Boolean(ends.left))+Number(Boolean(ends.right))))}]:[];
    const edges=[...item.blank_edge_code].flatMap((bit,i)=>bit==='1'?[{span:i<2?'length':'width',side:i%2,clip:true,thick:item.blank_edge_thickness_mm}]:[]);
    const drawing={key:id,axis,size:{x:item.width,y:item.height,z:item.depth},
      position:{x:item.x,y:item.elevation_mm+item.height/2,z:item.z},rotation:item.rotation,
      operations:item.blank_machining??[],...(fit?{kbGroove:fit.groove}:{}),workshop:{axis,width,length,outline,through:[]}};
    extraPanels.push({id,name,role:id.includes(':mezz-')?'mezzanine':'trim',length,width,thickness,variant:item.body_variant_id,edges,cuts,
      edging:item.edging??sharedEdging(members??[]),productionNote:item.production_note,...(scene.includeDrawings||scene.includeProductionViews?{drawing}:{})});
  }
  const ventIssue=routeIssue(items,room);
  if(ventIssue)issues.push(ventIssue);
  const fixtures=fixturePlans(items,room,runs);
  for(const f of fixtures){
    if(f.error)issues.push(f.error);
    else operations.push({key:f.kind+'-worktop-cutout',
      name:'Вырез в столешнице под '+(f.kind==='sink'?'мойку':'варочную панель'),item:f.itemId,qty:1,unit:'шт.'});
  }
  for(const p of resolvedPanels(scene)){
    const err=resolvedFinishError(p,room);
    if(err){issues.push(err);continue;}
    for(const [i,s] of panelSegments(p,room).entries()){
      const panel={id:p.id+':'+i,name:panelNames[p.kind],role:p.kind,variant:p.material_id,
        length:s.length,width:s.height,thickness:p.thickness,edges:[],cuts:[]};
      if(scene.includeProductionViews)panel.drawing={key:p.kind,axis:'front',
        size:{x:s.length,y:s.height,z:p.thickness},
        position:{x:s.x+s.u.x*s.length/2+s.n.x*p.thickness/2,y:s.bottom+s.height/2,
          z:s.z+s.u.z*s.length/2+s.n.z*p.thickness/2},rotation:Math.atan2(s.u.z,s.u.x)*180/Math.PI};
      extraPanels.push(panel);
    }
  }
  const technical=scene.includeProductionViews?productionViews(items,room,fixtures):null;
  const moduleLayout=scene.includeDrawings||scene.includeModuleLayout?globalThis.MF_FURNITURE_CORE.assemblyModuleLayout(items)
    .map(({id,tier})=>({id,tier})):null;
  return {modules,extraPanels,operations,issues,legacyPanels,...(upperKB.length?{upperKB}:{}),...(Object.keys(pushMounts).length?{pushMounts}:{}),...(moduleLayout?{moduleLayout}:{}),
    ...(scene.includeDrawings?{blankDrawings}:{}),
    ...(technical?{technical}:{})};
}

function assistantAppliance(item,byId){
  const {group_id:id,spec,position}=item.assistant_carcass;
  const key=item.item_id.slice(id.length+1),model=spec.kitchenModel;
  if(key==='dishwasher-face'&&model==='base-dishwasher'){
    const level=item.elevation_mm-2;
    return [{name:'Посудомойка',item:item.item_id,y:level,width:spec.width,height:spec.height,depth:spec.depth,
      x:position.x,z:position.z,rotation:item.rotation,front:false}];
  }
  if(key!=='bottom'||!['base-oven','tall-appliance','tall-fridge'].includes(model))return [];
  const panel=key=>byId.get(id+':'+key);
  const span={item:item.item_id,width:spec.width-2*spec.thickness,depth:spec.depth,x:position.x,z:position.z,rotation:item.rotation};
  if(model==='tall-fridge'){
    const roof=panel('top'),y=item.elevation_mm+item.height;
    return roof?.elevation_mm>y?[{...span,name:'Холодильник',y,height:roof.elevation_mm-y,front:false}]:[];
  }
  // For a top drawer, oven-support is above the appliance.
  const slots=[[upperOvenFront(spec)?'bottom':'oven-support','Духовка',ovenHeight(spec)],
    ['micro-support','СВЧ',microHeight(spec)]];
  return slots.flatMap(([key,name,height])=>{
    const support=panel(key);
    return support?[{...span,name,y:support.elevation_mm+support.height,height,front:true}]:[];
  });
}

function productionViews(items,room,fixtures){
  const levels=Object.fromEntries(items.map(item=>[item.item_id,elevation(item,room)]));
  const byId=new Map(items.map(item=>[item.item_id,item]));
  const hinges=[],feet=[],profiles=[],niches=[],drawingNotes=[];
  for(const item of items){
    if(item.module_type==='blank'&&item.blank_axis==='front'&&item.assistant_carcass){
      try{
        for(const hinge of doorHinges(item,items))hinges.push({item:item.item_id,y:hinge.position.y,
          side:hinge.door_side,article:hinge.article,name:hinge.name?.split(' · ')[0]??null});
      }catch(error){drawingNotes.push({item:item.item_id,message:error.message});}
    }
    if(item.module_type==='blank'&&item.assistant_carcass?.spec.feet){
      const fitting=feetCatalogue.find(f=>f.article===item.assistant_carcass.spec.feet.article);
      if(fitting){
        for(const foot of panelFeet(item,items)){
          const offset=rotateXZ(foot.x,foot.z,item.rotation||0);
          feet.push({item:item.item_id,height:fitting.height,absolute:true,
            position:{x:item.x+offset.x,y:levels[item.item_id]-fitting.height/2,z:item.z+offset.z}});
        }
      }
    }else if(item.module_type!=='blank'){
      for(const foot of kitchenLegs(item)||[])feet.push({item:item.item_id,height:foot.height,position:foot.position});
    }
    if(item.module_type==='blank'&&item.assistant_carcass){
      for(const run of panelProfiles(item,items)){
        const section=doorHardware[run.article].sectionYZ;
        const faces=[0,run.span].map((x,i)=>section.map(([y,z])=>{
          const mitre=run.mitre===(i?'right':'left')?(i?-1:1)*(26.8+z):0;
          const at=rotateXZ(run.x+x+mitre,run.z+z,item.rotation);
          return [item.x+at.x,levels[item.item_id]+run.y+y,item.z+at.z];
        }));
        profiles.push({item:item.item_id,article:run.article,name:'GOLA '+(run.kind==='S'?'C':run.kind),absolute:true,faces});
      }
      niches.push(...assistantAppliance(item,byId));
    }else if(item.module_type!=='blank'){
      const source=sourceProduction(item);
      for(const p of albumProfiles(item,source))
        profiles.push({item:item.item_id,article:p.article,name:p.name,
          faces:[p.x,p.x+p.length].map(x=>p.contour_yz.map(([y,z])=>[x,y,z]))});
    }
  }
  const shapes=Object.fromEntries(albumGeometry(items).map(row=>[row.item_id,row.shapes]));
  const equipment=fixtures.filter(f=>!f.error).map(f=>{
    const hood=f.hoodLayout, center=hood?rotateXZ(0,hood.z,f.rotation):null;
    return {kind:f.kind,item:f.itemId,x:f.x,y:f.y,z:f.z,width:f.width,depth:f.depth,rotation:f.rotation,
      finish:f.finish,faucet_finish:f.faucet_finish,
      hood:hood?{x:f.x+center.x,y:f.y+hood.y,z:f.z+center.z,width:hood.width,
        height:hood.height,depth:hood.depth}:null};
  });
  return {room,levels,hinges,feet,profiles,niches,drawingNotes,shapes,equipment};
}
function cornerPlinthFeet(items){
  fitSavedCornerPlinths(items);
  return items.filter(it=>it.assistant_carcass?.spec.kitchenModel==='base-corner'&&
    it.item_id===it.assistant_carcass.group_id+':bottom'&&
    panelFeet(it,items).some(foot=>foot.cornerPlinth)).map(it=>it.item_id);
}

import {msPlan} from './cabinet_assets/planner/modus-ms161.mjs';
import {areas as msAreas} from './cabinet_assets/planner/modus-pins.mjs';
const scene=JSON.parse(readFileSync(0,'utf8'));
import {partitionPlan,partitionBill} from './cabinet_assets/planner/modus-partition.mjs';
import {paPlan} from './cabinet_assets/planner/pa02-plan.mjs';
if(scene.blumCases){
  try{process.stdout.write(JSON.stringify(scene.blumCases.map(caseSchedule)))}
  catch(e){process.stdout.write(JSON.stringify({error:e.message}))}
}else if(scene.paCheck){
  let issue='';
  try{
    for(const it of scene.items.filter(i=>i.modus_pa02)){
      paPlan(it.width,it.height,it.depth,it.modus_pa02);
      issue=globalThis.MF_FURNITURE_CORE.placementError(it,scene.items,scene.room);
      if(issue)break;
    }
  }catch(err){issue=err.message}
  process.stdout.write(JSON.stringify(issue||''));
}else if(scene.racks){
  process.stdout.write(JSON.stringify(scene.racks.map(args=>paPlan(...args).bill)));
}else if(scene.partitions){
  process.stdout.write(JSON.stringify(scene.partitions.map(args=>partitionBill(partitionPlan(...args)))));
}else if(scene.modusKits){
  const bills=scene.modusKits.map(args=>{
    try{
      const plan=msPlan(...args);
      return {lines:plan.lines,areas:msAreas,cuts:plan.leaves.flatMap(l=>l.pieces.map(({w,h,t})=>[w,h,t])),
        doorHeight:plan.H,system:plan.system,divisions:plan.leaves.map(l=>l.dividers.length)};
    }catch(error){return {error:error.message}}
  });
  process.stdout.write(JSON.stringify(bills));
}else{
  process.stdout.write(JSON.stringify(scene.onlyCornerPlinthFeet?cornerPlinthFeet(scene.items):geometry(scene)));
}
