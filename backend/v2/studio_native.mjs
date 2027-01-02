// CLI boundary for the studio. Only the installed geometry and FR3D donors
// participate in the export. This is an editable sketch, never a production order.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {blankItem} from './cabinet_assets/planner/blanks-model.mjs';
import {blankNativeItem} from './cabinet_assets/planner/blanks-native.mjs';

import {nativeCarcassJoints} from './cabinet_assets/planner/carcass-joints.mjs';
import {nativeDoorHinges} from './cabinet_assets/planner/wardrobe-hinges.mjs';
import {wardrobeHardware} from './cabinet_assets/planner/wardrobe-aks-native.mjs';
import {standardBuild} from './cabinet_assets/planner/case-fasteners.mjs';

const require = createRequire(import.meta.url);
const D = require('./ui_assets/studio/design.js');
globalThis.StudioDesign = D; // geometry.js is shared with the browser.
const F = require('./ui_assets/studio/geometry.js');

const invalid = 'Проверьте параметры проекта в студии.';
function check(ok) {
  if (!ok) throw Error(invalid);
}
function exactKeys(value, keys) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)));
}
const within = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const triple = a => Array.isArray(a) && a.length === 3;

function rebuild(input) {
  check(typeof input?.type === 'string' && ['slide','rack','ward','kit'].includes(input.type));
  if(Object.hasOwn(input,'plan')){
    check(D.validDesign(input));
    const s = D.clone(input);
    if(s.type==='slide'){
      s.offset=D.tracks(s).home;
      // Preserve the station's verified R03 path for the original coupe only.
      const base=D.prepare({...s,plan:null});
      if(s.sections.length===3&&s.sections.every(a=>a.id<3)&&JSON.stringify(s.plan)===JSON.stringify(base.plan))delete s.plan;
    }
    return s;
  }
  const s = D.initial(input.type);
  exactKeys(input, Object.keys(s));
  check(triple(input.sections) && within(input.selected, 0, 2));
  const bounds = D.bounds(s);
  for (const axis of ['height', 'depth']) {
    check(within(input[axis], ...bounds[axis]));
    D.setDimension(s, axis, input[axis]);
  }
  const minimum = D.presets[s.type].minimum;
  s.sections = input.sections.map(section => {
    exactKeys(section, ['id','w','show','mat']);
    const {id, w, show, mat} = section;
    check(within(id, 0, 2) && within(w, minimum[id], 1200) && w % 10 === 0 &&
      within(mat, 0, 4) && typeof show === 'boolean');
    check(!show || s.type === 'ward' || s.type === 'kit');
    return {id, w, show, mat};
  });
  check(new Set(s.sections.map(a => a.id)).size === 3 && within(D.total(s), ...bounds.width));
  if (s.type === 'kit') check(s.sections[2].id === 2);
  if (s.type === 'slide') {
    const {leaf, end, home} = D.tracks(s);
    check(within(input.pick, 0, 2) && triple(input.doors) && triple(input.offset) &&
      input.doors.every(v => within(v, 0, 5)) && input.offset.every(v => within(v, 0, end)) &&
      input.offset[2] - input.offset[0] >= leaf);
    s.doors = [...input.doors];
    s.offset = home;
  }
  return s;
}

