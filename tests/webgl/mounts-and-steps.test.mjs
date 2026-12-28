import test from 'node:test';
import assert from 'node:assert/strict';
import {balance} from '../../backend/v2/cabinet_assets/planner/assembly-distribution.mjs';
import {mountError,mountsFor} from '../../backend/v2/cabinet_assets/planner/room-mounts.mjs';
import {contourWalls} from '../../backend/v2/cabinet_assets/planner/room-contour.mjs';
import {installationSheet} from '../../backend/v2/cabinet_assets/planner/room-installation.mjs';
import {RoomSurveyEditor,measurementError,reconcileMeasurements} from '../../backend/v2/cabinet_assets/planner/room-survey.mjs';
const room=()=>({width:4000,height:2600,depth:3200,features:[],measurements:{walls:[],mounts:[
 {origin:[4000,3200],end:[0,3200],offset_mm:130.5,elevation_mm:1590,label:'Стойка <B>'}]}});
test('Mounts keep directed local axes on the front and on inclined walls during survey edits',()=>{
 const r=room(),m=r.measurements;
 assert.equal(measurementError(r),'');
 reconcileMeasurements(m,[]);
 assert.deepEqual(RoomSurveyEditor.prototype.collect.call({data:m}),m);
 assert.equal(mountsFor(r,contourWalls(r)[2])[0].mark,'К1');
 assert.match(installationSheet(r,[]),/Стойка &lt;B&gt;.*130,5.*1590/);
 m.contour={points:[[0,0],[4000,0],[4000,3200],[0,3200],[500,1500]],closed:true};
 m.mounts.push({origin:[0,3200],end:[500,1500],offset_mm:440,elevation_mm:350});
 assert.equal(measurementError(r),'');
 m.contour.points.reverse();
 assert.equal(mountError(r),'');
 m.contour.points[0][0]=501;
 assert.match(mountError(r),/изменилась/);
 assert.throws(()=>installationSheet(r,[]));
});
test('Mounts reject duplicate and out of range positions',()=>{
 const r=room(),m=r.measurements.mounts;
 m.push({...m[0]});
 assert.match(mountError(r),/уже есть/);
 m.pop();
 for(const x of [NaN,4000.1,10.0009,-1,null]){m[0].offset_mm=x;assert.ok(mountError(r));}
});
test('Per-step assignment preserves fractional cut lengths and never allows fractional screws',()=>{
 const screws={whole:true,unit:'pcs',qty:'4'},bar={whole:false,unit:'m',qty:'0.3'};
 assert.equal(balance(screws,[1,3]).issue,false);
 assert.equal(balance(screws,[1,2.4]).invalid,true);
 assert.equal(balance(screws,[1,4]).invalid,true);
 assert.equal(balance(screws,[1]).message,'3 шт.');
 assert.equal(balance(bar,[.1,.2]).issue,false);
 assert.equal(balance(bar,[.2,.11]).invalid,true);
 assert.equal(balance({qty:null},[0]).invalid,false);
});
