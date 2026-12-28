import test from 'node:test';
import assert from 'node:assert/strict';
import {tabWarning} from '../../backend/v2/cabinet_assets/planner/project-safety.mjs';
test('activity is scoped to the current product, stale revisions to its project',()=>{
 const local={project:'p',unit:'a',version:7};
 assert.equal(tabWarning(local,[{...local,project:'q',editing:true,version:9}]),'');
 assert.equal(tabWarning(local,[{...local,unit:'b',editing:true}]),'');
 assert.match(tabWarning(local,[{...local,editing:true}]),/редактируется/);
 assert.match(tabWarning(local,[{...local,unit:'b',version:8}]),/новая редакция/);
 assert.equal(tabWarning({},[local]),'');
});
