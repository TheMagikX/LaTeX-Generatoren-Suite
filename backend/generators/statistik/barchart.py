# SPDX-License-Identifier: AGPL-3.0-or-later

import math
from typing import Callable, Dict, List, Tuple

from core.latex_document import SAFE_XCOLOR_EXPR_RE, sanitize_tikz_options
from models.statistik import BarWidthMode, Orientation, StatistikConfig

from .parsing import (
    _format_num_val,
    _sanitize_font_size_cmd,
    _sanitize_label,
    parse_barchart_data,
)


def _collect_unique_labels(parsed_datasets: List[Tuple[List[str], List[float]]]) -> List[str]:
    """Collect all unique labels across datasets in original encounter order."""
    all_labels: List[str] = []
    seen = set()
    for labels, _ in parsed_datasets:
        for lbl in labels:
            if lbl not in seen:
                seen.add(lbl)
                all_labels.append(lbl)
    return all_labels or ["1"]


def _make_barchart_color_registry() -> Tuple[List[str], Callable[[str], str]]:
    """Manage LaTeX \\definecolor declarations for hex colors used in a barchart."""
    color_defs: List[str] = []
    defined_colors: Dict[str, str] = {}
    color_counter = 0

    def get_tex_color_name(raw_col: str) -> str:
        nonlocal color_counter
        if not raw_col or not isinstance(raw_col, str):
            return "black"
        cleaned_col = raw_col.strip()
        if cleaned_col.startswith('#') and len(cleaned_col) == 7:
            hex_clean = cleaned_col[1:].upper()
            try:
                int(hex_clean, 16)
            except ValueError:
                return "black"
            if hex_clean in defined_colors:
                return defined_colors[hex_clean]
            name = f"bcol{color_counter}"
            color_counter += 1
            color_defs.append(f"\\definecolor{{{name}}}{{HTML}}{{{hex_clean}}}")
            defined_colors[hex_clean] = name
            return name
        if SAFE_XCOLOR_EXPR_RE.match(cleaned_col):
            return cleaned_col
        return "black"

    return color_defs, get_tex_color_name


def _build_barchart_title_node(
    config: StatistikConfig,
    cx: float,
    cy: float,
    w_tot: float,
    get_tex_color_name: Callable[[str], str],
) -> str:
    if not (
        hasattr(config, "title_opts")
        and config.title_opts
        and config.title_opts.show
        and config.title_opts.text
        and config.title_opts.text.strip()
    ):
        return ""
    t_text = config.title_opts.text.strip()
    weight_cmd = ""
    if config.title_opts.font_weight == "bold":
        weight_cmd = r"\bfseries"
    elif config.title_opts.font_weight == "italic":
        weight_cmd = r"\itshape"
    font_size_cmd = f"\\{_sanitize_font_size_cmd(config.title_opts.font_size, 'large')}"
    col_name = get_tex_color_name(config.title_opts.color or "#1e293b")

    align = config.title_opts.align or "center"
    if align == "left":
        tx = 0.0
        anchor = "south west"
    elif align == "right":
        tx = w_tot
        anchor = "south east"
    else:
        tx = w_tot / 2.0
        anchor = "south"

    safe_custom = sanitize_tikz_options(config.title_opts.custom_style or "")
    custom = f", {safe_custom}" if safe_custom else ""
    return (
        f"    \\node[above=8pt, anchor={anchor}, font={font_size_cmd}{weight_cmd}, "
        f"text={col_name}, align={align}{custom}] at ({tx:.4f}cm, {cy:.4f}cm) {{{t_text}}};\n"
    )


def _resolve_bar_dimensions_in_boxes(
    barchart_opts,
    box_size_cm: float,
    width_mode,
) -> Tuple[float, float, float]:
    """Return (bar_width_boxes, bar_gap_boxes, margin_boxes)."""
    if width_mode in ("boxes", BarWidthMode.BOXES):
        w_boxes = float(getattr(barchart_opts, "bar_width_boxes", 2.0) or 2.0)
        g_boxes = float(getattr(barchart_opts, "bar_gap_boxes", 1.0) or 1.0)
        m_boxes = float(getattr(barchart_opts, "margin_boxes", 1.0) or 1.0)
    else:
        w_cm = float(barchart_opts.bar_width or 0.6)
        g_cm = float(getattr(barchart_opts, "bar_gap", 0.4) or 0.4)
        w_boxes = max(round(w_cm / box_size_cm, 2), 0.2)
        g_boxes = max(round(g_cm / box_size_cm, 2), 0.0)
        m_boxes = float(getattr(barchart_opts, "margin_boxes", 1.0) or 1.0)
    return w_boxes, g_boxes, m_boxes


