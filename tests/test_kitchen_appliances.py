"""Production paths for the appliance rows, without customer data or external services."""
from collections import Counter
import json
from pathlib import Path
import subprocess

from backend.v2.assembly_documents import prepare, machining_jobs
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import calculate


def test_appliance_pricing_drawings_and_native_agree():
    javascript = """
    import {sample,exportScene} from './tests/webgl/kitchen-appliance-sample.mjs';
    import {setup} from './tests/webgl/hood-sample.mjs';
    import {routeDraft} from './backend/v2/cabinet_assets/planner/hood-project.mjs';
    const result=[];
    for(const ovenLayout of ['oven-top','drawer-top','closed-top']){
      const {add,scene}=sample();
      add('base-dishwasher',{width:450,handle:'118124'});
      add('base-oven',{workshop:{ovenLayout},handle:'118124',height:720});
      result.push([ovenLayout,scene(),await exportScene(scene())]);
    }
    const {a,owner}=setup({y:2250});
    const {items}=routeDraft(a,owner,{target:'slot',cover:'box'});
    for(const it of items)it.body_variant_id=it.blank_thickness_mm===3?'fb7b270e-66ad-5411-affc-5717b1adf0d6':'df751abe-1905-48be-8f81-680d26665f10';
    const sc={room:a.room,items,schema_version:2};
    result.push(['hood',sc,await exportScene(sc)]);
    for (const construction of ['split','through']){
      const hood={construction,fullShelves:true,levels:4,
        ...(construction==='split'?{independent:true}:{}),
        openings:{left:{gaps:[220,180,180,180,null],locks:[0]},
          ...(construction==='split'?{right:{gaps:[170,190,180,220,null],locks:[3]}}:{})}};
      const next=setup({mezz:false,height:1340,hood});
      const parts=routeDraft(next.a,next.owner,{target:''}).items;
      for(const it of parts)it.body_variant_id=it.blank_thickness_mm===3?'fb7b270e-66ad-5411-affc-5717b1adf0d6':'df751abe-1905-48be-8f81-680d26665f10';
      const plan={room:next.a.room,items:parts,schema_version:2};
      result.push([construction,plan,await exportScene(plan)]);
    }
    process.stdout.write(JSON.stringify(result))
    """
    cases = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', javascript], cwd=Path(__file__).resolve().parents[1]
    ))
    for layout, data, export in cases:
        scene = Scene.model_validate(data).model_dump(mode='json', exclude_none=True)
        Scene.model_validate(scene)
        assert not export['skipped_non_bazis'] and not export.get('b3d_warnings')
        native = export['items']
        hardware = {r['article']: r for r in calculate(scene)['groups']['hardware']['rows']}
        joints = sum(i.get('joint_part') == 'confirmat' for i in native)
        assert joints == hardware['73116']['qty'] > 0 and hardware['73116']['amount'] > 0
        album = prepare(scene)
        assert machining_jobs(album.modules)
        if layout in ('hood', 'through', 'split'):
            openings = [cut for module in album.modules for part in module['parts']
                        for cut in ((part.get('drawing') or {}).get('workshop') or {}).get('through', [])
                        if cut['kind'] == 'vent']
            vents = [i['blank']['vent'] for i in native if (i.get('blank') or {}).get('vent')]
            assert len(vents) == len(openings) == {'hood': 7, 'through': 6, 'split': 2}[layout]
            if layout == 'hood':
                assert any(row['item_id'].endswith(':vent-turn-r') and row['blank_vent'] for row in scene['items'])
            else:
                sheets = [i for i in scene['items'] if ':shelf-vent-' in i['item_id']]
                assert len(sheets) == (5 if layout == 'through' else 9)
                assert all(i['blank_shelf'] == 'board/confirmat' and i['blank_edge_code'] == '1111' for i in sheets)
            cams = sum(i.get('joint_part') == 'cam' for i in native)
            assert cams == hardware['108917']['qty'] == hardware['88567']['qty'] > 0
            assert hardware['108917']['amount'] > 0 and hardware['88567']['amount'] > 0
            assert any(i.get('joint_part') == 'cam' and i.get('joint_back_face') for i in native)
            assert Counter((v['u'], v['v']) for v in vents) == Counter((c['u'], c['v']) for c in openings)
            assert all(c['diameter'] == 160 and len(c['outline']) == 2 for c in openings)
            continue
        assert export['minimum_importer'] == '9.9.93'
        end, = [i for i in scene['items'] if (i.get('kitchen_trim') or {}).get('appliance')]
        assert end['height'] == 820 and end['elevation_mm'] == 0
        front, = [i for i in scene['items'] if i['item_id'].endswith(':oven-fixed')]
        assert front['assistant_carcass']['spec']['workshop']['ovenLayout'] == layout
        cuts = {i['blank_item_id']: i['blank']['cut'] for i in native if i.get('blank')}
        assert cuts[end['item_id']]['length'] == 820
        assert cuts[front['item_id']]['length'] == (65 if layout == 'oven-top' else 74)
        assert hardware['12867']['qty'] == 4 and hardware['12867']['amount'] > 0
        assert sum(i.get('joined_panel_id') == front['item_id'] for i in native) == 4
