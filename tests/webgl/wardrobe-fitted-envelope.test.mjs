import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass,sectionWidths} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {prepareHeightFields,updateBodySize} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-layout.mjs';
import {nativeTrimRows} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-native.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {withUprightSheets} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {ceilingStepOutline} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {joinPlinths,splitPlinths} from '../../backend/v2/cabinet_assets/planner/wardrobe-plinth-runs.mjs';
import {fitFinishedSize} from '../../backend/v2/cabinet_assets/planner/photo-dimensions.mjs';
import {footPlan} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {edgeMeters} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';

const side=(width=50,start='plinth')=>({kind:'filler',width,start,heightMode:'assembly',bottom:0,split:'auto'});
const feet={article:'86502',front:70,rear:60};
const material={name:'ЛДСП',thickness:18};
const fields=()=>({...newWardrobe(),width:1000,overallWidth:1000,overallHeight:2400,sections:2,sectionShelves:[1,1],front:{swing:'pair',offset:90}});
const build=(f,id='case')=>buildCarcass(wardrobeSpec(f),{idPrefix:id});
const part=(b,key)=>b.parts.find(p=>p.key===key)?.item;
function boards(b,rotation=0,x=0,id='case'){
 const position={x,z:0,elevation_mm:b.spec.elevation,rotation};
 return placeCarcass(b,position).map(it=>({...it,assistant_carcass:{spec:b.spec,group_id:id,position}}));
}
test('900 mm stays fixed as the drawing and carcass follow 100 mm fillers on either or both sides',()=>{
 const f={...fields(),overallWidth:900,overallHeight:2200};
 prepareHeightFields(f);
 for(const [surround,width] of [[{left:side(100)},800],[{right:side(100)},800],[{left:side(100),right:side(100)},700],[{},900]]){
  f.surround=surround;updateBodySize(f);
  const b=build(f),{svg,caption}=wardrobeDrawing(b,'surround');
  assert.deepEqual([f.overallWidth,b.width,b.envelope.width,f.width,b.spec.width],[900,900,900,width,width]);
  assert.equal(part(b,'top').width,width-36);
  assert.equal(sectionWidths(b.spec).reduce((a,c)=>a+c),width-54);
  assert.ok(svg.includes('Общая ширина 900 мм'));
  assert.ok(svg.includes('Корпус '+width+' мм'));
  for(const name of ['left','right']){
   assert.equal(svg.includes('data-width-dim="'+name+'"'),Boolean(surround[name]));
  }
  const count=Object.keys(surround).length;
  assert.equal(svg.split('>100 мм</text>').length-1,count);
  assert.ok(caption.includes((count?'900'+' − 100'.repeat(count)+' = ':'')+width+' мм'));
  assert.ok(!caption.includes(' + '));
 }
});

