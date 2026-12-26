# SPDX-License-Identifier: AGPL-3.0-or-later

import math
from pydantic import BaseModel, Field, field_validator, model_validator
from typing import List, Literal, Optional, Union
from models.base import BaseGeneratorConfig

AXIS_LABEL_POS_MODES = ("axis_description", "axis_end", "custom")
ALLOWED_AXIS_LABEL_ANCHORS = {
    "center", "north", "south", "east", "west",
    "north east", "north west", "south east", "south west",
    "above", "below", "left", "right",
    "above left", "above right", "below left", "below right",
}


def _parse_safe_float(
    value: object,
    default: float,
    min_val: float,
    max_val: float,
) -> float:
    if isinstance(value, bool) or value is None:
        return default
    raw = value
    if isinstance(raw, str):
        raw = raw.strip().replace(",", ".")
        if not raw:
            return default
    try:
        val = float(raw)  # type: ignore[arg-type]
    except (TypeError, ValueError, OverflowError):
        return default
    if not math.isfinite(val):
        return default
    return max(min_val, min(max_val, val))

class ShadeConfig(BaseModel):
    show: bool = False
    a: Optional[float] = None
    b: Optional[float] = None
    fill: str = "blue!35"
    pattern: str = "none"
    pattern_distance: float = 3.0
    alpha: float = 0.5
    draw: str = "none"
    draw_show: bool = False
    draw_color: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def migrate_legacy_draw(cls, values: dict):
        if isinstance(values, dict):
            raw_draw = values.get("draw")
            if raw_draw and isinstance(raw_draw, str) and raw_draw.strip().lower() != "none":
                if "draw_show" not in values:
                    values["draw_show"] = True
                if "draw_color" not in values:
                    values["draw_color"] = raw_draw.strip()
        return values

class BetweenConfig(BaseModel):
    show: bool = False
    other_index: int
    a: Optional[float] = None
    b: Optional[float] = None
    fill: str = "blue!35"
    pattern: str = "none"
    pattern_distance: float = 3.0
    alpha: float = 0.5
    draw: str = "none"
    draw_show: bool = False
    draw_color: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def migrate_legacy_draw(cls, values: dict):
        if isinstance(values, dict):
            raw_draw = values.get("draw")
            if raw_draw and isinstance(raw_draw, str) and raw_draw.strip().lower() != "none":
                if "draw_show" not in values:
                    values["draw_show"] = True
                if "draw_color" not in values:
                    values["draw_color"] = raw_draw.strip()
        return values

def _migrate_legacy_stroke_style(values: dict, default_color: str = "#1e293b", default_width: str = "thick", default_style: str = "solid") -> dict:
    raw_style = values.get("style")
    if not (raw_style and isinstance(raw_style, str)):
        return values

    color_map = {
        "black": "#1e293b",
        "darkgray": "#334155",
        "gray": "#64748b",
        "lightgray": "#94a3b8",
        "blue": "#2563eb",
        "red": "#ef4444",
        "green": "#10b981",
        "purple": "#8b5cf6",
        "violet": "#8b5cf6",
        "orange": "#f97316",
        "teal": "#06b6d4",
        "cyan": "#06b6d4",
    }
    widths = {"ultra thin", "very thin", "thin", "semithick", "thick", "very thick", "ultra thick"}
    line_styles = {"solid", "dashed", "dotted", "densely dashed", "loosely dashed", "dashdotted", "densely dotted", "loosely dotted"}

    tokens = [t.strip() for t in raw_style.split(",") if t.strip()]
    custom = []
    for t in tokens:
        t_low = t.lower()
        if t_low.startswith("hexcol="):
            if "color" not in values:
                values["color"] = f"#{t.split('=', 1)[1].strip()}"
        elif t_low in color_map:
            if "color" not in values:
                values["color"] = color_map[t_low]
        elif t_low in widths:
            if "line_width" not in values:
                values["line_width"] = t_low
        elif t_low in line_styles:
            if "line_style" not in values:
                values["line_style"] = t_low
        else:
            custom.append(t)

    values.setdefault("color", default_color)
    values.setdefault("line_width", default_width)
    values.setdefault("line_style", default_style)
    if "custom_style" not in values and custom:
        values["custom_style"] = ", ".join(custom)
    return values


