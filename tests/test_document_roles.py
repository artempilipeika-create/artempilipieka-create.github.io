"""An assigned document is the entire scope of a field employee."""
import base64
from uuid import uuid4

from backend.v2.db import transaction
from backend.v2.security import DOCUMENT_TASKS
from tests.stage03.test_api import api, admin_user, login, settings
from tests.test_project_safety_api import payload


def test_restricted_staff_receive_only_the_right_task_and_only_until_revocation(api,admin_user,settings):
    project=api.post('/api/v2/3d-projects',json=payload()).json()
    path='/api/v2/3d-projects/'+project['project_id']
    docs=path+'/sales/workshop-files'
    inbox='/api/v2/workshop-files'
    pdf=b'%PDF-1.6\n%%EOF'
    fid=str(uuid4())
    assert api.post(path+'/sales/attachments',json=dict(file_id=fid,name='Документ.pdf',
                    data=base64.b64encode(pdf).decode())).status_code==201
    workers={}
    for role,task in DOCUMENT_TASKS.items():
        email=str(uuid4())+'@example.invalid'
        made=api.post('/api/v2/admin/staff',json=dict(email=email,password=uuid4().hex+'!B',role=role))
        assert made.status_code==201,made.text
        uid=made.json()['user_id']
        assert uid not in [w['id'] for w in api.get(docs).json()['workers']]
        with transaction(settings) as c:
            c.execute("""UPDATE mf_users SET email_verified_at=now(),password_hash=(
                SELECT password_hash FROM mf_users WHERE user_id=%s) WHERE user_id=%s""",
                (admin_user['user_id'],uid))
        staff=api.get(docs).json()['workers']
        assert [w['task'] for w in staff if w['id']==uid]==[task]
        for duty in DOCUMENT_TASKS.values():
            request=dict(file_id=fid,work_type=duty,recipient=uid,version=1,allow_measurement=duty=='measure')
            saved=api.post(docs,json=request)
            if task==duty:
                assert saved.status_code==201,saved.text
                workers[role]=(uid,email,saved.json()['id'])
            else:
                assert saved.status_code==404,saved.text
    for role,(uid,email,ident) in workers.items():
        login(api,email)
        assert not api.get('/api/v2/auth/me').json()['capabilities']['constructor_edit']
        assert api.get('/api/v2/production-reviews').json()=={'items':[],'document_task':DOCUMENT_TASKS[role]}
        assert api.get('/production-reviews').status_code==200
        assert api.get('/api/v2/orders').status_code==403
        assert api.get(path).status_code==403
        assert api.get(docs).status_code==403
        assert api.get(path+'/sales/readiness').status_code==403
        assert api.get('/api/v2/admin/staff').status_code==403
        assert api.get(inbox+'/'+ident).content==pdf
        other=next(a for key,(_,_,a) in workers.items() if key!=role)
        assert api.get(inbox+'/'+other).status_code==404
        assert [w['id'] for w in api.get(inbox).json()['items']]==[ident]
        answer=api.post(inbox+'/'+ident+'/measurements',json=dict(report_id=str(uuid4()),version=1,measured_size='750 × 500 мм'))
        assert answer.status_code==(201 if role=='surveyor' else 404),answer.text
    login(api,admin_user['email'])
    uid,email,ident=workers['assembler']
    assert api.put('/api/v2/admin/staff/'+uid+'/role',json={'role':'installer'}).status_code==200
    assert api.put('/api/v2/admin/staff/'+uid+'/role',json={'role':'assembler'}).status_code==200
    assert ident not in [r['id'] for r in api.get(docs).json()['items']]
    login(api,email)
    assert api.get(inbox).json()=={'items':[]}
    assert api.get(inbox+'/'+ident).status_code==404
