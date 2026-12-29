from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from pypdf import PdfReader

from backend.v2 import assembly_documents, constructor_cutlist, constructor_document, constructor_orders
from backend.v2.production_drawing_pack import render
from backend.v2.three_d_api import FurnitureItem
from backend.v2.assistant_model import PanelOpening
from tests.test_assembly_workshop import blank


def scene():
    item = blank('demo-panel', 'Полка с вырезами', [
        dict(kind='groove', edge='x0', width=4, depth=5, face=0, offset=10)])
    item.update(body_variant_id=None,base='wall',base_height=0,worktop_thickness=0,body_height=18,
                drawers=0,layout='doors',handles='handleless',blank_edge_thickness_mm=1,blank_cutouts=[
        dict(kind='rect', x=50, y=40, w=110, h=60, fromX=True, fromY=False, r=6),
        dict(kind='circle', x=50, y=40, w=50, h=50, fromX=False, fromY=True)])
    return {'items': [item]}


def test_manual_opening_persists_and_fails_closed_before_native_export():
    item = scene()['items'][0]
    saved = FurnitureItem.model_validate(item).model_dump(mode='json')
    assert saved['blank_cutouts'] == item['blank_cutouts']
    assert saved['blank_machining'] == item['blank_machining']
    opening = item['blank_cutouts'][0]
    for change in (dict(x=0), dict(y=-8), dict(w=590), dict(kind='circle'), dict(r=50)):
        with pytest.raises(ValidationError):
            FurnitureItem.model_validate(dict(item,blank_cutouts=[{**opening,**change}]))
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(dict(item,blank_cutouts=[opening,opening]))
    for editable in (True, False):
        with pytest.raises(ValueError,match='БАЗИС'):
            constructor_document.render_document({'scene':scene()}, {}, editable_b3d=editable)


def test_station_requires_a_complete_opening_panel_and_a_compatible_importer():
    from backend.v2 import b3d_station
    panel = dict(schema=3, openings_confirmed=True, openings=scene()['items'][0]['blank_cutouts'])
    item = dict(blank=panel, source_file='test.fr3d', source_sha256='0'*64)
    doc = dict(format='martin-forest-bazis-native-v24', minimum_importer='9.9.104', items=[item])
    assert b3d_station.project(doc)
    for change in (dict(schema=1), dict(openings_confirmed=False), dict(openings=[])):
        with pytest.raises(HTTPException):
            b3d_station.project(dict(doc, items=[dict(item, blank={**panel, **change})]))
    with pytest.raises(HTTPException):
        b3d_station.project(dict(doc, minimum_importer='9.9.103'))
    with pytest.raises(HTTPException):
        b3d_station.editable_input(dict(doc, items=[item, dict(item, source_file=None)]))


def test_openings_reach_a3_manual_a4_and_cut_list_with_the_same_geometry():
    data = scene()
    docs = assembly_documents.prepare(data,production=True)
    job, = assembly_documents.machining_jobs(docs.modules)
    a, b, groove = job['operations']
    assert a['bounds'] == [421.5,40,531.5,100] and a['radius'] == 6
    assert b['bounds'] == [50,510,100,560] and groove['kind']=='groove'
    a3=assembly_documents.render('Полка',data,{},machining=True)
    a4=render('Полка',data,{},version=1,book='manual')
    for pdf in (a3,a4):
        text = ' '.join(' '.join(p.extract_text().split()) for p in PdfReader(BytesIO(pdf)).pages)
        assert 'Прямоугольный вырез' in text and 'Круглое отверстие' in text
        assert '421,5' in text and 'R6' in text
    notes = str(constructor_cutlist.groups_for(data, {}))
    assert '110 × 60 R6' in notes and 'X421.5 Y40' in notes
    assert 'Круглое отверстие' in notes and 'согласовать' in notes


def test_internal_arcs_and_exact_edge_lengths():
    from math import pi
    from backend.v2.part_pricing import operations
    data=dict(kind='polygon',x=50,y=40,w=90,h=60,fromX=True,fromY=False,r=6,cutterDiameter=12,
              vertices=[[0,0],[90,0],[90,30],[50,30],[50,60],[0,60]], bands={'A1':.8,'P1':1})
    cut=PanelOpening.model_validate(data)
    segments=cut.segment_lengths()
    assert len(segments)==11 and 'A4' not in segments
    assert segments['A1']==pytest.approx(3*pi) and segments['P1']==pytest.approx(78)
    assert segments['P4']==pytest.approx(24)
    for bad in ({'r':16},{'cutterDiameter':13},{'bands':{'A4':1}},{'r':0}):
        with pytest.raises(ValidationError):
            PanelOpening.model_validate({**data,**bad})
    source=scene()
    source['items'][0]['blank_cutouts']=[data]
    assert any('R6' in text and 'Ø12' in text for text in operations({},source['items'][0]))
    notes=str(constructor_cutlist.groups_for(source, {}))
    assert 'Дуги R6' in notes and 'Дуга A1' in notes and 'Ø12' in notes


