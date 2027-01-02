/* Shared production geometry. Millimetres throughout; no renderer state. */
'use strict';
(function(root){
  const FACADE_GAP_MM=1.5, MM_TO_WORLD=0.001;
  const WORKSHOP_CORNER=Object.freeze({fillerWidth:120,frontReveal:20,edgeDepth:50,sideClearance:20});
  const mmNumber=v=>Math.round(Number(v)*10)/10;
  // Versioned FR3D donor data. Old donor hashes remain valid through 3d.js legacyBazisById.
  // Reviewed original НМД2-600.(2).fr3d, 2026-10-24: native frame 600 x 820 x 510.
  // Never remap the older 720 x 560 donor or any unknown hash by its name alone.
  const BASE_SOURCE_REVISION=Object.freeze({
    id:'bazis.3079d0656398',previous:'7d6feef0bc55a52460670eaa9f738c2e9764edd947d52ca4269053fd5fed6d29',
    current:'a659d5e7a0da816ef74206ec86c76e09fa3a3c728a7247b80be9bac507b689d2',file:'НМД2-600.(2).fr3d'
  });
  function refreshBaseSource(it){
    // Saved source identity is a pin, never a catalogue upgrade request.
    return it;
  }
  // Exact 18 mm BYSPAN catalogue variants verified 2026-10-24.
  // Defaults are applied only when creating a module, never when loading a project.
  const DEFAULT_MATERIALS=Object.freeze({
    body_variant_id:'71118e45-0ce3-534b-ad68-db1238304f18', // Белый 605 PO
    front_variant_id:'5415b381-3866-5111-8855-e69a584d1da2', // Дуб Каньон 365 SWN
    plinthMaterialId:'389a2abc-c6e2-5214-a41b-60054320d0ff'
  });
  // Finish specified in the workshop's standard 38 mm BAZIS worktop fragments.
  const DEFAULT_WORKTOP_ID='0cb4afc4-e60c-53fd-8409-24777829d031';
  function assembledWorktopBase(it){
    const meta=it.assistant_carcass;
    return it.module_type==='blank'&&Boolean(meta?.spec?.kitchenModel?.startsWith('base-'))&&it.item_id===meta.group_id+(meta.spec.kitchenModel==='base-dishwasher'?':dishwasher-face':':bottom');
  }
  function carriesWorktop(it){
    if(it.countertopEnabled===false)return false;
    if(it.module_type!=='base_cabinet')return assembledWorktopBase(it);
    const source=sourceProduction(it);
    return (!source||source.tier==='base')&&it.depth<=750&&it.worktop_thickness!==0;
  }
  function withDefaultWorktop(it){
    if(it.countertopMaterialId||!carriesWorktop(it))return it;
    const thickness=it.countertopThicknessMm??(it.module_type==='base_cabinet'?it.worktop_thickness:null)??38;
    if(thickness!==38)return it;
    return {...it,countertopMaterialId:DEFAULT_WORKTOP_ID,countertopThicknessMm:thickness,
      ...(it.module_type==='base_cabinet'?{worktop_thickness:thickness}:{})};
  }
  function withWorktopThickness(it,thickness,lookup=()=>null){
    const base=it.module_type==='base_cabinet';
    const old=it.countertopThicknessMm??(base?it.worktop_thickness:null)??38;
    const variant=it.countertopMaterialId;
    const materialThickness=variant===DEFAULT_WORKTOP_ID?38:Number(lookup(variant)?.thickness)||old;
    const next={...it,countertopThicknessMm:thickness,...(base?{worktop_thickness:thickness}:{})};
    if(variant&&materialThickness!==thickness){
      delete next.countertopMaterialId;delete next.countertopStockLengthMm;
    }
    return withDefaultWorktop(next);
  }
  function withDefaultMaterials(it){
    const p=PRODUCTION_MODELS[it.bazis_id];
    return {...withDefaultWorktop(it),
      body_variant_id:it.body_variant_id??DEFAULT_MATERIALS.body_variant_id,
      front_variant_id:it.front_variant_id??(p?.vitrine||p?.open_tall||p?.wall_special?.family.startsWith('vitrine')?null:DEFAULT_MATERIALS.front_variant_id),
      ...(it.base==='wall'?{}:{plinthMaterialId:it.plinthMaterialId??DEFAULT_MATERIALS.plinthMaterialId})
    };
  }
  const kitchenBase={
    tier:'base',native_defaults:{width:600,height:820,depth:510},body_height:720,base_height:100,worktop_thickness:38,scene_depth:510,
    carcass:{type:'bottom_side_two_rails',panel_thickness:18,rail_height:18,rail_depth:80,rail_orientation:'horizontal'},
    back:{type:'overlay_nails',thickness:3,inset:2,material_name:'ЛХДФ 3ММ Белый'},
    facade:{thickness:18,gap_mm:FACADE_GAP_MM,clearance_mm:2}
  };
  const doorBase={...kitchenBase,
    shelves:[{id:'shelf-1',enabled:true,offset_mm:360,thickness:18,width_clearance:36,depth_clearance:1,source_component:'_Базовые Элементы\\05.Общие элементы\\Наполнение\\Секции полок\\Полка на конферматы.fr3d'}]
  };
  const pilotDoor=(label,key,sha,sides)=>({...doorBase,label,key,source_sha256:sha,
    doors:sides.map(side=>({side,hinge_count:2,open_angle:105})),hardware:{
      hinge_name:'Петля накладная с доводчиком 48мм h2 clip-on PRIME (саморезы, заглушки)',
      hinge_article:'112602',hinge_count:2*sides.length,items:[
        {key:'support-base-h5',name:'Основание для кухонной опоры крепление Н5 под саморезы',article:'840 00 P2 H5 00',quantity:2,unit:'pcs'},
        {key:'support-h100',name:'Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',article:'415 10 P2 0Z 02',quantity:2,unit:'pcs'},
        {key:'plastic-leg-100',name:'1031 Ножка пластиковая без базы, высота 100 мм',article:'05.0360',quantity:2,unit:'pcs'},
        {key:'plastic-leg-base',name:'1031 База для пластиковой ножки с упором под саморез',article:'05.0360',quantity:2,unit:'pcs'},
        {key:'clip-plate',name:'Площадка клипсы усиленной (06.152)',article:'06.080',quantity:2,unit:'pcs'},
        {key:'clip-heavy',name:'Клипса усиленная',article:'06.152',quantity:2,unit:'pcs'},
        {key:'confirmat-7x50',name:'Конфермат 7х50 мм,Zn',quantity:12,unit:'pcs'},
        {key:'nails-1.4x25',name:'Гвозди 1,4*25 РМЗ',article:'16181',quantity:51,unit:'pcs'},
        {key:'screw-5x30',name:'Саморез универсальный 5,0*30 желтый цинк AKS',article:'12867',quantity:4,unit:'pcs'}
      ]}});
  const DRAWER_SLIDE_RULE=Object.freeze({
    mode:'native_fr3d_parameter_table',depth_drives_slide:true,
    control_points:{
      250:[[250,0],[300,1],[1000,0]],
      300:[[300,0],[350,1],[1000,0]],
      350:[[350,0],[400,1],[1000,0]],
      400:[[400,0],[450,1],[1000,0]],
      450:[[450,0],[500,1],[1000,0]],
      500:[[500,0],[550,1],[1000,0]],
      550:[[550,0],[600,1],[1000,0]],
      600:[[600,0],[1000,1]]
    }
  });
  const drawerHardwareItems=count=>[
    {key:'confirmat-7x50',name:'Конфермат 7х50 мм,Zn',quantity:24,unit:'pcs'},
    {key:'support-base-h5',name:'Основание для кухонной опоры крепление Н5 под саморезы',quantity:2,unit:'pcs'},
    {key:'support-h100',name:'Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',quantity:2,unit:'pcs'},
    {key:'plastic-leg-100',name:'1031 Ножка пластиковая без базы, высота 100 мм',quantity:2,unit:'pcs'},
    {key:'plastic-leg-base',name:'1031 База для пластиковой ножки с упором под саморез',quantity:2,unit:'pcs'},
    {key:'clip-plate',name:'Площадка клипсы усиленной (06.152)',quantity:2,unit:'pcs'},
    {key:'clip-heavy',name:'Клипса усиленная',quantity:2,unit:'pcs'},
    {key:'nails-1.4x25',name:'Гвозди 1,4*25 РМЗ',quantity:51,unit:'pcs'},
    {key:'screw-5x30',name:'Саморез универсальный 5,0*30 желтый цинк AKS',quantity:count===2?10:13,unit:'pcs'},
    {key:'screw-3.5x16-d5',name:'Шурупы 3.5х16 д5',quantity:count*3,unit:'pcs'},
    {key:'screw-3.5x16-zn',name:'Шуруп 3.5х16 мм,Zn',quantity:count*18,unit:'pcs'}
  ];
  const pilotDrawer=(label,key,sha,source_file,heights)=>({...kitchenBase,label,key,source_sha256:sha,source_file,
    carcass:{...kitchenBase.carcass,material_name:'ЛДСП- БЕЛЫЙ'},
    facade:{...kitchenBase.facade,material_name:'Evagloss P004'},
    front:{kind:'drawers',count:heights.length},shelves:[],doors:[],
    front_layout:{kind:'drawer',heights,gaps:heights.length===2?[1.5,3,1.5]:[1.5,2,2,1.5]},
    drawer_box:{panel_thickness:18,bottom_thickness:3,facade_to_box_delta:57,
      front_back_width_clearance:99,side_depth_clearance:10,bottom_width_clearance:67,bottom_depth_clearance:14,
      material_name:'ЛДСП- БЕЛЫЙ',bottom_material_name:'ЛХДФ 3ММ Белый'},
    hardware:{drawer_system:'AKS',slide_type:'ball_bearing_soft_close',native_slide_length_mm:500,
      slide_length_mm:500,slide_rule:DRAWER_SLIDE_RULE,drawer_count:heights.length,items:drawerHardwareItems(heights.length)}
  });
  const wallBase={
    tier:'wall',native_defaults:{width:600,height:720,depth:317},body_height:720,base_height:0,worktop_thickness:0,scene_depth:317,
    carcass:{type:'wall_box',panel_thickness:18,material_name:'ЛДСП- БЕЛЫЙ'},
    back:{type:'overlay_nails',thickness:3,inset:2,material_name:'ЛХДФ 3ММ Белый'},
    facade:{thickness:18,gap_mm:FACADE_GAP_MM,clearance_mm:2,material_name:'Evagloss P004'},
    shelves:[{id:'shelf-1',enabled:true,offset_mm:360,thickness:18,width_clearance:38,depth_clearance:0}]
  };
  const wallHardware=(sides,extra=[])=>({hinge_name:'Петля накладная с доводчиком 48мм h2 clip-on PRIME (саморезы, заглушки)',
    hinge_article:null,hinge_count:2*sides.length,items:[
      {key:'confirmat-7x50',name:'Конфермат 7х50 мм,Zn',quantity:8,unit:'pcs'},
      {key:'hanger-white',name:'Навес простой, белый',quantity:2,unit:'pcs'},
      {key:'screw-3x30',name:'Шуруп 3*30 мм,Zn',quantity:4,unit:'pcs'},
      {key:'nails-1.4x25',name:'Гвозди 1,4*25 РМЗ',quantity:52,unit:'pcs'},
      ...extra
    ]});
  const wallDoor=(label,key,sha,source_file,sides)=>({...wallBase,label,key,source_sha256:sha,source_file,
    shelf_rule:{threshold_mm:850,base_count:1,tall_count:2,mode:'even'},
    doors:sides.map(side=>({side,hinge_count:2,open_angle:null})),hardware:wallHardware(sides)});
  const wallDryer=(label,key,sha,source_file,sides)=>({...wallBase,label,key,source_sha256:sha,source_file,
    shelves:[],shelf_rule:{threshold_mm:850,base_count:0,tall_count:1,mode:'upper'},
    dryer:{manufacturer:'AKS',series:'MOUNT',width_equals_module:true,width_step_mm:100},
    doors:sides.map(side=>({side,hinge_count:2,open_angle:null})),
    hardware:wallHardware(sides,[{key:'dish-dryer',name:'Сушка для посуды 600 MOUNT, белый AKS',quantity:1,unit:'pcs',width_mm:600}])});
  const freeze=value=>{Object.values(value).forEach(v=>{if(v&&typeof v==='object')freeze(v);});return Object.freeze(value);};
  const PILOT_PRODUCTION=freeze({
    'bazis.0211e4f77fc4':pilotDoor('Д1 L','base.standard.d1.left.600','7d029606fafc89c7a7f060106a3f2d30a8c4224a304a904bbfeffe3675645d64',['left']),
    'bazis.784bf9af84f8':pilotDoor('Д1 P','base.standard.d1.right.600','5ffe31ba623db8b5cdc3d7e65811d6b162da40ef96f30554e9030b2d764c7eeb',['right']),
    'bazis.3079d0656398':{...pilotDoor('Д2','base.standard.d2.600',BASE_SOURCE_REVISION.current,['left','right']),
      source_file:BASE_SOURCE_REVISION.file,facade:{...kitchenBase.facade,clearance_mm:0},shelf_depth_origin:'rear'},
    'bazis.39f282e08f0c':pilotDrawer('Нижний 2 ящика · с доводчиком','base.standard.drawers2.softclose.600','f5f5c16f716ba2716f829ba6860768ce09667e540a7135265dc6f182a7fc24b2','НМРШ2-600.З.С 3мм Гвозди Шариковые напр с довод.(1).fr3d',[357,357]),
    'bazis.5f5697e39e27':pilotDrawer('Нижний 3 ящика · с доводчиком','base.standard.drawers3.softclose.600','f1db2bfd1400b00c073ec4fc3598412fbf4532bde75d11968ae1beabda6e1ac0','НМРШ3-600.З.С 3мм Гвозди Шариковые напр с довод.(1).fr3d',[357,178,178])
  });
  const WALL_PRODUCTION=freeze({
    'bazis.858266606bc5':wallDoor('ВМД1 L','wall.standard.d1.left.600','858266606bc5e6f36a96635c155beb8f86161ce869956a8f961f27406db7ebc2','ВМД1-600. отк L.fr3d',['left']),
    'bazis.2175c60e84a6':wallDoor('ВМД1 P','wall.standard.d1.right.600','2175c60e84a6eb6eeefa62eaddc611f2180b6a3060a0ea3aa1b5305ffbcc6ed5','ВМД1-600. отк P.fr3d',['right']),
    'bazis.877ba2f68d92':wallDoor('ВМД2','wall.standard.d2.600','877ba2f68d92a70a6eab2c792300e3fea8cc126ab9fbc8966f36b6f2d52ffad3','ВМД2-600..fr3d',['left','right']),
    'bazis.b89bf9852860':wallDryer('ВМД1 L · Сушка','wall.dryer.d1.left.600','b89bf98528601e2bc74e52bc19cc6904a20ff90ed6f0785c1d599c7aac4250fd','ВМД1-600. отк L. (Сушка).fr3d',['left']),
    'bazis.60f79b573cd1':wallDryer('ВМД1 P · Сушка','wall.dryer.d1.right.600','64168cb3b82bd05c533c02bf4d95827feb75ec63ee99163a0fef60b5d97b9d6d','ВМД1-600. отк P. (Сушка).fr3d',['right']),
    'bazis.1ac4fadd97b7':wallDryer('ВМД2 · Сушка','wall.dryer.d2.600','91798c16d11b2f26e2126c9e6064b4deb737eb1d34394db6b815510a12fedba0','ВМД2-600.(Сушка).fr3d',['left','right'])
  });
  // Source: 2026-10-05 FR3D + panel/hardware specifications. No invented articles.
  const sinkDoor=(label,key,sha,file,sides)=>({...kitchenBase,label,key,source_sha256:sha,source_file:file,
    carcass:{type:'sink_three_vertical_rails',panel_thickness:18,rail_height:80,rail_depth:18,rail_orientation:'vertical',material_name:'ЛДСП- БЕЛЫЙ'},
    facade:{...kitchenBase.facade,clearance_mm:0,material_name:'Evagloss P004'},
    back:null,shelves:[],doors:sides.map(side=>({side,hinge_count:2,open_angle:105})),
    hardware:{hinge_name:'Петля накладная с доводчиком 48мм h2 clip-on PRIME (саморезы, заглушки) (упак.-2шт.)',hinge_count:2*sides.length,items:[
      {key:'plastic-leg-base',name:'1031 База для пластиковой ножки с упором под саморез',quantity:2,unit:'pcs'},
      {key:'plastic-leg-100',name:'1031 Ножка пластиковая без базы, высота 100 мм',quantity:2,unit:'pcs'},
      {key:'clip-heavy',name:'Клипса усиленная',quantity:2,unit:'pcs'},
      {key:'confirmat-7x50',name:'Конфермат 7х50 мм,Zn',quantity:10,unit:'pcs'},
      {key:'support-h100',name:'Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',quantity:2,unit:'pcs'},
      {key:'support-base-h5',name:'Основание для кухонной опоры крепление Н5 под саморезы',quantity:2,unit:'pcs'},
      {key:'clip-plate',name:'Площадка клипсы усиленной (06.152)',quantity:2,unit:'pcs'},
      {key:'angle-cast',name:'Уголок №1 (литой)',quantity:4,unit:'pcs'},
      {key:'screw-3.5x16-zn',name:'Шуруп 3.5х16 мм,Zn',quantity:8,unit:'pcs'}]}});
  const SPECIAL_BASE_PRODUCTION=freeze({
    'bazis.facfa0cd038b':sinkDoor('НМД1 L · Мойка','base.sink.d1.left.600','bbba352bdfc26ec529ecef60d927f00420974d974ac96a936e6f966a62f88f48','НМД1-600. Отк L Мойка.fr3d',['left']),
    'bazis.b226370aab54':sinkDoor('НМД1 P · Мойка','base.sink.d1.right.600','98456bd9400b38b245301722500677efdaadb6410ccd622c2b34980962f756b8','НМД1-600. Отк P Мойка.fr3d',['right']),
    'bazis.5731630ddd87':sinkDoor('НМД2 · Мойка','base.sink.d2.600','8c04f7bcfd7dce2c1209f7f2c2b5b3d88769fbe98b11d3ef2de086380bb0f58a','НМД2-600.Мойка(1).fr3d',['left','right']),
    'bazis.9e77f4333545':{...kitchenBase,label:'НШД-600 · ниша 595',key:'base.oven.drawer.600',
      source_sha256:'7de5d86b28ad697749e0e47f5f313da2df667817910500dfe4fd569641680206',source_file:'НШД-600. 595мм (1).fr3d',
      native_defaults:{width:600,height:820,depth:500},scene_depth:500,
      constraints:{fixed_width_mm:600,min_body_height_mm:720,niche_height_mm:595},
      carcass:{type:'oven_fixed_niche',panel_thickness:18,bottom_depth_clearance:20,material_name:'ЛДСП- БЕЛЫЙ'},
      facade:{...kitchenBase.facade,clearance_mm:0,material_name:'Evagloss P004'},
      front:{kind:'niche',drawerRows:1},back:null,shelves:[],doors:[],
      drawer_box:{panel_thickness:18,bottom_thickness:3,facade_to_box_delta:56,
        front_back_width_clearance:100,side_depth_clearance:0,bottom_width_clearance:68,bottom_depth_clearance:4,
        center_x_mm:-0.5,wall_bottom_offset_mm:31,bottom_below_walls:true,
        material_name:'ЛДСП- БЕЛЫЙ',bottom_material_name:'ЛХДФ 3ММ Белый'},
      hardware:{drawer_system:'AKS PLUS',slide_type:'ball_bearing',native_slide_length_mm:500,slide_length_mm:500,drawer_count:1,items:[
        {key:'support-base-h5',name:'Основание для кухонной опоры крепление Н5 под саморезы',quantity:4,unit:'pcs'},
        {key:'support-h100',name:'Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',quantity:4,unit:'pcs'},
        {key:'plinth-clip-mount',name:'Крепление клипсы к цоколю из ДСП',quantity:2,unit:'pcs'},
        {key:'plinth-clip',name:'Клипса к пластиковой ножке (универсальная, без крепления)',quantity:2,unit:'pcs'},
        {key:'confirmat-7x50',name:'Конфермат 7х50 мм,Zn',quantity:12,unit:'pcs'},
        {key:'screw-5x30',name:'Саморез универсальный 5,0*30 желтый цинк (уп/0,5тыс.шт) AKS',quantity:2,unit:'pcs'},
        {key:'screw-3.5x16-d5',name:'Шурупы 3.5х16 д5',quantity:2,unit:'pcs'},
        {key:'screw-3.5x16-zn',name:'Шуруп 3.5х16 мм,Zn',quantity:16,unit:'pcs'}]}}
  });
  // FR3D 2026-10-07: the 1000 mm installation frame includes 50 mm of EMPTY
  // space at local left. The actual bottom is 950 x 510, not a 1000 mm board.
  const CORNER_VARIANTS=freeze(root.MF_CORNER_VARIANTS||[]);
  const CORNER_FAMILY=freeze({key:'base.corner',label:'Нижний угловой шкаф',default_id:'bazis.a310afbf587f'});
  const cornerModel=v=>({...kitchenBase,label:v.label,key:`base.corner.${v.purpose}.d${v.door_count}.${v.side}.1000`,
    source_file:v.source_file,source_sha256:v.source_sha256,
    native_defaults:{width:1000,height:820,depth:510},scene_depth:510,resize:true,
    limits:{w:[800,v.door_count===1?1231:1834],h:[700,1100],d:[450,700]},
    corner:{side:v.side,purpose:v.purpose,door_count:v.door_count,split_blind:true,
      wall_gap_mm:50,blind_width_mm:578,blind_front_width_mm:120,door_start_mm:629.5,door_right_gap_mm:1.5,
      vertical_gap_mm:1.5,filler_depth_mm:50,front_extension_mm:68,return_body_depth_mm:510},
    constraints:{max_door_width_mm:600,wall_gap_mm:50},
    carcass:{type:v.purpose==='sink'?'sink_three_vertical_rails':'bottom_side_two_rails',panel_thickness:18,
      rail_height:v.purpose==='sink'?80:18,rail_depth:v.purpose==='sink'?18:80,
      front_rail_depth:90,rail_orientation:v.purpose==='sink'?'vertical':'horizontal',material_name:'ЛДСП- БЕЛЫЙ'},
    facade:{...kitchenBase.facade,clearance_mm:0,vertical_gap_mm:1.5,material_name:'Evagloss P004'},
    front:{kind:'doors',count:v.door_count},
    doors:Array.from({length:v.door_count},(_,i)=>({side:i===0?v.side:v.side==='left'?'right':'left',hinge_count:2,open_angle:i===0?90:105})),
    back:v.purpose==='shelf'?{...kitchenBase.back}:null,
    shelves:v.purpose==='shelf'?[{id:'shelf-1',enabled:true,offset_mm:360,thickness:18,width_clearance:86,depth_clearance:0}]:[],
    hardware:{hinge_count:v.door_count*2,hinges_in_items:true,shelf_fixing:'confirmat',items:v.hardware_items}
  });
  const CORNER_PRODUCTION=freeze({
    'bazis.b4420a0b4bbc':{...kitchenBase,label:'НМУ-1000 Д1 L · Мойка',key:'base.corner.sink.d1.left.1000',
      source_file:'НМУ-1000. Д1 (Мойка) L(1).fr3d',source_sha256:'e5145e6878304cde87b0344685ac309ed92302216394e01c6bb2fbdebb5b7b60',
      native_defaults:{width:1000,height:820,depth:510},scene_depth:510,resize:true,
      limits:{w:[800,1231],h:[700,1100],d:[450,700]},
      corner:{side:'left',wall_gap_mm:50,blind_width_mm:578,door_start_mm:629.5,door_right_gap_mm:1.5,
        vertical_gap_mm:2,filler_depth_mm:50,front_extension_mm:68,return_body_depth_mm:510},
      constraints:{max_door_width_mm:600,wall_gap_mm:50},
      carcass:{type:'sink_three_vertical_rails',panel_thickness:18,rail_height:80,rail_depth:18,rail_orientation:'vertical',material_name:'ЛДСП- БЕЛЫЙ'},
      facade:{...kitchenBase.facade,clearance_mm:0,vertical_gap_mm:2,material_name:'Evagloss P004'},
      front:{kind:'doors',count:1},doors:[{side:'left',hinge_count:2,open_angle:90}],back:null,shelves:[],
      hardware:{hinge_name:'Петля гидравлическая HCKT под фальшпанель с эксцентриком, Clip-On H=0',hinge_count:2,items:[
        {key:'angle-cast',name:'Уголок №1 (литой)',quantity:6,unit:'pcs'},
        {key:'screw-3.5x16-zn',name:'Шуруп 3.5х16 мм,Zn',quantity:12,unit:'pcs'},
        {key:'confirmat-7x50',name:'Конфермат 7х50 мм,Zn',quantity:10,unit:'pcs'},
        {key:'support-base-h5',name:'Основание для кухонной опоры крепление Н5 под саморезы',quantity:3,unit:'pcs'},
        {key:'support-h100',name:'Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',quantity:3,unit:'pcs'},
        {key:'plastic-leg-100',name:'1031 Ножка пластиковая без базы, высота 100 мм',quantity:3,unit:'pcs'},
        {key:'plastic-leg-base',name:'1031 База для пластиковой ножки с упором под саморез',quantity:3,unit:'pcs'},
        {key:'clip-plate',name:'Площадка клипсы усиленной (06.152)',quantity:3,unit:'pcs'},
        {key:'clip-heavy',name:'Клипса усиленная',quantity:3,unit:'pcs'},
        {key:'euroscrew-marcopol',name:'Стяжка-евровинт с потайной головкой под шестигранник, оцинкованный, Marcopol',quantity:5,unit:'pcs'},
        {key:'screw-4x16',name:'Шуруп 4х16',quantity:4,unit:'pcs'}]}},
    ...Object.fromEntries(CORNER_VARIANTS.map(v=>[v.id,cornerModel(v)]))
  });
  const TALL_VARIANTS=freeze(root.MF_TALL_VARIANTS||[]);
  const TALL_FAMILY=freeze({key:'tall.shelves',label:'Пенал с полками ПН-600',default_id:'bazis.107f19943761'});
  const APPLIANCE_TALL_VARIANTS=freeze(root.MF_APPLIANCE_TALL_VARIANTS||[]);
  const APPLIANCE_TALL_FAMILY=freeze({key:'tall.appliance',label:'Пенал под технику ПН-600',default_id:APPLIANCE_TALL_VARIANTS.find(v=>v.row_height===820&&v.layout==='door_oven'&&v.opening==='left')?.id});
  const TALL_GOLA_VARIANTS=freeze(root.MF_TALL_GOLA_VARIANTS||[]);
  const TALL_GOLA_FAMILY=freeze({key:'tall.gola',label:'Пенал Gola',default_id:TALL_GOLA_VARIANTS.find(v=>v.row_height===820&&v.layout==='door_oven'&&v.opening==='left')?.id});
  const allTallVariants=[...TALL_VARIANTS,...APPLIANCE_TALL_VARIANTS,...TALL_GOLA_VARIANTS];
  const tallFamily=v=>v?.execution==='gola'?TALL_GOLA_FAMILY:v?.family==='appliance'?APPLIANCE_TALL_FAMILY:TALL_FAMILY;
  const applianceTallModel=v=>({tier:'tall',label:v.label,key:`tall.appliance.${v.layout}.${v.row_height}.${v.opening}`,
    source_file:v.source_file,source_sha256:v.source_sha256,
    native_defaults:{width:600,height:v.native_height,depth:600},body_height:v.native_height-100,base_height:100,worktop_thickness:0,scene_depth:600,
    resize:true,limits:{w:[600,600],h:[v.min_height,2800],d:[500,700]},
    tall:{...v,horizontal_gap_mm:1.5},
    carcass:{type:'tall_appliance',panel_thickness:18,material_name:'ЛДСП- БЕЛЫЙ'},
    facade:{thickness:18,gap_mm:1.5,clearance_mm:0,material_name:'Evagloss P004'},
    back:{type:'groove',thickness:3,material_name:'ЛХДФ 3ММ Белый'},shelves:[],front:{kind:v.drawer?'combo':'doors',count:2},
    doors:v.panels.filter(p=>p.kind==='door').map(p=>({side:v.opening,hinge_count:p.hinge_count,open_angle:105})),
    hardware:{hinge_count:v.hardware_items.filter(h=>h.name.startsWith('Петля')).reduce((n,h)=>n+h.quantity,0),hinges_in_items:true,native_fixed_items:true,items:v.hardware_items}
  });
  const tallModel=v=>({tier:'tall',label:v.label,key:`tall.shelves.${v.row_height}.${v.opening}`,
    source_file:v.source_file,source_sha256:v.source_sha256,
    native_defaults:{width:600,height:2000,depth:600},body_height:1900,base_height:100,worktop_thickness:0,scene_depth:600,
    resize:true,limits:{w:[300,v.doors_per_section===2?1200:600],h:[1800,2800],d:[300,700]},
    tall:{row_height:v.row_height,opening:v.opening,doors_per_section:v.doors_per_section,
      fixed_shelf_y:v.fixed_shelf_y,upper_shelves:v.upper_shelves,horizontal_gap_mm:1.5},
    carcass:{type:'tall_shelves',panel_thickness:18,material_name:'ЛДСП- БЕЛЫЙ'},
    facade:{thickness:18,gap_mm:1.5,clearance_mm:0,material_name:'Evagloss P004'},
    back:{type:'overlay_nails',thickness:3,inset:1.5,material_name:'ЛХДФ 3ММ Белый'},shelves:[],
    front:{kind:'doors',count:v.doors_per_section*2},
    doors:[2,3].flatMap(hinge_count=>Array.from({length:v.doors_per_section},(_,i)=>({
      side:v.opening==='double'?(i===0?'left':'right'):v.opening,hinge_count,open_angle:105}))),
    hardware:{hinge_count:v.doors_per_section*5,hinges_in_items:true,native_fixed_items:true,items:v.hardware_items}
  });
  function tallGolaModel(v){
    const p=applianceTallModel(v),storage=v.layout==='storage';
    return {...p,key:`tall.gola.${v.layout}.${v.row_height}.${v.opening}`,
      limits:{w:storage?[300,v.doors_per_section===2?1200:600]:[600,600],h:[v.min_height,2800],d:[storage?300:500,700]},
      carcass:{...p.carcass,type:'tall_gola'},back:{...p.back,type:storage?'overlay_nails':'groove'},
      front:{kind:v.drawer?'combo':'doors',count:v.panels.filter(p=>p.role==='front').length},
      doors:v.panels.filter(p=>p.kind==='door').map(p=>({side:v.opening==='double'?(p.center[0]<0?'left':'right'):v.opening,hinge_count:p.hinge_count,open_angle:105}))};
  }
  const TALL_PRODUCTION=freeze(Object.fromEntries(allTallVariants.map(v=>[v.id,v.execution==='gola'?tallGolaModel(v):v.family==='appliance'?applianceTallModel(v):tallModel(v)])));
  const VITRINE=root.MF_VITRINE,VITRINE_VARIANTS=freeze(VITRINE?.variants||[]),VITRINE_FAMILY=freeze(VITRINE?.family||{});
  const VITRINE_PRODUCTION=freeze(Object.fromEntries(VITRINE_VARIANTS.map(v=>[v.id,VITRINE.model(v)])));
  const DRAWER_PRODUCTION=freeze(Object.fromEntries((root.MF_DRAWERS?.variants||[]).map(v=>[v.id,root.MF_DRAWERS.model(v)])));
  const UPPER_PRODUCTION=freeze(Object.fromEntries((root.MF_UPPERS?.all||[]).map(v=>[v.id,root.MF_UPPERS.model(v,WALL_PRODUCTION[v.id])])));
  const GOLA_PRODUCTION=freeze(Object.fromEntries((root.MF_GOLA?.variants||[]).map(v=>[v.id,root.MF_GOLA.model(v)])));
  const ACCESSORY_PRODUCTION=freeze(Object.fromEntries((root.MF_ACCESSORIES?.dishwashers||[]).map(v=>[v.id,root.MF_ACCESSORIES.model(v)])));
  const PRODUCTION_MODELS=Object.freeze({...Object.fromEntries((root.MF_MODERN_CABINETS?.variants||[]).map(v=>[v.id,root.MF_MODERN_CABINETS.model(v)])),...Object.fromEntries((root.MF_WALL_SPECIAL?.variants||[]).map(v=>[v.id,root.MF_WALL_SPECIAL.model(v)])),...Object.fromEntries((root.MF_OPEN_TALL?.variants||[]).map(v=>[v.id,root.MF_OPEN_TALL.model(v)])),...Object.fromEntries((root.MF_CARGO?.variants||[]).map(v=>[v.id,root.MF_CARGO.model(v)])),...ACCESSORY_PRODUCTION,...GOLA_PRODUCTION,...Object.fromEntries((root.MF_PULLOUT_DRYERS?.variants||[]).map(v=>[v.id,root.MF_PULLOUT_DRYERS.model(v)])),...DRAWER_PRODUCTION,...VITRINE_PRODUCTION,...PILOT_PRODUCTION,...WALL_PRODUCTION,...UPPER_PRODUCTION,...SPECIAL_BASE_PRODUCTION,...CORNER_PRODUCTION,...TALL_PRODUCTION});
  // Resolve known historical versions without changing the stored module.
  function sourceProduction(it){
    const p=PRODUCTION_MODELS[it?.bazis_id];
    if(!p||!it.bazis_sha256||p.source_sha256===it.bazis_sha256)return p;
    if(p.vitrine){const v=VITRINE.info(it);return v?VITRINE.model(v):null;}
    if(p.pullout_dryer){const v=root.MF_PULLOUT_DRYERS.info(it);return v?root.MF_PULLOUT_DRYERS.model(v):null;}
    if(p.upper){const v=root.MF_UPPERS.info(it);return v?{...p,source_sha256:v.source_sha256,source_file:it.bazis_file||v.source_file,upper:v}:null;}
    return null;
  }

  function tallVariantInfo(it){return allTallVariants.find(v=>v.id===it?.bazis_id&&v.source_sha256===it.bazis_sha256)||null;}
  function tallVariant(it,patch,catalogue){
    const current=tallVariantInfo(it);
    if(!current)throw new Error('Исходный вариант пенала не найден');
    const options={row_height:current.row_height,opening:current.opening,layout:current.layout,...patch};
    if(current.execution==='gola'&&options.layout!=='storage'&&options.opening==='double')options.opening='left';
    const next=allTallVariants.find(v=>(current.execution==='gola'?v.execution==='gola':v.execution!=='gola'&&v.family===current.family)&&v.row_height===options.row_height&&v.opening===options.opening&&v.layout===options.layout);
    const target=next&&catalogue.find(m=>m.id===next.id);
    if(!target||target.source_sha256!==next.source_sha256)throw new Error('Исходный вариант пенала не найден');
    const suffix=String(it.name||'').slice(current.label.length),automatic=String(it.name||'').startsWith(current.label)&&(!suffix||/^ \d+$/.test(suffix));
    const result={...it,bazis_id:next.id,bazis_file:next.source_file,bazis_sha256:next.source_sha256,
      bazis_resize:Boolean(target.resize),name:automatic?next.label+suffix:it.name};
    if(next.family==='appliance'){
      result.height=Math.max(it.height,next.min_height);result.body_height=result.height-100;
      result.layout=next.drawer?'combo':'doors';result.drawers=next.drawer?1:0;
    }
    if(next.execution==='gola'){
      result.handles='handleless';result.layout=next.drawer?'combo':'doors';result.drawers=next.drawer?1:0;
      result.height=it.height===current.native_height?next.native_height:Math.max(it.height,next.min_height);
      result.body_height=result.height-100;
      if(next.family==='appliance')result.width=600;
    }
    return result;
  }
  function tallUpperShelves(it,p=sourceProduction(it)){
    if(!p?.tall)return [];
    // Null preserves the original donor and previously saved projects.
    if(it.upper_shelf_count==null&&!((p.tall.family==='appliance'||p.tall.execution==='gola')&&it.height!==p.native_defaults.height))return [...p.tall.upper_shelves];
    const count=it.upper_shelf_count??p.tall.upper_shelves.length,t=p.carcass.panel_thickness,bottom=p.tall.upper_bottom??p.tall.row_height,top=it.height-t;
    const gap=(top-bottom-count*t)/(count+1);
    return Array.from({length:count},(_,i)=>bottom+gap+t/2+i*(gap+t));
  }
  function tallShelfAdjustment(it,p=sourceProduction(it)){
    if(!p?.tall)return null;
    const positions=tallUpperShelves(it,p),source=p.tall.upper_shelves;
    const shelvesChanged=positions.length!==source.length||positions.some((y,i)=>Math.abs(y-source[i])>=.001);
    const kit=tallDrawerKit(it,p),drawerChanged=kit&&kit.length_mm!==500;
    if(!shelvesChanged&&!drawerChanged)return null;
    return {kind:shelvesChanged?'tall_upper_shelves':'tall_drawer_depth',requires_manual_native_adjustment:true,count:positions.length,
      centers_from_floor_mm:positions,thickness_mm:p.carcass.panel_thickness,
      ...(drawerChanged?{drawer_length_mm:kit.length_mm,drawer_bottom_depth_mm:kit.length_mm-4,slide_article:kit.article}:{}),
      note:[shelvesChanged?'В родном FR3D вручную измените количество и положение верхних полок по этим отметкам. Нижняя полка и перегородка остаются на месте.':'',drawerChanged?tallDrawerNote(it,p):''].filter(Boolean).join(' ')};
  }
  function tallDrawerKit(it,p=sourceProduction(it)){
    if(p?.tall?.family!=='appliance'||!p.tall.drawer)return null;
    const data=root.MF_APPLIANCE_TALL_DRAWER_KITS,available=it.depth-data.rear_service_mm-data.rear_clearance_mm;
    return [...data.kits].reverse().find(k=>k.length_mm<=available)||null;
  }
  function tallDrawerNote(it,p=sourceProduction(it)){
    const k=tallDrawerKit(it,p);if(!k||k.length_mm===500)return '';
    return `Шуфляда: боковины ${k.length_mm} мм, дно ${k.length_mm-4} мм по глубине; направляющие L-${k.length_mm}, арт. ${k.article}, 1 комплект. В БАЗИС проверить и при необходимости вручную заменить направляющие, укоротить боковины и дно, переместить заднюю стенку ящика по деталировке экспорта.`;
  }
  function tallDefaultId(items,selected,family=TALL_FAMILY){
    const lower=isKitchenModule(selected||{})?selected:[...items].reverse().find(isKitchenModule);
    const row=lower?heights(lower).body_height+100:820;
    const variants=family===TALL_GOLA_FAMILY?TALL_GOLA_VARIANTS:family===APPLIANCE_TALL_FAMILY?APPLIANCE_TALL_VARIANTS:TALL_VARIANTS;
    return variants.find(v=>v.row_height===(row===900?900:820)&&v.opening==='left'&&(!v.layout||v.layout==='door_oven'))?.id||family.default_id;
  }
  // Catalogue families only group verified L/P donors. The scene persists the
  // real donor identity, so existing projects and native imports stay explicit.
  const DOOR_FAMILIES=freeze([
    {key:'base.one-door',label:'Нижний шкаф · 1 дверь',left:'bazis.0211e4f77fc4',right:'bazis.784bf9af84f8'},
    {key:'base.sink.one-door',label:'Нижний под мойку · 1 дверь',left:'bazis.facfa0cd038b',right:'bazis.b226370aab54'},
    {key:'wall.one-door',label:'Верхний шкаф · 1 дверь',left:'bazis.858266606bc5',right:'bazis.2175c60e84a6'},
    {key:'wall.dryer.one-door',label:'Верхний с сушкой · 1 дверь',left:'bazis.b89bf9852860',right:'bazis.60f79b573cd1'}
  ]);
  function doorFamilyById(id){return DOOR_FAMILIES.find(f=>f.left===id||f.right===id)||null;}
  function doorFamily(it){
    const f=doorFamilyById(it?.bazis_id),p=PRODUCTION_MODELS[it?.bazis_id];
    return f&&p&&it.bazis_sha256===p.source_sha256?f:null;
  }
  function doorVariant(it,side,catalogue){
    const f=doorFamily(it);
    if(!f||!['left','right'].includes(side))throw new Error('Для этого модуля нет выбранного варианта открывания');
    const target=catalogue.find(m=>m.id===f[side]),p=PRODUCTION_MODELS[f[side]];
    if(!target||target.source_sha256!==p.source_sha256)throw new Error('Исходный вариант открывания не найден');
    if(it.bazis_id===target.id)return {...it};
    const oldLabel=PRODUCTION_MODELS[it.bazis_id].label;
    // Keep designer names. Only an old automatic name with L/P changes its side.
    const suffix=String(it.name||'').slice(oldLabel.length);
    const automatic=String(it.name||'').startsWith(oldLabel)&&(!suffix||/^ \d+$/.test(suffix));
    return {...it,bazis_id:target.id,bazis_file:target.source_file,bazis_sha256:target.source_sha256,
      bazis_resize:Boolean(target.resize),name:automatic?p.label+suffix:it.name};
  }
  // Only an entire placement envelope or a worktop carrier in body coordinates
  // represents the cabinet. Its individual panels also carry the design metadata.
  function assembledBaseDesign(it){
    if(it?.assemblyWallOffset==null&&it?.assemblyRearGap==null)return null;
    const s=it.assistant_carcass?.spec;
    return s?.kitchenModel?.startsWith('base-')?s:null;
  }
  // Test.b3d: the 50 mm face of the end trim lies parallel to the false panel.
  function handleCorner(s){
    const layout=s?.workshop?.cornerLayout;
    return s?.kitchenModel==='base-corner'&&(layout==='handles'||layout==='auto'&&Boolean(s.workshop.pull)&&!s.front?.topProfile&&!['67698','75975'].includes(s.workshop.pull));
  }
  function cornerReveal(s){
    // Older saved joints include the door gap in the nominal 50 mm. Keep their datum until rebuilt.
    return handleCorner(s)?(s.kitchenStandard>=6?50:50-FACADE_GAP_MM):WORKSHOP_CORNER.frontReveal;
  }
  function flushCorner(s){
    return s?.kitchenModel==='base-corner'&&s.kitchenStandard>=5&&s.workshop.cornerFinish==='edge'&&
      !handleCorner(s)&&(s.workshop.cornerLayout==='profile'||s.front?.topProfile||['67698','75975'].includes(s.workshop.pull));
  }
  function cornerSpec(it){
    const wall=it?.assemblyWallOffset!=null&&it.assistant_carcass?.spec;
    if(wall?.kitchenModel==='wall-corner'&&wall.workshop.cornerFinish)return {
      upper:true,assembledUpper:true,side:wall.workshop.cornerFinish==='vmud'?wall.front.swing:wall.front.swing==='right'?'left':'right',
      return_face_mm:wall.workshop.blind-(wall.workshop.cornerFinish==='vmud'?50:65),
      front_extension_mm:wall.thickness+(wall.workshop.cornerFinish==='vmud'?50:wall.workshop.cornerFinish==='edge'?64:wall.thickness)
    };
    const s=assembledBaseDesign(it);
    if(s?.kitchenModel==='base-corner'&&s.kitchenStandard>=4){
      const onEdge=s.workshop.cornerFinish==='edge';
      return {side:s.front.swing,front_extension_mm:s.thickness,filler_width_mm:WORKSHOP_CORNER.fillerWidth,
        front_reveal_mm:cornerReveal(s),side_clearance_mm:handleCorner(s)?cornerReveal(s):onEdge&&!flushCorner(s)?s.workshop.edgeDepth:s.thickness,
        joint_finish:onEdge?'edge':'applied'};
    }
    if(s?.kitchenModel==='base-corner')return {
      side:s.front.swing==='left'?'right':'left',front_extension_mm:s.thickness,
      side_clearance_mm:WORKSHOP_CORNER.sideClearance,filler_width_mm:s.kitchenStandard>=3?WORKSHOP_CORNER.fillerWidth:64
    };
    const p=sourceProduction(it),v=root.MF_WALL_SPECIAL?.info(it);
    if(v?.family==='corner'){
      const width=v.native_frame.size[0];
      const fillers=v.panels.filter(panel=>panel.name==='Бленда');
      const returnFace=Math.max(...fillers.map(panel=>v.opening==='left'?panel.lo[0]+panel.size[0]:width-panel.lo[0]));
      return {side:v.opening,return_face_mm:returnFace,front_extension_mm:68,filler_depth_mm:50,blind_width_mm:v.panels.filter(p=>p.name==='ФП Планка').reduce((width,p)=>width+p.size[0],0),upper:true};
    }
    return p?.corner&&(!it.bazis_sha256||it.bazis_sha256===p.source_sha256)?p.corner:null;
  }
  function cornerVariantInfo(it){return CORNER_VARIANTS.find(v=>v.id===it?.bazis_id&&v.source_sha256===it.bazis_sha256)||null;}
  function cornerVariant(it,patch,catalogue){
    const current=cornerVariantInfo(it);
    if(!current)throw new Error('Для этого исходного углового модуля переключение недоступно');
    const options={side:current.side,purpose:current.purpose,door_count:current.door_count,...patch};
    const next=CORNER_VARIANTS.find(v=>['side','purpose','door_count'].every(k=>v[k]===options[k]));
    const target=next&&catalogue.find(m=>m.id===next.id);
    if(!target||target.source_sha256!==next.source_sha256)throw new Error('Исходный вариант углового шкафа не найден');
    if(next.id===it.bazis_id)return {...it};
    const suffix=String(it.name||'').slice(current.label.length),automatic=String(it.name||'').startsWith(current.label)&&(!suffix||/^ \d+$/.test(suffix));
    const shelves=it.shelves?.length?it.shelves:PRODUCTION_MODELS[next.id].shelves;
    return {...it,bazis_id:next.id,bazis_file:next.source_file,bazis_sha256:next.source_sha256,bazis_resize:Boolean(target.resize),
      name:automatic?next.label+suffix:it.name,shelves:shelves.map(s=>({...s}))};
  }
  function cornerReturnPlacement(corner,it){
    const c=cornerSpec(corner),mate=assembledBaseDesign(it);
    const upperMate=it.assemblyWallOffset!=null&&['wall-swing','wall-dryer','wall-vitrine'].includes(it.assistant_carcass?.spec.kitchenModel);
    if(!c||cornerSpec(it)||(c.upper?!upperMate&&it.module_type!=='wall_cabinet':!mate&&!isKitchenModule(it)))return null;
    const sign=c.side==='right'?-1:1;
    const body=c.assembledUpper?corner.assistant_carcass.spec:assembledBaseDesign(corner),w=body?.width??corner.width,d=body?.depth??corner.depth;
    const rearGap=it.assemblyWallOffset??it.assemblyRearGap??kitchenSettings(it)?.rearServiceGapMm??c.wall_gap_mm;
    let fromSide=c.assembledUpper?it.depth/2+(it.assemblyWallOffset??0):c.upper?c.return_face_mm-it.depth/2-(upperMate?0:cabinetFrontExtension(it)):rearGap+it.depth/2;
    if(c.front_reveal_mm!=null){
      // Along the blind face the closed return door sets the datum, independent of body depth.
      const projection=it.assemblyFrontProjection??(body.kitchenStandard>=6?sourceFrontProjection(it):cabinetFrontExtension(it));
      const mateFront=(mate?.depth??it.depth)/2+projection-(it.assemblyCenter?.z??0);
      fromSide=body.workshop.blind-c.front_reveal_mm-mateFront;
    }
    const x=sign*(-w/2+fromSide)-(corner.assemblyCenter?.x??0);
    const face=d/2+c.front_extension_mm-(corner.assemblyCenter?.z??0);
    const side=(mate?.width??it.width)/2-sign*(it.assemblyCenter?.x??0);
    if(body&&!c.assembledUpper){
      const bodyBack=fromSide-(it.assemblyCenter?.z??0)-(mate?.depth??it.depth)/2;
      const bodyFront=bodyBack+(mate?.depth??it.depth),blind=body.workshop.blind;
      if(bodyFront<=blind-c.filler_width_mm||bodyBack>=blind)return null;
    }
    const local=rotateXZ(x,face+(c.side_clearance_mm??0)+side,corner.rotation||0);
    return {...it,x:corner.x+local.x,z:corner.z+local.z,rotation:((corner.rotation||0)+(sign===1?270:90))%360};
  }
  function dimensionError(it,template){
    if(it.module_type==='blank'||it.blum_case||it.modus_pa02||it.modus_partition||it.modus_ms161)return '';
    if(it.worktop_thickness&&(it.module_type!=='base_cabinet'||it.depth>750))
      return 'Столешница доступна только нижнему модулю глубиной до 750 мм';
    const known=PRODUCTION_MODELS[it?.bazis_id],p=template?template.production:known,c=p?.constraints;
    if(known?.constraints?.fixed_width_mm&&it.width!==known.constraints.fixed_width_mm)return 'Ширина НШД-600 фиксирована: 600 мм';
    if(c?.min_body_height_mm&&heights(it).body_height<c.min_body_height_mm)return 'Для ниши 595 мм высота корпуса НШД должна быть не меньше '+c.min_body_height_mm+' мм';
    if(p?.modern)return root.MF_MODERN_CABINETS.dimensionError(it);
    if(p?.dishwasher)return root.MF_ACCESSORIES.dimensionError(it);
    if(p?.wall_special)return root.MF_WALL_SPECIAL.dimensionError(it);
    if(p?.open_tall)return root.MF_OPEN_TALL.dimensionError(it);
    if(p?.cargo)return root.MF_CARGO.dimensionError(it);
    if(p?.pullout_dryer)return root.MF_PULLOUT_DRYERS.dimensionError(it);
    if(p?.gola)return root.MF_GOLA.dimensionError(it);
    if(p?.upper)return root.MF_UPPERS.dimensionError(it);
    if(known?.metal_drawers)return root.MF_DRAWERS.dimensionError(it);
    if(p?.vitrine)return VITRINE.dimensionError(it);
    if(p?.tall){
      if(it.upper_shelf_count!=null&&(!Number.isInteger(it.upper_shelf_count)||it.upper_shelf_count<0||it.upper_shelf_count>8))return 'Количество верхних полок — от 0 до 8';
      if(it.base==='wall'||heights(it).base_height!==100)return 'Пенал устанавливается на цоколь 100 мм';
      if(p.tall.execution==='gola'&&it.width<300)return 'Ширина пенала — от 300 мм';
      if(p.tall.family==='appliance'){
        if(it.width!==600||it.depth<500||it.depth>700)return 'Пенал под технику: ширина 600 мм, глубина 500–700 мм';
        if(it.height<p.tall.min_height||it.height>2800)return 'Высота для этой компоновки — от '+p.tall.min_height+' до 2800 мм';
        const count=it.upper_shelf_count??p.tall.upper_shelves.length;
        if(it.height-18-p.tall.upper_bottom-count*18<=0)return 'Полки не помещаются в верхнем отделении';
        return '';
      }
      if(it.width>(p.tall.doors_per_section===2?1200:600))return 'Ширина одной створки — не больше 600 мм';
      if(it.height<1800||it.height>2800)return 'Высота пенала — от 1800 до 2800 мм';
      if(it.depth<300||it.depth>700)return 'Глубина пенала — от 300 до 700 мм';
      return '';
    }
    if(p?.corner){
      const count=p.corner.door_count||1,doorWidth=(it.width-p.corner.door_start_mm-p.corner.door_right_gap_mm-3*(count-1))/count;
      if(doorWidth>600||doorWidth<=0)return 'Ширина дверцы углового модуля — не больше 600 мм';
      return '';
    }
    const front=p?.doors?.length?{kind:'doors',count:p.doors.length}:template?.front;
    if(template?.resize!==false&&((front?.kind==='doors'&&front.count===1)||(front?.kind==='combo'&&front.doors===1))&&it.width>600)
      return 'Ширина модуля с одной дверью — не больше 600 мм';
    return '';
  }

  function productionShelves(it,p=sourceProduction(it)){
    if(p?.modern||p?.wall_special||p?.gola||p?.cargo||p?.open_tall)return [];
    if(p?.upper&&!p.upper.legacy)return root.MF_UPPERS.shelves(it,p);
    if(!p||p.tall||p.vitrine||p.metal_drawers)return [];
    if(p.corner?.purpose==='sink')return [];
    if(!p.shelf_rule)return (it?.shelves??p.shelves??[]).map(x=>({...x}));
    const H=Number(it?.height??p.body_height+p.base_height)-Number(p.base_height||0),r=p.shelf_rule;
    const count=H>r.threshold_mm?r.tall_count:r.base_count;
    if(!count)return [];
    const offsets=r.mode==='upper'?[Math.round(H*2/3)]
      :Array.from({length:count},(_,i)=>Math.round(H*(i+1)/(count+1)));
    return offsets.map((offset_mm,i)=>({id:'shelf-'+(i+1),enabled:true,offset_mm,thickness:18,width_clearance:38,depth_clearance:0,
      source_component:null,material_variant_id:null}));
  }
  function drawerSlideLengthMm(depth){
    const d=Number(depth);
    if(!Number.isFinite(d))return null;
    if(d===510)return 500;
    if(d>=1000)return 600;
    if(d>=600)return 550;
    if(d>=550)return 500;
    if(d>=500)return 450;
    if(d>=450)return 400;
    if(d>=400)return 350;
    if(d>=350)return 300;
    if(d>=300)return 250;
    return null;
  }
  function productionHardware(it,p=sourceProduction(it)){
    const depth=(it.kitchenFilling?.backMount||it.kitchenBackMount)?root.MF_KITCHEN_FILLINGS.drawerDepth(it):it.depth;
    const hardware=sourceHardware(depth===it.depth?it:{...it,depth},p),pull=it.kitchenFilling?.pull&&root.MF_KITCHEN_FILLINGS.fillingPullRow(it);
    if(!pull||!hardware)return hardware;
    return {...hardware,items:[...(hardware.items||[]).filter(h=>!/^ручка/i.test(h.name)),pull]};
  }
  function sourceHardware(it,p){
    if(p?.dishwasher)return root.MF_ACCESSORIES.hardware(it);
    if(p?.modern)return root.MF_MODERN_CABINETS.hardware(it);
    if(p?.wall_special)return root.MF_WALL_SPECIAL.hardware(it,p);
    if(p?.open_tall)return root.MF_OPEN_TALL.hardware(it,p);
    if(p?.cargo)return root.MF_CARGO.hardware(it,p);
    if(p?.pullout_dryer)return root.MF_PULLOUT_DRYERS.hardware(it,p);
    if(p?.gola)return root.MF_GOLA.hardware(it,p);
    if(p?.upper&&!p.upper.legacy)return root.MF_UPPERS.hardware(it,p);
    if(p?.metal_drawers)return root.MF_DRAWERS.hardware(it,p);
    if(p?.vitrine)return VITRINE.hardware(it,p);
    if(!p?.hardware)return null;
    const hw={...p.hardware,items:(p.hardware.items||[]).map(x=>({...x}))};
    if(hw.slide_rule){
      hw.slide_selection='native_auto_by_depth';
      hw.slide_length_mm=drawerSlideLengthMm(it?.depth);
    }
    if(p.dryer){
      const width=Number(it?.width)||p.native_defaults.width;
      hw.items=hw.items.map(x=>x.key==='dish-dryer'?{...x,width_mm:width,name:'Сушка для посуды '+width+' MOUNT, белый AKS'}:x);
    }
    if(p.tall){
      const support=hw.items.find(x=>x.key==='shelf-support-marcopol');
      if(support)support.quantity=p.tall.execution==='gola'?support.quantity+4*(tallUpperShelves(it,p).length-p.tall.upper_shelves.length):tallUpperShelves(it,p).length*4;
      const kit=tallDrawerKit(it,p);
      if(kit&&kit.length_mm!==500)hw.items=hw.items.map(x=>x.article==='114797'?{...x,name:kit.name,article:kit.article,quantity:kit.quantity,unit:kit.unit}:x.article===kit.screw_article?{...x,quantity:kit.screw_quantity}:x);
      if(p.tall.execution==='gola')for(const profile of p.tall.profiles)hw.items.push({key:'gola-profile-'+profile.article,name:profile.material_name,article:profile.article,quantity:it.width/1000,unit:'m',cut_length_mm:it.width,stock_length_mm:5500});
    }
    if(hw.native_fixed_items)return hw;
    const shelfCount=productionShelves(it,p).filter(s=>s.enabled!==false).length;
    const support=hw.items.find(x=>x.key==='shelf-support-marcopol');
    if(shelfCount&&hw.shelf_fixing!=='confirmat'){
      if(support)support.quantity=shelfCount*4;
      else hw.items.push({key:'shelf-support-marcopol',name:'Полкодержатель, Marcopol, оцинкованный',quantity:shelfCount*4,unit:'pcs'});
    }else hw.items=hw.items.filter(x=>x.key!=='shelf-support-marcopol');
    return hw;
  }
  const KITCHEN_PARAMETERS=Object.freeze({profile:0.5,surface:20,plinth:50,back:'module'});
  function sourceProfile(it){
    return golaCountertop(it)||root.MF_DRAWERS?.familyInfo(it)?.execution==='gola'||root.MF_PULLOUT_DRYERS?.info(it)?.execution==='gola';
  }
  function sourceFrontProjection(it){
    return sourceProfile(it)?18:cabinetFrontExtension(it);
  }
  function sourceHasBack(it){
    const model=sourceProduction(it);
    return isKitchenModule(it)&&model.back?.type==='overlay_nails'&&model.back.thickness===3;
  }
  function sourceOffsets(it,parameters){
    if(!isKitchenModule(it))return it;
    const profile=parameters.profile,surface=parameters.surface,plinth=parameters.plinth;
    return {...it,kitchenOffsets:{profile,surface,plinth}};
  }
  const KITCHEN_DEFAULTS=Object.freeze({legHeightMm:100,rearServiceGapMm:50,plinthMaterialId:null,
    countertopDepthMm:600,countertopStockLengthMm:4100,countertopThicknessMm:38,countertopMaterialId:null,
    countertopEnabled:true,countertopJoint:'standard'});
  function isKitchenModule(it){const p=sourceProduction(it);return Boolean(p?.tier==='base'&&(!it.bazis_sha256||it.bazis_sha256===p.source_sha256));}
  function kitchenGroup(it){
    const p=sourceProduction(it);
    if(p?.tier==='base')return 'lower';
    if(p?.tier==='wall')return 'upper';
    if(it?.module_type==='base_cabinet')return 'lower';
    if(it?.module_type==='wall_cabinet')return 'upper';
    if(it?.module_type==='tall_cabinet')return 'tall';
    return null;
  }
  function scopeMatches(it,scope='module'){
    const group=kitchenGroup(it);
    if(scope==='kitchen')return Boolean(group);
    if(scope==='lower')return group==='lower';
    if(scope==='upper')return group==='upper';
    return false;
  }
  function isTallModule(it){return kitchenGroup(it)==='tall';}
  function cabinetFrontExtension(it){
    const p=sourceProduction(it);
    if(p?.wall_special&&!p.wall_special.fixed_native)return p.wall_special.family==='corner'?68:22.5;
    if(p?.open_tall)return 0;
    if(p?.vitrine)return 22.5; // Outer face of Z1, including its 2 mm clearance.
    if(p?.facade)return (p.facade.clearance_mm??0)+(p.facade.thickness||18);
    return 20;
  }
  function tallRearExtension(it){
    const p=sourceProduction(it);
    return isTallModule(it)&&p?.tall&&p.tall.family!=='appliance'?(p.back?.thickness||0):0;
  }
  function cabinetFrontDatum(it){return rotateXZ(it.x,it.z,-(it.rotation||0)).z+it.depth/2+cabinetFrontExtension(it);}
  function tallWallPlacement(it,room){
    const span=(it.rotation||0)%180?room.width:room.depth;
    const local=rotateXZ(it.x,it.z,-(it.rotation||0));
    const point=rotateXZ(local.x,-span/2+it.depth/2+tallRearExtension(it),it.rotation||0);
    return {...it,x:point.x,z:point.z};
  }
  function alignTallFront(it,lower,room){
    if(!isTallModule(it)||!lower||kitchenGroup(lower)!=='lower')throw new Error('Выберите пенал и нижний шкаф для выравнивания.');
    if((it.rotation||0)!==(lower.rotation||0))throw new Error('Пенал и нижний шкаф должны смотреть в одну сторону.');
    const span=(it.rotation||0)%180?room.width:room.depth;
    const depth=cabinetFrontDatum(lower)+span/2-cabinetFrontExtension(it)-tallRearExtension(it);
    if(!Number.isFinite(depth)||depth<=0||!Number.isInteger(depth*2))throw new Error('Не удалось рассчитать глубину пенала по фасаду нижнего шкафа.');
    return tallWallPlacement({...it,depth},room);
  }
  function alignTallTop(it,upper,room){
    if(!isTallModule(it)||!upper||tier(upper)!=='wall')throw new Error('Выберите пенал и верхний шкаф для выравнивания.');
    return dimensionPatch(it,{height:elevation(upper,room)+upper.height-elevation(it,room)},room);
  }
  function assemblyRearGap(spec,projection,worktopDepth){
    if(spec.kitchenWorktop?.fixedRear)return spec.kitchenWorktop.rearGap;
    // Older projects located Gola fronts from the worktop until their first edit.
    const depth=worktopDepth??spec.kitchenWorktop?.depth??KITCHEN_DEFAULTS.countertopDepthMm;
    return spec.front?.topProfile?depth-spec.depth-projection-.5:(spec.kitchenWorktop?.rearGap??KITCHEN_DEFAULTS.rearServiceGapMm);
  }
  function kitchenSettings(it,assembledBase=false){
    if(!assembledBase&&!isKitchenModule(it))return null;
    it=withDefaultWorktop(it);
    const k={...KITCHEN_DEFAULTS};for(const key of Object.keys(k))if(it[key]!=null)k[key]=it[key];
    k.rearServiceGapMm=assembledBase&&it.assemblyRearGap!=null?it.assemblyRearGap:golaCountertop(it)?k.countertopDepthMm-it.depth-18-.5:50;
    if(!assembledBase&&it.kitchenOffsets){
      const o=it.kitchenOffsets;
      k.rearServiceGapMm=k.countertopDepthMm-it.depth-sourceFrontProjection(it)-(sourceProfile(it)?o.profile:o.surface);
    }
    k.legHeightMm=it.legHeightMm??it.base_height??100;
    k.countertopThicknessMm=it.countertopThicknessMm??it.worktop_thickness??38;
    k.frontOverhangMm=k.countertopDepthMm-k.rearServiceGapMm-it.depth;
    return k;
  }
  function golaCountertop(it){
    const p=sourceProduction(it);
    return Boolean(isKitchenModule(it)&&(p?.gola?.execution==='gola'||p?.cargo?.execution==='gola'||p?.dishwasher?.variant==='gola'));
  }
  function alignKitchenChange(source,next){
    if(!source.kitchenOffsets&&!next.kitchenOffsets&&!golaCountertop(source)&&!golaCountertop(next))return next;
    const a=kitchenSettings(source),b=kitchenSettings(next);if(!a||!b)return next;
    const n=rotateXZ(0,(next.depth-source.depth)/2+b.rearServiceGapMm-a.rearServiceGapMm,next.rotation||0);
    return {...next,x:next.x+n.x,z:next.z+n.z,rearServiceGapMm:b.rearServiceGapMm};
  }
  function shelfMounting(it){
    if(it?.module_type!=='blank'||it.blank_axis!=='horizontal'||!it.blank_binding)return 'none';
    if(it.blank_shelf==='board/confirmat'||it.blank_shelf==='board/confirmat_dowel'||it.blank_shelf==='board/cam_dowel')return 'none';
    if(it.blank_shelf)return it.blank_shelf;
    if(it.blank_binding.mounting)return it.blank_binding.mounting;
    // Older scenes also bound the roof, bottom and rails to the uprights.
    return /:(bottom|top|rail-[^:]+)$/.test(it.item_id)?'none':'sekura-95388';
  }
  function sinkBoard(it){
    return it.module_type==='blank'&&it.assistant_carcass?.spec?.recipe==='sink'&&it.blank_thickness_mm>=10&&
      !(it.assistant_carcass.spec.sinkDrawer&&it.item_id?.includes(':sink-'))&&
      !(it.edging??it.assistant_carcass.spec.edging)&&!it.blank_front_frame&&(!it.blank_shelf||it.blank_shelf.startsWith('board/'));
  }
  function blankEdgeCode(it,code=it.blank_edge_code){
    if(sinkBoard(it))return '1111';
    if(!/^[01]{4}$/.test(code)||it.blank_shelf&&!it.blank_shelf.startsWith('board/'))return code;
    const economy=(it.edging??it.assistant_carcass?.spec?.edging)?.mode==='economy';
    if(!economy&&shelfMounting(it)!=='none')return '1111';
    const bits=code.split('');
    const gripSide={right:0,left:1,bottom:2,top:3}[it.blank_edge_pull?.edge];
    if(gripSide!=null)bits[gripSide]='1';
    const cutSides={x1:0,x0:1,y0:2,y1:3};
    if(Array.isArray(it.blank_machining))for(const cut of it.blank_machining){
      if(cut&&(cut.kind==='rabbet'||cut.kind==='groove'&&(!economy||cut.edge!=='x0'))&&cutSides[cut.edge]!=null)bits[cutSides[cut.edge]]='1';
    }
    return bits.join('');
  }
  function normalizeKitchen(it,room){
    if(it.blum_case)return it;
    it=withDefaultWorktop(it);
    if(it.module_type==='blank'){
      const code=blankEdgeCode(it);
      return code===it.blank_edge_code?it:{...it,blank_edge_code:code};
    }
    it=refreshBaseSource(VITRINE?.normalizeSource(it)||it);
    it=root.MF_PULLOUT_DRYERS?.normalizeSource(it)||it;
    const k=kitchenSettings(it);if(!k)return it;
    const {frontOverhangMm,...saved}=k;
    const result={...it,...saved,base_height:k.legHeightMm,body_height:it.body_height??it.height-k.legHeightMm,
      worktop_thickness:k.countertopThicknessMm};
    // Preserve the worktop back datum when migrating Gola to its facade clearance.
    // Ordinary legacy modules move only when previously flush to the wall.
    if(room){
      const n=rotateXZ(0,1,it.rotation||0),axis=n.x?'x':'z',wall=(axis==='x'?room.width:room.depth)/2;
      const oldGap=it.rearServiceGapMm??0;
      if(golaCountertop(it))result[axis]+=n[axis]*(k.rearServiceGapMm-(it.rearServiceGapMm??50));
      else if(Math.abs(it[axis]*n[axis]-it.depth/2-oldGap+wall)<1)result[axis]+=n[axis]*(k.rearServiceGapMm-oldGap);
    }
    return result;
  }
  // `height` remains the saved module envelope and the native FR3D target.
  // Old projects keep that envelope; a worktop has never been part of it.
  function heights(it){
    it=withDefaultWorktop(it);
    const k=kitchenSettings(it),base=k?k.legHeightMm:it.base==='wall'?0:(Number.isFinite(it.base_height)?it.base_height:it.base==='plinth'?80:60);
    const worktop=it.countertopEnabled!==false&&it.module_type==='base_cabinet'&&it.depth<=750
      ?(k?k.countertopThicknessMm:Number.isFinite(it.worktop_thickness)?it.worktop_thickness:32):0;
    return {body_height:it.height-base,base_height:base,module_height:it.height,
      worktop_thickness:worktop,overall_height_with_worktop:it.height+worktop};
  }
  function rightAnchoredWidth(source,next){
    if(!Number.isFinite(source?.width)||!Number.isFinite(next?.width)||next.width===source.width)return next;
    const shift=rotateXZ((next.width-source.width)/2,0,source.rotation||0);
    return {...next,x:source.x+shift.x,z:source.z+shift.z};
  }
  function dimensionPatch(source,patch,room){
    if(isKitchenModule(source)){
      const old=heights(source),it=normalizeKitchen({...source,...patch});
      const leg=patch.legHeightMm??patch.base_height??old.base_height;
      const body=patch.body_height??(Object.hasOwn(patch,'height')?patch.height-leg:old.body_height);
      const thickness=patch.countertopThicknessMm??patch.worktop_thickness??kitchenSettings(source).countertopThicknessMm;
      return alignKitchenChange(source,{...it,legHeightMm:leg,base_height:leg,body_height:body,height:body+leg,
        countertopThicknessMm:thickness,worktop_thickness:thickness});
    }
    const it={...source,...patch},old=heights(source);
    if(['height','body_height','base_height','base'].some(k=>Object.hasOwn(patch,k))){
      const base=it.base==='wall'?0:patch.base_height??(source.base==='wall'?100:old.base_height);
      const body=patch.body_height??(Object.hasOwn(patch,'height')?patch.height-base:source.bazis_id?source.height-base:old.body_height);
      Object.assign(it,{base_height:base,body_height:body,height:base+body});
    }
    // A resized wall cabinet grows from its existing bottom, including legacy
    // saves whose mounting elevation was previously derived from the ceiling.
    if(source.module_type==='wall_cabinet'&&it.height!==source.height&&!Object.hasOwn(patch,'elevation_mm')&&
      (Number.isFinite(source.elevation_mm)||Number.isFinite(room?.height)))it.elevation_mm=elevation(source,room);
    const p=PRODUCTION_MODELS[it.bazis_id];
    if(p?.tier==='wall'&&p.shelf_rule)it.shelves=productionShelves(it,p);
    if(p?.tall&&it.height!==source.height&&['height','body_height'].some(k=>Object.hasOwn(patch,k)))
      it.upper_shelf_count=it.upper_shelf_count??p.tall.upper_shelves.length;
    return it;
  }
  function legacyFrontSpec(it){
    if(it.layout==='drawers')return{kind:'drawers',count:Math.max(1,it.drawers||1)};
    if(it.layout==='doors')return{kind:'doors',count:it.width>=900?2:1};
    if(it.layout==='combo')return{kind:'combo',drawerRows:Math.max(2,Math.min(3,it.drawers||2)),drawerRatio:.42,doors:it.width>=900?2:1};
    if(it.layout==='niche')return{kind:'niche',drawerRows:Math.max(2,it.drawers||2),nicheRatio:.35};
    return{kind:'doors',count:1};
  }
  // Arithmetic transferred from the accepted 8937f3e constructor, not redesigned.
  function facadeCells(it,template){
    if(it.module_type==='blank'||it.blum_case||it.modus_pa02||it.modus_partition||it.modus_ms161)return [];
    const production=template?.production,custom=production?.front_layout;
    const spec=production?.doors?.length?{kind:'doors',count:production.doors.length}:template?.front||legacyFrontSpec(it);
    const baseH=heights(it).base_height;
    const x0=-it.width/2,y0=baseH,W=it.width,H=Math.max(1,it.height-baseH),g=FACADE_GAP_MM,cells=[];
    const cell=(kind,x,y,w,h)=>{
      const fw=Math.max(1,w-2*g),fh=Math.max(1,h-2*g);
      cells.push({kind,w:mmNumber(fw),h:mmNumber(fh),cx:mmNumber(x+w/2),cy:mmNumber(y+h/2)});
    };
    if(production?.modern)return root.MF_MODERN_CABINETS.facades(it);
    if(production?.wall_special)return root.MF_WALL_SPECIAL.facades(it);
    if(production?.open_tall)return [];
    if(production?.cargo)return root.MF_CARGO.facades(it,production);
    if(production?.dishwasher)return root.MF_ACCESSORIES.facades(it,production);
    if(production?.gola)return root.MF_GOLA.facades(it,production);
    if(production?.metal_drawers)return root.MF_DRAWERS.facades(it,production);
    if(production?.vitrine)return [{kind:'door',w:W-4,h:H-4,cx:0,cy:baseH+H/2}];
    if(production?.tall){
      if(production.tall.execution==='gola')return applianceTallParts(it,production,()=>null).filter(p=>p.facade).map(p=>p.facade);
      if(production.tall.family==='appliance')return production.tall.panels.filter(p=>p.role==='front').map(p=>{
        const dh=p.stretch==='height'?it.height-production.native_defaults.height:0;
        return {kind:p.kind,w:p.size[0],h:p.size[1]+dh,cx:p.center[0],cy:p.center[1]+dh/2};
      });
      const a=production.tall,n=a.doors_per_section,fw=W/n-3;
      // Native lower front ends 1.5 mm below the row datum; upper starts at it.
      for(const [bottom,top]of [[baseH+1.5,a.row_height-1.5],[a.row_height,it.height-1.5]])
        for(let i=0;i<n;i++)cells.push({kind:'door',w:fw,h:top-bottom,cx:x0+(i+.5)*W/n,cy:(bottom+top)/2});
      return cells;
    }
    if(production?.corner){
      const c=production.corner,n=c.door_count||1,fw=(W-c.door_start_mm-c.door_right_gap_mm-3*(n-1))/n,sign=c.side==='right'?-1:1;
      return Array.from({length:n},(_,i)=>({kind:'door',w:fw,h:H-2*c.vertical_gap_mm,
        cx:sign*(x0+c.door_start_mm+fw/2+i*(fw+3)),cy:y0+H/2}));
    }
    if(production?.constraints?.niche_height_mm){
      cell('drawer',x0,y0,W,H-production.constraints.niche_height_mm);return cells;
    }
    if(custom?.heights?.length){
      const gaps=custom.gaps||Array(custom.heights.length+1).fill(g),gapTotal=gaps.reduce((n,v)=>n+Number(v||0),0);
      const nominal=custom.heights.reduce((n,v)=>n+Number(v||0),0),scale=Math.max(1,H-gapTotal)/Math.max(1,nominal);
      let y=y0+Number(gaps[0]||0);
      for(let i=0;i<custom.heights.length;i++){
        const fh=mmNumber(Number(custom.heights[i])*scale),fw=mmNumber(Math.max(1,W-2*g));
        cells.push({kind:custom.kind||'drawer',w:fw,h:fh,cx:0,cy:mmNumber(y+fh/2)});
        y+=fh+Number(gaps[i+1]||0);
      }
      return cells;
    }
    if(spec.kind==='none')return cells;
    if(spec.kind==='doors'){
      const n=Math.max(1,spec.count||1),cw=W/n;
      for(let i=0;i<n;i++)cell('door',x0+i*cw,y0,cw,H);
    }else if(spec.kind==='drawers'){
      const n=Math.max(1,spec.count||it.drawers||1),ch=H/n;
      for(let i=0;i<n;i++)cell('drawer',x0,y0+i*ch,W,ch);
    }else if(spec.kind==='combo'){
      const topH=H*(spec.drawerRatio||.42),bottomH=H-topH;
      const doors=Math.max(1,spec.doors||1),doorW=W/doors;
      for(let i=0;i<doors;i++)cell('door',x0+i*doorW,y0,doorW,bottomH);
      const rows=Math.max(1,spec.drawerRows||1),rh=topH/rows;
      for(let i=0;i<rows;i++)cell('drawer',x0,y0+bottomH+i*rh,W,rh);
    }else if(spec.kind==='niche'){
      const nicheH=H*(spec.nicheRatio||.35),bottomH=H-nicheH,rows=Math.max(1,spec.drawerRows||2),rh=bottomH/rows;
      for(let i=0;i<rows;i++)cell('drawer',x0,y0+i*rh,W,rh);
    }
    return cells;
  }
  /** Canonical manufactured panels, in local module millimetres, with CLOSED facades.
   * Persist the donor SHA + dimensions/materials/shelf parameters, not a stale geometry cache.
   * Meshes, cutlist and native export all consume this same deterministic part list.
   * Orientation identifies the length/width/thickness axes of each board blank.
   */
  function applianceTallParts(it,p,materialLookup){
    const dh=it.height-p.native_defaults.height,a=p.tall,positions=tallUpperShelves(it,p);
    const shelf=a.panels.find(s=>s.stretch==='shelf');
    const specs=[...a.panels.filter(s=>s.stretch!=='shelf'),...positions.map((y,i)=>({...shelf,key:'shelf-upper-'+(i+1),center:[shelf.center[0],y,shelf.center[2]]}))];
    return specs.map(s=>{
      const size=Object.fromEntries(['x','y','z'].map((k,i)=>[k,s.size[i]])),position=Object.fromEntries(['x','y','z'].map((k,i)=>[k,s.center[i]]));
      if(a.execution==='gola'){
        const dw=it.width-600;
        if(s.role==='front'&&a.doors_per_section===2){size.x+=dw/2;position.x+=Math.sign(position.x)*dw/4;}
        else if(s.size[0]>100)size.x+=dw;
        else position.x+=Math.sign(position.x)*dw/2;
      }
      if(s.stretch==='height'){size.y+=dh;position.y+=dh/2;}
      if(s.stretch==='top')position.y+=dh;
      const dd=it.depth-p.native_defaults.depth;
      if(s.key.startsWith('drawer-')){
        const dl=tallDrawerKit(it,p).length_mm-500;
        if(s.key.startsWith('drawer-side-')||s.key==='drawer-bottom'){size.z+=dl;position.z+=dd/2-dl/2;}
        else position.z+=dd/2-(s.key==='drawer-rear'?dl:0);
      }
      else if(['body','shelf'].includes(s.role)&&s.size[2]>100)size.z+=dd;
      else position.z+=(s.role==='back'&&s.key!=='drawer-bottom'?-1:1)*dd/2;
      const id=it.part_materials?.[s.key]??(s.role==='front'?it.front_variant_id:s.role==='back'?it.back_variant_id:it.body_variant_id),m=id?materialLookup(id):null;
      const [length_axis,width_axis,thickness_axis]=s.axes;
      const part={part_id:it.item_id+':'+s.key,key:s.key,module_id:it.item_id,name:s.name,role:s.role,type:'panel',size,position,
        length:size[length_axis],width:size[width_axis],thickness:size[thickness_axis],orientation:{length_axis,width_axis,thickness_axis},
        material:{variant_id:id||null,name:m?.name||(id?null:s.material),article:m?.article||null,manufacturer:m?.manufacturer||null,material_id:m?.material_id||null}};
      if(s.role==='back')part.back_type=s.key==='drawer-bottom'?'drawer_bottom':p.back.type;
      if(s.role==='shelf')part.fixed=a.execution==='gola'?s.stretch!=='shelf':true;
      if(s.contour_yz)part.contour_yz=s.contour_yz.map(([y,z])=>[y+(y>=p.native_defaults.height-18?dh:0),z+(z>100?dd:0)-it.depth/2]);
      if(s.role==='front'){
        part.facade={kind:s.kind,w:size.x,h:size.y,cx:position.x,cy:position.y};
        const side=a.opening==='double'?(position.x<0?'left':'right'):a.opening;
        if(s.kind==='door')Object.assign(part,{hinge_side:side,hinge_count:s.hinge_count,open_angle:105,pivot:{x:position.x+(side==='left'?-1:1)*size.x/2,y:0,z:position.z}});
      }
      return part;
    });
  }
  function tallGolaProfiles(it){
    const v=tallVariantInfo(it);if(v?.execution!=='gola')return [];
    return v.profiles.map(s=>({name:s.name,article:s.article,x:-it.width/2,length:it.width,
      contour_yz:s.contour_yz.map(([y,z])=>[y,z+it.depth-600-it.depth/2])}));
  }
  // Local cabinet axes, before rotating into room space. Do not reinterpret
  // donor geometry, curved components, thin sheets or a saved legacy project.
  function rowPanelPlan(part,edging,axis,backCut){
    const {role,key=''}=part;
    if(part.native_polygon||part.blank_edge_pull||part.edge_plan)return null;
    const k=role==='front'?'front':role==='shelf'?'shelf':role==='plinth'?'plinth':
      role==='drawer'?(key.endsWith('-bottom')?'bottom':'drawer'):
      role!=='body'?null:key.includes('divider')?'partition':key.startsWith('rail-')?'rail':
      /^(side[-_]|left$|right$)/.test(key)?'side':/^(top|bottom|base|roof)$/.test(key)?'base':null;
    const protectedPanel=['front','shelf','plinth'].includes(k);
    const rule=k&&edging.groups?.[k];
    if(!rule&&!protectedPanel)return null;
    const axes={x:['z+','z-','y-','y+'],y:['z+','z-','x-','x+'],z:['y-','y+','x-','x+']}[axis];
    if(!axes)return null;
    const sides=axes.filter((side,i)=>protectedPanel||rule.edges[i]==='1'||(backCut&&side==='z-'));
    return {sides,replace:true,thickness:rule?.thickness??(role==='front'?2:1)};
  }
  function productionParts(it,template,materialLookup=()=>null){
    const parts=sourceParts(it,template,materialLookup);
    const fitted=(it.kitchenFilling?.backMount||it.kitchenBackMount)?root.MF_KITCHEN_FILLINGS.fittedParts(it,parts,depth=>sourceParts({...it,depth},template,materialLookup)):parts;
    if(!it.edging||!fitted)return fitted;
    return fitted.map(part=>{
      const {role,type,orientation,thickness}=part;
      if(type!=='panel'||!orientation||thickness<10||part.optical_material||role==='counter')return part;
      const mode=it.edging.mode,axis=orientation.thickness_axis;
      const all=['x','y','z'].filter(dir=>dir!==axis).flatMap(dir=>[dir+'-',dir+'+']);
      const stock=role==='front'?2:1;
      const backCut=part.panel_machining?.some(c=>c.edge==='x0'&&(c.kind==='rabbet'||c.kind==='groove'&&mode!=='economy'));
      if(it.kitchenRowBands&&['base_cabinet','wall_cabinet'].includes(it.module_type)){
        const plan=rowPanelPlan(part,it.edging,axis,backCut);
        if(plan)return {...part,edge_plan:plan};
      }
      let sides,replace=true;
      if(mode==='premium'||role==='front'||role==='plinth'||mode==='standard'&&role==='shelf')sides=all;
      else if(mode==='standard'){if(!backCut)return part;sides=['z-'];replace=false;}
      else{
        const hidden=role==='back'||/^rail-rear|^rear-brace/.test(part.key);
        sides=hidden?[]:[role==='drawer'&&axis!=='y'||axis==='z'?'y+':'z+'];
        if(backCut&&axis!=='z')sides.push('z-');
      }
      return {...part,edge_plan:{sides,replace,thickness:stock}};
    });
  }
  function sourceParts(it,template,materialLookup){
    const p=template?.production;if(!p?.carcass)return null;
    if(p.modern)return root.MF_MODERN_CABINETS.parts(it,p,materialLookup);
    if(p.wall_special)return root.MF_WALL_SPECIAL.parts(it,p,materialLookup);
    if(p.open_tall)return root.MF_OPEN_TALL.parts(it,p,materialLookup);
    if(p.cargo)return root.MF_CARGO.parts(it,p,materialLookup);
    if(p.dishwasher)return root.MF_ACCESSORIES.parts(it,p,materialLookup);
    if(p.gola)return root.MF_GOLA.parts(it,p,materialLookup);
    if(p.metal_drawers)return root.MF_DRAWERS.parts(it,p,materialLookup);
    if(p.vitrine)return VITRINE.parts(it,p,materialLookup);
    if(p.tall?.family==='appliance'||p.tall?.execution==='gola')return applianceTallParts(it,p,materialLookup);
    const {width:W,height:H,depth:D}=it,{body_height:B,base_height:base}=heights(it);
    const t=p.carcass.panel_thickness,rail=p.carcass.rail_depth||80,inset=p.corner?.wall_gap_mm||0,C=W-inset,
      cornerSign=p.corner?.side==='right'?-1:1,cx=cornerSign*inset/2,inner=C-2*t,parts=[];
    const add=(key,name,role,size,position,axes,variant=null,material=null,extra={})=>{
      const [length_axis,width_axis,thickness_axis]=axes;
      parts.push({part_id:it.item_id+':'+key,key,module_id:it.item_id,name,role,type:'panel',
        material:{variant_id:variant||null,name:material||null},length:size[length_axis],width:size[width_axis],thickness:size[thickness_axis],
        position,orientation:{length_axis,width_axis,thickness_axis},size,...extra});
    };
    if(p.carcass.type==='wall_box'||p.tall){
      for(const [side,sign]of [['L',-1],['P',1]])add('side-'+side,side==='L'?'Левая Боковая':'Правая Боковая','body',
        {x:t,y:B-(p.tall?t:0),z:D},{x:sign*(W-t)/2,y:base+B/2+(p.tall?t/2:0),z:0},['y','z','x'],it.body_variant_id,p.carcass.material_name||null);
      add('top','Крыша','body',{x:inner,y:t,z:D},{x:0,y:base+B-t/2,z:0},['x','z','y'],it.body_variant_id,p.carcass.material_name||null);
      add('bottom','Дно','body',{x:p.tall?W:inner,y:t,z:D-(p.carcass.bottom_front_inset_mm||0)},{x:0,y:base+t/2,z:-(p.carcass.bottom_front_inset_mm||0)/2},['x','z','y'],it.body_variant_id,p.carcass.material_name||null);
      if(p.tall){
        add('divider','Перегородка','body',{x:inner,y:t,z:D},{x:0,y:p.tall.row_height-t/2,z:0},['x','z','y'],it.body_variant_id,p.carcass.material_name);
        add('shelf-fixed','Полка на конфирматах','shelf',{x:inner,y:t,z:D},{x:0,y:p.tall.fixed_shelf_y,z:0},['x','z','y'],it.body_variant_id,p.carcass.material_name,{fixed:true});
        tallUpperShelves(it,p).forEach((y,i)=>add('shelf-upper-'+(i+1),'Полка съёмная','shelf',
          {x:W-38,y:t,z:D},{x:0,y,z:0},['x','z','y'],it.body_variant_id,p.carcass.material_name,{fixed:true}));
      }
      for(const shelf of productionShelves(it,p))if(shelf.enabled!==false)add(shelf.id,'Полка','shelf',
        {x:W-shelf.width_clearance,y:shelf.thickness,z:D-shelf.depth_clearance},
        {x:0,y:base+shelf.offset_mm,z:shelf.depth_clearance/2},['x','z','y'],shelf.material_variant_id||it.body_variant_id,p.carcass.material_name||null,
        {shelf_id:shelf.id});
      if(p.back){const b=p.back;add('back','З.С','back',
        {x:W-2*b.inset,y:B-2*b.inset,z:b.thickness},{x:0,y:base+B/2,z:-(D+b.thickness)/2},['y','x','z'],null,b.material_name,{back_type:b.type});}
      facadeCells(it,template).forEach((f,i)=>{
        const door=p.doors?.[i]||null,thickness=p.facade?.thickness||18,z=D/2+(p.facade?.clearance_mm??2)+thickness/2;
        const extra={facade:f};
        if(door)Object.assign(extra,{hinge_side:door.side,open_angle:door.open_angle,hinge_count:door.hinge_count,
          pivot:{x:f.cx+(door.side==='left'?-1:1)*f.w/2,y:0,z}});
        add('door-'+(i+1),'Фасад','front',{x:f.w,y:f.h,z:thickness},{x:f.cx,y:f.cy,z},['y','x','z'],
          it.front_variant_id,p.facade?.material_name||null,extra);
      });
      for(const part of parts){
        const id=it.part_materials?.[part.key]??(part.role==='back'?it.back_variant_id:null)??part.material.variant_id;
        const m=id?materialLookup(id):null;
        part.material={variant_id:id||null,name:m?.name||(id?null:part.material.name),article:m?.article||null,
          manufacturer:m?.manufacturer||null,material_id:m?.material_id||null};
      }
      return parts;
    }
    if(!['bottom_side_two_rails','sink_three_vertical_rails','oven_fixed_niche'].includes(p.carcass.type))return null;
    const bottomInset=p.carcass.bottom_depth_clearance||0;
    add('bottom','Дно','body',{x:C,y:t,z:D-bottomInset},{x:cx,y:base+t/2,z:-bottomInset/2},['x','z','y'],it.body_variant_id,p.carcass.material_name||null);
    for(const [side,sign]of [['L',-1],['P',1]])add('side-'+side,'Боковина '+side,'body',
      {x:t,y:B-t,z:D},{x:cx+sign*(C-t)/2,y:base+t+(B-t)/2,z:0},['y','z','x'],it.body_variant_id,p.carcass.material_name||null);
    if(p.carcass.type==='sink_three_vertical_rails'){
      for(const [key,name,sign,cy]of [['rear','задняя',-1,H-40],['front','передняя',1,H-40],['rear-lower','задняя нижняя',-1,base+t+40]])
        add('rail-'+key,'Царга '+name,'body',{x:inner,y:80,z:t},{x:cx,y:cy,z:sign*(D-t)/2},['y','x','z'],it.body_variant_id,p.carcass.material_name);
    }else if(p.carcass.type==='oven_fixed_niche'){
      add('oven-divider','Перегородка','body',{x:inner,y:t,z:D},{x:0,y:H-p.constraints.niche_height_mm-t/2,z:0},['x','z','y'],it.body_variant_id,p.carcass.material_name);
    }else{
    for(const [key,name,sign]of [['rear','задняя',-1],['front','передняя',1]]){
      const depth=key==='front'?(p.carcass.front_rail_depth||rail):rail;
      add('rail-'+key,'Царга '+name,'body',
        {x:inner,y:t,z:depth},{x:cx,y:H-t/2,z:sign*(D-depth)/2},['z','x','y'],it.body_variant_id,p.carcass.material_name||null);
    }
    }
    for(const shelf of productionShelves(it,p))if(shelf.enabled!==false)add(shelf.id,'Полка','shelf',
      {x:W-shelf.width_clearance,y:shelf.thickness,z:D-shelf.depth_clearance},
      {x:cx,y:base+shelf.offset_mm,z:(p.shelf_depth_origin==='rear'?-1:1)*shelf.depth_clearance/2},['x','z','y'],shelf.material_variant_id||it.body_variant_id,p.carcass.material_name||null,
      {source_component:shelf.source_component||null,shelf_id:shelf.id});
    if(p.back){const b=p.back;add('back','Задняя стенка','back',
      {x:C-2*b.inset,y:B-2*b.inset,z:b.thickness},{x:cx,y:base+B/2,z:-(D+b.thickness)/2},['y','x','z'],null,b.material_name,{back_type:b.type});}
    if(p.corner){
      const c=p.corner,h=B-2*c.vertical_gap_mm,y=base+B/2;
      const frontWidth=c.split_blind?c.blind_front_width_mm:c.blind_width_mm,bodyWidth=c.blind_width_mm-frontWidth;
      if(bodyWidth)add('blind-body','ФП (корпус)','body',{x:bodyWidth,y:h,z:t},{x:cornerSign*(-W/2+inset+bodyWidth/2),y,z:D/2+t/2},['y','x','z'],it.body_variant_id,p.carcass.material_name,{fixed:true});
      add('blind-panel','ФП','front',{x:frontWidth,y:h,z:t},{x:cornerSign*(-W/2+inset+bodyWidth+frontWidth/2),y,z:D/2+t/2},['y','x','z'],it.front_variant_id,p.facade.material_name,{fixed:true});
      for(const [key,x,facade]of [['filler-support-left',c.side==='right'?123.04:123,false],['filler-support-right',551,false],['filler-front',569,true]])
        add(key,facade||!c.split_blind?'Бленда':'Вставка',facade?'front':'body',{x:t,y:h,z:c.filler_depth_mm},{x:cornerSign*(x-W/2),y,z:D/2+t+c.filler_depth_mm/2},['z','y','x'],facade?it.front_variant_id:it.body_variant_id,facade?p.facade.material_name:p.carcass.material_name,{fixed:true});
    }
    const frontCells=facadeCells(it,template);
    if(p.drawer_box){
      const d=p.drawer_box,pt=d.panel_thickness||18,bt=d.bottom_thickness||3;
      const fbW=Math.max(1,W-(d.front_back_width_clearance||99)),sideD=Math.max(1,D-(d.side_depth_clearance??10));
      const bottomW=Math.max(1,W-(d.bottom_width_clearance||67)),bottomD=Math.max(1,D-(d.bottom_depth_clearance||14));
      const sideX=fbW/2+pt/2,frontZ=sideD/2-pt/2;
      frontCells.forEach((f,i)=>{
        const boxH=Math.max(1,mmNumber(f.h-(d.facade_to_box_delta||57))),cy=d.wall_bottom_offset_mm!=null?base+d.wall_bottom_offset_mm+boxH/2:f.cy,key='drawer-'+(i+1)+'-';
        const cx=d.center_x_mm||0;
        add(key+'rear','ЗАДНЯЯ ШУФ','drawer',{x:fbW,y:boxH,z:pt},{x:cx,y:cy,z:-frontZ},['y','x','z'],it.body_variant_id,d.material_name,{drawer_index:i+1});
        add(key+'front','Фронтальная ШУФ','drawer',{x:fbW,y:boxH,z:pt},{x:cx,y:cy,z:frontZ},['y','x','z'],it.body_variant_id,d.material_name,{drawer_index:i+1});
        add(key+'side-P','Боковая напр.P','drawer',{x:pt,y:boxH,z:sideD},{x:cx+sideX,y:cy,z:0},['y','z','x'],it.body_variant_id,d.material_name,{drawer_index:i+1});
        add(key+'side-L','Боковая напр.L','drawer',{x:pt,y:boxH,z:sideD},{x:cx-sideX,y:cy,z:0},['y','z','x'],it.body_variant_id,d.material_name,{drawer_index:i+1});
        add(key+'bottom','З.С','back',{x:bottomW,y:bt,z:bottomD},{x:cx,y:cy-boxH/2+(d.bottom_below_walls?-bt/2:bt/2),z:0},['x','z','y'],null,d.bottom_material_name,{drawer_index:i+1,back_type:'drawer_bottom'});
      });
    }
    frontCells.forEach((f,i)=>{
      const door=p.doors?.[i]||null,thickness=p.facade?.thickness||18,z=D/2+(p.facade?.clearance_mm??2)+thickness/2;
      const extra={facade:f,drawer_index:f.kind==='drawer'?i+1:null};
      if(door)Object.assign(extra,{hinge_side:door.side,open_angle:door.open_angle,hinge_count:door.hinge_count,
        pivot:{x:f.cx+(door.side==='left'?-1:1)*f.w/2,y:0,z}});
      add((f.kind==='drawer'?'drawer-front-':'door-')+(i+1),f.kind==='drawer'?'Фасад ящика':'Фасад двери','front',
        {x:f.w,y:f.h,z:thickness},{x:f.cx,y:f.cy,z},f.kind==='drawer'||p.corner||p.carcass.type==='sink_three_vertical_rails'?['y','x','z']:['x','y','z'],
        it.front_variant_id,p.facade?.material_name||null,extra);
    });
    for(const part of parts){
      const id=it.part_materials?.[part.key]??(part.role==='back'?it.back_variant_id:null)??part.material.variant_id;
      const m=id?materialLookup(id):null;
      part.material={variant_id:id||null,name:m?.name||(id?null:part.material.name),article:m?.article||null,
        manufacturer:m?.manufacturer||null,material_id:m?.material_id||null};
    }
    return parts;
  }
  function elevation(it,room){
    return Number.isFinite(it.elevation_mm)?it.elevation_mm:
      it.module_type==='wall_cabinet'?1458:0;
  }
  // The first upper row follows its worktop, never the ceiling. Millimetres.
  function upperWorktopTop(it,items){
    const q=rotateXZ(it.x||0,it.z||0,-(it.rotation||0)),back=q.z-it.depth/2;
    const candidates=items.filter(b=>b.module_type==='base_cabinet'&&(b.rotation||0)===(it.rotation||0)).map(b=>{
      const p=rotateXZ(b.x||0,b.z||0,-(b.rotation||0));return {it:b,start:p.x-b.width/2,end:p.x+b.width/2,back:p.z-b.depth/2};
    }).filter(b=>Math.abs(b.back-back)<=180).sort((a,b)=>a.start-b.start);
    const runs=[];
    for(const b of candidates){const last=runs.at(-1);if(last&&b.start<=last.end+2){last.end=Math.max(last.end,b.end);last.items.push(b.it);}else runs.push({start:b.start,end:b.end,items:[b.it]});}
    if(!runs.length)return 858;
    const distance=r=>Math.max(r.start-q.x,q.x-r.end,0);
    runs.sort((a,b)=>distance(a)-distance(b));
    return Math.max(...runs[0].items.map(b=>heights(b).overall_height_with_worktop));
  }
  function mountedItems(items){
    const result=items.map(it=>({...it})),uppers=result.filter(it=>it.module_type==='wall_cabinet').sort((a,b)=>elevation(a)-elevation(b));
    const old=new Map(uppers.map(it=>[it,elevation(it)])),placed=[];
    for(const it of uppers){
      if(Number.isFinite(it.upper_mount_offset_mm)){
        it.elevation_mm=Math.round(upperWorktopTop(it,result)+600+it.upper_mount_offset_mm);placed.push(it);continue;
      }
      const q=rotateXZ(it.x||0,it.z||0,-(it.rotation||0));let parent=null,gap=0;
      for(const other of placed){
        if((other.rotation||0)!==(it.rotation||0))continue;
        const p=rotateXZ(other.x||0,other.z||0,-(other.rotation||0)),overlap=Math.min(q.x+it.width/2,p.x+other.width/2)-Math.max(q.x-it.width/2,p.x-other.width/2),offset=old.get(it)-old.get(other)-other.height;
        if(overlap>Math.min(it.width,other.width)*.5&&Math.abs(q.z-p.z)<100&&offset>=-1&&offset<=50){parent=other;gap=Math.max(0,offset);}
      }
      it.elevation_mm=Math.round(parent?parent.elevation_mm+parent.height+gap:upperWorktopTop(it,result)+600);placed.push(it);
    }
    return result;
  }
  function syncUpperMounting(items){const mounted=mountedItems(items);items.forEach((it,i)=>{if(it.module_type==='wall_cabinet')it.elevation_mm=mounted[i].elevation_mm;});return items;}
  function tier(it){return it.module_type==='wall_cabinet'?'wall':it.module_type==='base_cabinet'?'base':it.module_type==='tall_cabinet'?'tall':'other';}
  function rotateXZ(x,z,r){
    const a=r*Math.PI/180,c=Math.round(Math.cos(a)),s=Math.round(Math.sin(a));
    return{x:x*c-z*s||0,z:x*s+z*c||0};
  }
  function assemblyModuleLayout(items,{byPosition=true}={}){
    const groups=new Map();
    for(const item of items){
      if(item.kitchen_trim)continue;
      const carcass=item.assistant_carcass;
      const id=carcass?.group_id||item.item_id;
      if(groups.has(id))continue;
      const position=carcass?.position||item;
      const level=position.elevation_mm??elevation(item);
      const model=carcass?.spec?.kitchenModel||'';
      const angle=position.rotation||0;
      const local=rotateXZ(position.x,position.z,-angle);
      let tier='lower';
      if(item.module_type==='wall_cabinet'||model.startsWith('wall-'))tier='upper';
      else if(['tall_cabinet','wardrobe'].includes(item.module_type)||model.startsWith('tall-'))tier='tall';
      else if(!model&&item.module_type==='blank'&&level>900)tier='upper';
      groups.set(id,{id,tier,angle,left:local.x,depth:local.z,level,
        name:carcass?.name||item.name,width:carcass?.spec?.width||item.width});
    }
    const layout=[...groups.values()];
    if(byPosition)layout.sort((a,b)=>
      Number(a.tier==='upper')-Number(b.tier==='upper')||
      a.angle-b.angle||a.left-b.left||a.depth-b.depth||a.level-b.level||
      (a.id<b.id?-1:1));
    return layout;
  }
  // The bottom carries worktop settings. The side panels locate the cabinet
  // even when the bottom is recessed for an underhand drawer pull.
  function assembledWorktopMember(item,items){
    if(!assembledWorktopBase(item))return null;
    const meta=item.assistant_carcass,s=meta.spec,rotation=item.rotation||0;
    const width=s.width??item.width,depth=s.depth??item.depth;
    const local=panel=>rotateXZ(panel.x,panel.z,-rotation);
    const carrier=local(item),dishwasher=s.kitchenModel==='base-dishwasher';
    let bodyFront=carrier.z+item.depth/2,center=carrier.x,projection=0;
    if(dishwasher){
      bodyFront=carrier.z-item.depth/2;projection=item.depth;
    }else{
      const parts=items.filter(p=>p.assistant_carcass?.group_id===meta.group_id);
      const side=parts.find(p=>p.item_id===meta.group_id+':left')??parts.find(p=>p.item_id===meta.group_id+':right');
      if(side){
        const edge=local(side);
        bodyFront=edge.z+side.depth/2;
        center=edge.x+(side.item_id.endsWith(':left')?1:-1)*(width-side.width)/2;
      }
      {
        const facades=parts.filter(p=>p.blank_axis==='front'&&!p.item_id.startsWith(meta.group_id+':corner-strip-'));
        // An open oven bay still has the same appliance-front datum as the
        // neighbouring 18 mm closed fronts when its lower drawer is omitted.
        projection=Math.max(s.kitchenModel==='base-oven'?18:0,...facades.map(p=>local(p).z+p.depth/2-bodyFront));
      }
    }
    const leg=item.elevation_mm-meta.position.elevation_mm-(dishwasher?(s.front?.topProfile?2:1.5):0);
    return {...item,...rotateXZ(center,bodyFront-depth/2,rotation),width,depth,
      countertopDepthMm:item.countertopDepthMm??s.kitchenWorktop?.depth,assemblyFrontProjection:projection,assemblyRearGap:assemblyRearGap(s,s.front?.topProfile?projection:0,item.countertopDepthMm),elevation_mm:meta.position.elevation_mm,
      base_height:leg,height:s.height+leg,worktop_thickness:38};
  }
  // Only the lowest face sets the end of the plinth. The liner and return share
  // its footprint. Keep any exposed side that continues down to the floor clear.
  function plinthExtensions(items,id,rotation,lo,hi,baseTop){
    const extra={left:0,right:0};
    for(const panel of items){
      const t=panel.kitchen_trim;
      if(!t||t.cabinet_id!==id||t.component||(t.part??0)!==0||t.tier==='mezzanine'||t.start==='floor'||
         (panel.rotation||0)!==rotation||panel.elevation_mm<baseTop-3||panel.elevation_mm>baseTop+.5)continue;
      const x=rotateXZ(panel.x,panel.z,-rotation).x;
      const left=t.side==='left',edge=x+(left?1:-1)*panel.width/2;
      if(Math.abs(edge-(left?lo:hi))<.001)extra[t.side]=panel.width;
    }
    return extra;
  }
  /** One derived production plan for continuous kitchen runs. All coordinates are mm.
   * The frame origin is the middle of the rear countertop edge; local +Z faces the room.
   * Different decors produce adjacent, non-overlapping finish sections of the same run.
   */
  function kitchenRuns(items,room,materialLookup=()=>null){
    const groups=new Map(),runs=[];
    for(const item of items){
      const member=assembledWorktopMember(item,items),assembledBase=Boolean(member),it=member??item;
      const k=kitchenSettings(it,assembledBase);if(!k)continue;
      const rotation=it.rotation||0,local=rotateXZ(it.x,it.z,-rotation),level=elevation(it,room);
      const back=local.z-it.depth/2-k.rearServiceGapMm,top=level+it.height;
      const key=[rotation,mmNumber(back),top,k.countertopDepthMm,k.countertopThicknessMm].join('|');
      if(!groups.has(key))groups.set(key,[]);
      const bodyLo=local.x-it.width/2,bodyHi=local.x+it.width/2;
      let lo=bodyLo,hi=bodyHi;
      if(k.countertopEnabled&&k.countertopThicknessMm>0){
        const id=it.assistant_carcass?.group_id??it.item_id;
        for(const panel of items){
          const trim=panel.kitchen_trim;
          if(trim?.cabinet_id!==id||trim.component||trim.part===-1||trim.tier==='mezzanine'||
             (panel.rotation||0)!==rotation||Math.abs(panel.elevation_mm+panel.height-top)>.5)continue;
          const p=rotateXZ(panel.x,panel.z,-rotation);
          if(p.z-panel.depth/2>=back+k.countertopDepthMm||p.z+panel.depth/2<=back)continue;
          // Cover the outer edge without moving the cabinet, its toe or the cutouts.
          if(trim.side==='left'&&Math.abs(bodyLo-(p.x+panel.width/2))<=.5)lo=Math.min(lo,p.x-panel.width/2);
          if(trim.side==='right'&&Math.abs(bodyHi-(p.x-panel.width/2))<=.5)hi=Math.max(hi,p.x+panel.width/2);
        }
      }
      groups.get(key).push({it,k,assembledBase,rotation,back,top,level,lo,hi,bodyLo,bodyHi});
    }
    for(const members of groups.values()){
      members.sort((a,b)=>a.lo-b.lo);const contiguous=[];
      for(const m of members){const last=contiguous.at(-1);if(last&&Math.abs(last.hi-m.lo)<=1){last.hi=m.hi;last.members.push(m);}else contiguous.push({lo:m.lo,hi:m.hi,members:[m]});}
      for(const run of contiguous){
        const f=run.members[0],center=(run.lo+run.hi)/2,origin=rotateXZ(center,f.back,f.rotation);
        const plan={run_id:'kitchen:'+run.members.map(m=>m.it.item_id).join(':'),members:run.members.map(m=>m.it.item_id),rotation:f.rotation,
          position:{x:origin.x,y:0,z:origin.z},countertopActualLengthMm:run.hi-run.lo,countertopDepthMm:f.k.countertopDepthMm,
          countertopStockLengthMm:f.k.countertopStockLengthMm,countertopThicknessMm:f.k.countertopThicknessMm,parts:[]};
        const add=(role,lo,hi,z,depth,y,height,id,ids,suffix='')=>{
          const material=id?materialLookup(id):null;
          plan.parts.push({part_id:plan.run_id+':'+role+':'+plan.parts.length+suffix,name:role==='counter'?'Столешница':'Цоколь',role,type:'panel',module_ids:ids,
            material:{variant_id:id||null,name:material?.name||null,article:material?.article||null},
            size:{x:hi-lo,y:height,z:depth},position:{x:(lo+hi)/2-center,y,z},
            orientation:{length_axis:'x',width_axis:role==='counter'?'z':'y',thickness_axis:role==='counter'?'y':'z'},
            length:hi-lo,width:role==='counter'?depth:height,thickness:role==='counter'?height:depth});
        };
        for(const role of ['counter','plinth']){
          const sections=[];
          for(const m of run.members){
            if(role==='counter'&&(!m.k.countertopEnabled||m.k.countertopThicknessMm<=0)||role==='plinth'&&m.assembledBase)continue;
            const {k,it}=m,id=role==='counter'?k.countertopMaterialId:k.plinthMaterialId;
            const plinthCenter=it.kitchenOffsets?sourceFrontProjection(it)-it.kitchenOffsets.plinth-9:-60;
            const z=role==='counter'?k.countertopDepthMm/2:k.rearServiceGapMm+it.depth+plinthCenter;
            const y=role==='counter'?m.top+k.countertopThicknessMm/2:m.level+k.legHeightMm/2;
            const height=role==='counter'?k.countertopThicknessMm:k.legHeightMm,depth=role==='counter'?k.countertopDepthMm:18;
            const stock=role==='counter'?k.countertopStockLengthMm:null;
            const c=cornerSpec(it),kick=role==='plinth'&&plinthExtensions(items,it.item_id,f.rotation,m.bodyLo,m.bodyHi,m.level+k.legHeightMm);
            const lo=kick?m.bodyLo+(c?.side!=='right'&&c?.wall_gap_mm?c.wall_gap_mm:-kick.left):m.lo;
            const hi=kick?m.bodyHi-(c?.side==='right'&&c.wall_gap_mm?c.wall_gap_mm:-kick.right):m.hi;
            const last=sections.at(-1);
            if(last&&last.hi===lo&&last.id===id&&last.z===z&&last.y===y&&last.height===height&&last.stock===stock){last.hi=hi;last.ids.push(it.item_id);}
            else sections.push({lo,hi,z,y,height,depth,id,stock,ids:[it.item_id]});
          }
          for(const s of sections){
            // The standard straight worktop needs 10 mm trimmed off each end.
            // Split the shared production plan, so a seam never crosses a fixture.
            const standard=role==='counter'&&s.id===DEFAULT_WORKTOP_ID&&s.stock===4100&&s.height===38&&
              run.members.every(m=>m.assembledBase&&m.it.countertopStockLengthMm==null&&!cornerSpec(m.it));
            const limit=standard?s.stock-20:s.stock||s.hi-s.lo;
            for(let lo=s.lo;lo<s.hi;){
              let hi=Math.min(lo+limit,s.hi);
              if(standard&&hi<s.hi){
                const ends=run.members.filter(m=>m.hi>lo&&m.hi<=hi);
                hi=ends.at(-1)?.hi??hi;
              }
              const ids=run.members.filter(m=>m.hi>lo&&m.lo<hi).map(m=>m.it.item_id);
              add(role,lo,hi,s.z,s.depth,s.y,s.height,s.id,ids);
              lo=hi;
            }
          }
        }
        // Automatic plinths follow cabinet fronts only. Exposed row ends stay open;
        // an explicitly selected manual L/U plinth is handled by accessories.js.
        runs.push(plan);
      }
    }
    // Worktop joins use the very same body positions and clearance as placement.
    // A workshop cabinet's bottom is its worktop carrier, even after reopening.
    const members=[...groups.values()].flat();
    for(const {it:corner,k:ck} of members){
      const spec=cornerSpec(corner);
      if(!spec)continue;
      const main=runs.find(r=>r.members.includes(corner.item_id));if(!main)continue;
      const found=members.find(({it})=>{
        if(it.item_id===corner.item_id||it.height!==corner.height)return false;
        const expected=cornerReturnPlacement(corner,it);
        return expected&&it.rotation===expected.rotation&&Math.abs(it.x-expected.x)<1&&Math.abs(it.z-expected.z)<1&&elevation(it,room)===elevation(corner,room);
      });
      if(!found)continue;
      const {it:mate,k:mk}=found,turned=runs.find(r=>r.members.includes(mate.item_id));
      const sign=spec.side==='right'?-1:1;
      const joinCounter=ck.countertopEnabled&&mk.countertopEnabled;
      const end=rotateXZ(mate.x-turned.position.x,mate.z-turned.position.z,-turned.rotation).x+sign*mate.width/2;
      const inTurn=(x,z)=>{const v=rotateXZ(x,z,corner.rotation||0);return rotateXZ(corner.x+v.x-turned.position.x,corner.z+v.z-turned.position.z,-turned.rotation).x;};
      const counterEnd=inTurn(0,-corner.depth/2-ck.rearServiceGapMm+ck.countertopDepthMm);
      const plinthEnd=inTurn(0,corner.depth/2+(corner.kitchenOffsets?sourceFrontProjection(corner)-corner.kitchenOffsets.plinth-18:-69));
      turned.parts=turned.parts.filter(p=>!(p.role==='plinth'&&p.orientation.thickness_axis==='x'&&Math.abs(p.position.x+sign*p.size.x/2-end)<1));
      for(const p of turned.parts){
        if(p.role==='counter'&&!joinCounter)continue;
        if(p.orientation.length_axis!=='x'||Math.abs(p.position.x+sign*p.size.x/2-end)>1)continue;
        const target=p.role==='counter'?sign*Math.max(sign*end,sign*counterEnd):plinthEnd,other=p.position.x-sign*p.size.x/2;
        p.size.x=sign*(target-other);p.length=p.size.x;p.position.x=(other+target)/2;
      }
      // A deeper main worktop can cover an entire short return cabinet. Clip
      // rectangles, including different worktop depths, instead of creating a
      // negative-length board or leaving two slabs on top of each other.
      for(const cover of main.parts.filter(p=>p.role==='counter'&&joinCounter)){
        const world=rotateXZ(cover.position.x,cover.position.z,main.rotation);
        const center=rotateXZ(main.position.x+world.x-turned.position.x,main.position.z+world.z-turned.position.z,-turned.rotation);
        const cut={x0:center.x-cover.size.z/2,x1:center.x+cover.size.z/2,z0:center.z-cover.size.x/2,z1:center.z+cover.size.x/2};
        turned.parts=turned.parts.flatMap(p=>{
          if(p.role!=='counter')return [p];
          const a={x0:p.position.x-p.size.x/2,x1:p.position.x+p.size.x/2,z0:p.position.z-p.size.z/2,z1:p.position.z+p.size.z/2};
          const x0=Math.max(a.x0,cut.x0),x1=Math.min(a.x1,cut.x1),z0=Math.max(a.z0,cut.z0),z1=Math.min(a.z1,cut.z1);
          if(x1<=x0||z1<=z0)return [p];
          return [[a.x0,x0,a.z0,a.z1],[x1,a.x1,a.z0,a.z1],[x0,x1,a.z0,z0],[x0,x1,z1,a.z1]]
            .filter(([l,r,b,t])=>r>l&&t>b).map(([l,r,b,t],i)=>({...p,part_id:p.part_id+':corner-cut-'+i,length:r-l,width:t-b,
              size:{...p.size,x:r-l,z:t-b},position:{...p.position,x:(l+r)/2,z:(b+t)/2}}));
        });
      }
      const topParts=turned.parts.filter(p=>p.role==='counter');
      turned.countertopActualLengthMm=topParts.length?Math.max(...topParts.map(p=>p.position.x+p.size.x/2))-Math.min(...topParts.map(p=>p.position.x-p.size.x/2)):0;
      const edge=rotateXZ(corner.x-main.position.x,corner.z-main.position.z,-main.rotation).x-sign*corner.width/2;
      const joint=edge+sign*(50+mate.depth-60+9);
      main.parts=main.parts.filter(p=>!(p.role==='plinth'&&p.orientation.thickness_axis==='x'&&Math.abs(p.position.x-sign*p.size.x/2-edge-sign*50)<1));
      for(const p of main.parts)if(p.role==='plinth'&&p.orientation.length_axis==='x'&&p.module_ids.includes(corner.item_id)&&sign*(p.position.x-sign*p.size.x/2-joint)<0){
        const other=p.position.x+sign*p.size.x/2;p.position.x=(joint+other)/2;p.size.x=sign*(other-joint);p.length=p.size.x;
      }
      main.corner_joints=(main.corner_joints||[]).concat({corner_id:corner.item_id,return_id:mate.item_id,
        wall_gap_mm:spec.wall_gap_mm??mk.rearServiceGapMm,filler_depth_mm:spec.filler_depth_mm??spec.front_extension_mm,
        ...(spec.side_clearance_mm==null?{}:{filler_width_mm:spec.filler_width_mm,side_clearance_mm:spec.side_clearance_mm}),
        ...(spec.front_reveal_mm==null?{}:{front_reveal_mm:spec.front_reveal_mm,joint_finish:spec.joint_finish}),
        countertop_enabled:joinCounter,side:spec.side??'left',joint:ck.countertopJoint});
    }
    for(const run of runs)run.parts=run.parts.flatMap(p=>{
      if(p.role!=='counter'||p.length<=4100)return [p];
      const out=[],start=p.position.x-p.size.x/2;
      for(let x=0;x<p.length;x+=4100){const length=Math.min(4100,p.length-x);out.push({...p,part_id:p.part_id+':stock-'+out.length,length,size:{...p.size,x:length},position:{...p.position,x:start+x+length/2}});}
      return out;
    });
    root.MF_COUNTERTOPS?.decorate(runs,items,{rotateXZ,cornerSpec,kitchenSettings});
    return runs;
  }
  const KITCHEN_FOOT_SIDE_MM=50;
  function kitchenLegs(it){
    if(root.MF_ACCESSORIES?.info(it))return [];
    const k=kitchenSettings(it);if(!k)return null;
    const corner=cornerSpec(it),sign=corner?.side==='right'?-1:1;
    const edge=it.width/2-KITCHEN_FOOT_SIDE_MM;
    const xs=corner?[-edge,520-it.width/2,edge].map(x=>sign*x):[-edge,edge];
    const frontInset=it.kitchenOffsets?it.kitchenOffsets.plinth+48-sourceFrontProjection(it):corner?80:95;
    const zs=[-it.depth/2+(corner?57:45),it.depth/2-frontInset];
    return xs.flatMap((x,i)=>zs.map((z,j)=>{
      // Leave space for the stock VOLPATO plate and clip on a narrow cargo unit.
      const dz=it.width<180&&x>0?(j===0?80:-80):0;
      return {part_id:it.item_id+':leg-'+(i*2+j+1),module_id:it.item_id,name:'Опора регулируемая',role:'leg',type:'hardware',
        height:k.legHeightMm,position:{x,y:k.legHeightMm/2,z:z+dz},orientation:{axis:'y'},...(dz?{depth_shift_mm:dz}:{})};
    }));
  }
  function bounds(it,room,includeFront=true){
    const points=[];
    const extension=it.module_type==='blank'||it.blum_case||it.modus_pa02||it.modus_partition||it.modus_ms161||!includeFront?0:root.MF_WALL_SPECIAL?.info(it)?cabinetFrontExtension(it):
      VITRINE?.info(it)?22.5:cornerSpec(it)?.front_extension_mm||20;
    for(const x of[-it.width/2,it.width/2])for(const z of[-it.depth/2-(includeFront?tallRearExtension(it):0),it.depth/2+extension]){
      const p=rotateXZ(x,z,it.rotation||0);points.push({x:p.x+it.x,z:p.z+it.z});
    }
    const y=elevation(it,room);
    const b={minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
      minZ:Math.min(...points.map(p=>p.z)),maxZ:Math.max(...points.map(p=>p.z)),minY:y,maxY:y+it.height};
    // Keep the outside box for snapping. Only the occupied strips block the aisle.
    if(it.modus_pa02&&root.MF_PA02){
      const plan=root.MF_PA02.paPlan(it.width,it.height,it.depth,it.modus_pa02);
      const project=(x,z)=>rotateXZ(x-it.width/2,z-it.depth/2,it.rotation||0);
      const volume=q=>{
        const a=project(q.x,q.z),c=project(q.x+q.w,q.z+q.d);
        return {minX:it.x+Math.min(a.x,c.x),maxX:it.x+Math.max(a.x,c.x),
          minZ:it.z+Math.min(a.z,c.z),maxZ:it.z+Math.max(a.z,c.z),minY:y+(q.low||0),maxY:y+(q.high??it.height),label:q.label};
      };
      b.areas=plan.zones.map(volume);
      b.strokes=plan.strokes.map(volume);
    }
    return b;
  }
  const overlaps=(a,b,tolerance=.5)=>a.areas?a.areas.some(v=>overlaps(v,b,tolerance)):
    b.areas?b.areas.some(v=>overlaps(a,v,tolerance)):a.minX<b.maxX-tolerance&&a.maxX>b.minX+tolerance&&
    a.minZ<b.maxZ-tolerance&&a.maxZ>b.minZ+tolerance&&a.minY<b.maxY-tolerance&&a.maxY>b.minY+tolerance;
  function roomObstacles(room,includeOpenings=false){
    const labels={shaft:'Вентшахта',column:'Выступ стены',radiator:'Радиатор',gas_cooker:'Газовая плита',gas_boiler:'Газовый котёл',water_heater:'Бойлер',
      'fridge-freestanding-single':'Холодильник','fridge-freestanding-double':'Холодильник','fridge-freestanding-side-by-side':'Холодильник Side-by-Side',
      'fridge-integrated-single':'Встраиваемый холодильник','fridge-integrated-double':'Встраиваемый холодильник'};
    Object.assign(labels,{sill:'Подоконник',power_panel:'Электрощиток',pipe:'Труба',beam:'Балка',baseboard:'Напольный плинтус',coving:'Потолочный плинтус',stretch_ceiling:'Натяжной потолок',curtain_rail:'Карниз',curtain:'Штора'});
    if(includeOpenings)Object.assign(labels,{door:'Дверной проём',window:'Окно'});
    return (room.features||[]).filter(f=>Object.hasOwn(labels,f.kind)).map(f=>
      includeOpenings&&['door','window'].includes(f.kind)?{...f,projection:Math.max(f.projection||0,5)}:f
    ).filter(f=>f.projection>0).map(f=>{
      const horizontal=['a','c'].includes(f.wall),span=horizontal?room.width:room.depth,along=-span/2+f.offset;
      const gap=f.wall_gap||0,minX=f.wall==='b'?room.width/2-f.projection-gap:f.wall==='d'?-room.width/2+gap:along;
      const minZ=f.wall==='a'?-room.depth/2+gap:f.wall==='c'?room.depth/2-f.projection-gap:along;
      return {id:f.id,kind:f.kind,name:f.label||labels[f.kind],minX,maxX:minX+(horizontal?f.width:f.projection),minZ,maxZ:minZ+(horizontal?f.projection:f.width),minY:f.elevation,maxY:f.elevation+f.height};
    });
  }
  // A back seated inside a machined pocket shares its bounding box with the
  // host panel. Permit only the intersection that actually lies inside that cut.
  function fittedBackOverlap(first,second,box,other){
    const group=first.assistant_carcass?.group_id;
    if(!group||second.assistant_carcass?.group_id!==group)return false;
    const spec=first.assistant_carcass.spec,appliance=spec.kitchenModel==='tall-appliance';
    const backKeys=appliance?[':appliance-back-upper',':appliance-back-lower']:[':back',':mezz-back'];
    const back=backKeys.find(key=>first.item_id===group+key||second.item_id===group+key);
    if(!back)return false;
    const upper=back===':mezz-back'&&spec.surround?.upper;
    const kind=appliance?'groove':upper?.groove?.kind??spec.backMount?.kind;
    if(!kind)return false;
    const host=first.item_id===group+back?second:first;
    const hostKey=host.item_id.slice(group.length);
    if(appliance&&![':left',':right'].includes(hostKey))return false;
    const shared=upper?.sharedSides&&[':left',':right'].includes(hostKey);
    if(!shared&&hostKey.startsWith(':mezz-')!==(back===':mezz-back')||
      !host.blank_machining||!['side','horizontal'].includes(host.blank_axis))return false;
    const side=host.blank_axis==='side',T=host.blank_thickness_mm;
    const coords=[];
    for(const x of [Math.max(box.minX,other.minX),Math.min(box.maxX,other.maxX)])
      for(const z of [Math.max(box.minZ,other.minZ),Math.min(box.maxZ,other.maxZ)])
        for(const y of [Math.max(box.minY,other.minY),Math.min(box.maxY,other.maxY)]){
          const p=rotateXZ(x-host.x,z-host.z,-host.rotation),up=y-host.elevation_mm;
          coords.push([p.z+host.depth/2,side?up:p.x+host.width/2,side?T/2-p.x:up]);
        }
    const inside=(v,lo,hi)=>v>=lo-.001&&v<=hi+.001;
    return host.blank_machining.some(c=>c.kind===kind&&c.edge==='x0'&&
      coords.every(([u,v,t])=>inside(u,c.offset||0,(c.offset||0)+c.width)&&
        inside(v,c.start||0,host.blank_length_mm-(c.end||0))&&inside(c.face?T-t:t,0,c.depth)));
  }
  // Only the specified HDF sheet inside the measured grooves of its own drawer.
  function fittedDrawerFloor(a,b,box,other){
    const floor=a.blank_thickness_mm===3||a.blank_thickness_mm===4?a:b,host=floor===a?b:a;
    if((floor.blank_thickness_mm!==3&&floor.blank_thickness_mm!==4)||floor.blank_axis!=='horizontal'||!host.blank_machining?.length)return false;
    const group=floor.assistant_carcass?.group_id;
    if(!group||host.assistant_carcass?.group_id!==group||host.rotation!==floor.rotation)return false;
    const row=/^drawer-(\d+)-(\d+)-bottom$/.exec(floor.item_id.slice(group.length+1));
    const definition=row&&floor.assistant_carcass.spec.drawerBanks?.[row[1]]?.faces?.[row[2]];
    if(!definition?.floorGroove||(definition.floorStock??3)!==floor.blank_thickness_mm)return false;
    const prefix=group+':drawer-'+row[1]+'-'+row[2]+'-',role=host.item_id.slice(prefix.length);
    if(!host.item_id.startsWith(prefix)||!['side-left','side-right','front','rear'].includes(role))return false;
    const side=role.startsWith('side-'),face=role==='side-left'||role==='front'?0:1;
    const cut=host.blank_machining.find(c=>c.kind==='groove'&&c.edge===(side?'y0':'x1')&&c.face===face);
    if(!cut||floor.elevation_mm<host.elevation_mm+cut.offset-.001||
      floor.elevation_mm+floor.height>host.elevation_mm+cut.offset+cut.width+.001)return false;
    for(const x of [Math.max(box.minX,other.minX),Math.min(box.maxX,other.maxX)])
      for(const z of [Math.max(box.minZ,other.minZ),Math.min(box.maxZ,other.maxZ)]){
        const p=rotateXZ(x-host.x,z-host.z,-host.rotation);
        const bite=host.blank_thickness_mm/2+(side?p.x:-p.z)*(face?1:-1);
        const span=side?host.depth:host.width,pos=span/2+(side?p.z:p.x);
        if(bite<-.001||bite>cut.depth+.001||pos<(cut.start||0)-.001||pos>span-(cut.end||0)+.001)return false;
      }
    return true;
  }
  // The only permitted overlap is the portion of a matching row board inside its routed recess.
  function fittedRowToe(a,b){
    const side=a.blank_plinth_notch?a:b,board=side===a?b:a,n=side.blank_plinth_notch;
    if(!n||side.blank_axis!=='side'||board.blank_axis!=='back'||!board.item_id.endsWith(':plinth')||
      side.rotation!==board.rotation||n.radius!==5||side.assistant_carcass?.spec.kitchenModel||
      board.assistant_carcass?.spec.kitchenModel||side.assistant_carcass?.row?.plinth!=='shared'||
      side.assistant_carcass.row.plinthGroup!==board.assistant_carcass?.row?.plinthGroup)return false;
    const owner=board.assistant_carcass.group_id,member=side.assistant_carcass.group_id;
    if(!(board.blank_plinth_run??[owner]).includes(member)||!['left','right'].some(k=>side.item_id===member+':'+k))return false;
    const p=rotateXZ(board.x-side.x,board.z-side.z,-side.rotation);
    const gap=p.z-board.depth/2-(side.depth/2-n.depth);
    const above=side.elevation_mm+n.height-board.elevation_mm-board.height;
    return gap>=.999&&above>=2.999&&board.elevation_mm===side.elevation_mm&&
      Math.abs(p.x)+side.width/2<=board.width/2+.001&&Math.max(0,5-gap)**2+Math.max(0,5-above)**2<=25.00001;
  }
  // The collision shape is the same rectangular envelope used by the stock
  // planner. A wall crossing any interior interval also catches concave rooms.
  function crossesContour(b,room){
    const path=room.measurements?.contour;
    if(!path)return false;
    if(b.areas)return b.areas.some(area=>crossesContour(area,room));
    const {points,closed}=path;
    const x0=b.minX+room.width/2+.499,x1=b.maxX+room.width/2-.499;
    const z0=b.minZ+room.depth/2+.499,z1=b.maxZ+room.depth/2-.499;
    const x=(x0+x1)/2,z=(z0+z1)/2;
    let inside=false;
    for(let i=0;i<points.length-(closed?0:1);i++){
      const [a,c]=points[i],[d,e]=points[(i+1)%points.length];
      if((c>z)!==(e>z)&&x<a+(d-a)*(z-c)/(e-c))inside=!inside;
      let lo=0,hi=1;
      for(const [at,step,min,max]of [[a,d-a,x0,x1],[c,e-c,z0,z1]]){
        if(!step){if(at<min||at>max){hi=-1;break;}continue;}
        const u=(min-at)/step,v=(max-at)/step;
        lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
      }
      if(hi>=lo)return true;
    }
    return closed&&!inside;
  }
  // Orthographic section of the measured obstruction in machining coordinates.
  // A cut must clear the whole measured box, including its corners.
  function pipeCut(it,pipe,room,margin=0){
    if(it.module_type!=='blank'||pipe.kind!=='pipe'||!overlaps(bounds(it,room),pipe,0))return null;
    const W=it.blank_width_mm,L=it.blank_length_mm;
    if(!(W>0&&L>0)||!Number.isFinite(margin)||margin<0)return null;
    const uv=[];
    for(const x of [pipe.minX,pipe.maxX])for(const z of [pipe.minZ,pipe.maxZ]){
      const p=rotateXZ(x-it.x,z-it.z,-(it.rotation||0));
      for(const h of [pipe.minY,pipe.maxY]){
        const y=h-elevation(it,room);
        const pair={side:[p.z+W/2,y],horizontal:[p.z+W/2,p.x+L/2],
          back:[W-y,p.x+L/2],front:[p.x+W/2,y]}[it.blank_axis];
        if(!pair)return null;
        uv.push(pair);
      }
    }
    const range=(i,max)=>{
      const values=uv.map(p=>p[i]);
      return [Math.max(0,Math.floor(Math.min(...values)-margin)),Math.min(max,Math.ceil(Math.max(...values)+margin))];
    };
    const [x0,x1]=range(0,W),[y0,y1]=range(1,L);
    if(x1<=x0||y1<=y0)return null;
    const fromX=x1===W,fromY=y1===L,x=fromX?0:x0,y=fromY?0:y0;
    return {x,y,fromX,fromY,w:x1-x0,h:y1-y0,kind:!x&&!y?'corner':!x||!y?'notch':'rect'};
  }
  function pipeCleared(it,pipe,room){
    if(!it.blank_cutouts?.length||pipe.kind!=='pipe')return false;
    const cut=pipeCut(it,pipe,room);if(!cut)return false;
    const W=it.blank_width_mm,L=it.blank_length_mm;
    const start=op=>[op.fromX?W-op.x-op.w:op.x,op.fromY?L-op.y-op.h:op.y];
    const [x,y]=start(cut);
    return it.blank_cutouts.some(op=>{
      const [u,v]=start(op);
      if(!['rect','notch','corner','circle','oval'].includes(op.kind))return false;
      if(!(u<=x&&v<=y&&u+op.w>=x+cut.w&&v+op.h>=y+cut.h))return false;
      // Check all four corners of the measured pipe envelope in the true
      // opening. A bounding box alone would ignore the material left at R.
      if(op.r||op.kind==='circle'||op.kind==='oval'){
        for(const a of [x-u,x+cut.w-u])for(const b of [y-v,y+cut.h-v]){
          if(op.kind==='circle'||op.kind==='oval'){
            if(Math.hypot(2*a/op.w-1,2*b/op.h-1)>1+1e-8)return false;
            continue;
          }
          for(const right of [false,true])for(const high of [false,true]){
            if(op.x===0&&right===op.fromX||op.y===0&&high===op.fromY)continue;
            const dx=Math.max(0,op.r-(right?op.w-a:a)),dy=Math.max(0,op.r-(high?op.h-b:b));
            if(Math.hypot(dx,dy)>op.r+1e-8)return false;
          }
        }
      }
      return true;
    });
  }
  function placementError(it,items,room){
    if(![it.x,it.z,it.width,it.height,it.depth,elevation(it,room)].every(Number.isFinite))return 'Некорректные размеры или положение';
    if(it.modus_pa02){
      try{
        const issue=root.MF_PA02.paRoomIssue(it,room);
        if(issue)return issue;
      }catch(e){return e.message}
    }
    if(!it.blum_case&&!it.modus_pa02&&!it.modus_partition&&!it.modus_ms161&&it.module_type!=='blank'&&(it.width<150||it.height<250||it.depth<200))return 'Размер меньше допустимого';
    if(it.module_type==='blank'&&(it.width<1||it.height<1||it.depth<1))return 'Некорректные размеры детали';
    const b=bounds(it,room);
    if(b.minX<-room.width/2-.5||b.maxX>room.width/2+.5||b.minZ<-room.depth/2-.5||b.maxZ>room.depth/2+.5)return 'Модуль выходит за границы помещения';
    if(crossesContour(b,room))return 'Модуль пересекает стену или выходит за контур замера';
    const k=kitchenSettings(it);
    if(k?.countertopEnabled)for(const x of[-it.width/2,it.width/2])for(const z of[-it.depth/2-k.rearServiceGapMm,-it.depth/2-k.rearServiceGapMm+k.countertopDepthMm]){
      const p=rotateXZ(x,z,it.rotation||0);
      if(Math.abs(p.x+it.x)>room.width/2+.5||Math.abs(p.z+it.z)>room.depth/2+.5)return 'Столешница выходит за границы помещения';
    }
    if(b.minY<0||b.maxY>room.height+.5)return 'Модуль выходит за высоту помещения';
    const obstacles=roomObstacles(room,!!it.modus_pa02),blocked=obstacles.find(o=>overlaps(b,o)&&!pipeCleared(it,o,room));
    const moves=b.strokes||[];
    for(const v of moves){
      const o=obstacles.find(q=>overlaps(v,q));
      if(o||crossesContour(v,room)||v.minX< -room.width/2||v.maxX>room.width/2||v.minZ< -room.depth/2||v.maxZ>room.depth/2)
        return v.label+' · полному открыванию мешает '+(o?.name||'стена')+'. Измените положение блока.';
    }
    if(it.modus_pa02&&blocked)return 'Гардеробная перекрывает «'+blocked.name+'». Выберите другую стену или уменьшите ряд.';
    if(blocked)return (['shaft','column'].includes(blocked.kind)?'Пересечение с выступом стены: ':'Пересечение с оборудованием: ')+blocked.name;
    if(k?.countertopEnabled&&(obstacles.length||room.measurements?.contour)){
      const points=[];
      for(const x of[-it.width/2,it.width/2])for(const z of[-it.depth/2-k.rearServiceGapMm,-it.depth/2-k.rearServiceGapMm+k.countertopDepthMm]){const p=rotateXZ(x,z,it.rotation||0);points.push({x:p.x+it.x,z:p.z+it.z});}
      const top={minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minZ:Math.min(...points.map(p=>p.z)),maxZ:Math.max(...points.map(p=>p.z)),minY:b.maxY,maxY:b.maxY+k.countertopThicknessMm};
      if(crossesContour(top,room))return 'Столешница выходит за контур замера';
      const obstruction=obstacles.find(o=>overlaps(top,o));if(obstruction)return (['shaft','column'].includes(obstruction.kind)?'Столешница пересекает выступ стены: ':'Столешница пересекает оборудование: ')+obstruction.name;
    }
    let movement='';
    const other=items.find(x=>{
      if(x.item_id===it.item_id)return false;
      const box=bounds(x,room);
      const a=moves.find(q=>overlaps(q,box)),v=box.strokes?.find(q=>overlaps(q,b));
      if(a||v){
        movement=(a||v).label+' · полному открыванию мешает «'+(a?x:it).name+'». Измените положение.';
        return true;
      }
      return overlaps(b,box)&&!fittedBackOverlap(it,x,b,box)&&!fittedRowToe(it,x)&&!fittedDrawerFloor(it,x,b,box);
    });
    return movement||(other?'Пересечение: '+other.name:'');
  }
  function legacyCutParts(it,template){
    const thickness=18,inner=Math.max(1,it.width-2*thickness),parts=[];
    const row=(name,length,width,qty,role='body')=>({name,length,width,qty,role,thickness,
      variant:role==='front'?it.front_variant_id:it.body_variant_id,edges:[],edgeReview:true});
    parts.push(row('Боковина левая',it.height-heights(it).base_height,it.depth,1));
    parts.push(row('Боковина правая',it.height-heights(it).base_height,it.depth,1));
    parts.push(row('Крышка/дно',inner,it.depth,2));
    if(it.base==='plinth')parts.push(row('Цоколь',it.width,Math.round(it.depth*.78),1));
    const shelfDepth=it.depth-(it.module_type==='wardrobe'?1:0);
    if(['tall_cabinet','wardrobe'].includes(it.module_type))
      parts.push(row('Полка',inner,shelfDepth,Math.max(2,Math.floor(it.height/500))));
    if(it.layout==='niche')parts.push(row('Полка ниши',inner,shelfDepth,1));
    const grouped=new Map();
    for(const f of facadeCells(it,template)){
      const name=f.kind==='drawer'?'Фасад ящика':'Фасад двери';
      const key=[name,f.w,f.h].join('|');
      if(!grouped.has(key))grouped.set(key,row(name,f.w,f.h,0,'front'));
      grouped.get(key).qty++;
    }
    return [...parts,...grouped.values()];
  }
  root.MF_FURNITURE_CORE=Object.freeze({KITCHEN_FOOT_SIDE_MM,KITCHEN_PARAMETERS,sourceHasBack,sourceOffsets,sourceFrontProjection,WORKSHOP_CORNER,handleCorner,cornerReveal,flushCorner,DEFAULT_WORKTOP_ID,carriesWorktop,withDefaultWorktop,withWorktopThickness,assembledWorktopMember,assemblyRearGap,sinkBoard,blankEdgeCode,shelfMounting,DEFAULT_MATERIALS,withDefaultMaterials,BASE_SOURCE_REVISION,refreshBaseSource,VITRINE,VITRINE_VARIANTS,VITRINE_FAMILY,APPLIANCE_TALL_FAMILY,APPLIANCE_TALL_VARIANTS,TALL_FAMILY,TALL_VARIANTS,TALL_GOLA_FAMILY,TALL_GOLA_VARIANTS,tallFamily,tallGolaProfiles,TALL_PRODUCTION,tallVariantInfo,tallVariant,tallDefaultId,tallUpperShelves,tallShelfAdjustment,tallDrawerKit,tallDrawerNote,FACADE_GAP_MM,MM_TO_WORLD,PILOT_PRODUCTION,WALL_PRODUCTION,SPECIAL_BASE_PRODUCTION,CORNER_PRODUCTION,PRODUCTION_MODELS,sourceProduction,DOOR_FAMILIES,doorFamilyById,doorFamily,doorVariant,CORNER_FAMILY,CORNER_VARIANTS,cornerVariantInfo,cornerVariant,cornerSpec,cornerReturnPlacement,dimensionError,DRAWER_SLIDE_RULE,KITCHEN_DEFAULTS,drawerSlideLengthMm,productionShelves,productionHardware,isKitchenModule,kitchenGroup,scopeMatches,isTallModule,cabinetFrontExtension,tallRearExtension,cabinetFrontDatum,tallWallPlacement,alignTallFront,alignTallTop,kitchenSettings,golaCountertop,alignKitchenChange,normalizeKitchen,kitchenRuns,plinthExtensions,kitchenLegs,productionParts,legacyCutParts,heights,rightAnchoredWidth,dimensionPatch,facadeCells,legacyFrontSpec,elevation,upperWorktopTop,mountedItems,syncUpperMounting,tier,rotateXZ,bounds,overlaps,roomObstacles,pipeCut,pipeCleared,placementError,assemblyModuleLayout});
})(globalThis);
