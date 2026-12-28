"""Published proposal page. It receives only the frozen customer projection."""
from html import escape

from .project_quote_pdf import amount, caption, dimensions

STYLE = """
html { color-scheme:light; background:#edf2ed; color:#183b30; font:16px/1.5 system-ui,sans-serif }
body { margin:0 }
main { max-width:1100px; margin:auto; padding:24px 20px 56px }
header,section,figure { background:#fff; border:1px solid #dce5df; border-radius:12px; padding:24px }
header { display:grid; grid-template-columns:1fr auto; gap:8px 20px; align-items:start }
header p,h1,h2,h3 { margin:0 }
header .details,header .download { grid-column:1/-1 }
h1 { font-size:clamp(1.6rem,4vw,2.4rem); line-height:1.13 }
h2 { font-size:1.2rem; margin-bottom:14px }
h3 { font-size:1.04rem; margin-bottom:5px }
.status,.caption { color:#52665e }
.total { font-weight:700; font-size:1.35rem }
.views { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin:14px 0 }
figure { margin:0; padding:12px; text-align:center }
figure img { width:100%; height:auto; border-radius:6px; background:#f3f6f2 }
section+section, figure.render+section, .approval { margin-top:14px }
details { border-top:1px solid #dce5df; padding:11px 0 }
summary { cursor:pointer; font-weight:650 }
li { margin-bottom:4px }
.download a,button { display:inline-block; padding:8px 14px; border:0; border-radius:7px; color:#fff; background:#215b47; font:inherit; font-weight:650; text-decoration:none; cursor:pointer }
button:disabled { opacity:.64; cursor:default }
label { display:block; font-weight:650; margin:10px 0 }
textarea,select { display:block; width:100%; box-sizing:border-box; font:inherit; min-width:0; border:1px solid #658176; border-radius:6px; padding:8px; margin-top:4px }
textarea { min-height:80px }
.result { min-height:1.5em }
@media (max-width:620px) { header,.views { grid-template-columns:1fr } section,header { padding:18px } }
"""

SCRIPT = """
const api = '/api/v2' + location.pathname;
const accept = document.querySelector('#accept');
const form = document.querySelector('#comment');
async function post(path, body) {
    const response = await fetch(api + path, {method:'POST',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
    if (!response.ok) throw Error('Запрос не выполнен. Повторите попытку.');
    return response.json();
}
accept.addEventListener('click', async () => {
    accept.disabled = true;
    const status = document.querySelector('#approval-status');
    try {
        await post('/accept', {});
        accept.textContent = 'Предложение согласовано';
        status.textContent = 'Согласование сохранено.';
    } catch (error) {
        status.textContent = error.message;
        accept.disabled = false;
    }
});
let requestId = null, saved = '';
form.addEventListener('submit', async event => {
    event.preventDefault();
    const fields = new FormData(form), status = document.querySelector('#comment-status');
    const button = form.querySelector('button'), text = fields.get('text').trim();
    if (!text) {
        status.textContent = 'Напишите замечание.';
        return;
    }
    const module = fields.get('module_number') ? Number(fields.get('module_number')) : null;
    const signature = JSON.stringify([text,module]);
    if (!requestId || saved !== signature) requestId = crypto.randomUUID();
    saved = signature;
    button.disabled = true;
    try {
        await post('/comments', {text,module_number:module,request_id:requestId});
        form.reset();
        requestId = null;
        status.textContent = 'Замечание сохранено.';
    } catch (error) {
        status.textContent = error.message;
    } finally { button.disabled = false; }
});
"""


