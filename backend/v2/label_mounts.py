"""Installation cards from physical occurrences. All coordinates here are part-local or rebased."""
from collections import defaultdict

from . import label_install_native as native, label_marks, label_model as model, label_sheets as sheet


def r(n):
    v=round(n,3)
    return 0 if v==0 else v


def mm(n):
    return f'{r(n):.3f}'.rstrip('0').rstrip('.').replace('.',',')


def values(seq):
    return ' / '.join(mm(v) for v in sorted(set(map(r,seq))))


def ref(p):
    copy=f" ({p['copy']}/{p['count']})" if p['count']>1 else ''
    return '№'+sheet.mark(p)+copy


def label(p):
    name=sheet.role(p)
    if name=='Деталь' and 'полик' in p['name'].lower():
        name='Дно ящика'
    return name+' '+ref(p)


def card(kind,title,parts,notes=(),link=''):
    return dict(kind=kind,title=title,panels=list(dict.fromkeys(p['no'] for p in parts)),
                notes=list(notes),views=[],link=link)


def rect(x,y,w,h):
    return [[r(x),r(y)],[r(x+w),r(y)],[r(x+w),r(y+h)],[r(x),r(y+h)]]


def view(title,w,h,base='',notes=(),*,outlines=None,dots=(),bands=(),focus=()):
    # Datums project onto the drawing. Dense rows keep their complete readings below.
    ticks=[]
    for k,span in enumerate((w,h)):
        coords=sorted({r(t[k]) for t in dots if 0<t[k]<span})
        if not coords and bands:
            coords=sorted({r(min(v[k] for v in b)) for b in bands if min(v[k] for v in b)>0})
        shown=[]
        for value in coords:
            space=(len(mm(value))+len(mm(shown[-1])))*5+8 if not k and shown else 19
            if not shown or (value-shown[-1])*min(298/w,162/h)>space:
                shown.append(value)
        ticks.append(shown)
    return dict(title=title,w=r(w),h=r(h),base=base,notes=list(notes),
                outlines=outlines or [rect(0,0,w,h)],dots=list(dots),bands=list(bands),focus=list(focus),ticks=ticks)


def tool(h):
    if label_marks.centre(h):
        return 'Только разметка'
    return 'Ø'+mm(h[3])+' × '+mm(h[4])


def hole_notes(points):
    rows=defaultdict(list)
    for x,y,diameter,depth in points:
        rows[(r(y),tool([0,0,0,diameter,depth]))].append(x)
    return [f'{t}   ·   снизу {mm(y)}   ·   слева {values(xs)}' for (y,t),xs in sorted(rows.items())]


def drilling(p,holes,title=None):
    """Separate opposing faces and edge entries. Never turn marks into drill diameters."""
    sides=defaultdict(list)
    for h in holes:
        if not label_marks.technical(h):
            sides[int(h[5]),int(h[6])].append(h)
    for (axis,sign),rows in sorted(sides.items()):
        u,v=[k for k in range(3) if k!=axis]
        w,h=p['dim'][u],p['dim'][v]
        face=[['W1','W2'],['L1','L2'],['Пласть 1','Пласть 2']][axis][sign<0]
        base=['L1 слева · пласть 1 снизу','W1 слева · пласть 1 снизу','W1 слева · L1 снизу'][axis]
        dots=[[r(t[u]),r(t[v]),t[3],t[4]] for t in rows]
        yield view((title or label(p))+' · '+face,w,h,base,hole_notes(dots),
                   outlines=p['rings'] if axis==2 else None,dots=dots)


def grouped_refs(items,by_no):
    result=defaultdict(dict)
    for item in items:
        for n,i in item['refs']:
            if n in by_no and i<len(by_no[n]['holes']):
                result[n][i]=by_no[n]['holes'][i]
    return {n:list(row.values()) for n,row in result.items()}


