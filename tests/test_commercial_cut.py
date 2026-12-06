from decimal import Decimal
from io import BytesIO
from uuid import uuid4
from xml.etree import ElementTree as ET
from zipfile import ZipFile
from pypdf import PdfReader

from backend.v2.calculation_math import money
from backend.v2.commercial_dimensions import material_area
from backend.v2.commercial_telegram_review import handle_update
from backend.v2.constructor_dispatch import dispatch_one
from backend.v2.constructor_telegram import Destination
from backend.v2.db import transaction
from tests.stage03.test_api import PASSWORD, admin_user, api, login, payload, post, publish, settings
from tests.stage03.support import part, parts, template
from tests.stage04.test_api import calc, configure, item, request_detail, revision, submit


def test_offcuts_use_gross_listed_measurements_and_both_limits():
    plan={'sheet':{'length':2800,'width':2070},'estimated_sheet_count':2,'offcuts':[
        {'sheet':1,'length':2800,'width':700}, {'sheet':2,'length':1999,'width':900},
        {'sheet':2,'length':2000,'width':700}, {'sheet':2,'length':2000,'width':699}]}
    area=material_area(plan)
    assert area['full_area_m2']=='11.592'
    assert area['retained_area_m2']=='3.36'
    assert area['payable_area_m2']=='8.232'
    assert area['retained_offcuts']==[plan['offcuts'][0],plan['offcuts'][2]]


def excel_rows(content):
    with ZipFile(BytesIO(content)) as book:
        sheet=ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
    return [[cell.findtext('.//{*}t') or cell.findtext('./{*}v') for cell in row]
            for row in sheet.findall('./{*}sheetData/{*}row')]


def test_imported_cut_seals_existing_catalogue_decimals_as_exact_evidence(api,settings,admin_user):
    _,release=publish(api);board=item(api,release)
    order=post(api,'/orders',{'business_name':'Распил из Excel','preparation_mode':'self_prepared','commercial_cut':True},status=201)
    configure(api,order,release,board)
    recipe=post(api,'/import-templates',{'name':'Контрольная деталировка','definition':template()},status=201)
    original=parts([part(texture='none',X1=0,X2=0,Y1=0,Y2=0)])
    source=post(api,'/imports/preview',payload(original,filename='Деталировка.xlsx',
        order_id=order['order_id'],template_revision_id=recipe['template_revision_id'],selected_sheets=['Parts']),status=201)
    row=next(row for row in source['rows'] if row['original']['disposition']=='valid')
    selection={row['row_id']:{'variant_id':board['variant_id']}}
    draft=post(api,'/imports/'+source['import_id']+'/confirm',{'mode':'add','choices':selection},order['optimistic_lock_version'])
    with transaction(settings) as conn:
        conn.execute("""UPDATE mf_order_draft_rows SET snapshot=jsonb_set(snapshot,'{resolution,selected,visual}',
                     jsonb_build_object('roughness',0.85)) WHERE order_id=%s""",(order['order_id'],))
    sealed=post(api,'/orders/'+order['order_id']+'/revisions',{'catalogue_release_id':release,'reason':'Проверка загруженных деталей'},
                draft['optimistic_lock_version'],status=201)
    with transaction(settings) as conn:
        revision_content=conn.execute('SELECT content FROM mf_order_revisions WHERE revision_id=%s',(sealed['revision_id'],)).fetchone()['content']
        assert revision_content['source_evidence']['draft_rows'][0]['snapshot']['resolution']['selected']['visual']['roughness']=='0.85'
    calculated=calc(api,order,sealed)
    assert calculated['completeness']=='complete'
    assert submit(api,order,sealed,calculated).is_success
    assert dispatch_one(settings)
    destination=Destination('test-transport','12345')
    messages=[]
    def transport(dest,data,name,caption,**options):
        assert dest==destination
        messages.append((name,data,options))
        return 'sent',len(messages)+90
    assert dispatch_one(settings,destination=destination,transport=transport)
    assert dispatch_one(settings,destination=destination,transport=transport)
    assert not dispatch_one(settings,destination=destination,transport=transport)
    assert messages[0][0].endswith('.oblx') and messages[0][2]['reply_markup']['inline_keyboard']
    assert messages[1]==('Деталировка.xlsx',original,{'reply_to':91})


