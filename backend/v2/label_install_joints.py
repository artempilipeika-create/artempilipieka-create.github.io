"""Cross-panel installation facts. Require matching volumes or coincident channel ends."""
from collections import defaultdict
from itertools import combinations
from math import dist

from . import label_model as model, label_sheets as sheet
from .label_mounts import card, drilling, label, mm, r, rect, ref, view


def overlap(a,b):
    return min(a[1],b[1])-max(a[0],b[0])


def inside(point,box,margin=0):
    return all(a-.06+margin<=x<=b+.06-margin for x,(a,b) in zip(point,box))


def combine(boxes):
    return [(min(b[k][0] for b in boxes),max(b[k][1] for b in boxes)) for k in range(3)]


def frames(panels,data,profiles,boxes):
    """Match the four enclosing profiles to the insert before measuring the facade."""
    frames={}
    if not profiles:
        return
    for p in panels:
        n=p['no']
        meta=data['panels'].get(str(n),{})
        if not meta.get('frame') or sheet.role(p)=='Задняя стенка':
            continue
        glass=boxes[n]
        normal=min((0,2),key=lambda k:sheet.extent(glass)[k])
        axes=[2-normal,1]
        rails=[]
        for box in profiles:
            if min(overlap(a,b) for a,b in zip(glass,box))<.5:
                continue
            if (sheet.extent(box)[normal]>8 and any(
                    abs(sheet.extent(box)[k]-sheet.extent(glass)[k])<70 and
                    box[k][0]<=glass[k][0] and box[k][1]>=glass[k][1] for k in axes)):
                rails.append(box)
        if len(rails)==4 and all(sum(b[k][0]<=glass[k][end]<=b[k][1] and
                                         sheet.extent(b)[k]<70 for b in rails)==1 for k in axes for end in (0,1)):
            meta['frameBox']=combine(rails)
            frames[n]=rails
    for item in data['items']:
        if not item.get('profileHoles'):
            continue
        matches={}
        for n,rails in frames.items():
            holes=[]
            for row in item['profileHoles']:
                start,direction,d,depth=row
                end=[s+depth*v for s,v in zip(start,direction)]
                if any(inside(start,b) and inside(end,b) and all(abs(v)>.999 or
                        lo+d/2-.06<=x<=hi-d/2+.06 for x,v,(lo,hi) in zip(start,direction,b)) for b in rails):
                    holes.append(row)
            if holes:
                matches[n]=holes
        item.pop('profileHoles')
        if len(matches)==1:
            n,holes=matches.popitem()
            item.update(frameNo=n,profileHoles=holes)
            plates=[v for v in data['items'] if v['type']=='plate' and v.get('fit',{}).get('at')
                    and dist(item['fit']['at'],v['fit']['at'])<.08]
            if len(plates)==1:
                item.update(plateSku=plates[0]['sku'],refs=plates[0]['refs'])


def local_plan(p,points):
    return [model.apply(p['matrix'],(a,b,0)) for a,b in points]


def socket(p,h,ops):
    if h[5]!=2 or abs(h[3]-35)>.05 or abs(h[4]-20)>.05 or abs(p['matrix'][1][2])<.99999:
        return
    matches=[]
    for op in ops:
        if op.get('kind')!='groove' or op.get('axis')!=2 or op['sign']!=h[6]:
            continue
        k=op['along']
        box=op['box']
        side=box[1-k]
        if (abs(sum(side)/2-h[1-k])>.06 or abs(box[2][1]-box[2][0]-h[4])>.06
                or min(abs(a-h[k]) for a in box[k])>h[3]/2 or side[1]-side[0]>=h[3]):
            continue
        tip=list(h[:3])
        tip[k]=max(box[k],key=lambda x:abs(x-h[k]))
        band=rect(box[0][0],box[1][0],box[0][1]-box[0][0],box[1][1]-box[1][0])
        matches.append((p,h,model.apply(p['matrix'],h[:3]),model.apply(p['matrix'],tip),
                        side[1]-side[0],local_plan(p,band)))
    if len(matches)==1:
        return matches[0]


