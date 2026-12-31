import {ovenHeight,microHeight} from './appliance-installation.mjs';
import {Group} from './vendor/three.module.js';
import {ovenLevel,ovenBottomRecess} from './kitchen-workshop.mjs';

// Appliances are independently drawn presentation objects. Only furniture blanks enter the cut list.
export function addKitchenMachine(factory,group,item,ghost){
 const meta=item.assistant_carcass,s=meta?.spec;if(!s?.workshop&&s?.kitchenSample!=='microwave')return;
 const id=s.kitchenModel,key=item.item_id.slice(meta.group_id.length+1);
 function box(parent,role,w,h,d,x,y,z){
  const mesh=factory.box(parent,role,w,h,d,x,y,z,null,ghost,.35);
  if(mesh){mesh.userData.workshopDevice=id;mesh.userData.visualOnly=true;}
  return mesh;
 }
 function part(){const g=new Group();g.userData.itemId=item.item_id;group.add(g);return g;}
 if(id==='base-dishwasher'&&key==='dishwasher-face'){
  const leaf=part();leaf.userData.role='dishwasher-door';
  for(const node of [...group.children])if(node!==leaf&&(node.userData.role==='front'||node.userData.frontAccessory||node.userData.article===s.workshop.pull))leaf.add(node);
  group.userData.dishwasherDoor=leaf;
  const w=s.width-16,h=s.height-12,d=Math.min(s.depth-12,550),front=-12,back=front-d;
  const rack=(y)=>{
   const tray=part(),rw=w-40,rd=d-75;
   for(const sign of [-1,1]){
    box(tray,'handle',rw,4,4,0,y+66,front-32-(sign<0?rd:0));
    box(tray,'handle',4,4,rd,sign*(rw/2-2),y+66,front-32-rd/2);
   }
   for(let x=-rw/2+8;x<rw/2;x+=32){box(tray,'handle',3,3,rd,x,y,front-32-rd/2);
    for(const z of [front-32,front-32-rd])box(tray,'handle',3,66,3,x,y+33,z);}
   for(let z=front-40;z>back+65;z-=48)box(tray,'handle',rw,3,3,0,y+3,z);
   box(tray,'appliance',100,16,15,0,y+65,front-26);return tray;
  };
  for(const sign of [-1,1])box(group,'appliance',9,h,d,sign*(w-9)/2,h/2,front-d/2);
  box(group,'appliance',w,9,d,0,6,front-d/2);box(group,'appliance',w,8,d,0,h-4,front-d/2);
  box(group,'appliance',w,h,7,0,h/2,back+3.5);
  box(leaf,'appliance',w-14,item.height-20,14,0,item.height/2,-15);
  box(leaf,'applianceGlass',w-22,10,26,0,item.height-7,-16);
  for(let i=0;i<5;i++)box(leaf,i===0?'led':'handle',14,2,7,-w/2+50+30*i,item.height-1,-14);
  group.userData.dishwasherRacks=[rack(140),rack(h*.58)];return;
 }
 if(key!=='bottom')return;
 if(s.kitchenSample==='microwave'){
  // Bosch BFL524MS0 outline, not an appliance cutout or a manufacturing blank.
  const frame=part(),f=item.depth/2;
  frame.userData.role='appliance-slot';frame.userData.appliance='microwave';
  box(frame,'appliance',554,346,297,0,191,f-148.5);
  box(frame,'applianceGlass',594,382,17,0,191,f+8.5);
  box(frame,'glass',415,250,2,-59,192,f+18);
  box(frame,'handle',2,380,1,187,191,f+18);
  box(frame,'led',64,16,2,239,297,f+18);
  for(const y of [216,94])box(frame,'handle',30,30,2,239,y,f+18);
  return;
 }
 if(id!=='base-oven'&&id!=='tall-appliance')return;
 function appliance(base,h,depth,micro){
  const f=(s.depth+ovenBottomRecess(s))/2, w=s.width-5,frame=part();
  if(id==='base-oven'){frame.userData.role='appliance-slot';frame.userData.appliance='oven';}
  box(frame,'appliance',s.width-42,h-20,depth,0,base+h/2,f-depth/2);
  box(frame,'applianceGlass',w,h-3,13,0,base+h/2,f+9);
  box(frame,'handle',w-8,43,9,0,base+h-24,f+19);
  const pane=box(frame,'glass',w-110,h-140,7,0,base+(h-85)/2,f+19);pane.userData.workshopGlass=true;
  box(frame,'applianceGlass',112,25,5,0,base+h-23,f+26);
  for(const x of [-1,1].map(n=>n*Math.min(210,w/2-36)))box(frame,'appliance',20,22,12,x,base+h-22,f+27);
  for(const x of [-1,1].map(n=>n*Math.min(165,w/2-45)))box(frame,'handle',12,12,22,x,base+h-68,f+26);
  box(frame,'handle',Math.min(360,w-60),12,14,0,base+h-68,f+39);
  for(let i=1;i<=(micro?1:3);i++)box(frame,'handle',w-135,3,100,0,base+45+i*(h-145)/4,f-15);
 }
 const base=ovenLevel(s);appliance(base,ovenHeight(s),Math.min(s.workshop.mount?.depth??545,s.depth-8),false);
 if(s.workshop.microwave)appliance(base+ovenHeight(s)+s.thickness,microHeight(s),345,true);
}
export function poseDishwasher(group,open){
 const door=group.userData.dishwasherDoor;if(!door)return;
 door.rotation.x=open*Math.PI*.48;
 for(const [index,rack] of group.userData.dishwasherRacks.entries())rack.position.z=Math.max(0,open-.65)/.35*(index?.065:.12);
}
