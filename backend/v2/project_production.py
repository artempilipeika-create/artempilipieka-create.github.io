"""Quotes and private production handoffs for a saved 3D project."""
from datetime import datetime, timezone
from decimal import Decimal
import json
from subprocess import SubprocessError
from typing import Literal
from uuid import UUID

from fastapi import Request
from pydantic import Field

from . import catalogue, order_revisions, project_cut_details, wardrobe_estimate
from .auth_api import StrictModel
from .calculation_engine import calculate
from .calculation_math import hash_value, money, plain
from .calculation_models import ConstructorSource, ConstructorSubmit, RevisionRequest, SubmitRequest
from .calculation_service import calculation_inputs, create as save_calculation
from .constructor_document import check_coupe_access, materials_for_scene, render_document
from .db import transaction
from .domain_api import create_draft, require
from .material_prices import without_private_prices
from .security import error, identity, verified


class ProductionChoice(StrictModel):
    version: int = Field(ge=1)
    route: Literal['cut','cut_with_drilling']
    hardware_supply: Literal['martin_forest','partner'] | None = None


class SendProject(ProductionChoice):
    fingerprint: str = Field(pattern=r'^[0-9a-f]{64}$')
    request_id: UUID
    hardware_note: str = Field(default='',max_length=500)


def cut_summary(calc, warnings):
    if calc['completeness']=='invalid':
        error(422,'В проекте есть детали, которые не помещаются на лист или требуют проверки размеров.')
    return {
        'total': calc['total'] if not warnings else None,
        'calculated_part': calc['calculated_part'],
        'currency': calc['currency'], 'warnings': warnings,
    }


def drilling_summary(project, hardware_supply):
    try:
        quote = wardrobe_estimate.calculate({**project['scene'], 'installationCents': 0, 'assemblyCents': 0, 'deliveryCents': 0})
    except (SubprocessError,OSError):
        error(503,'Предварительный расчёт временно недоступен. Повторите попытку.')
    sections = ['materials','work']
    if hardware_supply=='martin_forest':
        sections.append('hardware')
    groups = [quote['groups'][key] for key in sections]
    amount = money(sum(Decimal(str(group['base'])) for group in groups))
    complete = all(not group['missing'] for group in groups)
    return {'total': str(amount) if complete else None, 'calculated_part': str(amount),
            'currency': quote['currency'], 'warnings': []}


def quote_response(project, choice, summary, *, release, details=None):
    fingerprint = hash_value({'project_id':project['project_id'], 'release':release,
                             'choice':{key:getattr(choice,key) for key in ProductionChoice.model_fields},
                             'estimate':summary, 'details':details})
    return {**summary,'fingerprint':fingerprint}


def validate_native(conn, project, release):
    try:
        materials = materials_for_scene(conn, project['scene'], release)
        document = json.loads(render_document(dict(project_name=project['name'], scene=project['scene'],
                                                    submitted_at=datetime.now(timezone.utc)), materials))
    except ValueError:
        error(422,'Проверьте материалы и исходные модули в сохранённом 3D-проекте. Файл для присадки не сформирован.')
    if document.get('skipped_non_bazis'):
        error(422,'В проекте есть модули без исходного фрагмента БАЗИС. Проверьте модули для заказа с присадкой.')