test('installed size, footing, plinth, machining and native trim agree at every side and rotation',()=>{
 for(const mask of [0,1,2,3])for(const legs of [undefined,feet])for(const elevation of [0,75]){
  const surround={cap:{height:80}};
  if(mask&1)surround.left=side();
  if(mask&2)surround.right=side();
  const b=build({...fields(),feet:legs,elevation,surround,assembly:{visibleLeft:!(mask&1),visibleRight:!(mask&2)}}),g=b.envelope;
  const w=1000-(mask&1?50:0)-(mask&2?50:0),y=legs?100:0;
  assert.equal(b.width,1000);assert.equal(g.height+elevation,2400);
  assert.equal(b.spec.width,w);assert.equal(b.height,2320-elevation-y);
  assert.equal(sectionWidths(b.spec).reduce((a,c)=>a+c),w-54);
  assert.equal(part(b,'top').width,w-36);
  assert.equal(part(b,'door-left').width,w/2-3);
  assert.equal(part(b,'trim-cap-face').width,w-(mask&1?0:18)-(mask&2?0:18));
  for(const [name,flag,sign] of [['left',1,-1],['right',2,1]]){
   const t=part(b,'trim-'+name+'-face'),post=part(b,name);
   assert.equal(Boolean(t),Boolean(mask&flag));
   if(t){
    assert.equal(t.elevation_mm,y+elevation);
    assert.equal(t.elevation_mm+t.height,2400);
    assert.equal(part(b,'trim-'+name+'-return').height,t.height);
   }else assert.equal(post.elevation_mm+post.height,2400);
   const p=t??post;
   assert.equal(g.capX+sign*g.capLength/2,p.x-sign*p.width/2);
  }
  if(legs){
   const toe=part(b,'plinth');
   assert.deepEqual([toe.width,toe.height,toe.elevation_mm,toe.x,toe.blank_edge_code],[1000,97,elevation,g.centerX,'1111']);
   assert.equal(edgeMeters(toe),2.19);
   assert.match(wardrobeDrawing(b,'surround').svg,/Цоколь 1000 × 97 мм/);
  }else assert.equal(part(b,'plinth'),undefined);
  for(const rotation of [0,90,180,270]){
   const items=boards(b,rotation),rows=nativeTrimRows(items,()=>material);
   const cap=rows.get('case:trim-cap-face');
   assert.equal(cap.target.width,g.capLength);
   assert.ok(nativeCarcassJoints(items).length);
   if(legs){
    const toe=items.find(it=>it.item_id==='case:plinth');
    assert.equal(Math.abs(localPoint(toe,rotation).x),0);
    const {blank}=blankNativeItem(toe,material,items);
    assert.deepEqual([blank.length,blank.width,blank.edge_code],[1000,97,'1111']);
   }
  }
 }
});

const filledCase=()=>({...newWardrobe(),width:800,overallWidth:800,overallHeight:2200,depth:577,feet,
 assembly:{visibleLeft:true},surround:{cap:{height:80},left:side(100,'floor')}});

test('a visible carcass post covers the entire cap behind a filler on its own side',()=>{
 for(const trims of [1,2,3])for(const posts of [0,1,2,3]){
  const f=filledCase();
  f.assembly={visibleLeft:!!(posts&1),visibleRight:!!(posts&2)};
  if(!(trims&1))delete f.surround.left;
  if(trims&2)f.surround.right=side(100,'plinth');
  const b=build(f),g=b.envelope,w=trims===3?600:700;
  assert.deepEqual([b.width,g.height,b.depth,b.spec.width],[800,2200,598,w]);
  assert.equal(part(b,'top').elevation_mm+18,2120);
  assert.equal(g.ceilingNotes.some(n=>n.warning),false);
  for(const [key,flag,sign] of [['left',1,-1],['right',2,1]]){
   const post=part(b,key),raised=!!(posts&flag);
   assert.equal(post.elevation_mm+post.height,raised?2200:2120);
   assert.equal(wardrobeDrawing(b,'surround').svg.includes('data-ceiling-side="'+key+'"'),raised);
   if(trims&flag){
    const face=part(b,'trim-'+key+'-face'),spacer=part(b,'trim-'+key+'-return');
    assert.deepEqual([face.elevation_mm,face.height,spacer.height],flag===1?[0,2200,2200]:[100,2100,2100]);
    assert.equal(spacer.x-sign*spacer.width/2,post.x+sign*post.width/2);
   }
   for(const suffix of ['face','upright','base']){
    const cap=part(b,'trim-cap-'+suffix);
    assert.equal(cap.x+sign*cap.width/2,sign*(w/2-(raised?18:0)));
    if(raised){
     assert.deepEqual(post.blank_ceiling_step,{height:80,projection:18});
     assert.ok(cap.z+cap.depth/2<=post.z+post.depth/2+post.blank_ceiling_step.projection);
     assert.ok(cap.z-cap.depth/2>=post.z-post.depth/2);
    }
   }
  }
  assert.equal(nativeTrimRows(boards(b),()=>material).get('case:trim-cap-face').target.width,g.capLength);
 }
});

