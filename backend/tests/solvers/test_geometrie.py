# SPDX-License-Identifier: AGPL-3.0-or-later

import math

from models.geometrie import (
    TriangleConstructionConfig,
    QuadrilateralConstructionConfig,
    GeometrieConfig,
    TriangleElementConfig,
    OthersConfig,
)
from generators.geometrie import solve_triangle, solve_quadrilateral, generate_geometrie_latex


def test_solve_triangle_sss_valid():
    cfg = TriangleConstructionConfig(mode="SSS", a=3.0, b=4.0, c=5.0)
    res, err = solve_triangle(cfg)
    assert err is None
    assert res is not None
    # 3-4-5 is a right triangle
    assert math.isclose(res["angles"]["gamma"], 90.0, abs_tol=1e-2)
    # Area should be 0.5 * 3 * 4 = 6.0
    assert math.isclose(res["area"], 6.0, abs_tol=1e-2)
    # Perimeter = 12
    assert math.isclose(res["perimeter"], 12.0, abs_tol=1e-2)


def test_solve_triangle_sss_invalid_triangle_inequality():
    # 1 + 2 < 10, cannot form a triangle
    cfg = TriangleConstructionConfig(mode="SSS", a=1.0, b=2.0, c=10.0)
    res, err = solve_triangle(cfg)
    assert res is None
    assert err is not None
    assert "Dreiecksungleichung" in err or "Fehler" in err or "nicht" in err.lower()


def test_solve_triangle_sss_near_degenerate_clamping():
    # Near-degenerate triangle that can trigger float rounding slightly outside [-1, 1]
    cfg = TriangleConstructionConfig(mode="SSS", a=1e-8, b=1.0, c=1.0)
    res, err = solve_triangle(cfg)
    assert err is None
    assert res is not None


def test_solve_triangle_sws():
    # Equilateral triangle with side 4, angle 60°
    cfg = TriangleConstructionConfig(mode="SWS", c=4.0, b=4.0, alpha=60.0)
    res, err = solve_triangle(cfg)
    assert err is None
    assert math.isclose(res["sides"]["a"], 4.0, abs_tol=1e-2)
    assert math.isclose(res["angles"]["beta"], 60.0, abs_tol=1e-2)
    assert math.isclose(res["angles"]["gamma"], 60.0, abs_tol=1e-2)