def public_page(offer, url, *, nonce, accepted, has_render):
    def safe(value):
        return escape(str(value))

    def list_items(values):
        return '<ul>' + ''.join('<li>' + safe(value) + '</li>' for value in values) + '</ul>'

    def figure(index, label, wrapper=''):
        return (f'<figure class="{wrapper}"><img src="{safe(url)}/images/{index}" alt="{safe(label)}">'
                f'<figcaption class="caption">{safe(label)}</figcaption></figure>')

    blocks, choices = [], ['<option value="">Всё предложение</option>']
    for module in offer['modules']:
        module_number = caption(module['number'])
        label = f"{module_number} · {module['name']}"
        choices.append(f'<option value="{module["number"]}">{safe(label)}</option>')
        content = [f'<details><summary>{safe(label)} · {safe(dimensions(module["dimensions"]))}</summary>']
        materials = [f"{item['role']} · {item['name']}" + (f" · {item['article']}" if item['article'] else '')
                     for item in module['materials']]
        fittings = [f"{item['name']} · {item['installed']}" for item in module['hardware']]
        if materials:
            content.extend(('<h3>Материалы</h3>', list_items(materials)))
        if fittings:
            content.extend(('<h3>Наполнение и фурнитура</h3>', list_items(fittings)))
        if not (materials or fittings):
            content.append('<p>Наполнение уточняется.</p>')
        blocks.extend(content + ['</details>'])

    status = 'Итоговая цена' if offer['status'] == 'final' else 'Предварительно'
    if offer['unpriced']:
        status += f" · уточнить {offer['missing']} поз."
    currency = offer.get('currency', 'BYN')
    fx_date = (offer.get('fx') or {}).get('date')
    exchange = f'<p class="status">Курс НБРБ · {safe(fx_date)}</p>' if fx_date else ''
    installation = ''
    for key, title in (('assembly','Сборка'), ('delivery','Доставка')):
        if offer.get(key) is not None:
            installation += f'<p>{title} · {safe(amount(offer[key], currency))}</p>'
    if offer['installation'] is not None:
        installation += f'<p>Монтаж · {safe(amount(offer["installation"], currency))}</p>'
    if offer['installation_terms']:
        installation += f'<p>{safe(offer["installation_terms"])}</p>'
    missing = ''
    if offer['unpriced']:
        missing = '<section><h2>Что влияет на итоговую цену</h2>' + list_items(
            f"{item['name']}" + (f" · арт. {item['article']}" if item['article'] else '')
            + f" · {item['reason']}" for item in offer['unpriced']) + '</section>'
    button_text = 'Предложение согласовано' if accepted else 'Согласовать предложение'
    button_state = ' disabled' if accepted else ''
    return f"""<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>КП № {offer['number']} · {safe(offer['project_name'])}</title><style nonce="{nonce}">{STYLE}</style></head>
<body><main>
<header><p><strong>{safe(offer['brand'])}</strong></p><p>КП № {offer['number']} · {safe(offer['date'])}</p>
<h1>{safe(offer['project_name'])}</h1><p class="total">{safe(amount(offer['total'], currency))}</p>
<div class="details"><p>Комплектация {safe(offer['variant_label'])}</p><p class="status">{safe(status)}</p>{exchange}{installation}</div>
<p class="download"><a href="{safe(url)}/proposal.pdf">Скачать КП · PDF</a></p></header>
<div class="views">{figure(1, 'Вид спереди')}{figure(2, 'Вид под углом')}</div>
{figure(3, 'Фоторендер', 'render') if has_render else ''}
<section><h2>Состав проекта</h2>{''.join(blocks)}</section>
{missing}
<section class="approval"><h2>Согласование</h2><button id="accept" type="button"{button_state}>{button_text}</button>
<p id="approval-status" class="result" aria-live="polite"></p>
<form id="comment"><h3>Замечание к предложению</h3>
<label>Модуль<select name="module_number">{''.join(choices)}</select></label>
<label>Комментарий<textarea name="text" required maxlength="1600"></textarea></label>
<button type="submit">Сохранить замечание</button>
<p id="comment-status" class="result" aria-live="polite"></p></form></section>
</main><script nonce="{nonce}">{SCRIPT}</script></body></html>"""
