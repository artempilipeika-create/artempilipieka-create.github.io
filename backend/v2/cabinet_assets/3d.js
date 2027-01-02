'use strict';
const plannerRequested=document.body.dataset.plannerRequested==='webgl';

const $=id=>document.getElementById(id);
/* native-order:catalogue */
const FACADE_GAP_MM=1.5;

const moduleDefs={
  chest:{name:'Комод',w:1000,h:850,d:450,layout:'combo',drawers:3,base:'plinth'},
  base_cabinet:{name:'Кухня · нижний',w:600,h:820,d:560,layout:'doors',drawers:0,base:'plinth'},
  wall_cabinet:{name:'Кухня · верхний',w:600,h:720,d:320,layout:'doors',drawers:0,base:'wall'},
  tall_cabinet:{name:'Пенал',w:600,h:2200,d:560,layout:'doors',drawers:0,base:'plinth'},
  wardrobe:{name:'Шкаф',w:1200,h:2400,d:600,layout:'doors',drawers:0,base:'plinth'},
  vanity:{name:'Тумба',w:800,h:600,d:500,layout:'drawers',drawers:2,base:'wall'}
};

const kitchenTemplates={
  'base.one_door':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Нижний · 1 дверь',itemName:'Кухня · нижний',
    description:'Один накладной фасад',defaults:{w:400,h:820,d:560,layout:'doors',drawers:0,base:'plinth'},
    limits:{w:[250,650],h:[600,1000],d:[450,700]},front:{kind:'doors',count:1}
  },
  'base.two_door':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Нижний · 2 двери',itemName:'Кухня · нижний · 2 двери',
    description:'Два равных накладных фасада',defaults:{w:800,h:820,d:560,layout:'doors',drawers:0,base:'plinth'},
    limits:{w:[600,1200],h:[600,1000],d:[450,700]},front:{kind:'doors',count:2}
  },
  'base.drawers_2':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Нижний · 2 ящика',itemName:'Кухня · нижний · 2 ящика',
    description:'Два равных фасада ящиков',defaults:{w:600,h:820,d:560,layout:'drawers',drawers:2,base:'plinth'},
    limits:{w:[300,1200],h:[600,1000],d:[450,700]},front:{kind:'drawers',count:2}
  },
  'base.drawers_3':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Нижний · 3 ящика',itemName:'Кухня · нижний · 3 ящика',
    description:'Три равных фасада ящиков',defaults:{w:600,h:820,d:560,layout:'drawers',drawers:3,base:'plinth'},
    limits:{w:[300,1200],h:[600,1000],d:[450,700]},front:{kind:'drawers',count:3}
  },
  'base.drawers_4':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Нижний · 4 ящика',itemName:'Кухня · нижний · 4 ящика',
    description:'Четыре равных фасада ящиков',defaults:{w:600,h:820,d:560,layout:'drawers',drawers:4,base:'plinth'},
    limits:{w:[300,1200],h:[600,1000],d:[450,700]},front:{kind:'drawers',count:4}
  },
  'base.drawer_door':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Нижний · ящик + дверь',itemName:'Кухня · нижний · ящик + дверь',
    description:'Верхний ящик и нижний дверной фасад',defaults:{w:600,h:820,d:560,layout:'combo',drawers:1,base:'plinth'},
    limits:{w:[300,900],h:[600,1000],d:[450,700]},front:{kind:'combo',drawerRows:1,drawerRatio:.25,doors:1}
  },
  'base.drawers2_door':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Нижний · 2 ящика + дверь',itemName:'Кухня · нижний · 2 ящика + дверь',
    description:'Два верхних ящика и нижняя дверь',defaults:{w:600,h:820,d:560,layout:'combo',drawers:2,base:'plinth'},
    limits:{w:[350,1000],h:[600,1000],d:[450,700]},front:{kind:'combo',drawerRows:2,drawerRatio:.36,doors:1}
  },
  'base.sink_2door':{
    category:'Нижние модули',module_type:'base_cabinet',label:'Мойка · 2 двери',itemName:'Кухня · мойка · 2 двери',
    description:'Модуль под мойку, два фасада',defaults:{w:800,h:820,d:560,layout:'doors',drawers:0,base:'plinth'},
    limits:{w:[600,1200],h:[600,1000],d:[450,700]},front:{kind:'doors',count:2}
  },
  'wall.one_door':{
    category:'Верхние модули',module_type:'wall_cabinet',label:'Верхний · 1 дверь',itemName:'Кухня · верхний',
    description:'Один накладной фасад',defaults:{w:400,h:720,d:320,layout:'doors',drawers:0,base:'wall'},
    limits:{w:[250,650],h:[300,1400],d:[250,500]},front:{kind:'doors',count:1}
  },
  'wall.two_door':{
    category:'Верхние модули',module_type:'wall_cabinet',label:'Верхний · 2 двери',itemName:'Кухня · верхний · 2 двери',
    description:'Два равных накладных фасада',defaults:{w:800,h:720,d:320,layout:'doors',drawers:0,base:'wall'},
    limits:{w:[600,1200],h:[300,1400],d:[250,500]},front:{kind:'doors',count:2}
  },
  'wall.horizontal':{
    category:'Верхние модули',module_type:'wall_cabinet',label:'Верхний · горизонтальный',itemName:'Кухня · верхний · горизонтальный',
    description:'Один горизонтальный фасад',defaults:{w:800,h:360,d:320,layout:'doors',drawers:0,base:'wall'},
    limits:{w:[450,1400],h:[250,700],d:[250,500]},front:{kind:'doors',count:1}
  },
  'tall.one_door':{
    category:'Пеналы',module_type:'tall_cabinet',label:'Пенал · 1 дверь',itemName:'Пенал',
    description:'Высокий модуль с одним фасадом',defaults:{w:600,h:2200,d:560,layout:'doors',drawers:0,base:'plinth'},
    limits:{w:[300,700],h:[1600,2800],d:[300,700]},front:{kind:'doors',count:1}
  },
  'tall.two_door':{
    category:'Пеналы',module_type:'tall_cabinet',label:'Пенал · 2 двери',itemName:'Пенал · 2 двери',
    description:'Высокий модуль с двумя фасадами',defaults:{w:900,h:2200,d:560,layout:'doors',drawers:0,base:'plinth'},
    limits:{w:[700,1400],h:[1600,2800],d:[300,700]},front:{kind:'doors',count:2}
  }
};

const defaultTemplateByModule={
  base_cabinet:'base.one_door',
  wall_cabinet:'wall.one_door',
  tall_cabinet:'tall.one_door'
};

const bazisModules=[{"id":"bazis.460987c9a8e8","source_file":"НМД1-200. Карго.fr3d","source_sha256":"a2a0c04ed70c493824d145c040f285b7c84deda6a0995b2cabea69c7b3bdfbf4","label":"Карго 200","group":"Нижние БАЗИС","module_type":"base_cabinet","defaults":{"w":200,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[150,400],"h":[600,1000],"d":[450,700]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.0211e4f77fc4","source_file":"НМД1-600. отк L.fr3d","source_sha256":"cd5f119cec7467047cdac6ea1bc4aaafa95c4fa092cc92a101509003dbbd16b5","label":"Нижний 1 дверь L","group":"Нижние БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[300,900],"h":[600,1000],"d":[450,700]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.facfa0cd038b","source_file":"НМД1-600. отк L.Мойка.fr3d","source_sha256":"cbc8eda7e1437b09e8043e147663ecfa63848bc942ef319456dae8ec6f8e9131","label":"Нижний 1 дверь L · мойка","group":"Нижние БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[300,900],"h":[600,1000],"d":[450,700]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.784bf9af84f8","source_file":"НМД1-600. отк P.fr3d","source_sha256":"1ac5f7edba13c42c67007525a3b66738eb7937b4c6a35fb901d50144ad696df1","label":"Нижний 1 дверь P","group":"Нижние БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[300,900],"h":[600,1000],"d":[450,700]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.b226370aab54","source_file":"НМД1-600. отк P.Мойка.fr3d","source_sha256":"bf92ea3711072d167897fc63d9c7fcf50319ffcda370e4e95e6921f71298b9ab","label":"Нижний 1 дверь P · мойка","group":"Нижние БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[300,900],"h":[600,1000],"d":[450,700]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.3079d0656398","source_file":"НМД2-600..fr3d","source_sha256":"d79434c8d5e93744fcb37461491c9ec7560c1c78ad16d99a76ce7433fb9dfc80","label":"Нижний 2 двери","group":"Нижние БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[500,1200],"h":[600,1000],"d":[450,700]},"front":{"kind":"doors","count":2},"resize":true},{"id":"bazis.5731630ddd87","source_file":"НМД2-600.Мойка.fr3d","source_sha256":"29f75ec2208db5f29d0fdc3a01718419a73635b0ae64d84424460229895704f6","label":"Нижний 2 двери · мойка","group":"Нижние БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[500,1200],"h":[600,1000],"d":[450,700]},"front":{"kind":"doors","count":2},"resize":true},{"id":"bazis.39f282e08f0c","source_file":"НМРШ2-600.З.С 3ММ Гвозди  Шариковые напр без довод .fr3d","source_sha256":"7b141b668de043829e27e2bb48c9199517a354897c93ba55f4bfd1b9ff27dcbc","label":"Нижний 2 ящика","group":"Ящики БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"drawers","drawers":2,"base":"plinth"},"limits":{"w":[300,1200],"h":[600,1000],"d":[450,700]},"front":{"kind":"drawers","count":2},"resize":true},{"id":"bazis.5f5697e39e27","source_file":"НМРШ3-600.З.С 3ММ Гвозди  Шариковые напр без довод .fr3d","source_sha256":"c9ae8a439ccd0c158b70e6cd9b0dcabe175adda43e59a2d8c8e09e7cd65e979d","label":"Нижний 3 ящика","group":"Ящики БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"drawers","drawers":3,"base":"plinth"},"limits":{"w":[300,1200],"h":[600,1000],"d":[450,700]},"front":{"kind":"drawers","count":3},"resize":true},{"id":"bazis.858266606bc5","source_file":"ВМД1-600. отк L.fr3d","source_sha256":"858266606bc5e6f36a96635c155beb8f86161ce869956a8f961f27406db7ebc2","label":"ВМД1 L","group":"Верхние БАЗИС","module_type":"wall_cabinet","defaults":{"w":600,"h":720,"d":317,"layout":"doors","drawers":0,"base":"wall"},"limits":{"w":[300,900],"h":[300,1400],"d":[250,500]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.2175c60e84a6","source_file":"ВМД1-600. отк P.fr3d","source_sha256":"2175c60e84a6eb6eeefa62eaddc611f2180b6a3060a0ea3aa1b5305ffbcc6ed5","label":"ВМД1 P","group":"Верхние БАЗИС","module_type":"wall_cabinet","defaults":{"w":600,"h":720,"d":317,"layout":"doors","drawers":0,"base":"wall"},"limits":{"w":[300,900],"h":[300,1400],"d":[250,500]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.877ba2f68d92","source_file":"ВМД2-600..fr3d","source_sha256":"877ba2f68d92a70a6eab2c792300e3fea8cc126ab9fbc8966f36b6f2d52ffad3","label":"ВМД2","group":"Верхние БАЗИС","module_type":"wall_cabinet","defaults":{"w":600,"h":720,"d":317,"layout":"doors","drawers":0,"base":"wall"},"limits":{"w":[500,1200],"h":[300,1400],"d":[250,500]},"front":{"kind":"doors","count":2},"resize":true},{"id":"bazis.b89bf9852860","source_file":"ВМД1-600. отк L. (Сушка).fr3d","source_sha256":"b89bf98528601e2bc74e52bc19cc6904a20ff90ed6f0785c1d599c7aac4250fd","label":"ВМД1 L · Сушка","group":"Верхние БАЗИС","module_type":"wall_cabinet","defaults":{"w":600,"h":720,"d":317,"layout":"doors","drawers":0,"base":"wall"},"limits":{"w":[300,900],"h":[300,1400],"d":[250,500]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.60f79b573cd1","source_file":"ВМД1-600. отк P. (Сушка).fr3d","source_sha256":"60f79b573cd1ae910e0f5ec2796798e4250e3c2e0a2df0f52372d528dace9005","label":"ВМД1 P · Сушка","group":"Верхние БАЗИС","module_type":"wall_cabinet","defaults":{"w":600,"h":720,"d":317,"layout":"doors","drawers":0,"base":"wall"},"limits":{"w":[300,900],"h":[300,1400],"d":[250,500]},"front":{"kind":"doors","count":1},"resize":true},{"id":"bazis.1ac4fadd97b7","source_file":"ВМД2-600.(Сушка).fr3d","source_sha256":"1ac4fadd97b74ebaf1d52e9d37c5d3e8652857c9422032e64dd3d0671911a63b","label":"ВМД2 · Сушка","group":"Верхние БАЗИС","module_type":"wall_cabinet","defaults":{"w":600,"h":720,"d":317,"layout":"doors","drawers":0,"base":"wall"},"limits":{"w":[500,1200],"h":[300,1400],"d":[250,500]},"front":{"kind":"doors","count":2},"resize":true},{"id":"bazis.b4420a0b4bbc","source_file":"НМУ-1000. Д1 (Мойка) L.fr3d","source_sha256":"5bc821b8f246c9e93a777dab38a032d900731b92b14be0839b9c5a5116117764","label":"Угловой Д1 L · мойка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":1},"resize":false},{"id":"bazis.694511d86dab","source_file":"НМУ-1000. Д1 (Мойка) P.fr3d","source_sha256":"3a1f04600696fa767cb1de53ac3bab6994a687b0c7fa98ce7172acd6e988e04e","label":"Угловой Д1 P · мойка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":1},"resize":false},{"id":"bazis.2ae4fb340b9e","source_file":"НМУ-1000. Д1 (Полка) L.fr3d","source_sha256":"f12f03b2e78a50e605ca21bf4c84a7e134bd8cf3efb8def19dcad220c86ce50a","label":"Угловой Д1 L · полка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":1},"resize":false},{"id":"bazis.e182ac006a55","source_file":"НМУ-1000. Д1 (Полка) P.fr3d","source_sha256":"210766c11c885da75f21a6647ea6c7731d14ab22c84a0c9e9f3264c211020312","label":"Угловой Д1 P · полка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":1},"resize":false},{"id":"bazis.a3270de534ee","source_file":"НМУ-1000. Д2 (Мойка) L.fr3d","source_sha256":"dcc4cc52e3ae24ab001dd8c1f7c33756744bca923ef24900556521736a01a474","label":"Угловой Д2 L · мойка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":2},"resize":false},{"id":"bazis.3858e6709c36","source_file":"НМУ-1000. Д2 (Мойка) P.fr3d","source_sha256":"d845c9cadd5f6bbf027e5bcbbe5da430e04cb15368ececd2a0b9bc18faf1ab9d","label":"Угловой Д2 P · мойка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":2},"resize":false},{"id":"bazis.2cc272f6bcdc","source_file":"НМУ-1000. Д2 (Полка) L.fr3d","source_sha256":"5c6732152cb42d99cdacae21a8ad7105126c50fca68ebcbc64e1ed0b6edcfff5","label":"Угловой Д2 L · полка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":2},"resize":false},{"id":"bazis.b738c256b0c1","source_file":"НМУ-1000. Д2 (Полка) P.fr3d","source_sha256":"8a0e6489def9e870f9592bcfd2d2316319584df6b645c800bb732cd8e56ecf02","label":"Угловой Д2 P · полка","group":"Угловые БАЗИС","module_type":"base_cabinet","defaults":{"w":1000,"h":720,"d":1000,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[800,1200],"h":[600,1000],"d":[800,1200]},"front":{"kind":"doors","count":2},"resize":false},{"id":"bazis.9e77f4333545","source_file":"НШД-600. 595мм .fr3d","source_sha256":"b1d83b58fc32f95f5a1924bad1c60f50267f38f13de122db4def7f0610d1df65","label":"Модуль 600 · ниша 595","group":"Техника БАЗИС","module_type":"base_cabinet","defaults":{"w":600,"h":720,"d":560,"layout":"doors","drawers":0,"base":"plinth"},"limits":{"w":[550,650],"h":[600,1000],"d":[450,700]},"front":{"kind":"none"},"resize":true},{"id":"bazis.a95a0f22b385","source_file":"Фасад.Обычный ПМ.fr3d","source_sha256":"edddcff08dfff9af3b77dfe8f14897cfb66fa2b946c709bb16ef01a0a3ec22ef","label":"Фасад · обычный ПМ","group":"Компоненты БАЗИС","module_type":"component","defaults":{"w":600,"h":720,"d":18,"layout":"doors","drawers":0,"base":"wall"},"limits":{"w":[100,3000],"h":[100,3000],"d":[16,30]},"front":{"kind":"none"},"resize":false,"component":true}];
const pilotProductionById=globalThis.MF_FURNITURE_CORE.PRODUCTION_MODELS;
for(const v of globalThis.MF_FURNITURE_CORE.CORNER_VARIANTS)bazisModules.push({
  id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:'Угловые БАЗИС',module_type:'base_cabinet',
  defaults:{w:1000,h:820,d:510,layout:'doors',drawers:0,base:'plinth'},limits:{w:[800,1834],h:[700,1100],d:[450,700]},
  front:{kind:'doors',count:v.door_count},resize:true
});
for(const v of [...globalThis.MF_FURNITURE_CORE.TALL_VARIANTS,...globalThis.MF_FURNITURE_CORE.APPLIANCE_TALL_VARIANTS,...globalThis.MF_FURNITURE_CORE.TALL_GOLA_VARIANTS,...globalThis.MF_FURNITURE_CORE.VITRINE_VARIANTS])bazisModules.push({
  id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:'Пеналы БАЗИС',module_type:'tall_cabinet',
  defaults:{w:600,h:v.native_height||2000,d:600,layout:v.drawer?'combo':'doors',drawers:v.drawer?1:0,base:'plinth'},resize:true
});
for(const v of (globalThis.MF_OPEN_TALL?.variants||[]))bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:v.wall?'Верхние шкафы БАЗИС':'Пеналы БАЗИС',module_type:v.wall?'wall_cabinet':'tall_cabinet',defaults:{w:600,h:v.wall?720:2000,d:v.wall?317:600,layout:'niche',drawers:0,base:v.wall?'wall':'plinth'},front:{kind:'none',count:0},resize:true});
for(const v of (globalThis.MF_CARGO?.variants||[]))bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:'Карго БАЗИС',module_type:'base_cabinet',defaults:{w:v.waste?350:200,h:820,d:510,layout:'drawers',drawers:1,base:'plinth'},front:{kind:'drawers',count:1},resize:true});
for(const v of (globalThis.MF_PULLOUT_DRYERS?.variants||[]))bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:'Сушки БАЗИС',module_type:'base_cabinet',defaults:{w:600,h:820,d:510,layout:'drawers',drawers:2,base:'plinth'},front:{kind:'drawers',count:2},resize:true});
for(const v of globalThis.MF_GOLA.variants)bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:v.kind==='drawers'?'Ящики БАЗИС':'Нижние БАЗИС',module_type:'base_cabinet',defaults:{w:600,h:820,d:510,layout:v.kind,drawers:v.drawer_count,base:'plinth'},front:{kind:v.kind,count:v.kind==='drawers'?v.front_heights.length:v.door_count},resize:true});
for(const v of globalThis.MF_DRAWERS.variants)bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:'Ящики БАЗИС',module_type:'base_cabinet',defaults:{w:600,h:820,d:510,layout:'drawers',drawers:v.drawer_count,base:'plinth'},resize:true});
for(const v of globalThis.MF_UPPERS.variants.filter(v=>!v.legacy))bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:v.label,group:'Верхние шкафы БАЗИС',module_type:'wall_cabinet',defaults:{w:600,h:720,d:317,layout:'doors',drawers:0,base:'wall'},front:{kind:'doors',count:v.door_count},resize:true});
for(const v of Object.values(pilotProductionById).filter(p=>p.dishwasher).map(p=>p.dishwasher))bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:'Посудомойка',group:'Техника БАЗИС',module_type:'base_cabinet',defaults:{w:600,h:820,d:510,layout:'doors',drawers:0,base:'legs'},front:{kind:'doors',count:1},resize:true});
for(const v of globalThis.MF_WALL_SPECIAL.variants){const p=globalThis.MF_WALL_SPECIAL.model(v);bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:p.label,group:'Верхние шкафы БАЗИС',module_type:'wall_cabinet',defaults:{w:p.native_defaults.width,h:p.body_height,d:p.scene_depth,layout:'doors',drawers:0,base:'wall'},front:p.front,resize:p.resize});}
for(const v of globalThis.MF_MODERN_CABINETS.variants){const p=globalThis.MF_MODERN_CABINETS.model(v);bazisModules.push({id:v.id,source_file:v.source_file,source_sha256:v.source_sha256,label:p.label,group:p.tier==='tall'?'Пеналы БАЗИС':'Верхние шкафы БАЗИС',module_type:p.tier==='tall'?'tall_cabinet':'wall_cabinet',defaults:{w:p.native_defaults.width,h:p.body_height+p.base_height,d:p.scene_depth,layout:'doors',drawers:0,base:p.tier==='wall'?'wall':'plinth'},front:p.front,resize:true});}
// Existing saved projects still refer to the earlier donor bytes and dimensions.
const legacyBazisById=new Map(bazisModules.map(m=>[m.id,structuredClone(m)]));
for(const m of bazisModules){
  const p=pilotProductionById[m.id];if(!p)continue;
  m.source_sha256=p.source_sha256;m.source_file=p.source_file||m.source_file;m.production=p;m.label=p.label;
  m.resize=p.resize??m.resize;
  m.defaults={...m.defaults,w:p.cargo?(p.cargo.waste?350:200):p.native_defaults.width,h:p.body_height+p.base_height,d:p.scene_depth,...(p.constraints?.niche_height_mm?{layout:'niche',drawers:1}:{})};
  if(p.front)m.front=p.front;
  m.limits=p.tier==='wall'
    ?{...m.limits,w:m.limits?.w||[300,1200],h:[300,1400],d:[250,500]}
    :{...m.limits,h:[p.base_height+600,p.base_height+1000],d:p.front_layout?.kind==='drawer'?[250,1000]:[450,700]};
  if(p.limits)m.limits=structuredClone(p.limits);
}
for(const m of [...bazisModules,...Object.values(kitchenTemplates)]){
  const p=m.production,front=p?.doors?.length?{kind:'doors',count:p.doors.length}:m.front;
  if(!p?.wall_special&&!p?.corner&&m.resize!==false&&((front?.kind==='doors'&&front.count===1)||(front?.kind==='combo'&&front.doors===1))){
    m.limits.w=[Math.min(m.limits.w[0],600),600];m.defaults.w=Math.min(m.defaults.w,600);
  }
  if(p?.constraints?.fixed_width_mm)m.limits.w=[p.constraints.fixed_width_mm,p.constraints.fixed_width_mm];
  if(p?.constraints?.min_body_height_mm)m.limits.h[0]=p.base_height+p.constraints.min_body_height_mm;
}
const bazisById=new Map(bazisModules.map(x=>[x.id,x]));
for(const m of bazisModules){
  const family=globalThis.MF_FURNITURE_CORE.doorFamilyById(m.id);
  if(family)m.catalogue_label=family.label;
  const base=globalThis.MF_GOLA.baseChoice(m.id);if(base)m.catalogue_label=globalThis.MF_GOLA.family(base).label;
  if(globalThis.MF_UPPERS.choice(m.id))m.catalogue_label=globalThis.MF_UPPERS.family(globalThis.MF_UPPERS.choice(m.id)).label;
  if(globalThis.MF_OPEN_TALL?.choice(m.id))m.catalogue_label=(globalThis.MF_OPEN_TALL.choice(m.id).wall?globalThis.MF_OPEN_TALL.wallFamily:globalThis.MF_OPEN_TALL.family).label;
  if(globalThis.MF_CARGO?.choice(m.id))m.catalogue_label=(globalThis.MF_CARGO.choice(m.id).waste?globalThis.MF_CARGO.wasteFamily:globalThis.MF_CARGO.family).label;
  if(globalThis.MF_PULLOUT_DRYERS?.choice(m.id))m.catalogue_label=globalThis.MF_PULLOUT_DRYERS.family.label;
  if(globalThis.MF_DRAWERS.choice(m.id))m.catalogue_label=globalThis.MF_DRAWERS.family.label;
  if(m.production?.vitrine)m.catalogue_label=globalThis.MF_FURNITURE_CORE.VITRINE_FAMILY.label;
  if(m.production?.tall)m.catalogue_label=globalThis.MF_FURNITURE_CORE.tallFamily(m.production.tall).label;
  if(globalThis.MF_FURNITURE_CORE.CORNER_VARIANTS.some(v=>v.id===m.id))m.catalogue_label=globalThis.MF_FURNITURE_CORE.CORNER_FAMILY.label;
}

/* native-order:catalogue-end */

let user=null,projects=[],project=null,state=null,selectedId=null,viewMode='3d';
let rotY=-.55,rotX=.2,zoom=1,drag=false,px=0,py=0,boxes=[],materials=new Map();
let constructorAccessClosed=false;

