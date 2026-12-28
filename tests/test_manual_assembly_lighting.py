"""The wiring supplement adds sheets but never changes the cabinet's own geometry."""
from math import ceil, dist

from reportlab.lib.units import mm

from backend.v2.manual_assembly_lighting import cabinet_frame, line_ends
from tests.test_manual_assembly import manual, shelf_case


def test_trim_light_uses_front_of_board_and_the_chosen_reference_edge():
    panel = dict(blank_axis='back', blank_length_mm=300, blank_width_mm=140, depth=18)
    cut = dict(edge='x1', face=1, width=17, offset=70, start=20, end=10)
    assert line_ends(panel, cut, (0, 100, 25)) == ((-130, 178.5, 34), (140, 178.5, 34))
    cut.update(edge='x0', face=0)
    assert line_ends(panel, cut, (0, 100, 25)) == ((-130, 161.5, 16), (140, 161.5, 16))


def lighting_scene(count=3, *, route=None, angle=0):
    scene = shelf_case()
    circuits = {
        'g2': dict(control='wave', place='roof', power=[160, 2210, -180],
                   sensor=[-280, 870, 230], supply='75056'),
        'g3': dict(control='external', place='back', power=[-180, 2140, -260]),
    }
    meta = scene['items'][0]['assistant_carcass']
    spec = meta['spec']
    spec.update(elevation=0, lighting={}, lightKit=dict(control='touch', circuits=circuits))
    meta['position'].update(x=1450, z=-900, elevation_mm=80, rotation=angle)
    for item in scene['items']:
        item['assistant_carcass'] = meta
        x, z = item['x'], item['z']-15
        dx, dz = {0: (x, z), 90: (-z, x), 180: (-x, -z), 270: (z, -x)}[angle]
        item.update(x=1450+dx, z=-900+dz, elevation_mm=item['elevation_mm']+80, rotation=angle)
    for i, index in enumerate([0, 4, 5, 6, 7, 2, 1, 3][:count]):
        item = scene['items'][index]
        circuit = 'g3' if i == 2 and count == 3 else 'g2'
        key = item['item_id'].split(':')[1]
        face = 1 if key == 'right' else 0
        setting = dict(circuit=circuit, exitEnd=i % 2 == 0, system='aq-4x8', face=face,
                       anchor='front', offset=45, start=10, end=20)
        if route is not None:
            setting['route'] = route
        elif i == 1:
            setting['route'] = [[175, 478, -180], [175, 2170, -180]]
        spec['lighting'][key] = [setting]
        item['blank_machining'].append(dict(kind='groove', face=face, edge='x1', width=4,
                                            depth=8, offset=45, start=10, end=20, lightSystem='aq-4x8'))
    return scene


def wiring_sheets(pdf):
    return [p for p in pdf.pages if 'Схема подключения подсветки' in p.extract_text()]


def test_wiring_supplement_follows_project_groups_and_links_to_original_module():
    pdf = manual(lighting_scene(angle=90))
    first, second = wiring_sheets(pdf)
    assert first.indirect_reference == pdf.pages[-2].indirect_reference
    text = ' '.join(first.extract_text().split())
    for word in ('Группа 2', 'Взмах руки', '81771', 'БП 75056', 'Разветвитель 78715', '92641',
                 'На крыше', '-280 / 870 / 230', 'M1-01', 'M1-05', 'Л1', 'Л2',
                 '-282 / 2180 / 208', '-272 / 478 / 208', '175 / 2170 / -180',
                 'Вид сверху', 'Правая пласть', '45 мм от переднего торца'):
        assert word in text
    assert 'Группа 3' in second.extract_text() and 'Внешнее управление' in second.extract_text()
    assert '81771' not in second.extract_text() and '78715' not in second.extract_text()
    path = [(-272, 478, 208), (175, 478, -180), (175, 2170, -180), (160, 2210, -180)]
    assert str(ceil(sum(dist(a, b) for a, b in zip(path, path[1:]))))+' мм' in text
    assert 'Свыше 2 м' in text
    for p in (first, second):
        assert abs(float(p.mediabox.width)/mm - 210) < .001
        assert p['/Annots'][0].get_object()['/Dest'][0].idnum == pdf.pages[0].indirect_reference.idnum
    assert 'Схема подключения подсветки' not in pdf.pages[0].extract_text()


def test_exit_is_in_preview_coordinates_after_room_placement_and_uses_actual_groove():
    for angle in (0, 90, 180, 270):
        items = lighting_scene(angle=angle)['items']
        spec = items[0]['assistant_carcass']['spec']
        frame = cabinet_frame(items, spec)
        ends = line_ends(items[0], items[0]['blank_machining'][0], frame['unit:left'])
        assert ends == ((-282, 128, 208), (-282, 2180, 208))
        assert not cabinet_frame(items[1:], spec)


def test_long_routes_continue_without_losing_points_or_splitting_a_line():
    points = [[-250.25+i, 300.75+i*45, -203.25] for i in range(24)]
    pdf = manual(lighting_scene(6, route=points))
    sheets = wiring_sheets(pdf)
    assert len(sheets) >= 2
    text = ' '.join(' '.join(p.extract_text().split()) for p in sheets)
    assert text.count('24. -227,25 / 1335,75 / -203,25') == 6
    assert text.count('Выход ·') == 6
    assert all(f'{i} из {len(sheets)}' in p.extract_text() for i, p in enumerate(sheets, 1))


def test_legacy_and_short_cuts_do_not_invent_coordinates_or_equipment():
    scene = lighting_scene(2)
    spec = scene['items'][0]['assistant_carcass']['spec']
    spec.pop('lighting')
    spec.pop('lightKit')
    scene['items'][4]['blank_machining'][0].update(end=534)
    auto, short = wiring_sheets(manual(scene))
    assert 'Автогруппа' in auto.extract_text() and 'Сенсорная кнопка' in auto.extract_text()
    assert 'Выход · уточнить' in auto.extract_text() and 'К БП · уточнить' in auto.extract_text()
    assert 'Без подключения' in short.extract_text() and 'требуется 25 мм' in short.extract_text()
    assert '75055' not in short.extract_text()


def test_quote_split_is_explicit_and_unavailable_supply_is_not_printed_as_selected():
    scene = lighting_scene(7)
    settings = scene['items'][0]['assistant_carcass']['spec']['lightKit']
    settings['circuits']['g2']['supply'] = '0000'
    sheets = wiring_sheets(manual(scene))
    text = ' '.join(p.extract_text() for p in sheets)
    assert 'блок 1 из 2' in text and 'блок 2 из 2' in text
    assert 'Точки общие для группы' in text and 'БП 0000' not in text
    assert 'Автоподбор заменил выбранный БП' in text
