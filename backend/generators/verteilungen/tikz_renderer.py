# SPDX-License-Identifier: AGPL-3.0-or-later

from dataclasses import dataclass
import math
import re
from types import SimpleNamespace
from typing import Callable, Dict, List, Optional, Tuple

from core.latex_document import (
    SAFE_XCOLOR_EXPR_RE,
    _DANGEROUS_TEX_INJECTION_RE,
    _DANGEROUS_TIKZ_KEY_RE,
    _has_balanced_braces,
    LatexDocumentSpec,
    font_input,
    latex_input,
    render_latex_document,
    sanitize_tikz_options,
)
from generators.statistik.axis_helpers import _apply_grid, _apply_title, tex_color
from generators.statistik.parsing import (
    _sanitize_font_size_cmd,
    _sanitize_tick_list,
)
from models.verteilungen import (
    DistributionType,
    FillPattern,
    HighlightMode,
    OutputMode,
    VerteilungenAxisConfig,
    VerteilungenConfig,
)

from .solver import ComputedDistribution, _fmt_de_tex, compute_distribution

_ALLOWED_LINE_WIDTHS = frozenset({
    "ultra thin",
    "very thin",
    "thin",
    "semithick",
    "thick",
    "very thick",
    "ultra thick",
})
_SAFE_LINE_WIDTH_PT_RE = re.compile(r"^line width=\d+(?:\.\d+)?pt$")

_ALLOWED_LINE_STYLES = frozenset({
    "solid",
    "dashed",
    "dotted",
    "densely dashed",
    "loosely dashed",
    "densely dotted",
    "loosely dotted",
    "dashdotted",
    "dashdotdotted",
})

_UNESCAPED_PERCENT_RE = re.compile(r"(?<!\\)%")
_MAX_TICK_COUNT = 25


@dataclass(frozen=True)
class _ResolvedVisibility:
    show_highlight: bool
    show_values: bool
    show_critical_labels: bool
    show_mu_sigma: bool
    show_legend: bool


def _resolve_visibility(config: VerteilungenConfig) -> _ResolvedVisibility:
    is_task = config.output_mode == OutputMode.TASK
    if not is_task:
        return _ResolvedVisibility(
            show_highlight=True,
            show_values=True,
            show_critical_labels=True,
            show_mu_sigma=True,
            show_legend=bool(config.annotations.show_legend),
        )
    tv = config.task_visibility
    return _ResolvedVisibility(
        show_highlight=not tv.hide_highlight,
        show_values=not tv.hide_values,
        show_critical_labels=not tv.hide_critical_labels,
        show_mu_sigma=not tv.hide_mu_sigma,
        show_legend=False,
    )


def _sanitize_tex_text(text: str, strip_delimiters: bool = False) -> str:
    """Reject dangerous TeX primitives, unescaped comments, newlines, and unbalanced braces."""
    if not text or not isinstance(text, str):
        return ""
    cleaned = " ".join(text.replace("\r", " ").replace("\n", " ").split()).strip()
    if not cleaned:
        return ""
    if _DANGEROUS_TEX_INJECTION_RE.search(cleaned) or _DANGEROUS_TIKZ_KEY_RE.search(cleaned):
        return ""
    if _UNESCAPED_PERCENT_RE.search(cleaned):
        return ""
    if not _has_balanced_braces(cleaned):
        return ""
    if strip_delimiters:
        cleaned = cleaned.replace("{", "").replace("}", "")
    return cleaned


def _sanitize_axis_label(label: str, default: str) -> str:
    if not label or not label.strip():
        return default
    safe = _sanitize_tex_text(label)
    return safe if safe else default


def _sanitize_line_width(value: str, default: str = "very thick") -> str:
    if not value or not isinstance(value, str):
        return default
    cleaned = value.strip()
    if cleaned in _ALLOWED_LINE_WIDTHS or _SAFE_LINE_WIDTH_PT_RE.match(cleaned):
        return cleaned
    return default


def _sanitize_line_style(value: str, default: str = "solid") -> str:
    if not value or not isinstance(value, str):
        return default
    cleaned = value.strip()
    if cleaned in _ALLOWED_LINE_STYLES:
        return cleaned
    return default


