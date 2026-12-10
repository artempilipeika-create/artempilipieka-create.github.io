from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.assembly_documents import prepare
from backend.v2.constructor_cutlist import groups_for
from backend.v2.constructor_document import render_document
from backend.v2.three_d_api import CornerMechanismDraft, Scene


ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope='module')
def executions():
    script = '''
      import { buildReadySolution, readySolutions } from './backend/v2/cabinet_assets/planner/ready-solutions.mjs';
      const adapter = {bridge:{material:()=>null,template:()=>null}};
      const scenes = Object.fromEntries(readySolutions.executions.map(({id}) =>
          [id,buildReadySolution(adapter,'executions',id).scene]));
      console.log(JSON.stringify(scenes));
    '''
    output = subprocess.check_output(['node','--input-type=module','-e',script], cwd=ROOT, timeout=30)
    return {key:Scene.model_validate(value).model_dump(mode='json',exclude_none=True)
            for key, value in json.loads(output).items()}


@pytest.mark.parametrize(('kind','reason'), [('sink-u-drawer','LEGRABOX'),('corner-mechanism','механизм'),('laundry','машин')])
def test_draft_exec_persists_but_blocks_workshop_documents(executions, kind, reason):
    scene = executions[kind]
    assert all(item['draft_execution']['kind']==kind for item in scene['items'])
    row = {'scene':scene,'project_name':kind,'submitted_at':datetime.now(timezone.utc)}
    for render in (lambda:prepare(scene,production=True), lambda:groups_for(scene,{}), lambda:render_document(row,{})):
        with pytest.raises(ValueError,match=reason):
            render()


def test_exportable_executions_use_standard_geometry(executions):
    for kind in ('island','peninsula','shoe-bench'):
        scene = executions[kind]
        assert all('draft_execution' not in item for item in scene['items'])
        source = prepare(scene,production=True)
        assert source.modules
        if kind in ('island','peninsula'):
            [top] = [part for part in source.geometry['extraPanels'] if part['role']=='counter']
            assert [(e['span'],e['side'],e['thick'],e['clip']) for e in top['edges']]==[
                ('length',0,1,True),('length',1,1,True),('width',0,1,True),('width',1,1,True)]
        else:
            assert source.modules[0]['size']==(900,460,380)
    bench = executions['shoe-bench']
    assert next(item for item in bench['items'] if item['item_id'].endswith(':top'))['blank_lamination']=='glued_18_18'


def test_titan_source_side_does_not_accept_other_article():
    with pytest.raises(ValidationError,match='стороне исполнения'):
        CornerMechanismDraft(kind='corner-mechanism',side='right',article='10050033',
                             facade_width=450,filler_width=50,opening_clearance=600)
