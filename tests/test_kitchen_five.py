"""Kitchen settings must survive save and export, without leaking a private estimate."""
from io import BytesIO
import json
from pathlib import Path
import subprocess

from PIL import Image
from pydantic import TypeAdapter, ValidationError
from pypdf import PdfReader
import pytest

from backend.v2 import album_r05, kitchen_album
from backend.v2.assembly_documents import prepare
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import calculate
from backend.v2.wardrobe_library import Template
from tests.test_assembly_workshop import workshop_scene


def test_appliance_maps_dryer_and_library_survive_a_round_trip():
    source = """
    import {sample,exportScene} from './tests/webgl/kitchen-appliance-sample.mjs';
    import {moduleSnapshot} from './backend/v2/cabinet_assets/planner/kitchen-library.mjs';
    const cases=[], m={model:'QA 01',depth:550,width:564};
    for (const [id,conf] of [
      ['wall-dryer',{dryerLift:8,dryerInset:5,swing:'pair',height:900,width:800,dryerSide:'left'}],
      ['base-oven',{workshop:{mount:{...m,oven:570},ovenLayout:'drawer-top'},height:800}],
      ['tall-appliance',{workshop:{mount:{...m,oven:570,micro:410,microHand:'down'}},height:2200}],
      ['tall-fridge',{workshop:{mount:{...m,fridge:2064,hand:'left'}},height:2100}]
    ]){
      const {a,add,scene}=sample();
      add(id,conf);
      const spec=a.items[0].assistant_carcass.spec;
      cases.push([id,scene(),moduleSnapshot(spec),await exportScene(scene())]);
    }
    process.stdout.write(JSON.stringify(cases))
    """
    cases = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', source], cwd=Path(__file__).resolve().parents[1]
    ))
    for model, raw, template, export in cases:
        TypeAdapter(Template).validate_python(dict(kind='kitchen', name='QA', spec=template))
        raw['albumSettings'] = dict(order_number='QA-01', hide_prices=True)
        scene = Scene.model_validate(raw).model_dump(mode='json', exclude_none=True)
        Scene.model_validate(scene)
        assert scene['albumSettings']['hide_prices'] is True
        assert not export['skipped_non_bazis'] and not export.get('b3d_warnings')
        assert calculate(scene)['groups']['hardware']['rows']
        drawing = prepare(scene, production=True)
        assert drawing.modules and not drawing.unavailable
        niches = {n['name']: n for n in drawing.geometry['technical']['niches']}
        if model == 'wall-dryer':
            rack, = [r for r in export['items'] if r.get('fitting_id') == 'wall-dryer']
            assert rack['dryer_holes'] and rack['position']['y'] == scene['items'][0]['elevation_mm'] + 26
        elif model == 'tall-fridge':
            assert niches['Холодильник']['height'] == 2064
        else:
            assert niches['Духовка']['height'] == 570
            if model == 'tall-appliance':
                assert niches['СВЧ']['height'] == 410
                assert niches['СВЧ']['y'] == niches['Духовка']['y'] + 570 + 18
            else:
                floor, = [it for it in scene['items'] if it['item_id'].endswith(':bottom')]
                assert niches['Духовка']['y'] == floor['elevation_mm'] + 18
        spec = scene['items'][0]['assistant_carcass']['spec']
        if model == 'wall-dryer':
            assert spec['kitchenDryer']['lift'] == 8 and spec['kitchenDryer']['setback'] == 5
            spec['kitchenDryer']['setback'] = -1
        else:
            assert spec['workshop']['mount']['model'] == 'QA 01'
            spec['workshop']['mount']['width'] += 1
        with pytest.raises(ValidationError):
            Scene.model_validate(scene)


def test_customer_album_without_prices_does_not_include_a_quote_or_a_price_page():
    scene = workshop_scene()
    scene['albumSettings'] = dict(order_number='QA-02', hide_prices=True)
    stream = BytesIO()
    Image.new('RGB', (800, 600), '#eef3ee').save(stream, 'JPEG')
    hero = stream.getvalue()
    info = kitchen_album.price_summary(None)
    info.update(amount='98765 BYN', caption='Стоимость проекта 98765 BYN')
    quote = dict(currency='BYN', total=98765)
    modern = album_r05.client('Проект', scene, {}, {}, hero, False, quote, None, info, 'Тест', 7)
    assert info['hidden'] and 'amount' not in info and 'caption' not in info
    legacy = kitchen_album.render('Проект', scene, {}, hero, price=quote)
    for data in (modern, legacy):
        reader = PdfReader(BytesIO(data))
        text = ' '.join(p.extract_text() for p in reader.pages)
        assert '98765' not in text and 'BYN' not in text and 'Стоимость проекта' not in text
        if data is modern:
            assert len(reader.pages) == len(reader.outline) == info['pages'] == 4
            assert 'QA-02' in text and 'Прозрачные' in text
    assert quote['total'] == 98765
