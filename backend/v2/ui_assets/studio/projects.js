'use strict';
// A saved design is the only input. Rebuild geometry, materials and costs from it.
const StudioProjects=(()=>{
 const {presets,total,dimensions,bounds,tracks,clone}=StudioDesign;
 const slot=(type,manual=false)=>'mf-design-lab-'+(manual?'draft-v1-':'autosave-v1-')+type;
 const index=n=>Number.isInteger(n)&&n>=0&&n<=2;
 const validText=(s,max)=>typeof s==='string'&&s.length<=max;
 function decode(str){
  try{
   if(typeof str!=='string'||str.length>131072)return null;
   const data=JSON.parse(str);
   if(!data||data.previewOnly!==true||![1,2,3,4].includes(data.revision))return null;
   const a=data.design;
   if(!a||typeof a.type!=='string'||!Object.hasOwn(presets,a.type)||!Array.isArray(a.sections))return null;
   if(data.revision===4){
    if(!StudioDesign.validDesign(a)||!validText(data.project,70)||!validText(data.note,400)||!validText(data.savedAt,40)||!Number.isFinite(Date.parse(data.savedAt)))return null;
    if(JSON.stringify(data.dimensions_mm)!==JSON.stringify([total(a),StudioDesign.fullHeight(a),a.depth]))return null;
    return {design:a,project:data.project,note:data.note,savedAt:data.savedAt};
   }
   if(!index(a.selected))return null;
   const p=presets[a.type];
   if(!Array.isArray(a.sections)||a.sections.length!==3||new Set(a.sections.map(x=>x.id)).size!==3)return null;
   if(a.sections.some(x=>!index(x.id)||!Number.isInteger(x.mat)||x.mat<0||x.mat>4||!Number.isInteger(x.w)||x.w%10||x.w<p.minimum[x.id]||x.w>1200||typeof x.show!=='boolean'))return null;
   if(a.type==='kit'&&a.sections[2].id!==2)return null;
   const open=a.type==='slide'||a.type==='rack';
   if(open&&a.sections.some(x=>x.show))return null;
   if((data.revision===1||(data.revision===2&&!open))&&total(a)!==3000)return null;
   const {height,depth}=dimensions(a),ranges=bounds(a);
   for(const axis of ['height','depth']){
    const v=data.revision===3?a[axis]:p[axis];
    if(!Number.isInteger(v)||v<ranges[axis][0]||v>ranges[axis][1]||dimensions(a)[axis]!==v)return null;
   }
   if(!Array.isArray(data.dimensions_mm)||data.dimensions_mm.length!==3||[total(a),height,depth].some((v,i)=>data.dimensions_mm[i]!==v))return null;
   if(!validText(data.project,70)||!validText(data.note,400)||!validText(data.savedAt,40)||!Number.isFinite(Date.parse(data.savedAt)))return null;
   const design={type:a.type,height,depth,sections:a.sections.map(({id,w,show,mat})=>({id,w,show,mat})),selected:a.selected};
   if(a.type==='slide'){
    const {leaf,end}=tracks(a);
    if(!index(a.pick)||!Array.isArray(a.doors)||!Array.isArray(a.offset)||a.doors.length!==3||a.offset.length!==3||!a.offset.every(o=>Number.isInteger(o)&&o>=0&&o<=end)||!a.doors.every(o=>Number.isInteger(o)&&o>=0&&o<=5)||a.offset[2]-a.offset[0]<leaf)return null;
    Object.assign(design,{doors:[...a.doors],offset:[...a.offset],pick:a.pick});
   }
   return {design,project:data.project,note:data.note,savedAt:data.savedAt};
  }catch{return null}
 }
 function read(type,manual=false){
  try{const item=decode(localStorage.getItem(slot(type,manual)));return item?.design.type===type?item:null}
  catch{return null}
 }
 function write(data,manual=false){
  try{
   const json=JSON.stringify(data);
   if(!decode(json))return false;
   localStorage.setItem(slot(data.design.type,manual),json);return true;
  }catch{return false}
 }
 function encode(s,project,note){
  const l=presets[s.type],{width,height,depth}=dimensions(s);
  return {previewOnly:true,revision:s.plan?4:3,project:project||l.name+' '+total(s),note:note||'',savedAt:new Date().toISOString(),dimensions_mm:[width,s.plan?StudioDesign.fullHeight(s):height,depth],product:l.name,design:{...clone(s),height,depth}};
 }
 return {encode,decode,read,write};
})();
if(typeof module!=='undefined')module.exports=StudioProjects;
