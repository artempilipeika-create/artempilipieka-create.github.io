import pytest
from pydantic import ValidationError
from backend.v2.three_d_api import Scene


def test_project_hardware_brands_roundtrip():
    brands = {'hinges': 'BOYARD', 'drawers': 'Blum', 'glass': 'Italiana Ferramenta'}
    assert Scene.model_validate({'hardwareBrands': brands}).model_dump()['hardwareBrands'] == brands
    assert 'hardwareBrands' not in Scene.model_validate({}).model_dump()
    for invalid in [{'hinges': 'unknown'}, {'drawers': 'Grass'}, {'glass': 'Blum'}, {'other': 'test'}]:
        with pytest.raises(ValidationError):
            Scene.model_validate({'hardwareBrands': invalid})
