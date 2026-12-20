# SPDX-License-Identifier: AGPL-3.0-or-later

import math
import re

from core.math_utils import normalize_hex6
from models.geometrie import GeometrieConfig

from .solver import _compute_circumcenter


def _format_angle_label(orig: str | None, value: float, show_orig: bool, show_val: bool) -> str:
    clean_orig = (orig or "").strip().strip("$").strip()
    if not show_val:
        return f"${clean_orig}$" if show_orig and clean_orig else ""
    val_str = rf"{value:.1f}^\circ"
    if not show_orig or not clean_orig:
        return f"${val_str}$"
    return f"${clean_orig} = {val_str}$"


def _angle_color_opt(color: str | None) -> str:
    """Formatiert eine Winkelfarbe (#RGB, #RRGGBB, Hex ohne '#' oder benannte Farbe) für TikZ \\pic."""
    c = (color or "").strip()
    if not c:
        return "hexcol=F1C40F"
    h6 = normalize_hex6(c)
    if h6 is not None:
        return f"hexcol={h6}"
    return c


def _hex_to_xcolor_rgb255(hex6: str) -> str:
    r, g, b = int(hex6[0:2], 16), int(hex6[2:4], 16), int(hex6[4:6], 16)
    return f"{{rgb,255:red,{r}; green,{g}; blue,{b}}}"


def _xcolor_expr(color: str | None, fallback: str = "black") -> str:
    """Formatiert eine Farbe (#RGB, #RRGGBB, Bare-Hex, benannt oder {rgb,255:...}) für TikZ draw=/fill=/color=."""
    c = (color or "").strip()
    if not c:
        return fallback
    h6 = normalize_hex6(c)
    if h6 is not None:
        return _hex_to_xcolor_rgb255(h6)
    return c


_COLOR_HEX_OPT_RE = re.compile(r"\b(color|draw|fill)\s*=\s*(#[0-9a-fA-F]{3,6})\b")
_STANDALONE_HEX_RE = re.compile(r"(?<![A-Za-z0-9_=#])#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])")


def _normalize_helper_style(style: str | None) -> str:
    """Wandelt Hex-Farbangaben in Hilfslinien-Stilen in gültige xcolor-Ausdrücke um."""
    s = (style or "").strip()
    if not s:
        return "dashed, color=gray"

    def _repl_color_opt(m: re.Match[str]) -> str:
        h6 = normalize_hex6(m.group(2))
        return f"{m.group(1)}={_hex_to_xcolor_rgb255(h6)}" if h6 is not None else m.group(0)

    def _repl_bare_hex(m: re.Match[str]) -> str:
        h6 = normalize_hex6(m.group(1))
        return f"color={_hex_to_xcolor_rgb255(h6)}" if h6 is not None else m.group(0)

    s = _COLOR_HEX_OPT_RE.sub(_repl_color_opt, s)
    s = _STANDALONE_HEX_RE.sub(_repl_bare_hex, s)
    return s


def _format_side_label(name: str, length: float, show_val: bool, role: str, trig: str) -> str:
    if trig != "none" and show_val:
        return rf"\text{{{role}}} (${name} = {length:.1f}\text{{ cm}}$)"
    if trig != "none":
        return rf"\text{{{role}}}"
    if show_val:
        return rf"${name} = {length:.1f}\text{{ cm}}$"
    return ""


def _render_triangle_angle_arcs(cfg: GeometrieConfig, angles: dict) -> list[str]:
    el = cfg.elements
    if not el.angles.show_arcs:
        return []

    ang = el.angles
    ma = el.measurements.show_angles
    mode = cfg.construction.mode

    lab_a = _format_angle_label(ang.labels.alpha, angles['alpha'], ang.show_labels, ma.alpha)
    lab_b = _format_angle_label(ang.labels.beta, angles['beta'], ang.show_labels, ma.beta)
    lab_g = _format_angle_label(ang.labels.gamma, angles['gamma'], ang.show_labels, ma.gamma)

    lines = [
        "  % Winkel",
        (
            f"  \\pic [draw, {_angle_color_opt(ang.colors.alpha)}, fill opacity={ang.opacities.alpha}, "
            f"text opacity=1, \"{lab_a}\", angle radius={ang.radii.alpha:.0f}mm] {{angle = B--A--C}};"
        ),
        (
            f"  \\pic [draw, {_angle_color_opt(ang.colors.beta)}, fill opacity={ang.opacities.beta}, "
            f"text opacity=1, \"{lab_b}\", angle radius={ang.radii.beta:.0f}mm] {{angle = C--B--A}};"
        ),
        (
            f"  \\pic [draw, {_angle_color_opt(ang.colors.gamma)}, fill opacity={ang.opacities.gamma}, "
            f"text opacity=1, \"{lab_g}\", angle radius={ang.radii.gamma:.0f}mm] {{angle = A--C--B}};"
        ),
    ]
    if mode == "Right":
        lines.append("  \\pic [draw, angle radius=4mm] {right angle = B--C--A};")
    return lines