def _render_vertical_barchart(
    config: StatistikConfig,
    parsed_datasets: List[Tuple[List[str], List[float]]],
    all_labels: List[str],
    get_tex_color_name: Callable[[str], str],
    width_mode,
    show_grid: bool,
    show_values: bool,
    vertical_labels: bool,
    opacity_val: float,
) -> List[str]:
    """Render TikZ lines for a vertical bar chart (Säulendiagramm)."""
    n_cats = len(all_labels)
    n_datasets = max(len(config.datasets), 1)

    all_vals = [v for _, vals in parsed_datasets for v in vals]
    max_val = max(all_vals) if all_vals else 6.0
    ymin_val = config.y_axis.min if config.y_axis.min is not None else 0.0
    step = config.y_axis.step if config.y_axis.step > 0 else 1.0
    # 1 step on Y-axis = 2 Kästchen => delta per box = step / 2
    delta_box = step / 2.0

    steps_needed = math.ceil((max_val - ymin_val) / step) + 1
    auto_ymax = ymin_val + max(1, steps_needed) * step

    if config.y_axis.max is not None and config.y_axis.max > ymin_val:
        target_ymax = config.y_axis.max
    else:
        target_ymax = auto_ymax

    n_boxes_y = max(1, int(math.ceil((target_ymax - ymin_val) / delta_box)))
    # Make sure grid height ends at a full step if user left ymax auto
    if config.y_axis.max is None and n_boxes_y % 2 != 0:
        n_boxes_y += 1

    ymax_val = ymin_val + n_boxes_y * delta_box

    # Kästchen size in cm (strictly quadratic)
    box_size_cm = max(config.height_cm / n_boxes_y, 0.1)
    w_boxes, g_boxes, m_boxes = _resolve_bar_dimensions_in_boxes(
        config.barchart_opts, box_size_cm, width_mode
    )

    # Horizontal Kästchen count
    if n_datasets > 1:
        cat_width_boxes = n_datasets * w_boxes
        n_boxes_x = 2 * m_boxes + n_cats * cat_width_boxes + (n_cats - 1) * g_boxes
    else:
        cat_width_boxes = w_boxes
        n_boxes_x = 2 * m_boxes + n_cats * w_boxes + (n_cats - 1) * g_boxes

    n_grid_x = max(1, int(math.ceil(n_boxes_x)))
    total_w_cm = n_grid_x * box_size_cm
    total_h_cm = n_boxes_y * box_size_cm

    lines: List[str] = []

    # 1) Grid (Kästchengitter)
    if show_grid:
        lines.append("    % Kästchengitter (1 Schritt = 2 Kästchen, quadratisch)")
        lines.append(
            f"    \\draw[black!25, line width=0.4pt, step={box_size_cm:.4f}cm] "
            f"(0, 0) grid ({total_w_cm:.4f}cm, {total_h_cm:.4f}cm);"
        )

    # 2) Bars
    lines.append("    % Säulen")
    for j, cat_lbl in enumerate(all_labels):
        if n_datasets > 1:
            cat_start_box = m_boxes + j * (n_datasets * w_boxes + g_boxes)
        else:
            cat_start_box = m_boxes + j * (w_boxes + g_boxes)

        for k, ds in enumerate(config.datasets):
            parsed_labels, parsed_vals = parsed_datasets[k]
            val_map = dict(zip(parsed_labels, parsed_vals))
            val = val_map.get(cat_lbl, 0.0)

            h_box = max(0.0, 2.0 * (val - ymin_val) / step)
            b_left_box = cat_start_box + k * w_boxes
            b_right_box = b_left_box + w_boxes

            x1 = b_left_box * box_size_cm
            x2 = b_right_box * box_size_cm
            y1 = 0.0
            y2 = h_box * box_size_cm

            # Category custom color or dataset base color
            ds_cat_colors = getattr(ds, 'category_colors', {}) or {}
            raw_col = ds_cat_colors.get(cat_lbl, ds.color or '#3b82f6')
            col_name = get_tex_color_name(raw_col)

            if h_box > 0:
                lines.append(
                    f"    \\draw[fill={col_name}, fill opacity={opacity_val:.2f}, "
                    f"draw={col_name}!90!black, draw opacity=1, line width=0.8pt] "
                    f"({x1:.4f}cm, {y1:.4f}cm) rectangle ({x2:.4f}cm, {y2:.4f}cm);"
                )

            if show_values and h_box > 0:
                x_mid = (x1 + x2) / 2.0
                lines.append(
                    f"    \\node[above=2pt, font=\\small, text=black] "
                    f"at ({x_mid:.4f}cm, {y2:.4f}cm) {{{_format_num_val(val)}}};"
                )

        # Category Label below X-axis
        cat_mid_cm = (cat_start_box + cat_width_boxes / 2.0) * box_size_cm
        san_cat = _sanitize_label(cat_lbl)
        if vertical_labels:
            lines.append(
                f"    \\node[anchor=east, rotate=90, text=black] at ({cat_mid_cm:.4f}cm, -5pt) {{{san_cat}}};"
            )
        else:
            lines.append(
                f"    \\node[below=5pt, text=black, align=center] at ({cat_mid_cm:.4f}cm, 0) {{{san_cat}}};"
            )

    # 3) Axes
    lines.append("    % Achsen")
    arrow_top_cm = total_h_cm + 0.35
    lines.append(
        f"    \\draw[-{{Stealth[length=6pt, width=5pt]}}, line width=1.4pt] "
        f"(0, 0) -- (0, {arrow_top_cm:.4f}cm);"
    )
    lines.append(f"    \\draw[line width=1.4pt] (0, 0) -- ({total_w_cm:.4f}cm, 0);")

    # Y-Axis Ticks & Labels
    n_steps_y = int(n_boxes_y / 2)
    for i in range(n_steps_y + 1):
        cur_val = ymin_val + i * step
        if cur_val > ymax_val + 1e-6:
            break
        y_tick_cm = i * 2.0 * box_size_cm
        if config.y_axis.ticks_show:
            lines.append(
                f"    \\draw[line width=1.2pt] (-3pt, {y_tick_cm:.4f}cm) -- (3pt, {y_tick_cm:.4f}cm);"
            )
        if config.y_axis.majorticklabels:
            lines.append(
                f"    \\node[left=4pt, font=\\normalsize, text=black] "
                f"at (0, {y_tick_cm:.4f}cm) {{{_format_num_val(cur_val)}}};"
            )

    # Axis Titles
    if config.y_axis.label and config.y_axis.label.strip():
        y_offset = "-26pt" if (ymax_val >= 100 or ymin_val <= -10) else "-22pt"
        lines.append(
            f"    \\node[rotate=90, anchor=south, font=\\normalsize, text=black] "
            f"at ({y_offset}, {total_h_cm / 2.0:.4f}cm) {{{config.y_axis.label.strip()}}};"
        )
    if config.x_axis.label and config.x_axis.label.strip():
        x_label_dist = "38pt" if vertical_labels else "22pt"
        lines.append(
            f"    \\node[below={x_label_dist}, font=\\normalsize] "
            f"at ({total_w_cm / 2.0:.4f}cm, 0) {{{config.x_axis.label.strip()}}};"
        )

    # Title
    title_code = _build_barchart_title_node(
        config, total_w_cm / 2.0, total_h_cm, total_w_cm, get_tex_color_name
    )
    if title_code:
        lines.append(title_code)

    return lines


