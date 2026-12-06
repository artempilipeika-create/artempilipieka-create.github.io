"""Handle the workshop's cutting decisions in its existing Telegram chat."""
import asyncio
import logging
import re
from uuid import UUID

from .constructor_telegram import api_request, clean, cutting_keyboard
from .db import connect, transaction
from .events import record_event

logger = logging.getLogger('uvicorn.error').getChild('commercial_telegram_review')
CALLBACK = re.compile(r'mf-cut:(take|return):([0-9a-f-]{36})')
NO_BUTTONS = {'inline_keyboard': []}
AUDIT_ACTOR = UUID('ae34cd88-d7ae-4402-baf0-46c47fb11fde')


def current_order(conn, revision):
    row = conn.execute("""SELECT order_id FROM mf_constructor_order_handoffs h JOIN mf_orders o USING(order_id)
        WHERE h.revision_id=%s AND (h.kind='commercial_cut' OR o.project_production_route IS NOT NULL)""",(revision,)).fetchone()
    if not row:
        return None,None
    order = conn.execute('SELECT * FROM mf_orders WHERE order_id=%s FOR UPDATE',(row['order_id'],)).fetchone()
    handoff = conn.execute('''SELECT * FROM mf_constructor_order_handoffs
        WHERE order_id=%s AND revision_id=%s FOR UPDATE''',(order['order_id'],revision)).fetchone()
    return order,handoff


def operator(destination, chat, user):
    return (destination.operator_id is not None and str(chat.get('id'))==destination.chat_id
            and user.get('id')==destination.operator_id)


def callback(settings,destination,query,request):
    data = query.get('data')
    match = CALLBACK.fullmatch(data) if isinstance(data,str) else None
    message = query.get('message') or {}
    message_id = message.get('message_id')
    if not match or type(message_id) is not int:
        return
    action,revision_text = match.groups()
    try:
        revision = UUID(revision_text)
    except ValueError:
        return
    answer = {'callback_query_id':query['id']}
    if not operator(destination,message.get('chat') or {},query.get('from') or {}):
        request(destination,'answerCallbackQuery',{**answer,'text':'Решение доступно владельцу заявок.'})
        return

    with transaction(settings) as conn:
        order,handoff = current_order(conn,revision)
        actionable = (handoff and handoff['status'] in {'sent','queued','sending','uncertain','failed'}
                      and order['active_revision_id']==revision
                      and order['workflow_status'] in {'submitted','review'})
        if actionable and handoff['status']!='sent':
            # A callback on the sent document confirms delivery even if its HTTP response was lost.
            conn.execute("""UPDATE mf_constructor_order_handoffs SET status='sent',telegram_message_id=%s,
                delivery_error=NULL,lease_id=NULL,lease_until=NULL WHERE order_id=%s AND revision_id=%s""",
                (message_id,order['order_id'],revision))
        if actionable and action=='take' and not order['cut_taken_at']:
            conn.execute("""UPDATE mf_orders SET workflow_status='review',cut_taken_at=now(),updated_at=now(),
                optimistic_lock_version=optimistic_lock_version+1 WHERE order_id=%s""",(order['order_id'],))
            area = 'project_production' if order['project_production_route'] else 'commercial_cut'
            record_event(conn,settings,actor=AUDIT_ACTOR,action=f'{area}.order.accepted',object_type='order',
                         object_id=order['order_id'],reason='Accepted by the configured Telegram operator')

    if not actionable:
        request(destination,'answerCallbackQuery',{**answer,'text':'Заявка уже изменилась. Открой последнее сообщение по ней.'})
        return
    target = {'chat_id':destination.chat_id,'message_id':message_id}
    if action=='take':
        request(destination,'answerCallbackQuery',{**answer,'text':'Принято в работу'})
        caption = (message.get('caption') or ('Распил · '+order['display_number'])).split('\n\nПринято в работу',1)[0]
        request(destination,'editMessageCaption',{**target,'caption':caption[:980]+'\n\nПринято в работу',
                'reply_markup':cutting_keyboard(revision,accepted=True)})
        return

    request(destination,'answerCallbackQuery',{**answer,'text':'Напиши причину ответом на сообщение бота.'})
    status,result = request(destination,'sendMessage',{'chat_id':destination.chat_id,
        'text':f"Почему заявка {order['display_number']} возвращается на доработку? Ответь на это сообщение.",
        'reply_markup':{'force_reply':True,'input_field_placeholder':'Причина возврата'},
        'reply_parameters':{'message_id':message_id,'allow_sending_without_reply':True}})
    prompt_id = (result.get('result') or {}).get('message_id') if status==200 and result.get('ok') else None
    if type(prompt_id) is int:
        with transaction(settings) as conn:
            conn.execute("""UPDATE mf_constructor_order_handoffs SET cut_return_prompt_id=%s
                WHERE revision_id=%s AND status='sent'""",(prompt_id,revision))