def _make_color_registry() -> Tuple[List[str], Callable[[str], str]]:
    """Register HTML hex colors as \\definecolor{vcolN}{HTML}{RRGGBB} for clean TikZ output."""
    color_defs: List[str] = []
    defined: Dict[str, str] = {}
    counter = 0

    def resolve_color(raw_col: str) -> str:
        nonlocal counter
        if not raw_col or not isinstance(raw_col, str):
            return "blue"
        cleaned = raw_col.strip()
        if cleaned.startswith("#") and len(cleaned) == 7:
            hex_clean = cleaned[1:].upper()
            try:
                int(hex_clean, 16)
            except ValueError:
                return tex_color(raw_col)
            if hex_clean in defined:
                return defined[hex_clean]
            name = f"vcol{counter}"
            counter += 1
            color_defs.append(f"\\definecolor{{{name}}}{{HTML}}{{{hex_clean}}}")
            defined[hex_clean] = name
            return name
        if SAFE_XCOLOR_EXPR_RE.match(cleaned):
            return tex_color(cleaned)
        return "blue"

    return color_defs, resolve_color


def _fmt_coord_num(val: float, decimals: int = 6) -> str:
    if not math.isfinite(val) or abs(val) < 1e-12:
        return "0"
    s = f"{val:.{decimals}f}"
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s if s != "-0" else "0"


def _build_explicit_ticks(
    axis: VerteilungenAxisConfig,
    a_min: float,
    a_max: float,
    step: float,
    integer_aligned: bool = False,
) -> Optional[str]:
    if axis.tick_mode == "Manuell":
        safe = _sanitize_tick_list(axis.tick_list)
        return safe if safe else None

    if not math.isfinite(step) or step <= 0.0:
        return None

    # Compute first tick >= a_min aligned cleanly to multiples of step
    if integer_aligned and step >= 1.0 and float(step).is_integer():
        step_val = float(int(round(step)))
        first = math.ceil((a_min - 1e-9) / step_val) * step_val
    else:
        first = math.ceil((a_min - 1e-9) / step) * step
        step_val = step

    ticks: List[str] = []
    cur = first
    guard = 0
    while cur <= a_max + 1e-9 and guard < _MAX_TICK_COUNT:
        if cur >= a_min - 1e-9:
            ticks.append(_fmt_coord_num(cur, decimals=6))
        cur += step_val
        guard += 1

    if not ticks:
        return None
    return ",".join(ticks)


def _format_prob_tex(prob: float, decimals: int, as_percent: bool) -> str:
    if as_percent:
        pct_decimals = max(0, decimals - 2) if decimals >= 3 else decimals
        return rf"{_fmt_de_tex(prob * 100.0, decimals=pct_decimals, strip_trailing=False)}\,\%"
    return _fmt_de_tex(prob, decimals=decimals, strip_trailing=False)


def _fill_style_opts(color_name: str, opacity: float, pattern: FillPattern) -> List[str]:
    op_val = max(0.0, min(1.0, float(opacity) / 100.0))
    if pattern == FillPattern.SOLID:
        return [f"fill={color_name}", f"fill opacity={op_val:.2f}"]
    tint = max(0.05, min(0.30, op_val * 0.35))
    pat = pattern.value
    return [
        f"fill={color_name}",
        f"fill opacity={tint:.2f}",
        f"postaction={{pattern={pat}, pattern color={color_name}}}",
    ]


