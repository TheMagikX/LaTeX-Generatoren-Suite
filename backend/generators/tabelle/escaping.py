# SPDX-License-Identifier: AGPL-3.0-or-later

import re

from models.tabelle import ColumnType, GapStyle

_LATEX_SPECIAL_CHARS = {
    "\\": r"\textbackslash{}",
    "{": r"\{",
    "}": r"\}",
    "$": r"\$",
    "&": r"\&",
    "#": r"\#",
    "^": r"\textasciicircum{}",
    "_": r"\_",
    "~": r"\textasciitilde{}",
    "%": r"\%",
}

_LATEX_ESCAPE_RE = re.compile(r"[\\{}$&#^_~%]")
_LABEL_SANITIZE_RE = re.compile(r"[^a-zA-Z0-9_:.\-]+")


def escape_latex_text(text: str) -> str:
    """Escaped alle 10 LaTeX-Sonderzeichen sicher für den Text-Modus."""
    if not text:
        return ""
    normalized = text.replace("\r\n", "\n").replace("\r", "\n").replace("\n", " ")
    return _LATEX_ESCAPE_RE.sub(lambda m: _LATEX_SPECIAL_CHARS[m.group(0)], normalized)


def sanitize_label(label: str) -> str:
    """Normalisiert einen Bezeichner für \\label{...}."""
    cleaned = _LABEL_SANITIZE_RE.sub("-", label.strip()).strip("-")
    return cleaned


def format_german_number(value: float, decimals: int = 2, trim_trailing_zeros: bool = True) -> str:
    """Formatiert eine Zahl mit deutschem Komma '{,}' für den Mathe-Modus."""
    if abs(value) < 1e-12:
        value = 0.0
    formatted = f"{value:.{decimals}f}"
    if trim_trailing_zeros and "." in formatted:
        formatted = formatted.rstrip("0").rstrip(".")
    if formatted == "-0":
        formatted = "0"
    return formatted.replace(".", "{,}")


def wrap_math_content(raw: str) -> str:
    """Wickelt nicht-leeren Inhalt in $...$ ein, ohne doppeltes $$...$$ zu erzeugen."""
    stripped = raw.strip()
    if not stripped:
        return ""
    if stripped.startswith("$") and stripped.endswith("$") and len(stripped) >= 2:
        inner = stripped[1:-1].strip()
        if not inner:
            return ""
        return f"${inner}$"
    return f"${stripped}$"


def format_cell_content(
    raw: str,
    col_type: ColumnType,
    *,
    is_header: bool = False,
    bold_header: bool = True,
) -> str:
    """Formatiert einen Zelleninhalt gemäß Spaltentyp (Text vs. Mathe) und Header-Option."""
    if not raw or not raw.strip():
        return ""
    if col_type == ColumnType.MATH:
        content = wrap_math_content(raw)
        if is_header and bold_header and content.startswith("$") and content.endswith("$"):
            inner = content[1:-1]
            return rf"$\mathbf{{{inner}}}$"
        return content
    escaped = escape_latex_text(raw.strip())
    if is_header and bold_header:
        return rf"\textbf{{{escaped}}}"
    return escaped


def render_gap(
    gap_style: GapStyle,
    gap_line_width_em: float,
    formatted_solution: str,
) -> str:
    """Rendert den Inhalt einer Lücken-Zelle in der Schülerversion."""
    if gap_style == GapStyle.EMPTY:
        return ""
    if gap_style == GapStyle.LINE:
        width = f"{gap_line_width_em:g}"
        return rf"\rule{{{width}em}}{{0.4pt}}"
    if gap_style == GapStyle.PHANTOM:
        if not formatted_solution:
            return ""
        return rf"\phantom{{{formatted_solution}}}"
    return ""
