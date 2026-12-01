"""How the protocol's axis ranges become the input points sent to pyMechT."""

import numpy as np
import pytest

from app.errors import SimulationError
from app.schemas import Protocol, ProtocolAxis
from app.simulation import protocol_input
from tests.test_validation import BIAXIAL, make_config, simulate


def make_protocol(*axes: tuple[float, float, int]) -> Protocol:
    return Protocol(
        control="displacement",
        axes=[ProtocolAxis(start=start, end=end, points=points) for start, end, points in axes],
    )


def test_uniaxial_gives_evenly_spaced_points_in_one_column():
    inputs, messages = protocol_input(make_protocol((1.0, 1.2, 5)), ndim=1)

    assert inputs.shape == (5, 1)
    np.testing.assert_allclose(inputs[:, 0], [1.0, 1.05, 1.1, 1.15, 1.2])
    assert messages == []


def test_biaxial_gives_one_column_per_axis():
    inputs, messages = protocol_input(make_protocol((1.0, 1.2, 3), (1.0, 1.1, 3)), ndim=2)

    assert inputs.shape == (3, 2)
    np.testing.assert_allclose(inputs, [[1.0, 1.0], [1.1, 1.05], [1.2, 1.1]])
    assert messages == []


def test_ranges_can_go_down():
    inputs, _ = protocol_input(make_protocol((1.2, 1.0, 3)), ndim=1)

    np.testing.assert_allclose(inputs[:, 0], [1.2, 1.1, 1.0])


def test_biaxial_axes_with_different_point_counts_use_the_shorter_one_and_say_so():
    inputs, messages = protocol_input(make_protocol((1.0, 1.2, 5), (1.0, 1.1, 3)), ndim=2)

    assert inputs.shape == (3, 2)
    np.testing.assert_allclose(inputs[:, 0], [1.0, 1.05, 1.1])
    assert messages == ["The axes have different numbers of points, so the first 3 of each were used."]


@pytest.mark.parametrize(("axes", "ndim"), [(1, 2), (2, 1)])
def test_wrong_number_of_axes_is_an_error(axes, ndim):
    protocol = make_protocol(*[(1.0, 1.2, 3)] * axes)

    with pytest.raises(SimulationError, match=f"needs {ndim} protocol axis range"):
        protocol_input(protocol, ndim=ndim)


def test_biaxial_simulation_returns_two_input_and_output_columns():
    protocol = {"control": "displacement", "axes": [{"start": 1, "end": 1.2, "points": 4}] * 2}

    response = simulate(make_config(experiment=BIAXIAL, protocol=protocol))

    assert response.status_code == 200, response.json()
    body = response.json()
    assert [len(row) for row in body["input"]] == [2] * 4
    assert [len(row) for row in body["output"]] == [2] * 4
