import test from 'node:test';
import assert from 'node:assert/strict';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {finishPalette,sideTape,withTape,tapeIssue} from '../../backend/v2/cabinet_assets/planner/panel-tapes.mjs';
import {applyStock} from '../../backend/v2/cabinet_assets/planner/panel-tapes-ui.mjs';
import {edgeEdit} from '../../backend/v2/cabinet_assets/planner/part-register.mjs';
import {panelTargets,setPanelDecor,syncPanelDecor} from '../../backend/v2/cabinet_assets/planner/panel-material-scope.mjs';

const board={...blankItem({item_id:'cab:left',axis:'side',length:800,partWidth:440,edges:'1100'}),blank_edge_thickness_mm:1,body_variant_id:'old'};
const tape={edge_id:'00000000-0000-4000-8000-000000000001',article:'T1',name:'PVC 1',thickness:1,width:23};
const normal={...tape,article:'T2',edge_id:'00000000-0000-4000-8000-000000000002'};
const mat={auto_edges:{1:normal},variant_id:'decor',thickness:18};

test('a manual edge wins only on its own side, can reset to automatic and cannot leak prices',()=>{
 const [it]=applyStock([board],0,{...tape,price:200});
 assert.equal(board.blank_edge_materials,undefined);
 assert.deepEqual(it.blank_edge_materials,[tape,null,null,null]);
 assert.equal(sideTape(it,0,mat).article,'T1');
 assert.equal(sideTape(it,1,mat).article,'T2');
 const [decor]=setPanelDecor([it],[it],mat);
 assert.deepEqual(decor.blank_edge_materials,it.blank_edge_materials);
 assert.equal(sideTape(decor,0,mat).article,'T1');
 assert.equal(sideTape(decor,1,mat).article,'T2');
 const palette=finishPalette([it,board],()=>mat);
 assert.equal(palette.list.length,2);
 assert.notEqual(palette.color(it,0),palette.color(it,1));
 assert.equal(palette.color(board,0),palette.color(it,1));
 assert.equal(withTape(it,0,null).blank_edge_materials,undefined);
 assert.equal(edgeEdit(it,0,false).blank_edge_materials,undefined);
 assert.match(tapeIssue(it,'0100'),/X1/);
 assert.throws(()=>edgeEdit(it,1,true,2),/толщина/);
 assert.throws(()=>applyStock([board,{...board,blank_thickness_mm:36}],0,tape),/Ширина/);
 assert.throws(()=>applyStock([board,{...board,blank_axis:'horizontal'}],0,tape),/ориентац/);
});
test('targets include only selected section and optional adjacent posts, preserve geometry, grain groups and other materials',()=>{
 const spec={sections:2,partFits:{left:{depth:412}}};
 const items=['left','shelf-0-0','divider-0','shelf-1-0','right','mezz-shelf-0-0'].map(id=>({...board,item_id:'cab:'+id,assistant_carcass:{spec,group_id:'cab'}}));
 const keys=items=>items.map(it=>it.item_id);
 const selected=panelTargets(items,items[0],'section-0');
 assert.deepEqual(keys(selected),['cab:shelf-0-0']);
 const more=panelTargets(items,items[0],'section-0',[],true);
 assert.deepEqual(keys(more),keys(items.slice(0,3)));
 assert.equal(panelTargets(items,items[0],'product').length,5);
 const next=syncPanelDecor(items,setPanelDecor(items,more,mat));
 assert.equal(next.length,6);
 for(const it of next){
  assert.equal(it.body_variant_id,keys(more).includes(it.item_id)?'decor':'old');
  assert.deepEqual(it.assistant_carcass.spec.partFits.left,{depth:412,material:'decor',stock:18});
 }
 assert.deepEqual(spec.partFits.left,{depth:412});
 assert.throws(()=>setPanelDecor(items,selected,{...mat,thickness:16}),/толщин/);
 const group=items.map(it=>({...it,blank_grain:{grid:{id:'grid'}}}));
 assert.throws(()=>setPanelDecor(group,[group[0]],mat),/рисунок/);
});
