# SPDX-License-Identifier: AGPL-3.0-or-later

import math

from models.geometrie import TriangleConstructionConfig, QuadrilateralConstructionConfig


def _polygon_area(pts: list) -> float:
    """Shoelace formula for any simple polygon."""
    n = len(pts)
    area = 0.0
    for i in range(n):
        j = (i + 1) % n
        area += pts[i][0] * pts[j][1]
        area -= pts[j][0] * pts[i][1]
    return abs(area) / 2.0


def _angle_at_vertex(prev_pt, vertex, next_pt) -> float:
    """Interior angle in degrees at `vertex` between edges from prev_pt and to next_pt."""
    v1 = (prev_pt[0] - vertex[0], prev_pt[1] - vertex[1])
    v2 = (next_pt[0] - vertex[0], next_pt[1] - vertex[1])
    dot = v1[0] * v2[0] + v1[1] * v2[1]
    mag = math.sqrt(v1[0]**2 + v1[1]**2) * math.sqrt(v2[0]**2 + v2[1]**2)
    if mag < 1e-12:
        return 0.0
    return math.degrees(math.acos(max(-1.0, min(1.0, dot / mag))))


def _compute_circumcenter(
    Ax: float, Ay: float, Bx: float, By: float, Cx: float, Cy: float
) -> tuple[float, float]:
    """Berechnet den Umkreismittelpunkt eines Dreiecks oder (0.0, 0.0) bei Degeneration."""
    D_val = 2 * (Ax * (By - Cy) + Bx * (Cy - Ay) + Cx * (Ay - By))
    if abs(D_val) > 1e-9:
        Ux = (
            (Ax**2 + Ay**2) * (By - Cy)
            + (Bx**2 + By**2) * (Cy - Ay)
            + (Cx**2 + Cy**2) * (Ay - By)
        ) / D_val
        Uy = (
            (Ax**2 + Ay**2) * (Cx - Bx)
            + (Bx**2 + By**2) * (Ax - Cx)
            + (Cx**2 + Cy**2) * (Bx - Ax)
        ) / D_val
        return Ux, Uy
    return 0.0, 0.0


