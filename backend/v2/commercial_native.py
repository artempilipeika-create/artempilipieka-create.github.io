"""Private handoff file for manual import in БАЗИС-Раскрой."""
from .commercial_dimensions import dimensions
from .constructor_telegram import clean
from .oblx_exporter import PREVIEW, export, manufacturing_input, number


def render(order, revision, calculation):
    if not order.get('commercial_cut') or not revision['content'].get('commercial_cut'):
        raise ValueError('COMMERCIAL_CUT_ORDER_REQUIRED')
    if any(r['state']=='invalid' for r in calculation['result']['reasons']):
        raise ValueError('CUT_EXPORT_DETAILS_INVALID')
    details={d['detail_id']:d for d in revision['content']['details']}
    source=manufacturing_input(revision,calculation,PREVIEW)
    for part in source['parts']:
        if part['route']=='solid':
            blank,finished=dimensions(details[part['finished_detail_id']])
            part['blank']['length'],part['blank']['width']=map(number,blank)
            part['finished_length'],part['finished_width']=map(number,finished)
        if part['grain']=='width':
            # Align this panel's grain with the length axis used by the legacy file.
            part['finished_length'],part['finished_width']=part['finished_width'],part['finished_length']
            blank=part['blank'];blank['length'],blank['width']=blank['width'],blank['length']
            side=blank['edges']
            blank['edges']={'L1':side['W1'],'L2':side['W2'],'W1':side['L2'],'W2':side['L1']}
    comment = ''
    if order.get('project_production_route') == 'cut':
        project = revision['content']['project_production']
        comment = ' · '.join(filter(None, ('Martin Forest · Распил из 3D-проекта',
            *project['warnings'], clean(revision['content'].get('comment')))))[:1000]
    return export(source,order['display_number'],cutting_order=details,order_comment=comment)