test('a same-side filler preserves stock limits, automatic alignment and exact older assemblies',()=>{
 const f=filledCase(),spec=wardrobeSpec(f);
 const stock=length=>buildCarcass(withUprightSheets(spec,{length,width:2070,grain:'length'}));
 const short=stock(2119),exact=stock(2120);
 assert.deepEqual([part(short,'left').height,short.envelope.capLength],[2020,700]);
 assert.match(short.envelope.ceilingNotes[0].text,/полезный лист 2099/);
 assert.deepEqual([part(exact,'left').height,exact.envelope.capLength,exact.envelope.capX],[2100,682,9]);
 assert.ok(wardrobeDrawing(exact,'surround').svg.includes('Боковина слева · 2100 мм (+80 мм)'));
 const old=boards(buildCarcass(spec,{idPrefix:'case',legacyTrimPosts:true}));
 assert.equal(old.find(i=>i.item_id==='case:left').height,2020);
 const adapter={items:old,selected:old[0]};
 const before=selectedCarcass(adapter);
 assert.equal(part(build(before.metadata.spec),'left').height,2100);
 old.find(i=>i.item_id==='case:left').height--;
 assert.throws(()=>selectedCarcass(adapter),/изменена вручную/);
 for(const mode of ['body','full']){
  f.surround.left.heightMode=mode;
  const b=build(f);
  assert.deepEqual([part(b,'trim-left-face').height,part(b,'left').height,b.envelope.capLength],[2200,2100,682]);
 }
 f.surround.left={...side(100,'floor'),heightMode:'custom',height:2120};
 const manual=build(f);
 assert.deepEqual([part(manual,'trim-left-face').height,part(manual,'left').height,manual.envelope.capLength],[2120,2020,800]);
 assert.match(manual.envelope.ceilingNotes[0].text,/высот.*закладная лежит на планке/);
 f.surround.left.height=2200;
 assert.equal(part(build(f),'left').height,2100);
});

test('the cap follows the closed door plane and only the top of the one-piece side projects',()=>{
 for(const [hinge,projection] of [[{article:'112706'},18],[{article:'112706',push:true},20],[{article:'112650',recess:2},-2]]){
  const f={...filledCase(),front:{swing:'pair',offset:90,hinges:{'door-left':hinge,'door-right':hinge}}};
  const b=build(f),old=buildCarcass(b.spec,{idPrefix:'case',legacyCapSetback:true});
  const left=part(b,'left'),face=part(b,'trim-cap-face'),door=part(b,'door-left');
  const front=i=>i.z+i.depth/2;
  assert.equal(front(face),front(door));
  assert.equal(front(door),front(left)+projection);
  assert.equal(left.depth,577);assert.equal(left.blank_width_mm,577+Math.max(0,projection));
  assert.equal(part(b,'right').blank_ceiling_step,undefined);
  assert.equal(door.elevation_mm+door.height,face.elevation_mm-1.5-(projection<0?18:0));
  for(const key of ['top','door-left','door-right','trim-left-face','trim-left-return'])
   assert.deepEqual(part(b,key),part(old,key));
  if(projection<0){assert.equal(left.blank_ceiling_step,undefined);continue;}
  assert.equal(front(part(old,'trim-cap-face')),front(left));
  const saved=boards(old);
  assert.ok(selectedCarcass({items:saved,selected:saved[0]}));
  assert.equal(wardrobeDrawing(b,'surround').svg.includes('Вровень с фасадом'),true);
  const outline=ceilingStepOutline(left.blank_width_mm,left.height,left.blank_ceiling_step,[]);
  assert.deepEqual(outline.map(x=>x.line.slice(0,2)),[[0,0],[577,0],[577,2020],[577+projection,2020],[577+projection,2100],[0,2100]]);
  const tape=outline.filter(x=>left.blank_edge_code[x.edge]==='1').reduce((n,{line:[x,y,a,b]})=>n+Math.hypot(x-a,y-b),0);
  assert.equal(Math.round(tape/10)/100,edgeMeters(left));
  for(const rotation of [0,90,180,270]){
   const items=boards(b,rotation),post=items.find(i=>i.item_id==='case:left');
   const native=blankNativeItem(post,material,items);
   const centre=localPoint(native.position,rotation),datum=localPoint(post,rotation);
   assert.deepEqual(native.blank.ceiling_step,{height:80,projection});
   assert.equal(native.target.depth,577+projection);
   assert.equal(centre.z-native.target.depth/2,datum.z-577/2);
   assert.equal(centre.x,datum.x);
  }
 }
});