function closeConstructorAccess(){
  if(constructorAccessClosed)return;
  constructorAccessClosed=true;
  location.replace('/account#constructor-access');
}

function syncB3dAccess(account){
  const existing=$('b3d-download');
  if(account.user_id!==user.user_id||account.capabilities?.constructor_b3d!==true){
    existing?.remove();
    $('mf-b3d')?.close();
    return;
  }
  if(existing)return;
  const b3d=document.createElement('button');
  b3d.type='button';b3d.id='b3d-download';b3d.textContent='БАЗИС .b3d';
  b3d.onclick=async()=>{
    const {openB3d}=await import('/account/planner/b3d-ui.mjs');
    if(!b3d.isConnected)return;
    openB3d(async()=>{
      if(!state.items.length)throw Error('Добавьте в проект хотя бы один шкаф.');
      if(account.capabilities.constructor_b3d_scene){
        if(state.items.some(it=>it.assistant_carcass?.spec?.coupeMS161))
          globalThis.MF_COUPE_ACCESS.requireCoupeAccess(state.items);
        return JSON.stringify({name:$('project-name').value.trim()||'3D-проект',
          project_id:project?.project_id||null,scene:scenePayload()});
      }
      $('status').textContent='';
      const doc=await exportBazisProjectReady('b3d');
      if(!doc)throw Error($('status').textContent||'Завершите подготовку проекта и повторите выгрузку.');
      const data=JSON.parse(doc);
      if(data.wardrobe_ids?.length){
        const body=JSON.stringify({...data,inspection_scene:scenePayload()});
        if(new Blob([body]).size<=24000000)return body;
      }
      return doc;
    },{verified:account.email_verified,labels:account.capabilities?.workshop_labels===true,
      wardrobes:state.items.some(it=>{
        const s=it.assistant_carcass?.spec;
        return ['divided','shelves'].includes(s?.recipe)&&!s.kitchenModel&&!s.dresser&&!s.desk;
      })});
  };
  $('planner-exports').before(b3d);
}

function watchConstructorAccess(){
  let pending=false;
  const check=async()=>{
    if(pending||constructorAccessClosed||document.hidden)return;
    pending=true;
    try{
      const current=await api('/auth/me','GET',undefined,{},{timeoutMs:10000});
      if(current.capabilities?.constructor_edit===false)closeConstructorAccess();
      else syncB3dAccess(current);
    }catch(error){
      if(error.status===401)location.replace('/login');
    }finally{pending=false;}
  };
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',check);
  window.setInterval(check,15000);
}

async function api(path,method='GET',body,headers={},options={}){
  if(method==='GET'&&/^\/catalogue\/materials(?:\?|$)/.test(path)&&!/[?&]personal=/.test(path)){
    path+=(path.includes('?')?'&':'?')+'personal=1';
  }
  const r=await fetch('/api/v2'+path,{method,credentials:'same-origin',...(options.timeoutMs?{signal:AbortSignal.timeout(options.timeoutMs)}:{}),headers:{'Content-Type':'application/json',...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!r.ok){
    const d=await r.json().catch(()=>({}));
    if(d.detail?.code==='CONSTRUCTOR_ACCESS_REQUIRED')closeConstructorAccess();
    throw Object.assign(new Error(d.detail?.code||(r.status===422?'Проверьте параметры проекта':'Действие недоступно')),{status:r.status,issues:d.detail?.issues});
  }
  return r.status===204?null:r.json();
}
function status(t){$('status').textContent=t||''}
function uid(){return crypto.randomUUID()}
function mmNumber(v){return Math.round(Number(v)*10)/10}
function mmText(v){return String(mmNumber(v)).replace('.',',')}
function label(m){return m?[m.manufacturer,m.article,m.name,m.thickness?m.thickness+' мм':'',m.length&&m.width?m.length+'×'+m.width:''].filter(Boolean).join(' · '):'Материал не выбран'}
// The inspector and the visible meshes may need the same card concurrently.
const pendingMaterialCards=new Map();
async function material(id){
  if(!id)return null;
  const key=String(id);
  if(materials.has(key))return materials.get(key);
  if(!pendingMaterialCards.has(key)){
    const request=api('/catalogue/materials/'+encodeURIComponent(key)).then(m=>{
      // A newer explicit selection wins over a late catalogue response.
      if(m&&String(m.variant_id)===key&&!materials.has(key))materials.set(key,m);
      return materials.get(key)||null;
    }).catch(()=>null).finally(()=>pendingMaterialCards.delete(key));
    pendingMaterialCards.set(key,request);
  }
  return pendingMaterialCards.get(key);
}
function selected(){return state?.items.find(x=>x.item_id===selectedId)||null}
/* native-order:template */
function templateFor(it){
  if(it?.bazis_id){
    const source=bazisById.get(it.bazis_id);
    if(source?.production&&it.bazis_sha256!==source.source_sha256){
      const production=globalThis.MF_FURNITURE_CORE.sourceProduction(it);
      if(production)return {...source,source_file:it.bazis_file||production.source_file,source_sha256:it.bazis_sha256,production,resize:production.resize,limits:production.limits||source.limits};
      return legacyBazisById.get(it.bazis_id)||null;
    }
    return source||null;
  }
  return it?.template_id?kitchenTemplates[it.template_id]||null:null;
}
/* native-order:template-end */
function inferTemplate(it={}){
  if(it.module_type==='base_cabinet'){
    if(it.layout==='drawers')return Number(it.drawers)>=3?'base.drawers_3':'base.drawers_2';
    if(it.layout==='doors')return Number(it.width)>=700?'base.two_door':'base.one_door';
  }
  if(it.module_type==='wall_cabinet'&&it.layout==='doors')return Number(it.width)>=700?'wall.two_door':'wall.one_door';
  if(it.module_type==='tall_cabinet'&&it.layout==='doors')return Number(it.width)>=700?'tall.two_door':'tall.one_door';
  return null;
}
function legacyItem(s){
  const type=s.module_type||'chest',d=moduleDefs[type]||moduleDefs.chest;
  const it={
    item_id:uid(),module_type:type,template_id:s.template_id||null,name:d.name,x:0,z:0,rotation:0,
    width:s.width||d.w,height:s.height||d.h,depth:s.depth||d.d,layout:s.layout||d.layout,
    drawers:s.drawers??d.drawers,base:s.base||d.base,handles:s.handles||'handles',
    body_variant_id:s.body_variant_id||null,front_variant_id:s.front_variant_id||null
  };
  it.template_id=it.template_id||inferTemplate(it);
  return it;
}
// Existing scenes retain their exact source version, including renamed files.
function refreshUpperSource(x){return x;}
function normalizeItem(x,room){
  const it={...refreshUpperSource(x)};
  const prefix='ИИ · ',group=it.assistant_carcass;
  if(group?.spec?.kitchenModel&&/^ИИ · .+ [1-9][0-9]*$/u.test(group.name)){
    const name=group.name.slice(prefix.length),stem=prefix+name.replace(/[0-9]+$/u,'');
    it.assistant_carcass={...group,name};
    if(it.name?.startsWith(stem)&&/^[1-9][0-9]*(?: · |$)/u.test(it.name.slice(stem.length)))it.name=it.name.slice(prefix.length);
  }else if(it.kitchenFilling?.kind&&it.name?.startsWith(prefix))it.name=it.name.slice(prefix.length);
  if(!it.bazis_id&&!it.template_id&&!it.modus_ms161&&!it.modus_partition&&!it.modus_pa02&&!it.blum_case)it.template_id=inferTemplate(it);
  return globalThis.MF_FURNITURE_CORE.normalizeKitchen(it,room);
}
function normalizeScene(s={}){
  const room=s.room||{width:4200,depth:3200,height:2700};
  const saved=Array.isArray(s.items)?s.items:[legacyItem(s)];
  const selectedGroup=saved.find(it=>it.item_id===s.selected_item_id)?.assistant_carcass?.group_id;
  const items=saved.filter(it=>!globalThis.MF_BLANKS_NATIVE?.retiredCornerBatten?.(it)).map(x=>normalizeItem(x,room));
  globalThis.MF_BLANKS_NATIVE?.alignSavedTrimReturns?.(items);
  globalThis.MF_BLANKS_NATIVE?.fitSavedMezzanineBacks?.(items);
  if(!globalThis.MF_PROJECT_SAFETY){
    globalThis.MF_BLANKS_NATIVE?.fitSavedKitchenDrawers?.(items);
    globalThis.MF_BLANKS_NATIVE?.fitSavedBlindHinges?.(items,s.kitchenParameters);
  }
  globalThis.MF_BLANKS_NATIVE?.fitSavedCornerPlinths?.(items);
  return{
    schema_version:2,
    room:{width:+room.width||4200,depth:+room.depth||3200,height:+room.height||2700,setup_complete:room.setup_complete??null,survey:room.survey??null,features:Array.isArray(room.features)?room.features:[],
      ...(room.measurements?{measurements:room.measurements}:{})},
    displaySettings:s.displaySettings||{},
    albumSettings:s.albumSettings||{order_number:''},
    upperMountingRule:'worktop600',
    materialIdentities:s.materialIdentities||{},
    ...(s.estimateCurrency?{estimateCurrency:s.estimateCurrency}:{}),
    ...(s.estimateDecisions?{estimateDecisions:s.estimateDecisions}:{}),
    ...(s.materialPriceOverrides?{materialPriceOverrides:s.materialPriceOverrides}:{}),
    production_note:s.production_note||'',
    installationCents:s.installationCents||0,
    ...(s.assemblyCents?{assemblyCents:s.assemblyCents}:{}),
    ...(s.deliveryCents?{deliveryCents:s.deliveryCents}:{}),
    ...(s.estimateOffcuts?{estimateOffcuts:s.estimateOffcuts}:{}),
    ...(s.estimateSheetCounts?{estimateSheetCounts:s.estimateSheetCounts}:{}),
    countertopSettings:s.countertopSettings||{joint:'standard'},
    ...(s.kitchenParameters?{kitchenParameters:s.kitchenParameters}:{}),
    ...(s.blumAngle?{blumAngle:s.blumAngle}:{}),
    ...(s.hardwareBrands?{hardwareBrands:s.hardwareBrands}:{}),
    ...(s.rtsSchedule?{rtsSchedule:s.rtsSchedule}:{}),
    ...(s.kitchenModus?.length?{kitchenModus:s.kitchenModus}:{}),
    ...(s.kitchenRowMargins?{kitchenRowMargins:s.kitchenRowMargins}:{}),
    ...(s.kitchenShelfFixing?{kitchenShelfFixing:s.kitchenShelfFixing}:{}),
    plinths:s.plinths||[],
    wallPanels:s.wallPanels||[],wallLights:s.wallLights||[],
    presentationViews:s.presentationViews||[],
    items:globalThis.MF_FURNITURE_CORE?.syncUpperMounting?.(items)||items,
    selected_item_id:(s.selected_item_id&&items.some(x=>x.item_id===s.selected_item_id))
      ?s.selected_item_id:((selectedGroup&&items.find(it=>it.assistant_carcass?.group_id===selectedGroup))||items[0])?.item_id||null,
    view_mode:s.view_mode||'3d'
  };
}
function scenePayload(){
  globalThis.MF_FURNITURE_CORE?.syncUpperMounting?.(state.items);
  const first=state.items[0]||legacyItem({});
  const materialIdentities={};
  for(const p of [...(state.plinths||[]),...(state.wallPanels||[])])if(p.material_id){const m=materials.get(String(p.material_id));if(m)materialIdentities[p.material_id]={materialId:m.material_id||null,article:m.article||null,manufacturer:m.manufacturer||null};else if(state.materialIdentities?.[p.material_id])materialIdentities[p.material_id]=state.materialIdentities[p.material_id];}
  for(const it of state.items)for(const id of [it.body_variant_id,it.blank_backing_variant_id,it.front_variant_id,it.back_variant_id,it.plinthMaterialId,it.countertopMaterialId,...Object.values(it.part_materials||{}),...(it.shelves||[]).map(s=>s.material_variant_id)])if(id){
    const m=materials.get(String(id));
    if(m)materialIdentities[id]={materialId:m.material_id||null,article:m.article||null,manufacturer:m.manufacturer||m.visual_identity?.manufacturer||null};
    else if(state.materialIdentities?.[id])materialIdentities[id]=state.materialIdentities[id];
  }
  return{
    module_type:first.module_type,width:first.blank_plinth_joint?Math.round(first.width):first.width,height:first.height,depth:first.depth,layout:first.layout,
    drawers:first.drawers,base:first.base,handles:first.handles,body_variant_id:first.body_variant_id,
    front_variant_id:first.front_variant_id,view_mode:viewMode,schema_version:2,room:{...state.room},
    displaySettings:state.displaySettings||{},
    albumSettings:state.albumSettings||{order_number:''},
    upperMountingRule:'worktop600',
    materialIdentities,
    ...(state.estimateCurrency?{estimateCurrency:state.estimateCurrency}:{}),
    ...(Object.keys(state.estimateDecisions||{}).length?{estimateDecisions:state.estimateDecisions}:{}),
    ...(Object.keys(state.materialPriceOverrides||{}).length?{materialPriceOverrides:state.materialPriceOverrides}:{}),
    production_note:state.production_note||'',
    ...(state.installationCents ? {installationCents:state.installationCents} : {}),
    ...(state.assemblyCents?{assemblyCents:state.assemblyCents}:{}),
    ...(state.deliveryCents?{deliveryCents:state.deliveryCents}:{}),
    ...(Object.keys(state.estimateOffcuts||{}).length?{estimateOffcuts:state.estimateOffcuts}:{}),
    ...(Object.keys(state.estimateSheetCounts||{}).length?{estimateSheetCounts:state.estimateSheetCounts}:{}),
    countertopSettings:state.countertopSettings||{joint:'standard'},
    ...(state.kitchenParameters?{kitchenParameters:state.kitchenParameters}:{}),
    ...(state.blumAngle?{blumAngle:state.blumAngle}:{}),
    ...(state.hardwareBrands?{hardwareBrands:state.hardwareBrands}:{}),
    ...(state.rtsSchedule?{rtsSchedule:state.rtsSchedule}:{}),
    ...(state.kitchenModus?.length?{kitchenModus:state.kitchenModus}:{}),
    ...(state.kitchenRowMargins?{kitchenRowMargins:state.kitchenRowMargins}:{}),
    ...(state.kitchenShelfFixing?{kitchenShelfFixing:state.kitchenShelfFixing}:{}),
    plinths:state.plinths||[],
    wallPanels:state.wallPanels||[],wallLights:state.wallLights||[],
    presentationViews:state.presentationViews||[],
    items:state.items.map(x=>({...x})),selected_item_id:selectedId
  };
}

function modulePreviewCanvas(opt){
  const c=document.createElement('canvas');
  c.width=180;c.height=140;
  const x=c.getContext('2d');
  x.fillStyle='#f5f7f3';x.fillRect(0,0,c.width,c.height);
  x.strokeStyle='#4e6b58';x.fillStyle='#dfe8df';x.lineWidth=3;
  const isTall=opt.category==='tall',isWall=opt.category==='wall';
  const bx=isTall?55:42,by=isTall?15:(isWall?29:33),bw=isTall?70:96,bh=isTall?112:(isWall?72:88);
  x.fillRect(bx,by,bw,bh);x.strokeRect(bx,by,bw,bh);
  x.fillStyle='#cbd8cb';
  x.beginPath();x.moveTo(bx+bw,by);x.lineTo(bx+bw+16,by+8);x.lineTo(bx+bw+16,by+bh-4);x.lineTo(bx+bw,by+bh);x.closePath();x.fill();x.stroke();
  const t=opt.template?kitchenTemplates[opt.template]:null,spec=t?.front||null;
  x.strokeStyle='#6f8674';x.lineWidth=2;
  if(spec?.kind==='drawers'){
    const n=Math.max(1,spec.count||2);
    for(let i=1;i<n;i++){const yy=by+bh*i/n;x.beginPath();x.moveTo(bx,yy);x.lineTo(bx+bw,yy);x.stroke();}
  }else if(spec?.kind==='doors'){
    const n=Math.max(1,spec.count||1);
    for(let i=1;i<n;i++){const xx=bx+bw*i/n;x.beginPath();x.moveTo(xx,by);x.lineTo(xx,by+bh);x.stroke();}
  }else if(spec?.kind==='combo'){
    const top=Math.max(.18,Math.min(.55,spec.drawerRatio||.3)),split=by+bh*(1-top);
    x.beginPath();x.moveTo(bx,split);x.lineTo(bx+bw,split);x.stroke();
    const rows=Math.max(1,spec.drawerRows||1);
    for(let i=1;i<rows;i++){const yy=split+(by+bh-split)*i/rows;x.beginPath();x.moveTo(bx,yy);x.lineTo(bx+bw,yy);x.stroke();}
    const doors=Math.max(1,spec.doors||1);
    for(let i=1;i<doors;i++){const xx=bx+bw*i/doors;x.beginPath();x.moveTo(xx,by);x.lineTo(xx,split);x.stroke();}
  }else{
    x.beginPath();x.moveTo(bx+bw/2,by);x.lineTo(bx+bw/2,by+bh);x.stroke();
    x.beginPath();x.moveTo(bx,by+bh*.55);x.lineTo(bx+bw,by+bh*.55);x.stroke();
  }
  if(!isWall){
    x.strokeStyle='#7c887f';x.lineWidth=2;
    x.beginPath();x.moveTo(bx+7,by+bh+7);x.lineTo(bx+bw-7,by+bh+7);x.stroke();
  }
  return c;
}
/* module-catalogue:search */
const catalogueText = value => String(value ?? '').normalize('NFKC').toLowerCase().replaceAll('ё','е').trim();
const catalogueCode = value => catalogueText(value).replace(/[авекмнорстух]/g, letter => 'abekmhopctyx'['авекмнорстух'.indexOf(letter)])
  .replace(/[^\p{L}\p{N}]+/gu,'');

const catalogueAliases = [
  [/антресол|wall-loft/, 'антресоль надстройка верхний ярус шкаф под потолок'],
  [/пенал|колонн|tall-/, 'колонна пенал высокий шкаф шкаф в колонну'],
  [/сушк|посудосушител|mount|flat line/, 'сушка сушилка посудосушитель для посуды'],
  [/посудомойк|посудомоеч|dishwasher|фасад (?:для )?пм(?!\p{L})/u, 'пмм посудомойка посудомоечная машина фасад под пмм'],
  [/мойк|раковин|sink/, 'мойка раковина под мойку'],
  [/духовк|oven/, 'духовка духовки духовку духовой шкаф'],
  [/шуфляд|ящик|drawers?/, 'шуфляда шухляда ящик выдвижной шкаф'],
  [/вытяжк|worktop-hood/, 'вытяжка зонт вентиляция над варочной']
];

function enrichCatalogueSearch(...values){
  const search = catalogueText(values.filter(Boolean).join(' '));
  return [search,...catalogueAliases.filter(([pattern])=>pattern.test(search)).map(([,aliases])=>aliases)].join(' ');
}

function matchesCatalogueText(search, query){
  if(!query)return true;
  const matches = term => search.includes(term) || globalThis.MF_I18N?.matches(search,term);
  const terms=query.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if(!terms.length)return false;
  const meaningful=terms.filter(term=>!/^(?:для|под|над|с|со|в|на|и|из)$/.test(term));
  return matches(query) || (meaningful.length>0&&meaningful.every(matches));
}

function exactCatalogueModels(query, models){
  const isId=/^bazis[.\s-][a-f0-9]/.test(query);
  if(!isId&&!/^[\p{L}]{2,6}\s*[-.]?\s*\d/u.test(query)&&!query.endsWith('.fr3d'))return [];
  const key = catalogueCode(query);
  const candidates = models.filter(model => !model.component && model.production && model.source_sha256);
  const exactId = candidates.find(model => catalogueCode(model.id)===key);
  if(exactId)return [exactId];
  return candidates.filter(model=>catalogueCode(isId?model.id:model.source_file?.split(/[\\/]/).at(-1)).startsWith(key));
}

function dryerCatalogueModels(query,models){
  if(!/сушк|посудосушител|\b(?:mount|inox)\b/.test(query)||/выдвижн|нижн|norwing|flat line/.test(query))return [];
  const width=query.match(/\b(?:[3-9]\d\d|1[0-4]\d\d)\b/)?.[0];
  if(width&&width!=='600')return [];
  const dryer=query.match(/\b(?:mount|inox)\b/)?.[0];
  const paired=/(?:две|двух|2)\s*(?:створк|двер|фасад)/.test(query);
  const single=/(?:одна|одно|1)\s*(?:створк|двер|фасад)|прав|лев/.test(query);
  const side=query.includes('прав')?'right':'left';
  return models.filter(({production,source_sha256})=>{
    const option=production?.modern;
    return source_sha256&&option?.filling==='dryer'&&option.execution==='handles'&&option.back==='groove'&&
      (!dryer||option.dryer===dryer)&&((!paired&&option.family==='upper1'&&option.side===side)||(!single&&option.family==='upper2'));
  });
}

function catalogueModelLabel(model){
  const option=model.production?.modern;
  if(option?.filling==='dryer')return 'Верхний шкаф с сушкой · '+(option.door_count===2?'2 двери':'1 дверь')+' · '+option.dryer.toUpperCase();
  return model.label;
}

function nativeCatalogueScope(model){
  const {wall_special}=model.production??{};
  // Fixed hoods remain addressable by saved projects, never by catalogue search.
  return wall_special?.family==='hood'&&wall_special.fixed_native?null:'mine';
}

const catalogueDefaultLimits = {w:[300,3000],h:[300,3000],d:[200,1200]};
function catalogueDimension([min,max]){
  return min===max ? mmText(min) : mmText(min)+'–'+mmText(max);
}

function catalogueCardFacts(model, defaults, exact=false){
  const production=model?.production;
  const limits=model?.resize===false ? {w:[defaults.w,defaults.w],h:[defaults.h,defaults.h],d:[defaults.d,defaults.d]}
    : {...catalogueDefaultLimits,...model?.limits};
  let fixedWidths=production?.cargo?.allowed_widths ?? production?.pullout_dryer?.allowed_widths;
  if(!fixedWidths&&production?.dryer?.width_step_mm){
    const step=production.dryer.width_step_mm,first=Math.ceil(limits.w[0]/step)*step;
    fixedWidths=Array.from({length:Math.max(0,Math.floor((limits.w[1]-first)/step)+1)},(_,i)=>first+i*step);
  }
  const sides=new Set(production?.doors?.map(door=>door.side));
  const front=production?.front?.kind ?? model?.front?.kind ?? defaults.layout;
  const configurableSide=production&&(globalThis.MF_FURNITURE_CORE.doorFamilyById(model.id)||production.gola||production.upper||
    production.modern?.family==='upper1'||production.tall||production.corner);
  let opening='По выбранному фасаду';
  if(production?.dishwasher)opening='Вниз, откидное';
  else if(sides.has('up'))opening='Вверх, подъёмное';
  else if(front==='drawers'||production?.cargo||production?.pullout_dryer)opening='Выдвижное';
  else if(front==='combo')opening='Распашное и выдвижное';
  else if(sides.has('left')&&sides.has('right'))opening='Две распашные створки';
  else if(!exact&&configurableSide&&sides.size)opening='Распашное, сторона на выбор';
  else if(sides.has('left'))opening='Распашное влево';
  else if(sides.has('right'))opening='Распашное вправо';
  else if(front==='doors')opening='Распашное';
  else if(front==='niche'&&defaults.drawers)opening='Выдвижной ящик и открытая ниша';
  else if(front==='none'||front==='niche')opening='Открытый';
  const verified=production?.source_sha256&&globalThis.MF_CATALOGUE_DRILLING?.includes(production.source_sha256);
  const drilling=verified?'есть проверенные операции':production?'сверка по фрагменту БАЗИС':'уточнить для выбранного исполнения';
  return [`Ш ${fixedWidths?.length?fixedWidths.map(mmText).join(' / '):catalogueDimension(limits.w)} · В ${catalogueDimension(limits.h)} · Г ${catalogueDimension(limits.d)} мм`,
    'Открывание: '+opening,'Присадка: '+drilling];
}
/* module-catalogue:search-end */

function addCatalogueButton(root,opt){
  const b=document.createElement('button');
  b.className='mf3d-module';
  b.type='button';
  b.dataset.category=opt.category||'other';
  b.dataset.catalogueScope=root.dataset.catalogueScope;
  const model=opt.bazis?bazisById.get(opt.bazis):kitchenTemplates[opt.template];
  b.dataset.search=enrichCatalogueSearch(opt.label,opt.description,opt.search,model?.label,model?.source_file,model?.id,opt.template,opt.module);
  if(opt.module)b.dataset.module=opt.module;
  if(opt.template)b.dataset.template=opt.template;
  if(opt.bazis)b.dataset.bazis=opt.bazis;
  // Keep the initial preview on its canvas. A data: image is rejected by
  // img-src 'self' before the WebGL catalogue replaces these bootstrap cards.
  const icon=modulePreviewCanvas(opt);
  icon.className='mf3d-module-thumb';
  icon.setAttribute('aria-hidden','true');
  const copy=document.createElement('span');
  copy.className='mf3d-module-copy';
  const strong=document.createElement('strong'),span=document.createElement('span');
  strong.textContent=opt.label;
  span.textContent=opt.description;
  copy.append(strong,span);
  const defaults=model?.defaults||moduleDefs[opt.module];
  if(defaults){
    const meta=document.createElement('span');meta.className='studio-card-facts';
    for(const fact of catalogueCardFacts(model,defaults,opt.exact)){
      const line=document.createElement('span');line.textContent=fact;meta.append(line);
    }
    copy.append(meta);
  }
  b.append(icon,copy);
  b.onclick=()=>opt.bazis?addBazisModule(opt.bazis):(opt.template?addTemplate(opt.template):addModule(opt.module));
  root.append(b);
}
let activeModuleFilter='all',activeCatalogueScope='mine';
function categoryKey(t){
  if(t.module_type==='base_cabinet')return'base';
  if(t.module_type==='wall_cabinet')return'wall';
  if(t.module_type==='tall_cabinet')return'tall';
  return'other';
}
function applyCatalogueFilter(){
  const q=catalogueText($('module-search')?.value);
  for(const b of document.querySelectorAll('#module-catalogue .mf3d-module')){
    const cat=b.dataset.category||'other';
    const inTab=b.dataset.catalogueScope===activeCatalogueScope&&(activeModuleFilter==='all'||cat===activeModuleFilter);
    const search=b.dataset.search||'';
    const inSearch=matchesCatalogueText(search,q);
    b.hidden=!(inTab&&inSearch);
  }
  for(const group of document.querySelectorAll('#module-catalogue .mf3d-module-group')){
    group.hidden=!group.querySelector('.mf3d-module:not([hidden])');
  }
}
function setCatalogueScope(scope){
  activeCatalogueScope=scope;
  if(scope==='kitchen')document.dispatchEvent(new Event('mf:kitchen-request'));
  activeModuleFilter='all';
  $('module-scopes').querySelectorAll('button').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.dataset.catalogueScope===scope));
  });
  applyCatalogueFilter();
}
function bindCatalogueControls(){
  $('module-search').oninput=applyCatalogueFilter;
  $('module-scopes').addEventListener('click',event=>{
    const button=event.target.closest('button[data-catalogue-scope]');
    if(button)setCatalogueScope(button.dataset.catalogueScope);
  });
  $('module-tabs').addEventListener('click',event=>{
    const b=event.target.closest('[data-module-filter]');
    if(!b||!$('module-tabs').contains(b))return;
    activeModuleFilter=b.dataset.moduleFilter;
    document.querySelectorAll('#module-tabs [data-module-filter]').forEach(x=>x.classList.toggle('active',x===b));
    applyCatalogueFilter();
  });
}
function renderModuleCatalogue(){
  const root=$('module-catalogue');
  root.replaceChildren();
  const groups={mine:new Map(),kitchen:new Map()};
  for(const [scope,sections] of Object.entries(groups)){
    for(const [category,label] of [['base','Нижние модули'],['wall','Верхние модули'],['mezzanine','Антресоли'],['tall','Пеналы']]){
      const group=document.createElement('div');
      group.className='mf3d-module-group';group.dataset.category=category;group.dataset.catalogueScope=scope;
      const heading=document.createElement('h3');heading.textContent=label;group.append(heading);
      sections.set(category,group);root.append(group);
    }
  }
  for(const id of Object.keys(pilotProductionById)){
    const m=bazisById.get(id);if(!m)continue;
    if(m?.production?.dishwasher&&m.production.dishwasher.variant!=='standard')continue;
    const baseChoice=globalThis.MF_GOLA.baseChoice(id);
    if(baseChoice&&id!==globalThis.MF_GOLA.family(baseChoice).default_id)continue;
    const special=globalThis.MF_WALL_SPECIAL.choice(id);if(special&&id!==globalThis.MF_WALL_SPECIAL.family(special).default_id)continue;
    if(special?.family==='hood'&&special.fixed_native)continue;
    const modern=globalThis.MF_MODERN_CABINETS.choice(id);
    if(modern&&id!==globalThis.MF_MODERN_CABINETS.families[modern.family].default_id)continue;
    if(modern&&['upper1','upper2'].includes(modern.family)){
      const dryer=globalThis.MF_MODERN_CABINETS.available(modern,{filling:'dryer'});
      if(dryer&&bazisById.has(dryer.id)){
        addCatalogueButton(groups.mine.get('wall'),{bazis:dryer.id,category:'wall',
          label:'Верхний шкаф с сушкой · '+(dryer.door_count===1?'1 дверь':'2 двери'),
          description:'600 мм · AKS MOUNT или INOX · подбор исполнения в параметрах',
          preview:'/account/planner/kitchen-option-images/'+dryer.id.slice(6)+'.webp',
          search:'сушка сушилка для посуды верхний модуль ВМД'+dryer.door_count+' '+dryer.source_file});
      }
    }
    const upperChoice=globalThis.MF_UPPERS.choice(id);if(upperChoice)continue;
    const openTallChoice=globalThis.MF_OPEN_TALL?.choice(id);
    if(openTallChoice&&id!==(openTallChoice.wall?globalThis.MF_OPEN_TALL.wallFamily:globalThis.MF_OPEN_TALL.family).default_id)continue;
    const cargoChoice=globalThis.MF_CARGO?.choice(id);
    if(cargoChoice&&id!==(cargoChoice.waste?globalThis.MF_CARGO.wasteFamily:globalThis.MF_CARGO.family).default_id)continue;
    const dryerChoice=globalThis.MF_PULLOUT_DRYERS?.choice(id);
    if(dryerChoice&&id!==globalThis.MF_PULLOUT_DRYERS.family.default_id)continue;
    const drawerChoice=globalThis.MF_DRAWERS.choice(id);
    if(drawerChoice&&id!==globalThis.MF_DRAWERS.family.default_id)continue;
    const family=globalThis.MF_FURNITURE_CORE.doorFamilyById(id);
    if(family&&id!==family.left)continue;
    const cornerFamily=globalThis.MF_FURNITURE_CORE.CORNER_FAMILY;
    if(m.production.corner&&id!==cornerFamily.default_id)continue;
    const tallFamily=globalThis.MF_FURNITURE_CORE.tallFamily(m.production.tall);
    if(m.production.tall&&id!==tallFamily.default_id)continue;
    if(m.production.vitrine&&id!==globalThis.MF_FURNITURE_CORE.VITRINE_FAMILY.default_id)continue;
    const p=m.production,drawerCount=p.front_layout?.kind==='drawer'?p.front_layout.heights.length:0,isWall=p.tier==='wall';
    const description=modern?(modern.family==='fridge'?'Без полок и задней стенки · одна дверь / база 820 / 900':modern.family==='gaslift'?'Фасад вверх · три исполнения · высота 450 мм':'Задняя стенка в пазу · навесы 806 · полки / сушка MOUNT / INOX · ручки / без ручек / Tip-on'):special?(special.family==='corner'?'Левый / правый угол · ручки / без ручек · задник 3 мм':'Стекло 4 мм · две полки · Z1 · паз 4 × 8 / 17,5 × 6,5 · свет L / P / две стороны'):openTallChoice?'Полки ЛДСП 18 мм · без подсветки / AQ / LIRA · слева / справа / с двух сторон':cargoChoice?(cargoChoice.waste?'GEO X · 350 / 400 / 450 мм · обычный фасад / Gola L':'FOCUS / NORWING / ICON · 150 / 200 / 300 / 400 мм · обычное / Gola L'):dryerChoice?'Выдвижная сушка NORWING / FLAT LINE · 600 / 700 / 800 / 900 · нижний ящик · обычное / Gola II':p.dishwasher?'Фасад для ПМ · обычное / Gola L · ширина 450–600 мм':drawerChoice?'Обычные шариковые / AQ LineBox / Slimbox · 2 / 3 / 2 + внутренний · обычное / Gola II':p.vitrine?'Чёрный Z1 · подсветка L / P / две стороны · паз 4 × 8 или 17,5 × 6,5 мм':p.tall?.execution==='gola'?'Gola L · полки / духовка / СВЧ · дверь / ящик · база 820 / 900':p.tall?.family==='appliance'?'Духовка / духовка + СВЧ · дверь / шуфляда · база 820 / 900':p.tall?'База 820 / 900 · L / P / Д2 · полки · цоколь 100 мм':p.corner
      ?'Левый / правый · мойка / полка · 1 / 2 двери'
      :p.constraints?.niche_height_mm
      ?'Ширина 600 мм · ниша 595 мм · нижняя шуфляда'
      :p.carcass.type==='sink_three_vertical_rails'
        ?'Мойка · 3 вертикальные царги · нижняя царга сзади'
      :drawerCount
      ?drawerCount+' ящика · AKS · шариковые направляющие с доводчиком · автоподбор по глубине'
      :p.dryer
        ?(p.doors.length===2?'Верхний · сушка AKS по ширине · 2 фасада · PRIME':'Верхний · сушка AKS по ширине · 1 фасад · PRIME')
      :isWall
        ?(p.doors.length===2?'Верхний · 2 фасада · полки по высоте · задник 3 мм · PRIME':p.doors[0].side==='left'?'Верхний · левое открывание · полки по высоте · PRIME':'Верхний · правое открывание · полки по высоте · PRIME')
        :p.doors.length===2?'Две двери · полка · задник':p.doors[0].side==='left'?'Левое открывание · полка · задник':'Правое открывание · полка · задник';
    const familyDescription=baseChoice?'Полки / мойка · обычное исполнение / Gola L'+(baseChoice.door_count===1?' · L / P':''):upperChoice?'Полки / сушка · накладные ручки / без ручек / нажатие'+(upperChoice.door_count===1?' · L / P':''):family?(p.carcass.type==='sink_three_vertical_rails'
      ?'Левое / правое · 3 вертикальные царги'
      :p.dryer?'Левое / правое · сушка AKS по ширине'
      :isWall?'Левое / правое · полки по высоте':'Левое / правое · полка · задник'):description;
    const search=modern?globalThis.MF_MODERN_CABINETS.variants.filter(v=>v.family===modern.family).map(v=>v.label+' '+v.source_file).join(' '):openTallChoice?(openTallChoice.wall?'верхний открытый ВМ ':'')+'открытый пенал полки ЛДСП 18 подсветка AQ LIRA 4 17.5':cargoChoice?(cargoChoice.waste?'мусорные контейнеры GEO X 350 400 450 ':'')+'карго корзина FOCUS NORWING NORWIG ICON Gola гола 150 200 300 400':dryerChoice?'выдвижная сушка NORWING FLAT LINE 600 700 800 900 AQ Slimbox Gola':baseChoice?'нижний шкаф полки мойка Gola гола ручки '+globalThis.MF_GOLA.baseChoices().filter(v=>v.door_count===baseChoice.door_count).map(v=>v.source_file||'').join(' '):upperChoice?globalThis.MF_UPPERS.variants.filter(v=>v.door_count===upperChoice.door_count).map(v=>v.label+' '+v.source_file).join(' '):drawerChoice?'ящики Gola гола обычные шариковые направляющие AQ LineBox Westline AKS Slimbox Evolution Push to open внутренний доводчик':p.vitrine?'витрина стекло подсветка Z1 LIRA 17.5 фрезеровка уплотнитель':p.tall?(p.tall.execution==='gola'?globalThis.MF_FURNITURE_CORE.TALL_GOLA_VARIANTS:p.tall.family==='appliance'?globalThis.MF_FURNITURE_CORE.APPLIANCE_TALL_VARIANTS:globalThis.MF_FURNITURE_CORE.TALL_VARIANTS).map(v=>v.label+' '+v.source_file).join(' '):p.corner?globalThis.MF_FURNITURE_CORE.CORNER_VARIANTS.map(v=>v.label+' '+v.source_file).join(' '):family?[family.left,family.right].map(k=>bazisById.get(k).label+' '+bazisById.get(k).source_file).join(' '):'';
    addCatalogueButton(groups.mine.get(categoryKey(m)),{bazis:id,category:categoryKey(m),label:cargoChoice?(cargoChoice.waste?globalThis.MF_CARGO.wasteFamily:globalThis.MF_CARGO.family).label:dryerChoice?globalThis.MF_PULLOUT_DRYERS.family.label:baseChoice?globalThis.MF_GOLA.family(baseChoice).label:upperChoice?globalThis.MF_UPPERS.family(upperChoice).label:drawerChoice?globalThis.MF_DRAWERS.family.label:p.tall?tallFamily.label:p.corner?cornerFamily.label:family?.label||m.label,description:familyDescription,search});
  }
  applyCatalogueFilter();
}

