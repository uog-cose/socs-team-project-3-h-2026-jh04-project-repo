import pymecht as pmt
import pytest
from fastapi.testclient import TestClient

from app.catalog import EXPERIMENTS, MATERIALS, PRESETS
from app.main import app

client = TestClient(app)
EXPERIMENT_CLASSES = {
    "uniaxial": pmt.UniaxialExtension,
    "biaxial": pmt.PlanarBiaxialExtension,
    "tube": pmt.TubeInflation,
}


def get_catalog() -> dict:
    response = client.get("/catalog")
    assert response.status_code == 200
    return response.json()


def test_catalog_lists_every_material_experiment_and_preset():
    catalog = get_catalog()
    assert [material["type"] for material in catalog["materials"]] == list(MATERIALS)
    assert [experiment["type"] for experiment in catalog["experiments"]] == ["uniaxial", "biaxial", "tube"]
    assert len(catalog["presets"]) == len(PRESETS)


def test_catalog_uses_camel_case_like_the_frontend():
    catalog = get_catalog()
    assert "fiberBased" in catalog["materials"][0]
    assert {"inputMeasures", "outputMeasures", "fiberReferenceAxis"} <= catalog["experiments"][0].keys()


@pytest.mark.parametrize("model_type", list(MATERIALS))
def test_material_params_match_pymecht(model_type):
    material = next(m for m in get_catalog()["materials"] if m["type"] == model_type)
    expected = [key.removesuffix("_0") for key in pmt.MatModel(model_type).parameters]
    assert material["params"] == expected


def test_mooney_rivlin_and_hgo_use_pymecht_parameter_names():
    # The frontend mock used C10/C01 and k1/k2, which pyMechT doesn't recognise
    materials = {m["type"]: m for m in get_catalog()["materials"]}
    assert materials["mr"]["params"] == ["c1", "c2"]
    assert materials["hgo"]["params"] == ["k3", "k4"]


def test_only_fibre_models_are_marked_fibre_based():
    fiber_based = {m["type"] for m in get_catalog()["materials"] if m["fiberBased"]}
    assert fiber_based == {"goh", "hgo", "ls", "polyI4"}


@pytest.mark.parametrize("experiment", EXPERIMENTS, ids=lambda experiment: experiment.type)
def test_every_measure_combination_is_accepted_by_pymecht(experiment):
    for input_measure in experiment.input_measures:
        for output_measure in experiment.output_measures:
            EXPERIMENT_CLASSES[experiment.type](
                pmt.MatModel("nh"), disp_measure=input_measure.id, force_measure=output_measure.id
            )


def test_presets_only_use_catalog_materials():
    for preset in PRESETS:
        assert set(preset.components) <= set(MATERIALS)


@pytest.mark.parametrize("model_type", list(MATERIALS))
def test_every_material_can_be_simulated(model_type):
    fiber = {"mode": "symmetric", "angleDeg": 30} if pmt.MatModel(model_type).models[0].I4term else None
    config = {
        "material": {"components": [{"id": "c1", "type": model_type, "fiber": fiber}]},
        "experiment": {"type": "biaxial", "inputMeasure": "stretch", "outputMeasure": "cauchy"},
        "parameters": [],
        "protocol": {"control": "displacement", "axes": [{"start": 1, "end": 1.1, "points": 3}] * 2},
        "units": {"length": "mm", "force": "N", "stress": "kPa"},
    }
    response = client.post("/simulate", json={"config": config})
    assert response.status_code == 200, response.json()