from hashlib import sha256
from pathlib import Path
import json, subprocess
import pytest
from pydantic import ValidationError
from backend.v2.three_d_api import FurnitureItem
from backend.v2.three_d_wall_special import VARIANTS,wall_special_hardware,wall_special_shelves
from backend.v2.three_d_document import hardware_for,module_contents,module_materials
ROOT=Path(__file__).resolve().parents[1]
def item(v,**patch):
 w,h,d=v['native_frame']['size']
 return dict(dict(item_id='upper-qa',name='Upper QA',bazis_id=v['id'],bazis_file=v['source_file'],bazis_sha256=v['source_sha256'],module_type='wall_cabinet',width=w,height=h,depth=d-v.get('rear_inset_mm',3),base='wall',base_height=0,x=0,z=0,rotation=0),**patch)
@pytest.mark.parametrize('v',VARIANTS,ids=lambda v:v['id'])
def test_save_reopen_source_identity_and_pdf_quantities(v):
 it=FurnitureItem(**item(v)).model_dump(mode='json')
 assert FurnitureItem(**it).model_dump(mode='json')==it
 assert it['bazis_file']==v['source_file'] and it['bazis_sha256']==v['source_sha256']
 assert it['handles']==('handles' if v['execution']=='handles' else 'handleless')
 assert len(hardware_for(it)[0])==len(wall_special_hardware(it))
 assert 'Центры полок' in module_contents(it)
 if v['family'].startswith('vitrine'):assert ('Фасады и полки','Стекло 4 мм') in module_materials(it,'body','front')
 if v.get('fixed_native'):
  assert it['bazis_resize'] is False
  finish='67d26caf-9a99-45bd-a6df-6c8c0c2eabd6'
  chosen=FurnitureItem(**item(v,front_variant_id=finish)).model_dump(mode='json')
  assert FurnitureItem(**chosen).model_dump(mode='json')['front_variant_id']==finish
  source=ROOT/'backend/v2/wall-hood-native'/v['source_file']
  assert sha256(source.read_bytes()).hexdigest()==v['source_sha256']
  assert ('Задняя стенка 10 мм',v['back']['material_name']) in module_materials(it,'body','front')
  for patch in [dict(width=600),dict(depth=339),dict(height=720),dict(bazis_file='other.fr3d')]:
   with pytest.raises(ValidationError):FurnitureItem(**item(v,**patch))
 for patch in [dict(bazis_sha256='0'*64),dict(depth=601),dict(height=299),dict(base='plinth',base_height=100),dict(module_type='base_cabinet')]:
  with pytest.raises(ValidationError):FurnitureItem(**item(v,**patch))
def test_browser_and_server_share_resized_shelf_and_purchase_contract():
 specimens=[item(v) if v.get('fixed_native') else item(v,width=900 if v['family']=='corner' or v['door_count']==2 else 450,height=900) for v in VARIANTS]
 script="import './backend/v2/cabinet_assets/planner/furniture-core.mjs';let s='';for await(const c of process.stdin)s+=c;console.log(JSON.stringify(JSON.parse(s).map(it=>({shelves:MF_WALL_SPECIAL.shelfCenters(it),hardware:MF_WALL_SPECIAL.hardware(it).items}))));"
 results=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],input=json.dumps(specimens).encode(),cwd=ROOT))
 for it,js in zip(specimens,results):
  FurnitureItem(**it)
  assert js['shelves']==wall_special_shelves(it)
  assert js['hardware']==wall_special_hardware(it)

@pytest.mark.parametrize('depth',[250,400,600])
def test_depth_save_reopen_keeps_source_and_dimensions(depth):
 for v in (row for row in VARIANTS if not row.get('fixed_native')):
  it=FurnitureItem(**item(v,depth=depth)).model_dump(mode='json')
  assert FurnitureItem(**it).depth==depth
  assert it['bazis_sha256']==v['source_sha256']
  assert it['bazis_file']==v['source_file']