def _render_axis_options(
    config: VerteilungenConfig,
    computed: ComputedDistribution,
    vis: _ResolvedVisibility,
) -> List[str]:
    is_binom = config.distribution_type == DistributionType.BINOMIAL
    default_xlabel = "$k$" if is_binom else "$x$"
    default_ylabel = "$P(X = k)$" if is_binom else r"$\varphi(x)$"
    if is_binom and computed.bars_grouped:
        default_ylabel = "Dichte"

    opts = [
        f"xmin={_fmt_coord_num(computed.x_min)}",
        f"xmax={_fmt_coord_num(computed.x_max)}",
        f"ymin={_fmt_coord_num(computed.y_min)}",
        f"ymax={_fmt_coord_num(computed.y_max)}",
        "axis x line*=bottom, axis y line=left",
        "set layers=verteilungen",
        "scale only axis",
        f"width={config.style.width_cm:.2f}cm",
        f"height={config.style.height_cm:.2f}cm",
        "scaled x ticks=false",
        "scaled y ticks=false",
        "xticklabel style={/pgf/number format/fixed, /pgf/number format/precision=6, /pgf/number format/use comma, /pgf/number format/1000 sep={}}",
        "yticklabel style={/pgf/number format/fixed, /pgf/number format/precision=6, /pgf/number format/use comma, /pgf/number format/1000 sep={}}",
        "clip=true",
    ]
    if config.x_axis.show_label:
        xlabel = _sanitize_axis_label(config.x_axis.label, default_xlabel)
        opts.append(f"xlabel={{{xlabel}}}")
    if config.y_axis.show_label:
        ylabel = _sanitize_axis_label(config.y_axis.label, default_ylabel)
        opts.append(f"ylabel={{{ylabel}}}")

    if not config.x_axis.majorticklabels:
        opts.append("xticklabels={}")
    if not config.x_axis.ticks_show:
        opts.append("xtick style={draw=none}")
    x_ticks = _build_explicit_ticks(
        config.x_axis,
        computed.x_min,
        computed.x_max,
        computed.x_step,
        integer_aligned=is_binom,
    )
    if x_ticks:
        opts.append(f"xtick={{{x_ticks}}}")

    if not config.y_axis.majorticklabels:
        opts.append("yticklabels={}")
    if not config.y_axis.ticks_show:
        opts.append("ytick style={draw=none}")
    y_ticks = _build_explicit_ticks(
        config.y_axis,
        computed.y_min,
        computed.y_max,
        computed.y_step,
        integer_aligned=False,
    )
    if y_ticks:
        opts.append(f"ytick={{{y_ticks}}}")

    # Reuse Statistik's _apply_grid helper
    _apply_grid(opts, config)

    # Reuse Statistik's _apply_title helper with sanitized title text & custom style
    if config.title_opts and config.title_opts.show and config.title_opts.text:
        safe_title = _sanitize_tex_text(config.title_opts.text)
        if safe_title:
            safe_title_opts = config.title_opts.model_copy(
                update={
                    "text": safe_title,
                    "custom_style": sanitize_tikz_options(config.title_opts.custom_style or ""),
                }
            )
            _apply_title(opts, SimpleNamespace(title_opts=safe_title_opts))

    if vis.show_legend:
        legend_pos = config.annotations.legend_pos
        opts.append(f"legend pos={legend_pos}")
        opts.append("legend cell align=left")
        opts.append("legend style={fill=white, fill opacity=0.9, text opacity=1, draw=black!20, font=\\footnotesize}")

    return opts


def _coords_str(pairs: List[Tuple[float, float]], y_decimals: int = 6) -> str:
    return " ".join(f"({_fmt_coord_num(x, 6)}, {_fmt_coord_num(y, y_decimals)})" for x, y in pairs)