def _render_triangle_outline(
    cfg: GeometrieConfig, a_len: float, b_len: float, c_len: float
) -> list[str]:
    el = cfg.elements
    st = cfg.style
    ms = el.measurements.show_sides
    trig = el.others.trig_labels

    roles = {"a": "", "b": "", "c": ""}
    if trig == "alpha":
        roles = {"a": "Gegenkathete", "b": "Ankathete", "c": "Hypotenuse"}
    elif trig == "beta":
        roles = {"a": "Ankathete", "b": "Gegenkathete", "c": "Hypotenuse"}

    l_a = _format_side_label("a", a_len, ms.a, roles["a"], trig)
    l_b = _format_side_label("b", b_len, ms.b, roles["b"], trig)
    l_c = _format_side_label("c", c_len, ms.c, roles["c"], trig)

    stroke_c = _xcolor_expr(st.stroke_color, "black")
    fill_c = _xcolor_expr(st.fill_color, "white")
    if ms.a or ms.b or ms.c or trig != "none":
        return [
            f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, fill opacity={st.fill_opacity}] "
            f"(B) -- node[auto] {{{l_a}}} (C) -- node[auto] {{{l_b}}} (A) -- node[auto] {{{l_c}}} (B) -- cycle;"
        ]
    return [
        f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, "
        f"fill opacity={st.fill_opacity}] (A) -- (B) -- (C) -- cycle;"
    ]


def _render_characteristic_lines(
    cfg: GeometrieConfig,
    Ax: float, Ay: float,
    Bx: float, By: float,
    Cx: float, Cy: float,
    a_len: float, b_len: float, c_len: float,
    Ux: float, Uy: float,
) -> list[str]:
    el = cfg.elements
    lines = ["  % Charakteristische Linien"]

    # Heights
    hs = el.heights
    for h, from_pt, proj_name, p1, p2 in [
        (hs.hc, "C", "Hc", "A", "B"),
        (hs.ha, "A", "Ha", "B", "C"),
        (hs.hb, "B", "Hb", "A", "C"),
    ]:
        if h.show:
            lines.append(f"  \\coordinate ({proj_name}) at ($({p1})!({from_pt})!({p2})$);")
            lbl = h.label if h.show_label else ""
            node = f" node[{h.options}] {{{lbl}}}" if lbl else ""
            lines.append(f"  \\draw[{_normalize_helper_style(h.style)}] ({from_pt}) -- ({proj_name}){node};")
            if h.show_right_angle:
                lines.append(f"  \\pic [draw, angle radius=3mm] {{right angle = {from_pt}--{proj_name}--{p2}}};")

    # Medians
    ms = el.medians
    for m, from_pt, mid in [
        (ms.sc, "C", "$(A)!0.5!(B)$"),
        (ms.sa, "A", "$(B)!0.5!(C)$"),
        (ms.sb, "B", "$(A)!0.5!(C)$"),
    ]:
        if m.show:
            lbl = m.label if m.show_label else ""
            node = f" node[{m.options}] {{{lbl}}}" if lbl else ""
            lines.append(f"  \\draw[{_normalize_helper_style(m.style)}] ({from_pt}) -- ({mid}){node};")

    # Angle bisectors
    ab = el.angle_bisectors
    bisectors = [
        (ab.wa, "A", b_len, Bx, By, c_len, Cx, Cy),
        (ab.wb, "B", a_len, Ax, Ay, c_len, Cx, Cy),
        (ab.wc, "C", a_len, Ax, Ay, b_len, Bx, By),
    ]
    for w, from_pt, w1, x1, y1, w2, x2, y2 in bisectors:
        if w.show:
            Wx = (w1 * x1 + w2 * x2) / (w1 + w2)
            Wy = (w1 * y1 + w2 * y2) / (w1 + w2)
            lbl = w.label if w.show_label else ""
            node = f" node[{w.options}] {{{lbl}}}" if lbl else ""
            lines.append(f"  \\draw[{_normalize_helper_style(w.style)}] ({from_pt}) -- ({Wx:.3f},{Wy:.3f}){node};")

    # Perpendicular bisectors
    ext = "-1cm"
    pb = el.perpendicular_bisectors
    perp_sides = [
        (pb.ma, (Bx + Cx) / 2, (By + Cy) / 2),
        (pb.mb, (Ax + Cx) / 2, (Ay + Cy) / 2),
        (pb.mc, (Ax + Bx) / 2, (Ay + By) / 2),
    ]
    for m, Mx, My in perp_sides:
        if m.show:
            lbl = m.label if m.show_label else ""
            node = f" node[pos=0.5, auto, font=\\tiny] {{{lbl}}}" if lbl else ""
            lines.append(
                f"  \\draw[{_normalize_helper_style(m.style)}, shorten >={ext}] ({Mx:.3f},{My:.3f}) -- ({Ux:.3f},{Uy:.3f}){node};"
            )

    return lines


