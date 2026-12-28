"""Manual allocations of a single native BOM. They never affect purchases or drilling."""
from decimal import Decimal
from hashlib import sha256
import json

from .customer_hardware import measured, module_rows


def distribution(view, order):
    """Use a stable signature independent of project numbering and placement."""
    from .manual_assembly_steps import TITLES
    items=view.data['items']
    if len(items)!=1 or items[0].get('module_type')=='blank':
        raise ValueError('Для сборного корпуса крепёж распределяется по деталям.')
    item,=items
    rows=module_rows(items,quantities=True)
    steps=[]
    fingerprint=[]
    for number,(key,chosen,suffix) in enumerate(order,1):
        parts=[s.part for s in chosen if s.part.get('source_item_id')==item['item_id']]
        if not parts:
            continue
        steps.append(dict(step=number,title=TITLES[key][0]+suffix,
                          names=[p['name'] for p in parts]))
        fingerprint.append([number,key,[[p.get('id'),p['name'],*[str(Decimal(str(p[k])).normalize())
                            for k in ('length','width','thickness')]] for p in parts]])
    if not rows or not steps:
        raise ValueError('Нет подтверждённой ведомости или разнесённого вида этого изделия.')
    for i,r in enumerate(rows,1):
        r.update(row=i,whole=r['unit'] not in ('m','m2','kg'))
    signature=[item.get('bazis_id'),item.get('bazis_sha256'),fingerprint,rows]
    stamp=sha256(json.dumps(signature,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
    result=dict(stamp=stamp,steps=steps,rows=rows,shares=[],stale=False)
    saved=item.get('assembly_distribution')
    if saved:
        if saved.get('stamp')==stamp:
            try:
                resolve(result,saved['shares'])
                result['shares']=saved['shares']
            except (ValueError,KeyError):
                result['stale']=True
        else:
            result['stale']=True
    return result


def preview(scene,item_id):
    from .assembly_documents import prepare
    from .production_drawing_geometry import build_views
    from .manual_assembly_steps import ordered_steps
    if not any(item['item_id']==item_id for item in scene.get('items') or []):
        raise ValueError('Выберите изделие.')
    views,_=build_views(prepare(scene,None,production=True))
    for view in views:
        if any(p['item_id']==item_id for p in view.data['items']):
            return distribution(view, ordered_steps([s for s in view.solids if s.part.get('mark')]))
    raise ValueError('У этого изделия нет отдельного сборочного листа.')


def resolve(schedule,shares):
    by_step={s['step']:[] for s in schedule['steps']}
    rows={r['row']:r for r in schedule['rows']}
    assigned={n:{} for n in rows}
    for share in shares:
        i,s=share['row'],share['step']
        value=Decimal(str(share['quantity']))
        if (s not in by_step or i not in rows or s in assigned[i] or rows[i]['qty'] is None
                or not value.is_finite() or value<=0 or value>1000000
                or value!=round(value,0 if rows[i]['whole'] else 3)):
            raise ValueError('Проверьте этапы и количество крепежа.')
        assigned[i][s]=value
    ledger=[]
    for i,r in rows.items():
        name=r['name']+(' · '+r['article'] if r['article'] else '')
        used=sum(assigned[i].values(),Decimal(0))
        left=Decimal(r['qty'])-used if r['qty'] is not None else None
        if left is not None and left<0:
            raise ValueError('Назначено больше, чем указано в ведомости.')
        detail=[]
        for s,q in sorted(assigned[i].items()):
            amount=measured(q,r['unit'])
            by_step[s].append((str(i),name,amount))
            detail.append('Ш'+str(s)+' · '+amount)
        ledger.append((str(i),name,r['installed'],'   /   '.join(detail) or '—',
                       measured(left,r['unit']) if left is None or left else '—'))
    return dict(by_step=by_step,ledger=ledger,stale=False)


def saved_for(module,order):
    if not any(item.get('assembly_distribution') for item in module.view.data['items']):
        return None
    try:
        schedule=distribution(module.view,order)
        if schedule['stale'] or not schedule['shares']:
            return {'stale':True}
        return resolve(schedule,schedule['shares'])
    except ValueError:
        return {'stale':True}


def distribution_pages(canvas,module,title,reference,plan):
    from .manual_assembly import rows_for,take,table
    from .manual_assembly_steps import sheet
    from .manual_assembly_views import Page,TEAL
    if plan['stale']:
        return
    spans=(12,118,30,87,32)
    rows=rows_for(plan['ledger'],spans)
    caption='Распределение крепежа по шагам'
    first=True
    while rows:
        page=Page(canvas,wide=True)
        if first:
            key='schedule-'+module.mark
            canvas.bookmarkPage(key)
            canvas.addOutlineEntry(module.mark+' · '+caption,key)
        sheet(page,module.mark,caption+('' if first else ' · продолжение'),title+' · '+module.name,reference,
              'Назначения введены вручную. Сверьте остаток и состав комплектов по ведомости модуля. Распределение не изменяет закупку и стоимость.')
        page.link(9,6,279,15,'mod-'+module.mark)
        chunk,_=take(rows,144)
        if not chunk:
            raise ValueError('Разбейте слишком длинное назначение на несколько строк.')
        table(page,9,26,'Ш — номер шага сборки. Количество на шаг указано один раз для всех его листов.',
              ('№','Наименование и артикул','На модуль','По шагам','Не назначено'),spans,chunk,TEAL)
        canvas.showPage()
        first=False