def generate_verteilungen_latex(
    config: VerteilungenConfig,
    precomputed: Optional[ComputedDistribution] = None,
) -> str:
    """Render a standalone XeLaTeX/TikZ/PGFPlots document for a distribution config."""
    computed = precomputed if precomputed is not None else compute_distribution(config)
    vis = _resolve_visibility(config)
    color_defs, resolve_color = _make_color_registry()

    is_binom = config.distribution_type == DistributionType.BINOMIAL
    hl = config.highlight
    ann = config.annotations
    safe_font_size = _sanitize_font_size_cmd(config.style.font_size, "normalsize")

    bar_col = resolve_color(config.style.bar_color)
    hl_col = resolve_color(hl.color)
    curve_col = resolve_color(config.normal_overlay.color if is_binom else config.style.curve_color)

    axis_opts = _render_axis_options(config, computed, vis)
    axis_opts_str = ",\n    ".join(axis_opts)

    plot_lines: List[str] = [
        rf"\begin{{tikzpicture}}[font=\{safe_font_size}]",
        f"\\begin{{axis}}[\n    {axis_opts_str}\n]",
    ]

    # 1) Binomial bars (centered on integers k, unitless bar width = axis units in compat=1.18)
    if is_binom and computed.bars:
        bar_w = _fmt_coord_num(computed.bar_group_size * config.style.bar_width_ratio, decimals=4)
        base_opacity = max(0.0, min(1.0, float(config.style.bar_fill_opacity) / 100.0))
        has_hl_bars = vis.show_highlight and hl.mode != HighlightMode.NONE and any(b.highlighted for b in computed.bars)

        if has_hl_bars:
            normal_bars = [(b.x, b.height) for b in computed.bars if not b.highlighted]
            hl_bars = [(b.x, b.height) for b in computed.bars if b.highlighted]
        else:
            normal_bars = [(b.x, b.height) for b in computed.bars]
            hl_bars = []

        if normal_bars:
            normal_opts = [
                "ybar",
                f"bar width={bar_w}",
                "bar shift=0pt",
                f"draw={bar_col}",
                f"fill={bar_col}",
                f"fill opacity={base_opacity:.2f}",
            ]
            if not vis.show_legend:
                normal_opts.append("forget plot")
            plot_lines.append(
                f"    \\addplot[{', '.join(normal_opts)}] coordinates {{{_coords_str(normal_bars)}}};"
            )
            if vis.show_legend:
                n_val = config.binomial.n
                p_tex = _fmt_de_tex(config.binomial.p, decimals=4)
                plot_lines.append(rf"    \addlegendentry{{$B({n_val};\,{p_tex})$}}")

        if hl_bars:
            hl_opts = [
                "ybar",
                f"bar width={bar_w}",
                "bar shift=0pt",
                f"draw={hl_col}!85!black",
                *_fill_style_opts(hl_col, hl.fill_opacity, hl.fill_pattern),
            ]
            if not vis.show_legend:
                hl_opts.append("forget plot")
            plot_lines.append(
                f"    \\addplot[{', '.join(hl_opts)}] coordinates {{{_coords_str(hl_bars)}}};"
            )
            if vis.show_legend and computed.bounds_label_tex:
                plot_lines.append(rf"    \addlegendentry{{${computed.bounds_label_tex}$}}")

    # 2) Shaded area under normal curve (NORMAL mode or BINOMIAL overlay with show_normal_overlay_area)
    should_shade_normal = (
        vis.show_highlight
        and hl.mode != HighlightMode.NONE
        and computed.normal_curve_active
        and bool(computed.highlight_regions)
        and ((not is_binom) or hl.show_normal_overlay_area)
    )
    if should_shade_normal:
        area_fill_opts = [
            "draw=none",
            *_fill_style_opts(hl_col, hl.fill_opacity, hl.fill_pattern),
            "forget plot",
        ]
        for idx, region in enumerate(computed.highlight_regions):
            pts = [(pt.x, pt.y) for pt in region.curve_points]
            if len(pts) < 2:
                continue
            opts_copy = list(area_fill_opts)
            if idx == 0 and vis.show_legend and not is_binom and computed.bounds_label_tex:
                opts_copy.remove("forget plot")
            plot_lines.append(
                f"    \\addplot[{', '.join(opts_copy)}] coordinates {{{_coords_str(pts)}}} \\closedcycle;"
            )
            if idx == 0 and vis.show_legend and not is_binom and computed.bounds_label_tex:
                plot_lines.append(rf"    \addlegendentry{{${computed.bounds_label_tex}$}}")

    # 3) Normal density curve (primary curve in NORMAL mode or overlay in BINOMIAL mode)
    if computed.normal_curve_active and len(computed.normal_curve) >= 2:
        lw_raw = config.normal_overlay.line_width if is_binom else config.style.curve_line_width
        ls_raw = config.normal_overlay.line_style if is_binom else config.style.curve_line_style
        lw = _sanitize_line_width(lw_raw, "very thick")
        ls = _sanitize_line_style(ls_raw, "solid")
        curve_opts = [f"color={curve_col}", lw, ls]
        if not vis.show_legend:
            curve_opts.append("forget plot")
        pts = [(pt.x, pt.y) for pt in computed.normal_curve]
        plot_lines.append(
            f"    \\addplot[{', '.join(curve_opts)}] coordinates {{{_coords_str(pts)}}};"
        )
        if vis.show_legend:
            mu_tex = _fmt_de_tex(computed.metrics.mu, decimals=2)
            sig_tex = _fmt_de_tex(computed.metrics.sigma, decimals=2)
            lbl = rf"$\mathcal{{N}}({mu_tex};\,{sig_tex}^2)$"
            plot_lines.append(rf"    \addlegendentry{{{lbl}}}")

    # 4) Vertical mu and sigma reference lines
    if vis.show_mu_sigma and ann.show_mu_line and not (is_binom and computed.metrics.sigma == 0.0):
        mu = computed.metrics.mu
        if computed.x_min <= mu <= computed.x_max:
            mu_x = _fmt_coord_num(mu)
            mu_tex = _fmt_de_tex(mu, decimals=2)
            y_top = _fmt_coord_num(computed.y_max * 0.94)
            plot_lines.append(
                f"    \\draw[dashed, black!70, line width=0.8pt] "
                f"(axis cs:{mu_x}, 0) -- (axis cs:{mu_x}, {_fmt_coord_num(computed.y_max)});"
            )
            plot_lines.append(
                f"    \\node[font=\\scriptsize, fill=white, fill opacity=0.85, text opacity=1, "
                f"inner sep=1.2pt, anchor=north] at (axis cs:{mu_x}, {y_top}) {{$\\mu = {mu_tex}$}};"
            )

    if vis.show_mu_sigma and ann.show_sigma_lines and computed.metrics.sigma > 0.0:
        mu = computed.metrics.mu
        sig = computed.metrics.sigma
        for j in range(1, ann.sigma_lines_count + 1):
            for sign, sym in ((-1, "-"), (1, "+")):
                sx = mu + sign * j * sig
                if computed.x_min <= sx <= computed.x_max:
                    sx_str = _fmt_coord_num(sx)
                    lbl_tex = rf"\mu {sym} \sigma" if j == 1 else rf"\mu {sym} {j}\sigma"
                    y_lbl = _fmt_coord_num(computed.y_max * 0.80)
                    plot_lines.append(
                        f"    \\draw[dotted, black!55, line width=0.7pt] "
                        f"(axis cs:{sx_str}, 0) -- (axis cs:{sx_str}, {_fmt_coord_num(computed.y_max * 0.86)});"
                    )
                    plot_lines.append(
                        f"    \\node[font=\\tiny, fill=white, fill opacity=0.85, text opacity=1, "
                        f"inner sep=1pt, anchor=south] at (axis cs:{sx_str}, {y_lbl}) {{${lbl_tex}$}};"
                    )

    # 5) Critical boundary lines & labels (and vertical line for NORMAL single_value)
    draw_boundaries = (
        vis.show_critical_labels
        and hl.mode != HighlightMode.NONE
        and (hl.show_boundary_lines or (not is_binom and hl.mode == HighlightMode.SINGLE_VALUE))
    )
    if draw_boundaries:
        for bl in computed.boundary_lines:
            if bl.x < computed.x_min - 1e-9 or bl.x > computed.x_max + 1e-9:
                continue
            bx = _fmt_coord_num(bl.x)
            line_style = "solid" if (not is_binom and hl.mode == HighlightMode.SINGLE_VALUE) else "densely dashed"
            plot_lines.append(
                f"    \\draw[{line_style}, color={hl_col}!85!black, line width=0.9pt] "
                f"(axis cs:{bx}, 0) -- (axis cs:{bx}, {_fmt_coord_num(computed.y_max * 0.90)});"
            )
            if bl.label_tex:
                anchor = "south west" if bl.kind == "lower" else ("south east" if bl.kind == "upper" else "south")
                plot_lines.append(
                    f"    \\node[font=\\scriptsize, text={hl_col}!85!black, fill=white, fill opacity=0.85, "
                    f"text opacity=1, inner sep=1pt, anchor={anchor}] "
                    f"at (axis cs:{bx}, {_fmt_coord_num(computed.y_max * 0.03)}) {{${bl.label_tex}$}};"
                )

    # 6) Bar value labels (only when ungrouped and <= 45 bars)
    if (
        is_binom
        and vis.show_values
        and ann.show_bar_values
        and not computed.bars_grouped
        and len(computed.bars) <= 45
    ):
        min_thr = ann.bar_value_min_threshold
        dec = ann.bar_value_decimals
        for bar in computed.bars:
            if bar.height < min_thr:
                continue
            val_tex = _fmt_de_tex(bar.height, decimals=dec, strip_trailing=False)
            plot_lines.append(
                f"    \\node[above=1pt, font=\\scriptsize, text=black!85] "
                f"at (axis cs:{_fmt_coord_num(bar.x)}, {_fmt_coord_num(bar.height, 6)}) {{${val_tex}$}};"
            )

    # 7) Optional alpha label for two-sided outer region
    if (
        vis.show_critical_labels
        and vis.show_highlight
        and hl.show_alpha_label
        and hl.mode == HighlightMode.TWO_SIDED_OUTER
    ):
        raw_alpha = hl.alpha_label_text or ""
        if not raw_alpha.strip():
            safe_alpha = r"\frac{\alpha}{2}"
        else:
            stripped_alpha = raw_alpha.strip()
            if stripped_alpha.startswith("$") and stripped_alpha.endswith("$") and len(stripped_alpha) >= 2:
                stripped_alpha = stripped_alpha[1:-1].strip()
            safe_alpha = _sanitize_tex_text(stripped_alpha)
        if safe_alpha:
            y_pos = computed.y_max * (0.28 if hl.alpha_label_pos == "above" else 0.08)
            if computed.x_min < hl.a:
                x_left = (computed.x_min + min(hl.a, computed.x_max)) / 2.0
                plot_lines.append(
                    f"    \\node[font=\\scriptsize, text={hl_col}!90!black, fill=white, fill opacity=0.85, "
                    f"text opacity=1, inner sep=1.5pt, rounded corners=1pt] "
                    f"at (axis cs:{_fmt_coord_num(x_left)}, {_fmt_coord_num(y_pos)}) {{${safe_alpha}$}};"
                )
            if hl.b < computed.x_max:
                x_right = (max(hl.b, computed.x_min) + computed.x_max) / 2.0
                plot_lines.append(
                    f"    \\node[font=\\scriptsize, text={hl_col}!90!black, fill=white, fill opacity=0.85, "
                    f"text opacity=1, inner sep=1.5pt, rounded corners=1pt] "
                    f"at (axis cs:{_fmt_coord_num(x_right)}, {_fmt_coord_num(y_pos)}) {{${safe_alpha}$}};"
                )

    # 8) Probability box label (never shown if values or highlight are hidden in TASK mode)
    if (
        vis.show_values
        and vis.show_highlight
        and hl.show_probability_label
        and hl.mode != HighlightMode.NONE
        and computed.bounds_label_tex
    ):
        lines_tex: List[str] = []
        exact_p = computed.metrics.exact_probability
        normal_p = computed.metrics.normal_probability
        if is_binom and exact_p is not None:
            p_str = _format_prob_tex(exact_p, hl.probability_decimals, hl.probability_as_percent)
            lines_tex.append(rf"$P({computed.bounds_label_tex}) \approx {p_str}$")
            if computed.normal_curve_active and normal_p is not None:
                pn_str = _format_prob_tex(normal_p, hl.probability_decimals, hl.probability_as_percent)
                cc_tag = r"\text{ (SK)}" if computed.metrics.continuity_correction_applied else ""
                lines_tex.append(rf"$P_{{\mathcal{{N}}}}{cc_tag} \approx {pn_str}$")
        elif (not is_binom) and normal_p is not None:
            p_str = _format_prob_tex(normal_p, hl.probability_decimals, hl.probability_as_percent)
            op = "=" if hl.mode == HighlightMode.SINGLE_VALUE else r"\approx"
            lines_tex.append(rf"$P({computed.bounds_label_tex}) {op} {p_str}$")

        if lines_tex:
            place_left = (vis.show_legend and ann.legend_pos == "north east") or (hl.mode == HighlightMode.RIGHT_TAIL)
            rel_x = "0.03" if place_left else "0.97"
            anchor = "north west" if place_left else "north east"
            align = "left" if place_left else "right"
            box_body = r" \\ ".join(lines_tex)
            plot_lines.append(
                f"    \\node[anchor={anchor}, align={align}, font=\\small, "
                f"fill=white, fill opacity=0.9, text opacity=1, draw=black!20, "
                f"rounded corners=1.5pt, inner sep=3pt] "
                f"at (rel axis cs:{rel_x}, 0.96) {{{box_body}}};"
            )

    plot_lines.append(r"\end{axis}")
    plot_lines.append(r"\end{tikzpicture}")

    body = "\n".join(plot_lines)

    return render_latex_document(
        LatexDocumentSpec(
            body=body,
            class_options=("tikz", "border=2mm"),
            preamble_parts=(
                latex_input("Pakete.tex"),
                latex_input("TikZ.tex"),
                latex_input("commands.tex"),
                font_input(config.font_family),
                r"\usepackage{pgfplots}",
                r"\usepgfplotslibrary{statistics}",
                r"\usetikzlibrary{patterns}",
                r"\pgfplotsset{compat=1.18}",
                r"\pgfplotsset{layers/verteilungen/.define layer set={axis background,axis grid,main,axis ticks,axis lines,axis tick labels,axis descriptions,axis foreground}{}}",
                *color_defs,
            ),
        )
    )
