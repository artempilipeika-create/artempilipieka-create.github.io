"""Conservative print checks and owner-confirmed joints. Never create drilling from a rule."""
from collections import defaultdict
from hashlib import sha256
import json

from . import label_guide, label_marks, label_hardware as hw, label_machining as ma
from . import label_sheets as s, label_route, label_model, label_library
from .security import error

METHODS={
    'confirmat':'Конфирмат','dowel':'Шкант','screw':'Шуруп','eccentric':'Эксцентрик',
    'pin':'Полкодержатель','groove':'Посадка в паз','bracket':'Уголок',
    'hinge':'Петля с ответной планкой','support':'Опирание без сверления',
    'slide':'Направляющая','frame':'Крепление в рамке','glue':'Склейка',
}


def signature(parts,extra):
    """Match the entire module, including relative orientation, holes, cuts and fittings.
    Deliberately exclude position numbers, serials, client strings and room translation.
    """
    base=parts[0]['matrix']
    data=extra.get(hw.CACHE,{}).get(parts[0]['group'],{})
    slots={p['no']:i for i,p in enumerate(parts)}
    rows=[]
    for p in parts:
        matrix=p['matrix']
        rotation=[[v or 0 for v in label_model.rounded(label_model.local(base,[row[k] for row in matrix],k==3))]
                  for k in range(4)]
        rows.append([s.role(p),s.category(p),p['dim'],rotation,p['rings'],p['holes'],p['edges'],
                     extra.get(ma.CACHE,{}).get(str(p['no']),[])])
    products=[[q['type'],q['sku'],q['size'],[[slots.get(n),i] for n,i in q['refs']]] for q in data.get('items',())]
    return sha256(json.dumps([rows,products],separators=(',',':'),sort_keys=True).encode()).hexdigest()


def apply(parts,extra,source):
    """Copy rules only at import. Reopening old orders never silently reinterprets them."""
    if not source:
        return
    for group,ps in label_route.grouped(parts).items():
        target=extra.get(hw.CACHE,{}).get(group)
        if target is None:
            continue
        key=signature(ps,extra)
        for row in source.get(key,[]):
            i,j,kind=row
            if 0<=i<len(ps) and 0<=j<len(ps) and i!=j and kind in METHODS:
                target.setdefault('manual',[]).append(dict(a=ps[i]['no'],b=ps[j]['no'],method=kind,inherited=True))


def inherit(conn,owner,parts,extra):
    rules={}
    for row in conn.execute("""SELECT view_extras->'link_templates' AS catalog FROM mf_label_releases
          WHERE owner_id=%s AND revoked_at IS NULL AND view_extras ? 'link_templates'
          ORDER BY created_at,release_id""",(owner,)):
        rules.update(row['catalog'])
    apply(parts,extra,rules)


def edit(parts,extra,a,b,method,reuse):
    p,q=label_route.choose(parts,a),label_route.choose(parts,b)
    if (p['group']!=q['group'] or a==b or any(label_marks.guide(v) for v in (p,q))
            or method and method not in METHODS):
        error(422,'LABEL_BAD_JOINT')
    ps=[v for v in parts if v['group']==p['group']]
    data=extra.get(hw.CACHE,{}).get(p['group'])
    if data is None or len(ps)>350:
        error(422,'LABEL_BAD_JOINT')
    manual=data.get('manual',[])
    previous=next((v for v in manual if {v['a'],v['b']}=={a,b}),None)
    rows=[v for v in manual if v is not previous]
    if method:
        if len(rows)>=500:
            error(413,'LABEL_DRAWING_SIZE')
        rows.append(dict(a=a,b=b,method=method,reuse=reuse))
    data['manual']=rows
    if reuse or previous and (previous.get('reuse') or previous.get('inherited')):
        indices={v['no']:i for i,v in enumerate(ps)}
        saved=[[indices[v['a']],indices[v['b']],v['method']] for v in rows if v.get('reuse') or v.get('inherited')]
        extra.setdefault('link_templates',{})[signature(ps,extra)]=saved


def inspect(parts,extra):
    groups=label_route.grouped(parts)
    eligible=({row['token'] for row in label_library.print_rows(parts)}
              if parts and 'library' in parts[0] else None)
    rows=[]
    totals=defaultdict(int)
    for group,ps in groups.items():
        data=extra.get(hw.CACHE,{}).get(group,{})
        real=[p for p in ps if not label_marks.guide(p)]
        if not real:
            continue
        checks=defaultdict(list)
        cuts=extra.get(ma.CACHE,{})
        missing=data=={} or ma.CACHE not in extra
        if missing:
            checks[real[0]['no']].append((2,'Нет сохранённых данных фурнитуры или обработки. Повторите проверку архива.'))
        if len(ps)>350 or len(ps)*len(data.get('items',()))>250000 or sum(len(cuts.get(str(p['no']),())) for p in ps)>800:
            checks[real[0]['no']].append((2,'Модуль слишком сложен для автоматической проверки.'))
            joints=[]
        else:
            joints=list(label_guide.joints(real,data,cuts))
        paired={n for a,b,*_ in joints for n in (a,b)}
        paired.update(n for row in data.get('manual',()) for n in (row['a'],row['b']))
        for desc in data.get('details',()):
            if desc['kind']=='counter':
                paired.update(desc['panels'])
        for item in data.get('items',()):
            if item.get('frameNo') and item['refs']:
                paired.add(item['frameNo'])
            if item['type'] in ('rack','cargo','magic','basket','hinge','lift','slide','hanger') and not item['refs']:
                checks[real[0]['no']].append((1,'Нет подтверждённых точек установки · '+item['name']+' '+item['sku']))
        for note in hw.limits(data) if data else ():
            checks[real[0]['no']].append((1,note))
        if not data.get('items') and len(real)>1 and not joints and not data.get('manual'):
            checks[real[0]['no']].append((2,'Нет связей, по которым можно собрать этот модуль.'))
        for p in real:
            n=p['no']
            if s.mark(p)=='—':
                checks[n].append((2,'Нет читаемой позиции для печати.'))
            elif eligible is not None and p['token'] not in eligible:
                checks[n].append((2,'Нет однозначной привязки QR. Сверьте позицию, наименование, экземпляр и материал.'))
            if not p.get('material'):
                checks[n].append((1,'Уточните материал детали.'))
            ops=cuts.get(str(n),())
            if any(op.get('kind')=='check' for op in ops) or label_machining_required(p,ops):
                checks[n].append((2,'Не подтверждена обработка. Нужен проверенный чертёж.'))
            if n not in paired:
                checks[n].append((1,'Не определено соединение с другой деталью.'))
            if any(label_marks.technical(h) for h in p['holes']):
                checks[n].append((1,'Есть служебные точки. Проверьте узел до сверления.'))
        level=max((value for items in checks.values() for value,_ in items),default=0)
        totals[str(level)]+=1
        issues=[dict(pick=p['no'],level=value,reason=why) for p in real for value,why in dict.fromkeys(checks[p['no']])]
        records=[dict(v,title=METHODS[v['method']]) for v in data.get('manual',())]
        rows.append(dict(code=label_route.code(ps),pick=real[0]['no'],members=[p['no'] for p in real],level=level,issues=issues,manual=records))
    return dict(level=max((row['level'] for row in rows),default=2),modules=rows,counts=[totals[str(i)] for i in range(3)],
                methods=METHODS,base=extra.get('room_base'))


def label_machining_required(p,ops):
    return not ops and ma.needed(p)
