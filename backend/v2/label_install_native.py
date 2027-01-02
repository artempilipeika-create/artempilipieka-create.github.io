"""Installation facts from the BZ85 hierarchy. Keep all free text in the archive."""
import json
import re
from functools import lru_cache
from pathlib import Path

from . import label_model as model

MANUALS = json.loads((Path(__file__).parent/'estimate_data/assembly_manuals.json').read_text('utf8'))
BLUM = 'https://www.blum.com/kz/ru/products/'
HETTICH = 'https://shop.hettich.com/me_RU/%D0%9F%D0%B5%D1%82%D0%BB%D0%B8/%D0%A1%D0%BA%D1%80%D1%8B%D1%82%D1%8B%D0%B5-%D0%BF%D0%B5%D1%82%D0%BB%D0%B8-%D0%B1%D1%8B%D1%81%D1%82%D1%80%D0%BE%D0%B3%D0%BE-%D0%BC%D0%BE%D0%BD%D1%82%D0%B0%D0%B6%D0%B0-Sensys/%D0%9F%D0%B5%D1%82%D0%BB%D0%B8/%D0%9F%D0%B5%D1%82%D0%BB%D1%8F-Sensys-8645i%2C-%D1%83%D0%B3%D0%BE%D0%BB-110%C2%B0%2C-%D1%87%D0%B0%D1%88%D0%BA%D0%B0-TH52%2C-D35%2C-%D0%BD%D0%B0%D0%BA%D0%BB%D0%B0%D0%B4%D0%BD%D0%B0%D1%8F-%D0%BD%D0%B0%D0%B2%D0%B5%D1%81%D0%BA%D0%B0-%28B-12%2C5%29%2C-%D0%BD%D0%B8%D0%BA%D0%B5%D0%BB%D0%B8%D1%80%D0%BE%D0%B2%D0%B0%D0%BD%D0%BD%D0%B0%D1%8F/p/9071205'
DRAWERS = [
    ('Blum LEGRABOX',r'legra[\s_-]*box|леграбокс'),
    ('IQ LineBox',r'iq[\s_-]*line[\s_-]*box'),
    ('AQ LineBox',r'aq[\s_-]*line[\s_-]*box'),
    ('Slim Evolution',r'slim(?:box)?[\s_-]*(?:evolution|эволюш)|слим.*эволюш'),
    ('Slimbox',r'slim[\s_-]*box|слимбокс'),
    ('Slide Box',r'slide[\s_-]*box|слайдбокс'),
]
SYSTEM = re.compile(r'\b(?:focus|icon|norwi[n]?g|norving|mount|inox|gridli|hugo|flat line|geo x|kronos)\b',re.I)
DRAWER_BLOCK = re.compile(r'^(?:(?:внутренн\w*|скрыт\w*|п-образн\w*)\s+)?(?:шу[фх]ля[дт]\w*|ящик)(?:[\s._№-]|$)',re.I)
SIDES = re.compile(r'боков|стойка|перегородк',re.I)
DEVICES = {'rack','basket','magic','cargo','lift','hanger'}
CLASSES = [
    ('Фальшпетля',r'фальш|из глух|глух[а-я]* панел'),
    ('Витрина',r'алюминиев|узк\w* рам|витрин|z[\s-]*1\b'),
    ('Полунакладная',r'полу[\s-]*наклад|срединн'),
    ('Вкладная',r'вкладн|внутренн'),
    ('Угловая',r'углов|складн|карусел'),
    ('Накладная',r'накладн'),
]


@lru_cache(maxsize=1)
def catalogue():
    result={}
    for filename,kind in [('kitchen-magic-corners','magic'),('kitchen-baskets','basket'),('tall-cargo-kits','cargo'),
                          ('kitchen-pullouts','cargo'),('wall-dryers','rack'),('lower-dryers','rack')]:
        path=Path(__file__).parent/'cabinet_assets/planner'/(filename+'.json')
        for key,row in json.loads(path.read_text('utf8')).items():
            sku=str(row.get('article',key))
            if row.get('series') and key in (sku,sku+'-left',sku+'-right'):
                result[sku]=(kind,row['series'],row.get('width'))
    return result


