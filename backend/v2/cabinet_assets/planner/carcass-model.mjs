import {verticalFront,twLayout} from './kitchen-installed.mjs';
import {installPanels} from './wardrobe-custom-panel.mjs';
import {kbInset} from './kitchen-upper-kb.mjs';
import {sinkPlan} from './sink-drawer.mjs';
import {defaultDrawerBoard} from './drawer-board-defaults.mjs';
import {checkHanger,checkHangerSpace} from './cabinet-hangers.mjs';
import {installDuct} from './hood-case.mjs';
import {dryerLayout} from './wall-dryer.mjs';
import {vmud,isCornerBodyBoard,sceneCapacity,sinkDoorHingeOffset} from './kitchen-workshop.mjs?v=20261211-constructive-fixes';
import {edgeHandleSetback} from './kitchen-workshop.mjs';
import {basketLayout,lowerDryerLayout} from './kitchen-baskets.mjs';
import {endMount,fitAutomaticHinges,installedSide,depthBehindDoor,mountKey,leafDepth,productionFront,specialMass,foldExtension} from './wardrobe-hinge-layout.mjs';
import {applyLighting} from './wardrobe-lighting.mjs';
import {backPieces} from './wardrobe-back.mjs';
import {canMachine,checkBackMount,backPanel,backCut,backTrim,backSideTrim,rearClearance} from './panel-machining.mjs';
import {openingError} from './panel-openings.mjs';
import {aboveGola,installedOpenings} from './wardrobe-gola-shelves.mjs';
import {planFittings} from './wardrobe-fittings.mjs';
import {planRods,rodWarnings,checkUpperRodMachining} from './wardrobe-rods.mjs';
import {checkRodMounts} from './rod-mounts.mjs';
export {sectionWidths} from './wardrobe-layout.mjs';
import {columnSlots,sectionSpans} from './wardrobe-layout.mjs';
import {glueLayers} from './wardrobe-layout.mjs';
import {fittedPanelKey,panelDepthSpan} from './wardrobe-layout.mjs';
import {shelfSupportPlan} from './sekura.mjs';
import {blankEdgeCode} from './furniture-core.mjs';
import {drawerSections,buildDrawerBoards,drawerFit,frontProjection,spacerCuts,drawerFloorCut,drawerPanelFinish} from './wardrobe-drawers.mjs';
import {branchLayout,branchSlot,branchPost,branchShelf,branchShelfValue} from './wardrobe-layout.mjs';
import {GLUE_PARTS,gluedPanel,innerWidth,panelThickness,sectionWidths,nicheSlot,columnWidths,columnOpenings,localBaseShelf,openingBase,splitKey,dividerKey,drawerSupportKey,returnSide,bankSupportKey,postLayout} from './wardrobe-layout.mjs';
import {fitNicheBanks,nicheOpenings} from './wardrobe-niches.mjs';
import {doorHinges,doorPush,fitBoredPushShelves} from './wardrobe-hinges.mjs';
import {planLoftHardware} from './kitchen-loft-hardware.mjs';
import {shelfUndersides} from './shelf-levels.mjs';
import {fittedPull,trimFace,validateEdgePull} from './wardrobe-edge-pulls.mjs';
import {facadeLayout,hasFacadeProfiles,doorSide,usesProfileEdge,handlePlacement,drawerFacades,drawerFacadeKey,checkDrawerHandle} from './wardrobe-door-layout.mjs?v=20261211-constructive-fixes';
import {clearProfileShelves,verifyProfileSupports} from './wardrobe-door-hardware.mjs';
import {hingeLoad} from './wardrobe-fronts.mjs';
import {individualStock,checkFrameStock} from './wardrobe-layout.mjs';
import {minimumDividerCamDepth,nativeCarcassJoints} from './carcass-joints.mjs';
import {surroundLayout,surroundParts,surroundPart} from './wardrobe-surround.mjs';
import {blankItem,validateBlank,edgeMeters} from './blanks-model.mjs';
import {carcassEdgingCode,checkEdging,bandRule} from './edging.mjs';
import {worldPoint,resolveBlankBindings} from './blank-bindings.mjs';
import {deskHutchSpec} from './desk-layout.mjs';

// Exact master.u2 catalogue identity: ЛХДФ 3ММ Белый, 2800х2070 мм.
// Used only when adding new carcasses; saved/manual assignments stay unchanged.
import {footHeight,deferredFootLift,plinthPanel,plinthBoards,plinthRear,plinthReturns,floorSide,isToe,plinthMaterial} from './plinth-options.mjs';
import {choice,defaultShelf,designShelfGap,designShelfSetback,SHELF_SETBACK,shelfSideGap} from './shelf-choices.mjs';
export const CARCASS_BACK_MATERIAL_ID='fb7b270e-66ad-5411-affc-5717b1adf0d6';

// Construction families grounded in the user's Zhanna albums and native kitchen
// productionParts. These are rectangular recipes, not copies of shaped donors.
export const CARCASSES=Object.freeze([
  {id:'shelves',name:'Шкаф с полками',description:'Дно и крыша между стойками',w:600,h:2200,d:577,shelves:4,sections:1,back:true,top:'inset',bottom:'inset'},
  {id:'divided',name:'Шкаф с перегородкой',description:'Две секции с отдельными полками',w:1000,h:2200,d:577,shelves:3,sections:2,back:true,top:'inset',bottom:'inset'},
  {id:'wall',name:'Навесной корпус',description:'Дно и крыша между боковинами',w:600,h:720,d:317,shelves:1,sections:1,back:true,top:'inset',bottom:'inset'},
  {id:'base',name:'Нижний корпус',description:'Накладное дно · две горизонтальные царги',w:600,h:720,d:510,shelves:1,sections:1,back:true,top:'rails',bottom:'overlay'},
  {id:'sink',name:'Под мойку',description:'Накладное дно · три вертикальные царги',w:600,h:720,d:510,shelves:0,sections:1,back:false,top:'sink',bottom:'overlay'},
  {id:'cap',name:'Тумба с крышкой',description:'Накладная крыша · дно между стойками',w:600,h:250,d:350,shelves:0,sections:1,back:false,top:'overlay',bottom:'inset'}
]);

import {SLIDING_RESERVE} from './modus-ms161.mjs';
import {singleChoice} from './aventos-single.mjs';
import {hfChoice,hfLeaves} from './hf-top.mjs';
import {hkChoice} from './hk-top.mjs';
export function carcassSpec(input={}){
  const recipe=CARCASSES.find(r=>r.id===(input.recipe||'shelves'));
  if(!recipe)throw Error('Выберите конструкцию корпуса.');
  const s={recipe:recipe.id,width:recipe.w,height:recipe.h,depth:recipe.d,thickness:18,
    shelves:recipe.shelves,sections:recipe.sections,back:recipe.back,elevation:0,
    shelfSetback:designShelfSetback(input),shelfGap:designShelfGap(input),edgeThickness:1,edgePolicy:'front',...input};
  if(s.kitchenSingle)singleChoice(s);
  if(s.kitchenHF)hfChoice(s);
  if(s.kitchenHK)hkChoice(s);
  if(s.coupeMS161){
    if(s.front||s.desk||s.dresser||s.kitchenModel||!['shelves','divided'].includes(s.recipe))
      throw Error('Купе Modus устанавливается в шкаф без распашных фасадов.');
    if(s.depth<SLIDING_RESERVE+200)throw Error('Для купе нужна глубина корпуса от 300 мм.');
    if(s.drawerBanks?.some(b=>b&&b.kind!=='internal'))throw Error('За дверями купе можно поставить только внутренние шуфляды.');
    if(s.bottomFit==='none'&&(s.feet||s.elevation))throw Error('Без дна нижняя направляющая должна опираться на пол. Уберите опоры и подъём шкафа.');
  }
  fitAutomaticHinges(s);
  const sinkOffset=sinkDoorHingeOffset(s);
  if(s.front&&sinkOffset)s.front={...s.front,offset:sinkOffset};
  for(const [key,min,max,label] of [['width',s.kitchenModel==='base-cargo'?150:200,2400,'Ширина'],['height',s.kitchenModel==='wall-loft'?150:200,3000,'Высота'],['depth',s.kitchenModel==='base-swing'?138:200,1200,'Глубина'],
    ['thickness',10,40,'Толщина'],['shelves',0,10,'Количество полок'],['sections',1,4,'Количество секций'],
    ['elevation',0,5000,'Низ от пола'],['shelfSetback',0,100,'Отступ полки'],['shelfGap',0,10,'Зазор полки']])
    if(!Number.isInteger(s[key])||s[key]<min||s[key]>max)throw Error(label+': '+min+'–'+max+'.');
  checkEdging(s.edging);
  checkFrameStock(s);
  if(recipe.id==='sink'&&!s.edging)s.edgePolicy='all';
  if(![.4,.8,1,2,3].includes(s.edgeThickness)||!['front','all','none'].includes(s.edgePolicy))throw Error('Проверьте схему и толщину ПВХ.');
  if(typeof s.back!=='boolean')throw Error('Выберите вариант задней стенки.');
  if(s.gluedPanels!=null&&(!Array.isArray(s.gluedPanels)||s.gluedPanels.some(key=>!GLUE_PARTS.includes(key))||
     new Set(s.gluedPanels).size!==s.gluedPanels.length||s.gluedPanels.length&&(!((s.desk||s.dresser)&&s.thickness===18)||
     s.desk==='straight'&&s.gluedPanels.includes('bottom'))))throw Error('Проверьте детали для склейки ЛДСП 18 + 18 мм.');
  const attachedBack=s.recipe==='base'&&s.kitchenModel==='base-swing'&&s.backThickness===18&&s.topFit==null;
  if(s.backThickness!=null&&(!s.back||![16,18].includes(s.backThickness)||!(['shelves','divided'].includes(s.recipe)||attachedBack)))throw Error('Проверьте толщину вкладной задней стенки.');
  if(s.backThickness>=16&&s.thickness<16)throw Error('Для крепления вкладной стенки нужны боковины, дно и крыша толщиной от 16 мм.');
  if(s.sectionShelves!=null&&(!Array.isArray(s.sectionShelves)||s.sectionShelves.length!==s.sections||s.sectionShelves.some(n=>!Number.isInteger(n)||n<0||n>10)||Math.max(...s.sectionShelves)!==s.shelves||!s.kitchenModel&&!['shelves','divided'].includes(s.recipe)))throw Error('Проверьте количество полок в каждой секции.');
  if(recipe.id==='sink'&&(s.back||s.shelves||s.sections!==1))throw Error('У корпуса под мойку нет полок, перегородок и задней стенки.');
  if(['base','cap'].includes(recipe.id)&&s.sections!==1)throw Error('У этой конструкции одна секция.');
  return {...s,top:s.topFit??recipe.top,bottom:s.bottomFit??recipe.bottom,label:s.desk?'Письменный стол':s.dresser?'Комод':recipe.name};
}

