"""Private, read-only register for the exact design and the settled quote.

Purchasing and drilling lines describe the source of the charge. They are never
substituted for physical hole coordinates or manufacturing instructions.
"""
from collections import Counter
from decimal import Decimal
from hashlib import sha256
from io import BytesIO
import json

from . import constructor_cutlist as cutlist, constructor_stock, panel_grain
from .estimate_details import _money


class PanelAudit(list):
    physical = True


def display(value):
    return format(Decimal(str(value)).normalize(), 'f').replace('.', ',')


def size(values):
    return ' × '.join(display(v) for v in values)


def costs(quote):
    """Sum the previously apportioned cents once, without reapplying markup."""
    result = {}
    for part in quote['estimateDetails']['parts']:
        cents, missing, lines, drilling, reference = 0, 0, [], [], False
        for group, index, amount, qty in part['lines']:
            row = quote['groups'][group]['rows'][index]
            label = row['name']
            if qty is not None:
                label += ' · '+display(qty)+' '+row['unit']
            if row.get('reference'):
                reference = True
            if amount is not None:
                cents += amount
            else:
                missing += 1
            key = row.get('key') or ''
            if group=='work' and (key.startswith(('drill:', 'drilling-unverified:', 'ms-body:drill:'))):
                drilling.append(label + (' · сверить' if key.startswith('drilling-unverified:') else ''))
            lines.append(dict(name=label, group=quote['groups'][group]['title'], cents=amount,
                              reason=row.get('reason') if amount is None else None))
        result[part['id']] = dict(cents=cents, missing=missing, lines=lines,
                                  drilling=drilling, reference=reference)
    return result


def operations(part, item):
    names = {'groove':'Паз','rabbet':'Четверть','miter':'Запил','gripGroove':'Паз ручки',
             'rect':'Прямоугольный вырез','corner':'Г-образный вырез','notch':'П-образный вырез',
             'circle':'Круглое отверстие','oval':'Овальное отверстие','slope':'Скос',
             'polygon':'Контур по точкам','round':'Скругление угла'}
    result = []
    for c in item.get('blank_machining') or ():
        text = [names.get(c['kind'], c['kind'])]
        for field, title in [('edge','торец'),('face','пласть'),('width','ширина'),('depth','глубина'),
                             ('offset','отступ'),('start','начало'),('end','конец'),('lightSystem','подсветка')]:
            if c.get(field) is not None:
                text.append(title+' '+str(c[field]))
        result.append(' · '.join(text))
    for c in item.get('blank_cutouts') or ():
        text=names.get(c['kind'], c['kind'])
        if c.get('r'):
            text+=' · R'+display(c['r'])
        if c.get('cutterDiameter'):
            text+=' · фреза Ø'+display(c['cutterDiameter'])+' мм'
        result.append(text+' · по чертежу')
    for c in part.get('cuts') or ():
        result.append((c.get('name') or c.get('key') or 'Обработка')+
                      (' · '+display(c['mm'])+' мм' if c.get('mm') is not None else ''))
    if part.get('laminated'):
        result.append('Склейка 18 + 18 мм')
    return result


