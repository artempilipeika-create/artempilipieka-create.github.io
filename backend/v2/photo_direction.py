"""Visual styles for one image edit. The saved model always defines the product."""
import re

STYLES = ('catalog', 'lived_in', 'premium', 'evening')

LIGHT = {
    'catalog': ('Clean catalogue photograph. High-key diffused daylight, neutral whites, low contrast '
                'in the room and clear contact shadows. Do not add decor or loose objects. '),
    'lived_in': ('A real, quietly inhabited interior. Use window-side indirect daylight and a soft bounce from '
                 'the floor. Slightly asymmetrical everyday details and real textile or ceramic textures. '),
    'premium': ('Editorial architectural photograph. Sculpt surfaces with a broad directional key and gentle '
                'bounce, controlled highlights on brushed metal and glass, rich midtones and delicate shadow '
                'roll-off. Refined simplicity, no clutter or extra styling objects. '),
    'evening': ('Blue hour. Soft cool ambient fill from existing openings and a gentle warm room bounce. '
                'Keep white panels neutral and dark compartments legible. Only switch on luminaires and LED '
                'strips that actually exist in this project, at their specified colour temperature. If none '
                'exist, use indirect ambient illumination only. No added objects or glowing shelf edges. '),
}

SURFACES = ('Match the reference camera precisely: same crop, projection and subject silhouette. Keep every '
            'shelf, divider, handle, drawer joint, door, appliance and gap aligned to the source pixels. '
            'Keep the original finish on every face, including EGGER, BYSPAN or Ultradecor when specified. '
            'Follow the supplied texture scale and per-panel grain direction, including rotated grain. '
            'Matt surfaces diffuse highlights, satin has a soft sheen and gloss has defined reflections. '
            'Visible board edges retain their matching edge banding. Use fine contact shadows where panels '
            'meet, natural reflections and sharp joint lines. No invented lighting fixtures or people. '
            'Relight like an architectural photograph with a large soft side source, gentle indirect fill, '
            'contact under the base and a gradual falloff into recesses. Keep shadow detail readable. '
            'Show true-scale pores and narrow edge highlights only on the correct surfaces. No plastic '
            'sheen, outlines, smoothing, excessive sharpening or bloom. Keep the product in focus. '
            'Room skirting ends at the cabinet sides. It must never cross the cabinet back, drawer or '
            'inside an open bay. Preserve the actual furniture plinth and all joints. ')


def furniture_kind(scene):
    tags=set()
    for item in scene.get('items') or []:
        meta=item.get('assistant_carcass') or {}
        spec=meta.get('spec') or {}
        label=str(meta.get('name') or item.get('name') or '').lower()
        if spec.get('kitchenModel'):
            tags.add('kitchen')
        elif re.search(r'прихож|обувниц|вешалк|hallway|entryway',label):
            tags.add('hall')
        elif spec.get('dresser') or item.get('module_type')=='dresser' or re.search(r'комод|dresser',label):
            tags.add('dresser')
        elif item.get('module_type')=='wardrobe' or spec.get('recipe') in ('shelves','divided'):
            tags.add('wardrobe')
        elif item.get('module_type') in ('base_cabinet','wall_cabinet','tall_cabinet'):
            tags.add('kitchen')
    # A standalone dresser or a hall unit can itself have a wardrobe subassembly.
    if 'kitchen' not in tags:
        if 'hall' in tags:
            return 'hall'
        if 'dresser' in tags:
            return 'dresser'
    return next(iter(tags)) if len(tags)==1 else 'mixed'


def direction(scene,style,default):
    kind=furniture_kind(scene)
    if kind=='mixed':
        kind=default
    result=SURFACES+LIGHT[style]
    if style!='lived_in':
        return result
    options={
        'kitchen': ('On a visibly free section of the worktop only, stage at most three loose objects. '
                    'Choose a compact countertop coffee maker with one cup, or a ceramic bowl of fruit '
                    'and a cup. Keep away from the sink and hob. Never add fitted appliances or cover '
                    'worktop edges, hardware or controls. If there is no space leave it empty. '),
        'wardrobe': ('For a tidy dressing room, put a few folded cotton shirts or a linen box only on '
                     'visible empty shelves. Hang jackets or trousers only on existing visible rails. '
                     'One pair of shoes can sit on an open shoe shelf. Leave most compartments and all '
                     'shelf fronts clear. Keep closed doors closed. Do not add rails. For a bedroom '
                     'wardrobe keep any existing bedding or curtains soft and natural. '),
        'dresser': ('For this chest of drawers, a small ceramic vase or one leaning framed print may rest '
                    'on the empty top if there is clearance. Keep the top edges and drawer seams visible. '),
        'hall': ('For an entryway place one pair of shoes in an existing open shoe niche and one coat '
                 'on an existing hook. Only reflect actual room elements in an existing mirror. '),
        'mixed': ('Style each visible area sparingly. A cup on a free worktop, one folded shirt on a '
                  'shelf or a jacket on an existing rail. Never invent rails or change an opening. ')}
    return result+options.get(kind,options['mixed'])+(
        'Use true scale and gravity. Keep props away from all functional details. '
        'Do not add furniture, plants, windows, doorways, partitions or cabinet lighting. ')