async function loadProjects(){
  const d=await api('/3d-projects?summary=true&desk=true');
  projects=d.items;
  globalThis.MF_CASE_DEFAULTS=structuredClone(d.constructorDefaults??[]);
  renderProjects();
}
function renderProjects(){
  $('projects').replaceChildren();
  if(!projects.length){
    const p=document.createElement('p');
    p.textContent='Сохранённых проектов пока нет.';
    p.className='muted';
    $('projects').append(p);
  }
  for(const p of projects){
    const b=document.createElement('button');
    b.className='mf3d-project'+(project?.project_id===p.project_id?' active':'');
    const strong=document.createElement('strong'),span=document.createElement('span');
    strong.textContent=p.name;
    const stamp=v=>v?new Date(v).toLocaleDateString('ru-BY',{timeZone:'Europe/Minsk'}):'—';
    if(p.sales_card){
      const team=document.createElement('span');
      team.textContent='Клиент · '+(p.sales_card.client_name||'Не указан')+' / Менеджер · '+(p.sales_card.responsible||'Не назначен');
      b.append(strong,team);
    }
    span.textContent='Создан '+stamp(p.created_at)+' · Обновлён '+stamp(p.updated_at)+' · v'+p.version;
    if(!p.sales_card)b.append(strong);b.append(span);
    b.onclick=()=>openProject(p.project_id);
    $('projects').append(b);
  }
}
function renderItems(){
  $('scene-items').replaceChildren();
  for(const it of state.items){
    const b=document.createElement('button');
    b.className='mf3d-project'+(it.item_id===selectedId?' active':'');
    const strong=document.createElement('strong'),span=document.createElement('span');
    strong.textContent=it.name;
    span.textContent=it.width+'×'+it.height+'×'+it.depth;
    b.append(strong,span);
    b.onclick=()=>{
      selectedId=it.item_id;
      state.selected_item_id=selectedId;
      syncControls();
      updateAll();
    };
    $('scene-items').append(b);
  }
}
async function openProject(id,loaded=null){
  project=loaded?.project_id===id?loaded:await api('/3d-projects/'+id);
  state=normalizeScene(project.scene);
  selectedId=state.selected_item_id||state.items[0]?.item_id;
  $('project-name').value=project.name;
  viewMode=state.view_mode;
  await hydrateMaterials();
  const cornerFit=!globalThis.MF_PROJECT_SAFETY&&globalThis.MF_BLANKS_NATIVE?.fitSavedCornerStrips?.(state.items,state.room,{
    projectId:()=>project.project_id,material:id=>materials.get(String(id)),template:templateFor});
  syncRoom();
  setMode(viewMode);
  await syncControls();
  updateAll();
  renderProjects();
  status(cornerFit?.warnings?.length?'Проверьте бленду в карточке угла. '+cornerFit.warnings.join(' / '):'Проект открыт.');
}
async function hydrateMaterials(){
  if(state.kitchenParameters?.upperTop==='trim'&&state.kitchenParameters.frontMaterialId)await material(state.kitchenParameters.frontMaterialId);
  for(const p of [...(state.plinths||[]),...(state.wallPanels||[])])if(p.material_id)await material(p.material_id);
  for(const it of state.items)for(const id of[it.body_variant_id,it.blank_backing_variant_id,it.front_variant_id,it.back_variant_id,it.plinthMaterialId,it.countertopMaterialId,...Object.values(it.part_materials||{}),...(it.shelves||[]).map(s=>s.material_variant_id)])if(id)await material(id);
}
async function saveProject(){
  state.selected_item_id=selectedId;
  state.view_mode=viewMode;
  const body={name:$('project-name').value.trim()||'3D-проект',scene:scenePayload()};
  if(project)project=await api('/3d-projects/'+project.project_id,'PATCH',{...body,version:project.version});
  else project=await api('/3d-projects','POST',body);
  await loadProjects();
  status('Проект сохранён.');
}
async function newProject(){
  project=null;
  state={schema_version:2,displaySettings:{renderRoomId:1,usePaletteFloor:true,usePaletteLight:true,forestLight:{mode:'day',shadow:54,power:0,kelvin:3500,exposure:100}},room:{width:4200,depth:3200,height:2700,setup_complete:document.body.dataset.plannerRequested==='webgl'?false:null,survey:null,features:[]},items:[],selected_item_id:null,view_mode:'3d',production_note:''};
  selectedId=null;
  $('project-name').value='Новый 3D-проект';
  syncRoom();
  setMode('3d');
  syncControls();
  updateAll();
  renderProjects();
  status('Пустой проект. Добавьте модуль слева.');
}
async function duplicateProject(){
  if(!project)await saveProject();
  project=await api('/3d-projects/'+project.project_id+'/duplicate','POST',{});
  await loadProjects();
  await openProject(project.project_id);
  status('Создана копия проекта.');
}
async function deleteProject(){
  if(!project)return;
  if(!confirm('Удалить этот 3D-проект?'))return;
  await api('/3d-projects/'+project.project_id,'DELETE');
  project=null;
  await loadProjects();
  await newProject();
}
async function shareProject(){
  if(!project)await saveProject();
  const d=await api('/3d-projects/'+project.project_id+'/shares','POST',{});
  $('share-url').value=location.origin+d.url;
  $('share-panel').hidden=false;
  status('Ссылка только для просмотра создана.');
}
async function copyShare(){
  const value=$('share-url').value;
  if(!value)return;
  try{
    await navigator.clipboard.writeText(value);
    status('Ссылка скопирована.');
  }catch{
    $('share-url').select();
    status('Скопируйте выделенную ссылку.');
  }
}
function pdfPreviewDataUrl(canvas,maxW,maxH){
  try{
    const sw=canvas.width,sh=canvas.height;
    if(!sw||!sh)return null;
    const scale=Math.min(1,maxW/sw,maxH/sh),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));
    c.getContext('2d').drawImage(canvas,0,0,c.width,c.height);
    return c.toDataURL('image/png');
  }catch{return null}
}
function capturePdfPreviews(){
  const canvas=$('scene'),planner=globalThis.MF_PLANNER,scene=planner?.scene,adapter=planner?.adapter;
  if(!canvas)return{preview_data_url:null,module_preview_data_urls:{}};
  if(!scene||scene.isFallback)return{preview_data_url:pdfPreviewDataUrl(canvas,1100,650),module_preview_data_urls:{}};
  const view=scene.captureView?.(),client=Boolean(scene.client),selected=adapter?.selected?.item_id||null;
  const selectedVisible=Boolean(scene.selectedBox?.visible),hoverVisible=Boolean(scene.hoverBox?.visible),modules={};
  try{
    scene.setPresentation(true);
    scene.fit('kitchen');
    if(scene.selectedBox)scene.selectedBox.visible=false;
    if(scene.hoverBox)scene.hoverBox.visible=false;
    scene.renderer.render(scene.scene,scene.camera);
    const preview_data_url=pdfPreviewDataUrl(canvas,1200,680);
    for(const it of (adapter?.items||[]).slice(0,40)){
      adapter.select(it.item_id);scene.sync();scene.fit('selected');
      for(const [id,entry] of scene.entries)entry.group.visible=id===it.item_id;
      if(scene.dressing)scene.dressing.visible=false;
      if(scene.contacts)scene.contacts.visible=false;
      if(scene.selectedBox)scene.selectedBox.visible=false;
      if(scene.hoverBox)scene.hoverBox.visible=false;
      scene.renderer.render(scene.scene,scene.camera);
      const data=pdfPreviewDataUrl(canvas,560,360);if(data)modules[it.item_id]=data;
    }
    return{preview_data_url,module_preview_data_urls:modules};
  }catch{return{preview_data_url:null,module_preview_data_urls:{}}}
  finally{
    if(adapter)adapter.select(selected);
    scene.setPresentation(client);
    if(view)scene.restoreView(view);
    if(scene.selectedBox)scene.selectedBox.visible=selectedVisible;
    if(scene.hoverBox)scene.hoverBox.visible=hoverVisible;
    scene.sync();scene.render();
  }
}
async function openKitchenAlbumFlow(){
  const plannerScene=globalThis.MF_PLANNER?.scene;
  const currentView=plannerScene?.mode==='3d'&&!plannerScene.isFallback?plannerScene.captureView():null;
  let surfaces;
  let geometry;
  const {openKitchenAlbum}=await import('/account/planner/kitchen-album-ui.mjs?v=20261229-room-styles');
  const {roomStylePicker}=await import('/account/planner/room-styles.mjs?v=20261229-room-styles');
  const cleanSnapshot=()=>{const scene=scenePayload();delete scene.selected_item_id;delete scene.view_mode;
    return {id:project?.project_id,version:project?.version,name:$('project-name').value.trim(),user:user?.user_id,scene};};
  return openKitchenAlbum({
    roomStylePicker,initialRoomStyle:plannerScene?.roomStyle,
    save:async()=>{if(!state.items.length)throw Error('Добавьте мебель в проект.');await saveProject();},
    snapshot:cleanSnapshot,
    workshopAllowed:$('download-drawing-package')?.hidden===false,
    setOrderNumber:value=>{state.albumSettings={...state.albumSettings,order_number:value};updateAll();},
    hasCurrentView:Boolean(currentView),
    preferCurrent:Boolean(currentView&&plannerScene?.renderRooms?.id),
    capture:async(mode,view='full',style='lived_in',thumbnail=false,large=false,roomStyle='project')=>{
      if(geometry===undefined){
        try{
          const {albumGeometry}=await import('/account/planner/album-geometry.mjs?v=20261029-album-pagination');
          geometry=albumGeometry(state.items,templateFor);
        }catch(error){
          console.warn('Optional album elevation details could not be calculated',error);
          geometry=null;
        }
      }
      const scene=globalThis.MF_PLANNER?.scene;
      if(!scene||scene.isFallback){const data=capturePdfPreviews().preview_data_url;if(!data)throw Error('Не удалось получить вид проекта.');return {hero:data,geometry,surfaces:"fallback"};}
      const {captureAlbumViews,albumSurfaceStatus}=await import('/account/planner/presentation-capture.mjs?v=20261229-room-styles');
      await scene.renderRooms?.waitReady();
      if(!surfaces||surfaces==='loading')surfaces=await albumSurfaceStatus(scene);
      return {...captureAlbumViews(scene,{detail:false,wardrobe:mode==='wardrobe',angle:view,style,thumbnail,large,roomStyle,
        savedView:view==='current'?currentView:null}),geometry,surfaces};
    },
    request:(path,method='GET',body)=>api(path,method,body,{},{timeoutMs:325000})
  });
}
async function downloadHardwareReport(){
  if(!state.items.length)throw new Error('Добавьте мебель в проект.');
  await saveProject();
  const r=await fetch('/api/v2/3d-projects/'+project.project_id+'/purchase.pdf?version='+project.version,
    {credentials:'same-origin',cache:'no-store'});
  if(!r.ok){
    const error=await r.json().catch(()=>({}));
    throw new Error(error.detail?.code||'Не удалось скачать комплектацию заказа.');
  }
  const url=URL.createObjectURL(await r.blob()),a=document.createElement('a');
  a.href=url;a.download='MF_04_Purchase_A3.pdf';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
  status('Комплектация заказа готова.');
}

async function downloadSpec(){
  await saveProject();
  const previews=capturePdfPreviews();
  const r=await fetch('/api/v2/3d-projects/'+project.project_id+'/specification.pdf',{
    method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(previews)
  });
  if(!r.ok){
    const d=await r.json().catch(()=>({}));
    throw new Error(d.detail?.code||'Не удалось сформировать PDF');
  }
  const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='Martin_Forest_3D_Project.pdf';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  status('PDF проекта сформирован.');
}

