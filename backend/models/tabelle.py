# SPDX-License-Identifier: AGPL-3.0-or-later

from enum import Enum
import math
import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from .base import BaseGeneratorConfig

MAX_TABLE_ROWS = 100
MAX_TABLE_COLS = 20
MAX_VALUE_TABLE_POINTS = 100

_HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
_GAP_KEY_RE = re.compile(r"^\d+:\d+$")


def _normalize_gap_cells(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for raw in values:
        key = str(raw).strip()
        if not _GAP_KEY_RE.match(key):
            raise ValueError(f"Ungültiger Lücken-Schlüssel '{key}'. Erwartet wird das Format 'r:c'.")
        if key not in seen:
            seen.add(key)
            result.append(key)
    return result


class TabelleMode(str, Enum):
    FREE = "free"
    VALUE_TABLE = "value_table"


class TableStyle(str, Enum):
    BOOKTABS = "booktabs"
    GRID = "grid"
    ZEBRA = "zebra"


class OutputMode(str, Enum):
    SOLUTION = "solution"
    STUDENT = "student"


class GapStyle(str, Enum):
    EMPTY = "empty"
    LINE = "line"
    PHANTOM = "phantom"


class ColumnAlign(str, Enum):
    LEFT = "l"
    CENTER = "c"
    RIGHT = "r"
    PARAGRAPH = "p"


class ColumnType(str, Enum):
    TEXT = "text"
    MATH = "math"


class ValueOrientation(str, Enum):
    HORIZONTAL = "horizontal"
    VERTICAL = "vertical"


class ColumnConfig(BaseModel):
    align: ColumnAlign = ColumnAlign.CENTER
    width_cm: float | None = Field(default=None, ge=0.5, le=20.0)
    col_type: ColumnType = ColumnType.TEXT


def _default_free_rows() -> list[list[str]]:
    return [
        ["Größe", "Formelzeichen", "Einheit"],
        ["Strecke", "s", "m"],
        ["Zeit", "t", "s"],
        ["Geschwindigkeit", "v", "m/s"],
    ]


def _default_free_columns() -> list[ColumnConfig]:
    return [
        ColumnConfig(align=ColumnAlign.LEFT, col_type=ColumnType.TEXT),
        ColumnConfig(align=ColumnAlign.CENTER, col_type=ColumnType.MATH),
        ColumnConfig(align=ColumnAlign.CENTER, col_type=ColumnType.TEXT),
    ]


def _validate_row_heights(values: list[float | None]) -> list[float | None]:
    if len(values) > MAX_TABLE_ROWS:
        raise ValueError(f"Maximal {MAX_TABLE_ROWS} Zeilenhöhen erlaubt.")
    for val in values:
        if val is not None and not (0.4 <= val <= 10.0):
            raise ValueError(f"Ungültige Zeilenhöhe {val} cm. Erlaubt sind 0.4 bis 10.0 cm.")
    return values


class FreeTableConfig(BaseModel):
    rows: list[list[str]] = Field(default_factory=_default_free_rows)
    columns: list[ColumnConfig] = Field(default_factory=_default_free_columns)
    row_heights_cm: list[float | None] = Field(default_factory=list)
    header_row: bool = True
    header_col: bool = False
    gap_cells: list[str] = Field(default_factory=list)

    @field_validator("rows")
    @classmethod
    def validate_rows(cls, v: list[list[str]]) -> list[list[str]]:
        if not v:
            raise ValueError("Die Tabelle muss mindestens eine Zeile enthalten.")
        if len(v) > MAX_TABLE_ROWS:
            raise ValueError(f"Maximal {MAX_TABLE_ROWS} Zeilen erlaubt.")
        for row in v:
            if len(row) > MAX_TABLE_COLS:
                raise ValueError(f"Maximal {MAX_TABLE_COLS} Spalten erlaubt.")
        return v

    @field_validator("columns")
    @classmethod
    def validate_columns(cls, v: list[ColumnConfig]) -> list[ColumnConfig]:
        if len(v) > MAX_TABLE_COLS:
            raise ValueError(f"Maximal {MAX_TABLE_COLS} Spaltenkonfigurationen erlaubt.")
        return v

    @field_validator("gap_cells")
    @classmethod
    def validate_gap_cells(cls, v: list[str]) -> list[str]:
        return _normalize_gap_cells(v)

    @field_validator("row_heights_cm")
    @classmethod
    def validate_row_heights_cm(cls, v: list[float | None]) -> list[float | None]:
        return _validate_row_heights(v)


class FunctionSeries(BaseModel):
    label: str = Field(default="f(x)", max_length=80)
    expression: str = Field(default="x^2", max_length=500)


class ValueTableConfig(BaseModel):
    functions: list[FunctionSeries] = Field(
        default_factory=lambda: [FunctionSeries(label="f(x)", expression="x^2")],
        min_length=1,
        max_length=10,
    )
    orientation: ValueOrientation = ValueOrientation.HORIZONTAL
    x_mode: Literal["range", "list"] = "range"
    x_start: float = -3.0
    x_end: float = 3.0
    x_step: float = Field(default=1.0, gt=0)
    x_values_text: str = Field(default="-3, -2, -1, 0, 1, 2, 3", max_length=1000)
    decimals: int = Field(default=2, ge=0, le=6)
    trim_trailing_zeros: bool = True
    x_label: str = Field(default="x", max_length=40)
    row_heights_cm: list[float | None] = Field(default_factory=list)
    gap_cells: list[str] = Field(default_factory=list)

    @field_validator("row_heights_cm")
    @classmethod
    def validate_row_heights_cm(cls, v: list[float | None]) -> list[float | None]:
        return _validate_row_heights(v)

    @field_validator("gap_cells")
    @classmethod
    def validate_gap_cells(cls, v: list[str]) -> list[str]:
        return _normalize_gap_cells(v)

    @model_validator(mode="after")
    def validate_range(self) -> "ValueTableConfig":
        if self.x_mode == "range":
            if not (math.isfinite(self.x_start) and math.isfinite(self.x_end) and math.isfinite(self.x_step)):
                raise ValueError("x_start, x_end und x_step müssen endliche Zahlen sein.")
            if self.x_end < self.x_start:
                raise ValueError("x_end muss größer oder gleich x_start sein.")
            count = math.floor((self.x_end - self.x_start) / self.x_step + 1e-9) + 1
            if count > MAX_VALUE_TABLE_POINTS:
                raise ValueError(
                    f"Zu viele x-Werte ({count}). Maximal {MAX_VALUE_TABLE_POINTS} Stützstellen erlaubt."
                )
        return self


class TableStyleConfig(BaseModel):
    style: TableStyle = TableStyle.BOOKTABS
    array_stretch: float = Field(default=1.3, ge=0.8, le=3.0)
    row_height_cm: float | None = Field(default=None, ge=0.4, le=10.0)
    header_bg_color: str | None = None
    zebra_bg_color: str = "#F1F5F9"
    bold_header: bool = True
    gap_style: GapStyle = GapStyle.LINE
    gap_line_width_em: float = Field(default=2.5, ge=0.5, le=10.0)
    wrap_table_env: bool = False
    caption: str = Field(default="", max_length=300)
    label: str = Field(default="", max_length=120)

    @field_validator("header_bg_color")
    @classmethod
    def validate_header_bg_color(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return None
        if not _HEX_COLOR_RE.match(v):
            raise ValueError(f"Ungültige Hex-Farbe '{v}'. Erwartet wird #RRGGBB.")
        return v.upper()

    @field_validator("zebra_bg_color")
    @classmethod
    def validate_zebra_bg_color(cls, v: str) -> str:
        if not _HEX_COLOR_RE.match(v):
            raise ValueError(f"Ungültige Hex-Farbe '{v}'. Erwartet wird #RRGGBB.")
        return v.upper()


class TabelleConfig(BaseGeneratorConfig):
    mode: TabelleMode = TabelleMode.FREE
    output_mode: OutputMode = OutputMode.SOLUTION
    free_table: FreeTableConfig = Field(default_factory=FreeTableConfig)
    value_table: ValueTableConfig = Field(default_factory=ValueTableConfig)
    style: TableStyleConfig = Field(default_factory=TableStyleConfig)


class ComputedTableData(BaseModel):
    rows: list[list[str]]
    columns: list[ColumnConfig]
    header_row: bool
    header_col: bool
    warnings: list[str] = Field(default_factory=list)


class TabelleResponse(BaseModel):
    latex: str
    snippet: str
    required_packages: list[str]
    computed_table: ComputedTableData | None = None
    warnings: list[str] = Field(default_factory=list)
