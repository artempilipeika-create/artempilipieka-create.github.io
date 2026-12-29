"""Keep render instructions and saved-project data within one image request."""
import json

from .photo_glass import glass_direction, reeded_fronts

PROMPT_LIMIT = 31_000

STRIPS = {
    'aq-4x8': 'AQ LED-LINE 4 mm, neutral white',
    'lira-17.5x6.5': 'AKS LIRA-1707, black, diffuser, 4000 K',
    'lira-1708': 'AKS LIRA-1708, silver aluminium, milky diffuser, 4000 K',
}


def fitted_lights(scene):
    """Describe only installed runs. Coordinates follow lightPlacement in the editor."""
    for item in scene.get('items') or []:
        for cut in item.get('blank_machining') or []:
            model = STRIPS.get(cut.get('lightSystem'))
            if not model:
                continue
            axis = item.get('blank_axis')
            face = cut.get('face', 0)
            directions = {'side': ('right', 'left'), 'back': ('back', 'front')}
            start, end = cut.get('start') or 0, cut.get('end') or 0
            panel_length = item.get('blank_length_mm') or (item.get('height') if axis == 'side' else item.get('width'))
            record = {
                'cabinet': (item.get('assistant_carcass') or {}).get('name') or item.get('name'),
                'panel': item.get('item_id', '').rsplit(':', 1)[-1],
                'center_xz_mm': [item.get('x'), item.get('z')], 'bottom_mm': item.get('elevation_mm', 0),
                'rotation_deg': item.get('rotation', 0), 'model': model,
                'run': 'vertical' if axis == 'side' else 'horizontal',
                'shines': directions.get(axis, ('down', 'up'))[int(bool(face))],
                'from_edge': (('top' if cut.get('edge') == 'x0' else 'bottom') if axis == 'back'
                              else ('rear' if cut.get('edge') == 'x0' else 'front')),
                'inset_mm': cut.get('offset', 0), 'start_mm': start, 'end_inset_mm': end,
            }
            if panel_length:
                record['length_mm'] = panel_length - start - end
            yield record


def compact_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'))


def byte_length(text):
    return len(text.encode('utf-8'))


def with_scene_facts(instructions, columns, facts, materials, lights, *, scene):
    runs = list(fitted_lights(scene))
    if runs:
        instructions = (
            'Reproduce only the listed recessed linear lights and their visible effects. Use cabinet-local '
            'directions, starts measured from bottom or left. Each diffuser is continuous, narrow, flush '
            'and stops at its actual endpoints. Let light graze the wood and bounce gently inside its own '
            'bay. A light concealed under a shelf illuminates the niche below. Respect occlusion, including '
            'closed doors. No leaking through dividers, invented symmetry, dots or blown halos. ' + instructions)
        facts = {**facts, 'fitted_lights': runs}
    glass = reeded_fronts(scene)
    if glass:
        instructions = glass_direction(glass) + instructions
        facts = {**facts, 'reeded_fronts': glass}
    full = instructions + columns + compact_json(facts)
    if byte_length(full) <= PROMPT_LIMIT:
        return full

    # The complete view retains every cabinet and the placement of its finish.
    prefix = (instructions + 'Use the complete reference image for every position and surface assignment. '
              'Supplemental data are the project finishes and fitted wall lights. ')
    compact = {'wall_lights': lights, 'finishes': []}
    if glass:
        # A thin rib can disappear in the downscaled input image. Retain the
        # pane assignments even when the full bill of parts cannot fit.
        compact['reeded_fronts'] = glass
    if byte_length(prefix + compact_json(compact)) > PROMPT_LIMIT:
        compact['wall_lights'] = 'as visible in the reference'
    if glass and byte_length(prefix + compact_json(compact)) > PROMPT_LIMIT:
        compact['reeded_fronts'] = []
        compact['additional_fronts'] = 'follow the visible glass in the reference'
        size = byte_length(prefix + compact_json(compact))
        for row in glass:
            brief = {k: row[k] for k in ('leaf','centre_xz_mm','bottom_mm','panes_bottom_to_top')}
            size += byte_length(compact_json(brief)) + bool(compact['reeded_fronts'])
            if size > PROMPT_LIMIT:
                break
            compact['reeded_fronts'].append(brief)
    if runs:
        # Preserve panel-specific locations when the full part list exceeds
        # the request budget. Leave room for finishes and the glass schedule.
        compact['fitted_lights'] = []
        size = byte_length(prefix + compact_json(compact))
        for run in runs:
            extra = byte_length(compact_json(run)) + 1
            if size + extra > PROMPT_LIMIT - 1600:
                break
            compact['fitted_lights'].append(run)
            size += extra
        if not compact['fitted_lights']:
            del compact['fitted_lights']
        if len(compact.get('fitted_lights', ())) < len(runs):
            fallback = {**compact, 'other_strips': 'follow visible lighting in the reference'}
            if byte_length(prefix + compact_json(fallback)) <= PROMPT_LIMIT:
                compact = fallback
    size = byte_length(prefix + compact_json(compact))
    for label in dict.fromkeys(materials.values()):
        extra = byte_length(compact_json(label)) + bool(compact['finishes'])
        if size + extra <= PROMPT_LIMIT:
            compact['finishes'].append(label)
            size += extra
    return prefix + compact_json(compact)