function itemNumberFor(type,templateId){
  return state.items.filter(x=>templateId?x.template_id===templateId:x.module_type===type&&!x.template_id).length+1;
}
function addTemplate(templateId,announce=true){
  const t=kitchenTemplates[templateId];
  if(!t)return;
  const d=t.defaults,n=itemNumberFor(t.module_type,templateId);
  const it={
    item_id:uid(),module_type:t.module_type,template_id:templateId,item_name:t.itemName,
    name:t.itemName+(n>1?' '+n:''),x:Math.min(1200,state.items.length*250),
    z:-Math.max(0,state.room.depth/2-d.d/2-100),rotation:0,width:d.w,height:d.h,depth:d.d,
    layout:d.layout,drawers:d.drawers,base:d.base,handles:'handles',body_variant_id:null,front_variant_id:null
  };
  delete it.item_name;
  Object.assign(it,globalThis.MF_FURNITURE_CORE.withDefaultMaterials(it));
  state.items.push(it);
  selectedId=it.item_id;
  state.selected_item_id=selectedId;
  syncControls();
  updateAll();
  if(announce)status(t.label+' добавлен в проект.');
}
function addBazisModule(bazisId,announce=true){
  const m=bazisById.get(bazisId);
  if(!m||m.component)return;
  const d=m.defaults,family=globalThis.MF_FURNITURE_CORE.doorFamilyById(bazisId),
    n=state.items.filter(x=>family?[family.left,family.right].includes(x.bazis_id):x.bazis_id===bazisId).length+1;
  const it={
    item_id:uid(),module_type:m.module_type,template_id:null,bazis_id:m.id,bazis_file:m.source_file,
    bazis_sha256:m.source_sha256,bazis_resize:Boolean(m.resize),name:(m.catalogue_label||m.label)+(n>1?' '+n:''),
    x:Math.min(1200,state.items.length*250),z:-Math.max(0,state.room.depth/2-d.d/2-100),rotation:0,
    width:d.w,height:d.h,depth:d.d,layout:d.layout,drawers:d.drawers,base:d.base,handles:'handles',
    body_variant_id:null,front_variant_id:null
  };
  if(m.production){
    const p=m.production;
    if(p.modern&&(p.modern.family==='fridge'||p.modern.execution!=='handles')||p.wall_special&&p.wall_special.execution!=='handles'||p.tall?.execution==='gola'||p.upper&&p.upper.execution!=='handles'||p.vitrine||p.open_tall||p.metal_drawers?.opening==='push')it.handles='handleless';
    Object.assign(it,{body_height:p.body_height,base_height:p.base_height,worktop_thickness:p.worktop_thickness,doors_open:false});
    it.shelves=JSON.parse(JSON.stringify(globalThis.MF_FURNITURE_CORE.productionShelves(it,p)));
  }
  Object.assign(it,globalThis.MF_FURNITURE_CORE.withDefaultMaterials(it));
  state.items.push(it);selectedId=it.item_id;state.selected_item_id=selectedId;
  syncControls();updateAll();
  if(announce)status(m.label+' добавлен из библиотеки БАЗИС.');
}
function addModule(type,announce=true){
  if(defaultTemplateByModule[type])return addTemplate(defaultTemplateByModule[type],announce);
  const d=moduleDefs[type]||moduleDefs.chest,n=itemNumberFor(type,null);
  const it={
    item_id:uid(),module_type:type,template_id:null,name:d.name+(n>1?' '+n:''),
    x:Math.min(1200,state.items.length*250),z:-Math.max(0,state.room.depth/2-d.d/2-100),rotation:0,
    width:d.w,height:d.h,depth:d.d,layout:d.layout,drawers:d.drawers,base:d.base,handles:'handles',
    body_variant_id:null,front_variant_id:null
  };
  Object.assign(it,globalThis.MF_FURNITURE_CORE.withDefaultMaterials(it));
  state.items.push(it);
  selectedId=it.item_id;
  state.selected_item_id=selectedId;
  syncControls();
  updateAll();
  if(announce)status(d.name+' добавлен в проект.');
}
function duplicateItem(){
  const src=selected();
  if(!src)return;
  const model=globalThis.MF_BLANKS_NATIVE?.detachCornerPlinth?.(src)??src;
  const copy={...model,item_id:uid(),name:src.name+' · копия',x:Math.min(12000,model.x+120),z:Math.min(12000,model.z+80)};
  state.items.push(copy);
  selectedId=copy.item_id;
  state.selected_item_id=selectedId;
  syncControls();
  updateAll();
  status('Копия модуля добавлена.');
}
function removeItem(){
  if(!selected())return;
  state.items=state.items.filter(x=>x.item_id!==selectedId);
  selectedId=state.items[0]?.item_id||null;
  state.selected_item_id=selectedId;
  syncControls();
  updateAll();
  status('Модуль удалён из проекта.');
}

function syncRoom(){
  $('room-width').value=state.room.width;
  $('room-depth').value=state.room.depth;
  $('room-height').value=state.room.height;
}
function applyLimits(it,t){
  const defs={w:[300,3000],h:[300,3000],d:[200,1200]};
  for(const [id,key] of[['width','w'],['height','h'],['depth','d']]){
    const kitchen=globalThis.MF_FURNITURE_CORE.kitchenSettings(it);
    const offset=key==='h'&&kitchen&&t?.production?kitchen.legHeightMm-t.production.base_height:0;
    const lim=(t?.limits?.[key]||defs[key]).map(v=>v+offset);
    $(id).min=String(lim[0]);
    $(id).max=String(lim[1]);
    $(id).disabled=lim[0]===lim[1];
    if(id==='depth')$(id).step=globalThis.MF_FURNITURE_CORE.isTallModule(it)?'0.5':'1';
    if(id==='width'){$(id).step=String((t?.production?.cargo?50:t?.production?.pullout_dryer?100:t?.production?.dryer?.width_step_mm)||1);$(id).disabled=lim[0]===lim[1];}
  }
}
const STANDARD_WIDTHS=[300,350,400,450,500,600,700,800,900,1000,1200];
function renderQuickWidths(it,t){
  const root=$('quick-widths');
  if(!root)return;
  root.replaceChildren();
  const lim=t?.limits?.w||[300,3000];
  const step=t?.production?.dryer?.width_step_mm||null;
  const values=t?.production?.cargo?[...t.production.cargo.allowed_widths]:t?.production?.pullout_dryer?[...t.production.pullout_dryer.allowed_widths]:step
    ?Array.from({length:Math.floor(lim[1]/step)-Math.ceil(lim[0]/step)+1},(_,i)=>(Math.ceil(lim[0]/step)+i)*step)
    :STANDARD_WIDTHS.filter(v=>v>=lim[0]&&v<=lim[1]);
  if(!values.includes(Number(it.width)))values.push(Number(it.width));
  values.sort((a,b)=>a-b);
  for(const v of values){
    const b=document.createElement('button');
    b.type='button';
    b.className='secondary'+(Number(it.width)===v?' active':'');
    b.textContent=String(v);
    b.onclick=()=>{
      it.width=v;
      $('width').value=String(v);
      updateAll();
    };
    root.append(b);
  }
}
function renderFacadeSummary(it){
  const root=$('facade-summary');
  if(!root||!it)return;
  const cells=facadeCells(it),groups=new Map();
  for(const f of cells){
    const title=f.kind==='drawer'?'ящик':'дверь',key=title+'|'+f.w+'|'+f.h;
    if(!groups.has(key))groups.set(key,{title,w:f.w,h:f.h,qty:0});
    groups.get(key).qty++;
  }
  if(!groups.size){
    root.innerHTML='<strong>Фасады</strong><span>В этом шаблоне фасадов нет.</span>';
    return;
  }
  const rule=root.parentElement?.querySelector('.mf3d-facade-rule strong'),p=templateFor(it)?.production;if(rule)rule.textContent='Зазор '+String(p?.facade?.gap_mm??1.5).replace('.',',')+' мм';
  const lines=[...groups.values()].map(g=>g.qty+' × '+g.title+' · '+mmText(g.w)+' × '+mmText(g.h)+' мм');
  root.innerHTML='<strong>Фасады'+(templateFor(it)?.production?.metal_drawers||templateFor(it)?.production?.wall_special?' по фрагменту':' по правилу 1,5 мм')+'</strong><span>'+lines.join('<br>')+'</span>';
}
async function syncControls(){
  const it=selected();
  $('item-controls').hidden=!it;
  $('item-controls').classList.toggle('ms-active',Boolean(it?.modus_ms161||it?.modus_partition||it?.modus_pa02||it?.blum_case));
  if(it?.modus_ms161||it?.modus_partition||it?.modus_pa02||it?.blum_case){
    $('item-title').textContent=it.name;
    if($('studio-item-name'))$('studio-item-name').value=it.name;
    renderItems();return;
  }
  if(!it){
    renderItems();
    return;
  }
  const t=templateFor(it);
  const cornerInfo=globalThis.MF_FURNITURE_CORE.cornerVariantInfo(it),cornerControls=$('corner-options-controls');
  if(cornerControls){
    cornerControls.hidden=!cornerInfo;
    for(const b of cornerControls.querySelectorAll('[data-corner-option]'))b.setAttribute('aria-pressed',String(Boolean(cornerInfo&&String(cornerInfo[b.dataset.cornerOption])===b.dataset.cornerValue)));
    globalThis.MF_CHOICE_CARDS?.corner(cornerControls,cornerInfo);
    $('corner-options-note').textContent=cornerInfo?`${cornerInfo.side==='left'?'Левый':'Правый'} угол · ${cornerInfo.purpose==='sink'?'под мойку':'с полкой'} · ${cornerInfo.door_count===1?'одна дверца':'две дверцы'}`:'';
  }
  const tallInfo=globalThis.MF_FURNITURE_CORE.tallVariantInfo(it),tallControls=$('tall-options-controls');
  if(tallControls){
    tallControls.hidden=!tallInfo;
    globalThis.MF_APPLIANCE_TALL_UI?.sync(it,tallInfo);
    for(const b of tallControls.querySelectorAll('[data-tall-option]'))b.setAttribute('aria-pressed',String(Boolean(tallInfo&&String(tallInfo[b.dataset.tallOption])===b.dataset.tallValue)));
    $('tall-options-note').textContent=tallInfo?`База ${tallInfo.row_height} = корпус нижнего ряда ${tallInfo.row_height-100} + цоколь 100 мм. `+
      (tallInfo.family==='appliance'?'Петли '+(tallInfo.opening==='left'?'слева.':'справа.')+' Ниши и нижняя секция сохраняют размеры при изменении высоты.':tallInfo.opening==='double'?'Д2: две створки в каждой секции, всего четыре фасада.':'Две секции, по одной двери; петли '+(tallInfo.opening==='left'?'слева.':'справа.')):'';
  }
  const core=globalThis.MF_FURNITURE_CORE,alignment=$('tall-alignment-controls');
  if(alignment){
    alignment.hidden=!core.isTallModule(it);
    if(!alignment.hidden){
      const nearest=(a,b)=>Number(b.rotation===it.rotation)-Number(a.rotation===it.rotation)||Math.hypot(a.x-it.x,a.z-it.z)-Math.hypot(b.x-it.x,b.z-it.z);
      for(const [selectId,buttonId,noteId,kind]of [['tall-align-target','tall-align-top','tall-align-note','upper'],['tall-front-target','tall-align-front','tall-front-note','lower']]){
        const select=$(selectId),previous=select.value,targets=state.items.filter(x=>kind==='upper'?core.tier(x)==='wall':core.kitchenGroup(x)==='lower'&&x.rotation===it.rotation).sort(nearest);
        select.replaceChildren(...targets.map(x=>{const o=document.createElement('option');o.value=x.item_id;o.textContent=x.name+(kind==='upper'?' · верх '+(core.elevation(x,state.room)+x.height)+' мм':'');return o;}));
        if(targets.some(x=>x.item_id===previous))select.value=previous;
        const target=targets.find(x=>x.item_id===select.value);let note='',error='';
        if(target){
          try{
            const next=kind==='upper'?core.alignTallTop(it,target,state.room):core.alignTallFront(it,target,state.room);
            error=core.dimensionError(next,t)||core.placementError(next,state.items,state.room);
            note=kind==='upper'?'Высота пенала: '+next.height+' мм. Верх совпадёт с выбранным шкафом.':
              'Глубина корпуса: '+mmText(next.depth)+' мм. Зазор у стены: 0 мм. '+(t?.production?.open_tall?'Перед корпуса':'Фасад'+(t?.production?.vitrine?' рамки Z1':''))+' — в линии с выбранным нижним шкафом.';
          }catch(e){error=e.message;}
        }else note=kind==='upper'?'Добавьте верхний шкаф для выравнивания.':'Добавьте нижний шкаф, обращённый в ту же сторону.';
        $(buttonId).disabled=!target||Boolean(error);$(noteId).textContent=error||note;
      }
    }
  }
  const shelfControls=$('tall-shelf-controls');
  if(shelfControls){
    shelfControls.hidden=!tallInfo;
    if(tallInfo){
      const core=globalThis.MF_FURNITURE_CORE,count=core.tallUpperShelves(it,t.production).length,custom=it.upper_shelf_count!=null;
      $('tall-shelf-count').textContent=String(count);
      $('tall-shelf-minus').disabled=count<=0;$('tall-shelf-plus').disabled=count>=8;
      $('tall-shelf-reset').disabled=!custom;
      const gap=(it.height-18-(tallInfo.upper_bottom??tallInfo.row_height)-count*18)/(count+1);
      $('tall-shelf-note').textContent=custom
        ?count+' полк. · '+(count+1)+' отдел. по '+mmText(gap)+' мм. При изменении высоты промежутки пересчитываются.'
        :'Исходное наполнение. Добавляйте или убирайте полки — они распределятся равномерно.';
      $('tall-shelf-native-note').hidden=!core.tallShelfAdjustment(it,t.production);
    }
  }
  globalThis.MF_VITRINE_UI?.sync(it,t?.production);
  globalThis.MF_DRAWER_UI?.sync(it,t?.production);
  globalThis.MF_MODERN_CABINETS.sync(it);
  globalThis.MF_WALL_SPECIAL_UI?.sync(it);
  globalThis.MF_OPEN_TALL_UI?.sync(it);
  globalThis.MF_CARGO_UI?.sync(it);
  globalThis.MF_PULLOUT_DRYER_UI?.sync(it);
  globalThis.MF_UPPER_UI?.sync(it);
  if(globalThis.MF_DRAWERS.familyInfo(it)&&$('drawer-selected')){
    if(t?.production?.metal_drawers){
      const id=globalThis.MF_FURNITURE_CORE.productionParts(it,t,id=>materials.get(String(id))).find(p=>p.key==='drawer-1-bottom')?.material.variant_id;
      $('drawer-selected').textContent=id?label(materials.get(String(id))):'Декор корпуса · материал 16 мм для распила не выбран';
    }
    $('drawerback-selected').textContent=it.back_variant_id?label(materials.get(String(it.back_variant_id))):'ЛХДФ белый · материал 3 мм для распила не выбран';
  }
  const family=globalThis.MF_FURNITURE_CORE.doorFamily(it),opening=$('door-opening-controls');
  if(opening){
    opening.hidden=!family||Boolean(globalThis.MF_UPPERS.info(it))||Boolean(globalThis.MF_GOLA.baseInfo(it));
    for(const b of opening.querySelectorAll('[data-door-side]')){
      const active=Boolean(family&&family[b.dataset.doorSide]===it.bazis_id);
      b.setAttribute('aria-pressed',String(active));
    }
    $('door-opening-note').textContent=family?'Петли '+(it.bazis_id===family.left?'слева':'справа')+', если смотреть на шкаф спереди. Меняется выбранный модуль.':'';
  }
  $('item-title').textContent=it.name;
  $('template-info').textContent=it.bazis_id
    ?'БАЗИС · '+it.bazis_file+' · привязан к исходному .fr3d.'
    :(t?t.label+' · '+t.description+' · накладные фасады, зазор 1,5 мм по каждой стороне.'
       :'Свободная компоновка. Накладные фасады считаются с зазором 1,5 мм по каждой стороне.');
  applyLimits(it,t);
  for(const id of ['pos-x','pos-z'])$(id).step=core.isTallModule(it)?'0.25':'0.5';
  for(const [id,key] of[['width','width'],['height','height'],['depth','depth'],['pos-x','x'],['pos-z','z'],['rotation','rotation'],['layout','layout'],['drawers','drawers'],['base','base'],['handles','handles']])$(id).value=String(it[key]);
  const h=globalThis.MF_FURNITURE_CORE.heights(it);
  for(const key of ['body_height','base_height','worktop_thickness']){
    const input=$(key.replaceAll('_','-'));if(input)input.value=String(h[key]);
  }
  const kitchen=globalThis.MF_FURNITURE_CORE.kitchenSettings(it);
  $('base').disabled=Boolean(kitchen)||Boolean(t?.production?.tall)||Boolean(t?.production?.wall_special||t?.production?.vitrine||t?.production?.open_tall);
  $('handles').parentElement.hidden=Boolean(t?.production?.modern)||Boolean(t?.production?.wall_special)||Boolean(t?.production?.open_tall)||Boolean(globalThis.MF_UPPERS.info(it))||Boolean(t?.production?.tall?.execution==='gola'||globalThis.MF_GOLA.info(it)||globalThis.MF_CARGO.info(it)?.execution==='gola'||globalThis.MF_PULLOUT_DRYERS.info(it)?.execution==='gola');
  globalThis.MF_GOLA_UI?.sync(it);
  $('handles').disabled=Boolean(t?.production?.tall?.execution==='gola'||globalThis.MF_GOLA.info(it)||globalThis.MF_CARGO.info(it)?.execution==='gola'||globalThis.MF_PULLOUT_DRYERS.info(it)?.execution==='gola')||Boolean(globalThis.MF_UPPERS.info(it))||Boolean(t?.production?.wall_special||t?.production?.vitrine||t?.production?.open_tall)||t?.production?.metal_drawers?.opening==='push';
  if(t?.production?.vitrine)$('handles').value='handleless';
  if($('kitchen-controls'))$('kitchen-controls').hidden=!kitchen;
  if($('base-height')){$('base-height').disabled=it.base==='wall'||Boolean(it.bazis_id);$('base-height').parentElement.hidden=Boolean(kitchen);}
  if(kitchen){
    const legs=$('leg-height');
    legs.querySelector('[data-project-leg-height]')?.remove();
    if(!Array.from(legs.options).some(option=>Number(option.value)===kitchen.legHeightMm)){
      const custom=new Option(kitchen.legHeightMm+' мм',kitchen.legHeightMm);
      custom.dataset.projectLegHeight='';legs.add(custom);
    }
    for(const [id,key]of [['leg-height','legHeightMm'],['rear-service-gap','rearServiceGapMm'],['countertop-depth','countertopDepthMm'],['countertop-thickness','countertopThicknessMm']])if($(id))$(id).value=String(kitchen[key]);
    legs.disabled=Boolean(t?.production?.dishwasher);
    legs.title=legs.disabled?'Фасад посудомойки рассчитан на установку на отметке 100 мм.':'';
    const run=globalThis.MF_FURNITURE_CORE.kitchenRuns(state.items,state.room).find(r=>r.members.includes(it.item_id));
    if($('kitchen-summary'))$('kitchen-summary').textContent=!kitchen.countertopEnabled?'Столешница над этим модулем отключена.':'Столешница ряда: '+(run?.countertopActualLengthMm||it.width)+' × '+kitchen.countertopDepthMm+' × '+kitchen.countertopThicknessMm+' мм · заготовка 4100 мм. Сзади '+kitchen.rearServiceGapMm+' мм · '+(globalThis.MF_FURNITURE_CORE.golaCountertop(it)?'от фасада до края столешницы 0,5 мм.':'спереди '+kitchen.frontOverhangMm+' мм.')+(!globalThis.MF_FURNITURE_CORE.golaCountertop(it)&&kitchen.frontOverhangMm<20?' Увеличьте глубину столешницы для переднего свеса.':'')+(run?.countertopActualLengthMm>4100?' Ряд длиннее заготовки: потребуется стык.':'');
  }
  if($('body-height'))$('body-height').disabled=Boolean(it.bazis_id&&(!t?.production||t.production.wall_special?.fixed_native));
  if($('worktop-control'))$('worktop-control').hidden=Boolean(kitchen)||it.module_type!=='base_cabinet'||it.depth>750;
  if($('height-breakdown'))$('height-breakdown').textContent='Корпус '+h.body_height+' + основание '+h.base_height+' = модуль '+h.module_height+' мм'+(h.worktop_thickness?' · со столешницей '+h.overall_height_with_worktop+' мм':'');
  const production=t?.production||null,prodRoot=$('production-controls');
  if(prodRoot){
    prodRoot.hidden=!production;
    if(production){
      const core=globalThis.MF_FURNITURE_CORE,shelves=core.productionShelves(it,production),shelf=shelves[0],back=production.back,hw=core.productionHardware(it,production);
      $('production-back-summary').textContent=back?'Задняя стенка: '+(back.type==='overlay_nails'?'накладная, гвозди':'производственная')+' · '+back.thickness+' мм · '+(back.material_name||'материал из донора'):'Задняя стенка не задана';
      if($('production-hardware-summary')){
        const unit=u=>({pcs:'шт.',set:'компл.'}[u]||u||'шт.'),bits=[];
        if(Number.isInteger(hw?.hinge_count)&&!hw.hinges_in_items)bits.push((production.corner?'Петли HCKT под фальшпанель':'Петли PRIME')+(hw.hinge_article?' '+hw.hinge_article:'')+' · '+hw.hinge_count+' шт.');
        if(Number.isInteger(hw?.drawer_count))bits.push((hw.slide_type==='ball_bearing'?'Направляющие AKS PLUS':'Направляющие AKS с доводчиком')+' · '+hw.drawer_count+' компл.'+(hw.slide_length_mm?' · '+hw.slide_length_mm+' мм':' · автоподбор по глубине'));
        for(const row of hw?.items||[])bits.push(row.name+(row.article?' · '+row.article:'')+' · '+(row.quantity==null?'подбор по монтажу':row.quantity+' '+unit(row.unit)));
        $('production-hardware-summary').textContent=bits.length?'Фурнитура: '+bits.join(' · '):'Фурнитура не задана для этого производственного донора';
      }
      const shelfControls=$('production-shelf-controls'),manualShelf=Boolean(shelf&&!production.shelf_rule);
      if(shelfControls)shelfControls.hidden=!manualShelf;
      if(manualShelf){
        $('shelf-enabled').checked=Boolean(shelf.enabled);
        $('shelf-position').disabled=!shelf.enabled;
        $('shelf-position').value=String(shelf.offset_mm??Math.round(h.body_height/2));
        $('shelf-position').min=String(Math.ceil(production.carcass.panel_thickness+(shelf.thickness||18)/2));
        $('shelf-position').max=String(Math.floor(h.body_height-(production.carcass.rail_height||0)-(shelf.thickness||18)/2));
      }
      if($('production-rule-note')){
        $('production-rule-note').textContent=production.modern?globalThis.MF_MODERN_CABINETS.brief(it):production.wall_special?globalThis.MF_WALL_SPECIAL.brief(it):production.open_tall?globalThis.MF_OPEN_TALL.brief(it):production.cargo?globalThis.MF_CARGO.brief(it):production.pullout_dryer?globalThis.MF_PULLOUT_DRYERS.brief(it):production.dishwasher?'Фасад для посудомоечной машины, без корпуса, задней стенки и мебельных ножек. Посадочная отметка исходника — 100 мм.':production.gola?globalThis.MF_GOLA.brief(it):production.upper?globalThis.MF_UPPERS.brief(it):production.metal_drawers?globalThis.MF_DRAWERS.brief(it):production.vitrine?'Рамка Z1, чёрная. Зазор 2 мм. Стекло и полки 4 мм; задняя стенка ЛДСП 18 мм. '+globalThis.MF_VITRINE.lighting(it).ui_note:production.tall?.family==='appliance'
          ?'Ширина 600 мм, глубина 600–700 мм. Духовка: ниша 564 × 595 мм.'+(production.tall.microwave?' СВЧ: ниша 564 × 380 мм.':'')+' Общая высота меняет только верхнее отделение. Задняя стенка в пазу, за техникой остаётся открытый проём.'
          :production.tall
          ?'Стык секций на высоте '+production.tall.row_height+' мм от пола. Между верхним и нижним фасадами — 1,5 мм; между створками Д2 — 3 мм. Одна нижняя полка на конфирматах; сверху '+core.tallUpperShelves(it,production).length+' съёмн. При изменении общей высоты растёт верхняя секция, выбранные полки распределяются равномерно. Столешница в высоту базы не входит.'
          :production.corner
          ?'Установочная ширина '+it.width+' мм = корпус '+(it.width-50)+' мм + отступ от стены 50 мм. '+(production.corner.split_blind?'Фальшпанель: 120 мм в материале фасада + 458 мм в материале корпуса. ':'Фальшпанель 578 мм. ')+'Бленда 50 мм. Дверцы: '+core.facadeCells(it,t).map(f=>f.h+' × '+f.w).join('; ')+' мм. '+(production.corner.purpose==='shelf'?'Полка, задник 3 мм, две горизонтальные царги.':'Три вертикальные царги, нижняя — сзади над дном.')+' Шесть опор.'
          :production.constraints?.niche_height_mm
          ?'Ширина всегда 600 мм. Верхняя ниша всегда 595 мм. При изменении высоты корпуса меняется только высота секции шуфляды.'
          :production.carcass.type==='sink_three_vertical_rails'
            ?'Три вертикальные царги: передняя и задняя сверху, третья сзади над дном. Полки и задней стенки нет.'
          :production.front_layout?.kind==='drawer'
          ?'Полка в модуле не предусмотрена. Направляющие подбираются родным FR3D по глубине модуля.'
          :production.dryer
            ?'Сушка равна ширине модуля с шагом 100 мм. При высоте больше 850 мм автоматически добавляется верхняя полка.'
            :production.shelf_rule
              ?'Полки формируются автоматически по высоте: до 850 мм - одна, выше 850 мм - две.'
              :'Полка является производственным параметром и передаётся в экспорт БАЗИС.';
      }
      $('toggle-doors').hidden=!production.doors?.length;
      $('toggle-doors').textContent=it.doors_open?'Закрыть фасады':'Открыть фасады';
    }
  }
  renderQuickWidths(it,t);
  renderFacadeSummary(it);
  $('layout').disabled=Boolean(t);
  $('drawers').disabled=Boolean(t);
  $('layout-control').title=t?'Компоновка задаётся выбранным шаблоном модуля.':'';
  $('drawers-control').title=t?'Количество фасадов задаётся выбранным шаблоном модуля.':'';
  const bodyMaterial=await material(it.body_variant_id),frontMaterial=await material(it.front_variant_id);
  if(selected()?.item_id!==it.item_id)return;
  $('body-selected').textContent=label(bodyMaterial);$('front-selected').textContent=label(frontMaterial);
  const plinthMaterial=await material(it.plinthMaterialId),countertopMaterial=await material(it.countertopMaterialId);
  if(selected()?.item_id!==it.item_id)return;
  for(const [kind,m]of [['plinth',plinthMaterial],['countertop',countertopMaterial]])if($(kind+'-selected'))$(kind+'-selected').textContent=label(m);
  for(const [kind,m]of [['body',bodyMaterial],['front',frontMaterial],['plinth',plinthMaterial],['countertop',countertopMaterial]]){const hint=$(kind+'-visual');if(hint)hint.textContent=m?materialVisualLabel(m)+' · '+(m.article||m.name||''):'';}
  if($('front-search')){
    const glass=Boolean(t?.production?.wall_special&&!t.production.wall_special.fixed_native||t?.production?.vitrine||t?.production?.open_tall);$('front-search').disabled=glass;
    const group=$('front-search').closest('section');if(group)group.hidden=glass;
    if(glass)$('front-results').replaceChildren();
  }
  renderItems();
}
function materialVisualLabel(m){
  const v=m?.visual||{};
  if(m?.personal)return 'Свой материал · '+(v.texture_url?'текстура листа':v.preview_url?'фото, примерный цвет в 3D':'без фото');
  if(v.visual_status==='USER_PREVIEW')return 'Твой образец · цвет в 3D приблизительный';
  if(v.texture_url)return v.scale_confirmed===false?'Твоя текстура · масштаб ориентировочный':v.visual_status==='USER_TEXTURE'?'Твоя текстура':'Точная текстура';
  if(v.preview_url)return (v.source_kind==='supplier_preview'?'Образец поставщика':'Образец производителя')+(v.scale_confirmed?'':' · масштаб ориентировочный');
  return v.render_color?'Только цвет · без текстуры':'Изображение ещё не подключено';
}
async function searchMaterial(input,results,kind){
  const requestId=String(Number(input.dataset.materialRequest||0)+1);input.dataset.materialRequest=requestId;
  const q=input.value.trim();
  results.replaceChildren();
  if(q.length<2)return;
  const family=kind==='countertop'?'countertop':'sheet';
  const thickness=kind==='countertop'?state.kitchenParameters?.worktopThickness:null;
  const d=await api('/catalogue/materials?q='+encodeURIComponent(q)+'&limit=16&family='+family+
    (thickness?'&thickness='+thickness:''));
  if(input.dataset.materialRequest!==requestId||input.value.trim()!==q)return;
  const matches=thickness?d.items.filter(m=>Number(m.thickness)===thickness):d.items;
  if(!matches.length){
    const empty=document.createElement('p');empty.textContent=thickness?'Столешница толщиной '+thickness+' мм по этому запросу не найдена.':
      'Материал не найден. Уточните артикул или название.';
    results.append(empty);
  }
  for(const m of matches){
    const b=document.createElement('button');
    b.type='button';
    b.className='material-result';b.setAttribute('aria-label',label(m));
    const visual=m.visual||{},url=visual.texture_url||visual.preview_url;
    const swatch=document.createElement('span');swatch.className='material-swatch';swatch.textContent='—';
    if(typeof url==='string'&&/^\/(?!\/)[\w/.-]+\.(?:png|jpe?g|webp)$/i.test(url)&&!url.includes('..')){
      const img=document.createElement('img');img.alt='';img.loading='lazy';img.src=url;img.onerror=()=>{swatch.replaceChildren(document.createTextNode('—'));};swatch.replaceChildren(img);
    }
    const text=document.createElement('span'),name=document.createElement('strong'),hint=document.createElement('small');
    name.textContent=label(m);hint.textContent=materialVisualLabel(m);
    const tape=m.auto_edges?.[kind==='front'?2:1];
    if(tape&&['body','front','plinth'].includes(kind))hint.textContent+=' · Кромка '+(tape.article||tape.name)+' · '+tape.width+' × '+tape.thickness+' мм';
    text.append(name,hint);b.append(swatch,text);
    b.onclick=()=>{
      const it=selected();
      if(!it)return;
      if(kind==='front'&&(templateFor(it)?.production?.vitrine||templateFor(it)?.production?.open_tall))return;
      if(kind==='countertop'&&state.kitchenParameters?.worktopThickness&&
        Number(m.thickness)!==state.kitchenParameters.worktopThickness){
        status('Выберите столешницу толщиной '+state.kitchenParameters.worktopThickness+' мм.');return;
      }
      if(['body','front','plinth'].includes(kind)&&templateFor(it)?.production&&Number(m.thickness)!==18){status('Для корпуса, фасадов и цоколя выберите материал толщиной 18 мм.');return;}
      if(['drawer','drawerback'].includes(kind)&&Number(m.thickness)!==(kind==='drawer'?16:3)){status('Выберите материал толщиной '+(kind==='drawer'?16:3)+' мм.');return;}
      materials.set(String(m.variant_id),m);
      const scope=$('material-scope')?.value||'module',core=globalThis.MF_FURNITURE_CORE;
      let targets=scope==='module'?[it]:state.items.filter(x=>core.scopeMatches(x,scope));
      if(kind==='drawer')targets=targets.filter(x=>templateFor(x)?.production?.metal_drawers);
      if(kind==='drawerback')targets=targets.filter(x=>globalThis.MF_DRAWERS.familyInfo(x));
      if(kind==='front')targets=targets.filter(x=>!templateFor(x)?.production?.vitrine&&!templateFor(x)?.production?.open_tall);
      if(kind==='plinth')targets=targets.filter(x=>globalThis.MF_ACCESSORIES.supportsPlinth(x));
      if(kind==='countertop')targets=targets.filter(x=>core.carriesWorktop(x));
      if(!targets.length){status('В выбранной группе нет модулей для этого материала.');return;}
      if(kind==='countertop'&&Number(m.width)>0&&targets.some(x=>Number(m.width)<(x.countertopDepthMm??x.assistant_carcass?.spec?.kitchenWorktop?.depth??600))){
        status('Для этого ряда нужна более широкая столешница.');return;
      }
      const field={body:'body_variant_id',front:'front_variant_id',plinth:'plinthMaterialId',countertop:'countertopMaterialId'}[kind];
      for(const target of targets){
        if(kind==='drawer'){target.part_materials={...target.part_materials};for(const p of core.productionParts(target,templateFor(target)))if(p.role==='drawer')target.part_materials[p.key]=m.variant_id;}
        else if(kind==='drawerback')target.back_variant_id=m.variant_id;
        else target[field]=m.variant_id;
        if(kind==='countertop'){
          target.countertopStockLengthMm=Number(m.length)||4100;
          target.countertopThicknessMm=Number(m.thickness)||38;
          if(target.module_type==='base_cabinet')target.worktop_thickness=target.countertopThicknessMm;
        }
        if(kind==='body'||kind==='front'){
          const parts=globalThis.MF_FURNITURE_CORE.productionParts(target,templateFor(target))||[];
          // A separately selected 16 mm drawer board is not an 18 mm carcass override.
          for(const part of parts)if(kind==='front'?part.role==='front':['body','shelf'].includes(part.role))if(target.part_materials)delete target.part_materials[part.key];
          if(kind==='body')for(const shelf of target.shelves||[])shelf.material_variant_id=null;
        }
      }
      const scopeLabel={kitchen:'вся кухня',lower:'низ',upper:'верх'}[scope];
      status('Материал: '+(scopeLabel?scopeLabel+' · '+targets.length+' модулей':it.name));
      $(kind+'-selected').textContent=label(m);
      results.replaceChildren();
      input.dataset.materialRequest=String(Number(input.dataset.materialRequest||0)+1);
      input.value='';
      updateAll();if(globalThis.MF_DRAWERS.familyInfo(it))syncControls();
    };
    results.append(b);
  }
}

