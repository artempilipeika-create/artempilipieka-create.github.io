import base64
from io import BytesIO
from uuid import uuid4

from reportlab.pdfgen.canvas import Canvas
from tests.stage03.test_api import settings, api, admin_user
from tests.test_project_quotes import image_url
from tests.test_wardrobe_estimate import panel


def test_private_files_keep_owner_scope_and_original_bytes(api,admin_user):
    def create():
        data=api.post('/api/v2/3d-projects',json=dict(name='Квартира',scene={'items':[panel()]})).json()
        return '/api/v2/3d-projects/'+data['project_id']
    project,other=create(),create()
    root=project+'/sales/attachments'
    img=image_url('red').split(',')[1]
    row=dict(file_id=str(uuid4()),name='Замер.png',data=img)
    assert api.get(root).json()=={'items':[]}
    assert api.post(root,json=dict(row,name='doc.pdf')).status_code==422
    assert api.post(root,json=dict(row,name='../test.png')).status_code==422
    added=api.post(root,json=row)
    assert added.status_code==201,added.text
    assert api.post(root,json=row).json()==added.json()
    assert api.post(root,json=dict(row,name='Фото.png')).status_code==409
    assert api.get(root).json()['items']==[added.json()]
    url=root+'/'+row['file_id']
    file=api.get(url)
    assert file.content==base64.b64decode(img) and 'attachment' in file.headers['content-disposition']
    assert 'no-store' in file.headers['cache-control']
    assert api.get(other+'/sales/attachments/'+row['file_id']).status_code==404
    assert api.post(url+'/archive').status_code==200 and api.get(url).status_code==404
    assert api.post(url+'/restore').status_code==200 and api.get(url).content==file.content
    pdf=BytesIO()
    canvas=Canvas(pdf);canvas.drawString(10,10,'Test');canvas.save()
    doc=dict(file_id=str(uuid4()),name='Чертёж.pdf',data=base64.b64encode(pdf.getvalue()).decode())
    assert api.post(root,json=doc).status_code==201
    assert api.get(root+'/'+doc['file_id']).content==pdf.getvalue()
    assert row['file_id'] not in api.get(project).text
    assert row['file_id'] not in api.get(project+'/sales').text
    assert api.get(project).json()['version']==1
