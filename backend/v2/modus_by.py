"""Belarusian order links are independent of budget rates and private prices."""
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlparse

DATE = '2026-12-20'
CATALOGUE = 'https://modusline.by/catalog/'
MZ = CATALOGUE + 'fasadnye-profili-modus/seriya-mz/'
MF = CATALOGUE + 'fasadnye-profili-modus/seriya-mf-profili-s-integrirovannoj-ruchkoj/'
FITTINGS = CATALOGUE + 'furnitura/furnitura-dlya-fasadnyh-profilej/dlya-profilej-serii-mz/'
MS = CATALOGUE + 'shkafnoj-profil-modus/assortiment-profilej-ms/'
KITS = CATALOGUE + 'furnitura/furnitura-dlya-shkafov/'
SHOP = 'https://furnitura-shop.by/product/'
SEAL = SHOP+'uplotnitel-pvkh-tipa-u/'
SUPPLIERS = {
    'modusline.by': 'Модус Алюминий', 'aks.by': 'AKS', 'antarion.by': 'Антарион',
    'wline.by': 'W-Line', 'timbel.info': 'Тимберлэнд', 'steklohit.by': 'Стеклохит',
    'furnitura-shop.by': 'Furnitura-Shop', '4dom.by': 'Пресман · 4dom', 'mshop.by': 'Mshop.by',
}


def supplier(url):
    if not url or not url.startswith('https://'):
        return None
    name = SUPPLIERS.get(urlparse(url).hostname)
    return dict(name=name, url=url) if name else None


def quote(price, reference, source, order_url=None, date=DATE):
    result = dict(price=price, reference=reference, source=source, date=date)
    if order_url:
        result['supplier'] = supplier(order_url)
    return result


def money(value):
    return value.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


# The same dated Belarusian price snapshot used for regular fittings.
def _aks():
    data = json.loads((Path(__file__).parent / 'estimate_data/hardware.json').read_text('utf8'))
    return {sku: data[sku] for sku in ('Z1','116548','92253','118236','12867','124677')}


AKS = _aks()


def aks(sku, note, order_url=None):
    item = AKS[sku]
    rate = Decimal(str(item['price'])) / Decimal(str(item['pack']))
    return quote(rate, 'аналогу AKS '+('36017' if sku=='Z1' else sku)+' · '+note,
                 item['source'], order_url, item['date'])


FRAME_CARDS = {
    'MZ 01': MZ+'fasadnyj-profil-1.html', 'MZ 02': MZ+'fasadnyj-profil-2.html',
    'MZ 04': MZ+'fasadnyj-profil-alr-f-z04.html', 'MZ 07': MZ+'fasadnyj-profil-3.html',
    'MZ 09': MZ+'fasadnyj-profil-alr-f-z09.html', 'MZ 10': MZ+'fasadnyj-profil-11.html',
    'MZ 12': MZ+'fasadnyj-profil-alr-f-z12.html', 'MZ 13': MZ+'fasadnyj-profil-13.html',
    'MZ 13-01': MZ+'profil-ruchka-15.html', 'MZ 17': MZ+'fasadnyj-profil-12.html',
    'MF 30': MF+'seriya-mf-3031/profil-osnovnoj-2.html',
    **{'MF '+sku: MF+'seriya-mf-3031/profil-ruchka-'+file+'.html'
       for sku, file in [('31','6'), ('32','8'), ('33','13'), ('34','14'), ('35','17')]},
    'MF 60': MF+'seriya-mf-60/profil-gorizontalnyj-1.html',
    'MF 61': MF+'seriya-mf-60/profil-ruchka-9.html', 'MF 62': MF+'seriya-mf-60/profil-pod-petli.html',
    'MZS 01': MZ+'profil-razdelitelnyj-dlya-fasadov.html',
    'MZS 02': MZ+'nakladka-na-razdelitelnyj-profil-dlya-fasadov.html',
}

MS_CARDS = {
    '110':'vertikalnyj-zakrytyj', '120':'vertikalnyj-otkrytyj', '130':'vertikalnyj-modus',
    '162':'vertikalnyj',
    **{k:'vertikalnyj-'+v for k,v in [('128','10'), ('140','6'), ('145','11'), ('150','4'),
        ('155','5'), ('160','2'), ('161','3'), ('163','7'), ('164','9'), ('165','12'), ('165N','15')]},
    **{k:part+suffix for upper, lower, divider, suffix in [
        ('210','220','410','-1'), ('213','223','413','-2'), ('215','225','415',''),
        ('215N','225N','415N','-5'), ('238','248','428','-4')]
       for k, part in [(upper,'gorizontalnyj-verhnij'), (lower,'gorizontalnyj-nizhnij'),
                       (divider,'razdelitelnyj')] if k!='428'},
    '428':'razdelitelnyj-3',
}


MS_ACCESSORIES = KITS+'dopolnitelnaya-furnitura/'
MS_CLOSERS = {
    'D1': 'dovodchik-premium-sistema-myagkogo-zakryvaniya-modus',
    'D2': 'dovodchik-standart-sistema-myagkogo-zakryvaniya-modus',
    'D3': 'sistema-myagkogo-zakryvaniya-modus-d3',
    'D4': 'sistema-myagkogo-zakryvaniya-modus-1',
}
MS_ROLLERS = {
    # The slug for the symmetric R3+ ends in "-r4" in the Belarusian catalogue.
    'R3+': ('simmetrichnyh-rolikov-r4', 'asimmetrichnyh-rolikov-2', 'asimmetrichnyh-rolikov-dlya-uzkoj-sistemy'),
    'R4': ('simmetrichnyh-rolikov', 'asimmetrichnyh-rolikov', 'asimmetrichnyh-rolikov-dlya-uzkoj-sistemy-1'),
}


def ms_card(code):
    if code in MS_CLOSERS:
        return KITS+'sistemy-myagkogo-zakryvaniya/'+MS_CLOSERS[code]+'.html'
    if code.split(' ')[0] in MS_ROLLERS:
        # Ø5 is the narrow variant and is written without a suffix in the BOM.
        index = 0 if ' · симметричный' in code else 1 if ' · асимметричный' in code else 2
        return KITS+'komplekty-rolikov/komplekt-'+MS_ROLLERS[code.split(' ')[0]][index]+'.html'
    if code.startswith('MS 10/4'):
        return MS_ACCESSORIES+'uplotnitel-ms.html'
    if code.startswith('MS '):
        sku = code.split()[1]
        if sku in ('310','320'):
            return MS+('napravlyayucshaya-verhnyaya.html' if sku=='310' else 'napravlyayucshaya-nizhnyaya.html')
        return MS+'profil-'+MS_CARDS[sku]+'.html' if sku in MS_CARDS else MS.rstrip('/')
    return None
