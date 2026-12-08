from dataclasses import replace
from hashlib import sha256
from pathlib import Path
import subprocess
from uuid import uuid4

from fastapi.testclient import TestClient
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo
import pytest

from backend.v2.app import create_app
from backend.v2.daily_backup import make_archive, restore_archive
from backend.v2.db import connect
from backend.v2.files import read_verified, save_private_file
from backend.v2.storage import VolumeStore
from tests.stage03.test_api import admin_user, api, login, publish, settings
from tests.test_assembly_workshop import gola_item
from tests.test_constructor_orders import native_order
from tests.test_production_drawing_pack import documents


def test_encrypted_restore_recovers_project_order_and_three_drawing_pdfs(api, settings, admin_user, tmp_path):
    _, release = publish(api)
    variant = api.get('/api/v2/catalogue/materials', params={'release':release,'thickness':18}).json()['items'][0]['variant_id']
    order_id, name, sender, email = native_order(api, settings, admin_user, variant, module=gola_item())
    login(api, admin_user['email'])
    access = api.put(f'/api/v2/admin/customers/{sender}/access',
                     json={'constructor':True,'commercial_cut':True,'excel_export':False,'assembly_pdf':True})
    assert access.status_code == 200
    login(api, email)
    order_path = f'/api/v2/account/orders/{order_id}'
    saved_order = api.get(order_path)
    assert saved_order.status_code == 200
    order = saved_order.json()
    projects = api.get('/api/v2/3d-projects').json()['items']
    project_id = next(item['project_id'] for item in projects if item['name'] == 'Новая версия')
    project_path = f'/api/v2/3d-projects/{project_id}'
    project = api.get(project_path).json()
    assert project['name'] == 'Новая версия' and order['name'] == name
    response = api.get(order_path+'/drawing-package.zip')
    assert response.status_code == 200
    original_drawings = tuple(documents(response.content))
    assert 'Очередность сборки' in original_drawings[1][0]
    assert any('R5' in page for page in original_drawings[2])
    original_hash = sha256(response.content).hexdigest()
    file_id = save_private_file(settings, VolumeStore(settings.storage_root), actor=sender,
                                name='Контрольный комплект A3.zip', data=response.content,
                                mime='application/zip', kind='source', order_id=order_id)
    receipt = Path('assistant-pilot-v1')/('a'*64+'.json')
    (settings.storage_root/receipt).parent.mkdir(exist_ok=True)
    (settings.storage_root/receipt).write_bytes(b'{"synthetic":true}')

    identity_file = tmp_path/'recovery.agekey'
    subprocess.run(['age-keygen','-o',str(identity_file)], check=True, capture_output=True)
    recipient = subprocess.check_output(['age-keygen','-y',str(identity_file)], text=True).strip()
    archive = tmp_path/'backup.tar.gz.age'
    counts = make_archive(settings, recipient, archive)
    assert counts['files'] >= 1 and counts['receipts'] == 1
    assert archive.read_bytes().startswith(b'age-encryption.org/v1\n')

    db_name = 'mf_staging_restore_daily_'+uuid4().hex[:8]
    target = replace(settings, database_name=db_name, storage_root=tmp_path/'restored-private',
                     database_url=make_conninfo(**{**conninfo_to_dict(settings.database_url),'dbname':db_name}))
    try:
        with connect(settings, autocommit=True) as conn:
            conn.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(db_name)))
        result = restore_archive(target, archive, identity_file)
        assert result['file_count'] == counts['files']
        assert (target.storage_root/receipt).read_bytes() == b'{"synthetic":true}'
        with connect(target) as conn:
            restored_data = read_verified(conn, VolumeStore(target.storage_root), file_id)
            assert sha256(restored_data).hexdigest() == original_hash
        policy = api.app.state.policy
        with TestClient(create_app(target, policy), base_url=policy.origin, headers={'Origin':policy.origin}) as client:
            # A new login after restore must use a separate browser lease.
            with connect(target) as conn:
                conn.execute('UPDATE mf_sessions SET revoked_at=now() WHERE user_id=%s', (sender,))
            login(client, email)
            reopened = client.get(project_path)
            assert reopened.status_code == 200 and reopened.json() == project
            restored_order = client.get(order_path)
            assert restored_order.status_code == 200 and restored_order.json() == order
            bundle = client.get(order_path+'/drawing-package.zip')
            assert bundle.status_code == 200 and tuple(documents(bundle.content)) == original_drawings
        with pytest.raises(ValueError, match='nonempty database'):
            restore_archive(target, archive, identity_file)
    finally:
        with connect(settings, autocommit=True) as conn:
            conn.execute(sql.SQL('DROP DATABASE IF EXISTS {}').format(sql.Identifier(db_name)))