def register(api, settings, own):
    from .three_d_api import request_receipt, save_receipt

    def project_for(conn, user, project_id, choice, *, lock=False):
        require(conn,user,'orders.draft.write')
        verified(user)
        project = own(conn,user,project_id,lock)
        if project['version']!=choice.version:
            error(409,'PROJECT_3D_VERSION_CONFLICT')
        if not project['scene'].get('items'):
            error(422,'Добавьте мебель в 3D-проект.')
        if (choice.route=='cut_with_drilling') != bool(choice.hardware_supply):
            error(422,'Проверьте комплектацию заказа.')
        return project

    def prepare(conn, project, choice, release):
        try:
            check_coupe_access(project['scene'])
            if choice.route=='cut':
                if release is None:
                    error(409,'CATALOGUE_NOT_PUBLISHED')
                return project_cut_details.build(conn,project,release)
            if any(item.get('blank_lamination') for item in project['scene']['items']):
                error(422,'Для деталей со склейкой 18 + 18 мм выберите вариант «Раскрой».')
            return None,[]
        except ValueError as exc:
            error(422,str(exc))
        except (SubprocessError,OSError):
            error(503,'Деталировка временно недоступна. Повторите расчёт.')

    @api.post('/3d-projects/{project_id}/production/preview')
    def preview(project_id:UUID, body:ProductionChoice, request:Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            project = project_for(conn,user,project_id,body)
            release = catalogue.active(conn)
            details,warnings = prepare(conn,project,body,release)
            if details is not None:
                context = {'order_id':None,'owner_user_id':user['user_id']}
                inputs = calculation_inputs(conn,context,{'commercial_cut':True,'details':details},release)
                summary = cut_summary(calculate(plain(inputs)),warnings)
            else:
                summary = drilling_summary(project,body.hardware_supply)
        return quote_response(project,body,summary,release=release,details=details)

    @api.post('/3d-projects/{project_id}/production/submit',status_code=201)
    def submit(project_id:UUID, body:SendProject, request:Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            # The receipt is checked before the version so retries still work
            # when the response was lost and the 3D project was then edited.
            digest,found = request_receipt(conn,user,body,f'production:{project_id}')
            if found:
                own(conn,user,project_id)
                require(conn,user,'orders.read',order_id=found['order_id'])
                return found
            project = project_for(conn,user,project_id,body,lock=True)
            release = catalogue.active(conn)
            details,warnings = prepare(conn,project,body,release)
            cut = body.route=='cut'
            order = create_draft(conn,settings,user['user_id'],project['name'],
                                 'self_prepared' if cut else 'manager_assisted',
                                 commercial_cut=cut,project_production_route=body.route)
            order_id = order['order_id']
            for permission in ('orders.revision.create','orders.submit'):
                require(conn,user,permission,order_id=order_id)
            if cut:
                require(conn,user,'calculations.create',order_id=order_id)

            snapshot = {'project_id':project_id,'version':body.version,'warnings':warnings}
            if not cut:
                snapshot['estimate'] = drilling_summary(project,body.hardware_supply)
            source = None if cut else ConstructorSource(project_id=project_id,version=body.version)
            prepared = order_revisions.create(
                conn,settings,user['user_id'],order,
                RevisionRequest(constructor_source=source,catalogue_release_id=release,details=[],
                                reason='Заказ из 3D-проекта',comment=project['scene'].get('production_note','')),
                project_production={'details':details,'snapshot':snapshot,'project':project})
            calculation_id = None
            if cut:
                calc = save_calculation(conn,settings,user['user_id'],order_id,prepared['revision_id'])
                summary = cut_summary(calc,warnings)
                calculation_id = calc['calculation_id']
            else:
                summary = snapshot['estimate']
            if quote_response(project,body,summary,release=release,details=details)['fingerprint']!=body.fingerprint:
                error(409,'PROJECT_PRODUCTION_QUOTE_CHANGED')

            if cut:
                submission = SubmitRequest(revision_id=prepared['revision_id'],preliminary_calculation_id=calculation_id,
                                           handoff_problematic=True)
            else:
                try:
                    validate_native(conn,project,release)
                except (SubprocessError,OSError):
                    error(503,'Файл для присадки временно недоступен. Повторите отправку.')
                submission = ConstructorSubmit(revision_id=prepared['revision_id'],
                                               hardware_supply=body.hardware_supply,hardware_note=body.hardware_note)
            order_revisions.submit(conn,settings,user['user_id'],order_id,submission,str(body.request_id),
                                   prepared['optimistic_lock_version'],constructor_only=not cut)
            from psycopg.types.json import Jsonb
            from .constructor_orders import ASSEMBLY_POSITION_ORDER
            scene = {**without_private_prices(project['scene']), ASSEMBLY_POSITION_ORDER: True}
            conn.execute('''INSERT INTO mf_assembly_order_snapshots
                (order_id,revision_id,project_version,project_name,scene) VALUES (%s,%s,%s,%s,%s)''',
                (order_id,prepared['revision_id'],body.version,project['name'],Jsonb(scene)))
            return save_receipt(conn,user,body,digest,{'order_id':order_id,'number':order['display_number']})
