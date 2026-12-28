"""Only supported source-data declarations may add a light or a native fitting."""
import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign, ROD_CATALOGUE, WARDROBE_FITTINGS
from backend.v2.three_d_document import hardware_for
from backend.v2 import wardrobe_aks
from backend.v2.wardrobe_lighting_kit import project_lighting_kits, rod_light_runs

BASE = dict(recipe='shelves',width=1000,height=1900,depth=580,thickness=18,shelves=0,sections=1,
            sectionShelves=[0],back=True,elevation=0,shelfSetback=1,shelfGap=0,
            edgeThickness=1,edgePolicy='front',clearLayout=True)


def panels(spec):
    return [dict(module_type='blank', item_id='qa:'+key, assistant_carcass=dict(group_id='qa',spec=spec))
            for key in ['left','top','bottom']]


def test_upper_rod_load_only_with_catalogue_declaration(monkeypatch):
    rod = dict(id='upper-rod',section=0,level=0,offset=90,anchor='top',article='72536')
    spec = dict(BASE,surround=dict(upper=dict(height=540,divider=False,leaves=2,side='left',opening='swing',
                sharedSides=True,postOffsets=[500],rods=[rod],
                push=dict(article='70787',mount='auto',support='auto',heightMm=1050))))
    saved = CarcassDesign.model_validate(spec).model_dump()
    assert list(rod_light_runs(saved)) == []
    rod['circuit'] = 'g2'
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate(spec)
    product = ROD_CATALOGUE[rod['article']]
    monkeypatch.setitem(product, 'lightSystem', 'lira-1708')
    monkeypatch.setitem(product, 'lightAllowance', 10)
    spec['lightKit'] = dict(control='touch',circuits=dict(g2=dict(control='external')))
    saved = CarcassDesign.model_validate(spec).model_dump()
    [run] = list(rod_light_runs(saved))
    assert run['length'] == 462 and run['circuit'] == 'g2'
    [quote] = project_lighting_kits(panels(saved)).values()
    assert len(quote['lines']) == 1
    assert quote['groups'][0]['mode'] == 'external'
    assert 'Антресоль' in quote['lines'][0]['label']
    spec['surround']['upper']['postOffsets'] = [480]
    [run] = list(rod_light_runs(CarcassDesign.model_validate(spec).model_dump()))
    assert run['length'] == 442


def test_private_cards_and_stroke_are_not_manufacturing_inputs():
    key = next(k for k,p in WARDROBE_FITTINGS.items() if p['category']=='hangers' and p['mount']=='top')
    rod = dict(id='sample',variant=key,section=0,level=0,offset=0)
    old = CarcassDesign(**BASE,fittings=[rod]).model_dump()
    edited = CarcassDesign(**BASE,fittings=[dict(rod,travelMm=350)]).model_dump()
    assert edited['fittings'][0]['travelMm'] == 350
    assert [hardware_for(p) for p in panels(old)] == [hardware_for(p) for p in panels(edited)]
    for extra in [dict(variant='my-shoe-rack'),dict(fragment='local.fr3d'),dict(drilling='own'),
                  dict(source_file='unapproved.fr3d'),dict(travelMm=0),dict(travelMm=4000)]:
        with pytest.raises(ValidationError):
            CarcassDesign(**BASE,fittings=[dict(rod,**extra)])
    with pytest.raises(ValidationError):
        CarcassDesign(**BASE,personalFittings=[rod])


def test_installation_alias_requires_the_verified_holder_and_fragment(monkeypatch):
    rows = wardrobe_aks.WARDROBE_FITTINGS
    monkeypatch.setattr(wardrobe_aks, 'private_aks_sources', lambda *args: 'catalogue-ok')
    assert wardrobe_aks.private_fitting_sources(True) == 'catalogue-ok'
    short = rows['113750-side']
    other = rows['113674-side']
    monkeypatch.setitem(short, 'installation', dict(file=other['file'], sha=other['sha']))
    with pytest.raises(ValueError,match='монтажный фрагмент'):
        wardrobe_aks.private_fitting_sources(True)
    monkeypatch.setitem(short, 'installation', dict(file=other['file'], sha='0'*64))
    with pytest.raises(ValueError,match='монтажный фрагмент'):
        wardrobe_aks.private_fitting_sources(True)
