"""Check the real planner serializer against validation and the production bill."""
import json
import subprocess
from copy import deepcopy
from pathlib import Path

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import UpperKB
from backend.v2.modus_kitchen import linked
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import calculate


@pytest.fixture(scope="module")
def projects():
    script = """
        import {sample} from './upper-kb-sample.mjs';
        const scenes={};
        for(const sku of ['KB 93','KB 94','KB 97']){
          for(const mode of ['bottom','false'])scenes[sku+mode]=sample(sku,mode).scene;
        }
        process.stdout.write(JSON.stringify(scenes));
    """
    raw = subprocess.check_output(
        ["node", "--input-type=module", "-e", script],
        cwd=Path(__file__).parent / "webgl", timeout=30,
    )
    return json.loads(raw)


@pytest.mark.parametrize("sku,channels,run", [
    ("KB 93", 0, 1.128), ("KB 94", 2, 1.136), ("KB 97", 1, 1.128),
])
@pytest.mark.parametrize("mount", ["bottom", "false"])
def test_profile_bill_matches_installed_length(projects, sku, channels, run, mount):
    scene = Scene.model_validate(projects[sku + mount])
    assert Scene.model_validate_json(scene.model_dump_json()) == scene
    bill = calculate(scene.model_dump(mode="json", exclude_none=True), include_module_breakdown=True)
    lengths = {r["name"]: r["qty"] for group in bill["groups"].values() for r in group["rows"]}
    expected = 1.2 if mount == "false" else run
    assert lengths[f"Modus · {sku} A25"] == pytest.approx(expected)
    assert lengths[f"Modus · {sku} · паз в дне"] == pytest.approx(expected)
    assert lengths.get("Modus · Лента LED 8 мм", 0) == pytest.approx(expected * channels)


def test_dont_mill_the_same_bottom_twice_or_accept_a_mismatched_depth(projects):
    raw = deepcopy(projects["KB 94bottom"])
    bottom = next(p for p in raw["items"] if p["item_id"].endswith(":bottom"))
    with pytest.raises(ValueError, match="уже задан"):
        linked({"host": bottom["item_id"], "sku": "KB 94"}, bottom)
    bottom["blank_width_mm"] += .5
    with pytest.raises(ValidationError, match="вычет профиля KB"):
        Scene.model_validate(raw)


@pytest.mark.parametrize("sku,color,light", [
    ("KB 93", "A25", True), ("KB 97", "A16", False), ("KB 94", "A56", False),
])
def test_unavailable_finish_or_channel(sku, color, light):
    with pytest.raises(ValidationError):
        UpperKB(sku=sku, color=color, light=light, mount="bottom")
