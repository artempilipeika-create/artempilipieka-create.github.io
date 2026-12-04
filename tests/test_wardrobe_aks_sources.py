"""Read the exact BAZIS hardware shipped from the constructor, including drill modes."""
from io import BytesIO
import hashlib
import json
import os
import pytest
import zipfile
from pathlib import Path

import numpy as np

from scripts import fr3d_reader as fr
from backend.v2.wardrobe_aks import kit_bytes, IMPORTER_NAME

ROOT = Path(__file__).resolve().parents[1] / 'backend' / 'v2'


def test_aks_native_pairs_and_coaxial_spacer_holes(tmp_path):
    catalogue = json.loads((ROOT/'cabinet_assets/planner/aks-wardrobe.json').read_text())
    with zipfile.ZipFile(BytesIO(kit_bytes())) as archive:
        importer = archive.read(IMPORTER_NAME)
        assert importer == (ROOT/'cabinet_assets/planner/bazis-drawers-import.js').read_bytes()
        assert importer == (ROOT.parents[1]/'tools/bazis_import/Martin_Forest_Import_v9_9_8_BLANKS.js').read_bytes()
        assert len(archive.namelist()) == len(set(archive.namelist()))
        with zipfile.ZipFile(ROOT/'wardrobe-aks/MF_AKS_wardrobe.zip') as original:
            for name in original.namelist():
                assert archive.read(name) == original.read(name)

        def fasteners(source):
            data = archive.read('Martin Forest AKS/'+source['file'])
            assert hashlib.sha256(data).hexdigest() == source['sha']
            path = tmp_path/source['file']
            path.write_bytes(data)
            tree = fr.load(path)
            definitions = {fr.vals(d)['FastID']: d for d in fr.child(tree,'FurnList')['children']}
            for obj, matrix, _ in fr.walk(fr.child(tree,'Model')):
                if obj['key'] != 'Obj' or fr.vals(obj).get('Type') != 3001:
                    continue
                definition = definitions[fr.vals(obj)['FastID']]
                yield fr.vals(obj)['Name'], matrix, [fr.vals(h) for h in fr.child(definition,'Holes')['children']]

        for rail in catalogue['rails'].values():
            for side,sign in [('left',1),('right',-1)]:
                objects = list(fasteners(rail[side]))
                assert sum(name.startswith('Направляющая') for name,_,_ in objects) == 1
                actual = []
                for name,matrix,holes in objects:
                    if '20646' in name:
                        assert len(holes) == 1
                        h = holes[0]
                        assert (h['Radius']*2, h['Depth']) == (3,3)
                        actual.append(tuple(np.round(matrix[:3,3],3)))
                expected = [(0,y,-z) for z,y in rail['fixed']]
                expected += [(13.5*sign,y,-z) for z,y in rail['moving']]
                assert sorted(actual) == sorted(expected)
        # The paired corner strip uses the standard face screw, driven from the body strip along local +Z.
        [(name,matrix,holes)] = fasteners(catalogue['joints']['face'])
        assert '12867' in name and len(holes)==2
        for hole,entry,depth in zip(holes,(0,18),(18,1)):
            assert np.allclose(matrix @ [hole['X'],hole['Y'],hole['Z'],1],[0,0,entry,1])
            assert np.allclose(matrix @ [hole['DirX'],hole['DirY'],hole['DirZ'],0],[0,0,1,0])
            assert hole['Radius']*2==5 and hole['Depth']==depth
        for side,sign in [('spacerLeft',-1),('spacerRight',1)]:
            [(name,matrix,holes)] = fasteners(catalogue['joints'][side])
            assert '12867' in name and len(holes) == 2
            for h,entry,dia,depth,mode in zip(holes,[0,18],[5,5],[18,1],[1,2]):
                point = matrix @ [h['X'],h['Y'],h['Z'],1]
                axis = matrix @ [h['DirX'],h['DirY'],h['DirZ'],0]
                assert np.allclose(point,[entry*sign,0,0,1]) and np.allclose(axis,[sign,0,0,0])
                assert (h['Radius']*2,h['Depth'],h['DrillMode']) == (dia,depth,mode)

            tip = point + axis * holes[-1]['Depth']
            assert np.allclose(tip, [19*sign,0,0,1])
            assert catalogue['joints'][side]['sha'].encode() in importer

        for thickness in (16,25):
            file = f'MF_confirmat_7x50_side_{thickness}.fr3d'
            digest = hashlib.sha256(archive.read('Martin Forest AKS/'+file)).hexdigest()
            assert digest.encode() in importer
            [(_,matrix,holes)] = fasteners({'file':file,'sha':digest})
            for hole,x,depth,dia,mode in zip(holes,[-thickness,0],[thickness,52-thickness],[8,5],[1,2]):
                assert np.allclose(matrix @ [hole['X'],hole['Y'],hole['Z'],1],[x,0,0,1])
                assert np.allclose(matrix @ [hole['DirX'],hole['DirY'],hole['DirZ'],0],[1,0,0,0])
                assert (hole['Depth'],hole['Radius']*2,hole['DrillMode']) == (depth,dia,mode)