def _render_triangle_extras(
    cfg: GeometrieConfig,
    Ax: float, Ay: float,
    Bx: float, By: float,
    Cx: float, Cy: float,
    a_len: float, b_len: float, c_len: float,
    Ux: float, Uy: float,
) -> list[str]:
    el = cfg.elements
    lines: list[str] = []

    # Circles
    if el.others.incircle or el.others.circumcircle:
        s = (a_len + b_len + c_len) / 2
        area = math.sqrt(s * (s - a_len) * (s - b_len) * (s - c_len))

        if el.others.incircle and area > 1e-9:
            peri = a_len + b_len + c_len
            Ix = (a_len * Ax + b_len * Bx + c_len * Cx) / peri
            Iy = (a_len * Ay + b_len * By + c_len * Cy) / peri
            r_in = area / s
            lines.append(f"  \\draw[dashed, color=blue] ({Ix:.3f},{Iy:.3f}) circle ({r_in:.3f});")
            lines.append(f"  \\fill[blue] ({Ix:.3f},{Iy:.3f}) circle (1pt);")

        if el.others.circumcircle and area > 1e-9:
            R = (a_len * b_len * c_len) / (4 * area)
            lines.append(f"  \\draw[dashed, color=red] ({Ux:.3f},{Uy:.3f}) circle ({R:.3f});")
            lines.append(f"  \\fill[red] ({Ux:.3f},{Uy:.3f}) circle (1pt);")

    if el.others.thales_circle:
        Mx, My = (Ax + Bx) / 2.0, (Ay + By) / 2.0
        r_thales = c_len / 2.0
        lines.append("  % Thaleskreis")
        lines.append(f"  \\draw[dashed, color=teal!80!black, semithick] (B) arc (0:180:{r_thales:.3f});")
        lines.append(f"  \\fill[teal!80!black] ({Mx:.3f},{My:.3f}) circle (1.5pt) node[below, font=\\footnotesize] {{$M$}};")

    if el.others.pythagoras_squares:
        ms_sides = el.measurements.show_sides
        lines.append("  % Pythagoras-Quadrate")
        squares_spec = [
            ("a", Bx, By, Cx, Cy, a_len, ms_sides.a, "blue!70!black", "blue!10"),
            ("b", Cx, Cy, Ax, Ay, b_len, ms_sides.b, "blue!70!black", "blue!10"),
            ("c", Ax, Ay, Bx, By, c_len, ms_sides.c, "red!70!black", "red!10"),
        ]
        for s_name, px, py, qx, qy, s_val, show_val, stroke_c, fill_c in squares_spec:
            nx, ny = (qy - py), (px - qx)
            q2x, q2y = qx + nx, qy + ny
            p2x, p2y = px + nx, py + ny
            zx, zy = (px + qx + nx) / 2.0, (py + qy + ny) / 2.0
            sq_lbl = rf"${s_name}^2 = {s_val**2:.1f}\text{{ cm}}^2$" if show_val else rf"${s_name}^2$"
            lines.append(
                f"  \\draw[draw={stroke_c}, fill={fill_c}, fill opacity=0.4] "
                f"({px:.3f},{py:.3f}) -- ({qx:.3f},{qy:.3f}) -- ({q2x:.3f},{q2y:.3f}) -- ({p2x:.3f},{p2y:.3f}) -- cycle;"
            )
            lines.append(f"  \\node[font=\\footnotesize, text={stroke_c}] at ({zx:.3f},{zy:.3f}) {{{sq_lbl}}};")

    return lines


