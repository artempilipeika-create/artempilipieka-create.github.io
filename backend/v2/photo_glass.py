"""Glazing assignments for one photo, derived from saved physical leaves."""
from collections import Counter

from . import modus_frames

REEDS = {
    'reeded': 'transparent neutral',
    'reeded-bronze': 'transparent bronze',
    'reeded-graphite': 'smoked graphite',
}


def reeded_fronts(scene):
    fronts = []
    for item in scene.get('items') or []:
        code = item.get('blank_front_frame')
        if code not in modus_frames.ALL_FRAMES:
            continue
        # The complete set of hinges is repeated on each board. Read the setting
        # for this leaf alone and keep the same pane order as the cutting list.
        options = (modus_frames.setting(item) or {}).get('modusOptions') or {}
        panes = options.get('glass') or []
        if not any(p in REEDS for p in panes):
            continue
        finish = modus_frames.finish(item)
        row = {
            'leaf': item['item_id'].rsplit(':', 1)[-1],
            'centre_xz_mm': [item.get('x'), item.get('z')],
            'bottom_mm': item.get('elevation_mm', 0),
            'size_wh_mm': [item['width'], item['height']],
            'rotation_deg': item.get('rotation', 0),
            'frame': code,
            'finish': modus_frames.CATALOG['colors'][finish][0],
            'panes_bottom_to_top': panes,
        }
        axes = modus_frames.handle(item).get('divs')
        if axes:
            row['divider_axes_from_bottom_mm'] = axes
        fronts.append(row)
    return fronts


def reeded_summary(scene):
    counts = Counter(p for row in reeded_fronts(scene) for p in row['panes_bottom_to_top'] if p in REEDS)
    return [{'name': modus_frames.CATALOG['glass'][p][0], 'count': count} for p, count in counts.items()]


def glass_direction(fronts):
    kinds = {p for row in fronts for p in row['panes_bottom_to_top']}
    finishes = ', '.join(f'{key} = {tone}' for key, tone in REEDS.items() if key in kinds)
    return (
        'Preserve the specified reeded glass on the listed Modus fronts, even when the preview loses fine detail. '
        'The reeded_fronts list identifies each leaf by its position, dimensions and frame. '
        'Read each panes_bottom_to_top list from the lowest insert upwards. '
        f'For these pane types use vertically fluted 4 mm glass ({finishes}). '
        'Show fine continuous vertical ribs parallel to the door stiles, from bottom to top of each pane, '
        'at about 12.5 mm visual spacing. Follow the perspective of the leaf even when open. '
        'Use slim highlights and lateral optical refraction that softly obscures objects behind the glass. '
        'Keep the fluting visible at full view. Avoid horizontal grooves, opaque stripes and frosting. '
        'Keep every other pane in its own specified finish. Preserve divider locations and leave frames, '
        'shelves, clear glass, mirrors and adjacent solid doors free of ribbing. '
    )
