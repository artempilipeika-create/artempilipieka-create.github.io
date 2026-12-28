from copy import deepcopy

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import WardrobeSurround
from backend.v2.three_d_document import _panel_hardware


def hardware(key, settings):
    return _panel_hardware({
        "module_type": "blank", "item_id": "cab:"+key, "width": 900, "height": 1200,
        "assistant_carcass": {"group_id": "cab", "spec": {"surround": settings}},
    })


def test_trim_review_requires_explicit_quantities_and_counts_each_run_once():
    left = dict(kind="filler", width=90, bottom=0, heightMode="assembly",
                lap="return", fixing=dict(kind="bracket", count=4))
    settings = WardrobeSurround(left=left).model_dump()
    rows, warning = hardware("trim-left-face", settings)
    assert rows == [dict(name="Уголок для фальшпланки", qty=4, article="", unit="pcs")]
    assert "вручную" in warning
    for part in ("trim-left-2-face", "trim-left-return", "trim-left-2-return"):
        assert not hardware(part, settings)[0]
    no_quantities = deepcopy(settings)
    no_quantities["left"].pop("fixing")
    rows, warning = hardware("trim-left-face", no_quantities)
    assert not rows and "уточнить" in warning


def test_strips_and_ceiling_have_separate_mounts():
    a = WardrobeSurround(
        lower=dict(height=80, fixing=dict(kind="bracket", count=3)),
        cap=dict(shape="angle", fit="body", height=80, depth=100, inset=20, stripHeight=80,
                 fixing=dict(kind="confirmat", count=5),
                 stripSettings=dict(finish="front", fixing=dict(kind="dowel", count=6))),
    ).model_dump()
    for part, count in (("trim-lower-decor", 3), ("trim-cap-board-0-vertical", 5),
                        ("trim-cap-strip-top", 6)):
        rows, _ = hardware(part, a)
        assert [row["qty"] for row in rows] == [count]
    assert not hardware("trim-cap-board-0-flat", a)[0]
    assert not hardware("trim-cap-board-1-vertical", a)[0]


def test_impossible_or_ambiguous_connections_do_not_enter_the_project():
    with pytest.raises(ValidationError):
        WardrobeSurround(left=dict(kind="filler", width=45, bottom=0, heightMode="assembly", lap="return"))
    with pytest.raises(ValidationError):
        WardrobeSurround(cap=dict(shape="strip", height=100, fit="body", depth=100))
    with pytest.raises(ValidationError):
        WardrobeSurround(cap=dict(height=100, fixing=dict(kind="confirmat", count=3)))
    with pytest.raises(ValidationError):
        WardrobeSurround(lower=dict(height=80, fixing=dict(kind="manual", count=4)))
    with pytest.raises(ValidationError):
        WardrobeSurround(lower=dict(height=80, fixing=dict(kind="screw", count=0)))