def test_shared_guides_use_real_staggered_holes_and_18_mm_fixed_screws(tmp_path):
    catalogue = json.loads((ROOT/'cabinet_assets/planner/aks-wardrobe.json').read_text())
    with zipfile.ZipFile(BytesIO(kit_bytes())) as kit:
        for rail in catalogue['rails'].values():
            native_rows = []
            for side in ('left','right'):
                for variant in ('shared','sharedAlt'):
                    donor=rail[variant][side]
                    path=tmp_path/donor['file']
                    path.write_bytes(kit.read('Martin Forest AKS/'+donor['file']))
                    assert hashlib.sha256(path.read_bytes()).hexdigest()==donor['sha']
                    tree=fr.load(path)
                    defs={fr.vals(d)['FastID']:fr.vals(d) for d in fr.child(tree,'FurnList')['children']}
                    points=[]
                    moving=0
                    for obj,mat,_ in fr.walk(fr.child(tree,'Model')):
                        fields=fr.vals(obj)
                        if obj['key']!='Obj' or fields.get('Type')!=3001:continue
                        definition=defs[fields['FastID']]
                        if '3,5×18' in fields['Name']:
                            assert definition['ParamOffset']==18 and definition['Name']==fields['Name']
                            assert abs(mat[0,3])<.01
                            points.append([round(-mat[2,3],2),round(mat[1,3],2)])
                        elif '20646' in fields['Name']:
                            assert abs(abs(mat[0,3])-13.5)<.01
                            moving+=1
                    assert moving==len(rail['moving'])
                    assert sorted(points)==sorted(donor['fixed'])
                    assert len(points)>=2 and all(p in rail['fixed'] for p in points)
                    if variant=='shared':native_rows.append(points)
            assert all(np.linalg.norm(np.subtract(a,b))>=4 for a in native_rows[0] for b in native_rows[1])


