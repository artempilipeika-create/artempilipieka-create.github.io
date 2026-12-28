from uuid import uuid4
import base64

from backend.v2.db import transaction
from tests.stage03.test_api import api, admin_user, login, settings
from tests.test_project_safety_api import payload


def test_file_assignments_are_specific_revocable_and_bound_to_the_actual_version(api,admin_user,settings):
    p=api.post('/api/v2/3d-projects',json=payload()).json()
    base='/api/v2/3d-projects/'+p['project_id']
    docs=base+'/sales/workshop-files'
    inbox='/api/v2/workshop-files'
    first,second=[str(uuid4()) for _ in range(2)]
    def email(key):
        return key+'@example.invalid'
    with transaction(settings) as c:
        for uid in (first,second):
            c.execute("""INSERT INTO mf_users(user_id,email,password_hash,email_verified_at)
                SELECT %s,%s,password_hash,now() FROM mf_users WHERE user_id=%s""",
                (uid,email(uid),admin_user['user_id']))
            c.execute("INSERT INTO mf_user_roles VALUES(%s,'production')",(uid,))
    file_id=str(uuid4())
    pdf=b'%PDF-1.6\n%%EOF'
    assert api.post(base+'/sales/attachments',json=dict(file_id=file_id,name='Шкаф.pdf',
                    data=base64.b64encode(pdf).decode())).status_code==201
    assignment=dict(recipient=first,file_id=file_id,work_type='assembly',version=1)
    assert api.post(docs,json={**assignment,'version':2}).status_code==409
    assert api.post(docs,json={**assignment,'recipient':admin_user['user_id']}).status_code==404
    assert api.post(docs,json={**assignment,'file_id':str(uuid4())}).status_code==404
    assert api.get(inbox).status_code==403
    response=api.post(docs,json=assignment)
    assert response.status_code==201,response.text
    assigned=response.json()['id']
    link=inbox+'/'+assigned
    assert api.post(docs,json=assignment).status_code==409
    login(api,email(second))
    assert api.get(inbox).json()=={'items':[]}
    assert api.get(link).status_code==404
    login(api,email(first))
    row,=api.get(inbox).json()['items']
    assert row['work_type']=='assembly' and row['id']==assigned
    assert set(row)=={'id','version','name','size','media','work_type','assigned_at'}
    assert api.get(link).content==pdf
    assert api.get(docs).status_code==403
    assert api.get(base+'/sales/attachments/'+file_id).status_code==403
    assert api.post(docs,json=assignment).status_code==403
    login(api,admin_user['email'])
    assert api.post(docs+'/'+assigned+'/revoke').status_code==200
    ident=api.post(docs,json=assignment).json()['id']
    assert api.post(base+'/sales/attachments/'+file_id+'/archive').status_code==200
    assert api.post(base+'/sales/attachments/'+file_id+'/restore').status_code==200
    assert not api.get(docs).json()['items']
    edition=api.post(docs,json=assignment).json()['id']
    with transaction(settings) as c:
        c.execute('UPDATE mf_3d_projects SET version=version+1 WHERE project_id=%s',(p['project_id'],))
    login(api,email(first))
    assert api.get(inbox).json()['items']==[]
    for key in (assigned,ident,edition):
        assert api.get(inbox+'/'+key).status_code==404