const plinth = 'Цоколь нижнего ряда';
function sectionsForExport(s, warnings) {
  const size = {...D.dimensions(s),height:D.fullHeight(s)};
  const omitted = new Map();
  const result = [];
  let run=0;
  const cut=s.sections.slice(0,-1).map(a=>run+=a.w).sort((a,b)=>Math.abs(size.width/2-a)-Math.abs(size.width/2-b))[0];
  let split = false;
  for (const part of F.build(s)) {
    const {name,kind,x,y,z,w,h,d} = part;
    check(x >= 0 && y >= 0 && z >= 0 && Math.min(w,h,d) > 0 &&
      x+w <= size.width && y+h <= size.height && z+d <= size.depth);
    if(kind==='appliance'){
      if(name==='Газовая плита')warnings.push('Оставлен проём 600 мм под газовую плиту. Техника в файл не входит.');
      continue;
    }
    if (['rail','frame','leg','pull','light'].includes(kind)) {
      // These small cross sections have no matching verified donor.
      omitted.set(name, (omitted.get(name) || 0) + 1);
      continue;
    }
    check(['panel','back','swing','drawer','sliding','post','worktop','track'].includes(kind));
    if (w > 3000) {
      check((kind === 'worktop' || kind === 'track' || name === plinth) && x === 0 && w === size.width);
      result.push({...part,w:cut,name:name+' · слева'}, {...part,x:cut,w:w-cut,name:name+' · справа'});
      split = true;
    } else result.push(part);
  }
  for (const [name,n] of omitted) warnings.push('Без фрагмента БАЗИС «'+name+'» ('+n+' шт.).');
  if (split) warnings.push((s.type === 'kit' ? 'Столешница и цоколь' : 'Направляющие купе') +
    ' в модели разделены по стыку секций на '+cut+' мм от левого края. Длина превышает 3000 мм.');
  if (s.type === 'rack') warnings.push('Стойки показаны по габаритам профиля без креплений.');
  if (s.type === 'ward') warnings.push('Глубина изделия указана с запасом на ручки. До корпуса '+(size.depth-41)+
    ' мм'+(s.sections.some(a => a.show) ? ', до фасадов '+(size.depth-21)+' мм' : '')+'.');
  if (s.type === 'slide') {
    warnings.push('Двери купе закрыты. Направляющие показаны по габаритам профиля. Ролики и механизмы не установлены.');
    if (F.access(s).custom) warnings.push('Проверьте доступ к ящикам в нестандартных секциях.');
    else if (!F.access(s).fits) warnings.push('Двери купе мешают выдвинуть ящики. Проверьте ширину и порядок секций.');
  }
  return result;
}

function nativePart(part, id, parts, editable) {
  const {name,x,y,z,w,h,d,kind,m} = part;
  const [axis,length,width,thickness] = h <= 40 ? ['horizontal',w,d,h] :
    w <= 40 ? ['side',h,d,w] :
    kind === 'swing' || kind === 'drawer' ? ['front',h,w,d] : ['back',w,h,d];
  const edged = axis === 'front' || name.startsWith('Цоколь') || name === 'Полка';
  const label = kind === 'post' || kind === 'track' ? name+' · габарит профиля' : name;
  // R03 uses the lower rear left corner. The importer takes the centre
  // of the footprint and the bottom elevation in the same mm coordinates.
  const item = blankItem({
    item_id:id, name:label, x:x+w/2, z:z+d/2, elevation_mm:y, rotation:0,
    blank_axis:axis, blank_length_mm:length, blank_width_mm:width, blank_thickness_mm:thickness,
    blank_edge_code:edged ? '1111' : '0000', blank_edge_thickness_mm:1,
  });
  const material = {name:(kind === 'back' ? (editable?(d===18?'ДСП 18 мм · ':'ДВП 4 мм · '):'ХДФ 4 мм · ') : '') + F.material(m), thickness};
  if(part.drawerRole==='bottom'&&h===3)material.name='ЛХДФ 3 мм';
  else if (m < 5 && kind !== 'back') material.article = D.tex[m][2];
  const row = blankNativeItem(item, material);
  check(row.target.width === w && row.target.height === h && row.target.depth === d);
  parts.push(item);
  return row;
}