function setMode(mode){
  viewMode=mode;
  $('mode-2d').className=mode==='2d'?'':'secondary';
  $('mode-3d').className=mode==='3d'?'':'secondary';
  $('scene-help').textContent=mode==='3d'
    ?'Модуль — перетащить · пустое место — вращать · колесо — масштаб'
    :'2D · нажмите модуль и перетащите его мышью';
  updateAll();
}
function colorFor(m,front=false){
  return m?.visual?.render_color||m?.renderColor||m?.preview_color||m?.color_hex||(front?'#e5e3d8':'#b9c1b9');
}
function rotateXZ(x,z,r){
  const a=r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return{x:x*c-z*s,z:x*s+z*c};
}
function addItemBox(it,w,h,d,x,y,z,color){
  const p=rotateXZ(x,z,it.rotation),odd=it.rotation===90||it.rotation===270,S=1/500;
  boxes.push({w:odd?d:w,h,d:odd?w:d,x:it.x*S+p.x,y,z:it.z*S+p.z,color});
}
function legacyFrontSpec(it){
  if(it.layout==='drawers')return{kind:'drawers',count:Math.max(1,it.drawers||1)};
  if(it.layout==='doors')return{kind:'doors',count:it.width>=900?2:1};
  if(it.layout==='combo')return{kind:'combo',drawerRows:Math.max(2,Math.min(3,it.drawers||2)),drawerRatio:.42,doors:it.width>=900?2:1};
  if(it.layout==='niche')return{kind:'niche',drawerRows:Math.max(2,it.drawers||2),nicheRatio:.35};
  return{kind:'doors',count:1};
}
function facadeCells(it){
  return globalThis.MF_FURNITURE_CORE.facadeCells(it,templateFor(it));
}

function buildItem(it){
  if(it.module_type==='blank'){
    const scale=1/500,y=globalThis.MF_FURNITURE_CORE.elevation(it,state.room)+it.height/2;
    addItemBox(it,it.width*scale,it.height*scale,it.depth*scale,0,y*scale,0,colorFor(materials.get(String(it.body_variant_id))));
    return;
  }
  const parts=globalThis.MF_FURNITURE_CORE.productionParts(it,templateFor(it),id=>materials.get(String(id)));
  if(parts){
    for(const part of parts){const d=part.size,c=part.position;
      addItemBox(it,d.x/500,d.y/500,d.z/500,c.x/500,c.y/500,c.z/500,colorFor(materials.get(String(part.visual_variant_id??part.material.variant_id)),part.role==='front'));
    }
    return;
  }
  const S=1/500,W=it.width*S,H=it.height*S,D=it.depth*S,t=18*S;
  const bc=colorFor(materials.get(String(it.body_variant_id))),fc=colorFor(materials.get(String(it.front_variant_id)),true);
  const baseH=globalThis.MF_FURNITURE_CORE.heights(it).base_height*S;
  const wallLift=globalThis.MF_FURNITURE_CORE.elevation(it,state.room)*S;
  const y0=wallLift;
  addItemBox(it,t,H-baseH,D,-W/2+t/2,y0+baseH+(H-baseH)/2,0,bc);
  addItemBox(it,t,H-baseH,D,W/2-t/2,y0+baseH+(H-baseH)/2,0,bc);
  addItemBox(it,W-2*t,t,D,0,y0+H-t/2,0,bc);
  addItemBox(it,W-2*t,t,D,0,y0+baseH+t/2,0,bc);
  if(it.base==='plinth')addItemBox(it,W,baseH,D*.78,0,y0+baseH/2,0,bc);
  if(it.layout==='niche'){
    const inner=H-baseH-2*t,nh=inner*.35;
    const wardrobe=it.module_type==='wardrobe';
    addItemBox(it,W-2*t,t,wardrobe?D-S:D*.92,0,y0+H-t-nh,wardrobe?-S/2:0,bc);
  }
  const frontT=18*S,fz=D/2+frontT/2+.004;
  for(const f of facadeCells(it))addItemBox(it,f.w*S,f.h*S,frontT,f.cx*S,y0+f.cy*S,fz,fc);
}
function buildBoxes(){
  boxes=[];
  const S=1/500,r=state.room;
  boxes.push({w:r.width*S,h:.035,d:r.depth*S,x:0,y:-.02,z:0,color:'#d6d1c5'});
  boxes.push({w:r.width*S,h:r.height*S,d:.035,x:0,y:r.height*S/2,z:-r.depth*S/2,color:'#eef0e9'});
  boxes.push({w:.035,h:r.height*S,d:r.depth*S,x:-r.width*S/2,y:r.height*S/2,z:0,color:'#e7eae4'});
  for(const it of state.items)buildItem(it);
}

function cutlistItem(it){
  if(it.modus_pa02){
    const plan=globalThis.MF_PA02.paPlan(it.width,it.height,it.depth,it.modus_pa02);
    return plan.parts.map(b=>[it.name+' · '+b.label+' · '+b.name,b.length,b.width,1,'fixed',it,b.material.name+' · '+b.material.sku]);
  }
  if(it.modus_partition){
    const plan=globalThis.MF_MODUS_PARTITION.partitionPlan(it.width,it.height,it.modus_partition);
    return plan.parts.filter(b=>['wood','glass','mirror'].includes(b.kind)).map(b=>
      [it.name+' · створка '+(b.door+1),b.h,b.w,1,'fixed',it,b.sku]);
  }
  if(it.modus_ms161){
    const plan=globalThis.MF_MODUS_MS161.msPlan(it.width,it.height,it.modus_ms161);
    return plan.leaves.flatMap((leaf,i)=>leaf.pieces.map((p,j)=>[it.name+' · '+(i+1)+'.'+(j+1),p.h,p.w,1,'fixed',it,p.name])).concat(plan.opening.panels.map(a=>[it.name+' · отбойник '+a.name,a.length,a.partWidth,1,'fixed',it,'ЛДСП 18 мм']));
  }
  if(it.blank_axis==='front'&&it.assistant_carcass?.spec?.kitchenModusFit?.sku.startsWith('TW ')&&/:door-(left|right)$/.test(it.item_id))
    return [[it.name+' · основа',it.height,it.width,1,'body',it],[it.name+' · облицовка',+(it.height-1.3).toFixed(3),it.width,1,'fixed',it,'Стекло 4 мм']];
  if(it.blank_front_material)return [[it.name,it.height,it.width,1,'fixed',it,
    {glass:'Стекло 6 мм',mirror:'Зеркало 6 мм',mdf:'МДФ 12 мм'}[it.blank_front_material]]];
  if(it.blank_front_frame&&it.blank_front_frame!=='Z1')return globalThis.MF_MODUS_FRAME.frameRows(it).map(
    ([name,h,w,t,material])=>[it.name+' · '+name,h,w,1,'fixed',it,material]);
  if(it.blank_front_frame==='Z1')return [
    [it.name+' · стекло',it.height-27.5,it.width-27.5,1,'fixed',it,'Стекло 4 мм'],
    [it.name+' · стойка',it.height,19,2,'fixed',it,'Профиль Z1, рез 45°'],
    [it.name+' · перекладина',it.width,19,2,'fixed',it,'Профиль Z1, рез 45°']];
  if(it.module_type==='blank')return [[it.name+(it.blank_lamination?' · Склейка 18 + 18 = 36 мм':'')+
    (it.blank_backing_variant_id?' · второй слой '+(materials.get(String(it.blank_backing_variant_id))?.name||it.blank_backing_variant_id):'')+' · ПВХ '+it.blank_edge_code+
    (it.blank_site_trim?' · Подрезать по месту · после монтажа '+it.blank_length_mm+' × '+it.blank_width_mm+' мм':''),
    it.blank_length_mm+(it.blank_site_trim?.length_mm??0),it.blank_width_mm+(it.blank_site_trim?.width_mm??0),1,'body',it]];
  const a=[],prefix=it.name+' · ';
  const parts=globalThis.MF_FURNITURE_CORE.productionParts(it,templateFor(it),id=>materials.get(String(id)));
  if(parts){
    for(const part of parts.filter(p=>p.type==='panel')){
      const role=part.optical_material==='glass'?'fixed':part.role==='back'?'fixed':part.role==='front'?'front':'body';
      const materialName=part.role==='drawer'&&part.thickness===16&&!part.material.variant_id?'Не выбран · ЛДСП 16 мм':part.material.name;
      a.push([prefix+part.name,part.length,part.width,1,role,part.role==='shelf'?{...it,body_variant_id:part.material.variant_id}:it,materialName,part]);
    }
    return a;
  }
  return globalThis.MF_FURNITURE_CORE.legacyCutParts(it,templateFor(it))
    .map(p=>[prefix+p.name,p.length,p.width,p.qty,p.role,it]);
}
function allCutlist(includeKitchen=false){
  const rows=state.items.flatMap(cutlistItem);
  if(includeKitchen)for(const run of globalThis.MF_FURNITURE_CORE.kitchenRuns(state.items,state.room,id=>materials.get(String(id))))for(const p of run.parts.filter(p=>p.role!=='plinth'))
    rows.push(['Кухонный ряд · '+p.name,p.length,p.width,1,'fixed',{body_variant_id:p.material.variant_id},p.material.name]);
  for(const plan of globalThis.MF_ACCESSORIES?.plans(state,id=>materials.get(String(id)))||[])for(const p of plan.parts)rows.push(['Цоколь ряда · '+p.name,p.length,p.width,1,'fixed',{body_variant_id:p.material.variant_id},p.material.name]);
  return rows;
}
function renderCutlist(){
  const rows=allCutlist(true),t=document.createElement('table');
  t.innerHTML='<thead><tr><th>Деталь</th><th>Размер</th><th>Кол.</th><th>Материал</th></tr></thead><tbody></tbody>';
  for(const r of rows){
    const tr=document.createElement('tr');
    const mat=r[4]==='front'?materials.get(String(r[5].front_variant_id)):materials.get(String(r[5].body_variant_id));
    const materialText=r[6]||label(mat);
    for(const v of[r[0],mmText(r[1])+'×'+mmText(r[2]),r[3],materialText]){
      const td=document.createElement('td');
      td.textContent=v;
      tr.append(td);
    }
    t.tBodies[0].append(tr);
  }
  $('cutlist').replaceChildren(t);
  if(plannerRequested){
    const host=$('cutlist');
    host.partRecords=rows.map((r,i)=>({row:t.tBodies[0].rows[i],itemId:r[5]?.item_id,
      part:r[7],role:r[4],length:r[1],width:r[2],qty:r[3],title:r[0]}));
    host.dispatchEvent(new Event('mf:parts-rendered'));
  }
}

function hexRgb(h){h=h.replace('#','');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]}
function shade(h,f){
  const[r,g,b]=hexRgb(h);
  return'rgb('+Math.max(0,Math.min(255,r*f|0))+','+Math.max(0,Math.min(255,g*f|0))+','+Math.max(0,Math.min(255,b*f|0))+')';
}
function tf(p){
  let{x,y,z}=p,cy=Math.cos(rotY),sy=Math.sin(rotY),cx=Math.cos(rotX),sx=Math.sin(rotX);
  const x1=cy*x+sy*z,z1=-sy*x+cy*z,y1=cx*y-sx*z,z2=sx*y+cx*z;
  return{x:x1,y:y1,z:z2};
}
function proj3(p,w,h){
  const t=tf(p),dist=10*zoom,sc=5.4/(dist-t.z),s=Math.min(w,h)*.29;
  return{x:w/2+t.x*sc*s,y:h*.61-t.y*sc*s,z:t.z};
}
function faces(b){
  const x0=b.x-b.w/2,x1=b.x+b.w/2,y0=b.y-b.h/2,y1=b.y+b.h/2,z0=b.z-b.d/2,z1=b.z+b.d/2;
  const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]].map(x=>({x:x[0],y:x[1],z:x[2]}));
  return[[0,1,2,3,.72],[4,5,6,7,1.05],[0,4,7,3,.84],[1,5,6,2,.92],[3,2,6,7,1.15],[0,1,5,4,.65]].map(f=>({verts:f.slice(0,4).map(i=>v[i]),sh:f[4],c:b.color}));
}
const canvas=$('scene'),ctx=plannerRequested?null:canvas.getContext('2d');
function sizeCanvas(){
  const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,r.width),h=Math.max(1,r.height);
  if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
    canvas.width=Math.floor(w*dpr);
    canvas.height=Math.floor(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return{w,h};
}
function room2dMetrics(){
  const r=canvas.getBoundingClientRect(),pad=45;
  const scale=Math.min((r.width-pad*2)/state.room.width,(r.height-pad*2)/state.room.depth);
  return{scale,ox:r.width/2,oz:r.height/2};
}
function itemFootprint(it){
  const odd=it.rotation===90||it.rotation===270;
  return{w:odd?it.depth:it.width,d:odd?it.width:it.depth};
}
function clampItemToRoom(it){
  const fp=itemFootprint(it),rx=state.room.width/2,rz=state.room.depth/2;
  it.x=Math.round(Math.max(-rx+fp.w/2,Math.min(rx-fp.w/2,it.x)));
  it.z=Math.round(Math.max(-rz+fp.d/2,Math.min(rz-fp.d/2,it.z)));
}
function hitItem2d(clientX,clientY){
  const r=canvas.getBoundingClientRect(),x=clientX-r.left,y=clientY-r.top,m=room2dMetrics();
  for(let i=state.items.length-1;i>=0;i--){
    const it=state.items[i],fp=itemFootprint(it),cx=m.ox+it.x*m.scale,cy=m.oz+it.z*m.scale;
    if(x>=cx-fp.w*m.scale/2&&x<=cx+fp.w*m.scale/2&&y>=cy-fp.d*m.scale/2&&y<=cy+fp.d*m.scale/2)return it;
  }
  return null;
}
function itemRect3d(it,w,h){
  const S=1/500,odd=it.rotation===90||it.rotation===270;
  const ww=(odd?it.depth:it.width)*S,dd=(odd?it.width:it.depth)*S,H=it.height*S;
  const wallLift=globalThis.MF_FURNITURE_CORE.elevation(it,state.room)*S;
  const cx=it.x*S,cz=it.z*S,y0=wallLift,y1=wallLift+H;
  const pts=[];
  for(const x of[cx-ww/2,cx+ww/2])for(const y of[y0,y1])for(const z of[cz-dd/2,cz+dd/2])pts.push(proj3({x,y,z},w,h));
  return{
    left:Math.min(...pts.map(p=>p.x)),right:Math.max(...pts.map(p=>p.x)),
    top:Math.min(...pts.map(p=>p.y)),bottom:Math.max(...pts.map(p=>p.y))
  };
}
function hitItem3d(clientX,clientY){
  const r=canvas.getBoundingClientRect(),x=clientX-r.left,y=clientY-r.top;
  for(let i=state.items.length-1;i>=0;i--){
    const it=state.items[i],b=itemRect3d(it,r.width,r.height);
    if(x>=b.left-8&&x<=b.right+8&&y>=b.top-8&&y<=b.bottom+8)return it;
  }
  return null;
}
let pointerMode=null,dragItemId=null,dragStartX=0,dragStartY=0,dragStartItemX=0,dragStartItemZ=0;
function selectItem(it){
  if(!it)return;
  selectedId=it.item_id;state.selected_item_id=selectedId;
  syncControls();updateAll();
}
function dragSelected2d(clientX,clientY){
  const it=state.items.find(x=>x.item_id===dragItemId);if(!it)return;
  const m=room2dMetrics();
  it.x=Math.round(dragStartItemX+(clientX-dragStartX)/m.scale);
  it.z=Math.round(dragStartItemZ+(clientY-dragStartY)/m.scale);
  clampItemToRoom(it);
  $('pos-x').value=String(it.x);$('pos-z').value=String(it.z);updateAll();
}
function dragSelected3d(clientX,clientY){
  const it=state.items.find(x=>x.item_id===dragItemId);if(!it)return;
  const r=canvas.getBoundingClientRect(),mmPerPx=Math.max(state.room.width/r.width,state.room.depth/r.height)*1.05;
  const dx=(clientX-dragStartX)*mmPerPx,dy=(clientY-dragStartY)*mmPerPx;
  const c=Math.cos(rotY),sn=Math.sin(rotY);
  it.x=Math.round(dragStartItemX+dx*c+dy*sn);
  it.z=Math.round(dragStartItemZ-dx*sn+dy*c);
  clampItemToRoom(it);
  $('pos-x').value=String(it.x);$('pos-z').value=String(it.z);updateAll();
}
function draw2d(w,h){
  ctx.fillStyle='#f4f2eb';
  ctx.fillRect(0,0,w,h);
  const pad=45,scale=Math.min((w-pad*2)/state.room.width,(h-pad*2)/state.room.depth),ox=w/2,oz=h/2;
  ctx.fillStyle='#fff';
  ctx.strokeStyle='#9aa99d';
  ctx.lineWidth=2;
  ctx.fillRect(ox-state.room.width*scale/2,oz-state.room.depth*scale/2,state.room.width*scale,state.room.depth*scale);
  ctx.strokeRect(ox-state.room.width*scale/2,oz-state.room.depth*scale/2,state.room.width*scale,state.room.depth*scale);
  for(const it of state.items){
    const odd=it.rotation===90||it.rotation===270,ww=(odd?it.depth:it.width)*scale,dd=(odd?it.width:it.depth)*scale,x=ox+it.x*scale,y=oz+it.z*scale;
    ctx.fillStyle=it.item_id===selectedId?'#73917d':'#aebdaf';
    ctx.fillRect(x-ww/2,y-dd/2,ww,dd);
    ctx.strokeStyle='#153d2d';
    ctx.strokeRect(x-ww/2,y-dd/2,ww,dd);
    ctx.fillStyle='#153d2d';
    ctx.font='11px Arial';
    ctx.textAlign='center';
    ctx.fillText(globalThis.MF_I18N?.text(it.name)??it.name,x,y+4);
  }
}
function draw3d(w,h){
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#edf4ee');
  g.addColorStop(1,'#d8e4db');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,w,h);
  const fs=[];
  for(const b of boxes)fs.push(...faces(b));
  for(const f of fs){
    f.p=f.verts.map(v=>proj3(v,w,h));
    f.z=f.p.reduce((s,p)=>s+p.z,0)/4;
  }
  fs.sort((a,b)=>a.z-b.z);
  for(const f of fs){
    ctx.beginPath();
    ctx.moveTo(f.p[0].x,f.p[0].y);
    for(let i=1;i<4;i++)ctx.lineTo(f.p[i].x,f.p[i].y);
    ctx.closePath();
    ctx.fillStyle=shade(f.c,f.sh);
    ctx.fill();
    ctx.strokeStyle='rgba(25,45,31,.16)';
    ctx.stroke();
  }
}
function draw(){
  if(plannerRequested)return;
  const{w,h}=sizeCanvas();
  if(state){
    if(viewMode==='2d')draw2d(w,h);
    else draw3d(w,h);
  }
  requestAnimationFrame(draw);
}
function updateAll(){
  if(!state)return;
  globalThis.MF_FURNITURE_CORE?.syncUpperMounting?.(state.items);
  buildBoxes();
  renderCutlist();
  renderItems();
  const it=selected();
  if(it){
    renderQuickWidths(it,templateFor(it));
    renderFacadeSummary(it);
  }
  $('room-badge').textContent=state.room.width+'×'+state.room.depth+'×'+state.room.height;
  $('item-badge').textContent=state.items.length+' '+(state.items.length===1?'модуль':(state.items.length>=2&&state.items.length<=4?'модуля':'модулей'));
}

