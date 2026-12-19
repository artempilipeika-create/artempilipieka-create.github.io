"""Module-scoped assembly instructions. Positions are captions, never join keys."""
from math import dist

from . import label_hardware as hw, label_marks, label_model as model, label_sheets as sheet


def grooves(panels,cuts):
    """Match the actual thin back to the volume of a groove in a different panel."""
    backs=[p for p in panels if sheet.role(p)=='Задняя стенка' and sheet.category(p)=='case']
    for p in panels:
        if sheet.category(p)!='case':
            continue
        for op in cuts.get(str(p['no']),()):
            if op.get('kind')!='groove' or 'box' not in op:
                continue
            axis=op['axis']
            along=op['along']
            across=3-axis-along
            box=op['box']
            for q in backs:
                if p is q or q['dim'][2]>box[across][1]-box[across][0]+.05:
                    continue
                normal=model.local(p['matrix'],[r[2] for r in q['matrix']],False)
                if abs(normal[across])<.99999:
                    continue
                lo=sheet.bounds(model.local(p['matrix'],v) for v in sheet.points(q))
                overlap=[min(a[1],b[1])-max(a[0],b[0]) for a,b in zip(lo,box)]
                if (overlap[across]>=q['dim'][2]-.05 and overlap[axis]>.25
                        and overlap[along]>.8*(lo[along][1]-lo[along][0])
                        and (lo[axis][0]<-.1 or lo[axis][1]>p['dim'][axis]+.1)):
                    yield p['no'],q['no'],op


def mounted_pin(item,panels,by_no,boxes):
    """Ignore spare holes above/below the pin. A translated fitting may have just one entry."""
    origin=item.get('origin')
    matches=[]
    for n,index in item['refs']:
        p=by_no[n]
        h=p['holes'][index]
        point=model.apply(p['matrix'],h[:3])
        if (h[5]!=2 or label_marks.centre(h) or abs(p['matrix'][1][2])>.01 or
                (len(item['refs'])>1 and (not origin or dist(origin,point)>.08))):
            continue
        for q in panels:
            if q['kind']!='Полка' or q is p or abs(q['matrix'][1][2])<.999:
                continue
            b=boxes[q['no']]
            local=model.local(q['matrix'],point)
            direction=model.local(q['matrix'],[r[2]*-h[6] for r in p['matrix']],False)
            if (0<=b[1][0]-point[1]<=12 and
                    any(abs(direction[k])>.999 and -5<=(local[k] if direction[k]>0 else q['dim'][k]-local[k])<=.1
                        and 0<=local[1-k]<=q['dim'][1-k] for k in (0,1))):
                matches.append((n,index,q['no']))
    return matches[0] if len(matches)==1 else None


def joints(panels,data,cuts):
    by_no={p['no']:p for p in panels}
    boxes={n:sheet.bounds(sheet.points(p)) for n,p in by_no.items()}
    plates=matching_plates(data,by_no)
    for item in data.get('items',()):
        refs=item['refs']
        if not refs or any(n not in by_no or i>=len(by_no[n]['holes']) for n,i in refs):
            continue
        kind=item['type']
        if id(item) in plates:
            plate=plates[id(item)]
            refs=refs+plate['refs']
            item=dict(item,name=item['name']+' + планка',sku=' / '.join(filter(None,[item['sku'],plate['sku']])))
        if kind=='pin':
            mount=mounted_pin(item,panels,by_no,boxes)
            if mount:
                n,i,other=mount
                yield n,other,item,[(n,i)],None
            continue
        pair=list(dict.fromkeys(n for n,_ in refs))
        if len(pair)!=2 or kind not in hw.FASTENERS | {'hinge','angle','lift'}:
            continue
        if not all(any(n==k and not label_marks.centre(by_no[n]['holes'][i]) for n,i in refs)
                   for k in pair) and kind not in ('hinge','lift','angle'):
            continue
        def first(n):
            holes=[by_no[k]['holes'][i] for k,i in refs if k==n]
            if kind=='hinge':
                return by_no[n]['kind'] in ('Фасад','Дверь')
            if kind=='eccentric':
                return len(holes)==1
            if kind in ('confirmat','screw','bolt','nail'):
                return any(h[4]>=by_no[n]['dim'][int(h[5])]-.001 for h in holes)
            return False
        if first(pair[1]) and not first(pair[0]):
            pair.reverse()
        if kind in ('confirmat','screw','bolt','nail') and first(pair[0])==first(pair[1]):
            continue
        yield *pair,item,refs,None
    for a,b,op in grooves(panels,cuts):
        yield a,b,dict(type='groove',name='Паз задней стенки',sku='',size='',unit='шт.'),[],op


