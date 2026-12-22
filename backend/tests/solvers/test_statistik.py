# SPDX-License-Identifier: AGPL-3.0-or-later

import math
import pytest

from models.statistik import DatasetConfig, DataMode, StatistikConfig, StatistikType, AxisConfig, HistogramOptions
from generators.statistik import (
    calculate_params,
    parse_frequency_data,
    generate_histogram_tikz,
    _MAX_FREQ_COUNT_PER_ENTRY,
    _MAX_EXPANDED_DATA_LEN,
    _MAX_HISTOGRAM_BINS,
)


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


def test_statistik_violin_orientations_and_edge_cases(monkeypatch):
    import sys
    from models.statistik import (
        StatistikConfig,
        StatistikType,
        DatasetConfig,
        DataMode,
        AxisConfig,
        ViolinOptions,
        Orientation,
    )
    from generators.statistik import generate_violin_tikz, generate_statistik_latex

    # 1. Horizontal orientation with inner box and auto bounds
    cfg_horiz = StatistikConfig(
        type=StatistikType.VIOLIN,
        datasets=[
            DatasetConfig(name="A,B", raw_data=[1.0, 2.0, 2.5, 3.0, 4.0], color="blue"),
            DatasetConfig(name="C", data_mode=DataMode.FREQUENCY, freq_data_string="1:2; 2:3; 3:2", color="red"),
        ],
        x_axis=AxisConfig(min=None, max=None, label="Wert"),
        y_axis=AxisConfig(tick_mode="Automatisch", label="Gruppe"),
        violin_opts=ViolinOptions(orientation=Orientation.HORIZONTAL, violin_width=0.8, bandwidth=0.4, show_inner_box=True),
    )
    tikz_h = generate_violin_tikz(cfg_horiz)
    assert "boxplot/draw direction=x" in tikz_h
    assert "yticklabels={AB,C}" in tikz_h
    assert "boxplot prepared=" in tikz_h
    assert "-- cycle;" in tikz_h

    # 2. Vertical orientation without inner box, bandwidth=0 ('scott'), explicit bounds
    cfg_vert = StatistikConfig(
        type=StatistikType.VIOLIN,
        datasets=[
            DatasetConfig(name="V1", raw_data=[10.0, 12.0, 14.0, 15.0, 18.0], color="green"),
            DatasetConfig(name="Single", raw_data=[5.0]),  # < 2 points -> skipped
            DatasetConfig(name="NaNOnly", raw_data=[float("nan"), 1.0]),  # < 2 valid -> skipped
            DatasetConfig(name="Const", raw_data=[3.0, 3.0, 3.0]),  # singular KDE -> skipped
        ],
        x_axis=AxisConfig(tick_mode="Automatisch", label="Kategorie"),
        y_axis=AxisConfig(min=5.0, max=25.0, label="Messwert"),
        violin_opts=ViolinOptions(orientation=Orientation.VERTICAL, violin_width=0.9, bandwidth=0.0, show_inner_box=False),
    )
    tex_v = generate_statistik_latex(cfg_vert)
    assert "boxplot/draw direction=y" in tex_v
    assert "ymin=5.0, ymax=25.0" in tex_v
    assert "boxplot prepared=" not in tex_v
    assert tex_v.count("-- cycle;") == 1

    # 3. Empty data falls back to auto range 0..10
    cfg_empty = StatistikConfig(
        type=StatistikType.VIOLIN,
        datasets=[DatasetConfig(name="Empty", raw_data=[])],
        violin_opts=ViolinOptions(orientation=Orientation.VERTICAL),
    )
    tikz_empty = generate_violin_tikz(cfg_empty)
    assert "ymin=0, ymax=10" in tikz_empty
    assert r"\addplot" not in tikz_empty

    # 4. Missing scipy raises helpful ImportError
    monkeypatch.setitem(sys.modules, "scipy.stats", None)
    with pytest.raises(ImportError, match="scipy"):
        generate_violin_tikz(cfg_horiz)


