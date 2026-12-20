# SPDX-License-Identifier: AGPL-3.0-or-later

"""
backend/generators/strahlenoptik
================================
2-D ray-optics generator: directed light rays, reflecting/non-reflecting
barriers (line-segment, circular arc, and cubic Bezier shapes), refraction
areas (Snell's law + TIR + Fresnel partial reflection), and shadow-zone
visualization.
"""

from models.strahlenoptik import StrahlenoptikConfig

from .geometry import (
    EPS,
    _boundary_corners_in_wedge,
    _dot,
    _get_arc_params,
    _is_angle_in_sweep,
    _is_on_canvas_boundary,
    _norm,
    _normalize_angle,
    ray_canvas_exit,
    ray_circular_arc_intersection,
    ray_cubic_bezier_intersection,
    ray_segment_intersection,
)
from .paths import (
    _approximate_path,
    _get_all_segments,
    _get_barrier_segments,
    _get_path_orientation,
    _get_refraction_segments,
    _path_to_segments,
)
from .raytracing import (
    _trace_single_ray,
    fresnel_reflectance,
    reflect_direction,
    refract_direction,
    trace_rays,
)
from .rendering import (
    _f,
    _get_area_center,
    _pt,
    _render_path,
    _render_refraction_annotations,
    _render_refraction_area_path,
    _tikz_path,
    _wrap_document,
)
from .zones import (
    _barrier_shadow_polygons_for_source,
    _shadow_polygon,
    compute_light_zones,
    compute_shadow_polygons,
)


def generate_strahlenoptik_latex(cfg: StrahlenoptikConfig) -> str:
    xmin, xmax, ymin, ymax = cfg.canvas_x_min, cfg.canvas_x_max, cfg.canvas_y_min, cfg.canvas_y_max
    rays = trace_rays(cfg)
    shadows = compute_shadow_polygons(cfg) if cfg.show_shadow_zones else []
    light_zones = compute_light_zones(cfg, rays)

    lines = [r"\begin{tikzpicture}", rf"  \fill[white] ({_f(xmin)},{_f(ymin)}) rectangle ({_f(xmax)},{_f(ymax)});"]

    for area in cfg.refraction_areas:
        path_str = _render_refraction_area_path(area)
        lines.append(rf"  \fill[{area.fill_color}, fill opacity={_f(area.fill_opacity)}] {path_str};")
        lines.append(rf"  \draw[{area.border_color}, line width={_f(area.border_width)}pt] {path_str};")
        if area.label:
            cx, cy = _get_area_center(area)
            lines.append(rf"  \node[font=\small, text={area.border_color}] at ({_f(cx)},{_f(cy)}) {{{area.label}}};")

    for zone in light_zones:
        color, opacity = zone['color'], _f(zone['opacity'])
        holes = zone.get('holes', [])
        for quad in zone['quads']:
            quad_path = _tikz_path(quad)
            if holes:
                hole_paths = " ".join(_tikz_path(hole) for hole in holes)
                lines.append(r"  \begin{scope}")
                lines.append(rf"    \clip {quad_path};")
                lines.append(rf"    \fill[even odd rule, {color}, fill opacity={opacity}] {quad_path} {hole_paths};")
                lines.append(r"  \end{scope}")
            else:
                lines.append(rf"  \fill[{color}, fill opacity={opacity}] {quad_path};")

    for shadow in shadows:
        lines.append(rf"  \fill[{shadow['color']}, fill opacity={_f(shadow['opacity'])}] {_tikz_path(shadow['points'])};")

    if cfg.show_grid:
        lines.append(rf"  \draw[gray!25, very thin, step={_f(cfg.grid_step)}] ({_f(xmin)},{_f(ymin)}) grid ({_f(xmax)},{_f(ymax)});")

    for barrier in cfg.barriers:
        path_str = _render_path(barrier.nodes, barrier.is_closed)
        if not path_str:
            continue
        if barrier.reflecting:
            lines.append(rf"  \draw[gray!60, line width={_f(barrier.line_width + 1)}pt] {path_str};")
        lines.append(rf"  \draw[{barrier.color}, line width={_f(barrier.line_width)}pt] {path_str};")

    arrow = "->" if cfg.ray_arrow else "-"
    for ray in rays:
        p = ray['path']
        opacity = ray.get('draw_opacity', 1.0)
        opacity_str = f", draw opacity={_f(opacity)}" if opacity < 0.999 else ""
        for k in range(len(p)-1):
            lines.append(rf"  \draw[{arrow if k==len(p)-2 else '-'}, {ray['color']}{opacity_str}, line width={_f(cfg.ray_line_width)}pt] {_pt(p[k])} -- {_pt(p[k+1])};")

    for line in _render_refraction_annotations(cfg, rays): lines.append(line)

    for src in cfg.light_sources:
        lines.append(rf"  \fill[{src.ray_color}] ({_f(src.x)},{_f(src.y)}) circle ({_f(src.source_size)}pt);")

    lines.append(rf"  \draw[black, thin] ({_f(xmin)},{_f(ymin)}) rectangle ({_f(xmax)},{_f(ymax)});")
    lines.append(r"\end{tikzpicture}")
    return _wrap_document("\n".join(lines), cfg)


__all__ = [
    "EPS",
    "_norm",
    "_dot",
    "_normalize_angle",
    "_is_angle_in_sweep",
    "_get_arc_params",
    "ray_segment_intersection",
    "ray_circular_arc_intersection",
    "ray_cubic_bezier_intersection",
    "reflect_direction",
    "refract_direction",
    "ray_canvas_exit",
    "_get_path_orientation",
    "_path_to_segments",
    "_get_barrier_segments",
    "_get_refraction_segments",
    "_get_all_segments",
    "_trace_single_ray",
    "fresnel_reflectance",
    "trace_rays",
    "_approximate_path",
    "_shadow_polygon",
    "compute_shadow_polygons",
    "_barrier_shadow_polygons_for_source",
    "_is_on_canvas_boundary",
    "_boundary_corners_in_wedge",
    "compute_light_zones",
    "_f",
    "_pt",
    "_render_path",
    "_tikz_path",
    "_render_refraction_annotations",
    "_render_refraction_area_path",
    "_get_area_center",
    "generate_strahlenoptik_latex",
    "_wrap_document",
]
