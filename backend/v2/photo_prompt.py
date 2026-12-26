"""Keep render instructions and saved-project data within one image request."""
import json

from .photo_glass import glass_direction, reeded_fronts

PROMPT_LIMIT = 31_000


def compact_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'))


def byte_length(text):
    return len(text.encode('utf-8'))


def with_scene_facts(instructions, columns, facts, materials, lights, *, scene):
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
    size = byte_length(prefix + compact_json(compact))
    for label in dict.fromkeys(materials.values()):
        extra = byte_length(compact_json(label)) + bool(compact['finishes'])
        if size + extra <= PROMPT_LIMIT:
            compact['finishes'].append(label)
            size += extra
    return prefix + compact_json(compact)
