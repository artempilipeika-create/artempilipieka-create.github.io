"""Axis directions for one physical panel. Never mirror the machining origin."""
from . import label_sheets as s, label_marks

DIRECTIONS=(('лево','право'),('низ','верх'),('зад','перед'))
CODES=('W1','W2','L1','L2')


def directions(parts,p,grain):
    transform=s.frame(parts)
    box=s.bounds(transform(pt) for q in parts for pt in s.points(q))
    own=s.bounds(transform(pt) for pt in s.points(p))
    has_front=any(s.category(q)=='front' for q in parts)
    has_back=any(s.role(q)=='Задняя стенка' and s.category(q)=='case' and
                 s.extent(s.bounds(s.points(q)))[2]<=q['dim'][2]+.1 and
                 s.mid(s.bounds(s.points(q)))[2]<s.mid(box)[2] for q in parts)
    vectors=[transform([row[i] for row in p['matrix']]) for i in range(3)]
    def describe(v):
        k=max(range(3),key=lambda j:abs(v[j]))
        if abs(v[k])<.99999:
            return ['наклон','наклон']
        a,b=DIRECTIONS[k] if k==1 or has_front or has_back else ('−'+('X','Y','Z')[k],'+'+('X','Y','Z')[k])
        return [a,b] if v[k]>0 else [b,a]
    names=[item for v in vectors for item in describe(v)]
    faces=names[4:]
    # A geometric exterior is not a declaration of coating on an interior divider.
    for i,where in enumerate(faces):
        if s.category(p)=='front' and where in ('перед','зад'):
            faces[i]=where+(' · лицевая' if where=='перед' else ' · внутренняя')
        elif s.role(p)=='Задняя стенка' and where in ('перед','зад'):
            faces[i]=where+(' · внутренняя' if where=='перед' else ' · наружная')
        elif where in ('лево','право','верх','низ') and s.role(p).startswith(('Боковина','Стойка','Крыша','Дно')):
            axis=0 if where in ('лево','право') else 1
            if abs(vectors[2][axis])<.999:
                continue
            sign=1 if where in ('право','верх') else -1
            distance=(s.mid(own)[axis]-s.mid(box)[axis])*sign
            if abs(distance)>.27*s.extent(box)[axis]:
                faces[i]=where+(' · наружная' if distance>0 else ' · внутренняя')
    bands=[[] for _ in CODES]
    curved=[]
    for edge in p['edges']:
        code=(edge.get('material') or 'кромка')+' '+str(float(edge['th'])).removesuffix('.0').replace('.',',')+' мм'
        for i,k in enumerate((0,0,1,1)):
            if edge['points'] and all(abs(v[k]-(p['dim'][k] if i%2 else 0))<.06 for v in edge['points']):
                bands[i].append(code)
                break
        else:
            curved.append(code)
    return dict(edges=[dict(code=k,side=names[i],band=' / '.join(dict.fromkeys(bands[i])) or 'без кромки')
                       for i,k in enumerate(CODES)],faces=faces,curve=list(dict.fromkeys(curved)),
                grain={1:'W1 → W2',2:'L1 → L2'}.get(grain,'не указана'),
                basis='Ноль на пересечении W1 и L1. Вид со стороны пласти 2. Для пласти 1 сохраняйте те же базы.',
                aligned=has_front or has_back)


def strip(c,view,p):
    from .album_r05 import LEFT, DEEP, ACCENT, text
    if label_marks.guide(p):
        return
    a=directions(view['items'],p,view.get('label_grain'))
    text(c,LEFT+10,155,'0 = W1 × L1    /    Пласть 1 · '+a['faces'][0]+'    /    Пласть 2 · '+a['faces'][1],10.3,True,DEEP,608)
    text(c,LEFT+10,139,'Текстура · '+a['grain']+'    /    '+'    '.join(e['code']+' '+e['side'] for e in a['edges']),10,True,ACCENT,608)
    for i,v in enumerate(a['edges']):
        text(c,LEFT+10+(i%2)*304,122-14*(i//2),v['code']+' · '+v['band'],9.5,False,DEEP,296)