def pair_sockets(rows):
    # A crossing or parallel slot is not a joint. Both halves must converge on one common end.
    pairs=defaultdict(list)
    if len(rows)>400:
        return
    for i,j in combinations(range(len(rows)),2):
        a,b=rows[i],rows[j]
        if (a[0] is not b[0] and dist(a[3],b[3])<.08 and abs(dist(a[2],b[2])-100)<.08
                and all(abs(dist(q[2],q[3])-50)<.08 for q in (a,b)) and abs(a[4]-b[4])<.06
                and a[1][6]*a[0]['matrix'][1][2]*b[1][6]*b[0]['matrix'][1][2]>.999):
            pairs[i].append(j)
            pairs[j].append(i)
    for i,js in pairs.items():
        if len(js)==1 and i<js[0] and len(pairs[js[0]])==1:
            yield sorted((rows[i],rows[js[0]]),key=lambda row:row[0]['no'])


def attach(groups,c,parts):
    for k in {p['group'] for p in parts}:
        groups[k].setdefault('details',[]).append(c)


def counters(groups,parts,machining):
    rows=[]
    for data in groups.values():
        for item in data['items']:
            if item['type']=='socket' and len(item['refs'])==1:
                n,i=item['refs'][0]
                p=parts[n]
                s=socket(p,p['holes'][i],machining.get(str(n),()))
                if s:
                    rows.append(s)
    matched=defaultdict(list)
    for a,b in pair_sockets(rows):
        matched[a[0]['no'],b[0]['no']].append((a,b))
    for (n,m),pairs in matched.items():
        ps=[parts[n],parts[m]]
        owner=groups[ps[0]['group']]
        owner['ties']=owner.get('ties',0)+len(pairs)
        name='Еврозапил' if any(groups[p['group']]['panels'].get(str(p['no']),{}).get('euro') for p in ps) else 'Стык столешниц'
        c=card('counter',name+' · '+ref(ps[0])+' и '+ref(ps[1]),ps,[
            f'Стяжки AKS 13267 · 100 мм · {len(pairs)} шт. Учтены один раз у детали {ref(ps[0])}.',
            'Сверьте контуры и совместите каналы. Установите стяжки со стороны гнёзд. Стягивайте равномерно, проверяя плоскость стыка.'])
        paths=[local_plan(p,p['rings'][0]) for p in ps]
        x,_,z=sheet.bounds(v for path in paths for v in path)
        def project(v):
            return [r(v[0]-x[0]),r(z[1]-v[2])]
        ends=[s for pair in pairs for s in pair]
        c['views'].append(view('Общий план сверху',x[1]-x[0],z[1]-z[0],'Синим выделена '+ref(ps[0]),
            ['Гнёзда и каналы показаны в проекции. Сторону обработки смотрите на карте каждой детали.'],
            outlines=[[project(v) for v in path] for path in paths],focus=[0],
            dots=[project(row[2])+list(row[1][3:5]) for row in ends],bands=[[project(v) for v in row[5]] for row in ends]))
        for width in sorted({r(s[4]) for s in ends}):
            detail=view('Стяжка · увеличенный узел',140,60,'Фрагмент · линия стыка по центру',[
                'От оси каждого гнезда до стыка 50 мм. Между осями 100 мм.',
                'Два гнезда Ø35 × 20 мм. Ширина канала '+mm(width)+' мм, глубина 20 мм.'],
                outlines=[rect(0,0,70,60),rect(70,0,70,60)],dots=[[20,30,35,20],[120,30,35,20]],
                bands=[rect(20,30-width/2,100,width)])
            detail.update(crop=True,ticks=[[],[]])
            c['views'].append(detail)
        for j,p in enumerate(ps):
            c['views'].extend(drilling(p,[pair[j][1] for pair in pairs]))
        attach(groups,c,ps)


def touch(a,b):
    return any(abs(overlap(a[k],b[k]))<.12 and all(overlap(a[j],b[j])>1 for j in range(3) if j!=k)
               for k in (0,2))


def plan(c,ps,boxes,title,*,focus=0,vertical=False):
    a=1 if vertical else 2
    pairs=[boxes[p['no']] for p in ps]
    total=combine(pairs)
    w,h=sheet.extent(total)[0],sheet.extent(total)[a]
    paths=[]
    notes=[]
    for p,b in zip(ps,pairs):
        x,z=b[0][0]-total[0][0],(b[a][0]-total[a][0] if vertical else total[a][1]-b[a][1])
        u,v=sheet.extent(b)[0],sheet.extent(b)[a]
        paths.append(rect(x,z,u,v))
        notes.append(f'{label(p)} · {mm(u)} × {mm(v)} · от левого края {mm(x)}, снизу {mm(z)} мм.')
    base=('Вид спереди' if vertical else 'План сверху')+' · синим '+ref(ps[focus])
    c['views'].append(view(title,w,h,base,notes,outlines=paths,focus=[focus]))


