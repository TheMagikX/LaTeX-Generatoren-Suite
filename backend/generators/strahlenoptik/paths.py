# SPDX-License-Identifier: AGPL-3.0-or-later

"""Path approximation and conversion of barriers/refraction areas to segments."""

import math
from typing import Any, Dict, List, Tuple

from models.strahlenoptik import PathNode, StrahlenoptikConfig

from .geometry import EPS, _get_arc_params, _norm


def _approximate_path(nodes: List[PathNode], is_closed: bool) -> List[Tuple[float, float]]:
    """Convert a curved path into a sequence of points for shadow/grid calculation."""
    if not nodes:
        return []
    pts = []
    num_nodes = len(nodes)
    limit = num_nodes if is_closed else num_nodes - 1

    for i in range(limit):
        n1 = nodes[i]
        n2 = nodes[(i + 1) % num_nodes]
        p1 = (n1.x, n1.y)
        p2 = (n2.x, n2.y)

        if i == 0:
            pts.append(p1)

        if n1.connection == "line":
            pts.append(p2)
        elif n1.connection == "arc":
            params = _get_arc_params(p1, p2, n1.bend)
            if params:
                c = params['C']
                r = params['r']
                s, sw = params['start'], params['sweep']
                # Subdivide arc
                n_sub = 16
                for k in range(1, n_sub + 1):
                    ang = s + sw * k / n_sub
                    pts.append((c[0] + r * math.cos(math.radians(ang)),
                                c[1] + r * math.sin(math.radians(ang))))
            else:
                pts.append(p2)
        elif n1.connection == "bezier":
            L = math.sqrt((p2[0]-p1[0])**2 + (p2[1]-p1[1])**2)
            dist = L / 3.0
            a_out = math.radians(n1.out_angle)
            a_in = math.radians(n1.in_angle)
            c1 = (p1[0] + dist * math.cos(a_out), p1[1] + dist * math.sin(a_out))
            c2 = (p2[0] - dist * math.cos(a_in), p2[1] - dist * math.sin(a_in))
            n_sub = 16
            for k in range(1, n_sub + 1):
                t = k / n_sub
                x = (1-t)**3*p1[0] + 3*(1-t)**2*t*c1[0] + 3*(1-t)*t**2*c2[0] + t**3*p2[0]
                y = (1-t)**3*p1[1] + 3*(1-t)**2*t*c1[1] + 3*(1-t)*t**2*c2[1] + t**3*p2[1]
                pts.append((x, y))
    return pts


def _get_path_orientation(nodes: List[PathNode], is_closed: bool) -> float:
    """Returns > 0 for CCW, < 0 for CW."""
    pts = _approximate_path(nodes, is_closed)
    if len(pts) < 3:
        return 1.0
    area = 0.0
    for i in range(len(pts)):
        p1 = pts[i]
        p2 = pts[(i + 1) % len(pts)]
        area += (p1[0] * p2[1] - p2[0] * p1[1])
    return area


def _path_to_segments(nodes: List[PathNode], is_closed: bool, metadata: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Convert a path of nodes into oriented boundary segments."""
    if not nodes or len(nodes) < 2:
        return []

    # Detect orientation to ensure right-hand normal is outward
    orientation = _get_path_orientation(nodes, is_closed)
    # If CW, we need to flip the right-hand normal to make it outward
    normal_mult = 1.0 if orientation >= 0 else -1.0

    segs = []
    n_nodes = len(nodes)
    count = n_nodes if is_closed else n_nodes - 1

    for i in range(count):
        node1 = nodes[i]
        node2 = nodes[(i + 1) % n_nodes]

        P1 = (node1.x, node1.y)
        P2 = (node2.x, node2.y)

        # Metadata for this segment
        seg_meta = {**metadata, 'normal_mult': normal_mult}

        if node1.connection == "line":
            dx, dy = P2[0] - P1[0], P2[1] - P1[1]
            if abs(dx) < EPS and abs(dy) < EPS:
                continue
            nx, ny = _norm(dy, -dx)
            segs.append({
                'type': 'line',
                'A': P1,
                'B': P2,
                'outward_normal': (nx, ny),
                **seg_meta
            })
        elif node1.connection == "arc":
            params = _get_arc_params(P1, P2, node1.bend)
            if params:
                segs.append({
                    'type': 'curve',
                    'curve_type': 'circular',
                    'C': params['C'],
                    'r': params['r'],
                    'start_ang': params['start'],
                    'sweep_ang': params['sweep'],
                    'bend': node1.bend,
                    **seg_meta
                })
            else:
                # Fallback to line
                dx, dy = P2[0] - P1[0], P2[1] - P1[1]
                nx, ny = _norm(dy, -dx)
                segs.append({
                    'type': 'line',
                    'A': P1, 'B': P2,
                    'outward_normal': (nx, ny),
                    **seg_meta
                })
        elif node1.connection == "bezier":
            L = math.sqrt((P2[0]-P1[0])**2 + (P2[1]-P1[1])**2)
            dist = L / 3.0
            a_out = math.radians(node1.out_angle)
            a_in = math.radians(node1.in_angle)

            C1 = (P1[0] + dist * math.cos(a_out), P1[1] + dist * math.sin(a_out))
            C2 = (P2[0] - dist * math.cos(a_in), P2[1] - dist * math.sin(a_in))

            segs.append({
                'type': 'curve',
                'curve_type': 'bezier',
                'P0': P1, 'P1': C1, 'P2': C2, 'P3': P2,
                **seg_meta
            })

    return segs


def _get_barrier_segments(cfg: StrahlenoptikConfig) -> List[Dict[str, Any]]:
    """Flatten all barrier nodes into boundary segments."""
    segs: List[Dict[str, Any]] = []
    for bi, barrier in enumerate(cfg.barriers):
        meta = {
            'reflecting': barrier.reflecting,
            'is_refracting': False,
            'barrier_idx': bi
        }
        segs.extend(_path_to_segments(barrier.nodes, barrier.is_closed, meta))
    return segs


def _get_refraction_segments(cfg: StrahlenoptikConfig) -> List[Dict[str, Any]]:
    """Convert each RefractionArea into oriented boundary segments."""
    segs: List[Dict[str, Any]] = []
    for ai, area in enumerate(cfg.refraction_areas):
        n = area.refractive_index
        meta = {
            'n_inside': n,
            'is_refracting': True,
            'area_idx': ai
        }

        if area.mode == "path":
            # Areas are always closed paths
            segs.extend(_path_to_segments(area.nodes, True, meta))
        else:
            # Rectangle boundaries
            xmn, xmx = area.x_min, area.x_max
            ymn, ymx = area.y_min, area.y_max
            edges = [
                ((xmn, ymn), (xmx, ymn), (0.0, -1.0)),   # bottom
                ((xmx, ymn), (xmx, ymx), (1.0,  0.0)),   # right
                ((xmx, ymx), (xmn, ymx), (0.0,  1.0)),   # top
                ((xmn, ymx), (xmn, ymn), (-1.0, 0.0)),   # left
            ]
            for A, B, N in edges:
                segs.append({
                    'type': 'line',
                    'A': A,
                    'B': B,
                    'outward_normal': N,
                    **meta
                })
    return segs


def _get_all_segments(cfg: StrahlenoptikConfig) -> List[Dict[str, Any]]:
    """Combine barrier and refraction boundary segments."""
    return _get_barrier_segments(cfg) + _get_refraction_segments(cfg)
