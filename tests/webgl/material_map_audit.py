from pathlib import Path
import sys, json, hashlib, io
from collections import Counter
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from backend.v2.material_visuals import user_textures, manifest, bazis_swatches, exact_user_texture
from PIL import Image
from fastapi import FastAPI
from fastapi.testclient import TestClient
from backend.v2.cabinet_ui import router

def audit():
    app=FastAPI()
    app.include_router(router())
    client=TestClient(app)
    
    bases=user_textures()
    photos={}
    for k,v in bases['variants'].items():
        vis=exact_user_texture(dict(v,variant_id=k))
        assert vis and vis.get('texture_url',vis.get('preview_url'))=='/account/planner/materials/'+v['asset']
        photos[v['asset']]=v['name']
    print('VISUAL exact attachment',len(bases['variants']),len(photos))
    checked={}
    errors=[]
    for group,assets in [('user',bases['assets']),('manifest',{v['asset']:v for v in manifest()['decors'].values()}),('bazis',bazis_swatches())]:
        counts=Counter()
        issues=[]
        for a,v in assets.items():
            try:
                response=client.get('/account/planner/materials/'+a)
                assert response.status_code==200 and response.headers.get('content-type','').startswith('image/'), response.status_code
                body=response.content
                if v.get('sha256'): assert hashlib.sha256(body).hexdigest()==v['sha256']
                with Image.open(io.BytesIO(body)) as im:
                    im.load()
                    w,h=im.size
                    assert min(w,h)>0
                    k=min(w,h)
                    counts['<128' if k<128 else '128–255' if k<256 else '256–511' if k<512 else '512–1023' if k<1024 else '1024+']+=1
                    if k<256: issues.append((a,w,h,photos.get(a)))
                    checked[a]=(w,h)
            except Exception as e:
                errors.append([group,a,repr(e)])
        print('AUDIT',group,len(assets),dict(counts),'bad',len(errors),'small',issues[:6])
    print('UNIQUE',len(checked),'ERRORS',len(errors),errors[:12])
    assert not errors
    for i in range(0,len(checked),40):
        print('DIMS',json.dumps(dict(list(checked.items())[i:i+40]),separators=(',',':')))

if __name__=='__main__':
    audit()
