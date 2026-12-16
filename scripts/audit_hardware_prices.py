"""Read the public offer for the exact order code. Never mutate the price book or quotes."""
import argparse
from decimal import Decimal
import html
import json
from pathlib import Path
import re
import time
from urllib.parse import urlsplit
from urllib.request import urlopen


def offer(page, url, sku):
    host = urlsplit(url).hostname
    data = html.unescape(page)
    if host == 'aks.by':
        if not re.search(r'productCode=' + re.escape(sku) + r'\b', data):
            return None
        values = re.findall(r'"offerCode":"' + re.escape(sku) + r'","price":"?([\d.]+)"?,"currency":"BYN"', data)
        values = {Decimal(n).quantize(Decimal('0.01')) for n in values}
    elif host == 'wline.by':
        values = set()
        for block in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', data, re.S | re.I):
            try:
                item = json.loads(block)
            except ValueError:
                continue
            if isinstance(item, dict) and item.get('sku') == sku:
                row = item.get('offers') or {}
                if isinstance(row, dict) and row.get('priceCurrency') == 'BYN':
                    values.add(Decimal(str(row['price'])))
    elif host == 'antarion.by':
        code = re.search(r'скопирован">([^<>]+)</span>', data)
        if not code or ' '.join(code[1].split()) != ' '.join(sku.split()):
            return None
        values = {Decimal(n) for n in re.findall(r'data-product-price>([\d.]+)</span>\s*руб', data)}
    else:
        return None
    if len(values) == 1 and next(iter(values)) > 0:
        return values.pop()
    return None


def public_aks(sku):
    """Retry a missing article against the public catalogue without guessing an offer ID."""
    if not re.fullmatch(r'\d{4,8}', sku):
        return None
    try:
        time.sleep(.6)
        with urlopen('https://aks.by/search/?q='+sku, timeout=15) as result:
            if urlsplit(result.url).netloc != 'aks.by':
                return None
            page = html.unescape(result.read(5000000).decode('utf8')).replace('\\/', '/')
        for part in page.split('{"productId":')[1:]:
            m = re.search(r'"link":"(/\d+-\d+-p\?OFFER_ID=\d+)".{0,1800}?"code":"(\d+)"', part)
            if m and m[2] == sku:
                return 'https://aks.by'+m[1]
        links = set(re.findall(r'href="(/\d+-\d+-p\?OFFER_ID=\d+)"',page))
        if len(links)==1:
            return 'https://aks.by'+links.pop()  # offer() must still verify the selected SKU.
    except (OSError, ValueError):
        return None
    return None


def audit(sku, record):
    url = record.get('source') or ''
    parts = urlsplit(url)
    if parts.scheme != 'https' or parts.netloc not in {'aks.by', 'wline.by', 'antarion.by'}:
        return 'unverified', None
    try:
        time.sleep(.6)
        with urlopen(url, timeout=15) as result:
            if urlsplit(result.url).netloc != parts.netloc:
                return 'unverified', None
            value = offer(result.read(5000000).decode('utf8'), result.url, record.get('vendorArticle') or sku)
    except (OSError, ValueError, ArithmeticError, KeyError):
        return 'unverified', None
    if value is None:
        return 'unverified', None
    if 'price' not in record:
        return 'confirm', str(value)
    before = Decimal(str(record['price']))
    if before == value:
        return 'same', str(value)
    return ('confirm' if abs(before - value) >= before * Decimal('.10') else 'review'), str(value)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--sku', action='append')
    options = args.parse_args()
    base = Path(__file__).resolve().parents[1] / 'backend/v2'
    book = json.loads((base / 'estimate_data/hardware.json').read_text('utf8'))
    extra = json.loads((base / 'cabinet_assets/planner/hardware-supplements.json').read_text('utf8'))
    for code in sorted(options.sku or set(book) | set(extra)):
        record = book.get(code, {})
        if not record and code in extra:
            record = {'source': public_aks(code)}
        status, price = audit(code, record)
        print(json.dumps(dict(article=code, status=status, previous=record.get('price'), offer=price,
                              url=record.get('source')), ensure_ascii=False), flush=True)
