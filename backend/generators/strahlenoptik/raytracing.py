# SPDX-License-Identifier: AGPL-3.0-or-later

"""Optics and ray-tracing logic: reflection, refraction (Snell/TIR), and Fresnel."""

import math
from typing import Any, Dict, List, Optional, Tuple

from models.strahlenoptik import StrahlenoptikConfig

from .geometry import (
    EPS,
    _norm,
    ray_canvas_exit,
    ray_circular_arc_intersection,
    ray_cubic_bezier_intersection,
    ray_segment_intersection,
)
from .paths import _get_all_segments


def reflect_direction(
    D: Tuple[float, float],
    N: Tuple[float, float],
) -> Tuple[float, float]:
    """
    Reflect direction D off surface with normal N.
    The normal is flipped to face the incoming ray.
    """
    nx, ny = _norm(N[0], N[1])
    dx, dy = D

    # Flip normal to face incoming ray
    if dx * nx + dy * ny > 0:
        nx, ny = -nx, -ny

    # R = D - 2*(D·N)*N
    dot = dx * nx + dy * ny
    return _norm(dx - 2 * dot * nx, dy - 2 * dot * ny)


def refract_direction(
    D: Tuple[float, float],
    N_outward: Tuple[float, float],
    n1: float,
    n2: float,
) -> Optional[Tuple[float, float]]:
    """
    Apply Snell's law.  Returns the refracted unit direction, or None on TIR.

    N_outward is the outward normal of the surface (pointing out of medium-2).
    We orient it so it opposes D (faces the incoming ray).
    """
    nx, ny = N_outward
    # Make normal oppose the incoming ray direction
    if D[0] * nx + D[1] * ny > 0:
        nx, ny = -nx, -ny

    cos_i = -(D[0] * nx + D[1] * ny)   # cosine of angle of incidence (>0)
    cos_i = max(-1.0, min(1.0, cos_i))

    sin2_t = (n1 / n2) ** 2 * (1.0 - cos_i ** 2)

    if sin2_t > 1.0:
        return None  # Total internal reflection

    cos_t = math.sqrt(max(0.0, 1.0 - sin2_t))
    rx = (n1 / n2) * D[0] + ((n1 / n2) * cos_i - cos_t) * nx
    ry = (n1 / n2) * D[1] + ((n1 / n2) * cos_i - cos_t) * ny
    return _norm(rx, ry)


def _trace_single_ray(
    origin: Tuple[float, float],
    direction: Tuple[float, float],
    all_segs: List[Dict[str, Any]],
    bounds: Tuple[float, float, float, float],
    reflections_left: int,
    current_n: float = 1.0,
) -> Tuple[List[Tuple[float, float]], List[Dict[str, Any]]]:
    """Trace a single ray; return (path, refraction_events)."""
    path: List[Tuple[float, float]] = [origin]
    events: List[Dict[str, Any]] = []
    O = origin
    D = direction

    max_iterations = 200
    iters = 0

    while iters < max_iterations:
        iters += 1
        best_t = float('inf')
        best_hit_pt: Optional[Tuple[float, float]] = None
        best_hit_normal: Optional[Tuple[float, float]] = None
        best_seg: Optional[Dict[str, Any]] = None

        for seg in all_segs:
            result = None
            if seg['type'] == 'line':
                result = ray_segment_intersection(O, D, seg['A'], seg['B'])
            elif seg['type'] == 'curve':
                if seg['curve_type'] == 'circular':
                    result = ray_circular_arc_intersection(O, D, seg['C'], seg['r'], seg['start_ang'], seg['sweep_ang'], seg.get('bend', 0.0))
                elif seg['curve_type'] == 'bezier':
                    result = ray_cubic_bezier_intersection(O, D, seg['P0'], seg['P1'], seg['P2'], seg['P3'])

            if result and result[0] < best_t:
                best_t, ix, iy, nx, ny = result
                best_hit_pt = (ix, iy)
                # Apply orientation multiplier to the normal
                mult = seg.get('normal_mult', 1.0)
                best_hit_normal = (nx * mult, ny * mult)
                best_seg = seg

        if best_hit_pt is None:
            path.append(ray_canvas_exit(O, D, bounds))
            break

        path.append(best_hit_pt)

        if best_seg['is_refracting']:
            N = best_hit_normal # Use the outward normal from intersection logic
            n_inside = best_seg['n_inside']

            # Entering when ray direction opposes outward normal (dot < 0)
            entering = (D[0] * N[0] + D[1] * N[1]) < 0
            n1 = current_n
            n2 = n_inside if entering else 1.0

            # Normal oriented to face the incoming ray
            nx, ny = N
            if D[0] * nx + D[1] * ny > 0:
                nx, ny = -nx, -ny
            N_facing = (nx, ny)

            refracted = refract_direction(D, N, n1, n2)

            events.append({
                'point': best_hit_pt,
                'normal_facing': N_facing,
                'incident_dir': D,
                'refracted_dir': refracted,
                'n1': n1,
                'n2': n2,
                'is_tir': refracted is None,
            })

            if refracted is None:
                if reflections_left <= 0: break
                D = reflect_direction(D, best_hit_normal)
                reflections_left -= 1
            else:
                D = refracted
                current_n = n2
            O = best_hit_pt
            continue

        if not best_seg['reflecting']:
            break

        if reflections_left <= 0:
            break

        D = reflect_direction(D, best_hit_normal)
        O = best_hit_pt
        reflections_left -= 1

    return path, events