def return_reply(settings,destination,message,request):
    if not operator(destination,message.get('chat') or {},message.get('from') or {}):
        return
    prompt = (message.get('reply_to_message') or {}).get('message_id')
    if type(prompt) is not int or not isinstance(message.get('text'),str):
        return
    reason = clean(message['text'])
    with transaction(settings) as conn:
        found = conn.execute("""SELECT revision_id FROM mf_constructor_order_handoffs
            WHERE cut_return_prompt_id=%s AND status='sent'""",(prompt,)).fetchone()
        if not found:
            return
        order,handoff = current_order(conn,found['revision_id'])
        if (not handoff or handoff['cut_return_prompt_id']!=prompt or order['active_revision_id']!=found['revision_id']
                or order['workflow_status'] not in {'submitted','review'}):
            return
        valid = 3<=len(reason)<=1000
        if valid:
            conn.execute("""UPDATE mf_constructor_order_handoffs SET status='returned',cut_return_prompt_id=NULL
                WHERE order_id=%s""",(order['order_id'],))
            conn.execute("""UPDATE mf_orders SET workflow_status=%s,cut_taken_at=NULL,cut_return_reason=%s,
                updated_at=now(),optimistic_lock_version=optimistic_lock_version+1 WHERE order_id=%s""",
                ('cancelled' if order['project_production_route'] else 'draft',reason,order['order_id']))
            area = 'project_production' if order['project_production_route'] else 'commercial_cut'
            record_event(conn,settings,actor=AUDIT_ACTOR,action=f'{area}.order.returned',object_type='order',
                         object_id=order['order_id'],reason=reason)
    if valid and handoff['telegram_message_id']:
        request(destination,'editMessageReplyMarkup',{'chat_id':destination.chat_id,
            'message_id':handoff['telegram_message_id'],'reply_markup':NO_BUTTONS})
    text = (f"Заявка {order['display_number']} возвращена на доработку." if valid
            else 'Укажи причину от 3 до 1 000 символов ответом на запрос бота.')
    request(destination,'sendMessage',{'chat_id':destination.chat_id,'text':text})


def handle_update(settings,destination,update,request=api_request):
    if isinstance(update.get('callback_query'),dict):
        callback(settings,destination,update['callback_query'],request)
    elif isinstance(update.get('message'),dict):
        return_reply(settings,destination,update['message'],request)


def poll(settings,destination,offset,request=api_request):
    bot_id = destination.token.partition(':')[0]
    with connect(settings,autocommit=True) as conn:
        # A rolling deployment must not run two getUpdates requests for one bot.
        if not conn.execute('SELECT pg_try_advisory_lock(hashtextextended(%s,20)) AS locked',
                            ('cut-telegram:'+bot_id,)).fetchone()['locked']:
            return offset,1,None
        status,result = request(destination,'getUpdates',{'offset':offset,'timeout':5,'limit':30,
                                                           'allowed_updates':['callback_query','message']})
        if status!=200 or not result.get('ok') or not isinstance(result.get('result'),list):
            return offset,15,status
        for update in result['result']:
            if not isinstance(update,dict) or type(update.get('update_id')) is not int:
                continue
            handle_update(settings,destination,update,request)
            offset=update['update_id']+1
        return offset,0,200


async def run_review_worker(settings,destination):
    offset=0
    previous=None
    while True:
        try:
            offset,delay,status = await asyncio.to_thread(poll,settings,destination,offset)
            if status==200 and previous!=200:
                logger.info('Telegram cutting review is active')
            elif status==409 and previous!=409:
                logger.warning('Telegram cutting review conflicts with an existing update receiver')
            if status is not None:
                previous=status
        except Exception:
            logger.warning('Telegram cutting review will retry its updates')
            delay=5
        await asyncio.sleep(delay)
