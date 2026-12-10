import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {MM_TO_WORLD} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {buildReadySolution} from '../../backend/v2/cabinet_assets/planner/ready-solutions.mjs';
import {planSinkDrawer,sinkBottomOutline,sinkGuideLengths,sinkLegraboxFasteners,sinkLegraboxFittings}
 from '../../backend/v2/cabinet_assets/planner/sink-legrabox.mjs';

const dimensions={width:800,height:720,depth:550,guideLength:500,cutWidth:240,cutDepth:230,cutOffset:0};

test('the bottom outline preserves the Blum blank envelope and subtracts only the cutout area',()=>{
 const plan=planSinkDrawer({...dimensions,cutOffset:41});
 const outline=sinkBottomOutline(plan.bottomWidth,plan.bottomDepth,plan.draft);
 const signedArea=outline.reduce((sum,[x,z],i)=>{
  const [nextX,nextZ]=outline[(i+1)%outline.length];
  return sum+x*nextZ-z*nextX;
 },0)/2;
 assert.deepEqual(outline.slice(3,7),[[161,-245],[161,-15],[-79,-15],[-79,-245]]);
 assert.equal(Math.abs(signedArea),729*490-240*230);
 assert.deepEqual([plan.leftWing,plan.rightWing,plan.frontWeb],[285.5,203.5,260]);
 const tight=planSinkDrawer({...dimensions,depth:505});
 assert.equal(tight.bottomCentreZ-tight.bottomDepth/2,-505/2+5);
 assert.throws(()=>planSinkDrawer({...dimensions,guideLength:350,cutDepth:250}),/Перед вырезом/);
});

test('the live 3D bottom moves the plumbing gap without filling it with a render mesh',()=>{
 const adapter={bridge:{template:()=>null,material:()=>null,state:()=>({items:[]})}};
 for(const offset of [-40,40]){
  const {scene}=buildReadySolution(adapter,'executions','sink-u-drawer',{cutOffset:offset});
  const item=scene.items.find(item=>item.item_id.endsWith(':u-base'));
  const factory=new MeshFactory({room:scene.room,material:()=>null},()=>{});
  const group=factory.buildBlank(item);
  try{
   group.updateMatrixWorld(true);
   const firstMesh=group.children[0];
   const intersects=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,600,item.z+z)
    .multiplyScalar(MM_TO_WORLD),new THREE.Vector3(0,-1,0)).intersectObject(firstMesh).length>0;
   assert.equal(intersects(Math.sign(offset)*120,-160),false);
   assert.equal(intersects(-Math.sign(offset)*120,-160),true);
   assert.equal(intersects(offset,60),true);
   assert.equal(group.userData.visualApproximation,true);
  }finally{
   factory.release(group);
   factory.dispose();
  }
 }
});

test('the separate Blum DQBONY reference lists handed pairs and the screw-on fixings by nominal length',()=>{
 for(const length of sinkGuideLengths){
  const fixtures=sinkLegraboxFittings(length);
  assert.deepEqual(fixtures.map(({article,quantity})=>[article,quantity]),[
   [`750.${length}1S`,1],[`770M${length}2S`,2],['ZB7M000S',2],['ZF7M7002',4],
  ]);
 }
 assert.throws(()=>sinkLegraboxFittings(490),/каталожную длину/);
 assert.deepEqual(sinkLegraboxFasteners.map(({article,diameter,length})=>[article,diameter,length]),
  [['61D.1500',4,15],['609.1500',3.5,15],[undefined,4,15]]);
});