def test_solve_triangle_right_modes_and_visuals():
    # 1. right_mode="catheti": a=3, b=4 -> c=5, gamma=90, area=6, C=(3.2, 2.4), dist(C, M)=2.5
    cfg1 = TriangleConstructionConfig(mode="Right", right_mode="catheti", a=3.0, b=4.0)
    res1, err1 = solve_triangle(cfg1)
    assert err1 is None
    assert res1 is not None
    assert math.isclose(res1["sides"]["c"], 5.0, abs_tol=1e-4)
    assert math.isclose(res1["angles"]["gamma"], 90.0, abs_tol=1e-4)
    assert math.isclose(res1["area"], 6.0, abs_tol=1e-4)
    cx, cy = res1["coords"]["C"]
    assert math.isclose(cx, 3.2, abs_tol=1e-4)
    assert math.isclose(cy, 2.4, abs_tol=1e-4)
    assert math.isclose(math.hypot(cx - 2.5, cy - 0.0), 2.5, abs_tol=1e-4)

    # 2. right_mode="cathetus_hypotenuse": a=3, c=5 -> b=4, gamma=90; invalid a=6, c=5
    cfg2 = TriangleConstructionConfig(mode="Right", right_mode="cathetus_hypotenuse", a=3.0, c=5.0)
    res2, err2 = solve_triangle(cfg2)
    assert err2 is None
    assert res2 is not None
    assert math.isclose(res2["sides"]["b"], 4.0, abs_tol=1e-4)
    assert math.isclose(res2["angles"]["gamma"], 90.0, abs_tol=1e-4)

    cfg2_bad = TriangleConstructionConfig(mode="Right", right_mode="cathetus_hypotenuse", a=6.0, c=5.0)
    res2_bad, err2_bad = solve_triangle(cfg2_bad)
    assert res2_bad is None
    assert err2_bad is not None

    # 3. right_mode="thales": c=5, alpha=30 -> a=2.5, b=5*cos(30°), beta=60, gamma=90; invalid alpha=95
    cfg3 = TriangleConstructionConfig(mode="Right", right_mode="thales", c=5.0, alpha=30.0)
    res3, err3 = solve_triangle(cfg3)
    assert err3 is None
    assert res3 is not None
    assert math.isclose(res3["sides"]["a"], 2.5, abs_tol=1e-4)
    assert math.isclose(res3["sides"]["b"], 5.0 * math.cos(math.radians(30.0)), abs_tol=1e-4)
    assert math.isclose(res3["angles"]["beta"], 60.0, abs_tol=1e-4)
    assert math.isclose(res3["angles"]["gamma"], 90.0, abs_tol=1e-4)

    cfg3_bad = TriangleConstructionConfig(mode="Right", right_mode="thales", c=5.0, alpha=95.0)
    res3_bad, err3_bad = solve_triangle(cfg3_bad)
    assert res3_bad is None
    assert err3_bad is not None

    # 4. generate_geometrie_latex with thales_circle, pythagoras_squares, trig_labels="alpha"
    full_cfg = GeometrieConfig(
        shape="Triangle",
        construction=cfg1,
        elements=TriangleElementConfig(
            others=OthersConfig(
                thales_circle=True,
                pythagoras_squares=True,
                trig_labels="alpha",
            )
        ),
    )
    latex_code = generate_geometrie_latex(full_cfg)
    assert "% Thaleskreis" in latex_code
    assert "% Pythagoras-Quadrate" in latex_code
    assert "$a^2" in latex_code
    assert "$c^2" in latex_code
    assert "Gegenkathete" in latex_code
    assert "Hypotenuse" in latex_code


def test_solve_quadrilateral_parallelogram():
    cfg = QuadrilateralConstructionConfig(mode="Parallelogram", a=5.0, b=3.0, alpha=60.0)
    res, err = solve_quadrilateral(cfg)
    assert err is None
    assert res is not None
    assert math.isclose(res["sides"]["a"], 5.0, abs_tol=1e-2)
    assert math.isclose(res["sides"]["c"], 5.0, abs_tol=1e-2)
    assert math.isclose(res["sides"]["b"], 3.0, abs_tol=1e-2)
    assert math.isclose(res["sides"]["d"], 3.0, abs_tol=1e-2)
    # Angles: alpha=60, beta=120, gamma=60, delta=120
    assert math.isclose(res["angles"]["alpha"], 60.0, abs_tol=1e-2)
    assert math.isclose(res["angles"]["beta"], 120.0, abs_tol=1e-2)


def test_geometrie_kite_ccw_and_angle_hex_colors():
    from models.geometrie import GeometrieConfig, QuadrilateralConstructionConfig
    from generators.geometrie import solve_quadrilateral, generate_geometrie_latex

    res, err = solve_quadrilateral(QuadrilateralConstructionConfig(mode="Kite", a=4.0, b=5.0, alpha=70.0))
    assert err is None
    assert res is not None
    # B liegt unten (-y), D liegt oben (+y) -> CCW-Reihenfolge A -> B -> C -> D
    assert res["coords"]["B"][1] < 0.0
    assert res["coords"]["D"][1] > 0.0

    cfg = GeometrieConfig(
        shape="Quadrilateral",
        quad_construction=QuadrilateralConstructionConfig(mode="Kite", a=4.0, b=5.0, alpha=70.0),
    )
    cfg.elements.angles.colors.alpha = "#F1C40F"
    cfg.elements.angles.colors.beta = "#0af"
    cfg.elements.angles.colors.gamma = "red"
    tex = generate_geometrie_latex(cfg)
    assert "hexcol=F1C40F" in tex
    assert "hexcol=00AAFF" in tex
    assert "[draw, red," in tex
    assert "text opacity=1" in tex
    assert "#" not in tex.split(r"\begin{tikzpicture}")[1]
