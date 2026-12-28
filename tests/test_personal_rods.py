"""Only supported openings and measured lengths may be saved or priced."""
import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign, ROD_CATALOGUE, LIGHTING
from backend.v2.wardrobe_estimate import rod_lengths
from backend.v2.wardrobe_lighting_kit import rod_light_runs


def design():
    zone=dict(kind='shelves',section=0,level=0,columns=[{'gaps':[None]} for _ in range(4)],
              postRanges=[dict(top=600,above=1),dict(top=1300,bottom=202),dict(top=900)])
    return dict(recipe='shelves',width=1300,height=2100,depth=600,thickness=18,shelves=0,sections=1,
                sectionShelves=[0],shelfSetback=1,shelfGap=0,edgeThickness=1,edgePolicy='front',
                clearLayout=True,back=True,elevation=0,nicheSplits=[zone])


def test_stepped_rail_physical_length_and_electrics(monkeypatch):
    rod = dict(section=0,level=0,id='tube',article='22109',anchor='top',offset=100,
               column=0,opening=0,bridge='top')
    spec = CarcassDesign(**design(), rods=[rod]).model_dump(mode='json',exclude_none=True)
    assert spec['rods'][0] == rod
    # 1210 free across four columns, 303 mm in each of the first two, plus the 18 mm short post.
    cut = 624 - ROD_CATALOGUE['22109']['cutAllowance']
    assert list(rod_lengths(spec))[0][1] == cut
    assert not list(rod_light_runs(spec))
    monkeypatch.setitem(ROD_CATALOGUE['22109'],'lightSystem',next(iter(LIGHTING)))
    assert list(rod_light_runs(spec))[0]['length'] == cut
    for changes in [dict(column=3),dict(opening=2),dict(offset=500),dict(bridge='bottom')]:
        with pytest.raises(ValidationError):
            CarcassDesign(**design(), rods=[rod | changes])


def test_fame_height_checked_against_short_support():
    fit=dict(section=0,level=0,id='f',variant='113750-side',offset=100,column=0,opening=0)
    CarcassDesign(**design(), fittings=[fit])
    with pytest.raises(ValidationError):
        CarcassDesign(**design(), fittings=[dict(fit,offset=700)])
    top=dict(fit,variant='113750-top',offset=0,bridge='top',opening=1)
    CarcassDesign(**design(), fittings=[top])
    with pytest.raises(ValidationError):
        CarcassDesign(**design(), fittings=[dict(top,opening=2)])


def test_nested_rods_width_for_estimate_lighting_and_hardware(monkeypatch):
    def col(count=0):
        return dict(gaps=[None]*(count+1))

    zone=dict(kind='shelves',section=0,level=0,columns=[col(),col()],branches=[
        dict(id=0,column=0,opening=0,columns=[col(1),col()],fixing='cam_dowel'),
        dict(id=1,parent=0,column=0,opening=1,columns=[col(),col()],fixing='cam_dowel')])
    fields=dict(design(),width=2000,nicheSplits=[zone])
    rod=dict(section=0,level=0,id='tube',article='22109',anchor='top',offset=100,
             column=0,opening=0,nested=102)
    top=dict(section=0,level=0,id='f',variant='113750-top',offset=0,column=0,opening=0,nested=100)
    spec=CarcassDesign(**fields,rods=[rod],fittings=[top]).model_dump(mode='json',exclude_none=True)
    assert spec['rods'][0] == rod
    expected=230-ROD_CATALOGUE['22109']['cutAllowance']
    assert list(rod_lengths(spec))[0][1] == expected
    monkeypatch.setitem(ROD_CATALOGUE['22109'],'lightSystem',next(iter(LIGHTING)))
    assert list(rod_light_runs(spec))[0]['length']==expected
    for broken in [dict(nested=None),dict(nested=100,opening=1),dict(nested=112),
                   dict(column=1),dict(bridge='top')]:
        for key,part in [('rods',rod),('fittings',top)]:
            with pytest.raises(ValidationError):
                CarcassDesign(**fields,**{key:[dict(part,**broken)]})
