import assert from 'node:assert/strict';
import test from 'node:test';
import {buildReadySolution} from '../../backend/v2/cabinet_assets/planner/ready-solutions.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';

const part=(scene,key)=>scene.items.find(item=>item.item_id.endsWith(':'+key));

test('TITAN closed basket locations and façade clearances remain valid through the range of both hands',()=>{
  const bridge={supportsElevation:true,state:()=>({items:[]}),material:()=>null,template:()=>null};
  for(const [side,sign,article,levels] of [
    ['left',-1,'10050033',[110,324,114,328]],
    ['right',1,'10050034',[118,332,114,328]],
  ]){
    for(const [width,height,depth,face,filler] of [[936,636,520,450,40],[1004,850,550,500,100]]){
      const {scene}=buildReadySolution({bridge},'executions','corner-mechanism',{side,width,height,depth,face,filler});
      const adapter=new StateAdapter({...bridge,state:()=>scene});
      const door=part(scene,'mechanism-face'),strip=part(scene,'mechanism-filler');
      assert.equal(door.draft_execution.article,article);
      assert.equal(door.blank_thickness_mm,18);
      assert.equal(sign*(door.x-strip.x)-(face+filler)/2,3);
      const baskets=scene.items.filter(item=>item.item_id.includes(':titan-basket-'));
      assert.deepEqual(baskets.map(item=>item.elevation_mm),levels);
      assert.equal(part(scene,'titan-basket-outer-0').z,depth/2-230);
      assert.equal(part(scene,'titan-basket-inner-0').z,207-depth/2);
      for(const basket of baskets){
        assert.ok(Math.abs(basket.x)+basket.width/2<=width/2-18);
        assert.ok(Math.abs(basket.z)+basket.depth/2<=depth/2);
      }
      for(const item of scene.items)assert.equal(adapter.validate(item,scene.items,{checkMaterial:false}),'',item.name);
    }
  }
});