function exportSafeName(value,max=48){
  const s=String(value||'project').normalize('NFKD').replace(/[^A-Za-z0-9_.-]+/g,'_').replace(/^_+|_+$/g,'')||'project';
  return s.slice(0,max);
}
/* native-order:export */
function productionMaterialForBazis(id){
  const m=materials.get(String(id));
  return m?.bazis_material_name?{...m,name:m.bazis_material_name}:m;
}
function exportMaterialDescriptor(id){
  const m=productionMaterialForBazis(id);
  return m?{variant_id:m.variant_id,material_id:m.material_id||null,name:m.name||null,
    article:m.article||null,thickness:m.thickness||null,...(m.auto_edges?{auto_edges:m.auto_edges}:{})}:null;
}
globalThis.MF_EXPORT_BLUM_ANGLE=settings=>exportBazisProjectReady('blum-angle',{settings});
async function exportBazisProjectReady(mode,selection=null){
  const direct=mode==='b3d';
  const live=currentBazisScene(),snapshot=selection&&JSON.stringify(live);
  const state=selection?.scene||live;
  const button=$('export-bazis');
  if(button.disabled)return;
  button.disabled=true;
  try{
    const account=await api('/auth/me');
    if(selection?.owner&&account.user_id!==selection.owner)throw Error('Аккаунт изменился. Откройте проект заново.');
    const staffTools=globalThis.MF_CONSTRUCTOR_ACCESS?.apply(account);
    if(direct&&account.capabilities?.constructor_b3d!==true)throw Error('Сборка .b3d недоступна для этого аккаунта.');
    if(!(account.capabilities?.constructor_bazis_export??staffTools)){status('Доступ к экспорту БАЗИС выдаёт администратор.');return;}
    if(account.roles?.includes('client'))await api('/3d-bazis-export/access');
    await hydrateMaterials();
    if(mode==='blum-angle'&&selection?.settings){
      if(currentBazisScene()!==live||JSON.stringify(live)!==snapshot)throw Error('Проект изменился. Откройте расчёт повторно.');
      const {angleDocument}=await import('/account/planner/blum-angled.mjs');
      const pick=id=>{
        if(!live.items.some(it=>it.body_variant_id===id&&it.blank_thickness_mm===18&&!it.blank_front_material&&!it.blank_front_frame))
          throw Error('Укажите материал из текущего проекта.');
        return exportMaterialDescriptor(id);
      };
      const v=selection.settings,payload=angleDocument(v,pick(v.body),pick(v.face),$('project-name').value.trim());
      const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}));
      a.href=url;a.download=exportSafeName(payload.project_name+'_'+payload.items[2].article+'_'+v.side)+'.mf-bazis.json';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
      if(globalThis.MF_ACTIVITY&&project?.project_id)globalThis.MF_ACTIVITY.bazis(project.project_id);
      return true;
    }
    const missing=[];
    for(const it of state.items.filter(x=>x.bazis_file||x.module_type==='blank')){
      const ids=[it.body_variant_id,it.blank_backing_variant_id,it.front_variant_id,it.back_variant_id,it.plinthMaterialId,it.countertopMaterialId,
        ...Object.values(it.part_materials||{}),...(it.shelves||[]).map(s=>s.material_variant_id)];
      for(const id of ids.filter(Boolean)){
        const m=materials.get(String(id));
        if(!m||!(m.name||m.article))missing.push(it.name+' · '+id);
      }
    }
    for(const [label,panels]of [['Цоколь',state.plinths||[]],['Стеновая панель',state.wallPanels||[]]])for(const p of panels)if(p.material_id){const m=materials.get(String(p.material_id));if(!m||!(m.name||m.article))missing.push(label+' · '+p.material_id);}
    if(!direct&&missing.length){status('Экспорт не создан: не удалось загрузить выбранные материалы. Повторите экспорт или выберите материал заново. '+[...new Set(missing)].join('; '));return;}
    const options=direct?{b3d:true,missingMaterials:missing}:null;
    if(state.items.some(it=>it.blank_machining?.some(c=>c.lightSystem))){
      const original=JSON.stringify(state.items);
      const profiles=await globalThis.MF_BLANKS_NATIVE.nativeLiraProfiles(state.items,api);
      if(original!==JSON.stringify(state.items))throw Error('Шкаф изменился во время расчёта профиля. Повторите экспорт.');
      if(selection&&(currentBazisScene()!==live||JSON.stringify(live)!==snapshot))throw Error('Проект изменился. Обновите список изменений.');
      return exportBazisProject(profiles,options,selection);
    }
    if(selection&&(currentBazisScene()!==live||JSON.stringify(live)!==snapshot))throw Error('Проект изменился. Обновите список изменений.');
    return exportBazisProject([],options,selection);
  }catch(error){status('Экспорт не создан: '+(error.message||String(error)));}
  finally{button.disabled=false;}
}
function currentBazisScene(){return state;}
function exportBazisProject(liraProfiles=[], documentOptions=null, selection=null){
  return buildBazisProject(selection?.scene||state,liraProfiles,documentOptions,selection);
}
function buildBazisProject(state,liraProfiles,documentOptions,selection){
  if(state.items.some(p=>p.blank_site_trim)){
    status('В проекте есть припуски на подрезку. Согласуйте торцы и присадку по деталировке до передачи в БАЗИС.');
    return;
  }
  if(state.items.some(p=>p.blank_cutouts?.length||Object.keys(p.assistant_carcass?.spec?.cutouts??{}).length)){
    try{
      if(!globalThis.MF_BLANKS_NATIVE?.assertApprovedOpenings)throw Error('Обновите страницу для проверки вырезов БАЗИС.');
      globalThis.MF_BLANKS_NATIVE.assertApprovedOpenings(state.items);
    }catch(error){status(error.message);return;}
  }
  // Export is read-only: do not migrate source pins in the active scene.
  const editable=documentOptions?.b3d===true;
  const notices=[];
  function notice(text){
    if(!text)return;
    const message=String(text).slice(0,200);
    if(!notices.includes(message)&&notices.length<40)notices.push(message);
  }
  for(const name of documentOptions?.missingMaterials||[])notice('Материал не найден. '+name);
  const gate=globalThis.MF_BLANKS_NATIVE?.hardwareReadiness;
  let reviewNote='';
  const checks=globalThis.MF_PROJECT_SAFETY;
  if(checks?.productionReview){
    try{
      const review=checks.productionReview(selection?state:null);
      const attention=review.issues.filter(i=>i.severity!=='info'&&i.code!=='price'&&i.code!=='shared-price');
      if(attention.length){
        const first=attention.find(i=>i.severity==='error')||attention[0];
        reviewNote='В «Проверить проект» замечаний по конструкции и монтажу · '+attention.length+'. '+first.name+' · '+first.message;
      }
    }catch(e){reviewNote='Не удалось завершить проверку проекта. '+e.message;}
    if(editable&&reviewNote)notice(reviewNote);
  }
  if(editable&&state.items.some(p=>p.assistant_carcass?.spec?.coupeMS161)){
    try{globalThis.MF_COUPE_ACCESS.requireCoupeAccess(state.items);}
    catch(e){status('Проверка фурнитуры · '+e.message);return;}
  }
  if(gate&&!editable){
    const failure=gate(state,globalThis.MF_PROJECT_SAFETY?.app?.scene?.entries).issues.find(issue=>issue.severity==='error');
    if(failure){status('Проверка фурнитуры · '+failure.name+' · '+failure.message);return;}
  }
  if(!editable&&state.items.some(item=>item.draft_execution)){
    status('В проекте есть эскиз нового исполнения. Откройте «Проверить проект», чтобы увидеть условия выпуска в БАЗИС.');return;
  }
  const briefError=!editable&&globalThis.MF_PRODUCTION_NOTES?.validate(state);
  if(briefError){status(briefError);return;}
  const plinthError=globalThis.MF_ACCESSORIES?.plans(state).find(p=>p.error)?.error;
  if(plinthError){if(editable)notice(plinthError);else{status(plinthError);return;}}
  let wallPanelItems=[];
  try{
    if(state.wallPanels?.some(p=>p.kind==='skinali')&&!globalThis.MF_WALL_FINISHES?.nativeItems)throw Error('Модуль экспорта скинали не загружен. Обновите страницу и повторите экспорт.');
    wallPanelItems=globalThis.MF_WALL_FINISHES?.nativeItems(state,id=>materials.get(String(id)))||[];
  }catch(error){if(editable)notice('Стеновые панели не перенесены. '+error.message);else{status('Экспорт не создан: '+error.message);return;}}
  const invalid=!editable&&state.items.map(it=>globalThis.MF_FURNITURE_CORE.dimensionError(it,templateFor(it))).find(Boolean);
  if(invalid){status(invalid);return;}
  let doorHardware=[],rodItems=[],fittingItems=[],wardrobeDrawerItems=[],hingeItems=[],blankItems=[],topTrimItems=[],hookItems=[],supportItems=[],jointItems=[],footItems=[];
  try{
    if(state.items.some(it=>it.module_type==='blank')&&!globalThis.MF_BLANKS_NATIVE)throw Error('Обновите страницу: модуль заготовок не загружен.');
    doorHardware=globalThis.MF_BLANKS_NATIVE?.doorHardwareItems?.(state.items)||[];
    fittingItems=globalThis.MF_BLANKS_NATIVE?.fittingItems?.(state.items)||[];
    rodItems=globalThis.MF_BLANKS_NATIVE?.rodItems?.(state.items)||[];
    wardrobeDrawerItems=globalThis.MF_BLANKS_NATIVE?.drawerItems?.(state.items)||[];
    hingeItems=globalThis.MF_BLANKS_NATIVE?.hingeItems?.(state.items)||[];
    footItems=globalThis.MF_BLANKS_NATIVE?.footItems?.(state.items)||[];
    jointItems=globalThis.MF_BLANKS_NATIVE?.jointItems?.(state.items)||[];
    supportItems=globalThis.MF_BLANKS_NATIVE?.supportItems?.(state.items)||[];
    hookItems=globalThis.MF_BLANKS_NATIVE?.hookItems?.(state.items)||[];
    blankItems=globalThis.MF_BLANKS_NATIVE?.nativeItems(state.items,exportMaterialDescriptor,liraProfiles)||[];
    topTrimItems=globalThis.MF_BLANKS_NATIVE?.topTrimNativeItems?.(state,exportMaterialDescriptor)||[];
    blankItems.push(...topTrimItems);
  }catch(error){status('Экспорт не создан: '+error.message);return;}
  const bazisItems=state.items.filter(x=>x.bazis_file);
  if(!editable&&(doorHardware.some(h=>h.modus_pull)||blankItems.some(i=>i.blank?.kb_upper||i.blank?.modus_components))){
    status('Для ручек Modus выберите «БАЗИС .b3d». Присадку и пазы создаёт станция.');return;
  }
  const blumCases=state.items.filter(x=>x.blum_case);
  const racks=state.items.filter(x=>x.module_type==='modus_pa02');
  if(racks.length&&!editable){status('Для гардеробной PA 02 выберите «БАЗИС .b3d».');return;}
  const partitions=state.items.filter(x=>x.module_type==='modus_partition');
  const coupe=state.items.filter(x=>x.module_type==='modus_ms161');
  if(state.items.some(i=>i.assistant_carcass?.spec?.coupeMS161)){
    try{coupe.push(...globalThis.MF_MODUS_MS161.attachedKits(state.items));}
    catch(e){if(editable)throw e;status(e.message);return;}
  }
  if(!editable&&state.items.some(it=>it.blank_front_frame&&it.blank_front_frame!=='Z1')){
    status('Для рамок Modus выберите «БАЗИС .b3d». Петли и профили устанавливает станция.');return;
  }
  if((partitions.length||coupe.length)&&!editable){status('Для дверей Modus выберите «БАЗИС .b3d». Комплект собирается на станции.');return;}
  const missing=state.items.filter(x=>!x.blum_case&&!x.bazis_file&&x.module_type!=='blank'&&x.module_type!=='modus_ms161'&&x.module_type!=='modus_partition'&&x.module_type!=='modus_pa02');
  let socketItems=[];
  if(state.room?.features?.some(f=>f.kind==='socket')){
    try{
      if(!globalThis.MF_NATIVE_SOCKETS)throw Error('Обновите страницу для экспорта розеток.');
      socketItems=globalThis.MF_NATIVE_SOCKETS(state.room);
    }catch(error){if(editable)notice('Розетки не перенесены. '+error.message);else{status('Экспорт не создан: '+error.message);return;}}
  }
  if(!blumCases.length&&!bazisItems.length&&!blankItems.length&&!socketItems.length&&!coupe.length&&!partitions.length&&!racks.length){
    if(editable)throw Error('В текущем проекте нет элементов для БАЗИС.');
    alert('В проекте нет модулей из раздела «Мои БАЗИС». Для родной модели .b3d нужны исходные .fr3d.');
    status('Экспорт БАЗИС: нет родных модулей.');
    return;
  }
  if(!editable&&missing.length&&!confirm(
    'В проекте есть '+missing.length+' модулей без исходного .fr3d.\n\n'+
    'Они не смогут стать родными объектами БАЗИС и будут пропущены. Продолжить?'
  ))return;
  const payload={
    format:'martin-forest-bazis-native-v2',
    project_name:documentOptions?.name??($('project-name').value.trim()||'3D-проект'),
    project_note:String(state.production_note||'').trim(),
    technical_notes:[],
    exported_at:documentOptions?.exportedAt??new Date().toISOString(),
    room:{...state.room},
    facade_gap_mm:FACADE_GAP_MM,
    production_schema:1,
    // Additive preparation data. Existing native importer still owns source/target placement.
    kitchen_production:{native_accessories_supported:false,
      runs:globalThis.MF_FURNITURE_CORE.kitchenRuns(state.items,state.room,id=>materials.get(String(id))).map(r=>({...r,parts:r.parts.filter(p=>p.role!=='plinth')}))},
    skipped_non_bazis:missing.map(x=>({name:x.name,module_type:x.module_type})),
    items:bazisItems.map((it,index)=>{
      const src=templateFor(it),p=src?.production||null;
      const legs=p?globalThis.MF_FURNITURE_CORE.kitchenLegs(it):null;
      const nativeDefault=p?.native_defaults||{width:src?.defaults.w,height:src?.defaults.h,depth:src?.defaults.d};
      return{
        index:index+1,
        bazis_id:it.bazis_id,
        source_file:it.bazis_file,
        source_sha256:it.bazis_sha256,
        source_default:src?nativeDefault:null,
        elastic_resize:Boolean(it.bazis_resize),
        // Legacy native elastic resize has no separate leg-height channel. Keep its donor base
        // so changing legs cannot stretch the exported carcass; full kitchen parameters follow below.
        target:{width:it.width,height:p?globalThis.MF_FURNITURE_CORE.heights(it).body_height+p.base_height:it.height,depth:it.depth},
        position:{x:it.x,y:globalThis.MF_FURNITURE_CORE.elevation(it,state.room),z:it.z},
        rotation:it.rotation,
        name:it.name,
        ...(String(it.production_note||'').trim()?{production_note:String(it.production_note).trim()}:{}),
        technical_note:[globalThis.MF_PRODUCTION_NOTES?.moduleText?.({...it,production_note:''}),it.kitchenGolaReview?'Требуется Gola. Согласовать вырезы и длину профиля до изготовления.':'',it.kitchenVitrineHinge?'Комплектация витрины Z1: '+it.kitchenVitrineHinge.article+' + планка H0 '+it.kitchenVitrineHinge.plate+'. Сверить петли, планки и присадку с исходной витриной перед изготовлением.':''].filter(Boolean).join('\n'),
        appliance_details:it.appliance_details||null,
        body_variant_id:it.body_variant_id||null,
        front_variant_id:it.front_variant_id||null,
        material_assignments:{
          body:exportMaterialDescriptor(it.body_variant_id),
          front:exportMaterialDescriptor(it.front_variant_id),
          hdf:exportMaterialDescriptor(it.back_variant_id)
        },
        construction:p?{
          key:p.key,
          ...(it.kitchenVitrineHinge?{requested_z1_hardware:{...it.kitchenVitrineHinge,requires_native_review:true}}:{}),
          constraints:p.constraints||null,
          corner:p.corner||null,tall:p.tall?{...p.tall,upper_shelf_count:globalThis.MF_FURNITURE_CORE.tallUpperShelves(it,p).length,
            upper_shelves:globalThis.MF_FURNITURE_CORE.tallUpperShelves(it,p),shelf_layout:it.upper_shelf_count==null?'native':'even'}:null,
          metal_drawers:p.metal_drawers?{system:p.metal_drawers.system,series:p.metal_drawers.series,manufacturer:p.metal_drawers.manufacturer,layout:p.metal_drawers.layout,opening:p.metal_drawers.opening,color:'white',length_mm:globalThis.MF_DRAWERS.railLengths(it).length===1?globalThis.MF_DRAWERS.railLengths(it)[0]:null,lengths_mm:globalThis.MF_DRAWERS.railLengths(it),drawers:globalThis.MF_DRAWERS.configuration(it).drawers.map(d=>({index:d.index,length_mm:d.kit.length_mm,height_mm:d.kit.height_mm,article:d.kit.article})),front_heights_mm:globalThis.MF_DRAWERS.frontHeights(it),native_front_heights_mm:p.metal_drawers.native_front_heights,nominal_tolerance_mm:.1}:null,
          open_tall:p.open_tall?{light_system:p.open_tall.light_system,lighting:p.open_tall.lighting,...globalThis.MF_OPEN_TALL.metrics(it)}:null,
          vitrine:p.vitrine?{...p.vitrine,...globalThis.MF_VITRINE.metrics(it)}:null,
          modern_cabinet:p.modern?{family:p.modern.family,back:p.modern.back,dryer:p.modern.dryer}:null,
          upper_variant:p.upper?{execution:p.upper.execution,filling:p.upper.filling,side:p.upper.side}:null,
          cargo:p.cargo?{brand:p.cargo.brand,execution:p.cargo.execution,kit:globalThis.MF_CARGO.kit(it)}:null,
          pullout_dryer:p.pullout_dryer?{brand:p.pullout_dryer.dryer_brand,kit:globalThis.MF_PULLOUT_DRYERS.kit(it)}:null,
          gola_variant:p.tall?.execution==='gola'?{execution:'gola',kind:'tall',profiles:globalThis.MF_FURNITURE_CORE.tallGolaProfiles(it)}:p.cargo?.execution==='gola'?{execution:'gola',kind:'cargo',profiles:globalThis.MF_CARGO.profiles(it)}:p.gola?.execution==='gola'?{execution:'gola',kind:p.gola.kind,source_warnings:p.gola.warnings,profiles:globalThis.MF_GOLA.profiles(it)}:null,
          wall_special:p.wall_special?{family:p.wall_special.family,opening:p.wall_special.opening,execution:p.wall_special.execution,light_system:p.wall_special.light_system,lighting:p.wall_special.lighting,native_dependency:p.wall_special.native_dependency}:null,
          native_adjustment:p.modern?globalThis.MF_MODERN_CABINETS.adjustment(it):p.wall_special?globalThis.MF_WALL_SPECIAL.adjustment(it):p.open_tall?globalThis.MF_OPEN_TALL.adjustment(it):p.cargo?globalThis.MF_CARGO.adjustment(it):p.gola?globalThis.MF_GOLA.adjustment(it):p.upper?globalThis.MF_UPPERS.adjustment(it):p.metal_drawers?globalThis.MF_DRAWERS.adjustment(it):p.vitrine?globalThis.MF_VITRINE.adjustment(it):globalThis.MF_FURNITURE_CORE.tallShelfAdjustment(it,p),facade:p.facade||null,
          parts:globalThis.MF_FURNITURE_CORE.productionParts(it,src,productionMaterialForBazis),
          back_variant_id:it.back_variant_id||null,part_materials:it.part_materials||{},
          carcass:p.carcass||null,
          back:p.back,
          shelves:globalThis.MF_FURNITURE_CORE.productionShelves(it,p).map(shelf=>({
            id:shelf.id,enabled:shelf.enabled!==false,offset_mm:shelf.offset_mm,thickness:shelf.thickness,
            width_clearance:shelf.width_clearance,depth_clearance:shelf.depth_clearance,
            source_component:shelf.source_component||null,material_variant_id:shelf.material_variant_id||null
          })),
          doors:p.doors||[],
          hardware:globalThis.MF_FURNITURE_CORE.productionHardware(it,p),
          base_height:Number.isFinite(it.base_height)?it.base_height:p.base_height,
          worktop_thickness:Number.isFinite(it.worktop_thickness)?it.worktop_thickness:p.worktop_thickness,
          handles:it.handles,
          native_base_height_mm:p.base_height,
          kitchen:globalThis.MF_FURNITURE_CORE.kitchenSettings(it),
          legs,...(legs?.length?{foot_side_mm:globalThis.MF_FURNITURE_CORE.KITCHEN_FOOT_SIDE_MM}:{})
        }:null
      };
    })
  };
  for(const [index,it] of bazisItems.entries()){
    const entry=payload.items[index],c=entry.construction;
    if(c?.kitchen&&c.base_height!==c.native_base_height_mm){
      const note='Опоры в проекте '+c.base_height+' мм. В исходном фрагменте '+c.native_base_height_mm+
        ' мм. В БАЗИСе подберите опоры и выставьте корпус на проектную отметку.';
      entry.technical_note=[entry.technical_note,note].filter(Boolean).join(' ');
    }
    if(!it.kitchenFilling&&!it.kitchenBackMount)continue;
    const message=globalThis.MF_KITCHEN_FILLINGS.adjustmentNote(it);if(!message)continue;
    if(it.kitchenFilling)c.kitchen_filling=structuredClone(it.kitchenFilling);
    const mount=it.kitchenFilling?.backMount??it.kitchenBackMount;
    if(mount)c.back={type:mount.kind,thickness:3,...mount};
    c.adjusted_panels=globalThis.MF_FURNITURE_CORE.productionParts(it,templateFor(it)).filter(p=>p.role==='body'||p.role==='shelf'||p.key==='back'||p.key==='back-1'||p.fitting_depth_mm).map(p=>({key:p.key,name:p.name,size:p.size,position:p.position,machining:p.panel_machining||[]}));
    c.native_adjustment={...c.native_adjustment,requires_manual_native_adjustment:true,note:[c.native_adjustment?.note,message].filter(Boolean).join(' ')};
    entry.technical_note=[entry.technical_note,message].filter(Boolean).join(' ');
  }
  for(const item of blankItems){item.production_note=String(item.production_note||'').trim();if(!item.production_note)delete item.production_note;item.index=payload.items.length+1;payload.items.push(item);}
  if(blankItems.length){payload.minimum_importer='9.9.9';payload.format='martin-forest-bazis-native-v3';}
  if(payload.items.some(it=>it.construction?.modern_cabinet)){payload.minimum_importer='9.9.13';payload.format='martin-forest-bazis-native-v3';payload.technical_notes.push('НОВЫЕ КОРПУСА: импортёр 9.9.13; исходники из пакета новых модулей. '+payload.items.filter(it=>it.construction?.modern_cabinet).map(it=>it.name+': '+it.construction.native_adjustment.note).join('\n'));}
  const wallSources=payload.items.filter(it=>it.construction?.wall_special);
  if(!payload.items.some(it=>it.construction?.modern_cabinet)&&wallSources.some(it=>it.elastic_resize)){
    payload.minimum_importer='9.9.12';payload.format='martin-forest-bazis-native-v3';
  }
  if(wallSources.length)payload.technical_notes.push(wallSources.map(it=>it.name+': '+it.construction.native_adjustment.note).join('\n'));
  payload.wall_finishes=globalThis.MF_WALL_FINISHES?.schedule(state)||{panels:[],lights:[]};
  const finishNote=globalThis.MF_WALL_FINISHES?.text(state);if(finishNote)payload.technical_notes.push(finishNote);
  const plinthItems=globalThis.MF_ACCESSORIES?.nativeItems(state,id=>materials.get(String(id)))||[];
  for(const item of plinthItems){if(item.production_note)item.technical_note=item.production_note;delete item.production_note;item.index=payload.items.length+1;payload.items.push(item);}
  payload.kitchen_production.native_plinths_included=plinthItems.length;
  for(const item of wallPanelItems){if(item.production_note)item.technical_note=item.production_note;delete item.production_note;item.index=payload.items.length+1;payload.items.push(item);}
  payload.kitchen_production.native_wall_panels_included=wallPanelItems.length;
  const counter=globalThis.MF_COUNTERTOPS;
  const countertops=counter?.nativeItems(payload.kitchen_production.runs)||[];
  for(const item of countertops){if(item.production_note)item.technical_note=item.production_note;delete item.production_note;item.index=payload.items.length+1;payload.items.push(item);}
  const pendingCountertops=counter?.assemblies(payload.kitchen_production.runs).filter(a=>!a.native_supported)||[];
  payload.kitchen_production.native_countertops_included=countertops.length;
  if(state.items.some(it=>it.worktop_fixture)){
    if(!globalThis.MF_FIXTURE_SCHEDULE)throw Error('Не загружена проверка врезок. Обновите конструктор.');
    const fixtures=globalThis.MF_FIXTURE_SCHEDULE(state.items,state.room,payload.kitchen_production.runs);
    payload.kitchen_production.fixture_schedule=fixtures;
    payload.technical_notes.push(...fixtures.map(f=>f.note));
  }
  const trials=new Map();
  for(const item of state.items){
    const c=item.assistant_carcass;
    if(c?.spec?.kitchenSample)trials.set(c.group_id,c);
  }
  if(trials.size){
    const reasons={'drawer-doors':'петли, опорная полка, направляющие','pantry':'ход ящиков, проставка, петли','microwave':'ниша Bosch BFL524MS0, вентиляция, крепление и нагрузка'};
    payload.kitchen_production.workshop_trials=Array.from(trials.values(),c=>({group_id:c.group_id,variant:c.spec.kitchenSample,approved:false}));
    for(const c of trials.values())payload.technical_notes.push('ОБРАЗЕЦ · '+c.name+' · До запуска в производство нужна проверка в БАЗИС и пробная сборка. Проверить '+reasons[c.spec.kitchenSample]+'.');
  }
  payload.kitchen_production.countertops_requiring_adjustment=pendingCountertops;
  if(pendingCountertops.length)payload.technical_notes.push("СТОЛЕШНИЦЫ ДЛЯ ДОРАБОТКИ В БАЗИС (исходный блок не импортирован автоматически):\n"+pendingCountertops.map(a=>a.label+' · '+a.target.width+' × '+a.target.depth+' × '+a.target.height+' мм. '+a.native_notes.join(' ')).join('\n'));
  for(const item of socketItems){item.index=payload.items.length+1;payload.items.push(item);}
  if(socketItems.length){
    payload.format='martin-forest-bazis-native-v3';
    payload.minimum_importer='9.9.15';
  }
  for(const item of hookItems){item.index=payload.items.length+1;payload.items.push(item);}
  if(hookItems.length){payload.format='martin-forest-bazis-native-v3';payload.minimum_importer='9.9.16';}
  for(const item of supportItems){item.index=payload.items.length+1;payload.items.push(item);}
  if(supportItems.length){payload.format='martin-forest-bazis-native-v3';payload.minimum_importer='9.9.17';}
  const customShelves=blankItems.some(item=>item.glass_shelf)||supportItems.some(item=>item.article!=='95388');
  if(customShelves)payload.minimum_importer='9.9.18';
  for(const item of jointItems){item.index=payload.items.length+1;payload.items.push(item);}
  if(jointItems.length){
    const vertical=jointItems.some(it=>it.joint_roll_deg);
    payload.format=vertical?'martin-forest-bazis-native-v4':'martin-forest-bazis-native-v3';
    payload.minimum_importer=vertical?'9.9.20':'9.9.19';
  }
  if(supportItems.some(item=>item.support_mount_face==='bottom')){
    payload.format='martin-forest-bazis-native-v5';
    payload.minimum_importer='9.9.22';
  }
  if(footItems.length){
    for(const foot of footItems){foot.index=payload.items.length+1;payload.items.push(foot);}
    payload.format='martin-forest-bazis-native-v6';payload.minimum_importer='9.9.23';
    if(footItems.some(it=>it.article!=='118779')){payload.format='martin-forest-bazis-native-v7';payload.minimum_importer='9.9.24';}
    if(footItems.some(it=>it.decorative_support)){payload.format='martin-forest-bazis-native-v8';payload.minimum_importer='9.9.25';}
  }
  if(jointItems.some(it=>it.joint_back_face)){payload.format='martin-forest-bazis-native-v9';payload.minimum_importer='9.9.26';}
  if(hingeItems.length||blankItems.some(it=>it.blank?.axis==='front')){
    for(const item of hingeItems){item.index=payload.items.length+1;payload.items.push(item);}
    payload.format='martin-forest-bazis-native-v10';payload.minimum_importer='9.9.27';
  }
  if(wardrobeDrawerItems.length){
    for(const item of wardrobeDrawerItems){item.index=payload.items.length+1;payload.items.push(item);}
    payload.format='martin-forest-bazis-native-v11';
    const updatedFittings=wardrobeDrawerItems.some(it=>it.aks_kind==='spacer')||jointItems.some(it=>it.source_file.startsWith('MF_confirmat_7x50_side_'));
    payload.minimum_importer=updatedFittings?'9.9.30':
      blankItems.some(it=>it.blank?.axis==='front'&&!Number.isInteger(it.blank.length))?'9.9.29':'9.9.28';
  }
  if(wardrobeDrawerItems.some(it=>it.source_file.includes('_shared'))||jointItems.some(it=>it.joint_back_face&&it.joint_part==='confirmat'))payload.minimum_importer='9.9.31';
  for(const row of liraProfiles){row.index=payload.items.length+1;payload.items.push(row);}
  for(const row of fittingItems){row.index=payload.items.length+1;payload.items.push(row);}
  if(rodItems.length){
    for(const rod of rodItems){rod.index=payload.items.length+1;payload.items.push(rod);}
    payload.format='martin-forest-bazis-native-v12';payload.minimum_importer='9.9.32';
  }
  const dividedDoors=state.items.some(i=>i.assistant_carcass?.spec?.front?.division);
  if(doorHardware.length||dividedDoors){
    for(const item of doorHardware){item.index=payload.items.length+1;payload.items.push(item);}
    payload.format='martin-forest-bazis-native-v13';payload.minimum_importer='9.9.34';
  }
  if(state.items.some(i=>i.blank_binding?.gola_flush)){
    payload.format='martin-forest-bazis-native-v14';payload.minimum_importer='9.9.35';
  }
  if(state.items.some(it=>it.assistant_carcass||it.blank_edge_pull)){
    globalThis.MF_BLANKS_NATIVE.assignCabinetBlocks(payload.items,state.items);
    payload.format='martin-forest-bazis-native-v15';payload.minimum_importer='9.9.36';
  }
  if(payload.items.some(it=>it.blank?.machining?.length)){
    payload.format='martin-forest-bazis-native-v16';
    payload.minimum_importer=state.items.some(it=>it.assistant_carcass?.spec.backMount?.layout)?'9.9.38':'9.9.37';
  }
  if(blankItems.some(it=>it.blank?.edge_grip)){
    payload.format='martin-forest-bazis-native-v17';payload.minimum_importer='9.9.38';
  }
  if(hingeItems.some(item=>item.article!=='112595')){
    payload.format='martin-forest-bazis-native-v18';payload.minimum_importer='9.9.39';
  }
  if(payload.items.some(it=>it.aks_kind==='concealed')){
    payload.format='martin-forest-bazis-native-v19';payload.minimum_importer='9.9.40';
  }
  if(hingeItems.some(it=>it.push_install||['112706','122555','122556','122557'].includes(it.article))){
    payload.format='martin-forest-bazis-native-v20';payload.minimum_importer='9.9.41';
  }
  if(payload.items.some(it=>it.wardrobe_trim||it.cabinet_block?.module_key)){
    payload.format='martin-forest-bazis-native-v21';
    payload.minimum_importer=payload.items.some(it=>it.wardrobe_trim)?'9.9.44':'9.9.42';
  }
  if(payload.items.some(it=>it.wardrobe_z1_front||it.wardrobe_blum_part)){
    payload.format='martin-forest-bazis-native-v23';
    payload.minimum_importer=payload.items.some(it=>it.wardrobe_z1_front)?'9.9.48':'9.9.47';
  }
  if(liraProfiles.length){
    payload.format='martin-forest-bazis-native-v24';
    payload.minimum_importer=liraProfiles.some(row=>row.light_system==='lira-17.5x6.5')?'9.9.50':'9.9.49';
  }
  if(payload.items.some(row=>row.wardrobe_catalogue_pull))payload.minimum_importer='9.9.51';
  if(fittingItems.length)payload.minimum_importer='9.9.52';
  if(countertops.some(p=>p.rectangular_worktop))payload.minimum_importer='9.9.53';
  if(payload.items.some(it=>it.mitre_end||it.blank?.corner_step))payload.minimum_importer='9.9.54';
  if(hingeItems.some(it=>it.blind_hinge))payload.minimum_importer='9.9.55';
  if(blankItems.some(it=>it.blank?.full_perimeter))payload.minimum_importer='9.9.56';
  if(blankItems.some(it=>it.blank?.axis==='side'&&/:corner-strip-edge-face$/.test(it.blank_item_id)&&!Number.isInteger(it.blank.width)))payload.minimum_importer='9.9.57';
  if(blankItems.some(it=>it.blank?.spacer_cuts?.some(cut=>cut.length===3)))payload.minimum_importer='9.9.59';
  if(fittingItems.some(it=>it.cargo_opening_mm))payload.minimum_importer='9.9.61';
  const layout=globalThis.MF_FURNITURE_CORE.assemblyModuleLayout(state.items,
    {byPosition:!documentOptions?.legacyModuleOrder});
  const modules=new Map(layout.map(({id,name,width},index)=>[id,{number:index+1,name,width,count:0}]));
  const drawingItems=new Map();
  const drawingOrder=[...state.items.filter(it=>!it.kitchen_trim),...state.items.filter(it=>it.kitchen_trim)];
  const trimOwners=new Set(state.items.flatMap(it=>it.kitchen_trim?[it.kitchen_trim.cabinet_id]:[]));
  for(const item of drawingOrder){
    const carcass=item.assistant_carcass,id=carcass?.group_id||item.kitchen_trim?.cabinet_id||item.item_id;
    const mod=modules.get(id);
    if(item.module_type!=='blank'&&trimOwners.has(id))mod.count=(globalThis.MF_FURNITURE_CORE.productionParts(item,templateFor(item))||[]).filter(p=>p.type==='panel').length;
    drawingItems.set(item.item_id,{number:mod.number,name:mod.name,width:mod.width,
      part:item.module_type==='blank'?++mod.count:null,item:item.item_id});
  }
  const projectItems=new Map(state.items.map(it=>[it.item_id,it]));
  for(const [index,row] of payload.items.entries()){
    const source=drawingItems.get(bazisItems[index]?.item_id||row.blank_item_id||
      row.host_blank_id||row.joined_panel_id||row.shelf_blank_id);
    if(source)row.assembly_module={...source,part:row.blank_item_id?source.part:null};
    if(source&&bazisItems[index]&&!row.cabinet_block&&modules.size>1){
      row.cabinet_block={id:bazisItems[index].item_id,name:source.name,part_name:row.name||source.name};
    }
    if(source&&row.sink_parts){
      row.assembly_module.sink_parts={};
      for(const [key,id] of Object.entries(row.sink_parts)){
        const part=drawingItems.get(id);
        if(!part?.part||part.number!==source.number)throw Error('Проверьте детали LEGRABOX под мойку в инструкции.');
        row.assembly_module.sink_parts[key]=part.part;
      }
    }else if(source&&row.metal_drawer_materials){
      // A single native kit replaces two separately numbered drawing panels.
      const rear=drawingItems.get(row.blank_item_id.replace(/-bottom$/,'-rear'));
      if(!rear||rear.number!==source.number||!rear.part||rear.part===source.part)
        throw Error('Проверьте дно и заднюю стенку шуфляды «'+row.name+'» в инструкции.');
      row.assembly_module.rear_part=rear.part;
      if(row.source_file?.startsWith('MF125_mb-')){
        const front=drawingItems.get(row.blank_item_id.replace(/-bottom$/,'-front'));
        if(!front||front.number!==source.number||!front.part||[source.part,rear.part].includes(front.part))
          throw Error('Проверьте переднюю панель METABOX в инструкции.');
        row.assembly_module.front_part=front.part;
      }
    }
    const item=projectItems.get(source?.item);
    const edging=item?.edging??item?.assistant_carcass?.spec?.edging;
    if(edging&&(row.construction||row.blank?.edge_code?.includes('1')||row.wardrobe_trim))
      row.edging={...edging};
  }
  // These boards are the shared section of the drawings (kitchen_geometry).
  // part and rear_part are cabinet slots, not the finished ArtPos: the
  // importer counts physical boards after unfolding each native fragment.
  // A joined plinth has no cabinet owner even though its board ID belongs to one run member.
  const joined=payload.items.filter(row=>{
    const board=projectItems.get(row.blank_item_id);
    return new Set(board?.blank_plinth_run||[]).size>1;
  });
  const special=[...new Set([...joined,...plinthItems,...countertops])];
  let sharedNumber=modules.size,plinthNumber=0,worktopNumber=0;
  for(const row of special){
    const countertop=countertops.includes(row), display=countertop?'СТ'+(++worktopNumber):'Ц'+(++plinthNumber);
    const name=countertop?'Общая столешница':'Общий цоколь';
    const ids=row.construction?.countertop?.parts||row.construction?.parts?.map(p=>p.part_id);
    const id=row.blank_item_id||(ids?.length===1?ids[0]:null);
    row.assembly_module={number:++sharedNumber,name,part:1,item:id?.length<=250?id:null,display_mark:display};
    row.cabinet_block={id:'shared:'+display,name,part_name:row.name||name};
  }
  for(const row of counter?.nativeEuroHoles?.(countertops)||[]){
    row.index=payload.items.length+1;
    payload.items.push(row);
  }
  const euroJoints=counter?.assemblies(payload.kitchen_production.runs).filter(a=>a.native_supported).reduce((s,a)=>s+a.euro_joint_count,0)||0;
  if(euroJoints)payload.technical_notes.push('Еврозапил · '+euroJoints+' стык(а). Стяжка AKS 13267, 100 мм · '+(2*euroJoints)+' шт. Снизу на каждую стяжку два отверстия Ø35 × 20 мм и соединительный паз 8 × 20 мм.');
  const shared=[...topTrimItems,...wallPanelItems];
  let sharedSlot=1;
  for(const row of shared){
    const ids=row.construction?.parts?.map(p=>p.part_id);
    const count=ids?.length||1;
    const id=row.blank_item_id||(ids?.length===1?ids[0]:null);
    row.assembly_module={number:modules.size+1,name:'Дополнительные детали',
      part:sharedSlot,item:id?.length<=250?id:null};
    sharedSlot+=count;
  }
  // Prevent an ERP pass from merging or renumbering equal parts.
  payload.hierarchical_positions=false;
  if(payload.items.some(row=>row.edging))payload.minimum_importer='9.9.62';
  if(payload.items.some(row=>row.blank?.cornice_mitre||/^kitchen-fascia-\d+$/.test(row.blank_item_id)))payload.minimum_importer='9.9.63';
  if(payload.items.some(row=>/:kitchen-toe$/.test(row.blank_item_id)||
   /^kitchen-fascia-\d+$/.test(row.blank_item_id)&&row.blank?.width>1200))payload.minimum_importer='9.9.64';
  if(payload.items.some(row=>row.wardrobe_z1_front&&row.assembly_module))payload.minimum_importer='9.9.65';
  if(hingeItems.some(row=>row.kitchen_loft_hardware))payload.minimum_importer='9.9.67';
  if(blankItems.some(row=>row.metal_drawer_materials))payload.minimum_importer='9.9.69';
  if(fittingItems.some(row=>row.dryer_holes))payload.minimum_importer='9.9.70';
  const pullouts=fittingItems.some(row=>row.kitchen_opening_mm!=null)||blankItems.some(row=>row.runner_article);
  if(pullouts)payload.minimum_importer='9.9.71';
  if(payload.items.some(row=>row.construction?.foot_side_mm!=null))payload.minimum_importer='9.9.72';
  if(fittingItems.some(row=>row.wardrobe_fitting?.startsWith('kitchen-dryer-')))payload.minimum_importer='9.9.73';
  if(fittingItems.some(row=>row.fitting_id==='cabinet-hanger'))payload.minimum_importer='9.9.74';
  if(blankItems.some(row=>row.blank?.axis==='side'&&/:corner-strip-edge-(?:body|end)$/.test(row.blank_item_id)&&
    !Number.isInteger(row.blank.length)))payload.minimum_importer='9.9.75';
  if(fittingItems.some(row=>row.hanger_rail))payload.minimum_importer='9.9.76';
  if(blankItems.some(row=>row.runner_article==='750.5501S'))payload.minimum_importer='9.9.77';
  if(blankItems.some(row=>row.hidden_drawer))payload.minimum_importer='9.9.78';
  if(modules.size>1||shared.length||special.length||payload.items.some(row=>row.sink_kit||row.fitting_id==='magic-corner'||row.assembly_module?.rear_part||row.blind_hinge&&row.article==='79B9550'))payload.minimum_importer='9.9.86';
  if(payload.items.some(row=>row.blank?.edge_material||Object.values(row.material_assignments??{}).some(m=>m?.auto_edges&&Object.keys(m.auto_edges).length)||
    row.wardrobe_trim?.panels?.some(p=>p.material?.auto_edges)||row.blank_item_id?.endsWith(':back-right')))payload.minimum_importer='9.9.87';
  if(payload.items.some(row=>row.blank?.front_material||row.hinge_variant==='79T8500'||
    row.kitchen_loft_hardware&&row.joined_panel_id?.includes(':mezz-door-')))payload.minimum_importer='9.9.88';
  if(payload.items.some(row=>row.blank&&!Number.isInteger(row.blank.length)&&
      /:(?:plinth|basket-face-[1-3]|dishwasher-face|fridge-(?:lower|upper)|corner-blind|corner-filler|tall-cargo-face|door-(?:lower|upper)-(?:left|right))$/.test(row.blank_item_id)||
      row.construction?.key==='countertop'&&row.target&&(!Number.isInteger(row.target.depth)||!Number.isInteger(row.target.width))))
    payload.minimum_importer='9.9.89';
  if(payload.items.some(row=>row.blank?.size_step_mm===.5))payload.minimum_importer='9.9.90';
  if(payload.items.some(row=>row.blank?.edge_code?.includes('1')||row.wardrobe_trim||row.construction?.parts?.length))
    payload.minimum_importer='9.9.91';
  if(state.items.some(it=>it.blank_vent)){
    const problem=globalThis.MF_BLANKS_NATIVE?.routeIssue?.(state.items,state.room);
    if(problem)throw Error(problem);
    payload.minimum_importer='9.9.92';
  }
  if(payload.items.some(row=>row.blank?.axis==='front'&&row.blank.length<100&&
      /:(?:oven-fixed|drawer-0-0-face)$/.test(row.blank_item_id)))payload.minimum_importer='9.9.93';
  if(payload.items.some(row=>row.modus_install||row.blank?.edge_grip?.install))payload.minimum_importer='9.9.94';
  if(payload.items.some(row=>row.joint_part==='magnet'))payload.minimum_importer='9.9.95';
  if(payload.items.some(row=>row.blank?.ceiling_step))payload.minimum_importer='9.9.100';
  if(editable){
    for(const item of pendingCountertops)notice('Без столешницы «'+item.label+'». '+(item.native_notes||[]).join(' '));
    for(const item of missing)notice('Нет фрагмента для «'+item.name+'».');
    for(const item of state.items.filter(i=>i.draft_execution))notice('Эскиз «'+item.name+'». Исполнение требует доработки.');
    if(partitions.length)payload.minimum_importer=partitions.some(it=>!['TS2','TS3','TSL'].includes(it.modus_partition.system))?'9.9.97':'9.9.96';
    if(racks.length)payload.minimum_importer=racks.some(i=>i.modus_pa02.rows.some(r=>r.some(b=>b.fill?.length)))?'9.9.99':'9.9.98';
    for(const it of racks)payload.items.push({...globalThis.MF_PA02.paNative(it),index:payload.items.length+1});
    for(const it of partitions){
      const kit=globalThis.MF_MODUS_PARTITION.partitionNative(it);
      payload.items.push({...kit,index:payload.items.length+1});
    }
    for(const it of coupe){
      const kit=globalThis.MF_MODUS_MS161.msNative(it);
      if(it.host_blank_id){
        const host=payload.items.find(row=>row.blank_item_id===it.host_blank_id&&row.blank);
        if(!host?.cabinet_block?.id)throw Error('Для купе Modus требуется крыша в составе шкафа.');
        kit.host_blank_id=it.host_blank_id;
        kit.elevation_mm=it.elevation_mm;
      }
      payload.items.push({...kit,index:payload.items.length+1});
    }
    payload.editable_b3d=true;
    payload.b3d_warnings=notices;
  }
  if(payload.items.some(row=>row.blank?.edge_materials||row.blank?.grain_axis))payload.minimum_importer='9.9.101';
  if(payload.items.some(row=>row.blank?.thickness===16&&/:drawer-\d+-\d+-(?:side-left|side-right|front)$/.test(row.blank_item_id)||
    row.blank?.thickness===4&&/:drawer-\d+-\d+-bottom$/.test(row.blank_item_id)))payload.minimum_importer='9.9.102';
  if(payload.items.some(row=>row.blank?.openings))payload.minimum_importer='9.9.104';
  if(payload.items.some(row=>row.kitchen_loft_hardware==='hk-top'))payload.minimum_importer='9.9.115';
  if(payload.items.some(row=>row.kitchen_loft_hardware==='hf-top'))payload.minimum_importer='9.9.118';
  if(payload.items.some(row=>row.kitchen_loft_hardware==='single-top'))payload.minimum_importer='9.9.119';
  for(const it of state.items){
    const meta=it.assistant_carcass,kit=meta?.spec?.kitchenSingle;
    if(kit?.family!=='HKi'||it.item_id!==meta.group_id+':door-left')continue;
    const dest=payload.items.find(row=>row.blank_item_id===it.item_id);
    if(!dest)throw Error('Для HKi нужен фасад в той же выгрузке, что и корпус.');
    dest.blum_hki={...kit};
  }
  if(payload.items.some(row=>row.blum_hki||row.hf_generated||row.kitchen_loft_hardware==='compact'))payload.minimum_importer='9.9.120';
  if(payload.items.some(row=>row.blum_board||row.blum_rail))payload.minimum_importer='9.9.122';
  if(payload.items.some(row=>row.source_file?.startsWith('MF123_')))payload.minimum_importer='9.9.123';
  if(payload.items.some(row=>row.source_file?.startsWith('MF125_mb-')))payload.minimum_importer='9.9.125';
  if(payload.items.some(row=>row.source_file?.startsWith('MF127_')))payload.minimum_importer='9.9.127';
  if(payload.items.some(row=>row.source_file?.startsWith('MF128_')))payload.minimum_importer='9.9.128';
  if(payload.items.some(row=>row.source_file?.startsWith('MF129_')))payload.minimum_importer='9.9.129';
  if(payload.items.some(row=>row.source_file?.startsWith('MF130_')))payload.minimum_importer='9.9.130';
  if(payload.items.some(row=>row.source_file?.startsWith('MF131_')))payload.minimum_importer='9.9.131';
  if(payload.items.some(row=>row.source_file?.startsWith('MF132_')))payload.minimum_importer='9.9.132';
  if(payload.items.some(row=>row.source_file?.startsWith('MF135_')))payload.minimum_importer='9.9.135';
  if(payload.items.some(row=>row.source_file?.startsWith('MF136_')))payload.minimum_importer='9.9.136';
  if(blumCases.length){
    try{
      for(const it of blumCases){
        const msg=globalThis.MF_BLUM_CASE.caseError(it,state.items,state.room);
        if(msg)throw Error(it.name+' · '+msg);
        const rows=globalThis.MF_BLUM_CASE.caseNative(it,exportMaterialDescriptor,modules.get(it.item_id).number);
        for(const row of rows)payload.items.push({...row,index:payload.items.length+1});
      }
    }catch(error){if(editable||documentOptions)throw error;status('БАЗИС · '+error.message);return;}
    payload.minimum_importer='9.9.140';
    if(payload.format!=='martin-forest-bazis-native-v24')payload.format='martin-forest-bazis-native-v23';
  }
  const wardrobeIds=state.items.filter(it=>{
    const s=it.assistant_carcass?.spec;
    return ['divided','shelves'].includes(s?.recipe)&&!s.kitchenModel&&!s.dresser&&!s.desk;
  }).map(it=>it.assistant_carcass.group_id).filter(Boolean);
  if(wardrobeIds.length)payload.wardrobe_ids=[...new Set(wardrobeIds)];
  const outgoing=selection?.prepare?selection.prepare(payload):payload;
  const json=JSON.stringify(outgoing,null,2);
  if(documentOptions)return json;
  if(pendingCountertops.length&&!window.confirm('В БАЗИС не попадут следующие столешницы.\n'+
    pendingCountertops.map(a=>a.label+' · '+a.target.width+' × '+a.target.depth+' мм. '+a.native_notes.join(' ')).join('\n')+
    '\nВыгрузить остальные детали?'))return;
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  const href=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=href;
  a.download=exportSafeName(($('project-name').value.trim()||'Martin_Forest_Project')+(selection?.suffix||''))+'.mf-bazis.json';
  a.style.display='none';document.body.append(a);a.click();a.remove();
  selection?.downloaded?.();
  if(globalThis.MF_ACTIVITY&&project?.project_id)globalThis.MF_ACTIVITY.bazis(project.project_id);
  setTimeout(()=>URL.revokeObjectURL(href),3000);
  if(selection?.panelMessage){status(selection.panelMessage);return;}
  const adjusted=payload.items.filter(x=>x.construction?.native_adjustment);
  const guidance=[];
  if(reviewNote)guidance.push(reviewNote);
  if(payload.minimum_importer==='9.9.125')guidance.push('Внутренний METABOX · станция Martin Forest 9.9.125 или новее. Передняя панель из ЛДСП 16 мм, размер с кромкой. Проверьте пробный ящик.');
  else if(payload.minimum_importer==='9.9.123')guidance.push('TANDEMBOX / LEGRABOX / METABOX · станция Martin Forest 9.9.123 или новее. Проверьте пробный ящик до запуска в серию.');
  else if(payload.minimum_importer==='9.9.122')guidance.push('MOVENTO / TANDEM · станция Martin Forest 9.9.122 или новее. Для новых комплектов проверьте пробный ящик до запуска в серию.');
  else if(payload.minimum_importer==='9.9.119')guidance.push('Blum HS / HL top · используйте станцию Martin Forest 9.9.119 с монтажными файлами.');
  else if(payload.minimum_importer==='9.9.118')guidance.push('Blum HF top · используйте станцию Martin Forest 9.9.118 с монтажными файлами.');
  else if(payload.minimum_importer==='9.9.115')guidance.push('Откройте через станцию Martin Forest 9.9.115 с монтажными файлами HK top.');
  else if(payload.minimum_importer)guidance.push('Для этого файла нужен импортёр БАЗИС '+payload.minimum_importer+' или новее. Скачать его можно в разделе «Инструменты производства».');
  if(hingeItems.some(it=>it.wardrobe_blum_part))guidance.push('Петли Blum и ответные планки выгружены отдельными деталями. Скачайте актуальный комплект фрагментов в «Инструментах производства».');
  if(hingeItems.some(it=>it.push_install))guidance.push('Типоны AKS и присадка включены в экспорт.');
  if(hingeItems.some(it=>it.kitchen_loft_hardware==='hk-top'))guidance.push('Blum AVENTOS HK top · комплект для станции 9.9.115.');
  if(hingeItems.some(it=>it.kitchen_loft_hardware&&!['hk-top','hf-top','single-top','compact'].includes(it.kitchen_loft_hardware)))guidance.push('Для антресолей нужны отдельные фрагменты петель PRIME 112602 и газлифтов AKS из библиотеки БАЗИС.');
  if(doorHardware.length)guidance.push('Ручки и профили: '+doorHardware.length+' шт.');
  if(liraProfiles.length)guidance.push('Профили LIRA · '+liraProfiles.length+' отр. Фрагменты входят в комплект AKS.');
  if(fittingItems.some(row=>row.fitting_id==='magic-corner'))guidance.push('Для магического угла выберите папку с фрагментами FOCUS и ICON от AKS.');
  if(fittingItems.some(row=>row.fitting_id==='cabinet-hanger'))guidance.push('Для навесов укажите папку «Навесы и шины AKS».');
  if(fittingItems.some(row=>row.dryer_holes))guidance.push('Для сушек выберите папку с исходными FR3D верхнего монтажа.');
  if(pullouts)guidance.push('Для фурнитуры выберите общую папку с исходными FR3D из «ИИ» и «Направляющие».');
  if(fittingItems.some(row=>row.article==='36027'))guidance.push('NORWIG 36027 · выставьте задние стабилизаторы по шагу 7 инструкции AKS в проём 114 мм.');
  if(fittingItems.length)guidance.push('Механизмов наполнения AKS: '+fittingItems.length+'.');
  if(rodItems.length)guidance.push('Штанг с держателями: '+rodItems.length+'.');
  if(wardrobeDrawerItems.length)guidance.push('Шуфляды AKS экспортированы с родным крепежом.');
  else if(jointItems.length)guidance.push('Крепёж корпуса: '+jointItems.length+' шт.');
  if(hingeItems.some(it=>it.push_install)||doorHardware.length||wardrobeDrawerItems.length||rodItems.length)guidance.push('Фрагменты AKS доступны в комплекте в «Инструментах производства».');
  if(blankItems.length)guidance.push('Для деталей корпуса нужны исходные заготовки.');
  if(pendingCountertops.length)guidance.push('Столешницы для доработки в БАЗИС: '+pendingCountertops.length+'. Размеры и указания есть в файле.');
  if(adjusted.length)guidance.push('У '+adjusted.length+' модулей проверьте настройки в БАЗИС по указаниям файла.');
  const blocks=new Set(payload.items.map(row=>row.cabinet_block?.id).filter(Boolean));
  const assemblies=new Map(state.items.filter(row=>row.assistant_carcass).map(row=>[row.assistant_carcass.group_id,row.assistant_carcass.spec]));
  const wardrobes=[...blocks].filter(id=>{
    const spec=assemblies.get(id);
    return spec&&!spec.kitchenModel&&!spec.dresser&&!spec.desk;
  }).length;
  const counts=[
    ...(wardrobes?['Шкафов '+wardrobes]:[]),
    ...(blocks.size>wardrobes?['Других сборок '+(blocks.size-wardrobes)]:[]),
    ...(bazisItems.length?['Модулей из фрагментов '+bazisItems.length]:[]),
    'Позиций в файле '+payload.items.length
  ];
  const contents=[
    ['полкодержателей',supportItems.length],['крючков',hookItems.length],
    ['блоков розеток',socketItems.length],['деталей корпуса',blankItems.length],['угловых шкафов Blum',blumCases.length],
    ['столешниц',countertops.length],['цоколей',plinthItems.length],['участков скинали',wallPanelItems.length]
  ].filter(([,count])=>count).map(([label,count])=>label+': '+count);
  status(['Экспорт БАЗИС готов.',counts.join(' · ')+'.',...(contents.length?[contents.join(', ')+'.']:[]),...guidance].join(' '));
}
/* native-order:export-end */

