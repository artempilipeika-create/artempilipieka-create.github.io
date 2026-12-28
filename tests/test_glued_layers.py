"""Synthetic two-decor laminate, from the questionnaire through cutting and costing."""
from copy import deepcopy
from decimal import Decimal
import os
import subprocess
from uuid import uuid4

import pytest
from pydantic import ValidationError

from backend.v2 import constructor_cutlist, project_cut_details, project_sales_release, wardrobe_estimate
from backend.v2.assembly_documents import prepare
from backend.v2.three_d_api import Scene
from backend.v2.three_d_document import module_materials


@pytest.fixture(scope='module')
def desk(tmp_path_factory):
    base=tmp_path_factory.mktemp('glued')/'project'
    subprocess.run(['node','--test','--test-concurrency=1','tests/webgl/glued-layers.test.mjs'],
                   env=dict(os.environ,MF_GLUE_OUTPUT=str(base)),check=True)
    for name in ('dresser','desk'):
        parsed=Scene.model_validate_json(base.with_suffix('.'+name).read_bytes())
        scene=Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json',exclude_none=True)
        for part in ('top','left'):
            it=next(it for it in scene['items'] if it['item_id'].endswith(':'+part))
            assert it['blank_thickness_mm']==36 and it['blank_backing_variant_id']!=it['body_variant_id']
    return scene


def test_reject_stale_layer(desk):
    for key in ('body_variant_id','blank_backing_variant_id'):
        stale=deepcopy(desk)
        top=next(i for i in stale['items'] if i['item_id'].endswith(':top'))
        top[key]=str(uuid4())
        with pytest.raises(ValidationError):
            Scene.model_validate(stale)


def test_laminated_production_and_cost_are_not_doubled(desk,monkeypatch):
    item=deepcopy(next(i for i in desk['items'] if i['item_id'].endswith(':top')))
    item.pop('assistant_carcass')
    item.pop('blank_binding',None)
    item.update(x=0,z=0,item_id='board:top')
    scene={'items':[item]}
    face=item['body_variant_id']
    back=item['blank_backing_variant_id']
    stock={k:dict(name=name,article=name,variant_id=k,thickness='18',length='2800',width='2070',family='LDSP')
           for k,name in [(face,'621 PO'),(back,'621 PE')]}
    labels={k:v['name'] for k,v in stock.items()}
    row,=project_sales_release.part_rows(prepare(scene),labels)
    assert row['backing_material']=='621 PE'
    assert row['cut']==(item['blank_length_mm']+20,item['blank_width_mm']+20,18)
    assert len(project_sales_release.cutlist([row]))>100
    lines,=constructor_cutlist.groups_for(scene,labels).values()
    assert len(lines)==1 and 'Снизу · 621 PE' in lines[0][-1] and 'Сверху · 621 PO' in lines[0][-1]
    assert module_materials(item,'621 PO',None,labels)[1][1]=='621 PE'
    book={'sheets':[dict(v,variantIds=[k]) for k,v in stock.items()],'edges':[],'operations':{},
          'sheetFormats':{k:[2800,2070] for k in stock}}
    monkeypatch.setattr(wardrobe_estimate,'rates_for_catalogue',lambda conn,release:(book,None,None))
    monkeypatch.setattr(project_cut_details,'released',lambda conn,release,key,kind:stock[str(key)])
    details,warnings=project_cut_details.build(None,{'scene':scene},str(uuid4()))
    detail,=details
    assert detail['route']=='glued_18_18'
    assert detail['material']['variant_id']==face and detail['glue_backing']['material']['variant_id']==back
    assert len(detail['edges'])==3
    assert all(Decimal(x['edge']['width'])>=36 for x in detail['edges'].values())
    bill=wardrobe_estimate.Lines()
    wardrobe_estimate.panel_costs(scene,book,bill)
    sheets=[r for k,r in bill.groups['materials'].items() if k.startswith('sheet:')]
    area=Decimal(row['cut'][0]*row['cut'][1])/1000000
    assert len(sheets)==2 and all(r['qty']==area for r in sheets)
    assert bill.groups['work']['glue18x18']['qty']==area
    assert bill.groups['work']['cut36']['qty']==Decimal(item['blank_length_mm']+item['blank_width_mm'])/1000
    stock[back]['thickness']='16'
    with pytest.raises(ValueError,match='18 мм'):
        project_cut_details.build(None,{'scene':scene},str(uuid4()))