def test_current_draft_price_pdf_and_board_colour_match_the_cut_file(api,settings,admin_user):
    _,release=publish(api);board=item(api,release,'621 PE')
    order=post(api,'/orders',{'business_name':'Проверка кромки','preparation_mode':'self_prepared','commercial_cut':True},status=201)
    configure(api,order,release,board)
    detail=request_detail(board,length='602.5',qty=2,size_basis='blank',packaging=False,edges={
        'L1':{'selection_mode':'auto'},'W1':{'selection_mode':'manual'}})
    preview=post(api,'/commercial-cut/estimate',{'order_id':order['order_id'],'catalogue_release_id':release,'details':[detail]})
    assert preview['total'] is not None,preview['reasons']
    assert api.get('/api/v2/orders/'+order['order_id']+'/revisions').json()['items']==[]
    sealed=revision(api,order,release,[detail]);calculated=calc(api,order,sealed)
    assert calculated['total']==preview['total']
    line=next(l for l in calculated['lines'] if l['category']=='materials' and l['operation']=='clean_sheets')
    assert Decimal(line['detail_area_m2'])==Decimal(line['quantity'])==Decimal('0.482')
    sheet_area=Decimal(board['length'])*Decimal(board['width'])/1_000_000
    assert Decimal(line['gross'])==money(Decimal('0.482')*100/sheet_area)
    assert Decimal(line['payable_area_m2'])>Decimal(line['detail_area_m2'])
    doc=post(api,'/calculations/'+calculated['calculation_id']+'/documents/preliminary',{},status=201)
    pdf=api.get('/api/v2/documents/'+doc['file_id'])
    assert pdf.status_code==200
    txt=' '.join(page.extract_text() for page in PdfReader(BytesIO(pdf.content)).pages)
    assert 'В цвет плиты' in txt and '602.5 × 400' in txt and preview['total'] in txt and 'Площадь деталей' in txt
    native=api.get('/api/v2/calculations/'+calculated['calculation_id']+'/commercial-cut.oblx')
    part=ET.fromstring(native.content).find('./Materials/Material/Details/Detail')
    assert part.findtext('TopEdge_L1/Name')==part.findtext('TopEdge_L1/Sign')=='В цвет плиты'
    assert not part.findtext('TopEdge_L1/Code') and part.findtext('TopEdge_L1/Thickness')=='1'
    assert (part.findtext('TopEdge_L1/Width'),part.findtext('TopEdge_L1/Overhung'))==('23','50')
    assert not part.findtext('LeftEdge_W1/Name')
    assert part.findtext('WithoutButLength')=='602.5' and part.findtext('Width')=='401'
    # The customer can send exactly the revision used to create the downloaded PDF.
    assert submit(api,order,sealed,calculated,key=calculated['calculation_id']).is_success
    assert dispatch_one(settings)
    destination=Destination('test-transport','12345')
    attempts=[]
    def flaky_transport(dest,data,name,caption,**options):
        attempts.append((data,name,options))
        return ('uncertain',None) if len(attempts)==1 else ('sent',111)
    assert dispatch_one(settings,destination=destination,transport=flaky_transport)
    with transaction(settings) as conn:
        row=conn.execute('''UPDATE mf_constructor_order_handoffs SET next_attempt_at=now()
            WHERE order_id=%s RETURNING status,cut_uncertain_retried''',(order['order_id'],)).fetchone()
        assert row=={'status':'queued','cut_uncertain_retried':True}
    assert dispatch_one(settings,destination=destination,transport=flaky_transport)
    assert attempts[0]==attempts[1] and attempts[1][0]==native.content
    assert not dispatch_one(settings,destination=destination,transport=flaky_transport)


