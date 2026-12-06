"""One fixed recipient for private 3D order documents; no legacy outbox access."""
from dataclasses import dataclass
from http.client import HTTPSConnection, HTTPException
from uuid import uuid4
import json
import os
import re

from .calculation_math import money


@dataclass(frozen=True, repr=False)
class Destination:
    token: str
    chat_id: str
    operator: str = ''

    @property
    def operator_id(self):
        value = self.operator or self.chat_id
        return int(value) if re.fullmatch(r'[1-9]\d{0,19}', value) else None


def configured_destination():
    token = os.environ.get('MF_CONSTRUCTOR_TELEGRAM_BOT_TOKEN', '').strip()
    chat = os.environ.get('MF_CONSTRUCTOR_TELEGRAM_CHAT_ID', '').strip()
    if re.fullmatch(r'\d+:[A-Za-z0-9_-]{20,}', token) and re.fullmatch(r'-?[1-9]\d{0,19}', chat):
        return Destination(token, chat, os.environ.get('MF_CONSTRUCTOR_TELEGRAM_OPERATOR_ID', '').strip())
    return None


def clean(value):
    return ' '.join(''.join(c for c in str(value or '') if c.isprintable() or c.isspace()).split())


def caption(row, document, *, site_origin=''):
    sender = ' · '.join(filter(None, (clean(row['sender_name']), clean(row['sender_company']))))
    email = clean(row['sender_email'])
    who = f'{sender[:160]} · {email}' if sender else email
    if row.get('kind') == 'commercial_cut':
        summary = [f"Распил · {row['display_number']}",clean(row['project_name'])[:140],f'От кого — {who[:200]}',
                   f"Материалов — {document['material_count']} · Деталей — {document['detail_count']}"]
        total, partial = document['total'], document['calculated_part']
        amount = total if total is not None else partial
        if amount is not None:
            formatted = f'{money(amount):,.2f}'.replace(',', '\u00a0').replace('.', ',')
            label = 'Предварительная сумма' if total is not None else 'Рассчитанная часть'
            summary.append(f"{label} — {formatted} {document['currency']}")
        if total is None:
            summary.append('Итоговая сумма требует уточнения')
        if row.get('project_production_route') == 'cut':
            summary.insert(2,f"Из 3D-проекта · версия {row['project_version']}")
            summary.extend(document.get('warnings', ()))
        if site_origin:
            summary.append(f"Заявка на сайте — {site_origin}/editor?order={row['order_id']}")
        return '\n'.join(summary)[:1000]
    supply = {
        'martin_forest': 'С фурнитурой — комплектует Martin Forest',
        'partner': 'Без фурнитуры — комплектует партнёр',
    }.get(row.get('hardware_supply'), 'Поставка фурнитуры не указана')
    title = (f"Распил с присадкой · {row['display_number']}" if row.get('project_production_route') == 'cut_with_drilling'
             else f"3D-заявка {row['order_id']}")
    text = (f"{title}\n{supply}\n{clean(row['project_name'])[:160]}\n"
            f"От кого — {who}\nВерсия проекта — {row['project_version']}")
    note = clean(row.get('hardware_note'))
    if note:
        # Telegram documents allow captions up to 1024 characters.
        text += '\nПримечание — ' + note[:max(0, 900 - len(text))]
    skipped = len(document.get('skipped_non_bazis') or ())
    if skipped:
        text += f'\nМодулей без родного фрагмента БАЗИС — {skipped}'
    return text


def cutting_keyboard(revision_id, *, accepted=False):
    controls = [] if accepted else [{'text':'Принять в работу','callback_data':f'mf-cut:take:{revision_id}'}]
    controls.append({'text':'Вернуть на доработку','callback_data':f'mf-cut:return:{revision_id}'})
    return {'inline_keyboard':[[control] for control in controls]}


def api_request(destination, method, fields):
    return request(destination, method, json.dumps(fields).encode(), 'application/json')


def request(destination, method, body, content_type):
    # Keep the bot token out of HTTP client logs. An error before sending is safe to retry.
    connection = HTTPSConnection('api.telegram.org', timeout=30)
    try:
        try:
            connection.connect()
        except (OSError, HTTPException):
            return 0, {}
        connection.request('POST', f'/bot{destination.token}/{method}', body, {'Content-Type':content_type})
        response = connection.getresponse()
        result = json.loads(response.read(4*1024*1024))
    except (OSError, ValueError, HTTPException):
        return None, {}
    finally:
        connection.close()
    return response.status, result if isinstance(result,dict) else {}


def send_document(destination, data, name, text, *, reply_markup=None, reply_to=None):
    boundary = uuid4().hex
    part = f'--{boundary}\r\n'.encode()
    fields = {'chat_id':destination.chat_id,'caption':text}
    if reply_markup: fields['reply_markup'] = json.dumps(reply_markup, ensure_ascii=False)
    if reply_to: fields['reply_parameters'] = json.dumps({'message_id':reply_to,'allow_sending_without_reply':True})
    pieces = [part+f'Content-Disposition: form-data; name="{key}"\r\n\r\n'.encode()+value.encode()+b'\r\n'
              for key,value in fields.items()]
    safe_name = clean(name).replace('"', "'").replace('\\', '_').replace('/', '_')
    ext = safe_name.rsplit('.',1)[-1].lower()
    mime = {'oblx':'application/xml','xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'xls':'application/vnd.ms-excel'}.get(ext,'application/json')
    pieces.extend((part, f'Content-Disposition: form-data; name="document"; filename="{safe_name}"\r\n'.encode(),
                   f'Content-Type: {mime}\r\n\r\n'.encode(),data,b'\r\n',f'--{boundary}--\r\n'.encode()))
    status,result = request(destination,'sendDocument',b''.join(pieces),'multipart/form-data; boundary='+boundary)
    if status == 0:
        return 'retry', 5
    if status == 200 and result.get('ok') is True:
        message = result.get('result')
        if isinstance(message, dict) and type(message.get('message_id')) is int:
            return 'sent', message['message_id']
        return 'uncertain', None
    if status == 429:
        parameters = result.get('parameters')
        seconds = parameters.get('retry_after') if isinstance(parameters, dict) else None
        return 'retry', min(max(seconds if type(seconds) is int else 30, 1), 86400)
    if status and 400 <= status < 500 and result.get('ok') is False:
        return 'failed', None
    return 'uncertain', None