def solve_quadrilateral(cfg: QuadrilateralConstructionConfig) -> tuple[dict | None, str | None]:
    """
    Berechnet die Koordinaten A, B, C, D basierend auf dem Modus.
    A ist immer (0,0), B liegt auf der x-Achse.
    """
    A = (0.0, 0.0)
    mode = cfg.mode

    try:
        if mode == "Rectangle":
            a, b = cfg.a, cfg.b
            B = (a, 0.0)
            C = (a, b)
            D = (0.0, b)
            return {
                "coords": {"A": A, "B": B, "C": C, "D": D},
                "sides": {"a": a, "b": b, "c": a, "d": b},
                "angles": {"alpha": 90, "beta": 90, "gamma": 90, "delta": 90},
                "area": round(a * b, 4),
                "perimeter": round(2 * (a + b), 4),
            }, None

        elif mode == "Parallelogram":
            a, b, alpha_deg = cfg.a, cfg.b, cfg.alpha
            alpha_rad = math.radians(alpha_deg)
            B = (a, 0.0)
            Dx = b * math.cos(alpha_rad)
            Dy = b * math.sin(alpha_rad)
            D = (Dx, Dy)
            C = (Dx + a, Dy)
            return {
                "coords": {"A": A, "B": B, "C": C, "D": D},
                "sides": {"a": a, "b": b, "c": a, "d": b},
                "angles": {"alpha": alpha_deg, "beta": 180 - alpha_deg, "gamma": alpha_deg, "delta": 180 - alpha_deg},
                "area": round(a * b * math.sin(alpha_rad), 4),
                "perimeter": round(2 * (a + b), 4),
            }, None

        elif mode == "Trapezoid":
            a, c, h, offset = cfg.a, cfg.c, cfg.height, cfg.offset_c
            B = (a, 0.0)
            D = (offset, h)
            C = (offset + c, h)
            pts = [A, B, C, D]
            return {
                "coords": {"A": A, "B": B, "C": C, "D": D},
                "sides": {
                    "a": a,
                    "b": math.sqrt((B[0]-C[0])**2 + (B[1]-C[1])**2),
                    "c": c,
                    "d": math.sqrt(D[0]**2 + D[1]**2),
                },
                "angles": {
                    "alpha": round(_angle_at_vertex(D, A, B), 2),
                    "beta":  round(_angle_at_vertex(A, B, C), 2),
                    "gamma": round(_angle_at_vertex(B, C, D), 2),
                    "delta": round(_angle_at_vertex(C, D, A), 2),
                },
                "area": round(_polygon_area(pts), 4),
                "perimeter": round(
                    a + math.sqrt((B[0]-C[0])**2+(B[1]-C[1])**2)
                    + c + math.sqrt(D[0]**2+D[1]**2), 4
                ),
            }, None

        elif mode == "Rhombus":
            a, alpha_deg = cfg.a, cfg.alpha
            alpha_rad = math.radians(alpha_deg)
            B = (a, 0.0)
            Dx = a * math.cos(alpha_rad)
            Dy = a * math.sin(alpha_rad)
            D = (Dx, Dy)
            C = (Dx + a, Dy)
            return {
                "coords": {"A": A, "B": B, "C": C, "D": D},
                "sides": {"a": a, "b": a, "c": a, "d": a},
                "angles": {"alpha": alpha_deg, "beta": 180 - alpha_deg, "gamma": alpha_deg, "delta": 180 - alpha_deg},
                "area": round(a**2 * math.sin(alpha_rad), 4),
                "perimeter": round(4 * a, 4),
            }, None

        elif mode == "Kite":
            a, b, alpha_deg = cfg.a, cfg.b, cfg.alpha
            half_rad = math.radians(alpha_deg / 2)
            Bx = a * math.cos(half_rad)
            By = a * math.sin(half_rad)
            # CCW-Reihenfolge A -> B -> C -> D (B unten, D oben) fuer TikZ-Innenwinkel
            B = (Bx, -By)
            D = (Bx, By)
            inner = b**2 - (a * math.sin(half_rad))**2
            if inner < 0:
                return None, "Seite b ist zu kurz für den gegebenen Winkel α."
            C = (Bx + math.sqrt(inner), 0.0)
            return {
                "coords": {"A": A, "B": B, "C": C, "D": D},
                "sides": {"a": a, "b": b, "c": b, "d": a},
                "angles": {
                    "alpha": alpha_deg,
                    "beta":  round(_angle_at_vertex(A, B, C), 2),
                    "gamma": round(_angle_at_vertex(B, C, D), 2),
                    "delta": round(_angle_at_vertex(C, D, A), 2),
                },
                "area": round(_polygon_area([A, B, C, D]), 4),
                "perimeter": round(2 * (a + b), 4),
            }, None

        elif mode == "FreeQuad":
            A = (cfg.p_ax, cfg.p_ay)
            B = (cfg.p_bx, cfg.p_by)
            C = (cfg.p_cx, cfg.p_cy)
            D = (cfg.p_dx, cfg.p_dy)
            a_len = math.sqrt((B[0]-A[0])**2 + (B[1]-A[1])**2)
            b_len = math.sqrt((C[0]-B[0])**2 + (C[1]-B[1])**2)
            c_len = math.sqrt((D[0]-C[0])**2 + (D[1]-C[1])**2)
            d_len = math.sqrt((A[0]-D[0])**2 + (A[1]-D[1])**2)
            e_len = math.sqrt((C[0]-A[0])**2 + (C[1]-A[1])**2)  # diagonal AC
            f_len = math.sqrt((D[0]-B[0])**2 + (D[1]-B[1])**2)  # diagonal BD
            peri = a_len + b_len + c_len + d_len
            return {
                "coords": {"A": A, "B": B, "C": C, "D": D},
                "sides": {
                    "a": round(a_len, 4), "b": round(b_len, 4),
                    "c": round(c_len, 4), "d": round(d_len, 4),
                },
                "angles": {
                    "alpha": round(_angle_at_vertex(D, A, B), 2),
                    "beta":  round(_angle_at_vertex(A, B, C), 2),
                    "gamma": round(_angle_at_vertex(B, C, D), 2),
                    "delta": round(_angle_at_vertex(C, D, A), 2),
                },
                "diagonals": {"e": round(e_len, 4), "f": round(f_len, 4)},
                "area": round(_polygon_area([A, B, C, D]), 4),
                "perimeter": round(peri, 4),
            }, None

    except Exception as e:
        return None, str(e)

    return None, "Modus nicht implementiert."