def matching_plates(data,panels):
    """Separately modelled plates need an unambiguous cup and symmetric pair at the same level."""
    cups=[]
    plates=[]
    for item in data.get('items',()):
        if item['type'] not in ('hinge','plate') or len({n for n,_ in item['refs']})!=1:
            continue
        p=panels.get(item['refs'][0][0])
        if not p:
            continue
        holes=[p['holes'][i] for _,i in item['refs']]
        if item['type']=='hinge' and sheet.category(p)=='front':
            cup=[h for h in holes if h[5]==2 and abs(h[3]-35)<.01]
            if len(cup)==1:
                cups.append((item,model.apply(p['matrix'],cup[0][:3])))
        elif item['type']=='plate' and len(holes)==2 and sheet.category(p)=='case':
            if holes[0][5]!=2 or holes[0][3:]!=holes[1][3:]:
                continue
            a,b=[model.apply(p['matrix'],h[:3]) for h in holes]
            if abs(abs(a[1]-b[1])-32)<.06 and abs(a[0]-b[0])+abs(a[2]-b[2])<.06:
                plates.append((item,[(x+y)/2 for x,y in zip(a,b)],[r[2]*holes[0][6] for r in p['matrix']]))
    result={}
    claimed=set()
    duplicate=set()
    if len(cups)*len(plates)>40000:
        return result
    for item,pt in cups:
        matches=[]
        for plate,mid,normal in plates:
            gap=sum((a-b)*d for a,b,d in zip(mid,pt,normal))
            if abs(mid[1]-pt[1])<.06 and 0<gap<40 and dist(pt,mid)<100:
                matches.append(plate)
        if len(matches)==1:
            plate=matches[0]
            if id(plate) in claimed:
                duplicate.add(id(plate))
            claimed.add(id(plate))
            result[id(item)]=plate
    return {i:p for i,p in result.items() if id(p) not in duplicate}


