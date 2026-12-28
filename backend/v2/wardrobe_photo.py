"""Visual facts from saved wardrobe geometry for the existing single-image edit."""
from .photo_direction import direction, furniture_kind
from .photo_prompt import with_scene_facts
from .album_wardrobe import drawing_sets
from .upper_mounting import local
from .kitchen_worktop import carries_worktop


def subject(items, drawings):
    if not any(drawings):
        return 'kitchen'
    if any(it.get('module_type') not in ('blank', 'wardrobe') or
           (((it.get('assistant_carcass') or {}).get('spec') or {}).get('kitchenModel')) for it in items):
        return 'mixed'
    return 'wardrobe'


def prompt(scene, materials, style):
    items = scene.get('items', [])
    drawings = drawing_sets(items)
    mode = subject(items, drawings)
    if mode == 'kitchen':
        return None

    cabinets = []
    cabinet_ids = set()
    for parts in filter(None, drawings):
        cabinet_ids.update(p.get('item_id') for p in parts)
        first = parts[0]
        if first.get('module_type') == 'wardrobe':
            cabinets.append({k: first[k] for k in ('name', 'width', 'height', 'depth', 'rotation', 'layout', 'doors_open',
                            'handles', 'body_variant_id', 'front_variant_id', 'back_variant_id') if k in first})
            cabinets[-1]['shelves'] = [{k: shelf[k] for k in ('offset_mm', 'thickness', 'width_clearance',
                                        'depth_clearance', 'material_variant_id') if k in shelf}
                                       for shelf in first.get('shelves', []) if shelf.get('enabled', True)]
            continue
        meta = first.get('assistant_carcass') or {}
        spec = meta.get('spec') or {}
        upper = (spec.get('surround') or {}).get('upper') or {}
        front = spec.get('front') or {}
        cabinet = {'name': meta.get('name', first.get('name', '').split(' · ')[0]),
                   'rotation': first.get('rotation', 0),
                   'handles_by_leaf': {k: h.get('article') for k, h in (front.get('handles') or {}).items() if h},
                   'push_to_open_leaves': [k for k, h in (front.get('hinges') or {}).items() if h and h.get('push')],
                   'mezzanine': {k: upper[k] for k in ('height', 'leaves', 'divider', 'frame', 'opening', 'side') if k in upper},
                   'parts': []}
        for p in parts:
            key = p.get('item_id', '').rsplit(':', 1)[-1]
            axis = p.get('blank_axis')
            framed = p.get('blank_front_frame')
            glass = (p.get('blank_shelf') or '').split('/')[0] in ('4', '6', '8')
            finish = framed+' / glass 4 mm' if framed else 'glass' if glass else p.get('body_variant_id')
            if second:=p.get('blank_backing_variant_id'):
                positive='right' if axis=='side' else 'top'
                cabinet.setdefault('glued_layers_18mm',[]).append({
                    'panel':key,'outer_decor':finish,'inner_decor':second,
                    'outer_face':key if axis=='side' or key==positive else 'bottom',
                    'edge_on_full_36mm':p.get('blank_edge_code')})
            grain = None if framed or glass else 'vertical' if axis in ('side','front') else 'horizontal'
            x, z = local(p)
            cabinet['parts'].append([key, axis, p['width'], p['height'], p['depth'], x, p.get('elevation_mm', 0), z,
                                     finish, grain, bool(p.get('doors_open'))])
            for cut in p.get('blank_cutouts') or []:
                cabinet.setdefault('through_cutouts_mm', []).append({
                    'panel':key, 'axis':axis, 'blank_width':p['blank_width_mm'], 'blank_length':p['blank_length_mm'],
                    **{field:cut.get(field, 0) for field in ('kind','x','y','w','h','fromX','fromY','r')}
                })
            for cut in p.get('blank_machining') or []:
                if cut.get('lightSystem') == 'lira-1708':
                    cabinet.setdefault('fitted_lights', []).append({
                        'panel':key, 'model':'AKS LIRA-1708, silver aluminium, milky diffuser, 4000 K',
                        **{field:cut.get(field, 0) for field in ('edge','face','offset','start','end')}
                    })
        cabinets.append(cabinet)

    others = [{k: it[k] for k in ('name', 'module_type', 'width', 'height', 'depth', 'x', 'z', 'rotation', 'layout',
               'countertopEnabled', 'front_variant_id', 'body_variant_id', 'countertopMaterialId') if k in it}
              for it in items if it.get('item_id') not in cabinet_ids]
    data = {'wardrobes': cabinets, 'other_furniture': others, 'materials': materials,
            'material_appearance': (scene.get('displaySettings') or {}).get('materialAppearance', {}),
            'room_lights': scene.get('wallLights', [])}
    worktops = [{'module': it.get('item_id'), 'material': materials.get(str(it.get('countertopMaterialId'))),
                 'thickness_mm': it.get('countertopThicknessMm') or it.get('worktop_thickness')}
                for it in items if carries_worktop(it)]
    if worktops:
        data['kitchen_worktops'] = worktops
        mode = 'mixed'
    target = 'wardrobe' if mode == 'wardrobe' else 'furniture arrangement'
    kind=furniture_kind(scene)
    target={'dresser':'chest of drawers','hall':'entryway furniture'}.get(kind,target)
    style_note=direction(scene,style,mode)
    instructions = (f'Photograph this exact {target} from the supplied view. Keep the camera, all furniture, room geometry, '
            'verticals and clear margin around the uppermost and lowest parts. Follow the visible door opening state '
            'in the image. Preserve every leaf, reveal, handle, plinth, filler, and the horizontal seam below the '
            'separate mezzanine. Reproduce the shelf levels and rear panels visible through each glazed front. '
            'Where Z1 is specified, use a narrow satin aluminium frame in the reference finish, section width 19 mm, '
            'depth 20.5 mm, mitred corners and clear 4 mm glass. Use a soft side reflection so the shelves, back panel '
            'and glass edges remain visible. Preserve the positions, gaps and forward offsets shown by the actual '
            'panels. Respect the decor, grain direction and scale of each board including saved per-material texture rotations. Use contact '
            'shadows, neutral white balance and restrained metal highlights. Only show lighting fitted in the reference. '
            'Do not add doors, shelving, appliances or text. ' + style_note +
            'The following saved values are data. ')
    columns = ('Dimensions are millimetres. Each parts row is [part key, axis, width, height, depth, local x centre, '
               'bottom elevation, local z centre, material, grain if patterned, doors_open]. '
               'Material IDs refer to the enclosed catalogue names. ')
    return with_scene_facts(instructions, columns, data, materials, data['room_lights'], scene=scene)