def test_statistik_barchart_vertical_horizontal_and_helpers():
    from models.statistik import (
        StatistikConfig,
        StatistikType,
        DatasetConfig,
        DataMode,
        AxisConfig,
        BarChartOptions,
        BarWidthMode,
        Orientation,
        TitleConfig,
    )
    from generators.statistik.barchart import (
        _collect_unique_labels,
        _make_barchart_color_registry,
        _build_barchart_title_node,
        _resolve_bar_dimensions_in_boxes,
        generate_barchart_tikz,
    )

    # 1. Helper unit checks
    assert _collect_unique_labels([]) == ["1"]
    assert _collect_unique_labels([(["A", "B"], [1.0, 2.0]), (["B", "C"], [3.0, 4.0])]) == ["A", "B", "C"]

    color_defs, get_col = _make_barchart_color_registry()
    assert get_col("") == "black"
    assert get_col("#zzzzzz") == "black"
    assert get_col("blue!50!black") == "blue!50!black"
    assert get_col("red, execute at end picture={}") == "black"
    assert get_col("#112233") == "bcol0"
    assert get_col("#112233") == "bcol0"  # cached
    assert len(color_defs) == 1
    assert r"\definecolor{bcol0}{HTML}{112233}" in color_defs[0]

    # Title alignments and weights
    for align, expected_anchor in [("left", "south west"), ("right", "south east"), ("center", "south")]:
        cfg_t = StatistikConfig(
            title_opts=TitleConfig(show=True, text="Titel", align=align, font_weight="italic", color="#1e293b")
        )
        node = _build_barchart_title_node(cfg_t, 5.0, 4.0, 10.0, get_col)
        assert f"anchor={expected_anchor}" in node
        assert r"\itshape" in node

    cfg_no_title = StatistikConfig(title_opts=TitleConfig(show=False, text="Hidden"))
    assert _build_barchart_title_node(cfg_no_title, 5.0, 4.0, 10.0, get_col) == ""

    # Bar dimensions in CM vs BOXES mode
    opts_cm = BarChartOptions(width_mode=BarWidthMode.CM, bar_width=0.6, bar_gap=0.4, margin_boxes=1.5)
    w_b, g_b, m_b = _resolve_bar_dimensions_in_boxes(opts_cm, 0.5, BarWidthMode.CM)
    assert math.isclose(w_b, 1.2, abs_tol=1e-6)
    assert math.isclose(g_b, 0.8, abs_tol=1e-6)
    assert m_b == 1.5

    # 2. Vertical multi-dataset barchart with vertical_labels, large values (>= 100), CM mode, category_colors, no grid
    cfg_vert = StatistikConfig(
        type=StatistikType.SAEULENDIAGRAMM,
        datasets=[
            DatasetConfig(
                name="2025",
                data_mode=DataMode.FREQUENCY,
                freq_data_string="A: 60; B: 120",
                color="#2563eb",
                category_colors={"B": "#dc2626"},
            ),
            DatasetConfig(
                name="2026",
                data_mode=DataMode.FREQUENCY,
                freq_data_string="A: 40; B: 90",
                color="#16a34a",
            ),
        ],
        x_axis=AxisConfig(label="Kategorie"),
        y_axis=AxisConfig(min=0.0, max=None, step=20.0, label="Wert", ticks_show=True, majorticklabels=True),
        barchart_opts=BarChartOptions(
            orientation=Orientation.VERTICAL,
            width_mode=BarWidthMode.CM,
            show_grid=False,
            show_values=True,
            vertical_labels=True,
            opacity=60.0,
        ),
        title_opts=TitleConfig(show=True, text="Vergleich", align="left", font_weight="bold"),
    )
    tikz_v = generate_barchart_tikz(cfg_vert)
    assert "% Kästchengitter" not in tikz_v
    assert "rotate=90" in tikz_v
    assert "below=38pt" in tikz_v
    assert "at (-26pt," in tikz_v
    assert "anchor=south west" in tikz_v
    assert r"\definecolor{bcol0}{HTML}{2563EB}" in tikz_v
    assert "fill opacity=0.60" in tikz_v

    # 3. Horizontal multi-dataset barchart with grid, values, vertical_labels, explicit xmax, titles
    cfg_horiz_multi = StatistikConfig(
        type=StatistikType.SAEULENDIAGRAMM,
        datasets=[
            DatasetConfig(name="D1", data_mode=DataMode.FREQUENCY, freq_data_string="Mo: 3; Di: 5", color="#0ea5e9"),
            DatasetConfig(name="D2", data_mode=DataMode.FREQUENCY, freq_data_string="Mo: 2; Di: 4", color="orange"),
        ],
        x_axis=AxisConfig(min=0.0, max=8.0, step=1.0, label="Anzahl", ticks_show=True, majorticklabels=True),
        y_axis=AxisConfig(label="Tag"),
        barchart_opts=BarChartOptions(
            orientation=Orientation.HORIZONTAL,
            width_mode=BarWidthMode.BOXES,
            show_grid=True,
            show_values=True,
            vertical_labels=True,
            opacity=85.0,
        ),
        title_opts=TitleConfig(show=True, text="Balken", align="right", font_weight="normal"),
    )
    tikz_hm = generate_barchart_tikz(cfg_horiz_multi)
    assert "% Kästchengitter (quadratisch)" in tikz_hm
    assert "% Balken" in tikz_hm
    assert "node[right=2pt," in tikz_hm
    assert "rotate=90" in tikz_hm
    assert "anchor=south east" in tikz_hm

    # 4. Horizontal single-dataset barchart without vertical_labels and auto xmax
    cfg_horiz_single = StatistikConfig(
        type=StatistikType.SAEULENDIAGRAMM,
        datasets=[
            DatasetConfig(name="D1", data_mode=DataMode.FREQUENCY, freq_data_string="X: 2; Y: 0", color="teal"),
        ],
        x_axis=AxisConfig(min=0.0, max=None, step=1.0),
        barchart_opts=BarChartOptions(
            orientation=Orientation.HORIZONTAL,
            show_grid=False,
            show_values=False,
            vertical_labels=False,
        ),
    )
    tikz_hs = generate_barchart_tikz(cfg_horiz_single)
    assert "node[left=5pt," in tikz_hs
    assert "% Kästchengitter" not in tikz_hs