def rails(p,holes,transform):
    # Measured in the assembled frame, including a rotated cabinet and the right-hand side.
    box=sheet.bounds(transform(pt) for pt in sheet.points(p))
    w,h=sheet.extent(box)[2],sheet.extent(box)[1]
    if min(w,h)<1 or abs(transform(tuple(row[2] for row in p['matrix']))[0])<.999:
        return []
    result=[]
    for sign in (1,-1):
        dots=[]
        for entry in holes:
            if entry[5]!=2 or entry[6]!=sign:
                continue
            _,y,z=transform(model.apply(p['matrix'],entry[:3]))
            dots.append([r(box[2][1]-z),r(y-box[1][0]),entry[3],entry[4]])
        if dots:
            face='1' if sign==1 else '2'
            notes=[s.replace('слева','от переднего торца') for s in hole_notes(dots)]
            result.append(view(label(p)+' · пласть '+face,w,h,'Перед слева · низ боковины снизу',notes,dots=dots))
    return result


def drawers(panels,data,transform):
    by_no={p['no']:p for p in panels}
    units=defaultdict(list)
    info=data.get('panels',{})
    for p in panels:
        meta=info.get(str(p['no']),{})
        key=meta.get('drawer')
        if key or sheet.category(p)=='drawer':
            units[key or 'p'+p['unit']].append(p)
    specs=[]
    for key,group in units.items():
        inner=[p for p in group if sheet.category(p)!='front']
        if not inner:
            continue
        members=[i for i in data.get('items',()) if i.get('fit',{}).get('drawer')==key]
        tags=[info.get(str(p['no']),{}) for p in group]+[i.get('fit',{}) for i in members]
        series=next((v['series'] for v in tags if v.get('series')),'Шуфляда')
        hidden=any(v.get('hidden') for v in tags)
        sink=any(v.get('sink') for v in tags)
        x,y,z=sheet.bounds(transform(q) for p in inner for q in sheet.points(p))
        specs.append((y[0],group,members,series,hidden,sink))
    for j,(_,group,members,series,hidden,sink) in enumerate(sorted(specs,key=lambda s:s[0]),1):
        fronts=[p for p in group if sheet.category(p)=='front']
        bottoms=[p for p in group if sheet.role(p)=='Дно' or 'полик' in p['name'].lower()]
        rail_items=[v for v in members if v['type']=='slide' or v.get('fit',{}).get('rail')]
        entries=grouped_refs(rail_items,by_no)
        walls=[by_no[n] for n in entries if by_no[n] not in group and sheet.category(by_no[n])=='case']
        variant='Внутренняя' if hidden else 'Наружная' if fronts else 'Ящик'
        if sink:
            variant+=' под мойку'
        code=', '.join(dict.fromkeys(a['sku'] for a in members if a['type'] in ('drawer','slide') and a['sku']))
        c=card('drawer',f'{variant} {j} · {series}',group+walls,link=native.doc('drawer','',series))
        if walls:
            c['notes'].append('Ящики пронумерованы снизу вверх. Высота оси дана от низа соответствующей боковины корпуса.')
        c['notes'].append('В составе · '+', '.join(label(p) for p in group)+'.')
        if code:
            c['notes'].append('Комплект или направляющие · '+code+'.')
        if hidden:
            c['notes'].append('Внутренний ящик. Не переносите его крепление на наружный фасад.')
        if sink:
            c['notes'].append('Две секции на общем фасаде. Проверьте проход коммуникаций между ними.' if len(bottoms)>1
                              else 'Сверьте контур дна и положение сифона до установки. Вырез показан по контуру детали.')
        for p in walls:
            c['views'].extend(rails(p,entries[p['no']],transform))
        if not c['views']:
            c['notes'].append('Установочные точки направляющих не подтверждены. Не переносите присадку с другого ящика.')
        if not hidden and not fronts:
            c['notes'].append('Привязка фасада не подтверждена.')
        for p in group:
            title=label(p)
            is_back=sheet.role(p)=='Задняя стенка'
            if p in bottoms:
                note='Установите дно между царгами. Сверьте ориентацию по переднему краю.'
            elif p in fronts:
                note='Установите крепления с внутренней стороны фасада. Проверьте зазоры и ход ящика.'
            elif is_back:
                note='Соедините заднюю стенку с держателями. Проверьте посадку относительно дна.'
            else:
                note='Сверьте положение в ящике по сборочному виду.'
            hardware=[i for i in members if i.get('sku') and any(n==p['no'] for n,_ in i['refs'])]
            codes=list(dict.fromkeys(i['name']+' '+i['sku'] for i in hardware))
            if codes:
                note+=' '+', '.join(codes)+'.'
            views=list(drilling(p,p['holes']))
            if not views:
                views=[view(title,*p['dim'][:2],'W1 слева · L1 снизу',
                            ['Присадка не подтверждена. По служебным отметкам не сверлить.'],outlines=p['rings'])]
            views[0]['notes'].insert(0,note)
            c['views'].extend(views)
        yield c


