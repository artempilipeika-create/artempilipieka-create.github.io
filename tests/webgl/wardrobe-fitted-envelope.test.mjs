import test from 'node:test';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass,sectionWidths} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {prepareHeightFields,updateBodySize} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-layout.mjs';
import {nativeTrimRows} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-native.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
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
  const b=build({...fields(),feet:legs,elevation,surround}),g=b.envelope;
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

test('only the topmost exposed side is lengthened, with overlay, manual and stock limits respected',()=>{
 const upper={height:500,divider:false,leaves:2,side:'left',opening:'swing',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050}};
 const cap={height:80},s={...fields(),surround:{cap,upper,left:side()}};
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
 const groove=build({...fields(),backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:46},surround:{cap}});
 assert.equal(part(groove,'left').blank_machining[0].end,80);
 assert.equal(part(groove,'left').height,2400);
 assert.equal(part(groove,'back').height,part(build({...fields(),overallHeight:2320,
  backMount:{kind:'groove',layout:'sides',width:4,depth:5,offset:46}}),'back').height);
 const rabbet=build({...fields(),backMount:{kind:'rabbet',layout:'left',width:4,depth:8},surround:{cap}});
 assert.equal(part(rabbet,'left').height,2320);
 assert.equal(part(rabbet,'trim-cap-face').width,1000);
 const over=build({...s,surround:{...s.surround,cap:{...cap,fit:'over'}}});
 assert.equal(part(over,'trim-cap-face').width,1000);
 assert.equal(part(over,'trim-left-face').height,2320);assert.equal(part(over,'mezz-right').height,500);
 for(const options of [{topFit:'overlay'},{overallHeight:2800,front:undefined},{surround:{cap:{...cap,fit:'body'}}}]){
  const u=build({...fields(),surround:{cap},...options});
  assert.equal(part(u,'trim-cap-face').width,1000);
  assert.equal(part(u,'left').height,u.height-(options.topFit?18:0));
 }
});