class SlopeConfig(BaseModel):
    show: bool = True
    x0: float = 1.0
    dx: float = 1.0
    color: str = "#1e293b"
    line_width: str = "very thick"
    line_style: str = "solid"
    custom_style: str = ""
    style: str = "black, very thick"
    label_show: bool = True
    label_x: str = r"$\Delta x$"
    label_y: str = r"$\Delta y$"
    label_style: str = r"font=\scriptsize"

    @model_validator(mode="before")
    @classmethod
    def migrate_legacy_slope_style(cls, values: dict):
        if isinstance(values, dict):
            return _migrate_legacy_stroke_style(values, default_color="#1e293b", default_width="very thick", default_style="solid")
        return values

class TangentConfig(BaseModel):
    show: bool = True
    x0: float = 1.0
    xmin: Optional[float] = None
    xmax: Optional[float] = None
    color: str = "#ef4444"
    line_width: str = "very thick"
    line_style: str = "solid"
    custom_style: str = ""
    style: str = "red, very thick"
    is_normal: bool = False
    label_show: bool = False
    label_text: str = ""
    label_pos: float = 0.5

    @model_validator(mode="before")
    @classmethod
    def migrate_legacy_tangent_style(cls, values: dict):
        if isinstance(values, dict):
            return _migrate_legacy_stroke_style(values, default_color="#ef4444", default_width="very thick", default_style="solid")
        return values

class PlotConfig(BaseModel):
    show: bool = True
    func: str
    color: str = "#1e293b"
    line_width: str = "very thick"
    line_style: str = "solid"
    custom_style: str = ""
    settings: Optional[str] = None
    xmin: Optional[float] = None
    xmax: Optional[float] = None
    label_show: bool = False
    label_text: Optional[str] = None
    label_pos: float = 0.6
    label_anchor: str = "above"
    label_sloped: bool = True
    label_font_size: str = r"\small"
    label_bg_white: bool = True
    label_inner_sep: float = 1.0
    label_custom_style: str = ""
    label_style: str = r"above, sloped, font=\small, fill=white, inner sep=1pt"
    shades: List[ShadeConfig] = []
    betweens: List[BetweenConfig] = []
    slopes: List[SlopeConfig] = []
    tangents: List[TangentConfig] = []

    @model_validator(mode="before")
    @classmethod
    def migrate_legacy_plot_label(cls, values: dict):
        if isinstance(values, dict):
            if "label_show" not in values:
                raw_text = values.get("label_text")
                values["label_show"] = bool(raw_text and str(raw_text).strip())

            raw_style = values.get("label_style")
            if raw_style and isinstance(raw_style, str):
                tokens = [t.strip() for t in raw_style.split(",") if t.strip()]
                known_anchors = {
                    "center", "north", "south", "east", "west",
                    "north east", "north west", "south east", "south west",
                    "above", "below", "left", "right",
                    "above left", "above right", "below left", "below right",
                }
                custom = []
                saw_sloped = False
                saw_fill_white = False
                for t in tokens:
                    t_low = t.lower()
                    if t_low in known_anchors:
                        if "label_anchor" not in values:
                            values["label_anchor"] = t_low
                    elif t_low.startswith("anchor="):
                        if "label_anchor" not in values:
                            values["label_anchor"] = t.split("=", 1)[1].strip()
                    elif t_low == "sloped":
                        saw_sloped = True
                    elif t_low.startswith("font="):
                        if "label_font_size" not in values:
                            values["label_font_size"] = t.split("=", 1)[1].strip()
                    elif t_low == "fill=white":
                        saw_fill_white = True
                    elif t_low == "fill=none":
                        if "label_bg_white" not in values:
                            values["label_bg_white"] = False
                    elif t_low.startswith("inner sep="):
                        val_str = t.split("=", 1)[1].strip()
                        if val_str.lower().endswith("pt"):
                            val_str = val_str[:-2].strip()
                        try:
                            if "label_inner_sep" not in values:
                                values["label_inner_sep"] = float(val_str)
                        except ValueError:
                            custom.append(t)
                    else:
                        custom.append(t)
                if "label_sloped" not in values:
                    values["label_sloped"] = saw_sloped
                if "label_bg_white" not in values:
                    values["label_bg_white"] = saw_fill_white
                if "label_custom_style" not in values and custom:
                    values["label_custom_style"] = ", ".join(custom)
        return values

class CSVPlotConfig(BaseModel):
    show: bool = True
    path: str
    color: str = "#1e293b"
    line_width: str = "very thick"
    line_style: str = "solid"
    custom_style: str = ""
    style: Optional[str] = None
    xcol: str
    ycol: str
    sep: str = "semicolon"
    read_comma: bool = True
    only_marks: bool = False
    marker_symbol: str = "*"
    marker_size: float = 1.0
    marker_options: str = ""

