import test from 'node:test';
import assert from 'node:assert/strict';
import D from '../../backend/v2/ui_assets/studio/design.js';
import {nativeStudio} from '../../backend/v2/studio_native.mjs';
import {BLANK_SOURCES} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';

const project = type => ({design:D.initial(type), project:'Студия', note:''});

for (const type of ['slide','rack','ward','kit']) {
  test('Studio native dimensions, donors and drawer blocks · '+type, () => {
    const {width,height,depth} = D.bounds(D.initial(type));
    for (const dims of [null,[width[0],height[0],depth[0]],[width[1],height[1],depth[1]],
      [3010,type === 'kit' ? 859 : 2199,599]]) {
      const data = project(type), s = data.design;
      if (dims) ['width','height','depth'].forEach((axis,i) => D.setDimension(s,axis,dims[i]));
      const out = nativeStudio(data);
      assert.equal(out.editable_b3d,true);
      assert.deepEqual(out.dimensions_mm,dims ?? [D.total(s),s.height,s.depth]);
      assert.deepEqual(out.room,D.dimensions(s));
      const {items} = out;
      assert.equal(Math.max(...items.map(r => r.position.x+r.target.width/2)),D.total(s));
      assert.equal(Math.max(...items.map(r => r.position.y+r.target.height)),s.height);
      assert.equal(Math.max(...items.map(r => r.position.z+r.target.depth/2)),s.depth-(type==='ward'?21:0));
      for (const row of items) {
        const donor = BLANK_SOURCES[row.blank.edge_code];
        assert.equal(row.source_file,donor.file);
        assert.equal(row.source_sha256,donor.sha256);
        assert.ok(row.blank.length <= 3000);
      }
      const drawers = items.map(r => r.cabinet_block.drawer_key).filter(Boolean);
      assert.equal(new Set(drawers).size,3);
      assert.equal(drawers.length,15);
      if (D.total(s)>3000 && ['kit','slide'].includes(type)) {
        const seams = [s.sections[0].w,s.sections[0].w+s.sections[1].w];
        const halves = items.filter(r => /^(Столешница|Цоколь нижнего ряда|Направляющая)/.test(r.name));
        assert.equal(halves.length,4);
        assert.equal(halves.filter(r => seams.includes(r.position.x-r.target.width/2)).length,2);
        assert.ok(out.b3d_warnings.some(msg => msg.includes('3000')));
      }
      if (type==='slide') {
        s.offset = [0,0,D.tracks(s).end];
        assert.deepEqual(nativeStudio(data).items,items);
      }
    }
  });
}

test('Studio native rejects invalid dimensions, section layout and supplied native data', () => {
  for (const change of [
    p => p.design.height=2701, p => p.design.depth='660', p => p.design.sections[0].w=601,
    p => p.design.sections[1].id=0, p => p.design.sections[0].mat=12, p => p.design.doors=[0,1,6],
    p => p.design.offset=[0,0,10], p => p.design.type='constructor', p => p.items=[],
    p => p.design.sections[0].source_file='other.fr3d', p => p.project='a'.repeat(71), p => p.note={},
  ]) {
    const data = project('slide');
    change(data);
    assert.throws(() => nativeStudio(data),/Проверьте параметры проекта/);
  }
  const kitchen = project('kit');
  kitchen.design.sections.reverse();
  assert.throws(() => nativeStudio(kitchen),/Проверьте параметры проекта/);
});