def hinge_views(panels,data,joins,transform):
    by_no={p['no']:p for p in panels}
    frames={int(n):v['frameBox'] for n,v in data.get('panels',{}).items() if v.get('frameBox')}
    fronts={p['no']:sheet.bounds(transform(q) for q in sheet.points(p))
            for p in panels if sheet.category(p)=='front'}
    for n,box in frames.items():
        if n in by_no:
            fronts[n]=sheet.bounds(transform((x,y,z)) for x in box[0] for y in box[1] for z in box[2])
    paired=defaultdict(list)
    for a,b,v,refs,_ in joins:
        if v['type']=='hinge' and a in fronts:
            paired[a].append(dict(v,refs=refs))
    for item in data.get('items',()):
        if item['type']!='hinge':
            continue
        target=item.get('frameNo')
        if target in frames:
            paired[target].append(item)
        elif len({n for n,_ in item['refs']})==1:
            n=item['refs'][0][0]
            if n in fronts and not any(set(map(tuple,item['refs']))<=set(map(tuple,j['refs'])) for j in paired[n]):
                paired[n].append(item)
    for n,box in fronts.items():
        p=by_no[n]
        fitting=paired[n]
        others=grouped_refs(fitting,by_no)
        names=list(dict.fromkeys(v.get('fit',{}).get('variant','Петля') for v in fitting))
        gaps=[]
        neighbours=[]
        for other,peer in fronts.items():
            if other==n or abs(box[2][1]-peer[2][1])>2:
                continue
            for axis in (0,1):
                k=1-axis
                if min(box[k][1],peer[k][1])-max(box[k][0],peer[k][0])<1:
                    continue
                left=box[axis][0]<peer[axis][0]
                gap=peer[axis][0]-box[axis][1] if left else box[axis][0]-peer[axis][1]
                if not 0<=r(gap)<=150:
                    continue
                between=sorted([box[axis][left],peer[axis][not left]])
                if any(t not in (other,n) and between[0]<b[axis][0]<between[1] and
                       min(box[k][1],peer[k][1],b[k][1])>max(box[k][0],peer[k][0],b[k][0])
                       for t,b in fronts.items()):
                    continue
                where=[['слева','справа'],['снизу','сверху']][axis][left]
                desc=('Зазор' if gap<=12 else 'Расстояние между контурами')+' '+where+' до '+ref(by_no[other])+' — '+mm(gap)+' мм.'
                gaps.append(desc)
                neighbours.append(other)
        if not fitting and not gaps and n not in frames:
            continue
        codes=list(dict.fromkeys(v['sku'] for v in fitting if v['sku']))
        plate_codes=list(dict.fromkeys(a['plateSku'] for a in fitting if a.get('plateSku')))
        c=card('hinge',(' / '.join(names) or 'Фасад')+' · '+ref(p),
               [p]+[by_no[q] for q in others],link=native.doc('hinge',codes[0].split(' / ')[0]) if codes else '')
        if fitting:
            c['notes'].append('Петель — '+str(len(fitting))+('. Артикулы '+' · '.join(codes) if codes else '')+('. Планка '+', '.join(plate_codes) if plate_codes else '')+'.')
        elif n in frames:
            c['notes'].append('Рамка витрины. Привязка петель не подтверждена.')
        else:
            c['notes'].append('Зазоры показаны по наружным контурам панелей. Профили ручек учитывайте отдельно.')
        seen=[box]+[fronts[t] for t in dict.fromkeys(neighbours)]
        x,y=[min(b[k][0] for b in seen) for k in (0,1)]
        w,h=[max(b[k][1] for b in seen)-v for k,v in enumerate((x,y))]
        c['views'].append(view('Фасады · вид спереди',w,h,'Синим выделен '+ref(p),gaps,
                              outlines=[rect(a[0]-x,b[0]-y,a[1]-a[0],b[1]-b[0]) for a,b,_ in seen],focus=[0]))
        if n in frames:
            points=[]
            for item in fitting:
                for start,_,d,depth in item.get('profileHoles',[]):
                    u,v,_=transform(start)
                    points.append([r(u-box[0][0]),r(v-box[1][0]),d,depth])
            if points:
                c['views'].append(view('Стойка рамки · '+ref(p),*sheet.extent(box)[:2],
                                       'От левого и нижнего краёв рамки',
                                       ['Обработка только алюминиевого профиля. Стекло не сверлить.']+hole_notes(points),dots=points))
        for q,holes in others.items():
            c['views'].extend(drilling(by_no[q],holes,'Фасад '+ref(p) if q==n else 'Крепление планки · '+label(by_no[q])))
        if fitting:
            if not any(k!=n for k in others):
                c['notes'].append('Крепление ответной планки нужно уточнить.')
            c['notes'].append('Регулировка · по высоте выставьте линию фасадов, по ширине выровняйте зазоры, по глубине совместите плоскости. Проверьте открывание.')
        yield c