def _render_construction_steps(
    cfg: GeometrieConfig,
    Ax: float, Ay: float,
    Bx: float, By: float,
    Cx: float, Cy: float,
    a_len: float, b_len: float, c_len: float,
    alpha_deg: float, beta_deg: float,
) -> list[str]:
    el = cfg.elements
    st = cfg.style
    step = cfg.construction.step
    mode = cfg.construction.mode
    L = el.points.labels
    lines: list[str] = []

    stroke_c = _xcolor_expr(st.stroke_color, "black")
    fill_c = _xcolor_expr(st.fill_color, "white")
    if step >= 1:
        lines.append("  % Schritt 1: Grundseite c")
        lines.append(f"  \\draw[{st.line_width}, draw={stroke_c}] (A) -- (B);")
        lines.append(f"  \\fill (A) circle (1.5pt) node[below left] {{{L.A}}};")
        lines.append(f"  \\fill (B) circle (1.5pt) node[below right] {{{L.B}}};")

    if mode == "SSS":
        if step >= 2:
            lines.append("  % Schritt 2: Kreisbogen um A")
            ang_AC = math.degrees(math.atan2(Cy - Ay, Cx - Ax))
            lines.append(f"  \\draw[dashed, gray] (A) ++({ang_AC - 20}:{b_len:.3f}) arc ({ang_AC - 20}:{ang_AC + 20}:{b_len:.3f});")
        if step >= 3:
            lines.append("  % Schritt 3: Kreisbogen um B")
            ang_BC_val = math.degrees(math.atan2(Cy - By, Cx - Bx))
            lines.append(f"  \\draw[dashed, gray] (B) ++({ang_BC_val - 20}:{a_len:.3f}) arc ({ang_BC_val - 20}:{ang_BC_val + 20}:{a_len:.3f});")
        if step >= 4:
            lines.append("  % Schritt 4: Fertiges Dreieck")
            lines.append(f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, fill opacity={st.fill_opacity}] (A) -- (B) -- (C) -- cycle;")
            lines.append(f"  \\fill (C) circle (1.5pt) node[above] {{{L.C}}};")

    elif mode == "SWS":
        if step >= 2:
            lines.append(f"  % Schritt 2: Winkel alpha ({alpha_deg:.1f} Grad)")
            lines.append(f"  \\draw[dashed, gray] (A) -- +({alpha_deg:.3f}:{b_len + 1:.3f});")
            lines.append(f"  \\pic [draw, \"\", angle radius=10mm] {{angle = B--A--C}};")
        if step >= 3:
            lines.append(f"  % Schritt 3: Seite b abtragen")
            lines.append(f"  \\draw[{st.line_width}, draw={stroke_c}] (A) -- (C);")
            lines.append(f"  \\fill (C) circle (1.5pt) node[above] {{{L.C}}};")
        if step >= 4:
            lines.append("  % Schritt 4: Fertiges Dreieck")
            lines.append(f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, fill opacity={st.fill_opacity}] (A) -- (B) -- (C) -- cycle;")

    elif mode == "WSW":
        if step >= 2:
            lines.append(f"  % Schritt 2: Winkel alpha ({alpha_deg:.1f} Grad)")
            lines.append(f"  \\draw[dashed, gray] (A) -- +({alpha_deg:.3f}:{b_len + 1:.3f});")
            lines.append(f"  \\pic [draw, \"\", angle radius=10mm] {{angle = B--A--C}};")
        if step >= 3:
            lines.append(f"  % Schritt 3: Winkel beta ({beta_deg:.1f} Grad)")
            lines.append(f"  \\draw[dashed, gray] (B) -- +({180 - beta_deg:.3f}:{a_len + 1:.3f});")
            lines.append(f"  \\pic [draw, \"\", angle radius=10mm] {{angle = C--B--A}};")
        if step >= 4:
            lines.append("  % Schritt 4: Schnittpunkt C und fertiges Dreieck")
            lines.append(f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, fill opacity={st.fill_opacity}] (A) -- (B) -- (C) -- cycle;")
            lines.append(f"  \\fill (C) circle (1.5pt) node[above] {{{L.C}}};")

    elif mode == "Right":
        if step >= 2:
            lines.append("  % Schritt 2: Thaleskreis über c")
            lines.append(f"  \\draw[dashed, gray] (B) arc (0:180:{c_len / 2.0:.3f});")
        if step >= 3:
            if cfg.construction.right_mode == "thales":
                lines.append(f"  % Schritt 3: Winkel alpha ({alpha_deg:.1f} Grad)")
                lines.append(f"  \\draw[dashed, gray] (A) -- +({alpha_deg:.3f}:{b_len + 0.5:.3f});")
            else:
                lines.append("  % Schritt 3: Kreisbogen um B mit Radius a")
                ang_BC_val = math.degrees(math.atan2(Cy - By, Cx - Bx))
                lines.append(
                    f"  \\draw[dashed, gray] (B) ++({ang_BC_val - 20}:{a_len:.3f}) "
                    f"arc ({ang_BC_val - 20}:{ang_BC_val + 20}:{a_len:.3f});"
                )
        if step >= 4:
            lines.append("  % Schritt 4: Schnittpunkt C und fertiges Dreieck")
            lines.append(
                f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, "
                f"fill opacity={st.fill_opacity}] (A) -- (B) -- (C) -- cycle;"
            )
            lines.append(f"  \\fill (C) circle (1.5pt) node[above] {{{L.C}}};")
            lines.append("  \\pic [draw, angle radius=4mm] {right angle = B--C--A};")

    return lines


