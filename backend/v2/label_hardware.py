"""Occurrence-level fittings and their actual intersections with panels in one BZ85 release."""
from collections import Counter, defaultdict
import re

from . import label_model as model, label_marks, label_install_native as native

CACHE = 'assembly_v3'
# Only controlled descriptions, dimensions and catalogue numbers leave the archive.
TYPES = (
    ('confirmat', 'Конфирмат', r'конф[ие]рмат|евровинт'),
    ('dowel', 'Шкант', r'шкант'),
    ('plate', 'Ответная планка', r'ответн\w* планк|планка ответн'),
    ('hinge', 'Петля', r'петл[яи]|sensys'),
    ('pin', 'Полкодержатель', r'полко[\s-]?держател|держател\w* полк'),
    ('rail', 'Шина навеса', r'шина для навес|монтажная шина'),
    ('cap', 'Накладка навеса', r'накладка к завес'),
    ('screen', 'Экран профиля', r'^экран$'),
    ('hanger', 'Навес', r'\bнавес\b|завеса|подвес\b'),
    ('foot', 'Опора', r'опора\b|ножка\b'),
    ('angle', 'Уголок', r'уголок|кронштейн'),
    ('lift', 'Подъёмник', r'подъ[её]мн|газлифт'),
    ('rack', 'Сушка', r'сушка\b|посудосуш'),
    ('slide', 'Направляющая', r'направляющ'),
    ('bracket', 'Крепление фасада', r'(креплени\w*|держател\w*) фасад'),
    ('rear', 'Крепление задней стенки', r'(креплени\w*|держател\w*) задн'),
    ('side', 'Царга ящика', r'царга'),
    ('drawer', 'Ящик AQ LineBox', r'ящик .*aq linebox'),
    ('cap', 'Заглушка', r'^заглушка'),
    ('stop', 'Ограничитель', r'ограничитель высот'),
    ('handle', 'Ручка', r'ручка'),
    ('rod', 'Шток эксцентрика', r'шток|дюбель .*эксцентр'),
    ('eccentric', 'Эксцентрик со штоком', r'эксцентрик\w* стяжк|стяжк\w* эксцентрик|минификс|minifix'),
    ('cam', 'Эксцентрик', r'эксцентрик'),
    ('tie', 'Стяжка', r'стяжк'),
    ('screw', 'Шуруп', r'^(?:саморез|шуруп)\b'),
    ('bolt', 'Винт', r'^(?:винт|болт)\b'),
    ('nail', 'Гвоздь', r'^гвоздь'),
    ('basket', 'Корзина', r'корзин|карго'),
)
FASTENERS = {'screw','bolt','nail','confirmat','dowel','rod','cam','eccentric','tie'}
PATTERNS = [(key,title,re.compile(expr,re.I)) for key,title,expr in TYPES]
SIZE = re.compile(r'(?<![\d.,])(\d{1,3}(?:[.,]\d{1,2})?)\s*[xх×*]\s*(\d{1,4}(?:[.,]\d{1,2})?)(?![\d.,]\d)',re.I)
CODE = re.compile(r'(?=.{1,24}$)(?:PK )?[A-Z]{0,3}\d[A-Z0-9]*(?:[.-][A-Z0-9]+)*')


def article(lines):
    if len(lines)<2:
        return ''
    value=lines[1].strip().upper()
    # AKS catalogue numbers such as "112 521" can contain a grouping space.
    # Keep BLUM's packaging suffixes and all unrelated article formats separate.
    if re.fullmatch(r'\d{2,3}[ \u00a0\u202f]\d{3}',value):
        compact=''.join(value.split())
        if compact in native.catalogue() or compact in native.MANUALS:
            return compact
    if re.fullmatch(r'806\xa0[A-Z0-9]{5,14}',value):
        return value.replace('\xa0',' ')
    if CODE.fullmatch(value):
        return value
    # BLUM adds packaging and finish codes after a non-breaking space.
    item=value.split('\xa0')[0]
    return item if CODE.fullmatch(item) else ''


def identify(v):
    obj=v.get('Type')
    lines=str(v.get('Name',''))[:300].splitlines()
    label=lines[0].strip().lower() if lines else ''
    if not label or 'отверсти' in label or 'вырез' in label:
        return None
    sku=article(lines)
    if obj==2004:
        sku=article(str(v.get('Mat',''))[:300].splitlines()) or sku
        length=round(abs(v.get('Thickness',0)),2)
        if not sku or length>50000:
            return None
        name='Ручка-профиль' if 'ручка' in label else 'Профиль'
        return dict(type='profile',name=name,sku=sku,size=f'{length:g} мм' if length else '',unit='шт.')
    if obj in (3001,4001,4004):
        device=native.device(v,sku)
        if device:
            return device
    if obj not in (3001,4001,4004) or obj==4004 and not sku:
        return None
    for key,name,pattern in PATTERNS:
        if not pattern.search(label):
            continue
        if key=='hinge':
            if 'sensys' in label:
                name='Петля Hettich Sensys'
            elif 'фальш' in label:
                name='Фальшпетля'
            elif 'clip top' in label:
                name='Петля CLIP top'
        if key=='screw' and 'саморез' in label:
            name='Саморез'
        size=''
        match=SIZE.search(label) if key in FASTENERS else None
        if match:
            size=' × '.join(x.replace('.',',') for x in match.groups())+' мм'
        elif key in ('foot','slide','rail','side','drawer','eccentric'):
            match=re.search(r'(?:\b[hн]|nl|нд|l|направляющая,|стяжка)\s*=?\s*(\d{2,4})(?!\d)',label)
            if match:
                size=('для плиты ' if key=='eccentric' else '')+match[1]+' мм'
        pair=bool(re.search(r'лев(?:ая|ый)\s*(?:\+|и)\s*прав(?:ая|ый)',label))
        unit='пара' if pair else 'компл.' if key in ('drawer','eccentric') else 'шт.'
        return dict(type=key,name=name,sku=sku,size=size,unit=unit)
    return None