def doc(kind,sku,series=''):
    if kind in DEVICES and sku in MANUALS:
        return MANUALS[sku]
    if kind=='cargo' and sku and MANUALS.get(sku+'-left') and MANUALS[sku+'-left']==MANUALS.get(sku+'-right'):
        return MANUALS[sku+'-left']
    if kind=='hinge':
        if sku=='9071205':
            return HETTICH
        if re.fullmatch(r'(?:71|79)[BT][A-Z0-9]{4,8}',sku):
            return BLUM+'hingesystems/clip-top'+('-blumotion' if sku[2]=='B' else '')+'/assembly/'
    if kind=='drawer' and series=='Blum LEGRABOX':
        return BLUM+'boxsystems/legrabox/downloads-videos/'
    return ''


def device(v,sku):
    """Match only known articles and named products, never a drill or a cabinet name."""
    name=str(v.get('Name',''))[:260]
    if not sku:
        matches={s for s in re.findall(r'(?<!\d)\d{5,6}(?!\d)',name) if s in catalogue()}
        if len(matches)==1 and re.search(r'корзин|карго|магическ|сушк|выдвижн',name,re.I):
            sku=matches.pop()
    if sku in catalogue():
        kind,series,width=catalogue()[sku]
        label={'rack':'Сушка','basket':'Корзина','cargo':'Карго','magic':'Магический угол'}[kind]
        return dict(type=kind,name=label+' '+series,sku=sku,unit='компл.',size=f'{width} мм' if width else '')
    if re.search('магическ.*угол',name,re.I):
        return dict(type='magic',name='Магический угол',sku=sku,unit='компл.',size='')
    return None


def context(parents):
    # The outer physical drawer owns the bottom AND the separately modelled front.
    # Alternative "секция" blocks are not themselves occurrences.
    rows=parents[1:]
    result={}
    for i,label in rows:
        if DRAWER_BLOCK.search(label.strip()):
            result['drawer']=i
            break
    text=' '.join(s for _,s in rows).lower()
    series=next((k for k,pattern in DRAWERS if re.search(pattern,text)),None)
    if series:
        result['series']=series
        if 'drawer' not in result:
            result['drawer']=next((i for i,name in rows if re.search(r'box|бокс',name,re.I)),None)
    if re.search(r'скрыт\w* шу|внутр(?:\.|енн\w*)\s*(ящ|шу)|для внутр',text):
        result['hidden']=True
    if re.search(r'под мойк|п[- ]образ|сифон',text):
        result['sink']=True
    if re.search(r'направляющ|рейлинг',text):
        result['rail']=True
    if re.search(r'витрин|рамк\w* z[\s-]*1',text):
        result['frame']=rows[-1][0]
    return result


def panel_info(parents,name):
    facts=context(parents)
    label=' '.join(s for _,s in parents)+' '+name[:160]
    for key,expr in (
        ('corner',r'углов\w* (шкаф|тумб|модул)|щит угла|бленда на торец|фальшпанель угла'),
        ('tower',r'пенал|колонна'),
        ('euro',r'евро[- ]?запил'),
        ('filler',r'добор|фальш|бленд|глухой щит|торцевая стойка'),
        ('cornice',r'карниз'),
        ('plinth',r'цокол'),
    ):
        if re.search(expr,label if key in ('corner','tower','euro') else name,re.I):
            facts[key]=True
    return facts


def specialise(source,parents,v,t):
    label=str(v.get('Name',''))[:256].split('\r')[0]
    facts=context(parents)
    kind=source['type']
    if kind=='hinge':
        mount=next((k for k,expr in CLASSES if re.search(expr,label,re.I)),None)
        if source['sku'] in ('18845','65559','117003','79B9550','79B9590','79B9550-ONS','78T9550.TLMB','79T9550','99B9550','99M9550'):
            mount='Фальшпетля'
        if source['sku']=='71T950A':
            mount='Витрина'
        if source['sku']=='79T8500':
            mount='Угловая'
        facts['variant']=mount or 'Петля'
    if kind in DEVICES:
        match=SYSTEM.search(label)
        if match and source['sku'] not in catalogue():
            facts['family']=match[0].upper()
    if kind in ('hinge','plate','slide') or kind in DEVICES:
        facts['at']=model.rounded(model.apply(t,(0,0,0)))
    if facts:
        source['fit']=facts