test('sheet limits include the projection, with no setback or phantom step after recalculation',()=>{
 const f={...filledCase(),front:{swing:'pair',offset:90}};
 const withWidth=width=>buildCarcass(withUprightSheets(wardrobeSpec(f),{length:2800,width,grain:'length'}));
 const short=withWidth(614),exact=withWidth(615);
 assert.equal(part(short,'left').blank_ceiling_step,undefined);
 assert.equal(part(short,'left').height,2020);
 assert.match(short.envelope.ceilingNotes[0].text,/2100 × 595.*594/);
 assert.equal(part(exact,'left').blank_width_mm,595);
 assert.equal(short.envelope.capPlane,exact.envelope.capPlane);
 assert.deepEqual([short.envelope.capLength,exact.envelope.capLength],[700,682]);
 assert.equal(part(exact,'trim-cap-face').z,part(exact,'door-left').z);
});

test('each edge follows its own datum, including a return interrupted by a floor side',()=>{
 const f={...fields(),feet,surround:{left:side(50,'floor'),right:side(70)}};
 const a=build(f);
 assert.deepEqual([a.spec.width,part(a,'plinth').width,part(a,'plinth').x],[880,950,35]);
 assert.equal(part(a,'trim-left-face').elevation_mm,0);
 f.feet={...feet,right:'side'};
 const b=build(f),tail=part(b,'plinth-right'),wall=part(b,'right'),main=part(b,'plinth');
 assert.equal(main.x+main.width/2,wall.x-wall.width/2);
 assert.equal(tail.x-tail.width/2,wall.x+wall.width/2);
 assert.equal(tail.x+tail.width/2,b.envelope.maxX);
 assert.deepEqual([tail.height,tail.elevation_mm,tail.blank_edge_code],[97,0,'1111']);
 assert.equal(blankNativeItem(tail,material,boards(b)).blank.length,70);
 assert.match(wardrobeDrawing(b,'plinth').svg,/До стены · \+70 мм/);
 const plain=build({...f,feet:undefined,elevation:120});
 assert.equal(part(plain,'trim-right-face').elevation_mm,120);
 assert.equal(part(plain,'trim-left-face').elevation_mm,0);
});

test('editing old fields recovers the installed size once and the row plinth splits without drift',()=>{
 const f={...fields(),width:900,feet,surround:{left:side(),right:side()}};
 delete f.overallWidth;
 prepareHeightFields(f);prepareHeightFields(f);
 assert.equal(f.overallWidth,1000);assert.equal(f.width,900);
 f.surround.left.width=150;updateBodySize(f);
 const b=build(f),reopened=structuredClone(b.spec);prepareHeightFields(reopened);
 assert.equal(reopened.width,800);assert.equal(footPlan(b.spec).length,4);
 assert.equal(build(reopened).width,1000);
 assert.equal(part(b,'shelf-0-0').width,sectionWidths(b.spec)[0]-2*b.spec.shelfGap);
 const sized=fitFinishedSize(f,{width:1050,height:2400,depth:b.depth},wardrobeSpec);
 assert.equal(sized.fields.overallWidth,1050);assert.equal(sized.body.width,850);
 delete f.surround.left;updateBodySize(f);
 assert.equal(f.width,950);assert.equal(footPlan(build(f).spec).length,6);
 const other=build({...f,surround:{left:side()}},'other');
 const joined=joinPlinths([...boards(build(f)),...boards(other,0,1000,'other')]);
 assert.equal(joined.find(it=>it.blank_plinth_run).width,2000);
 assert.deepEqual(splitPlinths(joined).filter(it=>it.item_id.endsWith(':plinth')).map(it=>it.width),[1000,1000]);
 assert.throws(()=>build({...f,surround:{left:side(900)}}),/На корпус остаётся/);
});