// Positions are measured from the inside face of the left side to the
// left face of each divider. The last clear opening takes the remainder.
import {validateWorkshop,applianceBackPanels,applianceBackCuts,workshopBoards,fitWorkshopDrawerBoxes,ovenBottomRecess,ovenLevel,ovenEnd,facadeOvenDatum} from './kitchen-workshop.mjs?v=20261211-constructive-fixes';
// Use the very same opening, hardware and board checks as the finished
// carcass, without manufacturing the rest of the cabinet at each trial.
function fittedLayout(s,widths,{legacyDrawers=false,legacyLegraboxC=false}={}){
 const layout=facadeLayout(s,drawerSections(s,widths,legacyDrawers,legacyLegraboxC));
 fitWorkshopDrawerBoxes(s,layout.banks,layout.runs);
 return layout;
}

export function previewDrawerFit(input){
 const s=carcassSpec(input);
 const {banks}=fittedLayout(s,sectionWidths(s));
 buildDrawerBoards(s,banks,()=>({}));
 return banks[0];
}

export function buildCarcass(input={},options={}){
  const s=carcassSpec(input),{width:W,height:H,depth:D,thickness:t}=s;
  validateWorkshop(s);
  const topThickness=panelThickness(s,'top'),bottomThickness=panelThickness(s,'bottom');
  const leftThickness=panelThickness(s,'left'),rightThickness=panelThickness(s,'right');
  const stepped=vmud(s)&&!s.backMount&&!s.backThickness?s.front.swing:null;
  const shift=stepped==='left'?1:stepped==='right'?-1:0;
  const insideWidth=innerWidth(s)-10*Math.abs(shift),insideX=(leftThickness-rightThickness)/2+5*shift;
  const rear=s.backThickness??0,noBottom=s.bottom==='none',braceY=s.desk?H-topThickness-100:(s.braceOffset??0);
  if(noBottom&&(!Number.isInteger(braceY)||braceY<0||braceY+100>H-t))throw Error('Проверьте высоту заднего ребра.');
  checkBackMount(s);
  const mount=s.backMount,trim=s.kitchenModel==='tall-fridge'?50:backTrim(mount);
  const applianceBacks=applianceBackPanels(s);
  const reserve=s.coupeMS161?SLIDING_RESERVE:0;
  const innerRear=rearClearance(s,'upper')+(noBottom&&s.sections>1?t:0),shelfCentre=(innerRear-s.shelfSetback-reserve)/2;
  const prefix=options.idPrefix||crypto.randomUUID(),parts=[];
  const plinth=plinthPanel(s),legHeight=footHeight(s)-deferredFootLift(s);
  const sideY=s.bottom==='overlay'?bottomThickness:0,sideH=H-sideY-(s.top==='overlay'?topThickness:0);
  const bottomTop=noBottom?t:bottomThickness,topBottom=['inset','overlay','rails'].includes(s.top)?H-topThickness:H-80;
  let shelfRuns=[];
  const installedLevels=new Map();
  const widths=sectionWidths(s);
  if(stepped)widths[0]=insideWidth;
  if(s.drawerBanks?.some(b=>b?.layout))s.drawerBanks=fitNicheBanks(s,s.drawerBanks);
  const {doors:flatDoors,banks,runs}=fittedLayout(s,widths,options);
  const leaves=s.kitchenHF?hfLeaves(s,flatDoors):s.kitchenSingle?flatDoors.map(p=>({...p,faceOffset:19.5,label:'Blum '+s.kitchenSingle.family+(['HS','HL'].includes(s.kitchenSingle.family)?' top':'')+' · подъёмный фасад'})):flatDoors;
  const envelope=surroundLayout(s,{doors:leaves,banks},options);
  const extension=key=>s.surround?.upper&&!s.surround.upper.sharedSides?0:envelope.extensions[key]??0;
  const recessed=leaves.filter(d=>d.faceOffset<=0);
  const fittedDepth=Object.values(s.partFits??{}).some(p=>p.depth!=null);
  const depthBounds=new Map();
  const movedSupports=new Set();
  // Compute support intervals in cabinet coordinates before converting to
  // a shelf's relative binding. Only explicit overrides change the datum.
  function fitDepth(key,name,depth,z,binding){
    const option=s.partFits?.[key],chosen=option?.depth!=null;
    const side=key==='left'||key==='right',cap=key==='top'||key==='bottom';
    const post=key.startsWith('divider-'),local=/^niche-(\d+)-(\d+)(?:-\d+)?-divider$/.exec(key);
    const frame=side||cap,vertical=side||post||local;
    if(chosen){
      if(s.kitchenModel||s.dresser||s.desk||s.coupeMS161||s.workshop)
        throw Error('Индивидуальная глубина доступна в обычном шкафу.');
      if(binding?.gola_flush||hasFacadeProfiles(s)||s.nichePanels?.length)
        throw Error('Проверьте привязки профилей или отдельных деталей в нишах перед изменением глубины.');
      if(frame&&(s.backMount||s.backThickness||s.feet||s.hanger||s.bottomFit==='none'||s.surround||s.backPanels?.length))
        throw Error('Глубина корпуса привязана к задней стенке, опорам или обрамлению. Настройте отдельно полки и перегородки.');
      if((side||post)&&installedHosts.has(key))throw Error(name+' несёт петли. Сначала измените навеску фасада.');
      if(local&&s.nicheSplits?.find(p=>p.section===Number(local[1])&&p.level===Number(local[2]))?.kind==='drawers')
        throw Error('Глубину этой перегородки задаёт длина направляющих.');
      if(vertical&&(s.drawerBanks??[]).some((b,slot)=>b&&['left','right'].some(hand=>bankSupportKey(s,slot,hand)===key)))
        throw Error(name+' несёт направляющие шуфляд. Проверьте соседний блок.');
      if((vertical||cap)&&(s.fittings?.length||s.rods?.length||s.hanger))
        throw Error('На опорах установлена фурнитура. Проверьте привязку штанг, механизмов и навесов.');
      if(frame&&s.drawerBanks?.some(Boolean))throw Error('Для изменения габаритов опор сначала проверьте блоки шуфляд.');
    }
    let rear=z-depth/2,front=z+depth/2;
    const hosts=[];
    if(binding)hosts.push(...[binding.left_id,binding.right_id].map(id=>parts.find(p=>p.item.item_id===id)?.item));
    else if(cap)hosts.push(...parts.filter(p=>p.key==='left'||p.key==='right').map(p=>p.item));
    else if(post)hosts.push(...parts.filter(p=>p.key==='bottom'||p.key==='top').map(p=>p.item));
    else if(local){
      const section=Number(local[1]),level=Number(local[2]),stem='shelf-'+section+'-';
      for(const k of [level?stem+(level-1):'bottom',level<s.sectionShelves[section]?stem+level:'top'])
        hosts.push(parts.find(p=>p.key===k)?.item);
    }
    if(!frame&&!recessed.length&&!reserve&&!(local&&s.nicheSplits?.some(p=>p.kind==='drawers'&&p.section===Number(local[1])&&p.level===Number(local[2]))))
      front=D/2;
    for(const host of hosts.filter(Boolean)){
      rear=Math.max(rear,host.z-host.depth/2);
      front=Math.min(front,host.z+host.depth/2);
    }
    depthBounds.set(key,{rear,front});
    if(!fittedDepth||!chosen&&!hosts.some(host=>host&&movedSupports.has(host.item_id)))return {depth,z,binding};
    let next;
    if(chosen){
      try{next=panelDepthSpan(option,rear,front);}
      catch(error){throw Error(name+' · '+error.message);}
    }else{
      // Intersect an automatic shelf with its real supports. Retain the
      // standard front setback and never enlarge an existing panel.
      const start=Math.max(rear,z-depth/2),end=Math.min(front,z+depth/2);
      next={depth:end-start,z:(start+end)/2};
    }
    if(next.depth!==depth||next.z!==z){
      movedSupports.add(prefix+':'+key);
      if(vertical&&(installedHosts.has(key)||(s.drawerBanks??[]).some((b,slot)=>b&&['left','right'].some(hand=>bankSupportKey(s,slot,hand)===key))))
        throw Error(name+' · новая глубина мешает установке петли или направляющей.');
      if(post&&s.backDivider!=null&&key==='divider-'+s.backDivider&&Math.abs(next.z-next.depth/2+D/2-innerRear)>.001)
        throw Error('Для стыка ХДФ выровняйте эту стойку по задней кромке.');
      if(!Number.isInteger(2*next.depth)||next.depth<100)throw Error(name+' · недостаточно общей глубины опор.');
      if(frame&&s.back&&Math.abs(next.z-next.depth/2+D/2)>.001)
        throw Error('Задняя стенка должна опираться на задний торец. Выберите выравнивание по заднему краю.');
      if(binding?.gola_flush||s.nichePanels?.length)throw Error(name+' · проверьте соседние детали и профиль Gola.');
      if(binding)binding={...binding,depth_offset_mm:next.z-hosts[0].z};
    }
    return {...next,binding};
  }
  const installedHosts=new Set(leaves.map(d=>d.hostKey).filter(Boolean));
  if(fittedDepth)for(const d of leaves)if(!d.hostKey&&doorSide(d.key))installedHosts.add(mountKey(s,d.key));
  const add=(key,name,axis,L,B,T,x,y,z,code,binding=null,shelf=null)=>{
    if(axis==='front'&&/^(fridge-lower|fridge-upper|tall-cargo-face)$/.test(key)&&s.kitchenModusFit){
      const shape=verticalFront(s,x+(W-B)/2,B);
      B=shape.width;x=shape.left+(B-W)/2;
    }
    const mountCut=mount?backCut(s,key,floorSide(s,key)?legHeight:0):null;
    if(mountCut?.kind==='groove'&&extension(key))mountCut.end=(mountCut.end??0)+extension(key);
    const machining=[...(mountCut?[mountCut]:[]),...applianceBackCuts(applianceBacks,key,y,L),...(s.machining?.[key]??[])];
    const floorCut=drawerFloorCut(s,key),finish=drawerPanelFinish(s,key,T);
    if(floorCut)machining.push(floorCut);
    const modusFrame=axis==='front'&&s.front?.hinges?.[key]?.modusFrame;
    const framed=modusFrame||axis==='front'&&doorSide(key)&&T===20.5;
    const special=axis==='front'&&productionFront(s.front,key);
    const raw=special&&special.kind!=='fold';
    const grip=axis==='front'?fittedPull(s,key):null;
    if(grip){
      const board=trimFace(grip,L,B,x,y);
       if(doorSide(key)&&(usesProfileEdge(s.front,key,grip.edge,s.kitchenModel)||s.front?.edgeProfiles?.[key]?.some(h=>h.edge===grip.edge)))
        throw Error('Торец с профилем Gola уже занят. Выберите другой торец для врезной ручки.');
      const problem=validateEdgePull(grip,board.width,board.height,T,doorSide(key)&&installedSide(s.front,key));
      if(problem)throw Error(name+' · '+problem);
      L=board.height;B=board.width;x=board.x;y=board.y;
    }
    if(shelfRuns.length&&/^shelf-(?:\d+-\d+|niche-\d+-\d+-\d+-\d+)$/.test(key)&&(!shelf||shelf.startsWith('board/'))){
      const datum=aboveGola(shelfRuns,x+(W-L)/2,L,y,T);
      if(datum!=null){
        const setback=s.shelfSetback===SHELF_SETBACK?SHELF_SETBACK:0;
        const extension=D/2-setback-(z+B/2);
        y=datum;B+=extension;z+=extension/2;
        binding={...binding,depth_offset_mm:binding.depth_offset_mm+extension/2,gola_flush:true,...(setback?{gola_setback_mm:setback}:{})};
        installedLevels.set(key,{bottom:y,top:y+T});
      }
    }
    if(recessed.length&&(key.startsWith('shelf-')||key.startsWith('divider-')||key.endsWith('-divider'))){
      const halfWidth=(axis==='horizontal'?L:T)/2,h=axis==='horizontal'?T:L;
      const from=x+W/2-halfWidth,to=x+W/2+halfWidth;
      const covered=recessed.filter(d=>d.left<to&&d.left+d.width>from&&d.bottom<y+h&&d.bottom+d.height>y);
      const front=z+B/2;
      let limit=Math.min(front,...covered.map(d=>D/2-depthBehindDoor(s,d.key)));
      if(binding){
        const hosts=parts.filter(p=>[binding.left_id,binding.right_id].includes(p.item.item_id));
        limit=Math.min(limit,...hosts.map(p=>p.item.z+p.item.depth/2));
      }
      if(limit<front){
        if(binding?.gola_flush)throw Error('Полка над Gola пересекает вкладную дверь. Выберите другую посадку фасада на этом стыке.');
        B-=front-limit;z-=(front-limit)/2;
      }
      if(binding)binding={...binding,depth_offset_mm:z-parts.find(p=>p.item.item_id===binding.left_id).item.z};
    }
    const individual=s.partFits?.[key];
    if(fittedPanelKey(key)){
      if(key.startsWith('custom-')){
        if(individual?.depth!=null)throw Error('Размеры собственной детали задаются в её нише.');
        depthBounds.set(key,{rear:z-B/2,front:z+B/2});
      }else ({depth:B,z,binding}=fitDepth(key,name,B,z,binding));
      if(individual?.material&&(individual.stock!==T||shelf&&!shelf.startsWith('board/')))
        throw Error(name+' · выберите материал по толщине детали или верните материал корпуса.');
    }
    const underSink=s.sinkDrawer&&key.startsWith('sink-');
    const sinkBoard=!underSink&&!s.edging&&s.recipe==='sink'&&T>=10&&(!shelf||shelf.startsWith('board/'));
    const thin=T<10||shelf&&!shelf.startsWith('board/');
    const isFace=axis==='front'||key.startsWith('fold-return-door-');
    const band=thin||framed||raw||grip||underSink||s.kitchenModusFit&&isFace?null:bandRule(s,key,axis);
    const toe=isToe(key);
    const requiredEdges=/^(?:hood-|vent-|shelf-(?:hood|vent)-)/.test(key)?'1111':underSink||framed||raw||thin?'0000':isFace||toe||sinkBoard?'1111':key==='back'&&!band&&(!s.edging||s.edging.mode!=='premium')?'0000':null;
    const step=envelope.steps[key];
    const item=blankItem({item_id:prefix+':'+key,name:(options.name||s.label)+' · '+name,axis,length:L,partWidth:B+(step?.projection??0),thickness:T,
      ...(step?{blank_ceiling_step:step}:{}),
      ...(gluedPanel(s,key)?{blank_lamination:'glued_18_18'}:{}),
      x,z,elevation:y+s.elevation+(toe||floorSide(s,key)?0:legHeight),edges:requiredEdges??finish?.edges??options.edges?.[key]??band?.edges??carcassEdgingCode(s,key,axis,code),edging:s.edging,blank_edge_thickness_mm:band?.thickness??(isFace||key==='rear-brace'||key.startsWith('corner-strip-edge-')?1:s.edgeThickness),
      ...(framed?{blank_front_frame:modusFrame||'Z1'}:{}),...(raw?{blank_front_material:special.material}:{}),
      ...(!framed&&machining.length&&canMachine({blank_thickness_mm:T,blank_shelf:shelf})?{blank_machining:machining}:{}),
      ...(grip?{blank_edge_pull:{...grip}}:{}),blank_shelf:shelf,body_variant_id:framed||raw||shelf&&!shelf.startsWith('board/')?null:(isCornerBodyBoard(s,key)?options.bodyMaterialId:s.desk&&key==='top'?options.frontMaterialId??options.bodyMaterialId:axis==='front'||key==='corner-strip-edge-face'||key.startsWith('fold-return-')?options.frontMaterialId:key.startsWith('appliance-back-')?options.backMaterialId??CARCASS_BACK_MATERIAL_ID:key==='back'||key==='back-right'?options.backMaterialId:T===3&&/^drawer-\d+-\d+-bottom$/.test(key)?CARCASS_BACK_MATERIAL_ID:key.startsWith('drawer-')?(options.drawerMaterialId??(t===18?options.bodyMaterialId:null)):options.bodyMaterialId)??null,blank_binding:binding?{...binding,mounting:key.startsWith('shelf-')&&(!shelf||shelf===defaultShelf)?'sekura-95388':'none'}:null});
    if(toe)item.body_variant_id=plinthMaterial(s,options)??null;
    if(t!==18&&T===18&&/^niche-\d+-\d+(?:-\d+)?-divider$/.test(key))
      item.body_variant_id=options.drawerMaterialId??null;
    const rules=s.workRules;
    if((key==='back'||key==='back-right'||key.startsWith('appliance-back-'))&&rules?.rear?.material&&rules.rear.thickness===T)item.body_variant_id=rules.rear.material;
    if(/^drawer-\d+-\d+-bottom$/.test(key)&&rules?.drawer?.bottom&&T===(rules.drawer.family==='ball'?3:rules.drawer.family.startsWith('prime')?18:16))item.body_variant_id=rules.drawer.bottom;
    else if(T===16&&(/^drawer-\d+-\d+-(bottom|rear)$/.test(key)||
     /^drawer-\d+-\d+-(front|side-left|side-right)$/.test(key)&&s.drawerBanks?.[+key.split('-')[1]]?.faces?.[+key.split('-')[2]]?.system?.match(/^(?:ht-|mb-[mkh]-i-c16$)/)))item.body_variant_id=options.metalMaterialId??(rules?.drawer?.family&&!['module','prime','prime-push','ball'].includes(rules.drawer.family)?rules.drawer.bottom:null)??null;
    if(underSink)item.body_variant_id=T===18?options.bodyMaterialId:options.metalMaterialId??defaultDrawerBoard('sink-'+s.sinkDrawer.finish);
    if(finish?.material)item.body_variant_id=finish.material;
    if(individual?.material)item.body_variant_id=individual.material;
    if(axis==='front'&&!framed&&!raw&&!s.kitchenModel&&!s.dresser&&!s.desk&&!s.coupeMS161){
      const drawer=drawerFacadeKey(key);
      const grain=drawer?s.drawerBanks?.[drawer.slot]?.faces[drawer.index]?.grain:s.front?.leafGrain?.[key];
      if(grain)item.blank_grain={axis:grain};
    }
    if(individual?.edges||individual?.grain){
      if(thin||item.blank_lamination)throw Error(name+' · индивидуальная отделка доступна на одинарной плите.');
      if(individual.edges)item.blank_edge_code=blankEdgeCode(item,individual.edges);
      if(individual.grain)item.blank_grain={axis:individual.grain};
    }
    const layers=glueLayers(s,key);
    if(layers){
      if(!item.blank_lamination)throw Error('Для двух декоров нужна склейка плит 18 + 18 мм.');
      if(layers.face)item.body_variant_id=layers.face;
      if(layers.backing)item.blank_backing_variant_id=layers.backing;
      if(layers.edges!=null)item.blank_edge_code=blankEdgeCode(item,layers.edges);
    }
    const error=validateBlank(item,null,mount,s.kitchenKB,s.kitchenModusFit,s);if(error)throw Error(name+': '+error);
    parts.push({key,label:name,item});return item;
  };
  const edge=(special='1000')=>!s.edging&&s.edgePolicy==='all'?'1111':!s.edging&&s.edgePolicy==='none'?'0000':special;
  // Side panel edge order: front, rear, bottom, top.
  const sideEdges=edge('1'+(s.back&&!rear?'0':'1')+(s.bottom==='overlay'?'0':'1')+(s.top==='overlay'?'0':'1'));
  function addSide(key){
    const cutback=backSideTrim(mount,key);
    const left=key==='left',T=panelThickness(s,key);
    // A wall datum only participates in the opening geometry. It is never
    // inserted in the project as a zero-thickness board or a drilling host.
    if(!T)return {x:(left?-1:1)*W/2,width:0,z:0};
    const lift=key===stepped?bottomThickness:0;
    const shared=s.surround?.upper?.sharedSides?s.surround.upper.height:0;
    return add(key,left?'Боковина левая':'Боковина правая','side',sideH-lift+(floorSide(s,key)?legHeight:0)+extension(key)+shared,D-cutback,T,
      (left?-1:1)*((W-T)/2-(lift?10:0)),sideY+lift,cutback/2,sideEdges);
  }
  const left=addSide('left'),right=addSide('right');
  const binding=(a,b,gap=0,z=0)=>a.item_id&&b.item_id?
   {left_id:a.item_id,right_id:b.item_id,gap_left_mm:gap,gap_right_mm:gap,depth_offset_mm:z}:null;
  const fitGrips=s.kitchenModel&&!options.legacyCaps;
  const capGrips=top=>fitGrips?leaves.filter(d=>top?d.bottom+d.height>=H-t:d.bottom<t)
   .map(d=>s.front?.handles?.[d.key]):[];
  const topHandle=!fitGrips?0:Math.max(0,...capGrips(true).map(h=>edgeHandleSetback(h,'top')),
   s.kitchenModel==='base-drawer-unit'?edgeHandleSetback(s.drawerBanks?.[0]?.faces.at(-1)?.handle,'top'):0,
   edgeHandleSetback(s.kitchenBasket?.pull?{article:s.kitchenBasket.pull,edge:'top'}:null,'top'));
  const bottomHandle=Math.max(kbInset(s),...capGrips(false).map(h=>edgeHandleSetback(h,'bottom')));
  const capBinding=binding(left,right,0,(trim-topHandle)/2-left.z);
  if(noBottom&&!s.kitchenDryer)add('rear-brace','Заднее ребро жёсткости','back',insideWidth,100,t,insideX,braceY,(-D+t)/2+rearClearance(s),'1100');
  else if(!noBottom&&bottomThickness&&!s.kitchenHood){
    const recess=Math.max(ovenBottomRecess(s),bottomHandle),z=(trim-recess)/2;
    if(stepped)add('bottom','Дно','horizontal',W-t,D-trim-recess,bottomThickness,-shift*t/2,0,z,edge('1011'));
    else add('bottom','Дно','horizontal',s.bottom==='overlay'?W:insideWidth,D-trim-recess,bottomThickness,s.bottom==='overlay'?0:insideX,0,z,edge(s.bottomFit==='overlay'?'1011':'1000'),
      s.bottom==='inset'?binding(left,right,0,z-left.z):null);
  }
  const topOverhang=s.desk?s.deskOverhang:s.dresser?.topOverhang;
  const topExtension=topOverhang!=null?frontProjection(s)+topOverhang:0;
  if(topThickness&&['inset','overlay'].includes(s.top))add('top',s.desk?'Столешница':'Крыша','horizontal',s.top==='overlay'?W:insideWidth,D-trim+topExtension-topHandle,
    topThickness,s.top==='overlay'?0:insideX,topBottom,(trim+topExtension-topHandle)/2,
    edge(s.top==='overlay'?'1111':'1000'),s.top==='inset'?capBinding:null);
  if(s.top==='rails'&&s.kitchenModel!=='base-oven'){
    const frontInset=s.front?.topProfile?27:topHandle,clearDepth=D-trim-frontInset;
    if(s.kitchenModel==='base-swing'&&clearDepth<160){
      const z=(trim-frontInset)/2;
      add('rail-rear','Царга на глубину корпуса','horizontal',W-2*t,clearDepth,t,0,H-t,z,edge('1000'),binding(left,right,0,z-left.z));
    }else for(const [key,z] of [['front',(D-80)/2-frontInset],['rear',-(D-80)/2+trim]])
      add('rail-'+key,'Царга '+(key==='front'?'передняя':'задняя'),'horizontal',W-2*t,80,t,0,H-t,z,edge(key==='front'?'1000':'0100'),binding(left,right,0,z-left.z));
  }
  if(s.top==='sink')for(const [key,name,y,z] of [['front','передняя',s.front?.topProfile?H-117:H-80,(D-t)/2-topHandle],['rear','задняя',H-80,-(D-t)/2],['rear-lower','задняя нижняя',t,-(D-t)/2]])
    add('rail-'+key,'Царга '+name,'back',W-2*t,key==='front'&&s.front?.topProfile?60:80,t,0,y,z,edge('1100'));
  workshopBoards(s,add,{left,right});
  for(const p of applianceBacks)add(p.key,p.title,'back',p.length,p.height,p.thickness,0,p.bottom,p.z,'0000');
  if(s.kitchenModel==='base-dishwasher')parts.splice(0,parts.findIndex(p=>p.key==='dishwasher-face'));
  const installedDividers=new Set(leaves.map(d=>d.hostKey).filter(k=>k?.startsWith('divider-')));
  if(widths.some(w=>w-2*s.shelfGap<100))throw Error('Секции слишком узкие. Измените положение стойки, ширину шкафа или количество секций.');
  const supports=[left];let x=-W/2+leftThickness;
  for(let i=0;i<s.sections-1;i++){
    const dividerSetback=reserve|| (installedDividers.has('divider-'+i)?0:(s.dividerSetback??0));
    const dividerY=noBottom?0:bottomTop;
    x+=widths[i];supports.push(add('divider-'+i,'Перегородка '+(i+1),'side',H-topThickness-dividerY,D-innerRear-dividerSetback,t,x+t/2,dividerY,(innerRear-dividerSetback)/2,edge()));x+=t;
  }
  supports.push(right);
  const openingX=(a,b)=>(a.x+a.width/2+b.x-b.width/2)/2;

  const rack=s.kitchenDryer&&dryerLayout(s),bay=rack?.bay;
  let post;
  if(bay){
    // Leave room for hinge plates without moving the fixed holes in the AKS kit.
    const inset=Math.max(0,Math.min(18,Math.floor(Math.min(...rack.holes.map(h=>h.fromFront))-8)));
    const centre=(innerRear-inset)/2,depth=D-innerRear-inset;
    post=add('niche-0-0-divider','Стойка отделения с сушкой','side',bay.top-bay.base,depth,t,bay.mid,bay.base,centre,edge());
    const [a,b]=bay.left?[left,post]:[post,right],at=openingX(a,b);
    if(noBottom)add('shelf-dryer-floor','Дно отделения с полками','horizontal',bay.free,depth,t,at,0,centre,edge(),binding(a,b,0,centre-a.z),'board/cam_dowel');
    bay.levels.forEach((y,i)=>{
      const value='board/'+(s.kitchenDryer.fixings?.[i]??'95388');
      const gap=choice(value,t).scheme?0:1;
      add('shelf-dryer-'+i,'Полка сбоку от сушки '+(i+1),'horizontal',bay.free-2*gap,depth,t,at,y,centre,edge(),
        binding(a,b,gap,centre-a.z),value===defaultShelf?null:value);
    });
  }

  if(!options.legacyGolaShelves)shelfRuns=runs;
  const counts=s.sectionShelves??Array(s.sections).fill(s.shelves);
  const shelfYs=counts.map((count,section)=>{
    const baseSlot=nicheSlot(section,0),bank=s.drawerBanks?.[baseSlot]?.layout?null:banks[baseSlot],below=s.drawerBanks?.[baseSlot]?.shelvesBelow??0;
    if(!Number.isInteger(below)||below<0||below>count)throw Error('Секция '+(section+1)+': проверьте число полок под блоком.');
    const thicknesses=Array.from({length:count},(_,i)=>choice(s.shelfChoices?.[section]?.[i]??defaultShelf,t).thickness);
    const floor=s.elevation+footHeight(s);
    if(facadeOvenDatum(s))return shelfUndersides(s,section,Math.ceil(ovenEnd(s)+t),topBottom,thicknesses,floor,true);
    if(!below)return shelfUndersides(s,section,bank?.top??(noBottom?openingBase(s,section):bottomTop),topBottom,thicknesses,floor,Boolean(bank));
    const levels=s.shelfLevels?.[section]??Array(count).fill(null);
    const levelsIn=(start,end)=>({...s,shelfLevels:{[section]:levels.slice(start,end)}});
    return [...shelfUndersides(levelsIn(0,below),section,bottomTop,bank.base,thicknesses.slice(0,below),floor,true),
      ...shelfUndersides(levelsIn(below,count),section,bank.top,topBottom,thicknesses.slice(below),floor,true)];
  });
  for(let section=0;section<s.sections;section++){
    if(!localBaseShelf(s,section))continue;
    const a=supports[section],b=supports[section+1],T=panelThickness(s,'shelf-base-'+section),y=openingBase(s,section)-T;
    add('shelf-base-'+section,'Закреплённая полка под шуфлядами · секция '+(section+1),'horizontal',widths[section],D-innerRear-s.shelfSetback-reserve,T,openingX(a,b),y,shelfCentre,edge(),binding(a,b,0,shelfCentre-a.z),'board/'+(s.drawerFixing??'cam_dowel'));
  }
  for(let section=0;section<s.sections;section++)for(let i=0;i<counts[section];i++){
    const y=shelfYs[section][i];
    const divided=bay&&s.kitchenDryer.full;
    const a=divided&&bay.left?post:supports[section],b=divided&&!bay.left?post:supports[section+1];
    const value=s.shelfChoices?.[section]?.[i]??defaultShelf;
    const selected=choice(value,t),{kind,thickness,scheme}=selected;
    const kitchenGlass=s.kitchenStandard>=2&&kind==='glass';
    const setback=divided?(s.workRules?.shelf?Math.max(s.shelfSetback,D/2-post.z-post.depth/2):s.shelfSetback===SHELF_SETBACK?D/2-post.z-post.depth/2:18):
      kitchenGlass?Math.max(1,s.shelfSetback):s.shelfSetback+reserve,centre=(innerRear-setback)/2;
    const gap=shelfSideGap(s,selected,options.legacyGlassGap);
    if(scheme && D-innerRear-setback < (scheme==='cam_dowel'?minimumDividerCamDepth(s):s.kitchenModel==='base-swing'&&D<200?112:152))throw Error('Для выбранного крепежа недостаточно глубины полки после отступа.');
    const label=kind==='glass'?'Стекло '+thickness+' мм · полка ':'Полка ';
    add('shelf-'+section+'-'+i,label+(i+1)+(s.sections>1?' · секция '+(section+1):''),'horizontal',
      (divided?rack.p.width-2*t:widths[section])-2*gap,D-innerRear-setback,thickness,openingX(a,b),y,centre,kind==='glass'?'0000':edge(),binding(a,b,gap,centre-a.z),value===defaultShelf?null:value);
  }
  function checkOpenings(rooms){
    if(rooms.some(r=>r.top-r.bottom<60))throw Error('Над полкой с Gola не хватает места. Увеличьте высоту ниши до 60 мм.');
    return rooms;
  }
  if(installedLevels.size)for(let sec=0;sec<s.sections;sec++){
    const thicknesses=shelfYs[sec].map((_,i)=>choice(s.shelfChoices?.[sec]?.[i]??defaultShelf,t).thickness);
    const nominal=[...shelfYs[sec],topBottom].map((top,i)=>({bottom:i?shelfYs[sec][i-1]+thicknesses[i-1]:openingBase(s,sec),top}));
    checkOpenings(installedOpenings(nominal,installedLevels,i=>'shelf-'+sec+'-'+i));
  }
  const occupied=new Set();
  for(const zone of s.nicheSplits??[]){
    const sec=zone.section,id=splitKey(zone),slot=nicheSlot(sec,zone.level);
    const rooms=sec>=0&&sec<s.sections?nicheOpenings(s,sec):[];
    const nominalRoom=rooms[zone.level];
    const room=installedOpenings(rooms,installedLevels,i=>'shelf-'+sec+'-'+i)[zone.level];
    if(!room||occupied.has(id)||s.drawerBanks?.[nicheSlot(sec,0)]&&!s.drawerBanks[nicheSlot(sec,0)].layout)throw Error('Проверьте границы выбранной перегородки.');
    occupied.add(id);
    const post=zone.postStock??18;
    if(zone.postStock!=null&&(post!==16||post!==t||zone.kind!=='shelves'||s.kitchenModel||s.desk||s.dresser||s.coupeMS161||hasFacadeProfiles(s)))
      throw Error('Для перегородок ниш 16 мм нужен корпус 16 мм без профиля Gola.');
    const halves=columnWidths(zone,widths[sec]),a=supports[sec],b=supports[sec+1];
    const leftEdge=a.x+a.width/2,isDrawers=zone.kind==='drawers';
    const bankSlots=halves.flatMap((_,column)=>columnSlots(s,sec,zone.level,column));
    if(!isDrawers&&bankSlots.some(k=>banks[k]&&s.drawerBanks[k].columnOpening==null))throw Error('Укажите отдельный проём для шуфляд в колонке.');
    const bank=bankSlots.map(k=>banks[k]).find(Boolean);
    if(bank&&zone.postStock)throw Error('Для шуфляд выберите перегородки ниши 18 мм.');
    if(isDrawers&&!bank)throw Error('Для общей стойки добавьте шуфляды в нишу.');
    const supported=isDrawers?[banks[slot],banks[nicheSlot(sec,zone.level,1)]].filter(Boolean):[];
    const front=isDrawers?Math.max(...supported.map(b=>b.mountFront)):0;
    const depth=isDrawers?front-Math.min(...supported.map(b=>b.mountFront-(b.railSpan??b.rail.length))):D-innerRear-s.shelfSetback-reserve;
    const z=isDrawers?front-depth/2:shelfCentre;
    const postSetback=reserve||(s.dividerSetback??s.shelfSetback);
    if(halves.length>2&&isDrawers)throw Error('Для блоков с общей стойкой нужна одна перегородка.');
    const stepped=zone.postRanges?postLayout(zone,room,t):null;
    const tree=branchLayout(zone,room,t,widths[sec]);
    if(tree.nodes.length&&(s.kitchenModel||s.desk||s.dresser||hasFacadeProfiles(s)||s.bottomFit==='none'||
       (s.nichePanels??[]).some(r=>r.section===sec&&r.level===zone.level)))
      throw Error('Для вложенных перегородок нужна ниша шкафа с дном, без отдельных деталей и профиля Gola.');
    if(stepped){
      if(s.kitchenModel||s.desk||s.dresser||hasFacadeProfiles(s)||room.bottom!==nominalRoom.bottom||room.top!==nominalRoom.top)
        throw Error('Для разных высот перегородок нужна ниша шкафа без профиля Gola.');
      if(s.nichePanels?.some(r=>r.section===sec&&r.level===zone.level))
        throw Error('Проверьте отдельные детали в этой нише перед изменением высот.');
    }
    let start=leftEdge;
    const posts=[a];
    for(let i=0;i<halves.length-1;i++){
      const mid=start+halves[i]+post/2;
      const bounds=stepped?.posts[i]??room;
      posts.push(add(dividerKey(zone,i),'Перегородка '+(isDrawers?'между шуфлядами':'для полок')+(halves.length>2?' '+(i+1):'')+' · секция '+(sec+1),'side',bounds.top-bounds.bottom,
        isDrawers?depth:D-innerRear-postSetback,post,mid,bounds.bottom,isDrawers?z:(innerRear-postSetback)/2,edge()));
      start=mid+post/2;
    }
    posts.push(b);
    if(stepped)for(const cap of stepped.bridges){
      const left=posts[cap.left],right=posts[cap.right],span=right.x-right.width/2-left.x-left.width/2;
      const scheme=zone.postFixings?.[cap.owner]??zone.fixing??s.assembly?.fixed??s.drawerFixing??'cam_dowel';
      const method=s.partFits?.[cap.key]?.shelfFixing??zone.postRanges[cap.owner][cap.end+'Fixing']??(scheme.startsWith('cam')?'cam_dowel':'confirmat');
      const value='board/'+method;
      add(cap.key,'Опорная полка '+(cap.end==='top'?'над':'под')+' перегородкой '+(cap.owner+1)+' · секция '+(sec+1),'horizontal',
        span,depth,t,openingX(left,right),cap.bottom,z,edge(),binding(left,right,0,z-left.z),value);
      const gap=shelfSideGap(s,choice(defaultShelf,t));
      for(const [j,row] of cap.shelves.entries())add(row.key,'Полка '+(j+1)+(cap.end==='top'?' над':' под')+' перегородкой '+(cap.owner+1)+' · секция '+(sec+1),'horizontal',
        span-2*gap,depth,t,openingX(left,right),row.y,z,edge(),binding(left,right,gap,z-left.z));
    }
    if(!isDrawers){
      if(zone.columns?.length!==halves.length)throw Error('Укажите полки левой и правой части.');
      for(const [i,col] of zone.columns.entries()){
        const opening=stepped?.columns[i]??nominalRoom;
        const bounds=columnOpenings(opening.bottom,opening.top,col,t),sides=[posts[i],posts[i+1]];
        for(const [j,gap] of bounds.slice(0,-1).entries()){
          const value=branchShelfValue(tree,branchShelf(zone,i,j),col.choices?.[j]??defaultShelf),c=choice(value,t),glass=c.kind==='glass';
          const clearance=shelfSideGap(s,c);
          add('shelf-'+id+'-'+i+'-'+j,'Полка '+(j+1)+(halves.length>2?' · колонка '+(i+1):i?' справа':' слева')+' · ниша '+(zone.level+1),'horizontal',
            halves[i]-2*clearance,depth,c.thickness,openingX(...sides),gap.top,z,glass?'0000':edge(),
            binding(...sides,clearance,z-sides[0].z),value===defaultShelf?null:value);
        }
        if(installedLevels.size&&!stepped)checkOpenings(installedOpenings(bounds,installedLevels,k=>'shelf-'+id+'-'+i+'-'+k,room.bottom,room.top));
      }
      const hosts=new Map(halves.map((_,i)=>[i,[posts[i],posts[i+1]]]));
      for(const node of tree.nodes){
        const {b,slot,axis,bottom,top}=node,[L,R]=hosts.get(slot);
        const title=' · вложенная ниша '+(b.id+1)+' · секция '+(sec+1);
        const mid=add(branchPost(zone,b.id),'Перегородка'+title,'side',top-bottom,D-innerRear-postSetback,post,leftEdge+axis,bottom,(innerRear-postSetback)/2,edge());
        for(const [side,col] of b.columns.entries()){
          const sides=side?[mid,R]:[L,mid],local=branchSlot(b.id,side),cell=tree.cells.get(local);
          hosts.set(local,sides);
          for(const [j,gap] of cell.rooms.slice(0,-1).entries()){
            const key=branchShelf(zone,local,j),value=branchShelfValue(tree,key,col.choices?.[j]??defaultShelf);
            const c=choice(value,t),clearance=shelfSideGap(s,c);
            add(key,'Полка '+(j+1)+(side?' справа':' слева')+title,'horizontal',cell.w-2*clearance,depth,c.thickness,
              openingX(...sides),gap.top,z,c.kind==='glass'?'0000':edge(),binding(...sides,clearance,z-sides[0].z),value===defaultShelf?null:value);
          }
        }
      }
    }
  }
  if(hasFacadeProfiles(s)){
    const roof=parts.find(p=>p.key==='top');
    if(!roof)throw Error('Для установки профиля Gola нужна крыша шкафа.');
    roof.item.blank_gola_runs=runs.map(r=>({article:r.article,length_mm:r.right-r.left}));
  }
  for(const face of drawerFacades(s,banks))checkDrawerHandle({...face,elevation_mm:s.elevation+legHeight+face.bottom},s.drawerBanks[face.slot].faces[face.index].handle,leaves);
  if(s.front){
    if(!['left','right','pair','triple','four'].includes(s.front.swing)||![90,120,130].includes(s.front.offset))throw Error('Выберите сторону открывания и отступ петель.');
    for(const door of leaves){
      const tw=twLayout(s,door.width,door.height);
      const thickness=tw?16:leafDepth(s.front,door.key);
      if(s.front.hinges?.[door.key]?.modusFrame&&t!==18)
        throw Error('Для Modus нужна стойка 18 мм.');
      const special=productionFront(s.front,door.key);
      if(special&&(s.kitchenModel||s.front.handles?.[door.key]||s.front.edgeProfiles?.[door.key]||s.front.topProfile||s.front.division?.gola||s.doorFittings?.[door.key]))
       throw Error('Для специального фасада уберите ручку, профиль и выравниватель.');
      const fold=special?.kind==='fold',sign=door.side==='left'?1:-1;
      const mount=s.front.hinges?.[door.key]?.plate;
      if(endMount(mount)){
        if(s.kitchenModel||s.dresser||s.sections!==1||s.thickness!==18||thickness!==18||s.front.division||
           !['left','right','pair'].includes(s.front.swing)||s.front.hinges[door.key].push||door.frame||special||
           s.drawerBanks?.some(Boolean)||s.front.hinges[door.key].cover||s.front.hinges[door.key].limiter)
          throw Error('Торцевая планка Blum требует прямого шкафа с одним проёмом, без ящиков, корпусом и фасадом 18 мм.');
        add('hinge-stile-'+door.side,'Стойка лицевой рамы · '+(sign===1?'левая':'правая'),'front',
          s.height,50,18,sign*(25-W/2),0,D/2+9,'1111');
      }

      if(fold&&(s.thickness!==18||!['left','right'].includes(s.front.swing)||s.front.division||s.dresser||s.desk||s.surround?.[sign===1?'right':'left']))
       throw Error('Для складной пары выберите одну основную дверь и корпус 18 мм без боковой планки со стороны сгиба.');
      const width=door.width+(fold?foldExtension:0),center=door.left+door.width/2-W/2+(fold?sign*foldExtension/2:0);
      if(fold&&width>600)throw Error('С учётом выноса 50 мм основная дверь шире 600 мм на '+(width-600)+' мм. Уменьшите корпус.');
      if(!s.kitchenHK&&!s.kitchenHF&&!s.kitchenSingle)hingeLoad(width,door.height,special?Math.max(s.front.massKg??0,specialMass(special,width,door.height)):s.front.massKg,door.frame,vmud(s),special?'Blum':'AKS',s.front.hinges?.[door.key]?.modusHandle);
      const pull=handlePlacement(door,s.front.handles?.[door.key],s.elevation+legHeight+door.bottom);
      if(pull?.back&&usesProfileEdge(s.front,door.key,pull.edge,s.kitchenModel))throw Error('Кромку с профилем Gola оставьте свободной от торцевой ручки.');
      const row=door.key.includes('upper-')?' верхний':door.key.includes('lower-')?' нижний':'';
      add(door.key,door.label&&!s.dresser?(door.frame?'Витрина '+door.frame+' · ':'')+door.label:(s.dresser?'Секция '+(door.section+1)+' · ':'')+(door.frame?'Витрина '+door.frame:'Фасад')+row+' · петли '+(door.side==='left'?'слева':'справа'),'front',tw?.fit.panel.height??door.height,width,thickness,
        center,door.bottom+(tw?.edge==='bottom'?tw.fit.p.sub:0),D/2+(tw?16:door.faceOffset??18)-thickness/2,
        '1111');
      // 19 mm from the rear face to the return datum in the paired Blum fragment.
      if(fold)add('fold-return-'+door.key,'Складной фасад · вторая створка','side',door.height,special.returnWidth,18,
        center+sign*(width/2+10),door.bottom,D/2+19+special.returnWidth/2,'1111');
    }
  }
  const addBack=()=>{
   const back=backPanel(s);
   if(s.backPanels){
    if(!back||s.backMount||s.backThickness||s.backDivider!=null||s.recipe!=='divided'||s.desk||s.dresser||
       s.kitchenModel||s.coupeMS161||s.backPanels.length!==s.sections||!s.backPanels.some(type=>type!=='open')||
       s.backPanels.some(type=>!['open','body','hdf'].includes(type))||s.backPanels.includes('body')&&![16,18].includes(t))
     throw Error('Для отдельных секций выберите накладные стенки. Если все секции открыты, выберите «Без задней стенки».');
    // Butt the two sheets on the actual divider axis. Keep the outside
    // allowance of the stock overlay while leaving shelves untouched.
    for(const [i,span] of sectionSpans(s).entries()){
     const type=s.backPanels[i];if(type==='open')continue;
     const left=i?span.left-W/2:back.x-back.length/2;
     const right=i<s.sections-1?span.right-W/2:back.x+back.length/2;
     const thick=type==='body'?t:back.thickness;
     const panel=add('back-section-'+i,'Задняя стенка · секция '+(i+1)+' · '+(type==='body'?'ЛДСП ':'ХДФ ')+thick+' мм',
      'back',right-left,back.width,thick,(left+right)/2,back.y,-(D+thick)/2,'0000');
     if(type==='hdf')panel.body_variant_id=options.backMaterialId??CARCASS_BACK_MATERIAL_ID;
    }
    return;
   }
   for(const [i,p] of backPieces(s,back).entries()){
    const suffix=s.backGrid?' · ряд '+(p.row+1)+' снизу, часть '+(p.col+1)+' слева':s.backDivider==null?'':i?' · правая':' · левая';
    const key=s.backGrid?'back-grid-'+p.row+'-'+p.col:i?'back-right':'back';
    const item=add(key,'Задняя стенка '+(rear?'ЛДСП '+rear:'ХДФ '+p.thickness)+' мм'+suffix,'back',p.length,p.width,p.thickness,p.x,p.y,p.z,'0000');
    if(s.backGrid)item.body_variant_id=options.backMaterialId??CARCASS_BACK_MATERIAL_ID;
   }
  };
  if(s.kitchenVent)addBack();
  installDuct(s,parts,add,binding);
  lowerDryerLayout(s);
  checkHanger(s);
  if(s.sinkDrawer){
    const {boards,low,high,stock,frontGap=0}=sinkPlan(s);
    add('basket-face-1','Фасад '+(stock?'TANDEMBOX':'LEGRABOX')+' под мойку','front',high-low,W-3,18,0,low,D/2+9+frontGap,'1111');
    for(const b of boards)add(b.key,b.name,b.axis,b.w,b.h,stock??16,b.x,b.y,b.z,'0000');
  }
  for(const basket of basketLayout(s))if(basket.p.attached)
    add('basket-face-'+(basket.index+1),basket.p.mount?'Фасад '+basket.p.series+' '+basket.p.article:'Фасад выдвижной корзины '+(basket.index+1),'front',basket.high-basket.low,W-3,18,0,basket.low,D/2+9,'1111');
  clearProfileShelves(s,parts,legHeight);
  const drawerIssues=[],hingeConflicts=[],hingeLocations=[],pushLocations={};
  if(s.front?.autoHinges||s.front?.hinges){
    buildDrawerBoards(s,banks,add);
  // A 12 mm slot at 13 mm from the outside would break through an 18 mm
  // cap. Bond a local 18 mm pad before routing the assembled double panel.
  for(const d of leaves){
    if(!/^MF 1[012]$/.test(s.front?.hinges?.[d.key]?.modusFrame))continue;
    if(Math.abs(d.bottom-2)>.01||Math.abs(d.height-H+4)>.01||!['inset','overlay'].includes(s.top)||noBottom)
      throw Error('MF 10 · нужна цельная дверь с зазором 2 мм, сплошная крыша и дно.');
    const left=d.side==='left',x=(left?-1:1)*(W/2-t-80),z=D/2-40;
    for(const high of [false,true]){
      const host=high?'top':'bottom',board=parts.find(p=>p.key===host)?.item;
      if(!board||board.height!==18||Math.abs(board.z+board.depth/2-D/2)>.01||Math.abs(x-board.x)+80>board.width/2+.01)
        throw Error('MF 10 · не хватает сплошной опоры под петлю на крыше или дне.');
      const y=high?H-36:18,bottom=y+legHeight+s.elevation;
      const clash=parts.find(({item:p})=>Math.abs(p.x-x)<p.width/2+79.99&&Math.abs(z-p.z)<p.depth/2+39.99&&
          p.elevation_mm<bottom+17.99&&p.elevation_mm+p.height>bottom+.01);
      if(clash)throw Error('MF 10 · усилению '+(high?'сверху':'снизу')+' мешает '+clash.label+'. Освободите 160 × 80 × 18 мм.');
      add('mf-pad-'+host+'-'+d.side,'Усиление MF 10 · '+(high?'под крышей':'над дном')+(left?' слева':' справа'),
        'horizontal',160,80,18,x,y,z,edge('1000'));
    }
  }
    const panels=parts.map(p=>p.item);
    fitBoredPushShelves({spec:s,group_id:prefix},panels);
    const bySupport=new Map();
    for(const {key,item:door} of parts){
      const side=doorSide(key);if(!side)continue;
      try{
        const tagged={...door,assistant_carcass:{spec:s,group_id:prefix}};
        const axes=doorHinges(tagged,panels);
        const push=doorPush(tagged,panels)[0];
        if(push?.push_install){
          const host=parts.find(p=>p.item.item_id===push.host_blank_id);
          pushLocations[key]={host:host.label,style:push.push_install,height:push.push_height_mm,
            ...(host.item.blank_shelf?{shelfSetback:D/2-host.item.z-host.item.depth/2}:{})};
        }
        const offset=s.front.offset,step=(door.height-2*offset)/(axes.length-1);
        hingeLocations.push(...axes.map((h,i)=>({x:h.position.x,y:h.position.y,side:h.door_side,article:h.article,
          key,index:i,fromBottom:h.position.y-door.elevation_mm,fromTop:door.height-h.position.y+door.elevation_mm,
          locked:s.front.hinges?.[key]?.lockedAxes?.[i]!=null,
          target:door.elevation_mm+Math.round(offset+i*step)})));
        const host=mountKey(s,key),mapKey=host+'/'+(axes[0]?.door_side??side);
        if(!bySupport.has(mapKey))bySupport.set(mapKey,[]);
        bySupport.get(mapKey).push(...axes.map(h=>({y:h.position.y-s.elevation-legHeight,z:h.position.z,article:h.hinge_variant??h.article,plate_sku:h.plate_sku})));
      }catch(error){
        if(!error.hingeConflict)throw error;
        drawerIssues.push(error.message);hingeConflicts.push(error.hingeConflict);
      }
    }
    for(const b of banks.filter(Boolean))for(const side of ['left','right'])if(side==='left'?b.spacerL:b.spacerR){
      const host=bankSupportKey(s,b.slot,side);
      const axes=bySupport.get(host+'/'+side)??[];
      b.cuts??={};b.cuts[side]=spacerCuts(b.base,b.span,axes,side,b.mountFront);
      b.hingeAxes??={};b.hingeAxes[side]=axes.map(h=>h.y-b.base).filter(y=>y>=0&&y<=b.span).sort((a,b)=>a-b);
      if(!returnSide(b,side)&&b.faces.length>1&&!b.faces.some(f=>f.metal)){
        const edge=side==='left'?b.left:b.right;
        const needed=hingeLocations.filter(h=>h.side===side&&Math.abs(h.x-edge)<.01&&
          (h.locked?h.y:h.target)>=b.base+s.elevation+legHeight&&(h.locked?h.y:h.target)<=b.top+s.elevation+legHeight).length;
        const between=b.hingeAxes[side].filter(y=>b.faces.some((face,i)=>i&&b.base+y<face.y&&
          b.base+y>b.faces[i-1].y+b.faces[i-1].height)).length;
        if(between<needed){
          (b.missedSides??=[]).push(side);
          b.hingeWarning='Секция '+(b.section+1)+'. Не все оси петель помещаются между шуфлядами. Проверьте смещение осей на чертеже или увеличьте зазор между фасадами.';
        }
      }
    }
  }else if(banks.some(Boolean)){
    if(!options.legacyDrawers){
      const axes={left:[],right:[]};
      const panels=parts.map(p=>p.item);
      for(const side of ['left','right']){
        const door=panels.find(it=>it.item_id===prefix+':door-'+side);
        if(door){
          const tagged={...door,assistant_carcass:{spec:s,group_id:prefix}};
          axes[side]=doorHinges(tagged,panels).map(h=>h.position.y-s.elevation-legHeight);
        }
      }
      for(const b of banks.filter(Boolean)){
        const fit=drawerFit(b,axes,s.drawerBanks[b.slot]);b.cuts=fit.cuts;drawerIssues.push(...fit.issues);
      }
    }
    buildDrawerBoards(s,banks,add);
  }
  for(const p of [...plinthBoards(s,plinth),...plinthRear(s)])add(p.key,p.label,'back',p.width,p.height,t,p.x,0,p.z,'1111');
  for(const p of plinthReturns(s,plinth))add(p.key,p.label,'side',p.height,p.depth,t,p.x,0,p.z,'1111');
  if(!s.kitchenVent)addBack();
  const extras=surroundParts(s,envelope,prefix,options);
  if(envelope.lowerStrip){
    const b=envelope.lowerStrip;
    for(const {item,key,label} of parts){
      const y=item.elevation_mm-s.elevation+(isToe(key)||floorSide(s,key)?0:deferredFootLift(s));
      if(Math.abs(b.x-item.x)<(b.width+item.width)/2-.001&&b.front>item.z-item.depth/2+.001&&
        b.front-18<item.z+item.depth/2-.001&&b.y<y+item.height-.001&&b.y+b.height>y+.001)
        throw Error('Нижняя фальшпланка пересекает деталь «'+label+'». Проверьте зазор под дном и положение фасада.');
    }
  }
  parts.push(...extras);
  installDuct(s,parts,add,binding,true);
  if(s.deskHutch){
    const hutch=buildCarcass(deskHutchSpec(s),{...options,idPrefix:prefix+':hutch',name:(options.name??s.label)+' · Надстройка',
      backMaterialId:options.bodyMaterialId});
    const offset=(s.deskHutch.depth-D)/2;
    for(const {key,label,item} of hutch.parts)parts.push({key:'hutch:'+key,label:'Надстройка · '+label,
      item:{...item,elevation_mm:item.elevation_mm+s.elevation+H,z:item.z+offset}});
    drawerIssues.push(...hutch.drawerIssues);
  }
  if(s.surround?.upper||s.liftFront){
    const panels=parts.map(p=>p.item);
    for(const p of extras.filter(p=>p.key.startsWith('mezz-door-'))){
      if(s.surround?.upper?.handle)handlePlacement(p.item,s.surround.upper.handle);
      const leaf={...p.item,assistant_carcass:{spec:s,group_id:prefix}};
      if(s.liftFront||s.surround?.upper?.opening==='lift'&&(s.surround.upper.rods?.length||s.surround.upper.springSide||s.surround.upper.liftMass||s.surround.upper.liftAngle!=null)){
        const hardware=planLoftHardware(leaf,panels);
        if(hardware.issue)throw Error(p.label+' · '+hardware.issue);
      }
      const push=doorPush(leaf,panels)[0];
      if(push)pushLocations[p.key]={host:parts.find(host=>host.item.item_id===push.host_blank_id)?.label,style:push.push_install,height:push.push_height_mm};
    }
  }
  if(s.lighting)applyLighting(parts,s.lighting);
  verifyProfileSupports(s,parts,runs,s.elevation+legHeight);
  installPanels(s,installedLevels,supports,parts,add);
  if(s.nichePanels?.length&&s.lighting)applyLighting(parts.filter(p=>p.key.startsWith('custom-')),s.lighting);
  const items=resolveBlankBindings(parts.map(p=>p.item),mount,s.kitchenKB);
  if(s.builtIn?.frontOffsets){
   const end=s.builtIn.frontOffsets.at(-1);
   if(items.some(p=>!p.blank_binding&&/:shelf-\d+-\d+$/.test(p.item_id)&&p.depth<=end))
    throw Error('Отметка опоры выходит за фактическую глубину полки у стены.');
  }
  const steppedNiches=s.nicheSplits?.some(zone=>zone.postRanges||zone.branches?.length)||s.nichePanels?.some(p=>p.fixing);
  if(s.partFits||steppedNiches){
    for(const key of Object.keys(s.partFits??{}))if(!depthBounds.has(key))
      throw Error('Не найдена деталь с индивидуальными настройками. Верните её или удалите настройку в обработке деталей.');
    if(fittedDepth||steppedNiches||individualStock(s)){
      const installed=items.map(p=>({...p,assistant_carcass:{spec:s,group_id:prefix}}));
      nativeCarcassJoints(installed);
      for(const part of installed)if(part.blank_binding){
        const check=shelfSupportPlan(part,installed);
        if(check.error)throw Error(part.name+' · '+check.error);
      }
    }
  }
  if(installedLevels.size){
    const drawers=parts.filter(p=>/^drawer-\d+-\d+-(?:face|side-left|side-right|front|rear|bottom)$/.test(p.key));
    for(const {label,item} of parts.filter(p=>p.item.blank_binding?.gola_flush))for(const {item:d} of drawers){
      if(item.elevation_mm<d.elevation_mm+d.height&&item.elevation_mm+item.height>d.elevation_mm&&
         Math.abs(d.x-item.x)<(d.width+item.width)/2&&Math.abs(d.z-item.z)<(d.depth+item.depth)/2)
        throw Error(label+' над профилем Gola пересекает шуфляду. Выберите другой стык или увеличьте проём.');
    }
  }
  for(const [key,material] of Object.entries(s.front?.leafMaterials??{})){
    const item=items[parts.findIndex(p=>p.key===key)];
    if(!item||item.blank_axis!=='front'||item.blank_front_frame||item.blank_front_material||item.blank_thickness_mm!==18)
      throw Error('Для индивидуального материала нужна глухая створка 18 мм.');
    item.body_variant_id=material;
  }
  for(const key of Object.keys(s.doorFittings??{})){
    if(!parts.some(p=>p.key===key&&p.item.blank_axis==='front'&&!p.item.blank_front_frame))throw Error('Выравниватель FLAT требует глухую створку. Уберите его перед изменением фасадов.');
  }
  if(s.hanger)checkHangerSpace(s,items,rack);
  if(banks.some(b=>b?.swingReturn||b?.coupeReturn)){
    const tagged=items.map(p=>({...p,assistant_carcass:{spec:s,group_id:prefix}}));
    const joints=nativeCarcassJoints(tagged);
    for(const b of banks.filter(b=>b?.swingReturn||b?.coupeReturn)){
      b.returnFixings={};
      for(const side of ['left','right']){
        const id=prefix+':drawer-'+b.slot+'-spacer-'+side,post=items.find(p=>p.item_id===id);
        if(!post||!returnSide(b,side))continue;
        const nose=items.find(p=>p.item_id===id+'-nose');
        const edge=nose.x+(side==='left'?-1:1)*nose.width/2;
        b.returnFixings[side]={depth:post.depth,points:joints.filter(j=>[id,id+'-nose'].includes(j.joined_panel_id)).map(j=>({
          kind:j.joint_part,post:j.joined_panel_id===id,vertical:Math.abs(j.joint_roll_deg)===90,throughBottom:j.host_blank_id===prefix+':bottom',
          x:j.position.x,y:j.position.y,z:j.position.z,fromBase:j.position.y-post.elevation_mm,
          fromWall:Math.abs(j.position.x-edge),fromFront:post.z+post.depth/2-j.position.z
        }))};
      }
    }
  }
  const fittings=planFittings(s,installedLevels);
  for(const [key,cuts] of Object.entries(s.cutouts??{})){
    const index=parts.findIndex(p=>p.key===key),item=items[index];
    if(!item)throw Error('Для выреза нет детали «'+key+'». Снимите его в обработке перед удалением детали.');
    item.blank_cutouts=structuredClone(cuts);
    const issue=openingError(item);if(issue)throw Error(parts[index].label+' · '+issue);
  }
  const rods=planRods(s,installedLevels),upperRods=planRods(s,null,true);
  if(upperRods.length)checkUpperRodMachining(s,upperRods,parts);
  const assembled=parts.map((p,i)=>({...p,item:items[i]})),rodIssues=rodWarnings([...rods,...upperRods],s.thickness);
  if(!rodIssues.length)try{checkRodMounts(fittings,[...rods,...upperRods],assembled,s.elevation+legHeight);}
  catch(error){rodIssues.push(error.message);}
  return {spec:s,installedLevels,doors:leaves,profiles:runs,fittings,rods,upperRods,rodIssues,drawerIssues,hingeConflicts,hingeLocations,pushLocations,drawerBanks:banks,parts:assembled,items,
    width:envelope.width,height:H,depth:envelope.depth,envelope,depthBounds,edgeMeters:Math.round(items.reduce((sum,p)=>sum+edgeMeters(p),0)*100)/100};
}

export function placeCarcass(built,position){
  const {centerX,centerZ}=built.envelope;
  return built.items.map(it=>({...it,...worldPoint({x:it.x-centerX,z:it.z-centerZ},position.rotation||0),rotation:position.rotation||0}))
    .map(it=>({...it,x:it.x+position.x,z:it.z+position.z,elevation_mm:it.elevation_mm-built.spec.elevation+position.elevation_mm+(surroundPart(it.item_id.split(':').at(-1))?0:deferredFootLift(built.spec))}));
}

export function insertCarcass(adapter,items){
  if(!sceneCapacity([...adapter.items,...items]))throw Error('В проекте поддерживается до 100 деталей и модулей.');
  const next=[...adapter.items,...items];
  for(const item of items){const error=adapter.validate(item,next);if(error)throw Error(item.name+': '+error);}
  // All references and collisions are checked before any mutation.
  resolveBlankBindings(next);
  for(const item of items)adapter.insert(item);
}
