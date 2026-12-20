# SPDX-License-Identifier: AGPL-3.0-or-later

import math

import numpy as np

from models.statistik import DatasetParams, Orientation, StatistikConfig

from .axis_helpers import (
    _apply_axis_ticks,
    _apply_grid,
    _apply_title,
    compute_boxplot_positions,
    tex_color,
)
from .parsing import calculate_params, get_dataset_data

_N_VIOLIN = 80  # KDE evaluation points per violin


def generate_violin_tikz(config: StatistikConfig) -> str:
    try:
        from scipy.stats import gaussian_kde
    except ImportError:
        raise ImportError(
            "Das Violin-Plot-Diagramm benötigt scipy. Bitte 'pip install scipy' ausführen und den Server neu starten."
        )
    is_horizontal = config.violin_opts.orientation == Orientation.HORIZONTAL
    positions = compute_boxplot_positions(len(config.datasets), config.violin_opts.violin_width)
    pos_str = ",".join(f"{p:.4f}" for p in positions)
    label_str = ",".join(d.name.replace(",", "") for d in config.datasets)

    all_data = [x for ds in config.datasets for x in get_dataset_data(ds)]
    if all_data:
        data_min = min(all_data)
        data_max = max(all_data)
        pad = (data_max - data_min) * 0.15 or 1.0
        auto_min = math.floor(data_min - pad)
        auto_max = math.ceil(data_max + pad)
    else:
        auto_min = 0
        auto_max = 10

    if is_horizontal:
        xmin_val = config.x_axis.min if config.x_axis.min is not None else auto_min
        xmax_val = config.x_axis.max if config.x_axis.max is not None else auto_max
        axis_opts = [
            "boxplot/draw direction=x",
            f"xmin={xmin_val}, xmax={xmax_val}",
            "axis x line*=bottom, axis y line=left",
            f"xlabel={{{config.x_axis.label}}}",
            f"ylabel={{{config.y_axis.label}}}",
            "enlarge y limits=0.4",
            f"width={config.width_cm}cm",
            f"height={config.height_cm}cm",
            "scale only axis",
        ]
        if config.y_axis.tick_mode == "Automatisch":
            axis_opts.append(f"ytick={{{pos_str}}}")
            axis_opts.append(f"yticklabels={{{label_str}}}")
        _apply_axis_ticks(axis_opts, config.x_axis, "x", is_categorical=False, default_min=xmin_val, default_max=xmax_val)
        _apply_axis_ticks(axis_opts, config.y_axis, "y", is_categorical=True)
    else:
        ymin_val = config.y_axis.min if config.y_axis.min is not None else auto_min
        ymax_val = config.y_axis.max if config.y_axis.max is not None else auto_max
        axis_opts = [
            "boxplot/draw direction=y",
            f"ymin={ymin_val}, ymax={ymax_val}",
            "axis y line*=left, axis x line=bottom",
            f"ylabel={{{config.y_axis.label}}}",
            f"xlabel={{{config.x_axis.label}}}",
            "enlarge x limits=0.4",
            f"width={config.width_cm}cm",
            f"height={config.height_cm}cm",
            "scale only axis",
        ]
        if config.x_axis.tick_mode == "Automatisch":
            axis_opts.append(f"xtick={{{pos_str}}}")
            axis_opts.append(f"xticklabels={{{label_str}}}")
        _apply_axis_ticks(axis_opts, config.x_axis, "x", is_categorical=True)
        _apply_axis_ticks(axis_opts, config.y_axis, "y", is_categorical=False, default_min=ymin_val, default_max=ymax_val)

    _apply_grid(axis_opts, config)
    _apply_title(axis_opts, config)

    axis_opts_str = ',\n    '.join(axis_opts)
    latex = f"\\begin{{axis}}[\n    {axis_opts_str}\n]\n"

    for i, ds in enumerate(config.datasets):
        data = get_dataset_data(ds)
        if not data or len(data) < 2:
            continue

        arr = np.array(data, dtype=float)
        arr = arr[~np.isnan(arr)]
        if len(arr) < 2:
            continue

        pos = positions[i]
        bw = config.violin_opts.bandwidth if config.violin_opts.bandwidth > 0 else 'scott'
        try:
            kde_fn = gaussian_kde(arr, bw_method=bw)
        except Exception:
            continue

        x_pad = (arr.max() - arr.min()) * 0.05 or 0.5
        x_range = np.linspace(arr.min() - x_pad, arr.max() + x_pad, _N_VIOLIN)
        density = kde_fn(x_range)

        max_d = density.max()
        if max_d == 0:
            continue
        scale = (config.violin_opts.violin_width / 2) / max_d

        x_rev = x_range[::-1]
        d_rev = density[::-1]
        if is_horizontal:
            # Add points at the start and end on the centerline to close the shape perfectly
            upper = [(float(x_range[0]), pos)] + [(float(x), pos + float(d) * scale) for x, d in zip(x_range, density)] + [(float(x_range[-1]), pos)]
            lower = [(float(x_range[-1]), pos)] + [(float(x), pos - float(d) * scale) for x, d in zip(x_rev, d_rev)] + [(float(x_range[0]), pos)]
        else:
            # Add points at the start and end on the centerline to close the shape perfectly
            upper = [(pos, float(x_range[0]))] + [(pos + float(d) * scale, float(x)) for x, d in zip(x_range, density)] + [(pos, float(x_range[-1]))]
            lower = [(pos, float(x_range[-1]))] + [(pos - float(d) * scale, float(x)) for x, d in zip(x_rev, d_rev)] + [(pos, float(x_range[0]))]

        all_coords = upper + lower
        coords_str = ' '.join(f"({c[0]:.4f},{c[1]:.4f})" for c in all_coords)

        fill_opts = [
            f"fill={tex_color(ds.color)}!25",
            f"draw={tex_color(ds.color)}",
            "line width=0.5pt",
        ]
        # Using -- cycle to ensure the path is closed for filling without closing to the axis
        latex += f"    \\addplot[{', '.join(fill_opts)}] coordinates {{{coords_str}}} -- cycle;\n"

        if config.violin_opts.show_inner_box:
            params = calculate_params(list(arr)) or DatasetParams(min=0, q1=0, median=0, q3=0, max=0)
            inner_w = config.violin_opts.violin_width * 0.15
            bp = [
                f"draw position={pos:.4f}",
                f"lower whisker={params.min}",
                f"lower quartile={params.q1}",
                f"median={params.median}",
                f"upper quartile={params.q3}",
                f"upper whisker={params.max}",
                f"box extend={inner_w:.4f}",
            ]
            latex += f"    \\addplot+[color={tex_color(ds.color)}, boxplot prepared={{{', '.join(bp)}}}] coordinates {{}};\n"

    latex += "\\end{axis}\n"
    return latex