def trim(groups,parts,boxes):
    meta={n:groups[p['group']]['panels'].get(str(n),{}) for n,p in parts.items()}
    blocks=[]
    strips=[]
    for key,data in groups.items():
        ps=[parts[int(i)] for i in data['panels']]
        if not ps:
            continue
        corner=any(meta[p['no']].get('corner') for p in ps)
        tower=any(meta[p['no']].get('tower') for p in ps)
        fill=[p for p in ps if meta[p['no']].get('filler')]
        strips.extend(p for p in ps if meta[p['no']].get('plinth') or meta[p['no']].get('cornice'))
        case=[p for p in ps if p not in fill and sheet.category(p)=='case' and
              sheet.role(p).startswith(('Боковина','Стойка','Перегородка','Дно','Крыша'))]
        if case or fill:
            body=fill+case
            blocks.append((body,combine([boxes[p['no']] for p in body]),tower,corner,bool(fill)))
        if fill:
            pairs=[(p,q) for p,q in combinations(fill[:40],2) if touch(boxes[p['no']],boxes[q['no']])]
            title='Угловой модуль' if corner else 'Боковой добор'
            c=card('filler',title+' · '+ref(fill[0]),fill+case,[
                'Сверьте порядок слоёв и примыкание к корпусу. Размеры даны по габаритам в плане.',
                'Крепите по подтверждённым узлам. Примыкание деталей само по себе не задаёт крепёж.'])
            plan(c,fill[:12],boxes,'Расположение планок')
            for p,q in pairs[:12]:
                same=all(abs(abs(u[2])-abs(v[2]))<.001 for u,v in zip(p['matrix'],q['matrix']))
                plan(c,[p,q],boxes,'Двойная планка' if same and abs(overlap(boxes[p['no']][1],boxes[q['no']][1]))>1
                     and any(abs(t[2])>.999 and abs(overlap(a,b))<.12 for t,a,b in zip(p['matrix'],boxes[p['no']],boxes[q['no']]))
                     else 'Примыкание планок')
            attach(groups,c,fill)
    if len(strips)<=400:
        for p,q in combinations(strips,2):
            kind=next((k for k in ('plinth','cornice') if meta[p['no']].get(k) and meta[q['no']].get(k)),None)
            if not kind or not touch(boxes[p['no']],boxes[q['no']]):
                continue
            c=card(kind,('Стык цоколей' if kind=='plinth' else 'Стык карнизов')+' · '+ref(p)+' и '+ref(q),[p,q],
                   ['Совместите торцы по плану. Сверьте высоту и линию стыка. Способ крепления уточните по узлам изделия.'])
            plan(c,[p,q],boxes,'Стык в плане')
            attach(groups,c,[p,q])
    for (ps,a,ta,ca,fa),(qs,b,tb,cb,fb) in combinations(blocks[:300],2):
        if not (ta or tb or ca or cb or fa or fb) or not touch(a,b):
            continue
        matches=[(p,q) for p in ps for q in qs if touch(boxes[p['no']],boxes[q['no']])]
        if matches:
            pair=matches[0]
            title='Примыкание пенала' if ta or tb else 'Угловой стык' if ca or cb else 'Примыкание добора'
            c=card('adjacent',title+' · '+ref(pair[0])+' и '+ref(pair[1]),[p for match in matches for p in match],
                   ['Сверьте плоскости корпуса и положение смежных деталей. Присадку межсекционной стяжки по одному касанию не определяют.'])
            for connection in matches[:12]:
                plan(c,connection,boxes,'Смежные детали')
            attach(groups,c,pair)


def prepare(groups,parts,machining,profiles):
    if not groups or not all('panels' in d for d in groups.values()):
        return groups
    by_no={p['no']:p for p in parts}
    boxes={n:sheet.bounds(sheet.points(p)) for n,p in by_no.items()}
    rails=defaultdict(list)
    for q in profiles:
        rails[q['root']].append(sheet.bounds(sheet.points(q)))
    for k,data in groups.items():
        frames([by_no[int(i)] for i in data['panels']],data,rails[k.split('/')[0]],boxes)
    counters(groups,by_no,machining)
    trim(groups,by_no,boxes)
    return groups