def _render_horizontal_barchart(
    config: StatistikConfig,
    parsed_datasets: List[Tuple[List[str], List[float]]],
    all_labels: List[str],
    get_tex_color_name: Callable[[str], str],
    width_mode,
    show_grid: bool,
    show_values: bool,
    vertical_labels: bool,
    opacity_val: float,
) -> List[str]:
    """Render TikZ lines for a horizontal bar chart (Balkendiagramm)."""
    n_cats = len(all_labels)
    n_datasets = max(len(config.datasets), 1)

    all_vals = [v for _, vals in parsed_datasets for v in vals]
    max_val = max(all_vals) if all_vals else 6.0
    xmin_val = config.x_axis.min if config.x_axis.min is not None else 0.0
    step = config.x_axis.step if config.x_axis.step > 0 else 1.0
    delta_box = step / 2.0

    steps_needed = math.ceil((max_val - xmin_val) / step) + 1
    auto_xmax = xmin_val + max(1, steps_needed) * step

    if config.x_axis.max is not None and config.x_axis.max > xmin_val:
        target_xmax = config.x_axis.max
    else:
        target_xmax = auto_xmax

    n_boxes_x = max(1, int(math.ceil((target_xmax - xmin_val) / delta_box)))
    if config.x_axis.max is None and n_boxes_x % 2 != 0:
        n_boxes_x += 1

    xmax_val = xmin_val + n_boxes_x * delta_box

    # Kästchen size in cm (strictly quadratic)
    box_size_cm = max(config.width_cm / n_boxes_x, 0.1)
    w_boxes, g_boxes, m_boxes = _resolve_bar_dimensions_in_boxes(
        config.barchart_opts, box_size_cm, width_mode
    )

    if n_datasets > 1:
        cat_height_boxes = n_datasets * w_boxes
        n_boxes_y = 2 * m_boxes + n_cats * cat_height_boxes + (n_cats - 1) * g_boxes
    else:
        cat_height_boxes = w_boxes
        n_boxes_y = 2 * m_boxes + n_cats * w_boxes + (n_cats - 1) * g_boxes

    n_grid_y = max(1, int(math.ceil(n_boxes_y)))
    total_w_cm = n_boxes_x * box_size_cm
    total_h_cm = n_grid_y * box_size_cm

    lines: List[str] = []

    if show_grid:
        lines.append("    % Kästchengitter (quadratisch)")
        lines.append(
            f"    \\draw[black!25, line width=0.4pt, step={box_size_cm:.4f}cm] "
            f"(0, 0) grid ({total_w_cm:.4f}cm, {total_h_cm:.4f}cm);"
        )

    lines.append("    % Balken")
    for j, cat_lbl in enumerate(all_labels):
        # Top-down or bottom-up: bottom-up ordering
        if n_datasets > 1:
            cat_start_box = m_boxes + (n_cats - 1 - j) * (n_datasets * w_boxes + g_boxes)
        else:
            cat_start_box = m_boxes + (n_cats - 1 - j) * (w_boxes + g_boxes)

        for k, ds in enumerate(config.datasets):
            parsed_labels, parsed_vals = parsed_datasets[k]
            val_map = dict(zip(parsed_labels, parsed_vals))
            val = val_map.get(cat_lbl, 0.0)

            w_box_val = max(0.0, 2.0 * (val - xmin_val) / step)
            b_bottom_box = cat_start_box + k * w_boxes
            b_top_box = b_bottom_box + w_boxes

            x1 = 0.0
            x2 = w_box_val * box_size_cm
            y1 = b_bottom_box * box_size_cm
            y2 = b_top_box * box_size_cm

            ds_cat_colors = getattr(ds, 'category_colors', {}) or {}
            raw_col = ds_cat_colors.get(cat_lbl, ds.color or '#3b82f6')
            col_name = get_tex_color_name(raw_col)

            if w_box_val > 0:
                lines.append(
                    f"    \\draw[fill={col_name}, fill opacity={opacity_val:.2f}, "
                    f"draw={col_name}!90!black, draw opacity=1, line width=0.8pt] "
                    f"({x1:.4f}cm, {y1:.4f}cm) rectangle ({x2:.4f}cm, {y2:.4f}cm);"
                )

            if show_values and w_box_val > 0:
                y_mid = (y1 + y2) / 2.0
                lines.append(
                    f"    \\node[right=2pt, font=\\small, text=black] "
                    f"at ({x2:.4f}cm, {y_mid:.4f}cm) {{{_format_num_val(val)}}};"
                )

        cat_mid_cm = (cat_start_box + cat_height_boxes / 2.0) * box_size_cm
        san_cat = _sanitize_label(cat_lbl)
        if vertical_labels:
            lines.append(
                f"    \\node[anchor=east, rotate=90, text=black] at (-5pt, {cat_mid_cm:.4f}cm) {{{san_cat}}};"
            )
        else:
            lines.append(
                f"    \\node[left=5pt, text=black, align=right] at (0, {cat_mid_cm:.4f}cm) {{{san_cat}}};"
            )

    lines.append("    % Achsen")
    arrow_right_cm = total_w_cm + 0.35
    lines.append(
        f"    \\draw[-{{Stealth[length=6pt, width=5pt]}}, line width=1.4pt] "
        f"(0, 0) -- ({arrow_right_cm:.4f}cm, 0);"
    )
    lines.append(f"    \\draw[line width=1.4pt] (0, 0) -- (0, {total_h_cm:.4f}cm);")

    # X-Axis Ticks & Labels
    n_steps_x = int(n_boxes_x / 2)
    for i in range(n_steps_x + 1):
        cur_val = xmin_val + i * step
        if cur_val > xmax_val + 1e-6:
            break
        x_tick_cm = i * 2.0 * box_size_cm
        if config.x_axis.ticks_show:
            lines.append(
                f"    \\draw[line width=1.2pt] ({x_tick_cm:.4f}cm, -3pt) -- ({x_tick_cm:.4f}cm, 3pt);"
            )
        if config.x_axis.majorticklabels:
            lines.append(
                f"    \\node[below=4pt, font=\\normalsize, text=black] "
                f"at ({x_tick_cm:.4f}cm, 0) {{{_format_num_val(cur_val)}}};"
            )

    if config.x_axis.label and config.x_axis.label.strip():
        lines.append(
            f"    \\node[anchor=north west, font=\\normalsize] "
            f"at ({arrow_right_cm:.4f}cm, 0) {{{config.x_axis.label.strip()}}};"
        )
    if config.y_axis.label and config.y_axis.label.strip():
        lines.append(
            f"    \\node[above=8pt, font=\\normalsize] "
            f"at (0, {total_h_cm:.4f}cm) {{{config.y_axis.label.strip()}}};"
        )

    title_code = _build_barchart_title_node(
        config, total_w_cm / 2.0, total_h_cm, total_w_cm, get_tex_color_name
    )
    if title_code:
        lines.append(title_code)

    return lines


