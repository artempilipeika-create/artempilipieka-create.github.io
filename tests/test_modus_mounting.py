"""Validation of saved Modus handle installations and row defaults."""
import pytest
from pydantic import ValidationError

from backend.v2.constructor_presets import KitchenHardware


def preset(article, **install):
    return {"article": article, "edge": "top", "from": "center",
            "offset": 0, "inset": 50, "install": install}


def test_modus_installation_settings_round_trip():
    data = dict(
        lowerKB=dict(sku="KB 96", color="A25", light=True, feed="right"),
        tallKB=dict(sku="KB 81", color="A25", side="left"),
        upperHandle=preset("RT 600 A26", kind="pitch", pitch=384),
        penalLowerHandle=preset("RP 02 × 200 A25", kind="cut", length=345, end=22, step=250),
    )
    obj = KitchenHardware.model_validate(data)
    assert obj.model_dump(by_alias=True, exclude_none=True) == data
    assert "tallKB" not in KitchenHardware().model_dump()


@pytest.mark.parametrize("data", [
    {"upperHandle": preset("RT 600 A26", kind="pitch", pitch=64)},
    {"upperHandle": preset("RT 200 A26", kind="inner", offset=30, length=250)},
    {"upperHandle": preset("TW 06 A26", kind="inner", offset=0, length=120)},
    {"lowerHandle": preset("RP 02 × 200 A25", kind="cut", length=60, end=25, step=250)},
    {"lowerKB": dict(sku="KB 92", color="A25", light=True)},
    {"lowerKB": dict(sku="KB 96", color="A25", light=False, feed="right")},
])
def test_bad_modus_mounting_rejected(data):
    with pytest.raises(ValidationError):
        KitchenHardware.model_validate(data)
