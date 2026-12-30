# SPDX-License-Identifier: AGPL-3.0-or-later

from models.tabelle import ComputedTableData, TabelleConfig, TabelleMode, TabelleResponse

from .document import build_preview_document
from .escaping import (
    escape_latex_text,
    format_cell_content,
    format_german_number,
    render_gap,
    sanitize_label,
    wrap_math_content,
)
from .renderer import collect_required_packages, render_table_snippet
from .value_table import compute_value_table, generate_x_values


def build_tabelle_result(cfg: TabelleConfig) -> TabelleResponse:
    """Erzeugt sowohl das vollständige Vorschau-Dokument als auch das TeXstudio-Snippet."""
    computed_table: ComputedTableData | None = None
    warnings: list[str] = []

    if cfg.mode == TabelleMode.VALUE_TABLE:
        computed_table = compute_value_table(cfg.value_table)
        rows = computed_table.rows
        columns = computed_table.columns
        header_row = computed_table.header_row
        header_col = computed_table.header_col
        gap_cells = cfg.value_table.gap_cells
        row_heights_cm = cfg.value_table.row_heights_cm
        warnings = list(computed_table.warnings)
    else:
        rows = cfg.free_table.rows
        columns = cfg.free_table.columns
        header_row = cfg.free_table.header_row
        header_col = cfg.free_table.header_col
        gap_cells = cfg.free_table.gap_cells
        row_heights_cm = cfg.free_table.row_heights_cm

    snippet = render_table_snippet(
        rows,
        columns,
        header_row=header_row,
        header_col=header_col,
        gap_cells=gap_cells,
        output_mode=cfg.output_mode,
        style_cfg=cfg.style,
        row_heights_cm=row_heights_cm,
    )
    required_packages = collect_required_packages(cfg.style, columns)
    latex = build_preview_document(
        snippet,
        font_family=cfg.font_family,
        include_shared_packages=cfg.pakete_laden,
        include_commands=cfg.command_laden,
    )
    return TabelleResponse(
        latex=latex,
        snippet=snippet,
        required_packages=required_packages,
        computed_table=computed_table,
        warnings=warnings,
    )


def generate_tabelle_latex(cfg: TabelleConfig) -> str:
    """Kompatibilitäts-Helper für Golden-Master-Tests (liefert vollständiges LaTeX)."""
    return build_tabelle_result(cfg).latex


__all__ = [
    "build_tabelle_result",
    "generate_tabelle_latex",
    "compute_value_table",
    "generate_x_values",
    "render_table_snippet",
    "collect_required_packages",
    "build_preview_document",
    "escape_latex_text",
    "format_cell_content",
    "format_german_number",
    "render_gap",
    "sanitize_label",
    "wrap_math_content",
]