def describe(part, item, labels, stocks, identities, audit):
    variant = str(part.get('variant') or '')
    stock = stocks.get(variant, {})
    identity = identities.get(variant) or {}
    material = labels.get(variant) or part.get('materialName') or audit.get('material')
    article = identity.get('article') or stock.get('article') or audit.get('article')
    if other := item.get('blank_backing_variant_id'):
        secondary = labels.get(str(other)) or 'Уточнить второй материал'
        material = (material or 'Уточнить первый материал')+' / '+secondary
        article = ' / '.join(filter(None,[article,(stocks.get(str(other)) or {}).get('article')]))
    sides, review = cutlist.panel_edges(part)
    tapes = []
    for edge in sides['length']+sides['width']:
        if not edge:
            tapes.append('?' if review else '—')
            continue
        tape = display(edge['thick'])+' мм' if edge.get('thick') else 'Уточнить'
        tapes.append(tape+(' · '+str(edge['article']) if edge.get('article') else ''))
    thickness = part['thickness']
    length, width = part['length'], part['width']
    finished = [length,width,thickness]
    if item.get('blank_site_trim'):
        finished = [item['blank_length_mm'],item['blank_width_mm'],thickness]
    # The workshop cut list already includes site trim. Matched edge milling
    # compensates the band thickness. Never deduct it twice.
    blank = [length,width,thickness]
    if part.get('laminated'):
        from .commercial_dimensions import STANDARD_GLUE_ALLOWANCE_MM
        blank = [float(length)+2*float(STANDARD_GLUE_ALLOWANCE_MM),
                 float(width)+2*float(STANDARD_GLUE_ALLOWANCE_MM),18]
    grain = panel_grain.note(item)
    if not grain and stock and not part.get('glass'):
        axis, _ = constructor_stock.orientation(stock)
        grain = {'none':'Без направления','length':'Вдоль длины','width':'Вдоль ширины'}[axis]
    note = ' · '.join(filter(None, (item.get('production_note'),part.get('productionNote'),
                                     'Сверить кромление' if review else None)))
    return dict(id=str(part.get('id') or ''), source=part.get('source_item_id'),
                position=part['mark'], product=part['mark'].partition('-')[0],
                name=part['name'], material=material or 'Уточнить', article=article or '',
                blank=size(blank)+(' · 2 шт.' if part.get('laminated') else ''),
                finished=size(finished), size=[float(v) for v in finished], qty=part.get('qty',1),
                grain=grain or ('—' if part.get('glass') else 'Уточнить'),
                tapes=tapes, note=note, operations=operations(part,item))


def build(scene, quote, labels, stocks, numbers=None, audit=()):
    priced = costs(quote)
    detail = list(cutlist.positioned_panels(scene, numbers, scene_order=True))
    ids = Counter(str(p.get('id') or '') for p,_ in detail)
    audit_by_id = {a['id']:a for a in audit}
    rows = []
    for part, item in detail:
        ident = str(part.get('id') or '')
        row = describe(part, item, labels, stocks, scene.get('materialIdentities') or {}, audit_by_id.get(ident,{}))
        # Never spread a module or assembly amount between similarly named panels.
        row['cost'] = priced.pop(ident,None) if ident and ids[ident]==1 else None
        rows.append(row)
    items = {it['item_id']:it for it in scene.get('items') or []}
    shared = [dict(id=key, name=items.get(key,{}).get('name') or 'Общие расходы', cost=entry)
              for key,entry in priced.items()]
    assigned = sum(row['cost']['cents'] for row in rows if row['cost'])
    common = sum(item['cost']['cents'] for item in shared)
    total = _money(quote['total'])
    if assigned+common != total:
        raise ValueError('Не совпали суммы деталировки и сметы. Повторите расчёт.')
    report = dict(rows=rows, shared=shared, assigned=assigned, common=common, total=total,
                  currency=quote['currency'], missing=quote['missing'], reference=quote.get('referenceCount',0))
    report['stamp'] = sha256(json.dumps(report,sort_keys=True,default=str,ensure_ascii=False).encode()).hexdigest()
    return report


def state(cost):
    if not cost:
        return 'Нет отдельной суммы'
    if cost['missing']:
        return 'Уточнить строк · '+str(cost['missing'])
    return 'Есть ориентир' if cost['reference'] else 'Рассчитано'


def drill(cost):
    return '\n'.join((cost or {}).get('drilling') or []) or 'Нет отдельных данных'


def spreadsheet(report):
    currency = report['currency']
    columns = ('Изделие','Позиция','Наименование','Материал','Артикул','Заготовка, мм','Готовая деталь, мм',
               'Кол-во','Направление рисунка','X1','X2','Y1','Y2','Обработка','Присадка по смете',
               'Примечание','Состояние цены','Сумма, '+currency)
    def tail(cost):
        return state(cost), Decimal(cost['cents'])/100 if cost else None
    data = [(r['product'],r['position'],r['name'],r['material'],r['article'],r['blank'],r['finished'],
             r['qty'],r['grain'],*r['tapes'],'\n'.join(r['operations']),drill(r['cost']),r['note'],*tail(r['cost']))
            for r in report['rows']]
    for r in report['shared']:
        data.append(('Общее','',r['name'],*(['']*11),drill(r['cost']),'Без распределения',*tail(r['cost'])))
    data.append(('Итого','','Включены рассчитанные строки',*(['']*12),'Не является картой сверления',
                 'Уточнить строк · '+str(report['missing']), Decimal(report['total'])/100))
    return cutlist.render_columns(columns,data,widths=[12,13,35,36,23,27,24,10,26,17,17,17,17,42,45,38,25,20])


