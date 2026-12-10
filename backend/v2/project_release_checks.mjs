import {readFileSync} from 'node:fs';
import {sourceProduction} from './cabinet_assets/planner/furniture-core.mjs';
import {checkProject} from './cabinet_assets/planner/project-checks.mjs';

const scene=JSON.parse(readFileSync(0,'utf8'));
const template=item=>{
  const production=sourceProduction(item);
  return production?{id:item.bazis_id,source_sha256:production.source_sha256,production}:null;
};
const {issues}=checkProject(scene,{template,estimate:{missing:0,modules:[]}});

// Price and catalogue checks are already tied to the published quotation.
const checks={
  room:['size',false], survey:['size',true], 'survey-detail':['size',true], 'survey-confirmation':['size',false],
  dimensions:['size',false], placement:['collision',false], 'room-object':['collision',false],
  opening:['collision',true], 'opening-unknown':['collision',true],
  'opening-filler':['collision',false], 'drawer-hinge':['collision',false], 'mezzanine-ceiling':['collision',false],
  'appliance-layout':['appliance',true], 'appliance-niche':['appliance',false],
  'dishwasher-plinth':['collision',false], 'dishwasher-plinth-data':['appliance',true],
  'lift-data':['appliance',true], 'lift-load':['appliance',false],
  'gola-review':['manual',true], 'native-adjustment':['manual',true], 'native-legs':['manual',true],
  'native-identity':['article',false], 'counter-joint':['manual',true], 'counter-native':['manual',true],
  'draft-execution':['manual',false], 'draft-opening':['collision',false], 'laundry-door-clearance':['collision',false],
  'plinth-row':['size',false], 'wall-finish':['size',false],
};
const selected=issues.flatMap(issue => {
  const spec=checks[issue.code];
  if(!spec)return [];
  return [{code:issue.code,category:spec[0],confirmable:spec[1],item_id:issue.itemId,reason:issue.message}];
});
process.stdout.write(JSON.stringify(selected));
