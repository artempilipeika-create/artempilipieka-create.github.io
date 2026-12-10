"""Offline deterministic ReportLab renderer. No HTML, URLs, external fonts or finance formulas."""
from io import BytesIO
from pathlib import Path
from html import escape
import hashlib,json,sys,subprocess
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4,landscape
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate,Spacer,TableStyle,KeepTogether,KeepInFrame
from .localization import document_language, language, current_language
from .localized_pdf import Canvas, Paragraph, Table
from .document_projection import UNITS

VERSION='mf-preliminary-a4-v9-language'
RENDERER='reportlab-4.4.9-mf-v2'
FONTS={'DejaVuSans.ttf':'ae7b7855e115a5966d8b1b3f80f254ccc117ec86f9965e202ee2940453837280',
 'DejaVuSans-Bold.ttf':'5c1247acef7f2b8522a31742c76d6adcb5569bacc0be7ceaa4dc39dd252ce895'}
ASSET_HASH=hashlib.sha256(Path(__file__).read_bytes()+Path(__file__).with_name('document_projection.py').read_bytes()+json.dumps(FONTS,sort_keys=True).encode()).hexdigest()
FOREST=colors.HexColor('#153d2d');INK=colors.HexColor('#20382c');MUTED=colors.HexColor('#68736b');RULE=colors.HexColor('#d9ddd2');PAPER=colors.HexColor('#f6f3eb');MINT=colors.HexColor('#e8efe9');SOFT=colors.HexColor('#f8faf8');WHITE=colors.white
PAGE=landscape(A4)
WIDTH=PAGE[0]-16*mm
HEIGHT=PAGE[1]-20*mm
MAX_BYTES=3_000_000

def n(value):
    return 'Уточняется' if value is None else str(value)

def validate(data):
    cut=data.get('commercial_cut',False)
    if len(json.dumps(data,ensure_ascii=False).encode())>(MAX_BYTES if cut else 500_000): raise ValueError('Document size limit')
    if not cut and sum(len(data[k]) for k in ('materials','edges','services'))>500: raise ValueError('Document row limit')
    def walk(v):
        if isinstance(v,str) and (len(v)>2000 or any(ord(c)<32 and c not in '\n\t' for c in v)): raise ValueError('Document text limit')
        if isinstance(v,dict):
            for x in v.values(): walk(x)
        if isinstance(v,list):
            for x in v: walk(x)
    walk(data)


def version_for_language(selected):
    selected = language(selected)
    return VERSION if selected == 'ru' else f'{VERSION}-{selected}'


def render(data, template_version=VERSION):
    with document_language(data.get('language', current_language.get())):
        return _render(data, template_version)


