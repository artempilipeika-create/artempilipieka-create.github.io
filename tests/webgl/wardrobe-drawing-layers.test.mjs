import test from 'node:test';
import assert from 'node:assert/strict';
import {postAddress,visibleSymbol,symbolInfo,applyDrawingLayers} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing-layers.mjs';
import {cabinetPanelStops,snapPanel} from '../../backend/v2/cabinet_assets/planner/wardrobe-panel-move.mjs';
import {copyBoardProcessing,pasteBoardProcessing} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells-ui.mjs';

const shelf=()=> 'shelf-0-0';
const state=(hidden=[],suppressed=[],only=null)=>({hidden:new Set(hidden),suppressed:new Set(suppressed),only:only&&new Set(only)});
test('A hidden divider loses the solid, drag strip and both ends, including the second local post',()=>{
 const d={section:'2',niche:'4',splitSection:'4',column:'1',dragMm:'width'};
 const local='niche-2-4-1-divider';
 assert.equal(postAddress(d).key,local);
 assert.equal(postAddress({section:'2',niche:'4',dragMm:'width'}).key,'divider-2');
 const top={section:'2',niche:'4',postEnd:'top',postIndex:'1'};
 for(const value of [d,top,{...top,postEnd:'bottom'},{layoutPanel:local}]){
  assert.equal(visibleSymbol(value,state(['divider']),shelf),false);
  assert.equal(visibleSymbol(value,state([],[local]),shelf),false);
  assert.equal(visibleSymbol(value,state([],[],[local]),shelf),true);
 }
 assert.equal(visibleSymbol({layoutPanel:'divider-2'},state([],[local]),shelf),true);
});
test('Hardware, doors, rods, drawer handles and measurements have discrete visibility',()=>{
 for(const [d,layer] of [[{rodId:'r'},'hardware'],[{fittingKey:'f'},'hardware'],[{drawerBand:'1'},'drawer'],
  [{layoutPanel:'back-grid-0-1'},'back'],[{layoutPanel:'plinth'},'plinth'],[{lightRow:'0'},'light'],
  [{measurements:''},'dimensions'],[{shelfIndex:'0'},'shelf'],[{moveFoot:'rf'},'feet']]){
   assert.equal(symbolInfo(d,shelf).layer,layer);assert(!visibleSymbol(d,state([layer]),shelf));
 }
 const grip={dragHandle:'door-left',doorId:'door-left'};
 assert(!visibleSymbol(grip,state(['hardware']),shelf));
 assert(!visibleSymbol(grip,state(['front']),shelf));
 assert(visibleSymbol({doorId:'door-left'},state(['hardware']),shelf));
 assert(!visibleSymbol({rodDimension:'r'},state(['dimensions']),shelf));
 assert(visibleSymbol({rodId:'r'},state(['dimensions']),shelf));
 assert(!visibleSymbol({rodDimension:'r'},state([],['rod:r']),shelf));
 assert(visibleSymbol({fittingKey:'r'},state([],['rod:r']),shelf));
 const attrs=new Map(),node={dataset:{rodId:'r'},hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 const root={querySelectorAll:()=>[node]};
 applyDrawingLayers(root,state(['hardware']),shelf);assert.equal(attrs.get('visibility'),'hidden');
 applyDrawingLayers(root,state(),shelf);assert.equal(attrs.size,0);
});
test('Copying panel treatments needs a compatible clean destination and keeps original cuts unchanged',()=>{
 const item={blank_axis:'side',blank_width_mm:580,blank_length_mm:2200,blank_thickness_mm:18};
 const fields={cutouts:{left:[{kind:'circle',x:100,y:900,w:40,h:40}]}};
 const clip=copyBoardProcessing(fields,'left',item),old=structuredClone(fields);
 assert.throws(()=>pasteBoardProcessing(fields,'right',{...item,blank_width_mm:530},clip),/размера/);
 assert.throws(()=>pasteBoardProcessing(fields,'right',{...item,blank_machining:[{}]},clip),/сохранены/);
 assert.deepEqual(fields,old);
 pasteBoardProcessing(fields,'right',item,clip);
 assert.deepEqual(fields.cutouts.right,fields.cutouts.left);
 fields.cutouts.right[0].x=0;assert.equal(fields.cutouts.left[0].x,100);
 assert.throws(()=>pasteBoardProcessing(fields,'right',item,clip),/сохранены/);
 assert.throws(()=>copyBoardProcessing({lighting:{left:[{niche:'0-0'}]}},'left',item),/нише/);
});
test('Own panel snaps to actual hinge axes, door centres and neighbouring posts on whole millimetres',()=>{
 const p={id:'u',axis:'side',length:200,width:300,left:70,floor:40,front:20,section:0,level:0};
 const source={key:'custom-u',item:{x:-221,elevation_mm:230,width:18,height:200,blank_axis:'side'}};
 const leaf={key:'door-left',item:{x:-150,elevation_mm:100,width:300,height:1160,blank_axis:'front'}};
 const post={key:'divider-1',item:{x:40,elevation_mm:40,width:18,height:2000,blank_axis:'side'}};
 const built={parts:[source,post,leaf],spec:{},hingeLocations:[{x:20,y:942},{x:40.5,y:366.5}]};
 const volume={width:600,height:1100};
 const stops=cabinetPanelStops(built,p,volume);
 assert.equal(stops.xs.get(141),'Центр фасада');
 assert.equal(stops.ys.get(652),'Ось петли');
 assert.equal(stops.xs.get(331),'Ось стойки');
 assert([...stops.xs.keys(),...stops.ys.keys()].every(Number.isInteger));
 const snap=snapPanel(p,18,volume,[p],72,613,5,stops);
 assert.deepEqual(snap,{dx:71,dy:612});
 assert.equal(snapPanel(p,18,volume,[p],72,613,5).dy,613);
});