def extract(tree,parts):
    """Count a physical product once. A named screw inside a leg is a separate item.
    Use exactly the same transformed bore segments as parse(), never mesh proximity.
    """
    roots=defaultdict(set)
    groups={}
    for p in parts:
        roots[p['group'].split('/')[0]].add(p['group'])
        groups.setdefault(p['group'],dict(items=[],unknown=0,ambiguous=False,panels={}))
    owner={}
    products=[]
    families=defaultdict(list)
    holes=[]
    sources=[]
    for n,t,parents,serial,bound,batch in model.objects(tree):
        v=n.values
        parent=owner.get(parents[-1][0]) if parents else None
        source=parent
        root=str(parents[0][0] if parents else serial)
        if bound:
            source=None
            panel=parts[bound-1]
            groups[panel['group']]['panels'][str(bound)]=native.panel_info(parents,str(v.get('Name','')))
        elif v.get('Type') in (3001,4001,4004,2004):
            info=identify(v)
            if info and (parent is None or info['type'] in FASTENERS and parent['type'] not in FASTENERS):
                source=dict(info,refs=[])
                native.specialise(source,parents,v,t)
                if info['type']=='rail':
                    source['railAt']=model.rounded(model.apply(t,(0,0,0)))
                if info['type']=='pin':
                    source['origin']=model.rounded(model.apply(t,(0,0,0)))
                products.append((root,source))
                if parent is not None and parent['type'] in {'hinge','angle'} | native.DEVICES and info['type']=='screw':
                    families[('native',id(parent))].append(source)
                elif len(parents)>1 and re.search('петл|уголок',parents[-1][1],re.I):
                    families[('block',parents[-1][0])].append(source)
            elif parent is None and v.get('Type') in (3001,4001):
                name=str(v.get('Name','')).split('\r')[0].strip()
                if not re.match(r'^(\d+[.,]?\d*\s*[xх×*]|отверсти|вырез)',name,re.I):
                    for key in roots.get(root,()):
                        groups[key]['unknown']+=1
        owner[serial]=source
        if batch and source is None and not bound:
            tag=' '.join(s for _,s in parents[-2:])
            if re.search(r'стяжк[аи]\s+AKS\s+13267\b',tag,re.I):
                source=dict(type='socket',name='Гнездо стяжки',size='',sku='13267',unit='шт.',refs=[])
                products.append((root,source))
        if source is not None:
            if source['type']=='hinge' and source['fit']['variant']=='Витрина':
                for start,direction,r,depth,_,_ in batch:
                    if r>.1 and depth>.2 and len(source.get('profileHoles',[]))<16:
                        source.setdefault('profileHoles',[]).append([model.rounded(start),model.rounded(direction),r*2,depth])
            holes.extend(batch)
            sources.extend([source]*len(batch))
        if len(holes)>30000 or len(products)>12000:
            return {}
    if len(holes)*len(parts)>12_000_000:
        return {}
    accepted=0
    for p in parts:
        if label_marks.guide(p):
            continue
        refs={tuple(h):i for i,h in enumerate(p['holes']) if not label_marks.technical(h)}
        for index,h in model.intersections(p,holes):
            if h in refs:
                sources[index]['refs'].append([p['no'],refs[h]])
                accepted+=1
                if accepted>80000:
                    return {}
    # Native screws remain separate inventory lines. Their holes are also
    # the attachment points of a single parent hinge / angle.
    for _,item in products:
        for child in families.get(('native',id(item)),()):
            item['refs'].extend(child['refs'])
    for (mode,_),family in families.items():
        bodies=[v for v in family if v['type'] in ('hinge','angle')]
        if mode=='block' and len(bodies)==1:
            for child in family:
                if child['type']=='screw':
                    bodies[0]['refs'].extend(child['refs'])
    for root,item in products:
        item['refs']=[list(ref) for ref in dict.fromkeys(map(tuple,item['refs']))]
        touched={parts[n-1]['group'] for n,_ in item['refs']}
        possible=roots.get(root,set()) or touched
        if len(possible)>1:
            possible=possible & touched if len(touched)==1 else possible
        if len(possible)==1 and touched<=possible:
            groups[next(iter(possible))]['items'].append(item)
        else:
            for key in possible|touched:
                groups[key]['ambiguous']=True
    return groups


def inventory(data):
    fields=('type','name','size','sku','unit')
    counts=Counter(tuple(item[k] for k in fields) for item in data.get('items',()) if item['type']!='socket')
    if data.get('ties'):
        counts[('tie','Стяжка столешницы','100 мм','13267','шт.')]+=data['ties']
    return [dict(zip(fields,values),qty=count) for values,count in
            sorted(counts.items(),key=lambda entry:entry[0][1:])]


def limits(data):
    if not data:
        return ['Нет данных фурнитуры из архива. Состав и соединения нужно сверить.']
    notes=[]
    if data['ambiguous']:
        notes.append('Есть общая фурнитура без однозначной привязки к шкафу. Она исключена из подсчёта.')
    if data['unknown']:
        notes.append(f"Не распознано объектов фурнитуры — {data['unknown']}. Они исключены из подсчёта.")
    if any(not item['sku'] for item in data['items']):
        notes.append('Прочерк в артикуле означает, что код нужно уточнить.')
    return notes