def _render(data, template_version):
    validate(data)
    cut=data.get('commercial_cut',False)
    root=Path(__file__).parent/'document_assets'
    for file,expected in FONTS.items():
        path=root/file
        if hashlib.sha256(path.read_bytes()).hexdigest()!=expected: raise ValueError('Font integrity')
        pdfmetrics.registerFont(TTFont('MF-Bold' if 'Bold' in file else 'MF',str(path)))
    pdfmetrics.registerFontFamily('MF',normal='MF',bold='MF-Bold',italic='MF',boldItalic='MF-Bold')
    font=pdfmetrics.getFont('MF').face.charToGlyph
    if not cut and any(ord(c)>=32 and ord(c) not in font for c in json.dumps(data,ensure_ascii=False)):
        raise ValueError('Unsupported glyph')
    styles={
      'body':ParagraphStyle('body',fontName='MF',fontSize=7.2,leading=8.6,textColor=INK,spaceAfter=1,splitLongWords=True),
      'small':ParagraphStyle('small',fontName='MF',fontSize=6.1,leading=7.2,textColor=MUTED,spaceAfter=.8),
      'heading':ParagraphStyle('heading',fontName='MF-Bold',fontSize=8.0,leading=9.4,textColor=FOREST,spaceBefore=2,spaceAfter=1.5,keepWithNext=False),
      'section':ParagraphStyle('section',fontName='MF-Bold',fontSize=7.5,leading=8.7,textColor=WHITE),
      'title':ParagraphStyle('title',fontName='MF-Bold',fontSize=15,leading=16.5,textColor=FOREST,spaceAfter=1),
      'amount':ParagraphStyle('amount',fontName='MF-Bold',fontSize=17,leading=18.5,textColor=FOREST,spaceAfter=1),
      'tablehead':ParagraphStyle('tablehead',fontName='MF-Bold',fontSize=6.4,leading=7.4,textColor=FOREST),
    }
    def p(text,style='body'):
        text=str(text)
        if cut: text=''.join(c if ord(c)<32 or ord(c) in font else '�' for c in text)
        return Paragraph(escape(text).replace('\n','<br/>'),styles[style])
    def short(value,limit=72):
        value=str(value or '').strip()
        return value if len(value)<=limit else value[:limit-1].rstrip()+'…'
    def table(headers,rows,widths,title):
        content=[[p(title,'section')]+['']*(len(headers)-1),[p(x,'tablehead') for x in headers]]+rows
        t=Table(content,colWidths=[WIDTH*w for w in widths],repeatRows=2,hAlign='LEFT',splitByRow=1)
        style=[('VALIGN',(0,0),(-1,-1),'TOP'),('SPAN',(0,0),(-1,0)),('BACKGROUND',(0,0),(-1,0),FOREST),
          ('BACKGROUND',(0,1),(-1,1),MINT),('LINEBELOW',(0,1),(-1,1),.55,RULE),('LINEBELOW',(0,2),(-1,-1),.25,RULE),
          ('LEFTPADDING',(0,0),(-1,-1),2.5),('RIGHTPADDING',(0,0),(-1,-1),2.5),('TOPPADDING',(0,0),(-1,-1),1.7),('BOTTOMPADDING',(0,0),(-1,-1),1.7)]
        for i in range(2,len(content)):
            if i%2==1: style.append(('BACKGROUND',(0,i),(-1,i),SOFT))
        t.setStyle(TableStyle(style));return t
    amount=n(data['amount'])+(' BYN' if data['amount'] is not None else '')
    header=Table([
      [p('Martin Forest','title'),p(data['title'],'heading'),p(data['amount_label'],'small')],
      [p('Заказ '+data['order_number']+' · '+data['order_name']),p('Клиент / компания: '+data['customer']),p(amount,'amount')],
      [p('Документ от '+data['date']+' · Редакция '+str(data['revision_number']),'small'),p(data['status_label'],'small'),p('Предварительно','small')]
    ],colWidths=[WIDTH*.33,WIDTH*.42,WIDTH*.25],style=TableStyle([
      ('VALIGN',(0,0),(-1,-1),'MIDDLE'),('BACKGROUND',(2,0),(2,-1),MINT),('BOX',(2,0),(2,-1),.6,RULE),
      ('LINEBELOW',(0,0),(1,0),1,FOREST),('LEFTPADDING',(0,0),(-1,-1),3),('RIGHTPADDING',(0,0),(-1,-1),3),
      ('TOPPADDING',(0,0),(-1,-1),1.2),('BOTTOMPADDING',(0,0),(-1,-1),1.2)
    ]))
    story=[header]
    detail_table=None
    if data['synthetic']: story.append(p('Тестовый пример: условные цены, не коммерческое предложение.','small'))
    if data.get('details'):
        rows=[]
        grains={'none':'Без текстуры','length':'По длине','width':'По ширине','unknown':'Уточняется'}
        for d in data['details']:
            m=d['material'];identity=' · '.join(v for v in (str(m.get('article') or ''),short(m.get('name'),52)) if v)
            label=str(d['number'])+'. '+(d['name'] or 'Деталь')
            edge_lines=[]
            for side in ('L1','L2','W1','W2'):
                e=d['edges'].get(side)
                if e:
                    code=str(e.get('article') or e.get('name') or 'Кромка')
                    size=(str(e.get('width') or '?')+'×'+str(e.get('thickness') or '?'))
                    text=code+' '+size
                else: text='Уточняется' if side in d.get('unresolved_edges',[]) else 'Нет'
                edge_lines.append(side+': '+text)
            thickness='36 мм\nСКЛЕЙКА 18+18' if d.get('route')=='glued_18_18' else n(d.get('finished_thickness'))+' мм'
            info=[p(label),p(identity,'small'),p(grains.get(d['grain'],'Уточняется'),'small')]
            if d.get('glue_backing'):
                b=d['glue_backing'];back=' · '.join(v for v in (str(b.get('article') or ''),short(b.get('name'),48)) if v)
                info.append(p('Подклейка: '+(back or 'материал уточняется'),'small'))
            if d['comments']: info.append(p(d['comments'],'small'))
            sizes=n(d['length'])+' × '+n(d['width'])
            if cut: sizes+='\n'+('Заготовка' if d.get('size_basis')=='blank' else 'С кромкой')
            rows.append([info,p(sizes),p(n(d['qty'])),p(thickness,'small'),p('\n'.join(edge_lines),'small')])
        detail_table=table(['Деталь / материал','Д × Ш, мм','Кол-во','Толщина','Кромка по сторонам'],rows,[.35,.13,.07,.12,.33],'Деталировка')
        if not cut: story.append(detail_table)
    if data['materials']:
        rows=[]
        for m in data['materials']:
            first=' · '.join(v for v in (str(m.get('article') or ''),str(m.get('name') or '')) if v)
            second=' · '.join(v for v in (short(m.get('manufacturer'),36),str(m.get('structure') or '')) if v)
            identity='\n'.join(v for v in (first,second) if v)
            dims=' · '.join([str(m['thickness'])+' мм' if m['thickness'] else '',str(m['length'])+' × '+str(m['width'])+' мм' if m['length'] and m['width'] else '']).strip(' ·')
            note=data['customer_material_notice'] if m['supply_source']=='customer' else ''
            info=[p(identity),p(dims,'small')]
            if note: info.append(p(note,'small'))
            quantity=n(m['quantity'])
            if m['unit']=='m2':
                info.append(p('Листов '+n(m['sheet_count'])+' · Площадь '+n(m['full_area_m2'])+
                              ' м² · Деловые обрезки '+n(m['retained_area_m2'])+' м²','small'))
                quantity+=' м²'
                price=n(m['unit_price'])+' / м²'
            else:
                price=n(m['unit_price'])+' / лист'
                if m.get('price_unit')=='m2': price+='\nЦена за м²: '+n(m['sale_price'])
            rows.append([info,p(quantity),p(price),p(n(m['amount']))])
        if any('detail_area_m2' in m for m in data['materials']): label='Площадь деталей'
        else: label='К оплате' if any(m['unit']=='m2' for m in data['materials']) else 'Расчётное количество листов'
        story.append(table(['Материал / формат',label,'Цена, BYN','Сумма, BYN'],rows,[.49,.17,.18,.16],'Материалы'))
    if data['edges']:
        rows=[]
        for e in data['edges']:
            info='\n'.join(v for v in (' · '.join(x for x in (str(e.get('article') or ''),short(e.get('name') or e.get('designation'),54)) if x),str(e.get('width') or '?')+' × '+str(e.get('thickness') or '?')+' мм') if v)
            metres='Чистовой: '+n(e['net_metres'])+' м'
            if e.get('policy'):
                metres+='\nК расчёту: '+n(e['billable_metres'])+' м'
            if e['supply_source']=='customer': info+='\nКромка заказчика'
            price_text='Нет стоимости' if e['unit_price'] is None else n(e['unit_price'])+' / м'
            amount_text='Нет стоимости' if e['amount'] is None else n(e['amount'])
            rows.append([p(info),p(metres,'small'),p(price_text),p(amount_text)])
        story.append(table(['Кромка','Метраж','Цена, BYN','Сумма, BYN'],rows,[.38,.28,.18,.16],'Материал кромки'))
    if data['services']:
        story.append(table(['Операция','Объём','Тариф, BYN','Сумма, BYN'],[[p(s['name']),p(n(s['quantity'])+' '+UNITS.get(s['unit'],'')),p(n(s['unit_price'])),p(n(s['amount']))] for s in data['services']],[.49,.17,.18,.16],'Производственные услуги'))
    story.append(table(['Категория','До скидки','Скидка, %','Скидка, BYN','После, BYN'],[[p(d['name']),p(n(d['gross'])),p(n(d['percent']),'small' if d['percent'] is None else 'body'),p(n(d['discount'])),p(n(d['net']))] for d in data['discounts']],[.36,.16,.14,.17,.17],'Три независимые скидки'))
    if data['state']!='complete':
        story.append(p('Требует уточнения стоимости','heading'))
        for text in data['unresolved']: story.append(p(text,'small'))
        story.append(p('Указанные суммы включают только рассчитанные позиции.','small'))
    story.extend([Spacer(1,3),p(data['disclaimer'],'small')])
    if cut and detail_table: story.extend([Spacer(1,6),detail_table])
    def footer(canvas,doc):
        if not cut and doc.page>1: raise ValueError('One-page preliminary document overflow')
        canvas.saveState();canvas.setFillColor(FOREST);canvas.rect(0,PAGE[1]-4*mm,PAGE[0],4*mm,fill=1,stroke=0)
        canvas.setFont('MF',6.5);canvas.setFillColor(MUTED)
        canvas.drawString(8*mm,5*mm,'Martin Forest · Заказ '+data['order_number'])
        canvas.drawRightString(PAGE[0]-8*mm,5*mm,'Предварительный расчёт · '+(str(doc.page) if cut else '1 лист'))
        canvas.restoreState()
    buf=BytesIO();doc=SimpleDocTemplate(buf,pagesize=PAGE,leftMargin=8*mm,rightMargin=8*mm,topMargin=8*mm,bottomMargin=8*mm,
        title=data['title'],author='Martin Forest',subject='Предварительный расчёт · '+template_version)
    doc.build(story if cut else [KeepInFrame(WIDTH,HEIGHT,story,mode='shrink')],onFirstPage=footer,onLaterPages=footer,canvasmaker=lambda *a,**kw:Canvas(*a,**{**kw,'invariant':1,'pageCompression':1}))
    return buf.getvalue()


def bounded_render(data):
    validate(data)
    proc=subprocess.run([sys.executable,'-m','backend.v2.document_renderer'],input=json.dumps({'view':data,'template':version_for_language(data.get('language'))},ensure_ascii=False).encode(),
        stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=30,check=False)
    if proc.returncode or not proc.stdout.startswith(b'%PDF-') or len(proc.stdout)>10_000_000: raise ValueError('Document render failed')
    return proc.stdout

if __name__=='__main__':
    # Process limits belong to the Linux worker, not font metadata imports.
    import resource
    resource.setrlimit(resource.RLIMIT_AS,(512*1024*1024,512*1024*1024))
    resource.setrlimit(resource.RLIMIT_CPU,(20,20))
    resource.setrlimit(resource.RLIMIT_NOFILE,(32,32))
    data=json.loads(sys.stdin.buffer.read(MAX_BYTES+512));sys.stdout.buffer.write(render(data['view'],data['template']))