async function toOrder({openAccount=false}={}){
  const orderError=globalThis.MF_PROJECT_SAFETY?.orderError();
  if(orderError)throw new Error(orderError);
  const briefError=globalThis.MF_PRODUCTION_NOTES?.validate(state);
  if(briefError)throw new Error(briefError);
  if(openAccount){
    await saveProject();
    location.assign('/account?project='+encodeURIComponent(project.project_id)+'#constructor-access');
    return;
  }
  if(state.items.some(it=>it.module_type==='blank')){
    await saveProject();
    const draft=await api('/3d-projects/'+project.project_id+'/hardware-draft','POST',{
      version:project.version,comment:globalThis.MF_PRODUCTION_NOTES?.userProjectText?.(state)||''
    });
    location.assign('/editor?order='+encodeURIComponent(draft.order_id));return;
  }
  for(const it of state.items)if(!it.body_variant_id||(!templateFor(it)?.production?.vitrine&&!templateFor(it)?.production?.open_tall&&!it.front_variant_id))throw new Error('Выберите материалы корпуса и фасадов для всех модулей.');
  for(const it of state.items)if(templateFor(it)?.production?.metal_drawers){
    for(const part of globalThis.MF_FURNITURE_CORE.productionParts(it,templateFor(it))){
      const m=materials.get(String(part.material.variant_id));
      if(!m||Number(m.thickness)!==part.thickness)throw new Error(it.name+': '+part.name+' — выберите материал '+part.thickness+' мм в карточке «Материалы для распила».');
    }
  }
  await saveProject();
  const projectBrief=globalThis.MF_PRODUCTION_NOTES?.userProjectText?.(state)||'';
  const orderComment=projectBrief;
  if(orderComment.length>4000)throw new Error('Задание превышает 4000 символов для комментария заказа. Сократите заметки перед передачей.');
  const source={project_id:project.project_id,version:project.version};
  const rows=allCutlist().filter(r=>r[7]?.optical_material!=='glass');
  const details=rows.map(r=>({
    detail_id:uid(),name:r[0],comments:'Из 3D-проекта '+$('project-name').value+
      (r[7]&&!r[7].material?.variant_id?' · Материал уточнить у менеджера'+(r[7].thickness?' · толщина '+r[7].thickness+' мм':''):''),
    length:String(mmNumber(r[1])),width:String(mmNumber(r[2])),qty:r[3],
    variant_id:r[7]?(r[7].material?.variant_id??null):(r[4]==='front'?r[5].front_variant_id:r[5].body_variant_id),
    supply_source:'company',rotation:false,grain:'unknown',route:'solid',packaging:false,edges:{}
  }));
  const rel=await api('/catalogue/releases');
  const o=await api('/orders','POST',{business_name:$('project-name').value.trim()||'3D-проект',preparation_mode:'self_prepared'});
  await api('/orders/'+o.order_id+'/revisions','POST',{
    constructor_source:source,parent_revision_id:null,catalogue_release_id:rel.active_release,reason:'Перенос из 3D-проекта',
    comment:orderComment,details
  },{'If-Match':String(o.optimistic_lock_version)});
  location.assign('/editor?order='+encodeURIComponent(o.order_id));
}