def generate_barchart_tikz(config: StatistikConfig) -> str:
    is_vertical = config.barchart_opts.orientation == Orientation.VERTICAL
    parsed_datasets = [parse_barchart_data(ds) for ds in config.datasets]
    all_labels = _collect_unique_labels(parsed_datasets)
    color_defs, get_tex_color_name = _make_barchart_color_registry()

    width_mode = getattr(config.barchart_opts, "width_mode", BarWidthMode.BOXES)
    show_grid = getattr(config.barchart_opts, "show_grid", True)
    show_values = getattr(config.barchart_opts, "show_values", False)
    vertical_labels = getattr(config.barchart_opts, "vertical_labels", False)
    raw_opacity = getattr(config.barchart_opts, "opacity", 75.0)
    opacity_val = max(0.0, min(1.0, float(raw_opacity if raw_opacity is not None else 75.0) / 100.0))

    renderer = _render_vertical_barchart if is_vertical else _render_horizontal_barchart
    lines = renderer(
        config=config,
        parsed_datasets=parsed_datasets,
        all_labels=all_labels,
        get_tex_color_name=get_tex_color_name,
        width_mode=width_mode,
        show_grid=show_grid,
        show_values=show_values,
        vertical_labels=vertical_labels,
        opacity_val=opacity_val,
    )

    latex_parts = []
    if color_defs:
        latex_parts.append('\n'.join(color_defs) + '\n')
    latex_parts.append('\n'.join(lines))

    return '\n'.join(latex_parts)
