"""Manual assembly is an additional document. Check real inputs, destinations and physical units."""
from io import BytesIO
from math import isclose

from pypdf import PdfReader
from reportlab.lib.units import mm

from backend.v2.assembly_documents import prepare
from backend.v2.manual_assembly_data import Module, entry_face
from backend.v2.production_drawing_geometry import build_views
from backend.v2.production_drawing_pack import render, response
from tests.test_assembly_workshop import gola_item, workshop_scene, blank


def shelf_case(n=4):
    def board(key, title, axis, x, y, w, h):
        values = blank('unit:'+key, title, [])
        values.update(width=w, height=h, x=x, z=0, depth=510, elevation_mm=y, blank_axis=axis,
                      blank_width_mm=510, blank_length_mm=h if axis=='side' else w,
                      assistant_carcass=dict(group_id='unit', name='Пенал с полками',
                              position=dict(x=0,z=0,elevation_mm=0,rotation=0),
                              spec=dict(width=600,height=2200,depth=510)))
        return values
    return {'items':[
        board('left','Стойка левая','side',-291,118,18,2082),
        board('right','Стойка правая','side',291,118,18,2082),
        board('top','Крыша','horizontal',0,2182,564,18),
        board('bottom','Дно','horizontal',0,100,600,18),
        *(board('shelf-'+str(i),'Полка '+str(i),'horizontal',0,118+i*360,564,18) for i in range(1,n+1))
    ]}
def native():
    return {'panels':[{'item':'unit:'+side, 'name':name, 'mark':'M1-'+mark, 'module':'M1', 'size':[510,2082,18],
             'material':'ЛДСП', 'holes':[dict(x=x,y=y,z=z,dx=0,dy=0,dz=1 if z==0 else -1,diameter=5,depth=12)
                 for x in (100,460) for y in levels]}
             for side,name,mark,z,levels in [('left','Стойка левая','01',0,[355,715,1075,1435]),
                                             ('right','Стойка правая','02',18,[355,715,1435])]]}


def manual(scene, report=None):
    data = render('Индивидуальный шкаф', scene, {}, version=8, native_report=report,
                  book='manual', edition=True)
    return PdfReader(BytesIO(data))


def test_side_zero_excludes_legs_and_bottom_and_does_not_imply_a_drill_axis():
    scene = shelf_case()
    original = prepare(scene, production=True)
    view, = build_views(original)[0]
    model = Module(view, {}, {}, lambda part: 'ДСП')
    assert model.zero == 118
    assert [s.low[1]-model.zero for s in model.levels] == [360, 720, 1080, 1440]
    assert not model.points
    page, = manual(scene).pages
    text = page.extract_text()
    assert 'Нет карты присадки БАЗИС' in text and 'не сверлить' in text
    assert 'Полка · низ 360' in text and 'ось крепежа' in text
    assert all(part['mark'] in text and part['name'] in text for part in view.data['parts'])
    assert text.count('2082 × 510') == 2 and text.count('564 × 510') == 5


def test_native_drill_entries_need_matching_board_face_and_transform():
    report = native()
    panel = report['panels'][0]
    first = panel['holes'][0]
    assert entry_face(first, panel['size']) == 'Z0'
    assert entry_face(dict(first, dz=-1), panel['size']) is None
    assert entry_face(dict(first, x=511), panel['size']) is None
    assert entry_face(dict(first, dx=.1, dz=.994987), panel['size']) is None
    view, = build_views(prepare(shelf_case(), report, production=True))[0]
    model = Module(view, {}, {p['mark']:p for p in report['panels']}, lambda part: 'ДСП')
    assert len(model.points['M1-01']) == 8 and len(model.points['M1-02']) == 6
    assert (410, 355, 'Правая', 5, 12) in model.points['M1-01']
    assert (50, 715, 'Левая', 5, 12) in model.points['M1-02']
    page, = manual(shelf_case(), report).pages
    text = page.extract_text()
    assert 'Сбоку · M1-01' in text and 'Сбоку · M1-02' in text
    assert 'Y 355 · X 50, 410 · Ø5 × 12' in text
    panel['holes'] = [dict(first, dz=-1)]
    pages = manual(shelf_case(), report).pages
    text = ' '.join(p.extract_text() for p in pages)
    assert 'БАЗИС XYZ 100 / 355 / 0' in text and 'вход ?' in text
    assert 'M1-01 · Правая · Y 355' not in text


def test_manual_book_is_additive_and_single_cabinet_keeps_worktop_profiles_and_hardware():
    scene = {'items':[gola_item()]}
    result = response('Моя кухня', scene, {}, {}, book='manual', version=9)
    assert result.headers['cache-control'] == 'private, no-store'
    assert 'MF_05_Manual_Assembly_A4.pdf' in result.headers['content-disposition']
    page, = PdfReader(BytesIO(result.body)).pages
    assert isclose(float(page.mediabox.width)/mm, 210, abs_tol=.001)
    assert isclose(float(page.mediabox.height)/mm, 297, abs_tol=.001)
    text = page.extract_text()
    for string in ('Моя кухня', 'Версия 9', 'M1-01', 'СТ1-19', 'GOLA L', 'GOLA C',
                   '60965', '60966', 'Вырез GOLA', 'Направляющая шариковая', '114797'):
        assert string in text


def test_overviews_link_each_module_both_ways_and_preserve_machining():
    pdf = manual(workshop_scene())
    assert len(pdf.pages) == 7
    assert len(pdf.outline) == 7
    destinations = [pdf.get_destination_page_number(item) for item in pdf.outline]
    assert destinations == list(range(7))
    refs = {p.indirect_reference.idnum:i for i, p in enumerate(pdf.pages)}
    for index, page in enumerate(pdf.pages):
        w, h = (297,210) if index < 2 else (210,297)
        assert isclose(float(page.mediabox.width)/mm,w,abs_tol=.001)
        assert isclose(float(page.mediabox.height)/mm,h,abs_tol=.001)
        links = {refs[a.get_object()['/Dest'][0].idnum] for a in page['/Annots']}
        assert links == (set(range(2,7)) | {1-index} if index < 2 else {0})
    texts = [' '.join(p.extract_text().split()) for p in pdf.pages]
    assert 'Общий вид и план' in texts[0] and 'Рентген и размеры' in texts[1]
    assert 'Паз 4 × 5' in texts[3] and 'отступ 46' in texts[3] and '13–587 из 600 · L 574' in texts[3]
    assert 'Запил 45°' in texts[4] and 'остаток 2' in texts[4]
    assert 'Четверть 13 × 2' in texts[5] and 'сквозная выборка' in texts[5]


def test_dense_drilling_map_has_readable_continuation_and_keeps_every_point():
    report = native()
    panel = report['panels'][0]
    panel['holes'] = [dict(panel['holes'][0], y=30*i+5) for i in range(60)]
    pages = manual(shelf_case(), report).pages
    assert len(pages) > 1
    text = ' '.join(' '.join(p.extract_text().split()) for p in pages)
    assert 'продолжение 2' in text
    for i in range(60):
        assert f'Y {30*i+5} · X 410' in text
