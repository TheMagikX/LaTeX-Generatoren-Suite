# SPDX-License-Identifier: AGPL-3.0-or-later

import math

from models.statistik import DataMode, DatasetParams, Orientation, StatistikConfig

from .axis_helpers import (
    _apply_axis_ticks,
    _apply_grid,
    _apply_title,
    compute_boxplot_positions,
    tex_color,
)
from .parsing import calculate_params, get_dataset_data


def generate_boxplot_tikz(config: StatistikConfig) -> str:
    is_horizontal = config.boxplot_opts.orientation == Orientation.HORIZONTAL

    positions = compute_boxplot_positions(len(config.datasets), config.boxplot_opts.box_width)
    pos_str = ",".join(f"{p:.4f}" for p in positions)
    label_str = ",".join(d.name.replace(",", "") for d in config.datasets)

    all_data = [x for ds in config.datasets for x in get_dataset_data(ds)]
    d_min = min(all_data) if all_data else 0.0
    d_max = max(all_data) if all_data else 10.0
    pad = (d_max - d_min) * 0.15 or 1.0

    if is_horizontal:
        xmin_val = config.x_axis.min if config.x_axis.min is not None else math.floor(d_min - pad)
        xmax_val = config.x_axis.max if config.x_axis.max is not None else math.ceil(d_max + pad)
        range_opts = f"xmin={xmin_val}, xmax={xmax_val}"
    else:
        ymin_val = config.y_axis.min if config.y_axis.min is not None else math.floor(d_min - pad)
        ymax_val = config.y_axis.max if config.y_axis.max is not None else math.ceil(d_max + pad)
        range_opts = f"ymin={ymin_val}, ymax={ymax_val}"

    axis_opts = [
        "boxplot/draw direction=x" if is_horizontal else "boxplot/draw direction=y",
        range_opts,
        "axis x line*=bottom, axis y line=none" if is_horizontal else "axis y line*=left, axis x line=none",
        f"xlabel={{{config.x_axis.label}}}",
        f"ylabel={{{config.y_axis.label}}}",
        "enlarge y limits=0.4" if is_horizontal else "enlarge x limits=0.4",
        f"width={config.width_cm}cm",
        f"height={config.height_cm}cm",
        "scale only axis",
    ]

    _apply_axis_ticks(
        axis_opts,
        config.x_axis,
        "x",
        is_categorical=not is_horizontal,
        default_min=xmin_val if is_horizontal else (config.x_axis.min or 0),
        default_max=xmax_val if is_horizontal else (config.x_axis.max or 10),
    )
    _apply_axis_ticks(
        axis_opts,
        config.y_axis,
        "y",
        is_categorical=is_horizontal,
        default_min=ymin_val if not is_horizontal else (config.y_axis.min or 0),
        default_max=ymax_val if not is_horizontal else (config.y_axis.max or 10),
    )
    _apply_grid(axis_opts, config)
    _apply_title(axis_opts, config)

    if is_horizontal:
        if config.y_axis.tick_mode == "Automatisch":
            axis_opts.append(f"ytick={{{pos_str}}}")
            axis_opts.append(f"yticklabels={{{label_str}}}")
        if len(config.datasets) > 1:
            axis_opts[2] = "axis x line*=bottom, axis y line=left"
    else:
        if config.x_axis.tick_mode == "Automatisch":
            axis_opts.append(f"xtick={{{pos_str}}}")
            axis_opts.append(f"xticklabels={{{label_str}}}")
        if len(config.datasets) > 1:
            axis_opts[2] = "axis y line*=left, axis x line=bottom"

    axis_opts_str = ',\n    '.join(axis_opts)
    latex = f"\\begin{{axis}}[\n    {axis_opts_str}\n]\n"

    for i, ds in enumerate(config.datasets):
        if ds.data_mode == DataMode.PARAMETERS:
            params = ds.params or DatasetParams(min=0, q1=0, median=0, q3=0, max=0)
        else:
            params = calculate_params(get_dataset_data(ds)) or DatasetParams(min=0, q1=0, median=0, q3=0, max=0)

        boxplot_prepared = [
            f"draw position={positions[i]:.4f}",
            f"lower whisker={params.min}",
            f"lower quartile={params.q1}",
            f"median={params.median}",
            f"upper quartile={params.q3}",
            f"upper whisker={params.max}",
            f"box extend={config.boxplot_opts.box_width}",
        ]

        if config.boxplot_opts.draw_mean and params.mean is not None:
            boxplot_prepared.append(f"average={params.mean}")

        plot_opts = [
            f"color={tex_color(ds.color)}",
            f"boxplot prepared={{{', '.join(boxplot_prepared)}}}"
        ]

        latex += f"    \\addplot+[{', '.join(plot_opts)}] coordinates {{}};\n"

    latex += "\\end{axis}\n"
    return latex
