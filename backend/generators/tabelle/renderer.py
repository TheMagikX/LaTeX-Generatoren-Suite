# SPDX-License-Identifier: AGPL-3.0-or-later

from models.tabelle import (
    ColumnAlign,
    ColumnConfig,
    OutputMode,
    TableStyle,
    TableStyleConfig,
)

from .escaping import escape_latex_text, format_cell_content, render_gap, sanitize_label


def _hex_to_xcolor_html(hex_color: str) -> str:
    return hex_color.lstrip("#").upper()


def _build_col_spec(
    columns: list[ColumnConfig],
    num_cols: int,
) -> str:
    parts: list[str] = []
    for idx in range(num_cols):
        col = columns[idx] if idx < len(columns) else ColumnConfig()
        align_char = "l" if col.align in (ColumnAlign.LEFT, ColumnAlign.PARAGRAPH) else col.align.value
        if col.width_cm is not None:
            parts.append(f"Q[{align_char},m,wd={col.width_cm:g}cm]")
        elif col.align == ColumnAlign.PARAGRAPH:
            parts.append("Q[l,m,wd=2.5cm]")
        else:
            parts.append(f"X[{align_char},m]")
    return " ".join(parts)


def collect_required_packages(
    style_cfg: TableStyleConfig,
    columns: list[ColumnConfig],
) -> list[str]:
    """Ermittelt die für das erzeugte tabularray-Snippet benötigten LaTeX-Pakete."""
    _ = columns
    packages: list[str] = ["tabularray"]
    if style_cfg.style == TableStyle.BOOKTABS:
        packages.append("booktabs")
    if style_cfg.style == TableStyle.ZEBRA or style_cfg.header_bg_color:
        packages.append("xcolor")
    if style_cfg.wrap_table_env:
        packages.append("float")
    return packages


def render_table_snippet(
    rows: list[list[str]],
    columns: list[ColumnConfig],
    *,
    header_row: bool,
    header_col: bool,
    gap_cells: list[str],
    output_mode: OutputMode,
    style_cfg: TableStyleConfig,
    row_heights_cm: list[float | None] | None = None,
) -> str:
    """Erzeugt einen sauberen tabularray-(tblr-)Block für TeXstudio."""
    if not rows:
        return ""

    num_cols = max(len(r) for r in rows)
    if num_cols == 0:
        return ""

    gap_set = set(gap_cells) if output_mode == OutputMode.STUDENT else set()
    col_spec = _build_col_spec(columns, num_cols)
    per_row_heights = row_heights_cm or []

    color_defs: list[str] = []
    if style_cfg.header_bg_color:
        color_defs.append(
            rf"\definecolor{{tblHdrBg}}{{HTML}}{{{_hex_to_xcolor_html(style_cfg.header_bg_color)}}}"
        )
    if style_cfg.style == TableStyle.ZEBRA:
        color_defs.append(
            rf"\definecolor{{tblZebraBg}}{{HTML}}{{{_hex_to_xcolor_html(style_cfg.zebra_bg_color)}}}"
        )

    tblr_opts: list[str] = [
        r"width = \linewidth",
        f"colspec = {{{col_spec}}}",
    ]

    if style_cfg.row_height_cm is None and abs(style_cfg.array_stretch - 1.0) > 1e-6:
        rowsep_pt = round(2.0 * style_cfg.array_stretch, 1)
        tblr_opts.append(f"rowsep = {rowsep_pt:g}pt")

    if style_cfg.style == TableStyle.GRID:
        tblr_opts.append("hlines")
        tblr_opts.append("vlines")
    elif style_cfg.style == TableStyle.ZEBRA:
        tblr_opts.append("hline{1,Z} = {solid}")
        if header_row and len(rows) > 1:
            tblr_opts.append("hline{2} = {solid}")

    data_row_index = 0
    row_lines: list[str] = []
    for r_idx, raw_row in enumerate(rows):
        is_hdr_row = header_row and r_idx == 0
        row_attrs: list[str] = []

        row_height = (
            per_row_heights[r_idx]
            if r_idx < len(per_row_heights) and per_row_heights[r_idx] is not None
            else style_cfg.row_height_cm
        )
        if row_height is not None:
            row_attrs.append(f"ht={row_height:g}cm")

        if is_hdr_row and style_cfg.header_bg_color:
            row_attrs.append("bg=tblHdrBg")
        elif not is_hdr_row:
            if style_cfg.style == TableStyle.ZEBRA and data_row_index % 2 == 1:
                row_attrs.append("bg=tblZebraBg")
            data_row_index += 1

        if row_attrs:
            tblr_opts.append(f"row{{{r_idx + 1}}} = {{{', '.join(row_attrs)}}}")

        cells: list[str] = []
        for c_idx in range(num_cols):
            raw_val = raw_row[c_idx] if c_idx < len(raw_row) else ""
            col_cfg = columns[c_idx] if c_idx < len(columns) else ColumnConfig()
            is_header_cell = is_hdr_row or (header_col and c_idx == 0)

            formatted = format_cell_content(
                raw_val,
                col_cfg.col_type,
                is_header=is_header_cell,
                bold_header=style_cfg.bold_header,
            )

            if f"{r_idx}:{c_idx}" in gap_set:
                cell_out = render_gap(
                    style_cfg.gap_style,
                    style_cfg.gap_line_width_em,
                    formatted,
                )
            else:
                cell_out = formatted

            cells.append(cell_out)

        row_lines.append(" & ".join(cells) + r" \\")

    lines: list[str] = []
    lines.extend(color_defs)

    indent = ""
    if style_cfg.wrap_table_env:
        lines.append(r"\begin{table}[H]")
        lines.append(r"  \centering")
        indent = "  "

    lines.append(rf"{indent}\begin{{tblr}}{{")
    for opt in tblr_opts:
        lines.append(f"{indent}  {opt},")
    lines.append(f"{indent}}}")

    row_indent = indent + "  "
    if style_cfg.style == TableStyle.BOOKTABS:
        lines.append(rf"{row_indent}\toprule")

    for r_idx, row_body in enumerate(row_lines):
        lines.append(f"{row_indent}{row_body}")
        is_hdr_row = header_row and r_idx == 0
        is_last = r_idx == len(row_lines) - 1
        if style_cfg.style == TableStyle.BOOKTABS:
            if is_hdr_row and not is_last:
                lines.append(rf"{row_indent}\midrule")
            elif is_last:
                lines.append(rf"{row_indent}\bottomrule")

    lines.append(rf"{indent}\end{{tblr}}")

    if style_cfg.wrap_table_env:
        caption = style_cfg.caption.strip()
        if caption:
            lines.append(rf"  \caption{{{escape_latex_text(caption)}}}")
        label = sanitize_label(style_cfg.label)
        if label:
            lines.append(rf"  \label{{{label}}}")
        lines.append(r"\end{table}")

    return "\n".join(lines)