def _generate_tikz_body(cfg: GeometrieConfig, result: dict) -> str:
    coords = result["coords"]
    sides = result["sides"]
    angles = result["angles"]
    Ax, Ay = coords["A"]
    Bx, By = coords["B"]
    Cx, Cy = coords["C"]
    a_len, b_len, c_len = sides["a"], sides["b"], sides["c"]
    alpha_deg = angles["alpha"]
    beta_deg = angles["beta"]

    el = cfg.elements
    rot = cfg.construction.rotation
    step = cfg.construction.step

    code = []

    if rot != 0:
        code.append(f"\\begin{{scope}}[rotate={rot}]")

    # Grid
    if el.others.grid:
        max_x = max(Ax, Bx, Cx) + 1
        max_y = max(Ay, By, Cy) + 1
        min_x = min(Ax, Bx, Cx) - 1
        min_y = min(Ay, By, Cy) - 1
        code.append(
            f"  \\draw[help lines, color=gray!20, step=1] "
            f"({min_x:.1f},{min_y:.1f}) grid ({max_x:.1f},{max_y:.1f});"
        )

    # Coordinate definitions
    code.append("  % Koordinaten")
    code.append(f"  \\coordinate (A) at ({Ax:.3f},{Ay:.3f});")
    code.append(f"  \\coordinate (B) at ({Bx:.3f},{By:.3f});")
    code.append(f"  \\coordinate (C) at ({Cx:.3f},{Cy:.3f});")

    if step == 0:
        code.extend(_render_triangle_angle_arcs(cfg, angles))
        code.extend(_render_triangle_outline(cfg, a_len, b_len, c_len))

        Ux, Uy = _compute_circumcenter(Ax, Ay, Bx, By, Cx, Cy)
        code.extend(
            _render_characteristic_lines(cfg, Ax, Ay, Bx, By, Cx, Cy, a_len, b_len, c_len, Ux, Uy)
        )
        code.extend(
            _render_triangle_extras(cfg, Ax, Ay, Bx, By, Cx, Cy, a_len, b_len, c_len, Ux, Uy)
        )

        # Points
        if el.points.show:
            L = el.points.labels
            code.append("  % Punkte")
            code.append(f"  \\fill (A) circle (1.5pt) node[below left] {{{L.A}}};")
            code.append(f"  \\fill (B) circle (1.5pt) node[below right] {{{L.B}}};")
            code.append(f"  \\fill (C) circle (1.5pt) node[above] {{{L.C}}};")
    else:
        code.extend(
            _render_construction_steps(
                cfg, Ax, Ay, Bx, By, Cx, Cy, a_len, b_len, c_len, alpha_deg, beta_deg
            )
        )

    if rot != 0:
        code.append("\\end{scope}")

    return "\n".join(code)


