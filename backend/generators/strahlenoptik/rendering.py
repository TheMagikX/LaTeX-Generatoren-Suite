# SPDX-License-Identifier: AGPL-3.0-or-later

"""LaTeX / TikZ formatting helpers, annotation rendering, and document wrapper."""

import math
from typing import Any, Dict, List, Tuple

from core.latex_document import LatexDocumentSpec, font_input, render_latex_document
from models.strahlenoptik import PathNode, RefractionArea, StrahlenoptikConfig


def _f(v: float) -> str:
    if math.isnan(v): return "0"
    v = max(-1000.0, min(1000.0, v))
    s = f"{v:.4f}".rstrip("0").rstrip(".")
    return s if s else "0"


def _pt(p: Tuple[float, float]) -> str:
    return f"({_f(p[0])},{_f(p[1])})"


def _render_path(nodes: List[PathNode], is_closed: bool) -> str:
    """Generate a TikZ path string from nodes."""
    if not nodes:
        return ""
    num_nodes = len(nodes)
    parts = [_pt((nodes[0].x, nodes[0].y))]

    limit = num_nodes if is_closed else num_nodes - 1
    for i in range(limit):
        n1 = nodes[i]
        n2 = nodes[(i + 1) % num_nodes]
        p2_str = _pt((n2.x, n2.y))

        if n1.connection == "line":
            parts.append(f"-- {p2_str}")
        elif n1.connection == "arc":
            parts.append(f"to[bend left={_f(n1.bend)}] {p2_str}")
        elif n1.connection == "bezier":
            parts.append(f"to[out={_f(n1.out_angle)}, in={_f(n1.in_angle)}] {p2_str}")

    if is_closed:
        parts.append("-- cycle")
    return " ".join(parts)


def _tikz_path(pts: List[Tuple[float, float]], close: bool = True) -> str:
    if not pts: return ""
    path = " -- ".join(_pt(p) for p in pts)
    return path + (" -- cycle" if close else "")


def _render_refraction_annotations(
    cfg: StrahlenoptikConfig,
    all_rays: List[Dict[str, Any]],
) -> List[str]:
    ann = cfg.refraction_annotations
    if not ann.show_normals and not ann.show_angle_arcs:
        return []

    lines: List[str] = []

    for ray in all_rays:
        for event in ray.get('refraction_events', []):
            px, py = event['point']
            nx, ny = event['normal_facing']
            dx, dy = event['incident_dir']

            # ── Normal line ──────────────────────────────────────────────────
            if ann.show_normals:
                hl = ann.normal_length / 2.0
                x1, y1 = px - nx * hl, py - ny * hl
                x2, y2 = px + nx * hl, py + ny * hl
                style_part = f"{ann.normal_style}, " if ann.normal_style else ""
                lines.append(
                    rf"  \draw[{style_part}{ann.normal_color}, line width={_f(ann.normal_line_width)}pt]"
                    rf" ({_f(x1)},{_f(y1)}) -- ({_f(x2)},{_f(y2)});"
                )

            # ── Angle arcs ───────────────────────────────────────────────────
            if not ann.show_angle_arcs:
                continue

            rev_dx, rev_dy = -dx, -dy
            n_ang_deg = math.degrees(math.atan2(ny, nx))

            # Incident angle α: between N_facing and reversed-incident direction
            dot_i = max(-1.0, min(1.0, nx * rev_dx + ny * rev_dy))
            alpha_deg = math.degrees(math.acos(dot_i))

            if alpha_deg > 0.1:
                cz_i = nx * rev_dy - ny * rev_dx  # (N_facing × -D)_z
                if cz_i >= 0:
                    arc_start_i, arc_end_i = n_ang_deg, n_ang_deg + alpha_deg
                else:
                    arc_start_i, arc_end_i = n_ang_deg - alpha_deg, n_ang_deg
                mid_i = (arc_start_i + arc_end_i) / 2.0
                r_i = ann.incident_radius

                lines.append(
                    rf"  \fill[{ann.incident_color}, fill opacity={_f(ann.incident_opacity)}]"
                    rf" ({_f(px)},{_f(py)}) -- ++({_f(arc_start_i)}:{_f(r_i)})"
                    rf" arc ({_f(arc_start_i)}:{_f(arc_end_i)}:{_f(r_i)}) -- cycle;"
                )
                if ann.show_angle_labels and ann.incident_label:
                    lx = px + (r_i + 0.3) * math.cos(math.radians(mid_i))
                    ly = py + (r_i + 0.3) * math.sin(math.radians(mid_i))
                    lines.append(
                        rf"  \node[font=\tiny] at ({_f(lx)},{_f(ly)}) {{{ann.incident_label}}};"
                    )

            # Refracted angle β: between -N_facing and refracted direction
            if not event['is_tir'] and event['refracted_dir'] is not None:
                rdir_x, rdir_y = event['refracted_dir']
                neg_nx, neg_ny = -nx, -ny
                neg_n_ang_deg = math.degrees(math.atan2(neg_ny, neg_nx))

                dot_r = max(-1.0, min(1.0, neg_nx * rdir_x + neg_ny * rdir_y))
                beta_deg = math.degrees(math.acos(dot_r))

                if beta_deg > 0.1:
                    cz_r = neg_nx * rdir_y - neg_ny * rdir_x
                    if cz_r >= 0:
                        arc_start_r, arc_end_r = neg_n_ang_deg, neg_n_ang_deg + beta_deg
                    else:
                        arc_start_r, arc_end_r = neg_n_ang_deg - beta_deg, neg_n_ang_deg
                    mid_r = (arc_start_r + arc_end_r) / 2.0
                    r_r = ann.refracted_radius

                    lines.append(
                        rf"  \fill[{ann.refracted_color}, fill opacity={_f(ann.refracted_opacity)}]"
                        rf" ({_f(px)},{_f(py)}) -- ++({_f(arc_start_r)}:{_f(r_r)})"
                        rf" arc ({_f(arc_start_r)}:{_f(arc_end_r)}:{_f(r_r)}) -- cycle;"
                    )
                    if ann.show_angle_labels and ann.refracted_label:
                        lx = px + (r_r + 0.3) * math.cos(math.radians(mid_r))
                        ly = py + (r_r + 0.3) * math.sin(math.radians(mid_r))
                        lines.append(
                            rf"  \node[font=\tiny] at ({_f(lx)},{_f(ly)}) {{{ann.refracted_label}}};"
                        )

    return lines


def _render_refraction_area_path(area: RefractionArea) -> str:
    if area.mode == "path" and area.nodes:
        return _render_path(area.nodes, True)
    else:
        x1, y1, x2, y2 = area.x_min, area.y_min, area.x_max, area.y_max
        return rf"({_f(x1)},{_f(y1)}) rectangle ({_f(x2)},{_f(y2)})"


def _get_area_center(area: RefractionArea) -> Tuple[float, float]:
    if area.mode == "path" and area.nodes:
        xs = [n.x for n in area.nodes]
        ys = [n.y for n in area.nodes]
        if xs and ys:
            return (sum(xs)/len(xs), sum(ys)/len(ys))
    return ((area.x_min + area.x_max)/2, (area.y_min + area.y_max)/2)


def _wrap_document(body, cfg):
    return render_latex_document(
        LatexDocumentSpec(
            body=body,
            class_options=("tikz", "border=6pt"),
            preamble_parts=(
                r"\usepackage{tikz}",
                r"\usetikzlibrary{arrows.meta}",
                font_input(cfg.font_family),
            ),
        )
    )