def test_unapproved_openings_never_enter_workshop_queue():
    class Connection:
        def execute(self, query, values):
            assert query.strip().startswith('SELECT scene')
            return self

        def fetchone(self):
            return {'scene': scene()}

    with pytest.raises(HTTPException) as exc:
        constructor_orders.queue_handoff(Connection(), None, 'order', None, None, False, None)
    assert exc.value.status_code == 422 and 'БАЗИС' in str(exc.value.detail)


def test_opening_bands_follow_exposed_segments_and_reject_void_edges():
    op = dict(kind='notch', x=0, y=40, w=110, h=60, fromX=True, fromY=False)
    cut = PanelOpening.model_validate({**op, 'bands':{'X0':0, 'Y1':1, 'Y0':.8}})
    assert cut.segment_lengths() == {'X0':60, 'Y0':110, 'Y1':110}
    for bands in ({'X1':2}, {'X1Y1':1}, {'Y1':True}, {'Y1':'2'}, {'Y1':1.2}, {'loop':1}, {}):
        with pytest.raises(ValidationError):
            PanelOpening.model_validate({**op, 'bands':bands})
    corner = PanelOpening.model_validate(dict(op, kind='corner',y=0,bands={'X0':1,'Y1':2}))
    assert set(corner.segment_lengths()) == {'X0','Y1'}
    capsule = dict(op,kind='rect',x=40,r=30)
    assert set(PanelOpening.model_validate(capsule).segment_lengths()) == {
        'X0Y0', 'X0Y1', 'X1Y0', 'X1Y1', 'Y0', 'Y1'}
    with pytest.raises(ValidationError):
        PanelOpening.model_validate(dict(capsule,bands={'X0':1}))
    ellipse = PanelOpening.model_validate(dict(op,kind='oval',x=40,bands={'loop':1}))
    assert ellipse.segment_lengths()['loop'] == pytest.approx(272.84,abs=.1)


def test_individual_bands_persist_export_and_stay_blocked_in_bazis():
    data=scene()
    item=data['items'][0]
    rect,circle=item['blank_cutouts']
    rect['bands']={'X0':0,'Y1':.8,'X1Y0':2}
    circle['bands']={'loop':1}
    assert FurnitureItem.model_validate(item).model_dump(mode='json')['blank_cutouts']==item['blank_cutouts']
    jobs = assembly_documents.machining_jobs(assembly_documents.prepare(data,production=True).modules)
    bands = {b['id']:b for b in jobs[0]['operations'][0]['bands']}
    assert bands['X0']['points']==[[421.5,94],[421.5,46]]
    assert bands['X0']['thickness']==0 and bands['Y1']['thickness']==.8
    assert len(bands['X1Y0']['points'])==9
    a3=assembly_documents.render('Полка',data,{},machining=True)
    text=' '.join(' '.join(p.extract_text().split()) for p in PdfReader(BytesIO(a3)).pages)
    for label in ('ПВХ 0,8 мм','ПВХ 2 мм','X1Y0','Без кромки','контур'):
        assert label in text
    notes=str(constructor_cutlist.groups_for(data, {}))
    for label in ('X0 · 48 мм · без кромки','Дуга X1Y0 · 9,42 мм · ПВХ 2 мм','Весь контур · 157,08 мм'):
        assert label in notes
    with ZipFile(BytesIO(constructor_cutlist.render('Полка',data,{}))) as bundle:
        sheet=ET.fromstring(bundle.read('xl/worksheets/sheet1.xml'))
        cell=sheet.find('.//{*}c[@s="16"]')
        assert cell is not None and 'Дуга X1Y0' in ''.join(cell.itertext())
        styles=ET.fromstring(bundle.read('xl/styles.xml')).find('{*}cellXfs')
        assert len(styles)==int(styles.get('count'))
        assert styles[16].find('{*}alignment').get('wrapText')=='1'
    for editable in (True,False):
        with pytest.raises(ValueError,match='БАЗИС'):
            constructor_document.render_document({'scene':data},{},editable_b3d=editable)


def test_only_assigned_opening_tape_gets_a_manual_price_review():
    from backend.v2.wardrobe_estimate import calculate
    data=scene()
    data['items'][0]['blank_cutouts'][0]['bands']={'Y1':.8,'X0':.8,'X1':0}
    quote=calculate(data,0,'2026-12-28')
    review=[r for r in quote['groups']['work']['rows'] if r['key'].startswith('manualOpeningBand:')]
    assert len(review)==1 and review[0]['qty']==pytest.approx(.146)
    assert 'Согласовать' in review[0]['reason'] and not quote['complete']
