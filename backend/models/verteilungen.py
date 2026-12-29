# SPDX-License-Identifier: AGPL-3.0-or-later

from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from models.base import BaseGeneratorConfig
from models.statistik import TitleConfig


class DistributionType(str, Enum):
    BINOMIAL = "binomial"
    NORMAL = "normal"


class OutputMode(str, Enum):
    SOLUTION = "solution"
    TASK = "task"


class HighlightMode(str, Enum):
    NONE = "none"
    INTERVAL = "interval"                 # a <= X <= b
    LEFT_TAIL = "left_tail"               # X <= a
    RIGHT_TAIL = "right_tail"             # X >= b
    TWO_SIDED_OUTER = "two_sided_outer"   # X <= a oder X >= b
    SIGMA_BAND = "sigma_band"             # mu - k*sigma <= X <= mu + k*sigma
    SINGLE_VALUE = "single_value"         # X = k (Binomial: Balken; Normal: Linie)


class FillPattern(str, Enum):
    SOLID = "solid"
    NORTH_EAST = "north east lines"
    NORTH_WEST = "north west lines"
    DOTS = "dots"


class BinomialParams(BaseModel):
    model_config = ConfigDict(extra="ignore")
    n: int = Field(default=20, ge=1, le=100_000)
    p: float = Field(default=0.4, ge=0.0, le=1.0, allow_inf_nan=False)


class NormalParams(BaseModel):
    model_config = ConfigDict(extra="ignore")
    mu: float = Field(default=0.0, allow_inf_nan=False)
    sigma: float = Field(default=1.0, gt=0.0, le=1_000_000.0, allow_inf_nan=False)


class NormalOverlayOptions(BaseModel):
    model_config = ConfigDict(extra="ignore")
    enabled: bool = False
    color: str = "#ef4444"
    line_width: str = "very thick"
    line_style: str = "solid"
    samples: int = Field(default=200, ge=60, le=400)


class HighlightConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    mode: HighlightMode = HighlightMode.INTERVAL
    a: float = Field(default=6.0, allow_inf_nan=False)
    b: float = Field(default=10.0, allow_inf_nan=False)
    sigma_k: float = Field(default=1.0, gt=0.0, le=5.0, allow_inf_nan=False)
    continuity_correction: bool = False
    show_normal_overlay_area: bool = False
    color: str = "#2563eb"
    fill_opacity: float = Field(default=55.0, ge=0.0, le=100.0, allow_inf_nan=False)
    fill_pattern: FillPattern = FillPattern.SOLID
    show_boundary_lines: bool = False
    show_probability_label: bool = True
    probability_decimals: int = Field(default=4, ge=1, le=6)
    probability_as_percent: bool = False
    show_alpha_label: bool = False
    alpha_label_text: str = ""
    alpha_label_pos: Literal["above", "below"] = "above"


class AnnotationConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    show_bar_values: bool = False
    bar_value_decimals: int = Field(default=3, ge=1, le=5)
    bar_value_min_threshold: float = Field(default=0.005, ge=0.0, le=1.0, allow_inf_nan=False)
    show_mu_line: bool = False
    show_sigma_lines: bool = False
    sigma_lines_count: int = Field(default=2, ge=1, le=3)
    show_legend: bool = False
    legend_pos: Literal["north east", "north west", "south east", "south west"] = "north east"


class TaskVisibilityConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    hide_highlight: bool = True
    hide_values: bool = True
    hide_critical_labels: bool = True
    hide_mu_sigma: bool = False


class VerteilungenAxisConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    min: Optional[float] = Field(default=None, allow_inf_nan=False)
    max: Optional[float] = Field(default=None, allow_inf_nan=False)
    step: Optional[float] = Field(default=None, gt=0.0, allow_inf_nan=False)
    label: str = ""
    show_label: bool = True
    show_grid: bool = True
    grid_style: Literal["kaestchen", "major"] = "major"
    tick_mode: Literal["Automatisch", "Manuell"] = "Automatisch"
    tick_list: str = ""
    majorticklabels: bool = True
    ticks_show: bool = True


class VerteilungenStyleConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bar_color: str = "#2563eb"
    bar_fill_opacity: float = Field(default=20.0, ge=0.0, le=100.0, allow_inf_nan=False)
    bar_width_ratio: float = Field(default=1.0, ge=0.3, le=1.0, allow_inf_nan=False)
    curve_color: str = "#2563eb"
    curve_line_width: str = "very thick"
    curve_line_style: str = "solid"
    curve_samples: int = Field(default=200, ge=60, le=400)
    width_cm: float = Field(default=13.0, ge=5.0, le=25.0, allow_inf_nan=False)
    height_cm: float = Field(default=7.5, ge=3.0, le=20.0, allow_inf_nan=False)
    font_size: str = "normalsize"


class VerteilungenConfig(BaseGeneratorConfig):
    model_config = ConfigDict(extra="ignore")
    distribution_type: DistributionType = DistributionType.BINOMIAL
    output_mode: OutputMode = OutputMode.SOLUTION
    binomial: BinomialParams = Field(default_factory=BinomialParams)
    normal: NormalParams = Field(default_factory=NormalParams)
    normal_overlay: NormalOverlayOptions = Field(default_factory=NormalOverlayOptions)
    highlight: HighlightConfig = Field(default_factory=HighlightConfig)
    annotations: AnnotationConfig = Field(default_factory=AnnotationConfig)
    task_visibility: TaskVisibilityConfig = Field(default_factory=TaskVisibilityConfig)
    x_axis: VerteilungenAxisConfig = Field(default_factory=VerteilungenAxisConfig)
    y_axis: VerteilungenAxisConfig = Field(default_factory=VerteilungenAxisConfig)
    style: VerteilungenStyleConfig = Field(default_factory=VerteilungenStyleConfig)
    title_opts: TitleConfig = Field(default_factory=TitleConfig)


class VerteilungenWarning(BaseModel):
    code: str
    severity: Literal["info", "warning"]
    message: str


class VerteilungenMetrics(BaseModel):
    distribution_type: DistributionType
    mu: float
    variance: float
    sigma: float
    laplace_ok: Optional[bool] = None
    exact_probability: Optional[float] = None
    normal_probability: Optional[float] = None
    continuity_correction_applied: bool = False
    effective_bounds_label: str = ""
    effective_x_min: float
    effective_x_max: float
    effective_y_max: float
    bars_grouped: bool = False
    bar_group_size: int = 1
    warnings: list[VerteilungenWarning] = Field(default_factory=list)
