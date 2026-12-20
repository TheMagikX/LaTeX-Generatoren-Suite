# SPDX-License-Identifier: AGPL-3.0-or-later

import numpy as np

from models.statistik import StatistikConfig

from .axis_helpers import _apply_axis_ticks, _apply_grid, _apply_title, tex_color
from .parsing import get_dataset_data

_MAX_SUMMENKURVE_POINTS = 500


def generate_summenkurve_tikz(config: StatistikConfig) -> str:
    as_percent = config.summenkurve_opts.as_percent
    smooth = config.summenkurve_opts.smooth

    y_max = 100 if as_percent else 1
    y_step = 10 if as_percent else 0.1
    y_label = r"Kum.\ H\"{a}ufigkeit (\%)" if as_percent else r"Kum.\ H\"{a}ufigkeit"

    all_data = [x for ds in config.datasets for x in get_dataset_data(ds)]
    auto_xmin = min(all_data) if all_data else 0
    auto_xmax = max(all_data) if all_data else 10
    xmin_val = config.x_axis.min if config.x_axis.min is not None else auto_xmin
    xmax_val = config.x_axis.max if config.x_axis.max is not None else auto_xmax

    # Defaults for Summenkurve Y-axis if not specified
    y_min_val = config.y_axis.min if config.y_axis.min is not None else 0
    y_max_val = config.y_axis.max if (config.y_axis.max is not None and config.y_axis.max > y_min_val) else y_max

    axis_opts = [
        f"xmin={xmin_val}, xmax={xmax_val}",
        f"ymin={y_min_val}, ymax={y_max_val}",
        "axis x line*=bottom, axis y line=left",
        f"xlabel={{{config.x_axis.label}}}",
        f"ylabel={{{config.y_axis.label or y_label}}}",
        f"width={config.width_cm}cm",
        f"height={config.height_cm}cm",
        "scale only axis",
    ]

    _apply_axis_ticks(axis_opts, config.x_axis, "x", default_min=xmin_val, default_max=xmax_val)
    _apply_axis_ticks(axis_opts, config.y_axis, "y", default_min=y_min_val, default_max=y_max_val)
    _apply_grid(axis_opts, config)
    _apply_title(axis_opts, config)

    axis_opts_str = ',\n    '.join(axis_opts)
    latex = f"\\begin{{axis}}[\n    {axis_opts_str}\n]\n"

    for ds in config.datasets:
        data = get_dataset_data(ds)
        if not data:
            continue

        sorted_arr = np.sort(np.array(data, dtype=float))
        n = len(sorted_arr)
        unique_x, counts = np.unique(sorted_arr, return_counts=True)
        cum_counts = np.cumsum(counts)
        y_unique = cum_counts / n * (100.0 if as_percent else 1.0)

        if len(unique_x) > _MAX_SUMMENKURVE_POINTS:
            sample_idx = np.unique(
                np.linspace(0, len(unique_x) - 1, _MAX_SUMMENKURVE_POINTS, dtype=int)
            )
            unique_x = unique_x[sample_idx]
            y_unique = y_unique[sample_idx]

        plot_opts = [f"color={tex_color(ds.color)}", "thick"]
        if smooth:
            plot_opts.append("smooth")
            all_x = [float(x) for x in unique_x]
            all_y = [float(y) for y in y_unique]
        else:
            plot_opts.append("const plot mark right")
            x_step = config.x_axis.step if config.x_axis.step > 0 else 1.0
            start_x = max(float(unique_x[0]) - x_step * 0.05, xmin_val)
            all_x = [start_x] + [float(x) for x in unique_x]
            all_y = [0.0] + [float(y) for y in y_unique]

        coords = ' '.join(f"({x:.4f},{y:.4f})" for x, y in zip(all_x, all_y))
        latex += f"    \\addplot[{', '.join(plot_opts)}] coordinates {{{coords}}};\n"

    latex += "\\end{axis}\n"
    return latex
