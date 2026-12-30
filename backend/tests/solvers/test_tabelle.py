# SPDX-License-Identifier: AGPL-3.0-or-later

import pytest
from pydantic import ValidationError

from generators.tabelle import (
    build_tabelle_result,
    collect_required_packages,
    compute_value_table,
    escape_latex_text,
    format_cell_content,
    format_german_number,
    render_gap,
    render_table_snippet,
    wrap_math_content,
)
from models.tabelle import (
    ColumnAlign,
    ColumnConfig,
    ColumnType,
    FreeTableConfig,
    FunctionSeries,
    GapStyle,
    OutputMode,
    TabelleConfig,
    TabelleMode,
    TableStyle,
    TableStyleConfig,
    ValueOrientation,
    ValueTableConfig,
)


class TestEscapingAndFormatting:
    def test_escape_all_ten_latex_special_chars(self):
        raw = r"\{}$&#^_~%"
        escaped = escape_latex_text(raw)
        assert r"\textbackslash{}" in escaped
        assert r"\{" in escaped
        assert r"\}" in escaped
        assert r"\$" in escaped
        assert r"\&" in escaped
        assert r"\#" in escaped
        assert r"\textasciicircum{}" in escaped
        assert r"\_" in escaped
        assert r"\textasciitilde{}" in escaped
        assert r"\%" in escaped

    def test_wrap_math_no_double_dollars(self):
        assert wrap_math_content("x^2 + 1") == "$x^2 + 1$"
        assert wrap_math_content("$x^2 + 1$") == "$x^2 + 1$"
        assert wrap_math_content("   ") == ""
        assert wrap_math_content("$$") == ""

    def test_format_german_number(self):
        assert format_german_number(-1.5, decimals=2, trim_trailing_zeros=True) == "-1{,}5"
        assert format_german_number(2.0, decimals=2, trim_trailing_zeros=True) == "2"
        assert format_german_number(2.0, decimals=2, trim_trailing_zeros=False) == "2{,}00"
        assert format_german_number(-0.0, decimals=2, trim_trailing_zeros=True) == "0"

    def test_format_cell_content_header_bold(self):
        assert format_cell_content("Größe", ColumnType.TEXT, is_header=True, bold_header=True) == r"\textbf{Größe}"
        assert format_cell_content("Größe", ColumnType.TEXT, is_header=True, bold_header=False) == "Größe"
        assert format_cell_content("f(x)", ColumnType.MATH, is_header=True, bold_header=True) == r"$\mathbf{f(x)}$"
        assert format_cell_content("x^2", ColumnType.MATH, is_header=False, bold_header=True) == "$x^2$"

    def test_render_gap_styles(self):
        assert render_gap(GapStyle.EMPTY, 2.5, "$4$") == ""
        assert render_gap(GapStyle.LINE, 3.0, "$4$") == r"\rule{3em}{0.4pt}"
        assert render_gap(GapStyle.PHANTOM, 2.5, "$4$") == r"\phantom{$4$}"