def _generate_tikz_quad(cfg: GeometrieConfig, result: dict) -> str:
    coords = result["coords"]
    sides = result["sides"]
    angles = result["angles"]
    Ax, Ay = coords["A"]
    Bx, By = coords["B"]
    Cx, Cy = coords["C"]
    Dx, Dy = coords["D"]

    el = cfg.elements
    st = cfg.style
    rot = cfg.construction.rotation

    code = []
    if rot != 0:
        code.append(f"\\begin{{scope}}[rotate={rot}]")

    code.append("  % Koordinaten")
    code.append(f"  \\coordinate (A) at ({Ax:.3f},{Ay:.3f});")
    code.append(f"  \\coordinate (B) at ({Bx:.3f},{By:.3f});")
    code.append(f"  \\coordinate (C) at ({Cx:.3f},{Cy:.3f});")
    code.append(f"  \\coordinate (D) at ({Dx:.3f},{Dy:.3f});")

    # Angle arcs for quadrilateral
    if el.angles.show_arcs:
        ang = el.angles
        ma = el.measurements.show_angles

        format_angle_label = _format_angle_label

        lab_a = format_angle_label(ang.labels.alpha, angles.get('alpha', 0), ang.show_labels, ma.alpha)
        lab_b = format_angle_label(ang.labels.beta, angles.get('beta', 0), ang.show_labels, ma.beta)
        lab_g = format_angle_label(ang.labels.gamma, angles.get('gamma', 0), ang.show_labels, ma.gamma)
        lab_d = format_angle_label(ang.labels.delta, angles.get('delta', 0), ang.show_labels, ma.delta)

        code.append("  % Winkel")
        code.append(f"  \\pic [draw, {_angle_color_opt(ang.colors.alpha)}, fill opacity={ang.opacities.alpha}, text opacity=1, \"{lab_a}\", angle radius={ang.radii.alpha:.0f}mm] {{angle = B--A--D}};")
        code.append(f"  \\pic [draw, {_angle_color_opt(ang.colors.beta)}, fill opacity={ang.opacities.beta}, text opacity=1, \"{lab_b}\", angle radius={ang.radii.beta:.0f}mm] {{angle = C--B--A}};")
        code.append(f"  \\pic [draw, {_angle_color_opt(ang.colors.gamma)}, fill opacity={ang.opacities.gamma}, text opacity=1, \"{lab_g}\", angle radius={ang.radii.gamma:.0f}mm] {{angle = D--C--B}};")
        code.append(f"  \\pic [draw, {_angle_color_opt(ang.colors.delta)}, fill opacity={ang.opacities.delta}, text opacity=1, \"{lab_d}\", angle radius={ang.radii.delta:.0f}mm] {{angle = A--D--C}};")

    # Quadrilateral fill & stroke with optional live labels for sides
    ms = el.measurements.show_sides
    l_a = rf"$a = {sides['a']:.1f}\text{{ cm}}$" if ms.a else ""
    l_b = rf"$b = {sides['b']:.1f}\text{{ cm}}$" if ms.b else ""
    l_c = rf"$c = {sides['c']:.1f}\text{{ cm}}$" if ms.c else ""
    l_d = rf"$d = {sides['d']:.1f}\text{{ cm}}$" if ms.d else ""

    stroke_c = _xcolor_expr(st.stroke_color, "black")
    fill_c = _xcolor_expr(st.fill_color, "white")
    if ms.a or ms.b or ms.c or ms.d:
        code.append(
            f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, fill opacity={st.fill_opacity}] "
            f"(A) -- node[auto] {{{l_a}}} (B) -- node[auto] {{{l_b}}} (C) -- node[auto] {{{l_c}}} (D) -- node[auto] {{{l_d}}} cycle;"
        )
    else:
        code.append(
            f"  \\draw[{st.line_width}, draw={stroke_c}, fill={fill_c}, "
            f"fill opacity={st.fill_opacity}] (A) -- (B) -- (C) -- (D) -- cycle;"
        )

    # Height for quadrilaterals (if requested via heights.hc or similar, typically height from C or D to AB)
    if el.heights.hc.show:
        h = el.heights.hc
        code.append(f"  \\coordinate (Hq) at ($(A)!(C)!(B)$);")
        lbl = h.label if h.show_label else ""
        node = f" node[{h.options}] {{{lbl}}}" if lbl else ""
        code.append(f"  \\draw[{_normalize_helper_style(h.style)}] (C) -- (Hq){node};")
        if h.show_right_angle:
            code.append(f"  \\pic [draw, angle radius=3mm] {{right angle = C--Hq--B}};")

    if el.points.show:
        L = el.points.labels
        code.append("  % Punkte")
        code.append(f"  \\fill (A) circle (1.5pt) node[below left] {{{L.A}}};")
        code.append(f"  \\fill (B) circle (1.5pt) node[below right] {{{L.B}}};")
        code.append(f"  \\fill (C) circle (1.5pt) node[above right] {{{L.C}}};")
        code.append(f"  \\fill (D) circle (1.5pt) node[above left] {{{L.D}}};")

    if rot != 0:
        code.append("\\end{scope}")

    return "\n".join(code)