def mechanisms(panels,data,transform):
    by_no={p['no']:p for p in panels}
    counts=defaultdict(int)
    for item in data.get('items',()):
        kind=item['type']
        if kind not in native.DEVICES:
            continue
        refs=grouped_refs([item],by_no)
        sku=item['sku']
        counts[(kind,sku)]+=1
        name=' '.join(s for s in (item['name'],item.get('fit',{}).get('family'),sku) if s)
        c=card('equipment',name+' · '+str(counts[(kind,sku)]),[by_no[n] for n in refs],link=native.doc(kind,sku))
        c['notes'].append({
            'magic':'Проверьте сторону открывания. Сверьте посадку основания на дне и траекторию обеих корзин.',
            'basket':'Закрепите направляющие на отмеченных деталях. Проверьте свободный ход корзины.',
            'cargo':'Сверьте сторону монтажа и положение рамы. Проверьте ход механизма и крепление фасада.',
            'rack':'Сверьте уровни опор, расположение поддона и свободное место перед сушкой.',
            'lift':'Сверьте крепления на корпусе и фасаде. Для настройки используйте инструкцию установленного механизма.',
            'hanger':'Сверьте сторону навеса и вырез для прохода крепления. Шину и крепёж стены проверьте отдельно.'
        }[kind])
        for n,holes in refs.items():
            p=by_no[n]
            drawn=rails(p,holes,transform) if native.SIDES.search(sheet.role(p)) else []
            if drawn and all(h[5]==2 for h in holes):
                c['views'].extend(drawn)
            else:
                c['views'].extend(drilling(p,holes))
        if not c['views']:
            c['notes'].append('Установочные отверстия в деталях не подтверждены. Разметку нужно сверить с инструкцией.')
        yield c


