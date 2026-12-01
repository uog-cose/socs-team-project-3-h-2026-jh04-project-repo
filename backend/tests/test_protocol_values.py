"""Protocol points given explicitly, e.g. imported from a CSV, instead of axis ranges (#19)."""

import pytest

from app.schemas import MAX_POINTS
from tests.test_validation import AXIS, BIAXIAL, assert_invalid, make_config, simulate


def protocol(values, axes=1):
    return {"control": "displacement", "axes": [AXIS] * axes, "initialGuess": None, "values": values}


def test_values_are_used_instead_of_the_axis_range():
    response = simulate(make_config(protocol=protocol([[1.0], [1.05], [1.3], [1.1]])))

    assert response.status_code == 200, response.json()
    assert response.json()["input"] == [[1.0], [1.05], [1.3], [1.1]]
    assert len(response.json()["output"]) == 4


def test_biaxial_values_use_both_columns():
    values = [[1.0, 1.0], [1.1, 1.05], [1.2, 1.1]]

    response = simulate(make_config(experiment=BIAXIAL, protocol=protocol(values, axes=2)))

    assert response.status_code == 200, response.json()
    assert response.json()["input"] == values


def test_biaxial_needs_two_values_per_point():
    response = simulate(make_config(experiment=BIAXIAL, protocol=protocol([[1.0], [1.1]], axes=2)))

    assert_invalid(response, "config: Each protocol point needs 2 value(s), one per axis, but point 1 has 1")


def test_null_values_fall_back_to_the_axis_range():
    response = simulate(make_config(protocol=protocol(None)))

    assert response.status_code == 200
    assert len(response.json()["input"]) == AXIS["points"]


@pytest.mark.parametrize("count", [1, MAX_POINTS + 1])
def test_number_of_values_is_limited(count):
    response = simulate(make_config(protocol=protocol([[1.0]] * count)))

    assert response.status_code == 422
    assert "config.protocol.values" in response.json()["detail"]
