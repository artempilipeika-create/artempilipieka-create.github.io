from io import BytesIO

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from pypdf import PdfReader

from backend.v2 import assembly_documents, constructor_cutlist, constructor_document, constructor_orders
from backend.v2.production_drawing_pack import render
from backend.v2.three_d_api import FurnitureItem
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