def fresnel_reflectance(cos_i: float, n1: float, n2: float) -> float:
    """Unpolarized Fresnel reflectance at a dielectric interface."""
    sin2_t = (n1 / n2) ** 2 * (1.0 - cos_i ** 2)
    if sin2_t >= 1.0:
        return 1.0
    cos_t = math.sqrt(max(0.0, 1.0 - sin2_t))
    denom_s = n1 * cos_i + n2 * cos_t
    denom_p = n2 * cos_i + n1 * cos_t
    if denom_s < EPS or denom_p < EPS:
        return 1.0
    r_s = ((n1 * cos_i - n2 * cos_t) / denom_s) ** 2
    r_p = ((n2 * cos_i - n1 * cos_t) / denom_p) ** 2
    return (r_s + r_p) / 2.0


def trace_rays(cfg: StrahlenoptikConfig) -> List[Dict[str, Any]]:
    """One entry per ray."""
    all_segs = _get_all_segments(cfg)
    bounds = (cfg.canvas_x_min, cfg.canvas_x_max, cfg.canvas_y_min, cfg.canvas_y_max)
    rays: List[Dict[str, Any]] = []

    for si, src in enumerate(cfg.light_sources):
        if src.spread > 0 and src.num_rays > 1:
            half = src.spread / 2.0
            angles = [src.angle - half + k / (src.num_rays - 1) * src.spread for k in range(src.num_rays)]
        else:
            angles = [src.angle]

        for angle in angles:
            rad = math.radians(angle)
            D = _norm(math.cos(rad), math.sin(rad))
            if D == (0.0, 0.0): continue
            path, events = _trace_single_ray((src.x, src.y), D, all_segs, bounds, cfg.max_reflections)
            rays.append({
                'path': path,
                'color': src.ray_color,
                'source_idx': si,
                'refraction_events': events,
                'draw_opacity': 1.0,
            })

            if cfg.show_partial_reflection:
                for event in events:
                    if event['is_tir']:
                        continue
                    px, py = event['point']
                    nx, ny = event['normal_facing']
                    dx, dy = event['incident_dir']
                    n1, n2 = event['n1'], event['n2']
                    cos_i = max(-1.0, min(1.0, -(dx * nx + dy * ny)))
                    R = fresnel_reflectance(cos_i, n1, n2)
                    if R < 0.01:
                        continue
                    ref_dir = reflect_direction((dx, dy), (nx, ny))
                    refl_path, _ = _trace_single_ray((px, py), ref_dir, all_segs, bounds, cfg.max_reflections)
                    rays.append({
                        'path': refl_path,
                        'color': src.ray_color,
                        'source_idx': si,
                        'refraction_events': [],
                        'draw_opacity': R,
                    })

    return rays
