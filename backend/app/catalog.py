"""The materials, experiments and presets the GUI can offer, checked against pyMechT."""

import pymecht as pmt

from app.schemas import Catalog, CatalogExperiment, CatalogMaterial, MaterialPreset, Measure

# Display names and equations per pyMechT model, using pyMechT's own parameter names.
# Parameter names and whether a model uses fibres are read from pyMechT in catalog_material().
MATERIALS = {
    "nh": ("Neo-Hookean", r"\Psi = \frac{\mu}{2}\left(I_1 - 3\right)"),
    "mr": ("Mooney–Rivlin", r"\Psi = c_1\left(I_1 - 3\right) + c_2\left(I_2 - 3\right)"),
    "yeoh": ("Yeoh", r"\Psi = \sum_{i=1}^{4} c_i \left(I_1 - 3\right)^i"),
    "expI1": ("Exponential in I₁ (Demiray)", r"\Psi = \frac{k_1}{2k_2}\left(e^{k_2 (I_1 - 3)} - 1\right)"),
    "goh": (
        "Gasser–Ogden–Holzapfel",
        r"\Psi = \frac{k_1}{2k_2}\left(e^{k_2 E^2} - 1\right),\quad E = k_3\left(I_1 - 3\right)"
        r" + \left(1 - 3k_3\right)\left(I_4 - 1\right)",
    ),
    "hgo": ("Holzapfel–Gasser–Ogden", r"\Psi = \frac{k_3}{2k_4}\left(e^{k_4 (I_4 - 1)^2} - 1\right)"),
    "ls": (
        "Lee–Sacks",
        r"\Psi = \frac{k_1}{2}\left[k_4 e^{k_2 (I_1 - 3)^2} + \left(1 - k_4\right) e^{k_3 (I_4 - 1)^2} - 1\right]",
    ),
    "polyI4": ("Polynomial in I₄", r"\Psi = \sum_{i=1}^{3} d_i \left(I_4 - 1\right)^i"),
}

STRETCH = Measure(id="stretch", label="Stretch", quantity="dimensionless")
STRAIN = Measure(id="strain", label="Strain", quantity="dimensionless")
DELTAL = Measure(id="deltal", label="Change in length", quantity="length")
LENGTH = Measure(id="length", label="Length", quantity="length")
CAUCHY = Measure(id="cauchy", label="Cauchy stress", quantity="stress")
PK1 = Measure(id="1pk", label="1st Piola–Kirchhoff stress", quantity="stress")
PK2 = Measure(id="2pk", label="2nd Piola–Kirchhoff stress", quantity="stress")
FORCE = Measure(id="force", label="Force", quantity="force")
TENSION = Measure(id="tension", label="Membrane tension", quantity="tension")
RADIUS = Measure(id="radius", label="Inner radius", quantity="length")
DELTAR = Measure(id="deltar", label="Change in radius", quantity="length")
AREA = Measure(id="area", label="Lumen area", quantity="area")
PRESSURE = Measure(id="pressure", label="Pressure", quantity="stress")

EXPERIMENTS = [
    CatalogExperiment(
        type="uniaxial",
        name="Uniaxial extension",
        description="A strip pulled along one axis.",
        axes=1,
        input_measures=[STRETCH, STRAIN, DELTAL, LENGTH],
        output_measures=[CAUCHY, PK1, PK2, FORCE],
        fiber_reference_axis="x",
    ),
    CatalogExperiment(
        type="biaxial",
        name="Planar biaxial extension",
        description="A thin sheet stretched along two perpendicular axes.",
        axes=2,
        input_measures=[STRETCH, STRAIN, DELTAL, LENGTH],
        output_measures=[CAUCHY, PK1, PK2, FORCE, TENSION],
        fiber_reference_axis="x",
    ),
    CatalogExperiment(
        type="tube",
        name="Tube inflation",
        description="A thick-walled tube inflated under internal pressure.",
        axes=1,
        input_measures=[RADIUS, STRETCH, DELTAR, AREA],
        output_measures=[PRESSURE, FORCE],
        fiber_reference_axis="circumferential",
    ),
]

PRESETS = [
    MaterialPreset(id="goh-nh", name="GOH + neo-Hookean", components=["goh", "nh"]),
    MaterialPreset(id="hgo-nh", name="HGO + neo-Hookean", components=["hgo", "nh"]),
    MaterialPreset(id="nh", name="Neo-Hookean", components=["nh"]),
]


def catalog_material(model_type: str) -> CatalogMaterial:
    """Builds one catalog entry, taking parameter names and fibre use from pyMechT itself."""
    name, equation = MATERIALS[model_type]
    material = pmt.MatModel(model_type)
    params = [key.removesuffix("_0") for key in material.parameters]
    return CatalogMaterial(
        type=model_type,
        name=name,
        equation=equation,
        params=params,
        fiber_based=material.models[0].I4term,
    )


def build_catalog() -> Catalog:
    return Catalog(
        materials=[catalog_material(model_type) for model_type in MATERIALS],
        experiments=EXPERIMENTS,
        presets=PRESETS,
    )