def solve_triangle(cfg: TriangleConstructionConfig) -> tuple[dict | None, str | None]:
    """
    Berechnet die Koordinaten A, B, C basierend auf dem Modus.
    A ist immer (0,0), B liegt auf der x-Achse.
    Rückgabe: (result_dict, error_msg)
    """
    A = (0.0, 0.0)
    mode = cfg.mode

    try:
        if mode == "SSS":
            a, b, c = cfg.a, cfg.b, cfg.c
            if a + b <= c or a + c <= b or b + c <= a:
                return None, "Dreiecksungleichung verletzt (Seiten zu kurz/lang)."
            cos_alpha = max(-1.0, min(1.0, (b**2 + c**2 - a**2) / (2 * b * c)))
            alpha_rad = math.acos(cos_alpha)
            B = (c, 0.0)
            Cx = b * math.cos(alpha_rad)
            Cy = b * math.sin(alpha_rad)
            C = (Cx, Cy)
            cos_beta = max(-1.0, min(1.0, (a**2 + c**2 - b**2) / (2 * a * c)))
            beta_rad = math.acos(cos_beta)
            gamma_rad = math.pi - alpha_rad - beta_rad
            area = _polygon_area([A, B, C])
            return {
                "coords": {"A": A, "B": B, "C": C},
                "sides": {"a": a, "b": b, "c": c},
                "angles": {
                    "alpha": math.degrees(alpha_rad),
                    "beta": math.degrees(beta_rad),
                    "gamma": math.degrees(gamma_rad),
                },
                "area": round(area, 4),
                "perimeter": round(a + b + c, 4),
            }, None

        elif mode == "SWS":
            c = cfg.c
            b = cfg.b
            alpha_deg = cfg.alpha
            alpha_rad = math.radians(alpha_deg)
            B = (c, 0.0)
            Cx = b * math.cos(alpha_rad)
            Cy = b * math.sin(alpha_rad)
            C = (Cx, Cy)
            a = math.sqrt((B[0] - Cx) ** 2 + (B[1] - Cy) ** 2)
            cos_beta = (a**2 + c**2 - b**2) / (2 * a * c)
            cos_beta = max(-1.0, min(1.0, cos_beta))
            beta_rad = math.acos(cos_beta)
            gamma_rad = math.pi - alpha_rad - beta_rad
            area = _polygon_area([A, B, C])
            return {
                "coords": {"A": A, "B": B, "C": C},
                "sides": {"a": a, "b": b, "c": c},
                "angles": {
                    "alpha": alpha_deg,
                    "beta": math.degrees(beta_rad),
                    "gamma": math.degrees(gamma_rad),
                },
                "area": round(area, 4),
                "perimeter": round(a + b + c, 4),
            }, None

        elif mode == "WSW":
            c = cfg.c
            alpha_deg = cfg.alpha
            beta_deg = cfg.beta
            if alpha_deg + beta_deg >= 180:
                return None, "Winkelsumme >= 180°."
            gamma_deg = 180.0 - alpha_deg - beta_deg
            sin_a = math.sin(math.radians(alpha_deg))
            sin_b = math.sin(math.radians(beta_deg))
            sin_g = math.sin(math.radians(gamma_deg))
            a = c * sin_a / sin_g
            b = c * sin_b / sin_g
            alpha_rad = math.radians(alpha_deg)
            B = (c, 0.0)
            Cx = b * math.cos(alpha_rad)
            Cy = b * math.sin(alpha_rad)
            C = (Cx, Cy)
            area = _polygon_area([A, B, C])
            return {
                "coords": {"A": A, "B": B, "C": C},
                "sides": {"a": a, "b": b, "c": c},
                "angles": {"alpha": alpha_deg, "beta": beta_deg, "gamma": gamma_deg},
                "area": round(area, 4),
                "perimeter": round(a + b + c, 4),
            }, None

        elif mode == "Right":
            right_mode = cfg.right_mode
            if right_mode == "catheti":
                a, b = cfg.a, cfg.b
                if a <= 0 or b <= 0:
                    return None, "Katheten a und b müssen größer als 0 sein."
                c = math.sqrt(a**2 + b**2)
                alpha_deg = math.degrees(math.atan2(a, b))
            elif right_mode == "cathetus_hypotenuse":
                a, c = cfg.a, cfg.c
                if a <= 0 or c <= 0:
                    return None, "Seiten a und c müssen größer als 0 sein."
                if a >= c:
                    return None, "Kathete a muss kürzer als die Hypotenuse c sein."
                b = math.sqrt(c**2 - a**2)
                alpha_deg = math.degrees(math.asin(a / c))
            elif right_mode == "thales":
                c, alpha_deg = cfg.c, cfg.alpha
                if c <= 0:
                    return None, "Hypotenuse c muss größer als 0 sein."
                if alpha_deg <= 0 or alpha_deg >= 90:
                    return None, "Im rechtwinkligen Dreieck muss 0° < α < 90° gelten."
                alpha_rad = math.radians(alpha_deg)
                a = c * math.sin(alpha_rad)
                b = c * math.cos(alpha_rad)
            else:
                return None, "Unbekannter Untermodus für rechtwinkliges Dreieck."

            beta_deg = 90.0 - alpha_deg
            gamma_deg = 90.0
            B = (c, 0.0)
            C = (b**2 / c, (a * b) / c)
            return {
                "coords": {"A": A, "B": B, "C": C},
                "sides": {"a": a, "b": b, "c": c},
                "angles": {"alpha": alpha_deg, "beta": beta_deg, "gamma": gamma_deg},
                "area": round(0.5 * a * b, 4),
                "perimeter": round(a + b + c, 4),
            }, None

    except Exception as e:
        return None, str(e)

    return None, "Modus nicht implementiert."
