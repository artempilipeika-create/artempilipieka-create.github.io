import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync, existsSync} from 'node:fs';

const require = createRequire(import.meta.url);
const {initial, limits, width, move, seam, presets, tex} =
  require('../../backend/v2/ui_assets/studio/design.js');
const root = new URL('../../backend/v2/ui_assets/', import.meta.url);

test('Studio keeps the full 3 m run and the selected module when resizing or reordering', () => {
  const assembly = initial('ward');
  width(assembly, 1200);
  assert.deepEqual(assembly.sections.map(s=>s.w), [900,1200,900]);
  seam(assembly,1,-170);
  assert.deepEqual(assembly.sections.map(s=>s.w), [900,1030,1070]);
  Object.assign(assembly.sections[1], {mat:2, show:true});
  assert.equal(move(assembly,1,0),true);
  assert.deepEqual(assembly.sections[0],{id:1,w:1030,mat:2,show:true});
  assert.equal(assembly.selected,1);
});

for (const type of ['ward','kit']) {
  test('Studio width boundaries and swaps, '+type, () => {
    const assembly=initial(type);
    const check = () => {
      assert.deepEqual(assembly.sections.map(s=>s.id).sort(),[0,1,2]);
      assert.equal(assembly.sections.reduce((sum,s)=>sum+s.w,0),3000);
      for (const {id,w} of assembly.sections) {
        assert.ok(w>=presets[type].minimum[id] && w<=1200);
        assert.equal(w%10,0);
      }
      if(type==='kit') assert.equal(assembly.sections[2].id,2);
    };
    for(const i of [1,2,0]) {
      assembly.selected=i;
      for(const size of [0,650,860,970,1200,2000]) {
        const [low,high]=limits(assembly,i);
        width(assembly,size);
        assert.equal(assembly.sections.find(s=>s.id===i).w,Math.min(high,Math.max(low,size)));
        check();
        for(const shift of [2500,-2500,120,0,-80]) {
          seam(assembly,0,shift);
          seam(assembly,1,-shift);
          check();
        }
        move(assembly,0,1);
        assert.equal(move(assembly,1,2),type!=='kit');
        check();
      }
    }
  });
}

test('Public studio keeps the module preview, existing routes and local finishes',()=>{
  const page=readFileSync(new URL('3d/index.html',root),'utf8');
  for(const marker of ['id="showroom-stage"', 'id="showroom-start"', 'id="scene"', 'href="/constructor"', 'data-account-link']) assert.ok(page.includes(marker),marker);
  for(const name of ['dressing.webp','kitchen.webp','storage.webp', ...tex.map(x=>x[0])]) {
    assert.ok(existsSync(new URL('studio/'+name,root)),name);
  }
  assert.ok(!page.includes('chatgpt.site'));
});
