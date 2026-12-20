# SPDX-License-Identifier: AGPL-3.0-or-later

"""2-D geometry helpers, ray intersections, and canvas boundary utilities."""

import math
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

EPS = 1e-9


def _norm(vx: float, vy: float) -> Tuple[float, float]:
    """Normalize a 2-D vector; returns (0,0) if degenerate."""
    length = math.sqrt(vx * vx + vy * vy)
    if length < EPS:
        return (0.0, 0.0)
    return (vx / length, vy / length)


def _dot(v1: Tuple[float, float], v2: Tuple[float, float]) -> float:
    return v1[0] * v2[0] + v1[1] * v2[1]


def _normalize_angle(a: float) -> float:
    """Normalize angle to [0, 360)."""
    return a % 360.0


def _is_angle_in_sweep(a: float, start: float, sweep: float) -> bool:
    """Check if angle a is within a sweep starting at start."""
    a = _normalize_angle(a)
    s = _normalize_angle(start)
    if sweep >= 0:
        # CCW sweep
        if s + sweep <= 360:
            return s - EPS <= a <= s + sweep + EPS
        else:
            # Wraps around 360
            return a >= s - EPS or a <= (s + sweep) % 360 + EPS
    else:
        # CW sweep (sweep is negative)
        if s + sweep >= 0:
            return s + sweep - EPS <= a <= s + EPS
        else:
            # Wraps around 0
            return a <= s + EPS or a >= (s + sweep) % 360 - EPS


def _get_arc_params(P1: Tuple[float, float], P2: Tuple[float, float], bend: float) -> Optional[Dict[str, Any]]:
    """Convert points and bend angle to circular arc parameters."""
    # TikZ bend angle: central angle alpha = 2 * bend.
    # Radius r = (L/2) / sin(bend_radians).
    # sagitta h = (L/2) / tan(bend_radians).
    if abs(bend) < 0.1:
        return None

    x1, y1 = P1
    x2, y2 = P2
    L = math.sqrt((x2-x1)**2 + (y2-y1)**2)
    if L < EPS: return None

    safe_bend = max(-89.9, min(89.9, bend))
    theta = math.radians(safe_bend)

    r = abs((L/2) / math.sin(theta))
    h = (L/2) / math.tan(theta)

    vx, vy = (x2-x1)/L, (y2-y1)/L
    nx, ny = vy, -vx # Right-hand normal to chord

    # center
    cx = (x1+x2)/2 + h * nx
    cy = (y1+y2)/2 + h * ny

    start_ang = math.degrees(math.atan2(y1-cy, x1-cx))
    # If we put center on the right, bend > 0 is a CW sweep
    sweep_ang = -2 * safe_bend

    return {
        'C': (cx, cy),
        'r': r,
        'start': start_ang,
        'sweep': sweep_ang
    }


def ray_segment_intersection(
    O: Tuple[float, float],
    D: Tuple[float, float],
    A: Tuple[float, float],
    B: Tuple[float, float],
) -> Optional[Tuple[float, float, float, float, float]]:
    """
    Returns (t, ix, iy, nx, ny) if ray O+t*D intersects segment AB with t > 0
    and parameter s in [0,1]. (nx, ny) is the surface normal (to the right of AB,
    i.e. outward for CCW paths).
    """
    ox, oy = O
    dx, dy = D
    ax, ay = A
    bx, by = B

    denom = dx * (by - ay) - dy * (bx - ax)
    if abs(denom) < EPS:
        return None  # parallel

    t = ((ax - ox) * (by - ay) - (ay - oy) * (bx - ax)) / denom
    s = ((ax - ox) * dy - (ay - oy) * dx) / denom

    if t > EPS and -EPS <= s <= 1.0 + EPS:
        # Normal perpendicular to segment AB (to the right, outward for CCW paths)
        nx = by - ay
        ny = -(bx - ax)
        nx, ny = _norm(nx, ny)
        return (t, ox + t * dx, oy + t * dy, nx, ny)
    return None


def ray_circular_arc_intersection(
    O: Tuple[float, float],
    D: Tuple[float, float],
    C: Tuple[float, float],
    r: float,
    start_ang: float,
    sweep_ang: float,
    bend: float = 0.0,
) -> Optional[Tuple[float, float, float, float, float]]:
    """
    Returns (t, ix, iy, nx, ny) if ray O+t*D intersects circular arc.
    nx, ny is the outward normal (consistent with right-hand rule for path).
    """
    ox, oy = O
    dx, dy = D
    cx, cy = C

    # Solve t^2 + 2t(D.(O-C)) + (|O-C|^2 - r^2) = 0
    vx, vy = ox - cx, oy - cy
    b = 2 * (dx * vx + dy * vy)
    c = (vx * vx + vy * vy) - r * r

    disc = b * b - 4 * c
    if disc < 0:
        return None

    sqrt_disc = math.sqrt(disc)
    t1 = (-b - sqrt_disc) / 2.0
    t2 = (-b + sqrt_disc) / 2.0

    best_t = float('inf')
    best_hit = None

    for t in (t1, t2):
        if t > EPS:
            ix, iy = ox + t * dx, oy + t * dy
            angle = math.degrees(math.atan2(iy - cy, ix - cx))
            if _is_angle_in_sweep(angle, start_ang, sweep_ang):
                if t < best_t:
                    best_t = t
                    # Unit vector from center to hit point
                    nx, ny = _norm(ix - cx, iy - cy)
                    # if bend > 0, center is to the right, arc is to the left.
                    # Right-hand normal (outward) points TOWARDS center.
                    # if bend < 0, center is to the left, arc is to the right.
                    # Right-hand normal (outward) points AWAY from center.
                    if bend > 0:
                        nx, ny = -nx, -ny
                    best_hit = (t, ix, iy, nx, ny)

    return best_hit


