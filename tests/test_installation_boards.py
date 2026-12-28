from copy import deepcopy
from io import BytesIO
from zipfile import ZipFile
from xml.etree import ElementTree

import pytest
from pydantic import ValidationError

from backend.v2.constructor_cutlist import item_panels,render
from backend.v2.kitchen_estimate import audit_parts
from backend.v2.three_d_api import FurnitureItem


def panel():
    return dict(item_id="test-rail", module_type="blank", name="Монтажная рейка",
                x=0, z=-1200, rotation=0, elevation_mm=80, width=900, height=60, depth=18,
                body_height=60, base_height=0, worktop_thickness=0, layout="doors", drawers=0,
                handles="handleless", base="wall", shelves=[], blank_length_mm=900, blank_width_mm=60,
                blank_thickness_mm=18, blank_axis="back", blank_edge_code="0000",
                blank_install={"kind":"rail","wall":"a"}, blank_site_trim={"length_mm":18,"width_mm":4})


def test_rail_preserves_installed_shape_and_orders_stock_dimensions():
    source=panel()
    original=deepcopy(source)
    model=FurnitureItem.model_validate(source)
    saved=model.model_dump(mode="json",exclude_none=True)
    assert source==original
    assert (model.width,model.height,model.depth)==(900,60,18)
    assert saved["blank_site_trim"]==source["blank_site_trim"]
    assert saved["blank_install"]==source["blank_install"]
    p,=item_panels(saved,{})
    assert (p["length"],p["width"])==(918,64)
    assert "Подрезать по месту" in p["productionNote"]
    assert "900 × 60" in p["productionNote"]
    assert "918 × 64" in p["productionNote"]
    assert "стены A" in p["productionNote"]
    priced,=audit_parts([saved],{"sheets":[]})
    assert priced["size"]==[918,64,18]


def test_original_board_roundtrip_without_new_fields():
    source=panel()
    del source["blank_install"],source["blank_site_trim"]
    saved=FurnitureItem.model_validate(source).model_dump(mode="json")
    assert "blank_site_trim" not in saved and "blank_install" not in saved
    board,=item_panels(saved,{})
    assert "productionNote" not in board and board["length"]==900 and board["width"]==60


def test_workshop_xlsx_marks_site_trimming_and_keeps_production_sizes_numeric():
    board=FurnitureItem.model_validate(panel()).model_dump(mode="json",exclude_none=True)
    with ZipFile(BytesIO(render("Тест",{"items":[board]},{}))) as workbook:
        sheet=ElementTree.fromstring(workbook.read("xl/worksheets/sheet1.xml"))
    cells={node.attrib["r"]:"".join(node.itertext()) for node in sheet.findall(".//{*}c")}
    notes=next(name for name,text in cells.items() if "Подрезать по месту" in text)
    assert "900 × 60" in cells[notes]
    assert float(cells["C"+notes[1:]])==918
    assert float(cells["D"+notes[1:]])==64


@pytest.mark.parametrize("change",[
    dict(blank_install={"kind":"unknown","wall":"b"}),
    dict(blank_install={"kind":"rail","wall":"e"}),
    dict(blank_site_trim={"length_mm":0,"width_mm":0}),
    dict(blank_site_trim={"length_mm":-5,"width_mm":10}),
    dict(blank_site_trim={"length_mm":5.5,"width_mm":10}),
    dict(blank_site_trim={"length_mm":1001,"width_mm":10}),
    dict(width=2990,blank_length_mm=2990),
    dict(depth=3,blank_thickness_mm=3),
])
def test_bad_allowances_wall_and_unsupported_materials_are_rejected(change):
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(dict(panel(),**change))


def test_allowance_changes_material_area_and_edge_meters_once_only():
    from backend.v2.wardrobe_estimate import calculate
    variant="71118e45-0ce3-534b-ad68-db1238304f18"
    board=dict(panel(),body_variant_id=variant,blank_edge_thickness_mm=.8,blank_edge_code="1100",
               blank_site_trim={"length_mm":100,"width_mm":40})
    del board["blank_install"]
    sheet=dict(variantIds=[variant],brand="SAMPLE",code="A",texture="B",thickness=18,price=100)
    edge=dict(brand="SAMPLE",code="A",texture="B",width=22,thickness=.8,price=3)
    ops={k:dict(name=k,unit=u,price=v) for k,u,v in [("edgeNormal","м",2),("pack","м²",1),("cut18","м",.75)]}
    rates=(dict(sheets=[sheet],edges=[edge],operations=ops,sheetFormats={variant:[2800,2070]}),{}, {})
    quote=calculate({"items":[board]},0,"2026-11-25",rates)
    assert sorted(row["qty"] for row in quote["groups"]["materials"]["rows"])==[.1,2.0]
    assert board["blank_length_mm"]==900 and board["blank_width_mm"]==60