test('only the marked topmost side is lengthened, with overlay, manual and stock limits respected',()=>{
 const marked=()=>({...fields(),assembly:{visibleLeft:true,visibleRight:true}});
 const upper={height:500,divider:false,leaves:2,side:'left',opening:'swing',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050}};
 const cap={height:80},s={...fields(),assembly:{visibleRight:true},surround:{cap,upper,left:side()}};
 const b=build(s);
 assert.equal(part(b,'mezz-left').height,500);assert.equal(part(b,'mezz-right').height,580);
 assert.equal(part(b,'right').height,1820);assert.equal(part(b,'trim-cap-face').width,932);
 assert.match(wardrobeDrawing(b,'surround').svg,/data-ceiling-side="right"/);
 assert.throws(()=>build({...fields(),front:undefined,gluedPanels:['left'],surround:{cap}}),/для склейки/);
 assert.throws(()=>build({...s,surround:{...s.surround,cap:{height:80,length:910}}}),/не стыкуется/);
 assert.throws(()=>build({...s,surround:{...s.surround,left:{...side(),heightMode:'body'}}}),/Зазор.*слева/);
 const flush=build({...s,surround:{...s.surround,left:{...side(),heightMode:'full'}}});
 assert.equal(part(flush,'trim-cap-face').width,982);
 assert.equal(part(flush,'trim-left-face').height,2320);
 const paired=build({...s,assembly:{visibleLeft:true,visibleRight:true}});
 assert.deepEqual([part(paired,'left').height,part(paired,'mezz-left').height,part(paired,'trim-cap-face').width],[1820,580,914]);
 assert.equal(part(paired,'left').blank_ceiling_step,undefined);
 assert.deepEqual(part(paired,'mezz-left').blank_ceiling_step,{height:80,projection:20});
 const upperDoor=paired.parts.find(p=>p.key.startsWith('mezz-door-')).item;
 assert.equal(paired.envelope.capPlane,upperDoor.z+upperDoor.depth/2);
 const groove=build({...marked(),backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:46},surround:{cap}});
 assert.equal(part(groove,'left').blank_machining[0].end,80);
 assert.equal(part(groove,'left').height,2400);
 assert.equal(part(groove,'back').height,part(build({...fields(),overallHeight:2320,
  backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:46}}),'back').height);
 const rabbet=build({...marked(),backMount:{kind:'rabbet',layout:'left',width:4,depth:8},surround:{cap}});
 assert.equal(part(rabbet,'left').height,2320);
 assert.equal(part(rabbet,'trim-cap-face').width,1000);
 const over=build({...s,surround:{...s.surround,cap:{...cap,fit:'over'}}});
 assert.equal(part(over,'trim-cap-face').width,1000);
 assert.equal(part(over,'trim-left-face').height,2320);assert.equal(part(over,'mezz-right').height,500);
 for(const options of [{topFit:'overlay'},{overallHeight:2800,front:undefined},{surround:{cap:{...cap,fit:'body'}}}]){
  const u=build({...marked(),surround:{cap},...options});
  assert.equal(part(u,'trim-cap-face').width,1000);
  assert.equal(part(u,'left').height,u.height-(options.topFit?18:0));
 }
});

