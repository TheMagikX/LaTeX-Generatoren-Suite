# SPDX-License-Identifier: AGPL-3.0-or-later

from typing import Any, List

from core.latex_document import SAFE_XCOLOR_EXPR_RE, sanitize_tikz_options
from models.statistik import StatistikConfig

from .parsing import _sanitize_font_size_cmd, _sanitize_tick_list


def tex_color(color: str) -> str:
    if not color or not isinstance(color, str):
        return "blue"
    c = color.strip()
    if c.startswith('#') and len(c) == 7:
        try:
            r = int(c[1:3], 16)
            g = int(c[3:5], 16)
            b = int(c[5:7], 16)
            return f"{{rgb,255:red,{r}; green,{g}; blue,{b}}}"
        except ValueError:
            return "blue"
    if SAFE_XCOLOR_EXPR_RE.match(c):
        return c
    return "blue"


def _apply_axis_ticks(opts: List[str], axis: Any, prefix: str, is_categorical: bool = False, default_min: float = 0, default_max: float = 10):
    if not axis.majorticklabels:
        opts.append(f"{prefix}ticklabels={{}}")
    if not axis.ticks_show:
        opts.append(f"{prefix}tick style={{draw=none}}")

    if axis.tick_mode == "Manuell":
        safe_tick_list = _sanitize_tick_list(axis.tick_list) if axis.tick_list else ""
        if safe_tick_list:
            opts.append(f"{prefix}tick={{{safe_tick_list}}}")
    elif not is_categorical: # Automatisch numerical
        step = axis.step if axis.step > 0 else 1.0
        a_min = axis.min if axis.min is not None else default_min
        a_max = axis.max if axis.max is not None else default_max
        opts.append(f"{prefix}tick={{{a_min},{a_min + step},...,{a_max}}}")


def _apply_title(opts: List[str], config: StatistikConfig):
    if hasattr(config, "title_opts") and config.title_opts and config.title_opts.show and config.title_opts.text and config.title_opts.text.strip():
        t_text = config.title_opts.text.strip()
        weight_cmd = ""
        if config.title_opts.font_weight == "bold":
            weight_cmd = r"\bfseries"
        elif config.title_opts.font_weight == "italic":
            weight_cmd = r"\itshape"

        font_size_cmd = f"\\{_sanitize_font_size_cmd(config.title_opts.font_size, 'large')}"
        font_spec = f"{font_size_cmd}{weight_cmd}"

        title_styles = [f"font={font_spec}"]

        if config.title_opts.color:
            title_styles.append(f"text={tex_color(config.title_opts.color)}")

        if config.title_opts.align == "left":
            title_styles.extend(["at={(0,1)}", "anchor=south west", "align=left"])
        elif config.title_opts.align == "right":
            title_styles.extend(["at={(1,1)}", "anchor=south east", "align=right"])
        else: # center
            title_styles.extend(["at={(0.5,1)}", "anchor=south", "align=center"])

        title_styles.append("yshift=4pt")

        if config.title_opts.custom_style and config.title_opts.custom_style.strip():
            safe_custom_style = sanitize_tikz_options(config.title_opts.custom_style)
            if safe_custom_style:
                title_styles.append(safe_custom_style)

        opts.append(f"title={{{t_text}}}")
        opts.append(f"title style={{{', '.join(title_styles)}}}")


def _apply_grid(opts: List[str], config: StatistikConfig):
    x_grid = getattr(config.x_axis, "show_grid", False)
    y_grid = getattr(config.y_axis, "show_grid", False)

    if not x_grid and not y_grid:
        opts.append("grid=none")
        return

    if x_grid:
        opts.append("xmajorgrids=true")
        x_style = getattr(config.x_axis, "grid_style", "kaestchen")
        if x_style == "kaestchen":
            opts.append("xminorgrids=true")
            opts.append("minor x tick num=1")
    else:
        opts.append("xmajorgrids=false")
        opts.append("xminorgrids=false")

    if y_grid:
        opts.append("ymajorgrids=true")
        y_style = getattr(config.y_axis, "grid_style", "kaestchen")
        if y_style == "kaestchen":
            opts.append("yminorgrids=true")
            opts.append("minor y tick num=1")
    else:
        opts.append("ymajorgrids=false")
        opts.append("yminorgrids=false")

    opts.append("major grid style={draw=black!25, line width=0.4pt}")
    opts.append("minor grid style={draw=black!15, line width=0.25pt}")
    opts.append("minor tick style={draw=none}")


def compute_boxplot_positions(n: int, box_width: float) -> list[float]:
    if n <= 0:
        return []
    # Return simple equidistant positions: 1.0, 2.0, 3.0, ...
    # The axis scaling (x=1.5cm / y=1.5cm) handles the actual physical distance.
    return [float(i + 1) for i in range(n)]