def pdf(report):
    from reportlab.lib.pagesizes import A3, landscape
    from reportlab.lib.colors import HexColor
    from reportlab.pdfbase.pdfmetrics import stringWidth
    from .localized_pdf import Canvas
    from .sales_album import fonts

    fonts()
    out = BytesIO()
    w,h = landscape(A3)
    c = Canvas(out,pagesize=(w,h))
    widths = [78,168,158,143,128,172,174,99]
    def wrap(value,width):
        lines=[]
        for paragraph in str(value or '—').splitlines():
            line=''
            for token in paragraph.split():
                test=(line+' '+token).strip()
                if line and stringWidth(test,'Sales',9)>width-10:
                    lines.append(line)
                    line=''
                while stringWidth(token,'Sales',9)>width-10:
                    length=max(1,int((width-10)/10))
                    lines.append(token[:length])
                    token=token[length:]
                line=(line+' '+token).strip()
            lines.append(line)
        return lines or ['—']
    def money(value):
        return f'{value/100:.2f}'.replace('.',',')
    def start():
        c.setFillColor(HexColor('#174c39'))
        c.setFont('SalesBold',17)
        c.drawString(35,h-40,'Деталировка и сверка сметы')
        c.setFont('Sales',10)
        c.drawRightString(w-35,h-40,'Лист '+str(c.getPageNumber())+'    /    '+report['currency'])
        c.drawString(35,h-60,'Детали '+money(report['assigned'])+'     Общие и без распределения '+money(report['common'])+
                     '     Рассчитано '+money(report['total'])+'     Уточнить строк '+str(report['missing']))
        c.drawString(35,h-77,'Размеры в мм. Количество сверлений относится к смете. Для производства нужна проверенная карта присадки.')
        c.rect(35,h-109,sum(widths),23,stroke=0,fill=1)
        c.setFillColorRGB(1,1,1)
        c.setFont('SalesBold',9)
        x=35
        for header,width in zip(['Позиция','Деталь и кол-во','Материал и артикул','Заготовка / готовая',
                                  'ПВХ и рисунок','Обработка и заметки','Присадка по смете','Сумма'],widths):
            c.drawString(x+4,h-101,header)
            x+=width
        return h-109
    y=start()
    for i,r in enumerate([*report['rows'],*report['shared']]):
        cost=r['cost']
        position=r.get('position','Общее')
        total=(money(cost['cents'])+'\n' if cost else '')+state(cost)
        if 'position' in r:
            tape='\n'.join(k+' · '+v for k,v in zip(('X1','X2','Y1','Y2'),r['tapes']))
            values=[position,r['name']+'\n'+str(r['qty'])+' шт.',r['material']+'\n'+r['article'],
                    r['blank']+'\n'+r['finished'],tape+'\n'+r['grain'],
                    '\n'.join([*r['operations'],r['note']]),drill(cost),total]
        else:
            values=[position,r['name'],'','','','Без распределения',drill(cost),total]
        columns=[wrap(v,width) for v,width in zip(values,widths)]
        count=max(map(len,columns))
        for offset in range(0,count,50):
            height=12*min(count-offset,50)+11
            if y-height<28:
                c.showPage()
                y=start()
            if i%2==0:
                c.setFillColor(HexColor('#edf4ef'))
                c.rect(35,y-height,sum(widths),height,stroke=0,fill=1)
            c.setFillColor(HexColor('#172e27'))
            c.setFont('Sales',9)
            x=35
            for j,(column,width) in enumerate(zip(columns,widths)):
                lines=column[offset:offset+50] if j or not offset else [position,'прод.']
                for line_no,line in enumerate(lines):
                    c.drawString(x+4,y-14-line_no*12,line)
                x+=width
            y-=height
    c.save()
    return out.getvalue()
