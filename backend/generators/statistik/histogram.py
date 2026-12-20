# SPDX-License-Identifier: AGPL-3.0-or-later

import math

import numpy as np

from models.statistik import StatistikConfig

from .axis_helpers import _apply_axis_ticks, _apply_grid, _apply_title, tex_color
from .parsing import get_dataset_data

_MAX_HISTOGRAM_BINS = 500


def generate_histogram_tikz(config: StatistikConfig) -> str:
    bin_width = config.histogram_opts.bin_width if config.histogram_opts.bin_width > 0 else 1.0

    all_data = [x for ds in config.datasets for x in get_dataset_data(ds)]
    xmin_val = config.x_axis.min if config.x_axis.min is not None else 0
    xmax_val = config.x_axis.max if config.x_axis.max is not None else 10
    ymin_val = config.y_axis.min if config.y_axis.min is not None else 0
    if bin_width <= 0:
        bin_width = 1.0
    if xmin_val > xmax_val:
        xmin_val, xmax_val = xmax_val, xmin_val
    elif xmin_val == xmax_val:
        xmax_val = xmin_val + max(bin_width, 1.0)

    if (xmax_val - xmin_val) / bin_width > _MAX_HISTOGRAM_BINS:
        bin_width = (xmax_val - xmin_val) / _MAX_HISTOGRAM_BINS

    max_h = 5.0
    if all_data:
        bins = np.arange(xmin_val, xmax_val + bin_width, bin_width)
        if len(bins) < 2:
            bins = [xmin_val, xmax_val if xmax_val > xmin_val else xmin_val + max(bin_width, 1.0)]
        if len(bins) >= 2:
            for ds in config.datasets:
                d_list = get_dataset_data(ds)
                if d_list:
                    h, _ = np.histogram(d_list, bins=bins, density=config.histogram_opts.density)
                    if len(h) > 0:
                        max_h = max(max_h, float(np.max(h)))
    auto_ymax = math.ceil(max_h + 1) if max_h <= 5 else math.ceil(max_h * 1.25)
    ymax_val = config.y_axis.max if config.y_axis.max is not None else auto_ymax

    axis_opts = [
        f"xmin={xmin_val}, xmax={xmax_val}",
        f"ymin={ymin_val}, ymax={ymax_val}",
        "axis x line*=bottom, axis y line=left",
        f"xlabel={{{config.x_axis.label}}}",
        f"ylabel={{{config.y_axis.label or ('Dichte' if config.histogram_opts.density else 'Häufigkeit')}}}",
        f"width={config.width_cm}cm",
        f"height={config.height_cm}cm",
        "scale only axis",
        "ybar interval",
    ]
    
    _apply_axis_ticks(axis_opts, config.x_axis, "x", default_min=xmin_val, default_max=xmax_val)
    _apply_axis_ticks(axis_opts, config.y_axis, "y", default_min=ymin_val, default_max=ymax_val)
    _apply_grid(axis_opts, config)
    _apply_title(axis_opts, config)

    axis_opts_str = ',\n    '.join(axis_opts)
    latex = f"\\begin{{axis}}[\n    {axis_opts_str}\n]\n"
    
    for ds in config.datasets:
        data_list = get_dataset_data(ds)
        if data_list:
            data = np.array(data_list)
            bins = np.arange(xmin_val, xmax_val + bin_width, bin_width)
            if len(bins) < 2:
                 bins = [xmin_val, xmax_val if xmax_val > xmin_val else xmin_val + max(bin_width, 1.0)]

            hist, bin_edges = np.histogram(data, bins=bins, density=config.histogram_opts.density)
            
            coords = []
            for j in range(len(hist)):
                coords.append(f"({bin_edges[j]}, {hist[j]})")
            coords.append(f"({bin_edges[-1]}, 0)")
            
            plot_opts = [
                f"fill={tex_color(ds.color)}!20",
                f"draw={tex_color(ds.color)}",
            ]
            latex += f"    \\addplot[{', '.join(plot_opts)}] coordinates {{{' '.join(coords)}}};\n"

    latex += "\\end{axis}\n"
    return latex
