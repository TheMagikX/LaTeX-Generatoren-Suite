# SPDX-License-Identifier: AGPL-3.0-or-later

import math
import re

from core.math_eval import _eval_pgfmath_func
from models.tabelle import (
    MAX_VALUE_TABLE_POINTS,
    ColumnAlign,
    ColumnConfig,
    ColumnType,
    ComputedTableData,
    ValueOrientation,
    ValueTableConfig,
)

from .escaping import format_german_number

_LIST_SPLIT_RE = re.compile(r"[;\s]+")


def _parse_x_list(text: str) -> tuple[list[float], list[str]]:
    warnings: list[str] = []
    raw = text.strip()
    if not raw:
        return [], ["Keine x-Werte angegeben."]

    # Unterstützt:
    # - Semikolon/Whitespace-getrennte Zahlen (auch mit deutschem Komma: "-1,5; 0; 1,5")
    # - Komma-getrennte Zahlen mit Punkt-Dezimal: "-3, -2, -1, 0, 1, 2, 3"
    if ";" in raw:
        tokens = [t.strip() for t in raw.split(";") if t.strip()]
    elif re.search(r",\s+", raw) or (raw.count(",") >= 2 and "." in raw):
        tokens = [t.strip() for t in raw.split(",") if t.strip()]
    elif "," in raw and "." not in raw and not re.search(r"\s", raw):
        # z.B. "1,5" -> einzelne Zahl oder "1,2,3"
        parts = raw.split(",")
        if len(parts) == 2:
            tokens = [raw]
        else:
            tokens = [t.strip() for t in parts if t.strip()]
    else:
        tokens = [t.strip() for t in re.split(r"[\s,]+", raw) if t.strip()]

    values: list[float] = []
    for tok in tokens:
        normalized = tok.replace(",", ".")
        try:
            val = float(normalized)
            if not math.isfinite(val):
                warnings.append(f"Ungültiger x-Wert ignoriert: '{tok}'.")
                continue
            values.append(val)
        except ValueError:
            warnings.append(f"Ungültiger x-Wert ignoriert: '{tok}'.")

    if len(values) > MAX_VALUE_TABLE_POINTS:
        warnings.append(f"Es wurden nur die ersten {MAX_VALUE_TABLE_POINTS} x-Werte verwendet.")
        values = values[:MAX_VALUE_TABLE_POINTS]

    return values, warnings


def generate_x_values(cfg: ValueTableConfig) -> tuple[list[float], list[str]]:
    """Erzeugt die Liste der x-Stützstellen aus Bereich oder expliziter Liste."""
    if cfg.x_mode == "list":
        return _parse_x_list(cfg.x_values_text)

    values: list[float] = []
    current = cfg.x_start
    eps = cfg.x_step * 1e-9
    idx = 0
    while current <= cfg.x_end + eps and len(values) < MAX_VALUE_TABLE_POINTS:
        values.append(0.0 if abs(current) < 1e-12 else current)
        idx += 1
        current = cfg.x_start + idx * cfg.x_step
    return values, []


def compute_value_table(cfg: ValueTableConfig) -> ComputedTableData:
    """Berechnet die Wertetabelle für alle konfigurierten Funktionen."""
    x_values, warnings = generate_x_values(cfg)

    formatted_xs = [
        format_german_number(x, decimals=cfg.decimals, trim_trailing_zeros=cfg.trim_trailing_zeros)
        for x in x_values
    ]

    series_rows: list[list[str]] = []
    for fn in cfg.functions:
        row_label = fn.label.strip() or fn.expression.strip() or "f(x)"
        vals: list[str] = []
        for x in x_values:
            y = _eval_pgfmath_func(fn.expression, x)
            if y is None:
                vals.append("--")
                x_disp = format_german_number(x, decimals=cfg.decimals, trim_trailing_zeros=cfg.trim_trailing_zeros)
                warnings.append(f"Definitionslücke oder ungültiger Ausdruck für '{row_label}' bei x = {x_disp}.")
            else:
                vals.append(
                    format_german_number(y, decimals=cfg.decimals, trim_trailing_zeros=cfg.trim_trailing_zeros)
                )
        series_rows.append([row_label, *vals])

    if cfg.orientation == ValueOrientation.HORIZONTAL:
        rows = [[cfg.x_label.strip() or "x", *formatted_xs], *series_rows]
        col_count = len(rows[0]) if rows else 1
        columns = [
            ColumnConfig(align=ColumnAlign.CENTER, col_type=ColumnType.MATH)
            for _ in range(col_count)
        ]
        return ComputedTableData(
            rows=rows,
            columns=columns,
            header_row=True,
            header_col=True,
            warnings=warnings,
        )

    # Vertical orientation: x in column 0, each function in a subsequent column
    header = [cfg.x_label.strip() or "x", *[r[0] for r in series_rows]]
    rows = [header]
    for i, x_str in enumerate(formatted_xs):
        rows.append([x_str, *[r[i + 1] for r in series_rows]])
    columns = [
        ColumnConfig(align=ColumnAlign.CENTER, col_type=ColumnType.MATH)
        for _ in range(len(header))
    ]
    return ComputedTableData(
        rows=rows,
        columns=columns,
        header_row=True,
        header_col=False,
        warnings=warnings,
    )