function buildRows(s, warnings) {
  const preset = D.presets[s.type];
  const single = !s.plan && (s.type === 'slide' || s.type === 'rack');
  const parts = sectionsForExport(s, warnings);
  const counts = Array(14).fill(0), blanks=[], hosts=new Map();
  const bankIndex=new Map(),doorIndex=new Set(),doorBlanks=[],drawerGroups=new Set();
  const drawerParts = ['Фасад ящика','Дно ящика','Левая царга','Правая царга','Задник ящика'];
  let drawers = 0, drawerStart = -drawerParts.length;
  const rows = parts.map((part, i) => {
    const group = single ? 0 : part.group;
    const section = s.sections[group],upper=s.plan?.upper[group-7];
    const id = (s.plan?'studio-custom-':'studio-')+s.type+'-'+(group+1);
    const name = single ? preset.name : section ? preset.name+' · '+(group+1)+' · '+D.sectionName(s,section) :
      upper?'Верхний шкаф '+(group-6):s.type==='slide'?'Двери купе':'Столешница и цоколь';
    const width = single ? D.total(s) : section?.w??upper?.w??D.total(s);
    const jointable=s.plan&&s.type!=='rack'&&(section||upper);
    const key=jointable&&({'Левая стойка':'left','Правая стойка':'right','Дно':'bottom','Крыша':'top',
      'Царга':part.z===50?'rail-rear':'rail-front'})[part.name];
    let role=key;
    if(jointable&&part.name==='Полка')role='shelf-'+i;
    if(jointable&&part.kind==='swing'){
      role=doorIndex.has(id)?'door-right':'door-left';doorIndex.add(id);
    }
    if(part.drawerRole){
      if(part.kind==='drawer')bankIndex.set(id,(bankIndex.get(id)??-1)+1);
      role='drawer-0-'+bankIndex.get(id)+'-'+part.drawerRole;
    }
    const row = nativePart(part, id+':'+(role||'part-'+(i+1)),blanks,!!s.plan);
    if(jointable){
      const cabinet=blanks.at(-1),kitchenBase=s.type==='kit'&&!upper;
      cabinet.assistant_carcass={group_id:id,spec:{width,height:upper?s.plan.upperH:s.height,
        depth:upper?s.plan.upperD-20:s.depth-(kitchenBase?90:s.type==='slide'?90:41),
        thickness:18,sections:1,recipe:'shelves',joints:standardBuild(),...(kitchenBase?{kitchenModel:'base-swing'}:{})}};
      if(key&&key!=='left'&&key!=='right'||part.name==='Полка'){
        cabinet.blank_binding={left_id:id+':left',right_id:id+':right'};
        if(part.name==='Полка')cabinet.blank_shelf='board/cam_dowel';
      }
      if(part.kind==='swing')doorBlanks.push(cabinet);
      if(part.drawerRole)drawerGroups.add(id);
      hosts.set(cabinet.item_id,{id,name,width,group});
    }
    row.index = i+1;
    row.cabinet_block = {id, name, part_name:row.name};
    row.assembly_module = {number:group+1, name, width, part:++counts[group], item:row.blank_item_id};
    // Geometry emits each face followed by its four panels. Check the
    // complete sequence so a future change cannot silently regroup a drawer.
    if (part.kind === 'drawer') {
      check(i - drawerStart >= drawerParts.length && i+drawerParts.length <= parts.length);
      drawerStart = i;
      drawers++;
    }
    if(part.drawerRole){
      check(parts[drawerStart].group===part.group);
      row.cabinet_block.drawer_key='drawer-'+drawers;
      row.cabinet_block.drawer_name='Шуфляда '+drawers;
    }else if (i - drawerStart < drawerParts.length) {
      check(parts[drawerStart].group === part.group && part.name === drawerParts[i-drawerStart]);
      row.cabinet_block.drawer_key = 'drawer-'+drawers;
      row.cabinet_block.drawer_name = 'Шуфляда '+drawers;
    }
    return row;
  });
  if(!s.plan)check(drawers === 3);
  else{
    check(drawers===s.plan.lower.flatMap(a=>a.items).filter(v=>v.k==='drawer').length);
    // Resolve donors and drilling from the very same workshop rules as the planner.
    const fittings=nativeCarcassJoints(blanks);
    const supplier=s.plan.supplier;
    for(const id of drawerGroups){
      if(supplier!=='AKS'||s.plan.runner===2){
        warnings.push('Ящики · '+hosts.get(id+':left').name+' · проверьте присадку выбранных направляющих у поставщика. Механизмы не добавлены.');
        continue;
      }
      const members=blanks.filter(a=>a.assistant_carcass?.group_id===id);
      const bank={kind:'internal',railFamily:s.plan.runner===1?'concealed':'ball',opening:'soft',
        faces:Array.from({length:bankIndex.get(id)+1},()=>({}))};
      for(const a of members)a.assistant_carcass.spec.drawerBanks=[bank];
      fittings.push(...wardrobeHardware(members));
    }
    for(const door of doorBlanks){
      const {group_id:id,spec}=door.assistant_carcass;
      if(drawerGroups.has(id)||door.height>2400||!['AKS','Blum'].includes(supplier)){
        if(door.item_id.endsWith(':door-left'))warnings.push(hosts.get(door.item_id).name+' · петли требуют проверки посадки и не включены.');
        continue;
      }
      const hinge={article:supplier==='Blum'?'71B3550':'112595'};
      spec.front={swing:'pair',offset:90,autoHinges:true,hinges:{'door-left':hinge,'door-right':hinge}};
      fittings.push(...nativeDoorHinges(door,blanks));
    }
    for(const joint of fittings){
      const {id,name,width,group}=hosts.get(joint.joined_panel_id);
      check(hosts.get(joint.host_blank_id)?.id===id);
      rows.push({...joint,index:rows.length+1,cabinet_block:{id,name,part_name:joint.name},
        assembly_module:{number:group+1,name,width,part:++counts[group],item:joint.joined_panel_id}});
    }
  }
  return rows;
}

