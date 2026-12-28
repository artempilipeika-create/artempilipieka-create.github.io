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


def test_survey_reply_needs_opt_in_and_does_not_change_the_project(api,admin_user,settings):
    from tests.test_project_quotes import image_url
    pid=api.post('/api/v2/3d-projects',json=payload()).json()['project_id']
    project='/api/v2/3d-projects/'+pid
    base=project+'/sales'
    inbox='/api/v2/workshop-files'
    uid=str(uuid4())
    email=uid+'@example.invalid'
    with transaction(settings) as c:
        c.execute("""INSERT INTO mf_users(user_id,email,password_hash,email_verified_at)
                  SELECT %s,%s,password_hash,now() FROM mf_users WHERE user_id=%s""",
                  (uid,email,admin_user['user_id']))
        c.execute("INSERT INTO mf_user_roles VALUES(%s,'production')",(uid,))
    source={'file_id':str(uuid4()),'name':'План.pdf','data':base64.b64encode(b'%PDF-1.6\n%%EOF').decode()}
    assert api.post(base+'/attachments',json=source).status_code==201
    grants=base+'/workshop-files'
    task=dict(recipient=uid,file_id=source['file_id'],work_type='measure',version=1)
    reply=dict(report_id=str(uuid4()),version=1,measured_size='Стена А · 3510 × 2575',
               comment='Проверить розетку',photo=dict(file_id=str(uuid4()),name='Угол.png',data=image_url('red').split(',')[1]))
    assert api.post(grants,json={**task,'work_type':'factory','allow_measurement':True}).status_code==422
    def path(job):
        return inbox+'/'+job+'/measurements'
    first=api.post(grants,json=task).json()['id']
    login(api,email)
    assert api.post(path(first),json=reply).status_code==404
    login(api,admin_user['email'])
    assert api.post(grants+'/'+first+'/revoke').status_code==200
    job=api.post(grants,json={**task,'allow_measurement':True}).json()['id']
    login(api,email)
    assert api.get(inbox).json()['items'][0]['allow_measurement']
    assert api.post(path(job),json={**reply,'photo':source}).status_code==422
    assert api.post(path(job),json={**reply,'version':2}).status_code==404
    assert api.post(path(job),json={**reply,'measured_size':'   '}).status_code==422
    for _ in range(2):
        result=api.post(path(job),json=reply)
        assert result.status_code==201,result.text
        assert result.json()=={'id':reply['report_id']}
    assert api.post(path(job),json={**reply,'comment':'other'}).status_code==409
    assert api.get(base+'/measurements').status_code==403
    assert api.get(base+'/attachments').status_code==403
    assert len(api.get(inbox).json()['items'])==1
    login(api,admin_user['email'])
    assert api.post(grants+'/'+job+'/revoke').status_code==200
    record,=api.get(base+'/measurements').json()['items']
    assert record['measured_size']==reply['measured_size'] and record['comment']==reply['comment']
    assert record['author']==email and record['version']==1
    assert api.get(project).json()['version']==1 and reply['comment'] not in api.get(project).text
    url=base+'/attachments/'+record['photo_id']
    assert api.get(url).content==base64.b64decode(reply['photo']['data'])
    assert api.post(url+'/archive').status_code==200
    assert api.get(base+'/measurements').json()['items'][0]['photo_id'] is None
    login(api,email)
    assert api.post(path(job),json=reply).status_code==404
