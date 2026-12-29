import copy
import json

from backend.v2.photo_prompt import PROMPT_LIMIT
from backend.v2.wardrobe_photo import prompt


def project():
    group = dict(group_id="cab", name="Шкаф 01", spec={"recipe": "divided"})
    items = []
    for key, axis, system, face, edge in [
        ("left", "side", "aq-4x8", 0, "x1"),
        ("shelf-0-0", "horizontal", "lira-17.5x6.5", 0, "x1"),
        ("right", "side", "lira-1708", 1, "x0")
    ]:
        items.append(dict(item_id="cab:"+key, name=key, module_type="blank", assistant_carcass=group,
                          x=0, z=0, width=18 if axis == "side" else 600, depth=500, body_variant_id="oak",
                          height=2150 if axis == "side" else 18, elevation_mm=80, rotation=90, blank_axis=axis,
                          blank_grain={"axis": "width"}, blank_length_mm=2150 if axis == "side" else 600,
                          blank_machining=[dict(lightSystem=system, offset=50, start=10, end=20, face=face,
                                                edge=edge), dict(kind="groove", offset=30)]))
    return {"items": items}


def test_fitted_lights_preserve_each_circuit_in_compact_and_full_prompts():
    scene = project()
    before = copy.deepcopy(scene)
    for materials in [{"oak":"H1180"}, {"oak":"H1180", "long":"Я"*PROMPT_LIMIT}]:
        text = prompt(scene, materials, 'evening')
        assert len(text.encode()) <= PROMPT_LIMIT
        assert "Room skirting ends" in text
        data = json.loads(text[text.index('{'):])
        left, shelf, right = data["fitted_lights"]
        assert "AQ LED-LINE" in left["model"] and left["shines"] == "right" and left["length_mm"] == 2120
        assert "1707" in shelf["model"] and shelf["shines"] == "down" and shelf["length_mm"] == 570
        assert "1708" in right["model"] and right["shines"] == "left" and right["from_edge"] == "rear"
        assert left["inset_mm"] == 50 and shelf["rotation_deg"] == 90
        if "wardrobes" in data:
            assert data['wardrobes'][0]['parts'][0][9] == 'depth'
    assert scene == before


def test_do_not_light_plain_grooves_or_invent_fixtures():
    scene = project()
    for item in scene['items']:
        item['blank_machining'].pop(0)
    text = prompt(scene, {}, 'premium')
    assert 'fitted_lights' not in text and 'LIRA-' not in text and 'AQ LED' not in text


def test_back_panel_profile_uses_top_for_x0_and_faces_the_room():
    from backend.v2.photo_prompt import fitted_lights
    scene = project()
    back = scene['items'][-1]
    back['blank_axis'] = 'back'
    light = list(fitted_lights(scene))[-1]
    assert light['from_edge'] == 'top' and light['shines'] == 'front'