class TestValueTable:
    def test_horizontal_multiple_functions(self):
        cfg = ValueTableConfig(
            functions=[
                FunctionSeries(label="f(x)", expression="x^2"),
                FunctionSeries(label="g(x)", expression="2*x + 1"),
            ],
            orientation=ValueOrientation.HORIZONTAL,
            x_mode="range",
            x_start=-1,
            x_end=2,
            x_step=1,
        )
        data = compute_value_table(cfg)
        assert data.header_row is True
        assert data.header_col is True
        assert data.rows[0] == ["x", "-1", "0", "1", "2"]
        assert data.rows[1] == ["f(x)", "1", "0", "1", "4"]
        assert data.rows[2] == ["g(x)", "-1", "1", "3", "5"]
        assert data.warnings == []

    def test_vertical_orientation(self):
        cfg = ValueTableConfig(
            functions=[FunctionSeries(label="f(x)", expression="x^2")],
            orientation=ValueOrientation.VERTICAL,
            x_mode="range",
            x_start=0,
            x_end=2,
            x_step=1,
        )
        data = compute_value_table(cfg)
        assert data.header_row is True
        assert data.header_col is False
        assert data.rows == [
            ["x", "f(x)"],
            ["0", "0"],
            ["1", "1"],
            ["2", "4"],
        ]

    def test_x_mode_list_and_german_comma(self):
        cfg = ValueTableConfig(
            functions=[FunctionSeries(label="f(x)", expression="x / 2")],
            x_mode="list",
            x_values_text="-1,5; 0; 1,5",
            decimals=2,
            trim_trailing_zeros=True,
        )
        data = compute_value_table(cfg)
        assert data.rows[0] == ["x", "-1{,}5", "0", "1{,}5"]
        assert data.rows[1] == ["f(x)", "-0{,}75", "0", "0{,}75"]

    def test_domain_gap_produces_warning_without_crash(self):
        cfg = ValueTableConfig(
            functions=[FunctionSeries(label="h(x)", expression="1/x")],
            x_mode="range",
            x_start=-1,
            x_end=1,
            x_step=1,
        )
        data = compute_value_table(cfg)
        assert data.rows[1] == ["h(x)", "-1", "--", "1"]
        assert len(data.warnings) == 1
        assert "Definitionslücke" in data.warnings[0]

    def test_trim_trailing_zeros_false(self):
        cfg = ValueTableConfig(
            functions=[FunctionSeries(label="f(x)", expression="x")],
            x_mode="range",
            x_start=0,
            x_end=1,
            x_step=0.5,
            decimals=2,
            trim_trailing_zeros=False,
        )
        data = compute_value_table(cfg)
        assert data.rows[0] == ["x", "0{,}00", "0{,}50", "1{,}00"]