class NodeConfig(BaseModel):
    show: bool = True
    x: float
    y: float
    text: str = "Hinweis"
    color: str = "#1e293b"
    font_size: str = r"\small"
    anchor: str = "center"
    custom_opts: str = ""
    opts: Optional[str] = None
    bg_white: bool = False
    marker: bool = False
    mark_style: str = "only marks, mark=*, color=black"
    mark_size: float = 1.6
    arrow: bool = False
    arrow_style: str = "->, thick"
    dx: float = 0.0
    dy: float = 0.0

    @model_validator(mode="before")
    @classmethod
    def migrate_legacy_node(cls, values: dict):
        if isinstance(values, dict):
            raw_opts = values.get("opts")
            if raw_opts and isinstance(raw_opts, str):
                tokens = [t.strip() for t in raw_opts.split(",") if t.strip()]
                custom = []
                known_anchors = {"center", "north", "south", "east", "west", "north east", "north west", "south east", "south west", "above", "below", "left", "right"}
                for t in tokens:
                    t_low = t.lower()
                    if t_low.startswith("font="):
                        if "font_size" not in values:
                            values["font_size"] = t.split("=", 1)[1].strip()
                    elif t_low.startswith("anchor="):
                        if "anchor" not in values:
                            values["anchor"] = t.split("=", 1)[1].strip()
                    elif t_low in known_anchors:
                        if "anchor" not in values:
                            values["anchor"] = t_low
                    elif t_low.startswith("hexcol="):
                        if "color" not in values:
                            values["color"] = f"#{t.split('=', 1)[1].strip()}"
                    elif t_low == "fill=white":
                        values["bg_white"] = True
                    elif t_low == "draw=none":
                        pass
                    else:
                        custom.append(t)
                if "custom_opts" not in values and custom:
                    values["custom_opts"] = ", ".join(custom)
        return values

class PointConfig(BaseModel):
    show: bool = True
    x: float
    y: float
    label: str
    color: str = "#1e293b"
    anchor: str = "west"
    custom_label_style: str = ""
    label_style: Optional[str] = None
    mark: str = "x"
    size: float = 3.0
    mark_style: str = "very thick"

class ParametricPlotConfig(BaseModel):
    show: bool = True
    x_t: str
    y_t: str
    color: str = "#1e293b"
    line_width: str = "very thick"
    line_style: str = "solid"
    custom_style: str = ""
    settings: Optional[str] = None
    tmin: float
    tmax: float
    ymin: Optional[float] = None
    ymax: Optional[float] = None
    label_show: bool = False
    label_text: str = r"\large $x$"
    label_pos: float = 0.6
    label_style: str = r"above, sloped, font=\small, fill=white, inner sep=1pt"

