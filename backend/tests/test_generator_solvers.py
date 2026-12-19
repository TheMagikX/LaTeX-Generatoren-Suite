# SPDX-License-Identifier: AGPL-3.0-or-later

import pytest
import math

from models.geometrie import (
    TriangleConstructionConfig,
    QuadrilateralConstructionConfig,
    GeometrieConfig,
    TriangleElementConfig,
    OthersConfig,
)
from generators.geometrie import solve_triangle, solve_quadrilateral, generate_geometrie_latex
from models.optik import OptikConfig, OptikObject, LensConfig
from generators.optik import calculate_images
from models.statistik import DatasetConfig, DataMode, StatistikConfig, StatistikType, AxisConfig, HistogramOptions
from generators.statistik import (
    calculate_params,
    parse_frequency_data,
    generate_histogram_tikz,
    _MAX_FREQ_COUNT_PER_ENTRY,
    _MAX_EXPANDED_DATA_LEN,
    _MAX_HISTOGRAM_BINS,
)
from models.sitzplan import SitzplanRequest, StudentConfig, LayoutConfig, HardRuleConfig
from generators.sitzplan import solve_sitzplan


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


def test_optik_lens_formula_real_image():
    # f = 2, g = 6 -> 1/b = 1/2 - 1/6 = 2/6 = 1/3 -> b = 3
    # G = 2 -> Image height y = -G * (b/g) = -2 * (3/6) = -1.0 (inverted)
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[LensConfig(x=0.0, f=2.0, h=5.0)],
        objects=[OptikObject(x=-6.0, G=2.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 1
    img = images[0]
    assert math.isclose(img["g"], 6.0, abs_tol=1e-2)
    assert math.isclose(img["b"], 3.0, abs_tol=1e-2)
    assert img["virtual"] is False
    assert math.isclose(img["y"], -1.0, abs_tol=1e-2)


def test_optik_lens_formula_virtual_image():
    # f = 4, g = 2 -> 1/b = 1/4 - 1/2 = -1/4 -> b = -4 (virtual)
    # Magnification m = b/g or |b|/g
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[LensConfig(x=0.0, f=4.0, h=5.0)],
        objects=[OptikObject(x=-2.0, G=1.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 1
    img = images[0]
    assert math.isclose(img["b"], -4.0, abs_tol=1e-2)
    assert img["virtual"] is True
    assert math.isclose(abs(img["m"]), 2.0, abs_tol=1e-2)


def test_optik_multi_lens_object_at_focal_point_collimator_converging():
    """Objekt im Brennpunkt der 1. Linse -> Bild im Unendlichen -> 2. Sammellinse fokussiert in Brennebene."""
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[
            LensConfig(x=0.0, f=3.0, h=5.0),
            LensConfig(x=5.0, f=4.0, h=5.0),
        ],
        objects=[OptikObject(x=-3.0, G=2.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 2

    # Bild 1: Im Unendlichen
    img1 = images[0]
    assert math.isclose(img1["g"], 3.0, abs_tol=1e-4)
    assert not math.isfinite(img1["b"])
    assert not math.isfinite(img1["x"])
    assert not math.isfinite(img1["y"])

    # Bild 2: In Brennebene von Linse 2 (x = 5 + 4 = 9.0), y = -(G / f1) * f2 = -2/3 * 4 = -8/3
    img2 = images[1]
    assert math.isclose(img2["b"], 4.0, abs_tol=1e-4)
    assert math.isclose(img2["x"], 9.0, abs_tol=1e-4)
    assert math.isclose(img2["y"], -8.0 / 3.0, abs_tol=1e-4)
    assert img2["virtual"] is False
    assert math.isfinite(img2["x"])
    assert math.isfinite(img2["y"])


def test_optik_multi_lens_object_at_focal_point_collimator_diverging():
    """Objekt im Brennpunkt der 1. Linse -> Bild im Unendlichen -> 2. Zerstreuungslinse fokussiert virtuell."""
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[
            LensConfig(x=0.0, f=3.0, h=5.0),
            LensConfig(x=5.0, f=-4.0, h=5.0),
        ],
        objects=[OptikObject(x=-3.0, G=2.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 2

    img1 = images[0]
    assert not math.isfinite(img1["x"])

    img2 = images[1]
    assert math.isclose(img2["b"], -4.0, abs_tol=1e-4)
    assert math.isclose(img2["x"], 1.0, abs_tol=1e-4)
    assert math.isclose(img2["y"], 8.0 / 3.0, abs_tol=1e-4)
    assert img2["virtual"] is True
    assert math.isfinite(img2["x"])
    assert math.isfinite(img2["y"])


def test_optik_telescope_kepler_metrics():
    from generators.optik import calculate_telescope_metrics

    cfg = OptikConfig(
        telescope_mode=True,
        alpha=5.0,
        lenses=[
            LensConfig(x=0.0, f=8.0, h=6.0),
            LensConfig(x=10.0, f=2.0, h=3.5),
        ],
    )
    tm = calculate_telescope_metrics(cfg)
    assert tm["telescope_type"] == "kepler"
    assert tm["is_afocal"] is True
    assert math.isclose(tm["distance"], 10.0, abs_tol=1e-4)
    assert math.isclose(tm["magnification"], -4.0, abs_tol=1e-4)
    assert tm["alpha_out_deg"] < 0.0
    assert math.isclose(abs(tm["alpha_out_deg"]), math.degrees(math.atan(4.0 * math.tan(math.radians(5.0)))), abs_tol=1e-3)


def test_optik_telescope_galilei_metrics():
    from generators.optik import calculate_telescope_metrics

    cfg = OptikConfig(
        telescope_mode=True,
        alpha=5.0,
        lenses=[
            LensConfig(x=0.0, f=8.0, h=6.0),
            LensConfig(x=6.0, f=-2.0, h=3.5),
        ],
    )
    tm = calculate_telescope_metrics(cfg)
    assert tm["telescope_type"] == "galilei"
    assert tm["is_afocal"] is True
    assert math.isclose(tm["distance"], 6.0, abs_tol=1e-4)
    assert math.isclose(tm["magnification"], 4.0, abs_tol=1e-4)
    assert tm["alpha_out_deg"] > 0.0


def test_optik_telescope_central_ray_hits_l1_center():
    from generators.optik import generate_optik_latex

    cfg = OptikConfig(
        telescope_mode=True,
        alpha=3.0,
        show_annot_f=True,
        show_telescope_intermediate_image=True,
        show_telescope_angles=True,
        lenses=[
            LensConfig(x=0.0, f=8.0, h=6.0),
            LensConfig(x=10.0, f=2.0, h=3.5),
        ],
        axis_extra=2.5,
    )
    latex = generate_optik_latex(cfg, calculate_images(cfg))
    # Zentralstrahl (green!60!black) muss exakt durch (0,0) verlaufen
    assert "green!60!black" in latex
    assert "-- (0,0) --" in latex
    # Brennweiten-Annotationen müssen im Fernrohr-Modus erhalten bleiben
    assert "$f_1 = \\qty{8}{cm}$" in latex
    assert "$f_2 = \\qty{2}{cm}$" in latex
    # Zwischenbild und Winkelbögen
    assert "$B_1$" in latex
    assert "$\\alpha$" in latex
    assert "$\\alpha'$" in latex


def test_statistik_calculate_params():
    data = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0]
    params = calculate_params(data)
    assert params is not None
    assert params.min == 1.0
    assert params.max == 9.0
    assert params.median == 5.0
    assert params.q1 == 3.0
    assert params.q3 == 7.0
    assert math.isclose(params.mean, 5.0, abs_tol=1e-2)


def test_statistik_horizontal_boxplot_auto_range():
    from models.statistik import StatistikConfig, StatistikType, BoxplotOptions, Orientation, AxisConfig
    from generators.statistik import generate_boxplot_tikz

    cfg = StatistikConfig(
        type=StatistikType.BOXPLOT,
        datasets=[DatasetConfig(name="Test", data_mode=DataMode.RAW, raw_data=[10.0, 20.0, 30.0, 40.0, 50.0])],
        x_axis=AxisConfig(min=None, max=None),
        boxplot_opts=BoxplotOptions(orientation=Orientation.HORIZONTAL),
    )
    tikz = generate_boxplot_tikz(cfg)
    assert "xmin=4, xmax=56" in tikz


def test_statistik_parse_frequency_data_oom_protection():
    # 1. Single extreme frequency is capped to _MAX_FREQ_COUNT_PER_ENTRY
    res_single = parse_frequency_data("1: 100000000")
    assert len(res_single) == _MAX_FREQ_COUNT_PER_ENTRY
    assert all(v == 1.0 for v in res_single)

    # 2. Cumulative frequency capped to _MAX_EXPANDED_DATA_LEN
    # 6 entries with 10_000 each -> should be clamped to 50_000
    res_multi = parse_frequency_data("1: 10000; 2: 10000; 3: 10000; 4: 10000; 5: 10000; 6: 10000")
    assert len(res_multi) == _MAX_EXPANDED_DATA_LEN

    # 3. Handling invalid tokens, overflows and negative numbers safely
    res_edge = parse_frequency_data("1: -5; 2: 0; 3: inf; 4: abc; 5: 3")
    assert res_edge == [5.0, 5.0, 5.0]

    # 4. Empty string returns empty list
    assert parse_frequency_data("") == []


def test_statistik_histogram_bin_edge_cases():
    # 1. Inverted boundaries (xmin > xmax) are swapped and do not throw ValueError
    cfg_inverted = StatistikConfig(
        type=StatistikType.HISTOGRAMM,
        datasets=[DatasetConfig(name="D1", data_mode=DataMode.RAW, raw_data=[3.0, 4.0, 5.0])],
        x_axis=AxisConfig(min=10.0, max=2.0),
        histogram_opts=HistogramOptions(bin_width=1.0)
    )
    tikz_inv = generate_histogram_tikz(cfg_inverted)
    assert "xmin=2.0, xmax=10.0" in tikz_inv
    assert r"\begin{axis}" in tikz_inv

    # 2. Equal boundaries (xmin == xmax) are expanded by max(bin_width, 1.0)
    cfg_equal = StatistikConfig(
        type=StatistikType.HISTOGRAMM,
        datasets=[DatasetConfig(name="D1", data_mode=DataMode.RAW, raw_data=[5.0])],
        x_axis=AxisConfig(min=5.0, max=5.0),
        histogram_opts=HistogramOptions(bin_width=2.0)
    )
    tikz_eq = generate_histogram_tikz(cfg_equal)
    assert "xmin=5.0, xmax=7.0" in tikz_eq

    # 3. Non-positive bin_width (<= 0) is normalized to 1.0
    cfg_zero_bw = StatistikConfig(
        type=StatistikType.HISTOGRAMM,
        datasets=[DatasetConfig(name="D1", data_mode=DataMode.RAW, raw_data=[1.0, 2.0, 3.0])],
        x_axis=AxisConfig(min=0.0, max=5.0),
        histogram_opts=HistogramOptions(bin_width=0.0)
    )
    tikz_zero_bw = generate_histogram_tikz(cfg_zero_bw)
    assert r"\begin{axis}" in tikz_zero_bw

    # 4. Excessively small bin_width is clamped to avoid bin explosion (_MAX_HISTOGRAM_BINS)
    cfg_tiny_bw = StatistikConfig(
        type=StatistikType.HISTOGRAMM,
        datasets=[DatasetConfig(name="D1", data_mode=DataMode.RAW, raw_data=[10.0, 50.0])],
        x_axis=AxisConfig(min=0.0, max=1000.0),
        histogram_opts=HistogramOptions(bin_width=1e-5)
    )
    tikz_tiny = generate_histogram_tikz(cfg_tiny_bw)
    assert r"\begin{axis}" in tikz_tiny

    # 5. Empty dataset renders empty axis without errors
    cfg_empty = StatistikConfig(
        type=StatistikType.HISTOGRAMM,
        datasets=[],
        x_axis=AxisConfig(min=0.0, max=10.0),
        histogram_opts=HistogramOptions(bin_width=1.0)
    )
    tikz_empty = generate_histogram_tikz(cfg_empty)
    assert r"\begin{axis}" in tikz_empty


def test_sitzplan_solver_allocation():
    # In classroom layout, front rows are indexed at the bottom: range(rows - front_rows, rows)
    # For rows=2, cols=2, front_rows=1:
    # Row 0: seats 0, 1 (hinten)
    # Row 1: seats 2, 3 (vorne an der Tafel)
    req = SitzplanRequest(
        students=[
            StudentConfig(name="Lukas", wants_front=True),
            StudentConfig(name="Mia", wants_front=True),
            StudentConfig(name="Jonas", wants_front=False),
        ],
        layout=LayoutConfig(rows=2, cols=2, front_rows=1),
        hard_rules=HardRuleConfig()
    )
    res = solve_sitzplan(req)
    assert res is not None
    assert len(res.assignment) == 3
    # Lukas and Mia want front row (row 1), seats 2 or 3
    assert res.assignment["Lukas"] in [2, 3]
    assert res.assignment["Mia"] in [2, 3]
    # Jonas should be in row 0, seats 0 or 1
    assert res.assignment["Jonas"] in [0, 1]


def test_sitzplan_dislikes_symmetric():
    # Felix dislikes Tom (one-way in config), but solver and report must treat it symmetrically
    req = SitzplanRequest(
        students=[
            StudentConfig(name="Felix", dislikes_neighbors=["Tom"]),
            StudentConfig(name="Tom", dislikes_neighbors=[]),
            StudentConfig(name="Anna", dislikes_neighbors=[]),
        ],
        layout=LayoutConfig(rows=1, cols=3, front_rows=1),
        dislike_distance=1,
        hard_rules=HardRuleConfig()
    )
    res = solve_sitzplan(req)
    assert res is not None
    assert len(res.assignment) == 3
    pos_felix = res.assignment["Felix"]
    pos_tom = res.assignment["Tom"]
    # In 1x3 row, distance must be > 1 (so distance >= 2)
    assert abs(pos_felix - pos_tom) > 1
    # Check report: neither violates dislike
    assert res.per_student_report["Felix"]["violates_dislike"] is False
    assert res.per_student_report["Tom"]["violates_dislike"] is False


def test_sitzplan_solve_greedy_deterministic():
    from generators.sitzplan import solve_greedy
    import numpy as np

    req = SitzplanRequest(
        students=[
            StudentConfig(name="Alice", wants_neighbors=["Bob", "Charlie"], wants_front=True),
            StudentConfig(name="Bob", wants_neighbors=["Alice"]),
            StudentConfig(name="Charlie", wants_neighbors=["Alice"], dislikes_neighbors=["David"]),
            StudentConfig(name="David", dislikes_neighbors=["Charlie"]),
            StudentConfig(name="Eve", wants_front=True),
            StudentConfig(name="Frank"),
        ],
        layout=LayoutConfig(rows=3, cols=3, front_rows=1),
        hard_rules=HardRuleConfig(no_alone=True),
    )

    assignment1 = solve_greedy(req)
    assignment2 = solve_greedy(req)

    assert assignment1 == assignment2
    assert len(assignment1) == 6
    for name, seat in assignment1.items():
        assert isinstance(seat, (int, np.integer))
        assert 0 <= int(seat) < 9


def test_sitzplan_seed_variation_and_reproducibility():
    from generators.sitzplan import solve_greedy

    base_kwargs = dict(
        students=[
            StudentConfig(name="Anna"),
            StudentConfig(name="Ben"),
            StudentConfig(name="Clara"),
            StudentConfig(name="David"),
        ],
        layout=LayoutConfig(rows=3, cols=3, front_rows=1),
        hard_rules=HardRuleConfig(),
    )

    # 1. Reproducibility with seed=101
    req_101 = SitzplanRequest(**base_kwargs, seed=101)
    res_101_a = solve_sitzplan(req_101)
    res_101_b = solve_sitzplan(req_101)
    assert res_101_a.seed_used == 101
    assert res_101_b.seed_used == 101
    assert res_101_a.assignment == res_101_b.assignment
    assert len(res_101_a.assignment) == 4
    assert all(isinstance(v, int) for v in res_101_a.assignment.values())

    # 2. Variance between seed=42 and seed=202
    res_42 = solve_sitzplan(SitzplanRequest(**base_kwargs, seed=42))
    res_202 = solve_sitzplan(SitzplanRequest(**base_kwargs, seed=202))
    assert res_42.seed_used == 42
    assert res_202.seed_used == 202
    assert len(res_202.assignment) == 4
    assert len(set(res_202.assignment.values())) == 4
    assert res_42.assignment != res_202.assignment

    # 3. Greedy determinism and variance
    req_202 = SitzplanRequest(**base_kwargs, seed=202)
    g_101_a = solve_greedy(req_101)
    g_101_b = solve_greedy(req_101)
    g_202_a = solve_greedy(req_202)
    g_202_b = solve_greedy(req_202)
    assert g_101_a == g_101_b
    assert g_202_a == g_202_b
    assert g_101_a != g_202_a


def test_sitzplan_manual_assignment_and_hard_rule_report():
    from models.sitzplan import MinDistanceRule

    # 3x3 layout:
    # Row 0: 0, 1, 2
    # Row 1: 3, 4, 5
    # Row 2: 6, 7, 8
    req = SitzplanRequest(
        students=[
            StudentConfig(name="Anna"),
            StudentConfig(name="Ben"),
            StudentConfig(name="Clara"),
            StudentConfig(name="David"),
        ],
        layout=LayoutConfig(rows=3, cols=3, blocked_seats=[(0, 1)], front_rows=1),
        hard_rules=HardRuleConfig(
            not_same_row=[("Anna", "Clara")],
            min_distance=[MinDistanceRule(names=["Ben", "Clara"], k=2)],
        ),
        manual_assignment={"Anna": 6, "Ben": 7, "Clara": 8, "David": 0},
    )

    res = solve_sitzplan(req)
    assert res.solver_used == "manual"
    assert res.assignment == {"Anna": 6, "Ben": 7, "Clara": 8, "David": 0}

    # Anna (6 -> r=2,c=0) and Clara (8 -> r=2,c=2) are in the same row
    assert res.per_student_report["Anna"]["violates_hard_rule"] is True
    assert "Gleiche Reihe mit Clara" in res.per_student_report["Anna"]["hard_rule_violations"]
    assert res.per_student_report["Clara"]["violates_hard_rule"] is True
    assert "Gleiche Reihe mit Anna" in res.per_student_report["Clara"]["hard_rule_violations"]

    # Ben (7 -> r=2,c=1) and Clara (8 -> r=2,c=2) have Manhattan distance 1 < 2
    assert res.per_student_report["Ben"]["violates_hard_rule"] is True
    assert "Abstand < 2 zu Clara" in res.per_student_report["Ben"]["hard_rule_violations"]
    assert "Abstand < 2 zu Ben" in res.per_student_report["Clara"]["hard_rule_violations"]

    # David (0 -> r=0,c=0) has no violations
    assert res.per_student_report["David"]["violates_hard_rule"] is False
    assert res.per_student_report["David"]["hard_rule_violations"] == []

    # Check report table records contain Regelverstöße
    david_row = next(r for r in res.report if r["Schüler"] == "David")
    assert david_row["Regelverstöße"] == "✅"
    anna_row = next(r for r in res.report if r["Schüler"] == "Anna")
    assert "Gleiche Reihe mit Clara" in anna_row["Regelverstöße"]



def test_flaschenzug_tangent_clamping():
    from generators.flaschenzug import tangent_point_external, tangent_line_two_circles
    # If point is barely at boundary or float exceeds slightly
    tx, ty, deg = tangent_point_external(0.0, 0.0, 1.0, 0.0, 1.0000000000000002)
    assert all(isinstance(v, (int, float)) and math.isfinite(v) for v in (tx, ty, deg))

    # Exact boundary d == r (r / d == 1.0)
    tx_eq, ty_eq, deg_eq = tangent_point_external(0.0, 0.0, 1.0, 0.0, 1.0)
    assert all(math.isfinite(v) for v in (tx_eq, ty_eq, deg_eq))

    # Two circles touching or overlapping where dr/d or rs/d is approx 1 (outer and inner tangents)
    t1x, t1y, t2x, t2y, a1, a2 = tangent_line_two_circles(0.0, 0.0, 1.0, 2.0, 0.0, 1.0, side1="cw", side2="cw")
    assert all(isinstance(v, (int, float)) and math.isfinite(v) for v in (t1x, t1y, t2x, t2y, a1, a2))

    t1x_in, t1y_in, t2x_in, t2y_in, a1_in, a2_in = tangent_line_two_circles(
        0.0, 0.0, 1.0, 2.0, 0.0, 1.0000000000000002, side1="cw", side2="ccw"
    )
    assert all(isinstance(v, (int, float)) and math.isfinite(v) for v in (t1x_in, t1y_in, t2x_in, t2y_in, a1_in, a2_in))


def test_latex_image_config_default_raw_string():
    from models.latex_image import LatexImageConfig
    cfg = LatexImageConfig()
    assert cfg.code.startswith(r"\textbf")
    assert not cfg.code.startswith("\t")


def test_baumdiagramm_node_limit_guard():
    from models.baumdiagramm import BaumdiagrammConfig
    from generators.baumdiagramm import generate_baumdiagramm_latex
    import pytest

    cfg = BaumdiagrammConfig(max_depth=6, branches_global=4)
    with pytest.raises(ValueError, match="512"):
        generate_baumdiagramm_latex(cfg)


def test_math_utils_helpers():
    from core.math_utils import (
        hex_to_rgb01,
        hex_to_rgb_csv,
        tikz_color_def,
        fmt_float,
        normalize_hex6,
        tikz_color_opt,
    )

    assert hex_to_rgb01("#000000") == (0.0, 0.0, 0.0)
    assert hex_to_rgb01("#fff") == (1.0, 1.0, 1.0)
    assert hex_to_rgb01("invalid", fallback=(0.5, 0.5, 0.5)) == (0.5, 0.5, 0.5)
    assert hex_to_rgb_csv("#ff0000", precision=3) == "1.000,0.000,0.000"
    assert hex_to_rgb_csv("#abc") == "0,0,0"
    assert tikz_color_def("TestCol", "#00ff00") == r"\definecolor{TestCol}{rgb}{0.0000,1.0000,0.0000}"
    assert tikz_color_def("ShortCol", "#f0a") == r"\definecolor{ShortCol}{rgb}{1.0000,0.0000,0.6667}"
    assert normalize_hex6("#abc") == "AABBCC"
    assert normalize_hex6("f1c40f") == "F1C40F"
    assert normalize_hex6("red") is None
    assert tikz_color_opt("#ef4444") == "hexcol=EF4444"
    assert tikz_color_opt("#f00") == "hexcol=FF0000"
    assert tikz_color_opt("red", prefix_named="color=") == "color=red"
    assert tikz_color_opt("red") == "red"
    assert fmt_float(3.1400, 4) == "3.14"
    assert fmt_float(-0.0000001, 4) == "0"


def test_geometry3d_helpers():
    import numpy as np
    from core.geometry3d import (
        get_camera_dir,
        is_behind_plane,
        calculate_plane_polygon,
        intersect_line_with_bbox,
        calculate_line_line_intersection,
        calculate_line_plane_intersection,
        calculate_plane_plane_intersection,
    )
    from models.koordinatensystem3d import Line3DConfig, Plane3DConfig

    cam = get_camera_dir(90.0, 0.0)
    assert np.allclose(cam, [1.0, 0.0, 0.0], atol=1e-6)
    assert is_behind_plane(np.array([-1.0, 0.0, 0.0]), np.array([1.0, 0.0, 0.0]), 0.0, cam) is True

    poly, centroid = calculate_plane_polygon(0.0, 0.0, 1.0, 2.0, 0.0, 5.0, 0.0, 5.0, 0.0, 5.0)
    assert len(poly) == 4
    assert centroid == (2.5, 2.5, 2.0)

    clipped = intersect_line_with_bbox(0.0, 2.5, 2.5, 1.0, 0.0, 0.0, 0.0, 5.0, 0.0, 5.0, 0.0, 5.0)
    assert clipped is not None
    assert np.allclose(clipped[0], [0.0, 2.5, 2.5])
    assert np.allclose(clipped[1], [5.0, 2.5, 2.5])

    g1 = Line3DConfig(x0=0.0, y0=0.0, z0=0.0, rx=1.0, ry=1.0, rz=0.0)
    g2 = Line3DConfig(x0=0.0, y0=2.0, z0=0.0, rx=1.0, ry=-1.0, rz=0.0)
    pt_ll = calculate_line_line_intersection(g1, g2)
    assert pt_ll is not None and np.allclose(pt_ll, [1.0, 1.0, 0.0])

    e1 = Plane3DConfig(mode="Koordinatenform", n1=0.0, n2=0.0, n3=1.0, d=3.0)
    g3 = Line3DConfig(x0=1.0, y0=2.0, z0=0.0, rx=0.0, ry=0.0, rz=1.0)
    pt_lp = calculate_line_plane_intersection(g3, e1)
    assert pt_lp is not None and np.allclose(pt_lp, [1.0, 2.0, 3.0])

    e2 = Plane3DConfig(mode="Koordinatenform", n1=0.0, n2=1.0, n3=0.0, d=2.0)
    res_pp = calculate_plane_plane_intersection(e1, e2)
    assert res_pp is not None

    # P4A-02: Invertierte BBox-Grenzen müssen None liefern
    assert intersect_line_with_bbox(0.0, 2.5, 2.5, 1.0, 0.0, 0.0, 5.0, 0.0, 0.0, 5.0, 0.0, 5.0) is None
    assert intersect_line_with_bbox(2.5, 2.5, 2.5, 0.0, 0.0, 1.0, 0.0, 5.0, 5.0, 0.0, 0.0, 5.0) is None

    # P4A-01: split_segment muss Endpunkt 1.0 (B) auch bei Schnitt nahe 1.0 behalten
    from core.geometry3d import split_segment
    A = np.array([0.0, 0.0, 0.0])
    B = np.array([1.0, 0.0, 0.0])
    occluders = [{"n": np.array([1.0, 0.0, 0.0]), "d": 1.0 - 5e-8, "poly": None}]
    segs = split_segment(A, B, occluders, np.array([1.0, 0.0, 0.0]))
    assert len(segs) >= 1
    assert np.allclose(segs[0][0], A, atol=1e-9)
    assert np.allclose(segs[-1][1], B, atol=1e-9)


def test_koord3d_negative_intersection_indices_and_shapes():
    from generators.koordinatensystem3d import generate_koordinatensystem3d_latex
    from models.koordinatensystem3d import (
        CoordinateSystem3DConfig,
        IntersectionConfig,
        Line3DConfig,
        Plane3DConfig,
        Point3DConfig,
        Shape3DConfig,
    )

    cfg = CoordinateSystem3DConfig(
        points=[
            Point3DConfig(x=0.0, y=0.0, z=0.0),
            Point3DConfig(x=2.0, y=0.0, z=0.0),
            Point3DConfig(x=2.0, y=2.0, z=0.0),
        ],
        lines=[
            Line3DConfig(x0=0.0, y0=0.0, z0=0.0, rx=1.0, ry=1.0, rz=0.0),
            Line3DConfig(x0=0.0, y0=2.0, z0=0.0, rx=1.0, ry=-1.0, rz=0.0),
        ],
        planes=[
            Plane3DConfig(mode="Koordinatenform", n1=0.0, n2=0.0, n3=1.0, d=1.0),
            Plane3DConfig(mode="Koordinatenform", n1=0.0, n2=1.0, n3=0.0, d=1.0),
        ],
        intersections=[
            IntersectionConfig(type="Gerade-Gerade", item1_index=-1, item2_index=0, label="S_neg1"),
            IntersectionConfig(type="Gerade-Ebene", item1_index=0, item2_index=-99, label="S_neg2"),
            IntersectionConfig(type="Ebene-Ebene", item1_index=-1, item2_index=1, color="magenta", label="S_neg3"),
        ],
        shapes=[
            # 2-Punkt-Shape: darf kein patch type=polygon, vertex count=2 erzeugen
            Shape3DConfig(point_indices=[0, 1], color="#ff0000", fill_color="#2563eb", closed=False),
            # 3-Punkt-Shape ohne Füllung, offen
            Shape3DConfig(point_indices=[0, 1, 2], color="#00ff00", fill_color="none", closed=False),
            # 3-Punkt-Shape ohne Füllung, geschlossen
            Shape3DConfig(point_indices=[0, 1, 2], color="#0000ff", fill_color="none", closed=True),
        ],
    )
    tex = generate_koordinatensystem3d_latex(cfg)
    assert "S_neg1" not in tex
    assert "S_neg2" not in tex
    assert "magenta" not in tex
    assert "vertex count=2" not in tex
    assert "coordinates {(0.0,0.0,0.0) (2.0,0.0,0.0)};" in tex
    assert "coordinates {(0.0,0.0,0.0) (2.0,0.0,0.0) (2.0,2.0,0.0)};" in tex
    assert "coordinates {(0.0,0.0,0.0) (2.0,0.0,0.0) (2.0,2.0,0.0) (0.0,0.0,0.0)};" in tex


def test_strahlenoptik_bezier_collinear_and_zero_direction():
    from generators.strahlenoptik import ray_cubic_bezier_intersection

    # Kollineare Kontrollpunkte entlang der x-Achse, Strahl ebenfalls entlang x-Achse -> None
    assert ray_cubic_bezier_intersection((0.0, 0.0), (1.0, 0.0), (1.0, 0.0), (2.0, 0.0), (3.0, 0.0), (4.0, 0.0)) is None
    # Null-Richtungsvektor -> None (kein ZeroDivisionError)
    assert ray_cubic_bezier_intersection((0.0, 0.0), (0.0, 0.0), (1.0, -1.0), (1.0, 0.0), (1.0, 0.0), (1.0, 1.0)) is None

    # Normaler Schnittpunkt: Strahl von (0, 0) nach (1, 0), vertikale Linie als Bezier bei x=2
    hit = ray_cubic_bezier_intersection((0.0, 0.0), (1.0, 0.0), (2.0, -1.0), (2.0, -0.33), (2.0, 0.33), (2.0, 1.0))
    assert hit is not None
    s, ix, iy, nx, ny = hit
    assert math.isclose(s, 2.0, abs_tol=1e-4)
    assert math.isclose(ix, 2.0, abs_tol=1e-4)
    assert math.isclose(iy, 0.0, abs_tol=1e-4)


def test_strahlenoptik_normal_orientation_consistency():
    from generators.strahlenoptik import (
        ray_segment_intersection,
        ray_circular_arc_intersection,
        ray_cubic_bezier_intersection,
    )

    # Alle Schnittfunktionen müssen für ein Segment von unten nach oben (0,-1)->(0,1)
    # einheitlich die rechte Normale (+1, 0) liefern.
    hit_line = ray_segment_intersection((-1.0, 0.0), (1.0, 0.0), (0.0, -1.0), (0.0, 1.0))
    assert hit_line is not None
    assert math.isclose(hit_line[3], 1.0, abs_tol=1e-6)
    assert math.isclose(hit_line[4], 0.0, abs_tol=1e-6)

    hit_bezier = ray_cubic_bezier_intersection(
        (-1.0, 0.0), (1.0, 0.0), (0.0, -1.0), (0.0, -0.33), (0.0, 0.33), (0.0, 1.0)
    )
    assert hit_bezier is not None
    assert math.isclose(hit_bezier[3], 1.0, abs_tol=1e-6)
    assert math.isclose(hit_bezier[4], 0.0, abs_tol=1e-6)

    # Kreisbogen von (0, -1) nach (0, 1) mit bend=-30° (beult nach rechts aus, Zentrum links)
    # Rechte Normale am Scheitelpunkt zeigt nach rechts (+1, 0)
    hit_arc = ray_circular_arc_intersection(
        (-1.0, 0.0), (1.0, 0.0), (-1.7320508, 0.0), 2.0, -30.0, 60.0, bend=-30.0
    )
    assert hit_arc is not None
    assert math.isclose(hit_arc[3], 1.0, abs_tol=1e-4)
    assert math.isclose(hit_arc[4], 0.0, abs_tol=1e-4)


def test_strahlenoptik_refraction_entering_exiting_curved_and_linear():
    from models.strahlenoptik import StrahlenoptikConfig, LightSource, RefractionArea, PathNode
    from generators.strahlenoptik import trace_rays

    # 1. Gemischter CCW-Pfad: gekrümmter Eintritt (arc) + linearer Austritt (line)
    cfg_arc_ccw = StrahlenoptikConfig(
        light_sources=[LightSource(x=-4.0, y=1.0, angle=0.0)],
        refraction_areas=[
            RefractionArea(
                mode="path",
                refractive_index=1.5,
                nodes=[
                    PathNode(x=0.0, y=-2.0, connection="line"),
                    PathNode(x=0.0, y=2.0, connection="arc", bend=-45.0),
                ],
            )
        ],
        show_shadow_zones=False,
    )
    rays_arc_ccw = trace_rays(cfg_arc_ccw)
    events_arc_ccw = rays_arc_ccw[0]["refraction_events"]
    assert len(events_arc_ccw) == 2
    assert math.isclose(events_arc_ccw[0]["n1"], 1.0, abs_tol=1e-6)
    assert math.isclose(events_arc_ccw[0]["n2"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_arc_ccw[1]["n1"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_arc_ccw[1]["n2"], 1.0, abs_tol=1e-6)

    # 2. Derselbe Pfad im CW-Umlaufsinn (Prüfung von normal_mult = -1.0)
    cfg_arc_cw = StrahlenoptikConfig(
        light_sources=[LightSource(x=-4.0, y=1.0, angle=0.0)],
        refraction_areas=[
            RefractionArea(
                mode="path",
                refractive_index=1.5,
                nodes=[
                    PathNode(x=0.0, y=2.0, connection="line"),
                    PathNode(x=0.0, y=-2.0, connection="arc", bend=45.0),
                ],
            )
        ],
        show_shadow_zones=False,
    )
    rays_arc_cw = trace_rays(cfg_arc_cw)
    events_arc_cw = rays_arc_cw[0]["refraction_events"]
    assert len(events_arc_cw) == 2
    assert math.isclose(events_arc_cw[0]["n1"], 1.0, abs_tol=1e-6)
    assert math.isclose(events_arc_cw[0]["n2"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_arc_cw[1]["n1"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_arc_cw[1]["n2"], 1.0, abs_tol=1e-6)

    # 3. Bezier-Fläche: linearer Eintritt + gekrümmter Austritt (bezier)
    cfg_bezier = StrahlenoptikConfig(
        light_sources=[LightSource(x=-4.0, y=1.0, angle=0.0)],
        refraction_areas=[
            RefractionArea(
                mode="path",
                refractive_index=1.5,
                nodes=[
                    PathNode(x=0.0, y=-2.0, connection="line"),
                    PathNode(x=0.0, y=2.0, connection="bezier", out_angle=-45.0, in_angle=-135.0),
                ],
            )
        ],
        show_shadow_zones=False,
    )
    rays_bezier = trace_rays(cfg_bezier)
    events_bezier = rays_bezier[0]["refraction_events"]
    assert len(events_bezier) == 2
    assert math.isclose(events_bezier[0]["n1"], 1.0, abs_tol=1e-6)
    assert math.isclose(events_bezier[0]["n2"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_bezier[1]["n1"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_bezier[1]["n2"], 1.0, abs_tol=1e-6)

    # 4. Rectangle-Modus
    cfg_rect = StrahlenoptikConfig(
        light_sources=[LightSource(x=-3.0, y=1.0, angle=-10.0)],
        refraction_areas=[
            RefractionArea(mode="rectangle", x_min=-1.0, x_max=1.0, y_min=-2.0, y_max=2.0, refractive_index=1.5)
        ],
        show_shadow_zones=False,
    )
    rays_rect = trace_rays(cfg_rect)
    events_rect = rays_rect[0]["refraction_events"]
    assert len(events_rect) == 2
    assert math.isclose(events_rect[0]["n1"], 1.0, abs_tol=1e-6)
    assert math.isclose(events_rect[0]["n2"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_rect[1]["n1"], 1.5, abs_tol=1e-6)
    assert math.isclose(events_rect[1]["n2"], 1.0, abs_tol=1e-6)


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


def test_koordinatensystem_between_validation_pattern_and_escaped_x():
    from models.koordinatensystem import CoordinateSystemConfig, PlotConfig, BetweenConfig, SlopeConfig
    from generators.koordinatensystem import generate_koordinatensystem_latex

    cfg = CoordinateSystemConfig(
        xmin=-3.0,
        xmax=3.0,
        ymin=-2.0,
        ymax=6.0,
        plots=[
            PlotConfig(
                show=True,
                func=r"\x^2 + x",
                slopes=[SlopeConfig(show=True, x0=0.0, dx=1.0)],
                betweens=[
                    # Gültige Zielkurve (Index 1) mit Pattern
                    BetweenConfig(show=True, other_index=1, pattern="north east lines"),
                    # Ausgeblendete Zielkurve (Index 2) -> muss übersprungen werden
                    BetweenConfig(show=True, other_index=2),
                    # Ungültige Indizes -> müssen übersprungen werden
                    BetweenConfig(show=True, other_index=-1),
                    BetweenConfig(show=True, other_index=99),
                ],
            ),
            PlotConfig(show=True, func="x + 1"),
            PlotConfig(show=False, func="2*x"),
        ],
    )

    latex = generate_koordinatensystem_latex(cfg)

    # P4A-09: Bereits vorhandenes \x darf nicht zu \\x verdoppelt werden
    assert r"func_0(\x)=\x^2 + \x;" in latex
    assert r"\\x" not in latex

    # P4A-08: Pattern wird übernommen (patterns.meta mit Linienabstand) und ungültige/ausgeblendete Zielkurven nicht referenziert
    assert "pattern={Lines[angle=45, distance=3pt]}" in latex
    assert "fill between[of=curve0 and curve1" in latex
    assert "curve2" not in latex
    assert "curve-1" not in latex
    assert "curve99" not in latex


def test_p4b_43_summenkurve_unique_aggregation_and_downsampling():
    """Verifies P4B-43: Summenkurve aggregates duplicate x values and caps total coordinates."""
    from models.statistik import StatistikConfig, DatasetConfig, StatistikType, SummenkurveOptions
    from generators.statistik import generate_statistik_latex, _MAX_SUMMENKURVE_POINTS

    # 1. Viele Duplikate: 1000 Datenpunkte mit nur 3 eindeutigen x-Werten -> 4 Koordinaten (Start + 3)
    dup_data = [1.0] * 400 + [2.0] * 350 + [3.0] * 250
    cfg_dup = StatistikConfig(
        type=StatistikType.SUMMENKURVE,
        datasets=[DatasetConfig(name="Dup", raw_data=dup_data)],
        summenkurve_opts=SummenkurveOptions(as_percent=True, smooth=False),
    )
    tex_dup = generate_statistik_latex(cfg_dup)
    addplot_line = [ln for ln in tex_dup.splitlines() if r"\addplot[" in ln][0]
    coords_part = addplot_line.split("coordinates {", 1)[1].split("};", 1)[0].strip()
    coords_dup = coords_part.split()
    assert len(coords_dup) == 4
    assert coords_dup[-1] == "(3.0000,100.0000)"

    # 2. > 500 eindeutige x-Werte -> Downsampling auf max. _MAX_SUMMENKURVE_POINTS + 1
    large_data = [float(i) for i in range(2500)]
    cfg_large = StatistikConfig(
        type=StatistikType.SUMMENKURVE,
        datasets=[DatasetConfig(name="Large", raw_data=large_data)],
        summenkurve_opts=SummenkurveOptions(as_percent=True, smooth=False),
    )
    tex_large = generate_statistik_latex(cfg_large)
    addplot_large = [ln for ln in tex_large.splitlines() if r"\addplot[" in ln][0]
    coords_large_part = addplot_large.split("coordinates {", 1)[1].split("};", 1)[0].strip()
    coords_large = coords_large_part.split()
    assert len(coords_large) <= _MAX_SUMMENKURVE_POINTS + 1


def test_p4b_16_23_28_48_tikz_options_preamble_and_color_sanitization():
    """Verifies P4B-16/23/28/48: TikZ option, preamble, and color injections are stripped while math labels stay intact."""
    from models.schaltplan import SchaltplanConfig, CircuitNode, CircuitComponent
    from generators.schaltplan import generate_schaltplan_latex
    from models.flaschenzug import (
        FlaschenzugConfig, FlaschenzugGlobalConfig, PulleyConfig, RopeConfig, RopeSegmentConfig, ForceConfig,
    )
    from generators.flaschenzug import generate_flaschenzug_latex
    from models.baumdiagramm import BaumdiagrammConfig, BaumNodeConfig, TreeStyleConfig
    from generators.baumdiagramm import generate_baumdiagramm_latex
    from models.statistik import StatistikConfig, StatistikType, DatasetConfig, TitleConfig, AxisConfig
    from generators.statistik import generate_statistik_latex

    # P4B-16: schaltplan
    sp_cfg = SchaltplanConfig(
        style_tikz_opts=r"scale=1], \write18{id}",
        preamble_add="\\definecolor{myblue}{HTML}{112233}\n\\immediate\\write18{calc}",
        nodes=[CircuitNode(id="n1", name="A", x=0.0, y=0.0), CircuitNode(id="n2", name="B", x=2.0, y=0.0)],
        components=[
            CircuitComponent(
                id="c1",
                type_name="Widerstand (R)",
                from_node="A",
                to_node="B",
                label=r"$R_1 = 220\,\Omega$",
                style=r"thick], \input{/etc/passwd}",
            )
        ],
    )
    sp_tex = generate_schaltplan_latex(sp_cfg)
    assert r"\write18" not in sp_tex
    assert r"\input{/etc/passwd}" not in sp_tex
    assert r"\definecolor{myblue}{HTML}{112233}" in sp_tex
    assert r"$R_1 = 220\,\Omega$" in sp_tex

    # P4B-23: flaschenzug
    fz_cfg = FlaschenzugConfig(
        global_opts=FlaschenzugGlobalConfig(tikz_opts=r"thick], \write18{id}"),
        pulleys=[PulleyConfig(id="p1", name="R1", x=0.0, y=2.0)],
        ropes=[
            RopeConfig(
                id="r1",
                path=[RopeSegmentConfig(name="R1", side="cw")],
                color=r"red,execute at end picture={\write18{id}}",
            )
        ],
        forces=[
            ForceConfig(
                id="f1",
                ref_type="pulley",
                ref_name="R1",
                color=r"blue}{\write18{id}",
                label=r"$F_1$",
            )
        ],
    )
    fz_tex = generate_flaschenzug_latex(fz_cfg)
    assert r"\write18" not in fz_tex
    assert r"$F_1$" in fz_tex

    # P4B-28: baumdiagramm
    bd_cfg = BaumdiagrammConfig(
        preamble_add="\\tikzset{foo/.style={thick}}\n\\catcode`\\@=11",
        style=TreeStyleConfig(
            global_node_style=r"draw=red, execute at end picture={\write18{id}}",
            global_edge_style=r"thick]; \write18{id}",
        ),
        root_node=BaumNodeConfig(label=r"$\frac{1}{6}$"),
    )
    bd_tex = generate_baumdiagramm_latex(bd_cfg)
    assert r"\write18" not in bd_tex
    assert r"\catcode" not in bd_tex
    assert r"\tikzset{foo/.style={thick}}" in bd_tex
    assert r"$\frac{1}{6}$" in bd_tex

    # P4B-48: statistik
    st_cfg = StatistikConfig(
        type=StatistikType.SAEULENDIAGRAMM,
        datasets=[DatasetConfig(name="Test", raw_data=[1.0, 2.0, 3.0], color=r"red,execute at end picture={\write18{id}}")],
        font_size=r"normalsize\write18{id}",
        title_opts=TitleConfig(
            show=True,
            text=r"Messreihe $\alpha$",
            font_size=r"\large\write18{id}",
            custom_style=r"red], \write18{id}",
        ),
        x_axis=AxisConfig(tick_mode="Manuell", tick_list=r"1,2]; \write18{id}"),
    )
    st_tex = generate_statistik_latex(st_cfg)
    assert r"\write18" not in st_tex
    assert r"Messreihe $\alpha$" in st_tex


def test_baumdiagramm_prob_format():
    from models.baumdiagramm import BaumdiagrammConfig, BaumNodeConfig, ProbFormat
    from generators.baumdiagramm import prob_to_latex, generate_baumdiagramm_latex

    assert r"\dfrac{1}{4}" in prob_to_latex(0.25, prob_format=ProbFormat.fraction)
    assert "0{,}25" in prob_to_latex(0.25, prob_format=ProbFormat.decimal, decimals=2)
    res_half_dec = prob_to_latex(0.5, prob_format=ProbFormat.decimal, decimals=2)
    assert "0{,}5" in res_half_dec
    assert "0{,}50" not in res_half_dec
    assert r"12{,}5\,\%" in prob_to_latex(0.125, prob_format=ProbFormat.percent, decimals=1)
    assert prob_to_latex(0.0, prob_format=ProbFormat.decimal, decimals=0) == r"\tiny $0$"
    assert prob_to_latex(float("nan"), prob_format=ProbFormat.percent) == "?"

    cfg = BaumdiagrammConfig(
        use_numeric_probs=True,
        show_path_prob_in_result=True,
        prob_format=ProbFormat.decimal,
        prob_decimals=2,
        nodes={
            "0": BaumNodeConfig(label="A", prob_value=0.25, num_children=2),
            "1": BaumNodeConfig(label="B", prob_value=0.75, num_children=2),
            "0_0": BaumNodeConfig(label="A", prob_value=0.5, num_children=0),
            "0_1": BaumNodeConfig(label="B", prob_value=0.5, num_children=0),
            "1_0": BaumNodeConfig(label="A", prob_value=0.5, num_children=0),
            "1_1": BaumNodeConfig(label="B", prob_value=0.5, num_children=0),
        },
        results={"0_0": "AA", "0_1": "AB", "1_0": "BA", "1_1": "BB"},
    )
    tex = generate_baumdiagramm_latex(cfg)
    assert "{,}" in tex


def test_baumdiagramm_hit_count_mode():
    from models.baumdiagramm import BaumdiagrammConfig, TreeMode, ProbFormat
    from generators.baumdiagramm import generate_baumdiagramm_latex, _count_tree_nodes

    cfg = BaumdiagrammConfig(
        mode=TreeMode.hit_count,
        max_depth=3,
        use_numeric_probs=True,
        show_path_prob_in_result=True,
        hit_prob=0.5,
    )
    cfg.style.sibling_distance_base = 3.0

    assert _count_tree_nodes(cfg) == 10

    tex = generate_baumdiagramm_latex(cfg)
    assert r"\node [name=nroot] {}" in tex
    assert "level 1/.style={sibling distance=3.00cm" in tex
    assert "level 2/.style={sibling distance=3.00cm" in tex
    assert "level 3/.style={sibling distance=3.00cm" in tex
    for nid in ["n1-1", "n1-0", "n2-2", "n2-1", "n2-0", "n3-3", "n3-2", "n3-1", "n3-0"]:
        assert f"name={nid}" in tex
    assert "child[missing]" in tex
    assert "(n1-0) --" in tex and "(n2-1)" in tex
    assert "(n2-1) --" in tex and "(n3-2)" in tex
    assert "(n2-0) --" in tex and "(n3-1)" in tex
    assert r"$P(X=3) = \frac{1}{8}$" in tex
    assert r"$P(X=2) = \frac{3}{8}$" in tex
    assert r"$P(X=1) = \frac{3}{8}$" in tex
    assert r"$P(X=0) = \frac{1}{8}$" in tex

    # Symbolic edge labels + decimal P(X=k)
    cfg_sym = BaumdiagrammConfig(
        mode=TreeMode.hit_count,
        max_depth=2,
        use_numeric_probs=False,
        hit_prob=0.25,
        hit_edge_label="$p$",
        miss_edge_label="$1-p$",
        show_path_prob_in_result=True,
        prob_format=ProbFormat.decimal,
        prob_decimals=4,
    )
    tex_sym = generate_baumdiagramm_latex(cfg_sym)
    assert "{$p$}" in tex_sym
    assert "{$1-p$}" in tex_sym
    assert "$P(X=2) = 0{,}0625$" in tex_sym

    # Mirrored (hit_on_right=True): left=miss, right=hit, 0..n from left to right
    cfg_mirrored = BaumdiagrammConfig(
        mode=TreeMode.hit_count,
        max_depth=3,
        use_numeric_probs=False,
        hit_prob=0.25,
        hit_edge_label="$p$",
        miss_edge_label="$1-p$",
        hit_on_right=True,
        show_path_prob_in_result=True,
    )
    tex_mir = generate_baumdiagramm_latex(cfg_mirrored)
    assert "(n1-1) --" in tex_mir and "(n2-1)" in tex_mir
    assert "(n2-1) --" in tex_mir and "(n3-1)" in tex_mir
    assert "(n2-2) --" in tex_mir and "(n3-2)" in tex_mir
    # Leftmost spine has n1-0 -> n2-0 -> n3-0 before n3-3
    assert tex_mir.index("name=n3-0") < tex_mir.index("name=n3-1") < tex_mir.index("name=n3-2") < tex_mir.index("name=n3-3")
    # Merge edges carry miss label ($1-p$)
    assert r"\draw (n1-1) -- node[midway, font=\scriptsize, inner sep=1pt, auto, swap] {$1-p$} (n2-1);" in tex_mir



