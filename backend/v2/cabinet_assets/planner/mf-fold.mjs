import {kit} from './mf-fold-kit.mjs';
export const defaults={a:900,b:900,h:720,top:600,rear:50,hand:'a',shelf:true};
export function planFold(input={}){
 const {a,b,h,top,rear,hand,shelf}={...defaults,...input},f=top-40,d=f-rear;
 if(top!==600)throw Error('Для этой столешницы БАЗИС поддерживает глубину 600 мм. Глубину корпуса меняйте задним отступом.');
 if(![a,b,h,top,rear].every(Number.isInteger)||!['a','b'].includes(hand)||typeof shelf!=='boolean'||Math.min(a,b)<850||Math.max(a,b)>1060||rear<30||rear>90||h<680||h>850)
 throw Error('Плечи 850–1060 мм, высота 680–850 мм, столешница 600 мм, отступ 30–90 мм.');
 const flip=hand==='b',u=flip?b:a,v=flip?a:b,main=u-f-20.5,other=v-f-21;
 const id='6cd8e9dc-3068-42be-aa38-c0c0ea090023',key=k=>id+':'+k;
 const title='Угол '+a+' × '+b+' · петли '+(flip?'Б':'А'),items=[];
 const pos=(x,y,z)=>({x,y,z});
 let n=0;
 function add(i){
  items.push({index:items.length+1,elastic_resize:false,rotation:0,...i,cabinet_block:{id,name:title,part_name:i.name},
   assembly_module:{number:1,name:title,width:a,part:i.target?++n:null,item:i.blank_item_id||i.host_blank_id||key('top')}});
 }
 function board(k,name,axis,L,W,x,y,z,notch,face=false,rotation=0){
  const [width,height,depth]=axis==='horizontal'?[L,18,W]:axis==='side'?[18,L,W]:axis==='back'?[L,W,18]:[W,L,18];
  const blank={schema:notch?3:1,length:L,width:W,thickness:18,axis,edge_code:'1111',edge_thickness:1,finished_dimensions:true,cut:{length:L,width:W},edge_elements:[1,3,0,2]};
  if(notch)Object.assign(blank,{openings:[{kind:'corner',fromX:true,fromY:true,x:0,y:0,w:notch[1],h:notch[0],r:0,bands:{X0:1,Y0:1}}],openings_confirmed:true});
  add({...kit.board,name,blank_item_id:key(k),position:pos(x,y,z),rotation,target:{width,height,depth},blank,material_assignments:{body:face?kit.facade:kit.material}});
 }
 const F=100,r=rear,S=F+18,topY=F+h-18,midY=F+Math.round(h*.39)-9;
 for(const [k,name,y] of [['bottom','Дно',F],['top','Крыша',topY]])
  board(k,name,'horizontal',a-r,b-r,(a+r)/2,y,(b+r)/2,[a-f,b-f]);
 board('endA','Боковина А','side',h-36,d,a-9,S,(r+f)/2);
 board('endB','Боковина Б','front',h-36,d,(r+f)/2,S,b-9);
 board('rearA','Задняя стенка А','front',h-36,a-r-18,(a-18+r)/2,S,r+9);
 board('rearB','Задняя стенка Б','side',h-36,b-r-36,r+9,S,(b+r)/2);
 if(shelf)board('shelf','Полка Г-образная','horizontal',a-r-36,b-r-36,(a+r)/2,midY,(b+r)/2,[a-f-13,b-f-13]);
 const side=flip?'left':'right',door='door-'+side,ret='fold-return-door-'+side,rot=flip?270:0;
 const xy=(x,z)=>flip?[z,x]:[x,z];
 const xyz=(x,y,z)=>flip?pos(z,y,x):pos(x,y,z);
 function leaf(k,name,axis,w,x,z){
  const [x0,z0]=xy(x,z);
  board(k,name,axis,h-3,w,x0,F+1.5,z0,null,true,rot);
 }
 leaf(door,'Фасад основной','front',main,u-1.5-main/2,f+9);
 leaf(ret,'Фасад складной','side',other,f+9,v-2-other/2);
 board('plinthA','Цоколь А','back',a-f+80,97,(a+f-80)/2,0,f-46);
 board('plinthB','Цоколь Б','back',b-f+37,97,f-46,0,(b+f-37)/2,null,false,90);
 for(const [label,w,x,z,rotation] of [['А',a,a/2,top/2,0],['Б',b-top,top/2,(b+top)/2,90]]){
  add({...kit.top,name:'Столешница '+label,bazis_id:'countertop.standard-straight',elastic_resize:true,position:pos(x,F+h,z),target:{width:w,height:38,depth:top},rotation,
   body_variant_id:kit.topMat.variant_id,front_variant_id:null,construction:{key:'countertop',parts:[{role:'body',material:kit.topMat,thickness:38}]}});
 }
 for(const [x,z] of [[r+50,r+50],[a-50,r+50],[a-50,f-80],[f-80,f-80],[f-80,b-50],[r+50,b-50]])
  add({...kit.foot,name:'Опора AKS 86502',host_blank_id:key('bottom'),position:pos(x,F,z)});
 function screw(host,joined,x,y,z,rotation,roll){
  add({...kit.joint,name:'Конфирмат',joint_part:'confirmat',host_blank_id:key(host),joined_panel_id:key(joined),position:pos(x,y,z),rotation,...(roll?{joint_roll_deg:roll}:{})});
 }
 for(const [part,x,z] of [['endA',a-9,r+70],['endA',a-9,f-70],['endB',r+70,b-9],['endB',f-70,b-9],
  ['rearA',r+95,r+9],['rearA',(a+r)/2,r+9],['rearA',a-95,r+9],['rearB',r+9,r+95],['rearB',r+9,(b+r)/2],['rearB',r+9,b-95]]){
  screw('bottom',part,x,S,z,0,90);screw('top',part,x,topY,z,0,-90);
 }
 if(shelf)for(const off of [r+90,f-90]){
  screw('endA','shelf',a-18,midY+9,off,180);screw('endB','shelf',off,midY+9,b-18,270);
  screw('rearA','shelf',off,midY+9,r+18,90);screw('rearB','shelf',r+18,midY+9,off,0);
 }
 for(const y of [F+91.5,F+Math.ceil(h/2)+.5,F+h-91.5]){
  for(const [sku,host,x,z] of [['71B7550',flip?'endB':'endA',u-18,f],['175H3100',flip?'endB':'endA',u-18,f],['79T8500',ret,f,f+19],['173L6100',ret,f,f+19]]){
   const pin=kit.hinges[sku];
   add({...pin,name:(pin.wardrobe_blum_part==='plate'?'Планка':'Петля')+' Blum '+sku,door_side:side,host_blank_id:key(host),joined_panel_id:key(door),
    mount_blank_id:key(pin.wardrobe_blum_part==='plate'?host:door),rotation:rot,position:xyz(x,y,z)});
  }
 }
 return {params:{a,b,h,top,rear,hand,shelf},main,other,d,f,title,items,midY};
}
export function foldDocument(input){
 const {items,params,title}=planFold(input);
 const note='Контрольная сборка. Сверить ход фасадов и стык столешницы на образце.';
 return {format:'martin-forest-bazis-native-v23',project_name:title,project_note:note,technical_notes:[note],exported_at:new Date().toISOString(),
 room:{width:5000,depth:3600,height:2700,setup_complete:true,features:[]},facade_gap_mm:1.5,production_schema:1,skipped_non_bazis:[],items,
 minimum_importer:'9.9.105',hierarchical_positions:false,editable_b3d:true,b3d_warnings:[],mf_corner:params};
}