def test_cut_quote_exports_frozen_private_bazis_and_sends_only_one_document(api,settings,admin_user):
    _,release=publish(api);board=item(api,release);second=item(api,release,'621 PE')
    edge=next(e for e in api.get('/api/v2/catalogue/edges',params={'release':release}).json()['items']
              if e['article']=='E-22')
    admin_cookie=api.cookies.get('mf_v2_session')
    email=uuid4().hex+'@example.invalid'
    customer=post(api,'/auth/register',{'email':email,'password':PASSWORD},status=201)
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE user_id=%s',(customer['user_id'],))
    login(api,email)
    body={'business_name':'Контрольный распил','preparation_mode':'self_prepared','commercial_cut':True}
    assert api.post('/api/v2/orders',json=body).status_code==403
    granted=api.put('/api/v2/admin/customers/'+customer['user_id']+'/access',
        json={'constructor':False,'commercial_cut':True,'excel_export':False},
        headers={'Cookie':f'mf_v2_session={admin_cookie}'})
    assert granted.status_code==200,granted.text
    o=post(api,'/orders',body,status=201)
    assert o['commercial_cut']
    login(api,admin_user['email'])
    configure(api,o,release,board,edge,extra_materials=[second])
    login(api,email)
    r=revision(api,o,release,[request_detail(board,detail_id='last-by-id',size_basis='blank',packaging=False,
        edges={'L1':{'edge_id':edge['edge_id']}},comments='Проверить плоскость'),
        request_detail(second,detail_id='d2',length='400',width='610',qty=2,grain='width',rotation=True,size_basis='blank',
                       packaging=False,edges={'W1':{'edge_id':edge['edge_id']}}),
        request_detail(second,detail_id='a-before-d2',length='100',width='200',size_basis='blank',packaging=False)])
    c=calc(api,o,r)
    assert c['completeness']=='complete',c['reasons']
    line=next(l for l in c['lines'] if l['operation']=='clean_sheets' and l['material_key']==board['variant_id'])
    assert line['unit']=='m2' and line['sheet_count']==1
    assert Decimal(line['full_area_m2'])>Decimal(line['payable_area_m2'])>0
    assert line['retained_offcuts']
    account='/api/v2/account/orders/'+o['order_id']
    ready=api.get(account).json()
    assert ready['commercial_cut'] and ready['can_submit'] and ready['preparation_label']=='Коммерческий распил'
    preview=ready['calculation'];retained=next(m for m in preview['materials'] if m['article']=='621 PO')
    assert retained['retained_offcuts']==[{'sheet':1,'length':'2175.6','width':'2050','area_m2':'4.45998'}]
    assert Decimal(retained['full_area_m2'])-Decimal(retained['retained_offcuts'][0]['area_m2'])==Decimal(retained['payable_area_m2'])
    assert sum(plan['estimated_sheet_count'] for plan in c['sheet_estimates'])==2
    xlsx='/api/v2/orders/'+o['order_id']+'/commercial-cut.xlsx'
    arr=excel_rows(api.get(xlsx).content)
    assert arr[2]==['№','длина (Х)','ширина (У)','кол-во','Х1','Х2','Y1','Y2','Примечание']
    assert [row[1:] for row in arr if row[1:3]==['600','400']]==[['600','400','1','x',None,None,None,'Проверить плоскость']]
    custom=excel_rows(api.get(xlsx,params=[('columns','position'),('columns','qty'),('columns','width'),('columns','note')]).content)
    assert custom[0]==['№','кол-во','ширина (У)','Примечание']
    assert custom[1:]==[['1','1','400','Проверить плоскость'],['1','2','610',None],['2','1','200',None]]
    assert [row[0] for row in arr if row[0] in ('1','2')]==['1','1','2']
    native='/api/v2/calculations/'+c['calculation_id']+'/commercial-cut.oblx'
    assert api.get(native).status_code==403
    key=uuid4().hex
    sent=submit(api,o,r,c,key=key)
    assert sent.status_code==200,sent.text
    assert sent.json()['commercial_cut_handoff']=='pending'
    queued=api.get(account).json()
    assert queued['number']==preview['order_number'] and queued['status_label']=='Ожидает принятия' and not queued['can_submit']
    assert any(step['label']==queued['status_label'] for step in api.get(account+'/timeline').json()['items'])
    assert submit(api,o,r,c,key=key).json()==sent.json()
    assert dispatch_one(settings)
    destination=Destination('test-transport','12345')
    calls=[]
    def transport(dest,data,name,text,**options):
        assert dest==destination
        calls.append((data,name,text,options))
        return 'sent',101

    assert dispatch_one(settings,destination=destination,transport=transport,site_origin='https://testserver')
    assert not dispatch_one(settings,destination=destination,transport=transport)
    data,name,text,options=calls[0]
    assert name.endswith('.oblx') and text.startswith('Распил · MF-') and email in text
    assert 'Материалов — 2 · Деталей — 4' in text and 'Предварительная сумма — ' in text and ' BYN' in text
    assert 'https://testserver/editor?order='+o['order_id'] in text
    materials={m.findtext('Code'):m.findall('./Details/Detail') for m in ET.fromstring(data).findall('./Materials/Material')}
    assert list(materials)==['621 PO','621 PE']
    part=materials['621 PO'][0]
    assert part.findtext('Pos')=='1'
    assert [p.findtext('Pos') for p in materials['621 PE']]==['1','2']
    assert (part.findtext('WithoutButLength'),part.findtext('WithoutButWidth'))==('600','400')
    assert Decimal(part.findtext('Width'))==Decimal(400)+Decimal(edge['thickness'])
    assert part.findtext('TopEdge_L1/Code')==edge['article']
    rotated=materials['621 PE'][0]
    assert (rotated.findtext('WithoutButLength'),rotated.findtext('WithoutButWidth'))==('610','400')
    assert rotated.findtext('Orient')=='Y' and rotated.findtext('Count')=='2'
    assert rotated.findtext('TopEdge_L1/Code')==edge['article'] and not rotated.findtext('LeftEdge_W1/Code')
    login(api,admin_user['email'])
    assert api.get(native).content==data
    archived='/api/v2/admin/constructor-orders'
    assert not api.get(archived).json()['items']
    archive=next(row for row in api.get(archived,params={'kind':'commercial_cut'}).json()['items'] if row['order_id']==o['order_id'])
    assert archive['status']=='sent' and archive['telegram_message_id']==101
    assert api.get(archived+'/'+o['order_id']+'/file').content==data
    def bot(dest,method,fields):
        assert dest==destination
        return 200,{'ok':True,'result':{'message_id':105}}

    buttons=options['reply_markup']['inline_keyboard']
    def click(data,actor=12345):
        handle_update(settings,destination,{'callback_query':{'id':str(uuid4()),'data':data,'from':{'id':actor},
            'message':{'chat':{'id':12345},'message_id':101,'caption':text}}},bot)

    click(buttons[0][0]['callback_data'],actor=12346)
    login(api,email)
    assert api.get(account).json()['status_label']=='Ожидает принятия'
    for _ in range(2):
        click(buttons[0][0]['callback_data'])
    assert api.get(account).json()['status_label']=='Принято в работу'
    click(buttons[1][0]['callback_data'])
    handle_update(settings,destination,{'message':{'chat':{'id':12345},'from':{'id':12345},
        'reply_to_message':{'message_id':105},'text':'Поправьте ширину полки'}},bot)
    returned=api.get(account).json()
    assert returned['status_label']=='Возвращена на доработку' and returned['problem_message']=='Поправьте ширину полки'
    corrected=revision(api,o,release,[request_detail(board,length='620',size_basis='blank')],
                       version=returned['optimistic_lock_version'],parent=r['revision_id'])
    assert submit(api,o,corrected,calc(api,o,corrected)).status_code==200
    click(buttons[0][0]['callback_data'])
    assert api.get(account).json()['status_label']=='Ожидает принятия'
    with transaction(settings) as conn:
        assert conn.execute("""SELECT count(*) n FROM mf_audit WHERE action='commercial_cut.order.accepted'
            AND object_id=%s""",(o['order_id'],)).fetchone()['n']==1
        assert conn.execute('SELECT count(*) n FROM mf_production_jobs WHERE order_id=%s',
                            (o['order_id'],)).fetchone()['n']==0
