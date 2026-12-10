"""Keep render instructions and saved-project data within one image request."""
import json

PROMPT_LIMIT = 31_000


def compact_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':'))


def byte_length(text):
    return len(text.encode('utf-8'))


def with_scene_facts(instructions, columns, facts, materials, lights):
    full = instructions + columns + compact_json(facts)
    if byte_length(full) <= PROMPT_LIMIT:
        return full

    # The complete view retains every cabinet and the placement of its finish.
    prefix = (instructions + 'Use the complete reference image for every position and surface assignment. '
              'Supplemental data are the project finishes and fitted wall lights. ')
    compact = {'wall_lights': lights, 'finishes': []}
    if byte_length(prefix + compact_json(compact)) > PROMPT_LIMIT:
        compact['wall_lights'] = 'as visible in the reference'
    size = byte_length(prefix + compact_json(compact))
    for label in dict.fromkeys(materials.values()):
        extra = byte_length(compact_json(label)) + bool(compact['finishes'])
        if size + extra <= PROMPT_LIMIT:
            compact['finishes'].append(label)
            size += extra
    return prefix + compact_json(compact)