class CoordinateSystemConfig(BaseGeneratorConfig):
    xmin: float = 0.0
    xmax: float = 7.25
    ymin: float = 0.0
    ymax: float = 4.25

    @model_validator(mode="after")
    def validate_axis_bounds(self) -> "CoordinateSystemConfig":
        if self.xmin >= self.xmax:
            raise ValueError(f"xmin ({self.xmin}) muss kleiner als xmax ({self.xmax}) sein.")
        if self.ymin >= self.ymax:
            raise ValueError(f"ymin ({self.ymin}) muss kleiner als ymax ({self.ymax}) sein.")
        return self
    
    label_show: bool = True
    axis_label_pos_mode: Literal["axis_description", "axis_end", "custom"] = "axis_description"
    xlabel: str = r"\large $x$"
    xlabel_pos: str = "0.99,0.05"
    xlabel_background: bool = False
    xlabel_background_sep: float = 1.5
    xlabel_anchor: str = "west"
    xlabel_xshift: float = 0.0
    xlabel_yshift: float = 0.0
    xlabel_custom_style: str = ""
    
    ylabel: str = r"\large $y$"
    ylabel_pos: str = "0.02,0.97"
    ylabel_background: bool = False
    ylabel_background_sep: float = 1.5
    ylabel_rot: bool = False
    ylabel_anchor: str = "south"
    ylabel_xshift: float = 0.0
    ylabel_yshift: float = 0.0
    ylabel_custom_style: str = ""

    @field_validator("axis_label_pos_mode", mode="before")
    @classmethod
    def validate_axis_label_pos_mode(cls, value: object) -> str:
        if isinstance(value, str):
            cleaned = value.strip()
            if cleaned in AXIS_LABEL_POS_MODES:
                return cleaned
        return "axis_description"

    @field_validator("xlabel_anchor", mode="before")
    @classmethod
    def validate_xlabel_anchor(cls, value: object) -> str:
        if isinstance(value, str):
            cleaned = value.strip().lower()
            if cleaned in ALLOWED_AXIS_LABEL_ANCHORS:
                return cleaned
        return "west"

    @field_validator("ylabel_anchor", mode="before")
    @classmethod
    def validate_ylabel_anchor(cls, value: object) -> str:
        if isinstance(value, str):
            cleaned = value.strip().lower()
            if cleaned in ALLOWED_AXIS_LABEL_ANCHORS:
                return cleaned
        return "south"

    @field_validator("xlabel_xshift", "xlabel_yshift", "ylabel_xshift", "ylabel_yshift", mode="before")
    @classmethod
    def validate_axis_label_shift(cls, value: object) -> float:
        return _parse_safe_float(value, default=0.0, min_val=-500.0, max_val=500.0)

    @field_validator("xlabel_background_sep", "ylabel_background_sep", mode="before")
    @classmethod
    def validate_axis_label_bg_sep(cls, value: object) -> float:
        return _parse_safe_float(value, default=1.5, min_val=0.0, max_val=50.0)

    @field_validator("xlabel_custom_style", "ylabel_custom_style", mode="before")
    @classmethod
    def validate_axis_label_custom_style(cls, value: object) -> str:
        if isinstance(value, str):
            return value
        return ""
    
    majorticklabels: bool = True
    ticks_show: bool = True
    tick_mode: str = "Automatisch"
    
    xticklist: Optional[str] = None
    yticklist: Optional[str] = None
    x_tick_pos_manuell: Optional[str] = None
    x_tick_label_manuell: Optional[str] = None
    y_tick_pos_manuell: Optional[str] = None
    y_tick_label_manuell: Optional[str] = None
    
    scale_x: float = 1.0
    scale_y: float = 1.0
    xtickformat: str = "font=\\normalsize"
    ytickformat: str = "font=\\normalsize"
    xtickfrac: bool = False
    ytickfrac: bool = False
    mult_x: float = 1.0
    mult_y: float = 1.0
    prec_x: int = 0
    prec_y: int = 0
    minor_x: int = 1
    minor_y: int = 1
    sep_x: bool = False
    sep_y: bool = False
    label_suffix_x: str = ""
    label_suffix_y: str = ""
    xlog: bool = False
    ylog: bool = False
    
    grid_show: bool = True
    grid_major_color: str = "gray!50"
    grid_major_width: float = 0.6
    grid_major_extras: str = ""
    grid_minor_color: str = "gray!50"
    grid_minor_width: float = 0.6
    grid_minor_extras: str = ""

    @model_validator(mode="before")
    @classmethod
    def migrate_legacy_grid(cls, values: dict):
        if isinstance(values, dict):
            if "grid_color" in values:
                grid_c = values.get("grid_color", "gray!50")
                if "grid_major_color" not in values:
                    values["grid_major_color"] = grid_c
                if "grid_minor_color" not in values:
                    values["grid_minor_color"] = grid_c
            if "grid_width" in values:
                grid_w = values.get("grid_width", 0.6)
                if "grid_major_width" not in values:
                    values["grid_major_width"] = grid_w
                if "grid_minor_width" not in values:
                    values["grid_minor_width"] = grid_w
            if "grid_extras" in values:
                grid_e = values.get("grid_extras", "")
                if "grid_major_extras" not in values:
                    values["grid_major_extras"] = grid_e
                if "grid_minor_extras" not in values:
                    values["grid_minor_extras"] = grid_e
        return values
    
    axis_width: float = 1.25
    axis_color: str = "black"
    axis_extras: str = ""
    
    tick_width: float = 1.0
    tick_color: str = "black"
    tick_extras: str = ""
    
    width_cm: float = 12.0
    samples: int = 500
    
    plots: List[PlotConfig] = []
    csv_plots: List[CSVPlotConfig] = []
    nodes: List[NodeConfig] = []
    points: List[PointConfig] = []
    parametric_plots: List[ParametricPlotConfig] = []
    
    manual_code: str = ""


KoordinatensystemConfig = CoordinateSystemConfig