class TestRendererAndPackages:
    def test_booktabs_style_and_packages(self):
        style = TableStyleConfig(style=TableStyle.BOOKTABS, array_stretch=1.3)
        cols = [ColumnConfig(align=ColumnAlign.LEFT), ColumnConfig(align=ColumnAlign.CENTER)]
        snippet = render_table_snippet(
            [["A", "B"], ["1", "2"]],
            cols,
            header_row=True,
            header_col=False,
            gap_cells=[],
            output_mode=OutputMode.SOLUTION,
            style_cfg=style,
        )
        assert r"\toprule" in snippet
        assert r"\midrule" in snippet
        assert r"\bottomrule" in snippet
        assert r"\begin{tblr}{" in snippet
        assert "colspec = {X[l,m] X[c,m]}" in snippet
        assert r"\end{tblr}" in snippet
        pkgs = collect_required_packages(style, cols)
        assert "tabularray" in pkgs
        assert "booktabs" in pkgs
        assert "float" not in pkgs

    def test_grid_student_gaps_only_in_student_mode(self):
        style = TableStyleConfig(style=TableStyle.GRID, gap_style=GapStyle.LINE, gap_line_width_em=2.5)
        cols = [ColumnConfig(align=ColumnAlign.CENTER), ColumnConfig(align=ColumnAlign.CENTER)]
        rows = [["A", "B"], ["1", "2"]]

        student_snip = render_table_snippet(
            rows, cols, header_row=True, header_col=False, gap_cells=["1:1"], output_mode=OutputMode.STUDENT, style_cfg=style
        )
        sol_snip = render_table_snippet(
            rows, cols, header_row=True, header_col=False, gap_cells=["1:1"], output_mode=OutputMode.SOLUTION, style_cfg=style
        )
        assert r"\rule{2.5em}{0.4pt}" in student_snip
        assert "hlines," in student_snip
        assert "vlines," in student_snip
        assert r"\hline\hline" not in student_snip
        assert "colspec = {X[c,m] X[c,m]}" in student_snip
        assert r"\rule" not in sol_snip
        assert "2" in sol_snip

    def test_zebra_and_table_env_caption_label(self):
        style = TableStyleConfig(
            style=TableStyle.ZEBRA,
            zebra_bg_color="#E2E8F0",
            wrap_table_env=True,
            caption="Messwerte & Ergebnisse",
            label="tab:messwerte 1",
            array_stretch=1.0,
        )
        cols = [ColumnConfig(align=ColumnAlign.PARAGRAPH, width_cm=3.0), ColumnConfig(align=ColumnAlign.RIGHT)]
        snippet = render_table_snippet(
            [["K", "V"], ["A", "1"], ["B", "2"], ["C", "3"]],
            cols,
            header_row=True,
            header_col=False,
            gap_cells=[],
            output_mode=OutputMode.SOLUTION,
            style_cfg=style,
        )
        assert r"\begin{table}[H]" in snippet
        assert r"\definecolor{tblZebraBg}{HTML}{E2E8F0}" in snippet
        assert "row{3} = {bg=tblZebraBg}" in snippet
        assert "colspec = {Q[l,m,wd=3cm] X[r,m]}" in snippet
        assert r"\caption{Messwerte \& Ergebnisse}" in snippet
        assert r"\label{tab:messwerte-1}" in snippet

        pkgs = collect_required_packages(style, cols)
        assert set(["tabularray", "xcolor", "float"]).issubset(set(pkgs))

    def test_fixed_width_columns_tblr(self):
        style = TableStyleConfig(style=TableStyle.BOOKTABS)
        cols = [
            ColumnConfig(align=ColumnAlign.LEFT, width_cm=2.0),
            ColumnConfig(align=ColumnAlign.CENTER, width_cm=3.0),
            ColumnConfig(align=ColumnAlign.RIGHT, width_cm=2.5),
        ]
        snippet = render_table_snippet(
            [["L", "M", "R"], ["a", "b", "c"]],
            cols,
            header_row=True,
            header_col=False,
            gap_cells=[],
            output_mode=OutputMode.SOLUTION,
            style_cfg=style,
        )
        assert "colspec = {Q[l,m,wd=2cm] Q[c,m,wd=3cm] Q[r,m,wd=2.5cm]}" in snippet

    def test_manual_row_height_cm_overrides_rowsep(self):
        style = TableStyleConfig(style=TableStyle.GRID, row_height_cm=1.0, array_stretch=1.8)
        cols = [ColumnConfig(align=ColumnAlign.CENTER), ColumnConfig(align=ColumnAlign.CENTER)]
        snippet = render_table_snippet(
            [["A", "B"], ["1", "2"]],
            cols,
            header_row=True,
            header_col=False,
            gap_cells=[],
            output_mode=OutputMode.SOLUTION,
            style_cfg=style,
        )
        assert "rowsep" not in snippet
        assert "row{1} = {ht=1cm}" in snippet
        assert "row{2} = {ht=1cm}" in snippet

        fallback_style = TableStyleConfig(style=TableStyle.GRID, row_height_cm=None, array_stretch=1.8)
        fallback_snippet = render_table_snippet(
            [["A", "B"], ["1", "2"]],
            cols,
            header_row=True,
            header_col=False,
            gap_cells=[],
            output_mode=OutputMode.SOLUTION,
            style_cfg=fallback_style,
        )
        assert "rowsep = 3.6pt," in fallback_snippet

    def test_per_row_heights_cm_override_global_default(self):
        style = TableStyleConfig(style=TableStyle.GRID, row_height_cm=1.0)
        cols = [ColumnConfig(align=ColumnAlign.CENTER), ColumnConfig(align=ColumnAlign.CENTER)]
        snippet = render_table_snippet(
            [["H1", "H2"], ["A", "1"], ["B", "2"]],
            cols,
            header_row=True,
            header_col=False,
            gap_cells=[],
            output_mode=OutputMode.SOLUTION,
            style_cfg=style,
            row_heights_cm=[0.8, None, 2.5],
        )
        assert "row{1} = {ht=0.8cm}" in snippet
        assert "row{2} = {ht=1cm}" in snippet
        assert "row{3} = {ht=2.5cm}" in snippet
        assert "rowsep" not in snippet

    def test_build_tabelle_result_contains_latex_and_snippet(self):
        cfg = TabelleConfig(mode=TabelleMode.VALUE_TABLE)
        res = build_tabelle_result(cfg)
        assert r"\documentclass" in res.latex
        assert r"\UseTblrLibrary{booktabs}" in res.latex
        assert r"\begin{tblr}{" in res.snippet
        assert r"\documentclass" not in res.snippet
        assert res.computed_table is not None


class TestValidationGuards:
    def test_invalid_hex_color_rejected(self):
        with pytest.raises(ValidationError):
            TableStyleConfig(header_bg_color="red")

    def test_invalid_gap_key_rejected(self):
        with pytest.raises(ValidationError):
            FreeTableConfig(gap_cells=["invalid"])

    def test_too_many_value_table_points_rejected(self):
        with pytest.raises(ValidationError):
            ValueTableConfig(x_mode="range", x_start=0, x_end=200, x_step=1)
