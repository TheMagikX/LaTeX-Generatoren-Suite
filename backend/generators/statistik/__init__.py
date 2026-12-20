# SPDX-License-Identifier: AGPL-3.0-or-later

from core.latex_document import (
    LatexDocumentSpec,
    font_input,
    latex_input,
    render_latex_document,
)
from models.statistik import StatistikConfig, StatistikType

from .axis_helpers import (
    _apply_axis_ticks,
    _apply_grid,
    _apply_title,
    compute_boxplot_positions,
    tex_color,
)
from .barchart import generate_barchart_tikz
from .boxplot import generate_boxplot_tikz
from .histogram import _MAX_HISTOGRAM_BINS, generate_histogram_tikz
from .parsing import (
    _ALLOWED_FONT_SIZES,
    _MAX_EXPANDED_DATA_LEN,
    _MAX_FREQ_COUNT_PER_ENTRY,
    _SAFE_TICK_LIST_RE,
    _format_coord_lbl,
    _format_num_val,
    _sanitize_font_size_cmd,
    _sanitize_label,
    _sanitize_tick_list,
    calculate_params,
    get_dataset_data,
    parse_barchart_data,
    parse_frequency_data,
)
from .summenkurve import _MAX_SUMMENKURVE_POINTS, generate_summenkurve_tikz
from .violin import _N_VIOLIN, generate_violin_tikz


def generate_statistik_latex(config: StatistikConfig) -> str:
    safe_font_size = _sanitize_font_size_cmd(config.font_size, "normalsize")
    body_parts = [
        rf"\begin{{tikzpicture}}[font=\{safe_font_size}]",
    ]

    if config.type == StatistikType.BOXPLOT:
        body_parts.append(generate_boxplot_tikz(config))
    elif config.type == StatistikType.HISTOGRAMM:
        body_parts.append(generate_histogram_tikz(config))
    elif config.type == StatistikType.SAEULENDIAGRAMM:
        body_parts.append(generate_barchart_tikz(config))
    elif config.type == StatistikType.SUMMENKURVE:
        body_parts.append(generate_summenkurve_tikz(config))
    elif config.type == StatistikType.VIOLIN:
        body_parts.append(generate_violin_tikz(config))
    else:
        body_parts.append(generate_histogram_tikz(config))

    body_parts.append(r"\end{tikzpicture}")

    full_tikz = "\n".join(body_parts)
    color_defs = []
    clean_body_lines = []
    for line in full_tikz.splitlines():
        if line.strip().startswith(r"\definecolor"):
            color_defs.append(line.strip())
        else:
            clean_body_lines.append(line)
    clean_body = "\n".join(clean_body_lines)

    return render_latex_document(
        LatexDocumentSpec(
            body=clean_body,
            class_options=("tikz", "border=2mm"),
            preamble_parts=(
                latex_input("Pakete.tex"),
                latex_input("TikZ.tex"),
                latex_input("commands.tex"),
                font_input(config.font_family),
                r"\usepackage{pgfplots}",
                r"\usepgfplotslibrary{statistics}",
                r"\pgfplotsset{compat=1.18}",
                *color_defs,
            ),
        )
    )


__all__ = [
    "generate_statistik_latex",
    "generate_boxplot_tikz",
    "generate_histogram_tikz",
    "generate_barchart_tikz",
    "generate_summenkurve_tikz",
    "generate_violin_tikz",
    "parse_frequency_data",
    "parse_barchart_data",
    "get_dataset_data",
    "calculate_params",
    "compute_boxplot_positions",
    "tex_color",
    "_apply_axis_ticks",
    "_apply_title",
    "_apply_grid",
    "_sanitize_font_size_cmd",
    "_sanitize_tick_list",
    "_sanitize_label",
    "_format_coord_lbl",
    "_format_num_val",
    "_ALLOWED_FONT_SIZES",
    "_SAFE_TICK_LIST_RE",
    "_MAX_FREQ_COUNT_PER_ENTRY",
    "_MAX_EXPANDED_DATA_LEN",
    "_MAX_HISTOGRAM_BINS",
    "_MAX_SUMMENKURVE_POINTS",
    "_N_VIOLIN",
]