def test_aks_push_kit_has_one_purchased_article_and_real_bores_for_every_installation(tmp_path):
    from backend.v2.assistant_model import DoorHingeSetting
    from backend.v2.three_d_document import _panel_hardware
    from pydantic import ValidationError
    import pytest

    assets = ROOT / 'cabinet_assets/planner'
    products = json.loads((assets/'wardrobe-aks-push.json').read_bytes())
    assert len(products) == 12 and sum(len(p['mounts']) for p in products.values()) == 18
    with zipfile.ZipFile(BytesIO(kit_bytes())) as archive:
        importer = archive.read(IMPORTER_NAME)
        for article, product in products.items():
            magnetic = product['tip'] == 'magnet'
            hinge = '112706'
            assert (assets/'shelf-images'/f'{article}.webp').is_file()
            for mount, native in product['mounts'].items():
                setting = DoorHingeSetting(article=hinge, push={'article':article,'mount':mount})
                panel = {'item_id':'g:door-left','blank_axis':'front','width':480,'height':1811,
                         'assistant_carcass':{'group_id':'g','spec':{'front':{'hinges':{'door-left':setting.model_dump(exclude_none=True)}}}}}
                rows,_ = _panel_hardware(panel)
                assert {r['article']:r['qty'] for r in rows} == {hinge:4,article:1}
                assert ('catch' in native) == magnetic
                for part in ('body','bodyAt3','catch'):
                    if part not in native:
                        continue
                    src=native[part]
                    data=archive.read('Martin Forest AKS/'+src['file'])
                    assert hashlib.sha256(data).hexdigest()==src['sha'] and src['sha'].encode() in importer
                    path=tmp_path/src['file']
                    path.write_bytes(data)
                    tree=fr.load(path)
                    defs={fr.vals(n)['FastID']:n for n in fr.child(tree,'FurnList')['children']}
                    holes=[]
                    for obj,mat,_ in fr.walk(fr.child(tree,'Model')):
                        meta=fr.vals(obj)
                        if obj['key']!='Obj' or meta.get('Type')!=3001:
                            continue
                        defined=fr.child(defs[meta['FastID']],'Holes')
                        for h in (defined or {}).get('children',[]):
                            v=fr.vals(h)
                            point=mat @ [v['X'],v['Y'],v['Z'],1]
                            axis=mat @ [v['DirX'],v['DirY'],v['DirZ'],0]
                            holes.append((tuple(point[:3].round(2)),tuple(axis[:3].round(2)),v['Radius']*2,v['Depth']))
                    if part=='catch':
                        assert len(holes)==1 and holes[0][1:]==((-1,0,0),3,3)
                    elif mount=='bored':
                        assert holes==[((0,-9,0),(1,0,0),10,70)]
                    else:
                        assert sorted(holes)==[((x,0,0),(0,-1,0),3,3) for x in sorted(native['pilots'])]
                        assert max(native['pilots'])-min(native['pilots'])==32
                    if part!='catch':
                        assert any(row['article']==article for row in fr.hardware(tree))
        for hinge in json.loads((assets/'wardrobe-prime-hinges.json').read_bytes()):
            if hinge['closing'] not in ('reverse','springless'):
                continue
            src=hinge.get('pushNative',hinge)
            data=archive.read('Martin Forest AKS/'+src['file'])
            assert hashlib.sha256(data).hexdigest()==src['sha'] and src['sha'].encode() in importer
    for hinge,article,mount in [('112595','72258','bored'),('112706','70787','bored')]:
        with pytest.raises(ValidationError):
            DoorHingeSetting(article=hinge,push={'article':article,'mount':mount})


def test_blum_kit_contains_the_exact_frame_separate_hinges_and_plates():
    from hashlib import sha256
    catalog=json.loads((ROOT/'cabinet_assets/planner/wardrobe-z1-data.json').read_text())
    fittings=catalog['hinges']
    assert len(fittings)==8 and len({(h['sku'],h['finish']) for h in fittings})==8
    assert [h['sku'] for h in fittings if h['closing']=='springless']==['70T950A.TL']
    products = [catalog['front'], *fittings, *catalog['plates'], *catalog['boardHinges']]
    assert len(products)==len({row['sha256'] for row in products})==25
    importer = (ROOT/'cabinet_assets/planner/bazis-drawers-import.js').read_text()
    assert all(row['sha256'] in importer for row in products)
    if not os.environ.get('MF_WARDROBE_BLUM_PARTS_KEY'):
        with pytest.raises(ValueError, match='Z1'):
            kit_bytes(z1_required=True)
        return
    with zipfile.ZipFile(BytesIO(kit_bytes(z1_required=True))) as kit:
        for product in products:
            source = kit.read('Martin Forest AKS/'+product['source_file'])
            assert sha256(source).hexdigest() == product['sha256']
        import zlib
        front = kit.read('Martin Forest AKS/'+catalog['front']['source_file'])
        payload = zlib.decompressobj()
        payload.decompress(front[front.index(bytes.fromhex('00010000ff01789c'))+6:])
        assert payload.eof and len(payload.unused_data) == 64


