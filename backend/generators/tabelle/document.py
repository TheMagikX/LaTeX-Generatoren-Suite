# SPDX-License-Identifier: AGPL-3.0-or-later

from core.latex_document import (
    LatexDocumentSpec,
    font_input,
    render_latex_document,
    shared_commands_input,
    shared_package_input,
)

_TABELLE_FALLBACK_PACKAGES = r"""
\usepackage[dvipsnames,table,xcdraw]{xcolor}
\usepackage{booktabs}
\usepackage{float}
\usepackage{tabularray}
"""

_TABELLE_TBLR_SETUP = r"""
\usepackage{tabularray}
\UseTblrLibrary{booktabs}
"""


def build_preview_document(
    snippet: str,
    *,
    font_family: str = "Lato",
    include_shared_packages: bool = True,
    include_commands: bool = True,
) -> str:
    """Bettet ein Tabellen-Snippet in ein kompilierbares standalone-Dokument ein."""
    # tabularray mit width=\linewidth benötigt in standalone eine feste Textbreite (varwidth).
    is_float = r"\begin{table}" in snippet
    class_options = ("border=6pt", "varwidth=22cm")
    extra_preamble = (
        (_TABELLE_TBLR_SETUP.strip(), r"\usepackage{caption}")
        if is_float
        else (_TABELLE_TBLR_SETUP.strip(),)
    )

    return render_latex_document(
        LatexDocumentSpec(
            body=snippet,
            document_class="standalone",
            class_options=class_options,
            preamble_parts=(
                shared_package_input(include_shared_packages, _TABELLE_FALLBACK_PACKAGES),
                shared_commands_input(include_commands),
                font_input(font_family),
                *extra_preamble,
            ),
        )
    )