def backs(panels,data,joins,steps,transform):
    by_no={p['no']:p for p in panels}
    matches=defaultdict(list)
    for a,b,i,_,op in joins:
        if i['type']=='groove' and op['axis']==2:
            matches[b].append((a,op))
    for p in panels:
        n=p['no']
        if sheet.category(p)!='case' or sheet.role(p)!='Задняя стенка' or (p['dim'][2]>10 and n not in matches):
            continue
        grooves=matches[n]
        hosts=[by_no[a] for a,_ in grooves]
        c=card('back','Задняя стенка · '+ref(p),[p]+hosts)
        normal=transform([row[2] for row in p['matrix']])
        if abs(normal[2])>.999:
            face=2 if normal[2]>0 else 1
            c['notes'].append(f'К фасадам обращена пласть {face}, к стене — пласть {3-face}.')
        else:
            c['notes'].append('Ориентацию стенки уточните по пространственному виду.')
        if grooves:
            step=next((j+1 for j,s in enumerate(steps) if n in s['parts'] and 'пазы' in s['title']),None)
            c['notes'].append((f'Шаг {step}. ' if step else '')+'До замыкания корпуса заведите стенку в пазы деталей '+', '.join(ref(q) for q in hosts)+'.')
        else:
            c['notes'].append('Посадка в паз не подтверждена. Не переносите размеры с другой стенки.')
        fix=[i for i in data.get('items',()) if i['type'] in ('screw','nail','angle','confirmat','dowel') and any(q==n for q,_ in i['refs'])]
        c['notes'].append('Дополнительный крепёж · '+', '.join(a['name']+' '+a['size'] for a in fix)+'.' if fix else 'Дополнительный крепёж стенки в модели не подтверждён.')
        if any(i['type']=='hanger' and any(q==n for q,_ in i['refs']) for i in data.get('items',())):
            c['notes'].append('На стенке есть обработка для навесов. Это не крепление задней стенки.')
        for a,op in grooves:
            q=by_no[a]
            axis,along,box=op['axis'],op['along'],op['box']
            across=3-axis-along
            width,depth,length=[mm(box[k][1]-box[k][0]) for k in (across,axis,along)]
            offset=min(box[across][0],q['dim'][across]-box[across][1])
            base=('W','L')[across]+('1' if box[across][0]<q['dim'][across]-box[across][1] else '2')
            band=rect(box[0][0],box[1][0],box[0][1]-box[0][0],box[1][1]-box[1][0])
            c['views'].append(view(label(q)+' · паз',*q['dim'][:2],f"Пласть {1 if op['sign']>0 else 2} · от {base}",
                                    [f'Ширина {width} · глубина {depth} · длина {length} мм.',
                                     f'До ближней стенки паза от {base} — {mm(offset)} мм.'],bands=[band]))
        c['views'].extend(drilling(p,p['holes']))
        if not c['views']:
            c['views'].append(view(label(p),*p['dim'][:2],'Толщина '+mm(p['dim'][2])+' мм',outlines=p['rings']))
        yield c


def cards(panels,selected,data,joins,steps):
    if not panels:
        return []
    transform=sheet.frame([dict(p,kind='Фасад') if data.get('panels',{}).get(str(p['no']),{}).get('frameBox')
                           else p for p in panels])
    out=[]
    sources=[drawers(panels,data,transform),hinge_views(panels,data,joins,transform),
             mechanisms(panels,data,transform),backs(panels,data,joins,steps,transform),data.get('details',())]
    for source in sources:
        for item in source:
            row=item.copy()
            ids=row.pop('panels')
            row['related']=selected in ids
            row['primary']=row['related'] and (row['kind'] in ('drawer','counter','plinth','cornice') or
                ids[0]==selected and row['kind'] in ('hinge','back','filler'))
            out.append(row)
    return sorted(out,key=lambda item:(not item['related'],not item['primary'],item['kind']=='hinge'))
