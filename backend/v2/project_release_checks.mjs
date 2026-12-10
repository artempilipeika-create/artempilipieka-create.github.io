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
  room:['size',false], survey:['size',true], 'survey-detail':['size',true],
  dimensions:['size',false], placement:['collision',false], 'room-object':['collision',false],
  opening:['collision',true], 'opening-unknown':['collision',true],
  'gola-review':['manual',true], 'native-adjustment':['manual',true], 'native-legs':['manual',true],
  'native-identity':['article',false], 'counter-joint':['manual',true], 'counter-native':['manual',true],
  'plinth-row':['size',false], 'wall-finish':['size',false],
};
const selected=issues.flatMap(issue => {
  const spec=checks[issue.code];
  if(!spec)return [];
  return [{code:issue.code,category:spec[0],confirmable:spec[1],item_id:issue.itemId,reason:issue.message}];
});
const seen=new Set();
for(const item of scene.items||[]){
  const production=sourceProduction(item);
  const model=item.assistant_carcass?.spec?.kitchenModel;
  const id=item.assistant_carcass?.group_id||item.item_id;
  const equipment=production?.dishwasher||production?.constraints?.niche_height_mm||
    production?.tall?.family==='appliance'||production?.modern?.family==='fridge'||
    ['base-dishwasher','base-oven','tall-appliance','tall-fridge'].includes(model);
  if(!equipment||seen.has(id))continue;
  seen.add(id);
  selected.push({code:'appliance-layout',category:'appliance',confirmable:true,item_id:item.item_id,
    reason:'Подтвердите модель техники и её монтажную схему, габарит ниши и зазоры.'});
}
process.stdout.write(JSON.stringify(selected));
