# SPDX-License-Identifier: AGPL-3.0-or-later

from core.latex_document import (
    HEXCOL_TIKZ_KEY,
    LatexDocumentSpec,
    font_input,
    render_latex_document,
    shared_commands_input,
    shared_package_input,
)
from models.geometrie import GeometrieConfig

from .solver import (
    _angle_at_vertex,
    _polygon_area,
    solve_quadrilateral,
    solve_triangle,
)
from .tikz import (
    _angle_color_opt,
    _format_angle_label,
    _generate_tikz_body,
    _generate_tikz_quad,
)

__all__ = [
    "generate_geometrie_latex",
    "solve_triangle",
    "solve_quadrilateral",
    "_polygon_area",
    "_angle_at_vertex",
    "_format_angle_label",
    "_angle_color_opt",
    "_generate_tikz_body",
    "_generate_tikz_quad",
]


def generate_geometrie_latex(
    cfg: GeometrieConfig,
    precomputed_result: tuple[dict | None, str | None] | None = None,
) -> str:
    if cfg.shape == "Triangle":
        result, error = (
            precomputed_result
            if precomputed_result is not None
            else solve_triangle(cfg.construction)
        )
        if error or result is None:
            tikz_body = f"% Fehler: {error}"
        else:
            tikz_body = _generate_tikz_body(cfg, result)
    else:
        result, error = (
            precomputed_result
            if precomputed_result is not None
            else solve_quadrilateral(cfg.quad_construction)
        )
        if error or result is None:
            tikz_body = f"% Fehler: {error}"
        else:
            tikz_body = _generate_tikz_quad(cfg, result)

    default_pakete = (
        "\\usepackage{tikz}\n"
        "\\usetikzlibrary{calc, angles, quotes, intersections}\n"
    )
    body = "\\begin{tikzpicture}\n" + tikz_body.strip() + "\n\\end{tikzpicture}"

    return render_latex_document(
        LatexDocumentSpec(
            body=body,
            class_options=("border=5mm",),
            preamble_parts=(
                shared_package_input(cfg.pakete_laden, default_pakete),
                shared_commands_input(cfg.command_laden),
                font_input(getattr(cfg, "font_family", "Lato")),
                cfg.preamble_add,
                HEXCOL_TIKZ_KEY,
            ),
        )
    )
