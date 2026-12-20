# SPDX-License-Identifier: AGPL-3.0-or-later

"""Shadow polygon and illuminated light-zone computation."""

from typing import Any, Dict, List, Optional, Tuple

from models.strahlenoptik import LightSource, StrahlenoptikConfig

from .geometry import EPS, _boundary_corners_in_wedge, _is_on_canvas_boundary, _norm
from .paths import _approximate_path


def _shadow_polygon(L: Tuple[float, float], A: Tuple[float, float], B: Tuple[float, float]) -> Optional[List[Tuple[float, float]]]:
    lx, ly = L
    ax, ay = A
    bx, by = B
    da = _norm(ax - lx, ay - ly)
    db = _norm(bx - lx, by - ly)
    if da == (0.0, 0.0) or db == (0.0, 0.0): return None
    return [A, B, (bx + 500 * db[0], by + 500 * db[1]), (ax + 500 * da[0], ay + 500 * da[1])]


def compute_shadow_polygons(cfg: StrahlenoptikConfig) -> List[Dict[str, Any]]:
    result: List[Dict[str, Any]] = []
    for barrier in cfg.barriers:
        pts = _approximate_path(barrier.nodes, barrier.is_closed)
        if len(pts) < 2:
            continue
        for i in range(len(pts) - 1):
            A, B = pts[i], pts[i+1]
            for src in cfg.light_sources:
                poly = _shadow_polygon((src.x, src.y), A, B)
                if poly:
                    result.append({ 'points': poly, 'opacity': cfg.shadow_opacity, 'color': cfg.shadow_color })
    return result


def _barrier_shadow_polygons_for_source(
    cfg: StrahlenoptikConfig,
    src: LightSource,
) -> List[List[Tuple[float, float]]]:
    holes: List[List[Tuple[float, float]]] = []
    for barrier in cfg.barriers:
        pts = _approximate_path(barrier.nodes, barrier.is_closed)
        if len(pts) < 2:
            continue
        for i in range(len(pts) - 1):
            poly = _shadow_polygon((src.x, src.y), pts[i], pts[i + 1])
            if poly:
                holes.append(poly)
    return holes


def compute_light_zones(cfg: StrahlenoptikConfig, rays: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    zones: List[Dict[str, Any]] = []
    bounds = (cfg.canvas_x_min, cfg.canvas_x_max, cfg.canvas_y_min, cfg.canvas_y_max)
    for si, src in enumerate(cfg.light_sources):
        if not src.show_light_zone: continue
        src_rays = [r for r in rays if r['source_idx'] == si]
        quads: List[List[Tuple[float, float]]] = []
        holes = _barrier_shadow_polygons_for_source(cfg, src)
        if len(src_rays) >= 2:
            for i in range(len(src_rays) - 1):
                p, q = src_rays[i]['path'], src_rays[i + 1]['path']
                n_segs = min(len(p), len(q)) - 1
                for k in range(n_segs):
                    boundary_corners: List[Tuple[float, float]] = []
                    if (
                        k == 0 and
                        abs(p[k][0] - q[k][0]) < EPS and
                        abs(p[k][1] - q[k][1]) < EPS and
                        _is_on_canvas_boundary(p[k+1], bounds) and
                        _is_on_canvas_boundary(q[k+1], bounds)
                    ):
                        boundary_corners = _boundary_corners_in_wedge(p[k], p[k+1], q[k+1], bounds)
                    quads.append([p[k], p[k+1], *boundary_corners, q[k+1], q[k]])
        zones.append({ 'src_x': src.x, 'src_y': src.y, 'angle': src.angle, 'spread': src.spread,
                       'quads': quads, 'holes': holes, 'color': src.ray_color, 'opacity': src.light_zone_opacity })
    return zones
