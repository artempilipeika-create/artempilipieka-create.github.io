"""Visual attachments to exact catalogue identities; never modify catalogue or manufacturing IDs."""
import json
import re
from functools import lru_cache
from pathlib import Path
from collections import Counter
from zipfile import ZipFile

ROOT=Path(__file__).parent/'cabinet_assets'/'planner'/'materials'
STATUSES=('EXACT_TEXTURE','OFFICIAL_PREVIEW','USER_TEXTURE','USER_PREVIEW','COLOR_ONLY','MISSING_VISUAL')

def visual_manufacturer(item):
    explicit=str(item.get('manufacturer') or '').strip().upper()
    if explicit:return explicit
    # This is attachment provenance, never a change to catalogue identity.
    brands=re.findall(r'\b(EGGER|BYSPAN|ULTRADECOR|KRONOSPAN|EXTRAVERT)\b',str(item.get('name') or ''),re.I)
    return brands[0].upper() if len(set(b.upper() for b in brands))==1 else None

def visual_status(visual):
    v=visual or {}
    def local(url):
        return isinstance(url,str) and re.fullmatch(r'/(?!/)[\w/.-]+\.(?:png|jpe?g|webp)',url,re.I) and '..' not in url
    if local(v.get('texture_url')):return 'USER_TEXTURE' if v.get('visual_status')=='USER_TEXTURE' else 'EXACT_TEXTURE'
    if local(v.get('preview_url')):return 'USER_PREVIEW' if v.get('visual_status')=='USER_PREVIEW' else 'OFFICIAL_PREVIEW'
    if re.fullmatch(r'#[\da-fA-F]{6}',str(v.get('render_color') or '')):return 'COLOR_ONLY'
    return 'MISSING_VISUAL'

def coverage(items,release=None):
    rows=[]
    for item in items:
        if item.get('kind')!='material':continue
        v=visual_metadata(item);status=visual_status(v)
        rows.append({**{k:item.get(k) for k in ('material_id','variant_id','manufacturer','article','name','thickness','length','width')},
                     'visual_manufacturer':visual_manufacturer(item),'visual_status':status,
                     'visual_asset':(v or {}).get('texture_url') or (v or {}).get('preview_url'),
                     'source_url':(v or {}).get('source_url'),
                     'reason':('manufacturer unconfirmed' if not visual_manufacturer(item) else
                               'full article missing' if not item.get('article') else 'confirmed visual not available') if status=='MISSING_VISUAL' else None})
    counts=Counter(r['visual_status'] for r in rows)
    identified=[r for r in rows if r['visual_manufacturer'] and r['article']]
    return {'catalogue_release':str(release) if release else None,'total':len(rows),
            'identity_counts':{'unique_material_ids':len({r['material_id'] for r in rows if r['material_id']}),
              'unique_variant_ids':len({r['variant_id'] for r in rows if r['variant_id']}),
              'unique_full_articles':len({r['article'] for r in rows if r['article']}),
              'article_missing':sum(not r['article'] for r in rows),
              'manufacturer_field_present':sum(bool(r['manufacturer']) for r in rows),
              'manufacturer_explicit_in_name':sum(not r['manufacturer'] and bool(r['visual_manufacturer']) for r in rows),
              'manufacturer_unconfirmed':sum(not r['visual_manufacturer'] for r in rows),
              'unique_identified_decor_structures':len({(r['visual_manufacturer'],r['article']) for r in identified})},
            'counts':{s:counts[s] for s in STATUSES},'items':rows,
            'needs_source':[r for r in rows if r['visual_status'] in ('MISSING_VISUAL','COLOR_ONLY')]}

@lru_cache(maxsize=1)
def manifest():
    return json.loads((ROOT/'manifest.json').read_text())

@lru_cache(maxsize=1)
def user_textures():
    return json.loads((ROOT/'user-textures.json').read_text())


@lru_cache(maxsize=1)
def bazis_swatches():
    path = ROOT/'bazis-swatches.json'
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}

@lru_cache(maxsize=1)
def surface_finishes():
    return json.loads((ROOT/'surface-finishes.json').read_text())

@lru_cache(maxsize=8)
def user_texture_bytes(asset):
    record=user_textures()['assets'].get(asset)
    if not record or not re.fullmatch(r'user-[0-9a-f]{24}\.(jpg|png|webp)',asset):return None
    archive=record.get('archive','')
    if not re.fullmatch(r'user-textures-\d{2}\.zip',archive):return None
    with ZipFile(ROOT/archive) as pack:
        return pack.read(asset)

def exact_user_texture_record(item):
    record=user_textures()['variants'].get(str(item.get('variant_id') or ''))
    if not record:return None
    # A saved ID alone must not attach an image to a changed/imported identity.
    for key in ('article','material_id'):
        if str(item.get(key) or '').strip()!=str(record.get(key) or '').strip():return None
    # The site displays canonical whitespace. BAZIS retains the original material name.
    if ' '.join(str(item.get('name') or '').split())!=' '.join(record['name'].split()):return None
    for key in ('thickness','length','width'):
        try:
            if float(item.get(key))!=float(record[key]):return None
        except (TypeError,ValueError):return None
    return record

def exact_user_texture(item):
    record=exact_user_texture_record(item)
    if not record:return None
    keys=('texture_url','preview_url','render_color','visual_status','texture_size_mm','scale_confirmed','scale_note','rotation_deg','grain_direction','roughness','source_kind','map_to_surface','color_confirmed','color_note')
    visual={k:record[k] for k in keys if k in record}
    finish=surface_finishes()['variants'].get(str(item.get('variant_id') or ''))
    if finish and all(finish.get(k)==record.get(k) for k in ('article','material_id','name')):
        visual['roughness']=finish['roughness']
    return visual

def visual_metadata(item):
    # Explicit per-variant metadata always wins over the small verified decor registry.
    if isinstance(item.get('visual'),dict):
        keys=('texture_url','preview_url','render_color','texture_size_mm','rotation_deg','grain_direction','roughness','source_url','visual_status','scale_confirmed','scale_note','source_kind','map_to_surface','color_confirmed','color_note')
        explicit={k:item['visual'][k] for k in keys if k in item['visual']}
        if visual_status(explicit)!='MISSING_VISUAL':return explicit
    fields={'renderTexture':'texture_url','texture_preview':'texture_url','preview':'preview_url','preview_url':'preview_url',
            'renderColor':'render_color','render_color':'render_color','preview_color':'render_color','color_hex':'render_color',
            'textureScale':'texture_size_mm','texture_size_mm':'texture_size_mm','grainDirection':'grain_direction','rotation':'rotation_deg'}
    visual={target:item[key] for key,target in fields.items() if item.get(key) is not None}
    if visual_status(visual)!='MISSING_VISUAL':return visual
    attached=exact_user_texture(item)
    if attached:return attached
    article=re.sub(r'\s+',' ',str(item.get('decor') or item.get('article') or '').strip().upper())
    manufacturer=visual_manufacturer(item)
    # The imported master intentionally leaves manufacturer null. An explicit EGGER
    # name plus an exact full article is permitted only for these verified records.
    if not manufacturer:return None
    key=article if manufacturer=='EGGER' else manufacturer+'|'+article
    record=manifest()['decors'].get(key)
    if not record:return None
    return {k:v for k,v in record.items() if k not in ('asset','sha256','original_sha256')}