async function start(){
  try{
    user=document.currentScript?.initialAccount??await api('/auth/me');
    globalThis.MF_FAVOURITES_OWNER=user.user_id;
  }catch{
    let destination='/login';
    if(new URLSearchParams(location.search).has('quick')){
      const {readQuickIntake,quickIntakeQuery}=await import('/account/planner/quick-intake.mjs');
      const intake=readQuickIntake(location.search);
      if(intake)destination+='?'+quickIntakeQuery(intake);
    }
    location.assign(destination);return;
  }
  await globalThis.MF_I18N?.applyAccount(user);
  if(user.capabilities?.constructor_edit===false){closeConstructorAccess();return;}
  watchConstructorAccess();
  globalThis.MF_CONSTRUCTOR_ACCESS?.apply(user);
  syncB3dAccess(user);
  const core=globalThis.MF_FURNITURE_CORE;
  const boards=async()=>{
    try{
      const {fetchDrawerBoardDefaults}=globalThis.MF_DRAWER_BOARD_DEFAULTS??await import('/account/planner/drawer-board-defaults.mjs');
      await fetchDrawerBoardDefaults({request:api,cacheMaterial:m=>materials.set(String(m.variant_id),m)});
    }catch(error){console.warn('Автоподбор ЛДСП 16 мм: '+error.message);}
  };
  // A direct link needs one scene. Start its request as soon as the account
  // list confirms the ID, while material searches are still in flight.
  const requestedProject=new URLSearchParams(location.search).get('project');
  const linked=loadProjects().then(()=>{
    if(requestedProject&&projects.some(item=>item.project_id===requestedProject))
      return api('/3d-projects/'+requestedProject);
  });
  const [loaded]=await Promise.all([linked,boards(),
    ...[...new Set([...Object.values(core.DEFAULT_MATERIALS),core.DEFAULT_WORKTOP_ID])].map(material)]);
  bindCatalogueControls();
  renderModuleCatalogue();
  if(loaded)await openProject(requestedProject,loaded);
  else await newProject();
  document.body.dataset.appReady='true';
  if(!plannerRequested)document.body.dataset.ready='true';
  status('3D готов.');
  draw();
}

for(const id of['room-width','room-depth','room-height'])$(id).oninput=()=>{
  const key={'room-width':'width','room-depth':'depth','room-height':'height'}[id];
  state.room[key]=+$(id).value||state.room[key];
  updateAll();
};
for(const [id,key]of[['width','width'],['height','height'],['depth','depth'],['pos-x','x'],['pos-z','z']])$(id).oninput=()=>{
  const it=selected();
  if(it){
    const value=+$(id).value||0;
    if(key==='height')Object.assign(it,globalThis.MF_FURNITURE_CORE.dimensionPatch(it,{height:value},state.room));
    else it[key]=value;
    updateAll();
  }
};
for(const [id,key]of[['rotation','rotation'],['layout','layout'],['drawers','drawers'],['base','base'],['handles','handles']])$(id).onchange=()=>{
  const it=selected();
  if(it){
    it[key]=id==='rotation'||id==='drawers'?+$(id).value:$(id).value;
    updateAll();
  }
};

$('body-search').oninput=()=>searchMaterial($('body-search'),$('body-results'),'body');
$('front-search').oninput=()=>searchMaterial($('front-search'),$('front-results'),'front');
for(const kind of ['plinth','countertop','drawer','drawerback'])if($(kind+'-search'))$(kind+'-search').oninput=()=>searchMaterial($(kind+'-search'),$(kind+'-results'),kind);
$('duplicate-item').onclick=duplicateItem;
$('remove-item').onclick=removeItem;
$('mode-2d').onclick=()=>setMode('2d');
$('mode-3d').onclick=()=>setMode('3d');
$('reset-view').onclick=()=>{rotY=-.55;rotX=.2;zoom=1};
if(!plannerRequested){
canvas.onpointerdown=e=>{
  const it=viewMode==='2d'?hitItem2d(e.clientX,e.clientY):hitItem3d(e.clientX,e.clientY);
  drag=true;px=e.clientX;py=e.clientY;
  if(it){
    selectItem(it);
    pointerMode='item';dragItemId=it.item_id;
    dragStartX=e.clientX;dragStartY=e.clientY;dragStartItemX=it.x;dragStartItemZ=it.z;
    canvas.style.cursor='grabbing';
  }else if(viewMode==='3d'){
    pointerMode='camera';dragItemId=null;canvas.style.cursor='grabbing';
  }else{
    pointerMode=null;dragItemId=null;
  }
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!drag)return;
  if(pointerMode==='item'){
    if(viewMode==='2d')dragSelected2d(e.clientX,e.clientY);
    else dragSelected3d(e.clientX,e.clientY);
    return;
  }
  if(pointerMode==='camera'&&viewMode==='3d'){
    rotY+=(e.clientX-px)*.008;
    rotX=Math.max(-.55,Math.min(.65,rotX+(e.clientY-py)*.004));
    px=e.clientX;py=e.clientY;
  }
};
canvas.onpointerup=e=>{
  drag=false;pointerMode=null;dragItemId=null;canvas.style.cursor='';
  try{canvas.releasePointerCapture(e.pointerId)}catch{}
};
canvas.onpointercancel=()=>{drag=false;pointerMode=null;dragItemId=null;canvas.style.cursor=''};
canvas.onwheel=e=>{
  if(viewMode!=='3d')return;
  e.preventDefault();
  zoom=Math.max(.55,Math.min(2,zoom+Math.sign(e.deltaY)*.08));
};

}

if(!plannerRequested&&$('base-options-controls'))$('base-options-controls').onclick=e=>{
  const b=e.target.closest('[data-base-option]'),it=selected();if(!b||b.disabled||!it)return;
  try{const next=globalThis.MF_GOLA.select(it,{[b.dataset.baseOption]:b.dataset.baseValue},bazisModules);state.items[state.items.findIndex(x=>x.item_id===it.item_id)]=next;syncControls();updateAll();}catch(error){status(error.message);}
};

if(!plannerRequested&&$('modern-cabinet-controls'))$('modern-cabinet-controls').onclick=e=>{const b=e.target.closest('[data-modern-option]'),it=selected();if(!b||b.disabled||!it)return;try{const next=globalThis.MF_MODERN_CABINETS.select(it,{[b.dataset.modernOption]:b.dataset.modernValue},bazisModules);state.items[state.items.findIndex(x=>x.item_id===it.item_id)]=next;syncControls();updateAll();}catch(error){status(error.message);}};
if(!plannerRequested&&$('upper-options-controls'))$('upper-options-controls').onclick=e=>{
  const b=e.target.closest('[data-upper-option]'),it=selected();if(!b||b.disabled||!it)return;
  try{const next=globalThis.MF_UPPERS.select(it,{[b.dataset.upperOption]:b.dataset.upperValue},bazisModules);
    state.items[state.items.findIndex(x=>x.item_id===it.item_id)]=next;syncControls();updateAll();status('Исполнение верхнего шкафа изменено');
  }catch(error){status(error.message);}
};

if(!plannerRequested&&$('wall-special-controls'))$('wall-special-controls').onclick=e=>{const b=e.target.closest('[data-wall-special-option]'),it=selected();if(!b||b.disabled||!it)return;try{const next=globalThis.MF_WALL_SPECIAL.select(it,{[b.dataset.wallSpecialOption]:b.dataset.wallSpecialValue},bazisModules);state.items[state.items.findIndex(x=>x.item_id===it.item_id)]=next;syncControls();updateAll();}catch(error){status(error.message);}};

$('save-project').onclick=()=>saveProject().catch(e=>status(e.message));
$('new-project').onclick=()=>newProject().catch(e=>status(e.message));
$('duplicate-project').onclick=()=>duplicateProject().catch(e=>status(e.message));
$('delete-project').onclick=()=>deleteProject().catch(e=>status(e.message));
$('to-order').onclick=()=>toOrder({openAccount:user?.roles.includes('client')}).catch(e=>status(e.message));
if($('download-cutlist'))$('download-cutlist').onclick=async()=>{
  const button=$('download-cutlist');
  if(!state.items.length){status('Добавьте детали в проект.');return;}
  button.disabled=true;
  try{
    await saveProject();
    const url='/api/v2/3d-projects/'+encodeURIComponent(project.project_id)+'/detalization.xlsx?version='+project.version;
    const result=await fetch(url,{credentials:'same-origin',cache:'no-store'});
    if(!result.ok){
      const error=(await result.json().catch(()=>({})))?.detail?.code;
      throw new Error(result.status===403?'Экспорт Excel недоступен для этого аккаунта.':error||'Не удалось скачать деталировку.');
    }
    const href=URL.createObjectURL(await result.blob()),link=document.createElement('a');
    link.href=href;link.download='Деталировка.xlsx';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
  }catch(e){status(e.message);}finally{button.disabled=false;}
};
$('share-project').onclick=()=>shareProject().catch(e=>status(e.message));
async function downloadWorkshopDocument(button,file,title,item=''){
  if(!state.items.length){status('Добавьте детали в проект.');return;}
  button.disabled=true;
  try{
    await saveProject();
    const savedId=project.project_id,savedVersion=project.version;
    const url='/api/v2/3d-projects/'+encodeURIComponent(savedId)+'/'+file+'?version='+savedVersion+(item?'&item='+encodeURIComponent(item):'');
    const result=await fetch(url,{method:file==='assembly-steps.pdf'?'POST':'GET',credentials:'same-origin',cache:'no-store'});
    if(!result.ok){
      const code=(await result.json().catch(()=>({})))?.detail?.code;
      throw Error(result.status===403?'Доступ к чертежам выдаёт администратор.':code||'Не удалось скачать чертежи.');
    }
    const href=URL.createObjectURL(await result.blob()),link=document.createElement('a');
    link.href=href;link.download=title;document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
    if(file==='assembly-steps.pdf'){
      status('Сборка А4 · версия '+savedVersion+'. Исходный PDF и сравнение редакций доступны в «Версиях проекта».');
    }
  }catch(error){status(error.message);}finally{button.disabled=false;}
}
const stepBookSource=$('download-assembly');
if(stepBookSource&&plannerRequested){
  const action=document.createElement('button');action.type='button';action.id='download-assembly-steps';
  action.className='secondary';action.textContent='Сборочные чертежи по шагам · А4';
  const show=()=>{action.hidden=stepBookSource.hidden;};
  show();new MutationObserver(show).observe(stepBookSource,{attributes:true,attributeFilter:['hidden']});
  action.onclick=()=>downloadWorkshopDocument(action,'assembly-steps.pdf','Сборка по шагам · А4.pdf');
  stepBookSource.after(action);
}
document.addEventListener('mf:panel-a4',event=>{
  if(!$('download-assembly')||$('download-assembly').hidden||!event.target.closest('.mf-reg-details'))return;
  const item=state.items.find(i=>i.item_id===event.detail?.item);
  if(item)downloadWorkshopDocument(event.target,'panel-a4.pdf','Деталь · '+item.name+'.pdf',item.item_id);
});
for(const [id,file,title] of [
  ['download-drawing-package','drawing-package.zip','Martin Forest — комплект чертежей A3.zip'],
  ['download-machining','machining.pdf','Чертежи деталей А3.pdf'],
  ['download-assembly','assembly.pdf','Сборка и присадка А3.pdf']
]){
  const button=$(id);
  if(button)button.onclick=()=>downloadWorkshopDocument(button,file,title);
}
const frameSheets=$('download-modus');
const kitchenModus=$('kitchen-modus');
if(kitchenModus)kitchenModus.onclick=async()=>{
  kitchenModus.closest('details').open=false;
  try{
    const app=globalThis.MF_PLANNER;
    if(!app?.bridge||app.workspace?.isClient())throw Error('Для настройки ручек откройте технический режим.');
    const {openKitchenModus}=await import('/account/planner/modus-kitchen-ui.mjs');
    await openKitchenModus(app,()=>Boolean(globalThis.MF_CONSTRUCTOR_ACCESS?.canExport(user)));
  }catch(error){status(error.message);}
};
if(frameSheets)frameSheets.onclick=async()=>{
  if(frameSheets.hidden)return;
  try{
    const {openProduction,projectFrames}=await import('/account/planner/modus-production.mjs');
    openProduction(await projectFrames(state.items));
  }catch(error){status(error.message);}
};
$('copy-share').onclick=()=>copyShare();
$('download-hardware').onclick=()=>downloadHardwareReport().catch(e=>status(e.message));
$('download-spec').onclick=()=>openKitchenAlbumFlow().catch(e=>status(e.message));
$('export-bazis').onclick=exportBazisProjectReady;
document.addEventListener('mf:exchange-open',async()=>{
  if($('export-bazis').hidden||$('export-bazis').disabled||!globalThis.MF_PLANNER)return;
  try{
    const {openExchange}=await import('/account/planner/exchange.mjs');
    openExchange(globalThis.MF_PLANNER,state,()=>state,project?.project_id,options=>exportBazisProjectReady('review',options),user?.user_id);
  }catch(e){status(e.message);}
});
window.addEventListener('keydown',e=>{
  if(plannerRequested)return;
  const tag=document.activeElement?.tagName;
  if(['INPUT','SELECT','TEXTAREA'].includes(tag))return;
  const it=selected();if(!it)return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeItem();return;}
  const step=e.shiftKey?100:10;
  if(e.key==='ArrowLeft'){it.x-=step;e.preventDefault();}
  else if(e.key==='ArrowRight'){it.x+=step;e.preventDefault();}
  else if(e.key==='ArrowUp'){it.z-=step;e.preventDefault();}
  else if(e.key==='ArrowDown'){it.z+=step;e.preventDefault();}
  else return;
  clampItemToRoom(it);$('pos-x').value=String(it.x);$('pos-z').value=String(it.z);updateAll();
});

window.MF3D_KITCHEN={facadeGapMm:FACADE_GAP_MM,templates:kitchenTemplates,bazisModules,facadeCells};
start().catch(e=>status(e.message));