export function nativeStudio(data) {
  exactKeys(data, ['design','project','note']);
  const {design, project, note} = data;
  check(typeof project === 'string' && project.length <= 70 && !/[\p{Cc}\p{Cs}]/u.test(project));
  check(typeof note === 'string' && note.length <= 400 && !/[\p{Cc}\p{Cs}]/u.test(note.replace(/[\n\r\t]/g,'')));
  const s = rebuild(design);
  const room = {...D.dimensions(s),height:D.fullHeight(s)};
  const warnings = s.plan?[
    'Модель для проверки. '+(s.type!=='rack'?'Крепёж корпуса и полок по правилам конструктора. ':'')+'Проверьте присадку, кромки, зазоры и соответствие комплектующих до изготовления.',
    'Фурнитура по проекту · '+s.plan.supplier+' · '+D.runnerNames[s.plan.runner]+(s.plan.soft?' · с доводчиком':'')+' · '+D.handles[s.plan.handle]+'.',
  ]:['Эскиз для редактирования. Без присадки, крепежа, петель и направляющих ящиков. Перед изготовлением проверьте материалы и кромки.'];
  const items = buildRows(s, warnings);
  return {
    format:'martin-forest-bazis-native-v3', minimum_importer:'9.9.91',
    project_name:project.trim() || D.presets[s.type].name+' '+room.width, project_note:note,
    exported_at:new Date().toISOString(), room, dimensions_mm:[room.width,room.height,room.depth],
    facade_gap_mm:1.5, production_schema:1, editable_b3d:true,
    items, b3d_warnings:warnings, skipped_non_bazis:[],
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    let length = 0;
    const chunks = [];
    for await (const chunk of process.stdin) {
      length += chunk.length;
      check(length <= 16384);
      chunks.push(chunk);
    }
    const body = new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks));
    process.stdout.write(JSON.stringify(nativeStudio(JSON.parse(body))));
  } catch {
    process.stderr.write(invalid);
    process.exitCode = 1;
  }
}