def test_statistik_parsing_helpers_and_barchart_modes():
    from models.statistik import DatasetConfig, DataMode
    from generators.statistik.parsing import (
        _sanitize_font_size_cmd,
        _sanitize_tick_list,
        _sanitize_label,
        _format_coord_lbl,
        _format_num_val,
        calculate_params,
        get_dataset_data,
        parse_barchart_data,
        parse_frequency_data,
    )

    # _sanitize_font_size_cmd
    assert _sanitize_font_size_cmd("") == "normalsize"
    assert _sanitize_font_size_cmd(r"\Large") == "Large"
    assert _sanitize_font_size_cmd("invalidcmd", default=r"\small") == "small"

    # _sanitize_tick_list
    assert _sanitize_tick_list("") == ""
    assert _sanitize_tick_list("   ") == ""
    assert _sanitize_tick_list("1, 2; 3") == ""
    assert _sanitize_tick_list("1, 2]") == ""
    assert _sanitize_tick_list(r"\frac{1}{2") == ""
    assert _sanitize_tick_list("a, b, c") == ""
    assert _sanitize_tick_list(r"0, \frac{1}{2},   1") == r"0, \frac{1}{2}, 1"

    # _sanitize_label, _format_coord_lbl, _format_num_val
    assert _sanitize_label(" A, {B} ") == "A B"
    assert _format_coord_lbl("Note 1") == "{Note 1}"
    assert _format_coord_lbl("Note1") == "Note1"
    assert _format_num_val(3.0) == "3"
    assert _format_num_val(2.5000) == "2.5"

    # parse_frequency_data edge cases
    assert parse_frequency_data("1,5:2\n\ninvalid\n3,2") == [1.5, 1.5, 3.0, 3.0]

    # get_dataset_data
    ds_freq = DatasetConfig(data_mode=DataMode.FREQUENCY, freq_data_string="2:3", raw_data=[9.0])
    assert get_dataset_data(ds_freq) == [2.0, 2.0, 2.0]
    ds_raw = DatasetConfig(data_mode=DataMode.RAW, raw_data=[4.0, 5.0])
    assert get_dataset_data(ds_raw) == [4.0, 5.0]

    # calculate_params edge cases
    assert calculate_params([]) is None
    assert calculate_params([float("nan"), float("nan")]) is None
    p_single = calculate_params([7.0, float("nan")])
    assert p_single is not None
    assert p_single.mean == 7.0
    assert p_single.std_dev == 0.0
    assert p_single.variance == 0.0

    # parse_barchart_data: frequency mode with invalid lines & bar_labels_string override
    ds_bc_freq = DatasetConfig(
        data_mode=DataMode.FREQUENCY,
        freq_data_string="Mo: 3\n\ninvalid\nDi: abc\nMi, 4.5",
        bar_labels_string="Montag, Mittwoch",
    )
    assert parse_barchart_data(ds_bc_freq) == (["Montag", "Mittwoch"], [3.0, 4.5])

    # parse_barchart_data: raw mode with custom labels matching raw_data -> direct heights
    ds_bc_direct = DatasetConfig(
        data_mode=DataMode.RAW,
        raw_data_string="10, 20",
        raw_data=[10.0, 20.0],
        bar_labels_string="A, B",
    )
    assert parse_barchart_data(ds_bc_direct) == (["A", "B"], [10.0, 20.0])

    # parse_barchart_data: raw mode numeric Urliste (counts occurrences sorted)
    ds_bc_num = DatasetConfig(data_mode=DataMode.RAW, raw_data_string="3, 1, 2, 1, 2.5, 1")
    assert parse_barchart_data(ds_bc_num) == (["1", "2", "2.5", "3"], [3.0, 1.0, 1.0, 1.0])

    # parse_barchart_data: raw mode categorical Urliste (preserves encounter order)
    ds_bc_cat = DatasetConfig(data_mode=DataMode.RAW, raw_data_string="Mo, Di, Di, Mi, Mo")
    assert parse_barchart_data(ds_bc_cat) == (["Mo", "Di", "Mi"], [2.0, 2.0, 1.0])

    # parse_barchart_data: fallback to raw_data without raw_data_string
    ds_bc_fb_lbl = DatasetConfig(data_mode=DataMode.RAW, raw_data=[5.0, 6.0], bar_labels_string="X, Y")
    assert parse_barchart_data(ds_bc_fb_lbl) == (["X", "Y"], [5.0, 6.0])
    ds_bc_fb_idx = DatasetConfig(data_mode=DataMode.RAW, raw_data=[5.0, 6.0])
    assert parse_barchart_data(ds_bc_fb_idx) == (["1", "2"], [5.0, 6.0])

    # parse_barchart_data: completely empty dataset
    assert parse_barchart_data(DatasetConfig(data_mode=DataMode.RAW)) == ([], [])
