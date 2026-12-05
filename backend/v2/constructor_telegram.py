"""One fixed recipient for private 3D order documents; no legacy outbox access."""
from dataclasses import dataclass
from http.client import HTTPSConnection, HTTPException
from uuid import uuid4
import json
import os
import re


@dataclass(frozen=True, repr=False)
class Destination:
    token: str
    chat_id: str


def configured_destination():
    token = os.environ.get('MF_CONSTRUCTOR_TELEGRAM_BOT_TOKEN', '').strip()
    chat = os.environ.get('MF_CONSTRUCTOR_TELEGRAM_CHAT_ID', '').strip()
    if re.fullmatch(r'\d+:[A-Za-z0-9_-]{20,}', token) and re.fullmatch(r'-?[1-9]\d{0,19}', chat):
        return Destination(token, chat)
    return None


def clean(value):
    return ' '.join(''.join(c for c in str(value or '') if c.isprintable() or c.isspace()).split())


def caption(row, document):
    sender = ' · '.join(filter(None, (clean(row['sender_name']), clean(row['sender_company']))))
    email = clean(row['sender_email'])
    who = f'{sender[:160]} · {email}' if sender else email
    if row.get('kind') == 'commercial_cut':
        return f"Распил · {row['display_number']}\n{clean(row['project_name'])[:160]}\nОт кого — {who}"
    supply = {
        'martin_forest': 'С фурнитурой — комплектует Martin Forest',
        'partner': 'Без фурнитуры — комплектует партнёр',
    }.get(row.get('hardware_supply'), 'Поставка фурнитуры не указана')
    text = (f"3D-заявка {row['order_id']}\n{supply}\n{clean(row['project_name'])[:160]}\n"
            f"От кого — {who}\nВерсия проекта — {row['project_version']}")
    note = clean(row.get('hardware_note'))
    if note:
        # Telegram documents allow captions up to 1024 characters.
        text += '\nПримечание — ' + note[:max(0, 900 - len(text))]
    skipped = len(document.get('skipped_non_bazis') or ())
    if skipped:
        text += f'\nМодулей без родного фрагмента БАЗИС — {skipped}'
    return text


def send_document(destination, data, name, text):
    boundary = uuid4().hex
    part = f'--{boundary}\r\n'.encode()
    body = b''.join([
        part, b'Content-Disposition: form-data; name="chat_id"\r\n\r\n', destination.chat_id.encode(), b'\r\n',
        part, b'Content-Disposition: form-data; name="caption"\r\n\r\n', text.encode(), b'\r\n',
        part, f'Content-Disposition: form-data; name="document"; filename="{name}"\r\n'.encode(),
        b'Content-Type: application/xml\r\n\r\n' if name.endswith('.oblx') else b'Content-Type: application/json\r\n\r\n',
        data, b'\r\n', f'--{boundary}--\r\n'.encode(),
    ])
    # Do not use a client that logs the request URL, which contains the token.
    connection = HTTPSConnection('api.telegram.org', timeout=18)
    try:
        connection.request('POST', f'/bot{destination.token}/sendDocument', body, {
            'Content-Type': 'multipart/form-data; boundary=' + boundary,
        })
        response = connection.getresponse()
        result = json.loads(response.read(65536))
    except (OSError, ValueError, HTTPException):
        return 'uncertain', None
    finally:
        connection.close()
    if not isinstance(result, dict):
        return 'uncertain', None
    if response.status == 200 and result.get('ok') is True:
        message = result.get('result')
        if isinstance(message, dict) and type(message.get('message_id')) is int:
            return 'sent', message['message_id']
        return 'uncertain', None
    if response.status == 429:
        parameters = result.get('parameters')
        seconds = parameters.get('retry_after') if isinstance(parameters, dict) else None
        return 'retry', min(max(seconds if type(seconds) is int else 30, 1), 86400)
    if 400 <= response.status < 500 and result.get('ok') is False:
        return 'failed', None
    return 'uncertain', None