test('visible left/right combinations shorten all three cap parts and cover their ends at the original door and roof heights',()=>{
 const f={...fields(),overallHeight:2400,surround:{cap:{height:80}}};
 const plain=build(f);
 assert.deepEqual(plain.envelope.extensions,{left:0,right:0});
 assert.equal(part(plain,'trim-cap-face').width,1000);
 for(const mask of [0,1,2,3]){
  const left=!!(mask&1),right=!!(mask&2);
  const b=build({...f,assembly:{visibleLeft:left,visibleRight:right}});
  const g=b.envelope;
  assert.deepEqual([b.width,g.height,part(b,'left').height,part(b,'right').height],[1000,2400,left?2400:2320,right?2400:2320]);
  assert.equal(part(b,'top').elevation_mm,part(plain,'top').elevation_mm);
  assert.equal(part(b,'door-left').height,part(plain,'door-left').height);
  for(const key of ['trim-cap-face','trim-cap-upright','trim-cap-base']){
   const cap=part(b,key);
   assert.equal(cap.x-cap.width/2,-500+(left?18:0));
   assert.equal(cap.x+cap.width/2,500-(right?18:0));
    if(key==='trim-cap-face'){
     const door=part(b,'door-left');
     assert.equal(cap.z+cap.depth/2,door.z+door.depth/2);
    }
  }
  assert.equal(g.ceilingNotes.length,Number(left)+Number(right));
  assert.equal(wardrobeDrawing(b,'surround').svg.includes('data-ceiling-side="left"'),left);
  assert.equal(wardrobeDrawing(b,'surround').svg.includes('data-ceiling-side="right"'),right);
  assert.equal(nativeTrimRows(boards(b),()=>material).get('case:trim-cap-face').target.width,g.capLength);
 }
 // The previous release raised both open sides. A saved cabinet must still be recognised.
 const old=structuredClone(plain.spec);delete old.surround.cap.fit;
 const previous=boards(buildCarcass(old,{idPrefix:'case'}));
 assert.equal(previous.find(i=>i.item_id==='case:left').height,2400);
 assert.ok(selectedCarcass({items:previous,selected:previous[0]}));
 assert.equal(part(build(old),'left').height,2320);
});

test('use the real upright length and stock of each board, allow exactly 10 mm trim per edge and never split',()=>{
 const f={...fields(),overallHeight:2820,front:undefined,assembly:{visibleLeft:true,visibleRight:true},surround:{cap:{height:80}}};
 const sheet=(length,width=2070,grain='length',rotation=false)=>({length,width,grain,rotation});
 const spec=wardrobeSpec(f);
 const noDoorDepth=build({...f,assembly:{}}).depth;
 const sample=build({...f,overallHeight:2680});
 assert.equal(sample.height,2600);
 assert.equal(part(sample,'left').height,2680);
 assert.equal(sample.depth,noDoorDepth);
 for(const [stock,fit] of [[sheet(2800),false],[sheet(2840),true],[sheet(2839),false],
    [sheet(3000,500),false],[sheet(2070,3000,'none',true),true],[sheet(2070,3000,'length'),false],
    [sheet(2070,3000,'none',false),false],[sheet(3000,2070,'width',true),false]]){
  const b=buildCarcass(withUprightSheets(spec,stock));
  assert.equal(b.depth,noDoorDepth);
  assert.equal(part(b,'left').height,fit?2820:2740);
  assert.equal(b.envelope.capLength,fit?964:1000);
  assert.equal(b.envelope.ceilingNotes.filter(n=>n.warning).length,fit?0:2);
  assert.equal(b.parts.filter(p=>p.key==='left').length,1);
 }
 const standing=build({...f,overallHeight:2850,feet:{...feet,left:'side'}});
 assert.deepEqual(standing.envelope.extensions,{left:0,right:80});
 const scene={items:[],room:{width:4000,height:3100,depth:3500,setup_complete:true}};
 const adapter=new StateAdapter({state:()=>scene,selected:()=>scene.items[0],projectId:()=>null,
  material:id=>['long','short'].includes(id)?{...material,...sheet(id==='long'?3000:2800),variant_id:id}:null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec},{id:'stock',bodyMaterialId:'long',
  rowPosition:{x:0,z:0,elevation_mm:0,rotation:0}});
 scene.items=plan.items;
 adapter.items.find(i=>i.item_id==='stock:right').body_variant_id='short';
 const update=prepareAssistantPlan(adapter,{action:'update',spec:plan.spec},{});
 const reopened=buildCarcass(JSON.parse(JSON.stringify(update.spec)));
 assert.deepEqual(reopened.envelope.extensions,{left:80,right:0});
 assert.equal(reopened.envelope.capLength,982);
 assert.match(reopened.envelope.ceilingNotes[1].text,/Правая стойка не продлена.*2780/);
 assert.equal(update.items.find(i=>i.item_id==='stock:right').body_variant_id,'short');
 assert.equal(update.items.find(i=>i.item_id==='stock:right').blank_ceiling_step,undefined);
});