def ray_cubic_bezier_intersection(
    O: Tuple[float, float],
    D: Tuple[float, float],
    P0: Tuple[float, float],
    P1: Tuple[float, float],
    P2: Tuple[float, float],
    P3: Tuple[float, float],
) -> Optional[Tuple[float, float, float, float, float]]:
    """
    Returns (t_ray, ix, iy, nx, ny) if ray O + t_ray*D intersects cubic Bezier.
    """
    # Bezier points
    x0, y0 = P0
    x1, y1 = P1
    x2, y2 = P2
    x3, y3 = P3

    # Coefficients of x(t) and y(t)
    # x(t) = ax*t^3 + bx*t^2 + cx*t + dx
    ax_ = -x0 + 3*x1 - 3*x2 + x3
    bx_ = 3*x0 - 6*x1 + 3*x2
    cx_ = -3*x0 + 3*x1
    dx_ = x0

    ay_ = -y0 + 3*y1 - 3*y2 + y3
    by_ = 3*y0 - 6*y1 + 3*y2
    cy_ = -3*y0 + 3*y1
    dy_ = y0

    ox, oy = O
    rx, ry = D # Ray direction
    if abs(rx) < EPS and abs(ry) < EPS:
        return None

    # (ry*ax - rx*ay)*t^3 + (ry*bx - rx*by)*t^2 + (ry*cx - rx*cy)*t + (ry*(dx - ox) - rx*(dy - oy)) = 0
    c3 = ry * ax_ - rx * ay_
    c2 = ry * bx_ - rx * by_
    c1 = ry * cx_ - rx * cy_
    c0 = ry * (dx_ - ox) - rx * (dy_ - oy)

    # Strip leading near-zero coefficients to avoid ill-conditioned companion matrices
    coeffs = [c3, c2, c1, c0]
    while len(coeffs) > 1 and abs(coeffs[0]) < EPS:
        coeffs.pop(0)

    # Degenerate / collinear polynomial (constant only, no discrete intersection)
    if len(coeffs) <= 1:
        return None

    roots = np.roots(coeffs)

    best_t_ray = float('inf')
    best_hit = None

    for rt in roots:
        if abs(rt.imag) < 1e-7:
            t = float(rt.real)
            if -EPS <= t <= 1.0 + EPS:
                t = max(0.0, min(1.0, t))
                ix = ax_*t**3 + bx_*t**2 + cx_*t + dx_
                iy = ay_*t**3 + by_*t**2 + cy_*t + dy_

                # Check if it's in the direction of the ray
                if abs(rx) > abs(ry):
                    s = (ix - ox) / rx
                else:
                    s = (iy - oy) / ry

                if s > EPS:
                    if s < best_t_ray:
                        best_t_ray = s
                        # Normal vector: right-hand normal (dyt, -dxt)
                        dxt = 3*ax_*t**2 + 2*bx_*t + cx_
                        dyt = 3*ay_*t**2 + 2*by_*t + cy_
                        nx, ny = _norm(dyt, -dxt)
                        best_hit = (s, ix, iy, nx, ny)

    return best_hit


def ray_canvas_exit(
    O: Tuple[float, float],
    D: Tuple[float, float],
    bounds: Tuple[float, float, float, float],
) -> Tuple[float, float]:
    """
    Return the first point where ray O+t*D exits the canvas boundary.
    bounds = (xmin, xmax, ymin, ymax)
    """
    xmin, xmax, ymin, ymax = bounds
    boundaries = [
        ((xmin, ymin), (xmax, ymin)),  # bottom
        ((xmax, ymin), (xmax, ymax)),  # right
        ((xmax, ymax), (xmin, ymax)),  # top
        ((xmin, ymax), (xmin, ymin)),  # left
    ]
    best_t = float('inf')
    best_pt = (O[0] + 50.0 * D[0], O[1] + 50.0 * D[1])
    for A, B in boundaries:
        result = ray_segment_intersection(O, D, A, B)
        if result and result[0] < best_t:
            best_t = result[0]
            best_pt = (result[1], result[2])
    return best_pt


def _is_on_canvas_boundary(pt: Tuple[float, float], bounds: Tuple[float, float, float, float]) -> bool:
    x, y = pt
    xmin, xmax, ymin, ymax = bounds
    return (
        abs(x - xmin) < 1e-6 or abs(x - xmax) < 1e-6 or
        abs(y - ymin) < 1e-6 or abs(y - ymax) < 1e-6
    )


def _boundary_corners_in_wedge(
    origin: Tuple[float, float],
    lower_exit: Tuple[float, float],
    upper_exit: Tuple[float, float],
    bounds: Tuple[float, float, float, float],
) -> List[Tuple[float, float]]:
    xmin, xmax, ymin, ymax = bounds
    corners = [(xmin, ymin), (xmax, ymin), (xmax, ymax), (xmin, ymax)]
    ox, oy = origin

    lower_angle = math.degrees(math.atan2(lower_exit[1] - oy, lower_exit[0] - ox))
    upper_angle = math.degrees(math.atan2(upper_exit[1] - oy, upper_exit[0] - ox))
    if upper_angle <= lower_angle:
        upper_angle += 360.0

    selected: List[Tuple[float, Tuple[float, float]]] = []
    for corner in corners:
        if corner == lower_exit or corner == upper_exit:
            continue
        angle = math.degrees(math.atan2(corner[1] - oy, corner[0] - ox))
        while angle < lower_angle:
            angle += 360.0
        if lower_angle + EPS < angle < upper_angle - EPS:
            selected.append((angle, corner))

    return [corner for _, corner in sorted(selected, key=lambda item: item[0])]
