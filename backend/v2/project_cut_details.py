"""Transfer the saved constructor panels to the commercial cut calculation."""
from functools import lru_cache

from . import bazis_rates, catalogue, constructor_stock, edging, kitchen_estimate, wardrobe_estimate
from .calculation_math import dec
from .commercial_dimensions import GLUED_FINISHED_SIZES, colour_edge
from .constructor_cutlist import _decimal, panel_edges, part_identity, positioned_panels
from .kitchen_worktop import WORKTOP, WORKTOP_ID
from .order_revisions import released


def build(conn, project, release):
    from .project_sales import load_sales

    details, warnings = [], set()
    book = wardrobe_estimate.rates_for_catalogue(conn,release)[0]
    bazis_edges=book.get('bazisEdges',{})

    @lru_cache(maxsize=None)
    def material_for(variant):
        return released(conn, release, variant, 'material')

    @lru_cache(maxsize=None)
    def edge_for(variant, tape, article, route):
        material = material_for(variant)
        if route == 'glued_18_18':
            if selected:=bazis_rates.glued_edge(book,variant,tape,article):
                if selected.get('edge_id'):
                    return released(conn,release,selected['edge_id'],'edge')
                return colour_edge(material,route,release,None,selected_tape=selected['thickness'])
            if article:
                raise ValueError(f'Кромка {article} отсутствует в каталоге для склейки 18 + 18.')
            return colour_edge(material,route,release,None,selected_tape=tape)
        minimum = dec(material['thickness'])
        # A recorded article takes priority. The board mapping must match the
        # tape thickness specified for this side in the saved project.
        mapped = conn.execute("""SELECT e.item_id FROM mf_catalogue_items e
            LEFT JOIN mf_material_edge_mappings m ON m.edge_id=e.item_id AND m.variant_id=%s
            WHERE e.release_id=%s AND e.kind='edge'
              AND (e.snapshot->>'thickness')::numeric=%s AND (e.snapshot->>'width')::numeric>=%s
              AND ((%s='' AND m.edge_id IS NOT NULL) OR e.snapshot->>'article'=%s)
            ORDER BY coalesce(e.snapshot->>'article'=%s,false) DESC,(e.snapshot->>'thickness')::numeric=%s DESC,
                m.version DESC NULLS LAST,e.item_id LIMIT 1""",
            (variant,release,tape,minimum,article,article,article,tape)).fetchone()
        if mapped:
            return released(conn,release,mapped['item_id'],'edge')
        if article:
            raise ValueError(f'Кромка {article} отсутствует в каталоге для выбранной толщины.')
        minimum=22 if minimum<=18 else 42 if minimum<=36 else None
        if selected:=bazis_rates.matching_edge(material,bazis_edges,thickness=tape,min_width=minimum):
            return released(conn,release,selected['edge_id'],'edge')
        return colour_edge(material,route,release,None,selected_tape=tape)

    @lru_cache(maxsize=None)
    def standard_worktop(thickness):
        matches = conn.execute("""SELECT item_id FROM mf_catalogue_items
            WHERE release_id=%s AND kind='material' AND (snapshot->>'thickness')::numeric=%s
              AND ((snapshot->>'family'='countertop' AND snapshot->>'decor'=%s
                    AND snapshot->>'length'='4100' AND snapshot->>'width'='600')
                OR (NOT(snapshot ? 'bazis_id') AND snapshot->>'article'=%s))
            ORDER BY (snapshot ? 'bazis_id') DESC LIMIT 2""",
            (release,thickness,WORKTOP['article'],WORKTOP['article'])).fetchall()
        return matches[0]['item_id'] if len(matches)==1 else None

    numbers = load_sales(conn,project['project_id'])['module_numbers'] if project.get('project_id') else None
    for part, item in positioned_panels(project['scene'],numbers,scene_order=True):
        note = item.get('production_note') or ''
        if part.get('glass') or part.get('materialName') == 'Стекло':
            warnings.add('Стекло мастерская согласует отдельно.')
            continue
        laminated = part.get('laminated', False)
        route = 'glued_18_18' if laminated else 'solid'
        thickness = _decimal(18 if laminated else part['thickness'])
        variant = part.get('variant')
        if part.get('role')=='counter' and variant in (None,WORKTOP_ID):
            variant = standard_worktop(thickness) if variant else None
            if not variant:
                warnings.add('Столешницу без точного формата заготовки мастерская согласует отдельно.')
                continue
        if not variant and part.get('id') and (part.get('role')=='drawer' or part.get('materialName')):
            variant = kitchen_estimate.board_panel(
                part, kitchen_estimate.SHARED, book, part.get('bodyVariant'))['body_variant_id']
        if variant == constructor_stock.WHITE_BACK and book.get('backReplacement'):
            variant = book['backReplacement']
        material = material_for(variant)
        name = part['name'][:200]
        if not material or dec(material['thickness']) != thickness:
            raise ValueError(f'Выберите материал {thickness.normalize():f} мм для детали «{name}» в 3D-проекте.')
        sides, review = panel_edges(part)
        cut_note = [GLUED_FINISHED_SIZES] if laminated else []
        if review:
            cut_note.append('Сверить кромку по 3D-проекту')
            warnings.add('На деталях с пометкой в файле мастерская сверит кромку по проекту.')
        if any(cut.get('key') == 'curveCut' for cut in part.get('cuts', ())):
            cut_note.append('Размер прямоугольной заготовки. Контур по 3D-проекту')
            warnings.add('Для фигурных деталей указаны прямоугольные заготовки. Контуры мастерская проверит отдельно.')
        grain, rotation = constructor_stock.orientation(material)
        edges = {}
        for side, edge in zip(('L1','L2','W1','W2'), sides['length']+sides['width']):
            if edge:
                edges[side] = {
                    'edge': edge_for(variant, _decimal(edge['thick']), edge.get('article') or '', route),
                    'clip': bool(edge.get('clip')),
                    'supply_source': 'company', 'state': 'confirmed',
                }
        setting = edging.settings_for(item, part)
        if not setting and kitchen_estimate.is_kitchen(item):
            setting = (project['scene'].get('kitchenParameters') or {}).get('edging')
        details.append(dict(detail_id=part_identity(part), bazis_position=part['mark'], name=name,
                            edge_adhesive=(setting or {}).get('adhesive', 'eva'),
                            comments=' · '.join([*cut_note, note])[:950].strip(' ·'),
                            length=str(_decimal(part['length'])), width=str(_decimal(part['width'])),
                            qty=part.get('qty',1), material=material, size_basis='finished',
                            supply_source='company', route=route, packaging=False,
                            grain=grain, rotation=rotation, edges=edges))
    if not details:
        raise ValueError('В сохранённом проекте нет деталей для распила.')
    if len(details)>1000 or sum(d['qty'] for d in details)>10000:
        raise ValueError('Разделите проект на несколько заказов для раскроя.')
    return details, sorted(warnings)