def test_z1_private_archive_preserves_complete_bytes_and_rejects_wrong_source(tmp_path, monkeypatch):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from backend.v2 import wardrobe_aks as aks

    mock_sources = {'frame.fr3d': b'frame-with-trailer', 'hinge.fr3d': b'hinge-only', 'plate.fr3d':b'plate-only'}
    rows = [dict(source_file=k, sha256=hashlib.sha256(v).hexdigest()) for k, v in mock_sources.items()]
    archive = BytesIO()
    with zipfile.ZipFile(archive, 'w') as bundle:
        for name, data in mock_sources.items():
            bundle.writestr(name, data)
    key = AESGCM.generate_key(bit_length=256)
    nonce = os.urandom(12)
    sealed = nonce + AESGCM(key).encrypt(nonce, archive.getvalue(), b'Martin Forest Blum components v1')
    folder = tmp_path/'wardrobe-aks'
    folder.mkdir()
    (folder/'MF_Z1.enc').write_bytes(sealed)
    monkeypatch.setattr(aks, 'ROOT', tmp_path)
    monkeypatch.setattr(aks, 'Z1_DATA', {'front':rows[0], 'hinges':[rows[1]], 'plates':[rows[2]], 'boardHinges':[]})
    monkeypatch.setenv('MF_WARDROBE_BLUM_PARTS_KEY', key.hex())
    assert aks.private_z1_sources(True) == mock_sources
    rows[0]['sha256'] = '0'*64
    with pytest.raises(ValueError, match='frame.fr3d'):
        aks.private_z1_sources(True)
    monkeypatch.setenv('MF_WARDROBE_BLUM_PARTS_KEY', AESGCM.generate_key(bit_length=256).hex())
    with pytest.raises(ValueError, match='открыть'):
        aks.private_z1_sources(True)


def test_catalogue_pulls_show_only_supplier_photographs_and_keep_their_purchased_article():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from backend.v2.assistant_model import DOOR_HARDWARE, FacadeHandle
    from backend.v2.cabinet_ui import router
    from backend.v2.three_d_document import _facade_handle_row

    service = FastAPI()
    service.include_router(router())
    client = TestClient(service)
    asset_root = '/account/planner/door-photos/'
    pictures = client.get(asset_root + 'sources.json').json()
    products = {sku: row for sku, row in DOOR_HARDWARE.items() if row.get('model')}
    assert len(products) == 46
    for sku, part in products.items():
        photo = pictures['aks-' + sku]
        assert photo['pictured_article'] == sku and photo['source_url'].startswith('https://aks.by/')
        assert (photo['pitch_mm'], photo['length_mm'], photo['finish']) == (part['pitch'], part['length'], part['finish'])
        assert 'model_file' not in photo and photo['file'] == f'aks-{sku}.webp'
        response = client.get(asset_root + photo['file'])
        assert response.status_code == 200 and response.content[8:12] == b'WEBP'
        data = {'article': sku, 'edge': 'top', 'from': 'center', 'offset': 0, 'inset': 50}
        handle = FacadeHandle.model_validate(data)
        handle.check_size(part['length'], 600)
        with pytest.raises(ValueError, match='край фасада'):
            handle.check_size(part['length'] - 1, 600)
        row = _facade_handle_row(data, {'width': 600, 'height': 2100})
        assert (row['article'], row['qty'], row['unit']) == (sku, 1, 'set')
        assert part['finish'] in row['name']