def sequence(panels,data,joins):
    """Order by actual construction; do not close a captured back after the last side."""
    parts=[p for p in panels if not label_marks.guide(p)]
    steps=[]
    def add(title,note,items):
        if items:
            steps.append(dict(title=title,note=note,parts=list(dict.fromkeys(p['no'] for p in items))))
    types={v['type'] for v in data.get('items',())}
    fixed={n for a,b,v,_,_ in joins if v['type'] in hw.FASTENERS|{'angle'} for n in (a,b)}
    captured={b for a,b,v,_,_ in joins if v['type']=='groove'}
    sides=[p for p in parts if p['kind'].startswith(('Боковина','Стойка','Перегородка')) and sheet.category(p)=='case']
    shelves=[p for p in parts if p['kind']=='Полка' and p['no'] not in fixed]
    fronts=[p for p in parts if sheet.category(p)=='front' or data.get('panels',{}).get(str(p['no']),{}).get('frameBox')]
    boxes=[p for p in parts if sheet.category(p)=='drawer']
    backs=[p for p in parts if sheet.role(p)=='Задняя стенка' and p['dim'][2]<=10 and sheet.category(p)=='case']
    inset=[p for p in parts if p['no'] in captured]
    excluded={p['no'] for p in shelves+fronts+boxes+backs+inset}
    case=[p for p in parts if p['no'] not in excluded]
    close=next((p for p in sides if p['kind']=='Боковина правая'),sides[-1] if sides else None)
    if inset:
        hosts={a for a,_,v,_,_ in joins if v['type']=='groove'}
        close=next((p for p in reversed(sides) if p['no'] in hosts),
                   next((p for p in case if p['no'] in hosts),close))
    if len(case)<2:
        close=None
    add('Сверить детали','Разложите детали по позициям. Сверьте кромки, пазы и экземпляры. Крест без окружности — только разметка.',parts)
    if 'foot' in types:
        add('Установить опоры','Сверьте места крепления снизу по карте дна.',[p for p in case if p['kind']=='Дно'])
    hardware=[]
    if 'slide' in types or 'drawer' in types:
        hardware.append('направляющие')
    if 'hinge' in types or 'plate' in types:
        hardware.append('ответные планки')
    if 'eccentric' in types or 'rod' in types:
        hardware.append('штоки стяжек')
    if 'hanger' in types:
        hardware.append('навесы')
    if hardware:
        add('Подготовить стойки','Сверьте по присадке и установите '+', '.join(hardware)+'.',sides)
    if len(case)>1:
        add('Собрать открытый корпус','Соедините детали по схемам узлов. Оставьте доступ для установки задней стенки.' if inset else
            'Сверьте взаимное положение деталей и крепёж по схемам узлов.',[p for p in case if p is not close])
    else:
        add('Проверить положение','Сверьте установку по общему виду и присадке детали.',case)
    add('Вставить заднюю стенку в пазы','Заведите стенку в совпадающие пазы до установки замыкающей детали. Проверьте посадку по всей длине.',inset)
    if close:
        add('Замкнуть корпус','Совместите свободный край стенки с пазом. Установите деталь и затяните крепёж.' if inset and close['no'] in hosts else
            'Совместите присадку, установите деталь и затяните крепёж.',[close])
    if len(case)>1:
        add('Проверить диагонали','Измерьте обе диагонали проёма. Выставьте корпус без перекоса до окончательной фиксации.',case)
    add('Проверить заднюю стенку','Паз по геометрии не подтверждён. Уточните способ крепления до фиксации.',[p for p in backs if p['no'] not in captured])
    if 'rack' in types:
        add('Установить сушку','Сверьте расположение опор с присадкой стоек и проверьте место для поддона.',sides)
    add('Установить полки','Сверьте уровень каждой полки и места держателей. Запасные отверстия оставьте свободными.',shelves)
    add('Собрать и установить ящики','Подберите дно и заднюю стенку каждого ящика. Проверьте крепления и ход направляющих.',boxes)
    add('Установить фасады','Сверьте сторону открывания, крепления петель и ответные планки.' if 'hinge' in types else
        'Сверьте крепления фасадов и их положение в модуле.',fronts)
    add('Отрегулировать и проверить','Проверьте зазоры, свободный ход и отсутствие касаний.',fronts+boxes)
    return steps


def guide(group,selected,data,cuts,*,with_cards=True):
    """Return local array indexes only. Never return archive keys or apartment coordinates."""
    by_no={p['no']:p for p in group}
    index={p['no']:i for i,p in enumerate(group)}
    panels=[p for p in group if not label_marks.guide(p)]
    notes=hw.limits(data)
    if (len(group)>350 or len(group)*len(data.get('items',()))>250000
            or sum(len(cuts.get(str(p['no']),())) for p in group)>800):
        return dict(steps=[],joints=[],items=hw.inventory(data),notes=notes+['Сложный модуль. Соединения и порядок сборки требуют проверки.'])
    joins=list(joints(panels,data,cuts))
    steps=sequence(group,data,joins)
    if data.get('manual'):
        from .label_preflight import METHODS
        for rule in data['manual']:
            a,b=rule['a'],rule['b']
            if a in index and b in index:
                joins.append((a,b,dict(type='manual',name=METHODS[rule['method']]+' · технолог',size='',sku=''),[],None))
        notes.append('Ручные связи технолога не добавляют отверстий и количества крепежа.')
    from .label_mounts import cards
    details=cards(panels,selected,data,joins,steps) if with_cards else []
    for step in steps:
        step['parts']=[index[n] for n in step['parts']]
    pairs={}
    for a,b,v,refs,op in joins:
        if selected not in (a,b):
            continue
        row=pairs.setdefault((a,b),dict(parts=[index[a],index[b]],mounts=[]))
        mount={k:v[k] for k in ('type','name','size','sku')}
        mount['ends']=[[by_no[n]['holes'][i] for n,i in refs if n==k] for k in (a,b)]
        if op:
            mount['groove']=op
        row['mounts'].append(mount)
    return dict(steps=steps,joints=list(pairs.values()),items=hw.inventory(data),notes=notes,cards=details)
