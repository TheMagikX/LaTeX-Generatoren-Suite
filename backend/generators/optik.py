# SPDX-License-Identifier: AGPL-3.0-or-later

"""
backend/generators/optik.py
============================
Pure-Python logic for the Optik-Generator (geometrische Optik – dünne Linsen).
"""

import math
from typing import List, Dict, Any

from core.latex_document import LatexDocumentSpec, font_input, render_latex_document
from core.math_utils import fmt_float
from models.optik import OptikConfig, LensConfig


# ---------------------------------------------------------------------------
# Helfer
# ---------------------------------------------------------------------------

def _f4(v: float) -> str:
    """Formatiert Float mit max. 4 Nachkommastellen, ohne trailing zeros."""
    return fmt_float(v, 4)


def _fmt_val(v: float) -> str:
    """Formatiert einen Zahlenwert für Maßpfeil-Beschriftungen (max. 2 Dez.)."""
    return fmt_float(v, 2)


def _sorted_lenses(cfg: OptikConfig) -> List[LensConfig]:
    """Liefert die Linsen gefiltert (f != 0) und nach x sortiert."""
    return sorted(
        [L for L in cfg.lenses if L.f != 0],
        key=lambda d: d.x,
    )


# ---------------------------------------------------------------------------
# Optik-Berechnung (Linsengleichung)
# ---------------------------------------------------------------------------

def calculate_images(cfg: OptikConfig, x_start: float = None, y_start: float = None) -> List[Dict[str, Any]]:
    """
    Berechnet iterativ die Zwischen- und Endbilder für ein Mehrlinsen-System.
    """
    lenses = _sorted_lenses(cfg)
    images: List[Dict[str, Any]] = []

    # Bestimme Startwerte
    x_curr = x_start
    y_curr = y_start
    # Steigung eines kollimierten (parallelen) Strahlenbündels, falls das
    # vorherige Bild im Unendlichen liegt (g_k == f_k).
    parallel_slope: float | None = None

    # Default-Fallback (für Metrics-Anzeige des ersten Objekts)
    if x_curr is None:
        if cfg.objects:
            x_curr = cfg.objects[0].x
            y_curr = cfg.objects[0].G
        else:
            x_curr, y_curr = -5.0, 2.0

    for i, L in enumerate(lenses):
        Lx = L.x
        Lf = L.f

        # Telescope-Modus nur für den allerersten Strahlverlauf (wenn von aussen getriggert ohne x_start)
        if cfg.telescope_mode and i == 0 and x_start is None:
            gk = float("inf")
            bk = Lf
            x_new = Lx + bk
            y_new = Lf * math.tan(math.radians(-cfg.alpha))
            mk = float("inf")
            virt = bk < 0
            parallel_slope = None
        elif not math.isfinite(x_curr) or not math.isfinite(y_curr):
            # Vorheriges Zwischenbild liegt im Unendlichen (paralleles Strahlenbündel).
            # Linse L bricht paralleles Bündel der Steigung parallel_slope in ihre Brennebene (b = f).
            gk = float("inf")
            bk = Lf
            x_new = Lx + bk
            slope = parallel_slope if (parallel_slope is not None and math.isfinite(parallel_slope)) else 0.0
            y_new = slope * Lf
            mk = float("inf")
            virt = bk < 0
            parallel_slope = None
        else:
            gk = Lx - x_curr
            if abs(gk) < 1e-9:
                bk = 0.0
                x_new = Lx
                mk = 1.0
                y_new = y_curr
                virt = False
                parallel_slope = None
            else:
                inv_b = 1.0 / Lf - 1.0 / gk
                if abs(inv_b) < 1e-12:
                    bk = float("inf")
                    x_new = float("inf")
                    y_new = float("inf")
                    mk = float("inf")
                    virt = False
                    # Mittelpunktstrahl durch vorherige Linse bestimmt die Bündelsteigung: -y_curr / Lf
                    parallel_slope = -y_curr / Lf
                else:
                    bk = 1.0 / inv_b
                    x_new = Lx + bk
                    mk = bk / gk
                    y_new = -mk * y_curr
                    virt = bk < 0
                    parallel_slope = None

        images.append(
            {
                "x": x_new,
                "y": y_new,
                "b": bk,
                "g": gk,
                "m": mk,
                "virtual": virt,
            }
        )
        x_curr, y_curr = x_new, y_new

    return images


def calculate_telescope_metrics(cfg: OptikConfig) -> Dict[str, Any]:
    """
    Berechnet Fernrohr-Kenngrößen (Typ, Brennweiten, Abstand, Winkelvergrößerung,
    Austrittswinkel und Afokalitätsstatus) für ein Linsensystem im Fernrohr-Modus.
    """
    lenses = _sorted_lenses(cfg)
    if not lenses:
        return {"telescope_type": "none", "alpha_deg": cfg.alpha}

    if len(lenses) == 1:
        return {
            "telescope_type": "single_lens",
            "f1": lenses[0].f,
            "alpha_deg": cfg.alpha,
        }

    L1, L2 = lenses[0], lenses[1]
    f1, f2 = L1.f, L2.f
    distance = L2.x - L1.x
    afocal_distance = f1 + f2
    is_afocal = abs(distance - afocal_distance) < 1e-3

    if f1 > 0 and f2 > 0:
        telescope_type = "kepler"
    elif f1 > 0 and f2 < 0:
        telescope_type = "galilei"
    else:
        telescope_type = "other"

    magnification = -f1 / f2
    alpha_rad = math.radians(cfg.alpha)
    alpha_out_deg = math.degrees(math.atan(magnification * math.tan(alpha_rad)))

    return {
        "telescope_type": telescope_type,
        "f1": f1,
        "f2": f2,
        "distance": distance,
        "afocal_distance": afocal_distance,
        "is_afocal": is_afocal,
        "alpha_deg": cfg.alpha,
        "alpha_out_deg": alpha_out_deg,
        "magnification": magnification,
    }


# ---------------------------------------------------------------------------
# TikZ-Code-Generierung
# ---------------------------------------------------------------------------

def generate_optik_latex(cfg: OptikConfig, images: List[Dict[str, Any]]) -> str:
    """
    Erzeugt den vollständigen LaTeX-Standalone-Code für das Optik-Diagramm.
    """
    lenses = _sorted_lenses(cfg)
    tikz = _build_tikz(cfg, lenses)
    return _wrap_document(tikz, cfg)


def _build_tikz(
    cfg: OptikConfig,
    lenses: List[LensConfig],
) -> str:
    """Erzeugt den TikZ-Code (ohne documentclass-Wrapper)."""

    # --- Achsengrenzen (Points of Interest) ---
    axis_extra = cfg.axis_extra
    poi = []

    for L in lenses:
        poi.append(L.x)
        poi.append(L.x - L.f)
        poi.append(L.x + L.f)

    if cfg.telescope_mode:
        if lenses:
            poi.append(lenses[0].x - abs(lenses[0].f) - 1.0)
            poi.append(lenses[0].x + lenses[0].f)
    else:
        for obj in cfg.objects:
            if not obj.show: continue
            poi.append(obj.x)
            obj_images = calculate_images(cfg, x_start=obj.x, y_start=obj.G)
            for img in obj_images:
                if math.isfinite(img["x"]):
                    poi.append(img["x"])

    for src in cfg.light_sources:
        if not src.show: continue
        poi.append(src.x)
        src_images = calculate_images(cfg, x_start=src.x, y_start=src.y)
        for img in src_images:
            if math.isfinite(img["x"]):
                poi.append(img["x"])

    if poi:
        x_left = min(poi) - axis_extra
        x_right = max(poi) + axis_extra
        if x_right - x_left < 2.0:
            x_left -= 1.0
            x_right += 1.0
    else:
        x_left, x_right = -5.0, 5.0

    lines = []
    lines.append(r"\begin{tikzpicture}[>=stealth, x=1cm, y=1cm]")

    # ── Linsenfüllung ──
    for L in lenses:
        lh = L.h / 2.0
        lens_type = "Sammellinse" if L.f > 0 else "Zerstreuungslinse"
        if cfg.realistic_lens:
            sag = lh * 0.45
            if lens_type == "Sammellinse":
                lines.append(
                    rf"  \fill[black!10, shift={{({_f4(L.x)},0)}}] (0,{_f4(-lh)}) "
                    rf".. controls ({_f4(-sag)},{_f4(-lh/2)}) and ({_f4(-sag)},{_f4(lh/2)}) .. "
                    rf"(0,{_f4(lh)}) "
                    rf".. controls ({_f4(sag)},{_f4(lh/2)}) and ({_f4(sag)},{_f4(-lh/2)}) .. "
                    rf"(0,{_f4(-lh)}) -- cycle;"
                )
            else:
                lines.append(
                    rf"  \fill[black!10, shift={{({_f4(L.x)},0)}}] ({_f4(-sag)},{_f4(lh)}) "
                    rf"-- ({_f4(sag)},{_f4(lh)}) "
                    rf".. controls (0,{_f4(lh/2)}) and (0,{_f4(-lh/2)}) .. "
                    rf"({_f4(sag)},{_f4(-lh)}) "
                    rf"-- ({_f4(-sag)},{_f4(-lh)}) "
                    rf".. controls (0,{_f4(-lh/2)}) and (0,{_f4(lh/2)}) .. cycle;"
                )

    # ── Achse & Ebenen ──
    lines.append(rf"  \draw[->] ({_f4(x_left)},0) -- ({_f4(x_right)},0);")
    for L in lenses:
        if cfg.show_lens_plane:
            lh = L.h / 2.0
            lines.append(rf"  \draw[dashed, gray!60, thin] ({_f4(L.x)},{_f4(-lh - 0.5)}) -- ({_f4(L.x)},{_f4(lh + 0.5)});")
        F_front, F_back = L.x - L.f, L.x + L.f
        idx = "" if len(lenses) == 1 else f"_{lenses.index(L)+1}"
        lines.append(rf"  \fill ({_f4(F_front)},0) circle (1.5pt) node[below=2pt, font=\scriptsize] {{$F{idx}$}};")
        lines.append(rf"  \fill ({_f4(F_back)},0) circle (1.5pt) node[below=2pt, font=\scriptsize] {{$F'{idx}$}};")

    # Ray Tracing Loop
    ray_defs = []
    
    if cfg.telescope_mode:
        m0 = math.tan(math.radians(-cfg.alpha))
        if lenses:
            L1 = lenses[0]
            lh1 = L1.h / 2.0
            dx = L1.x - x_left
            for color, y_hit in (
                ("orange", lh1 * 0.8),
                ("green!60!black", 0.0),
                ("violet", -lh1 * 0.8),
            ):
                y0 = y_hit - m0 * dx
                ray_defs.append({
                    "color": color,
                    "m0": m0,
                    "y0": y0,
                    "x0": x_left,
                    "lw": 1.2,
                    "is_telescope": True,
                })
    else:
        for i, obj in enumerate(cfg.objects):
            if not obj.show: continue
            lines.append(rf"  \draw[->, thick, {obj.color}] ({_f4(obj.x)},0) -- ({_f4(obj.x)},{_f4(obj.G)});")
            if obj.label:
                lines.append(rf"  \node[left, {obj.color}] at ({_f4(obj.x)},{_f4(obj.G / 2)}) {{{obj.label}}};")
            
            obj_images = calculate_images(cfg, x_start=obj.x, y_start=obj.G)
            for k, img in enumerate(obj_images):
                if not math.isfinite(img["x"]) or not math.isfinite(img["y"]): continue
                is_final = k == len(obj_images) - 1
                style = f"{obj.color}"
                if img["virtual"]: style = f"dashed, {style}"
                lines.append(rf"  \draw[->, thick, {style}] ({_f4(img['x'])},0) -- ({_f4(img['x'])},{_f4(img['y'])});")
            
            if lenses:
                if obj.parallel_ray.show:
                    ray_defs.append({"color": obj.parallel_ray.color, "m0": 0.0, "y0": obj.G, "x0": obj.x, "lw": obj.parallel_ray.width})
                if obj.central_ray.show:
                    denom = lenses[0].x - obj.x
                    m0 = -obj.G / denom if abs(denom) > 1e-9 else 0.0
                    ray_defs.append({"color": obj.central_ray.color, "m0": m0, "y0": obj.G, "x0": obj.x, "lw": obj.central_ray.width})
                if obj.focal_ray.show:
                    F1_front = lenses[0].x - lenses[0].f
                    denom = F1_front - obj.x
                    if abs(denom) > 1e-9:
                        ray_defs.append({"color": obj.focal_ray.color, "m0": -obj.G / denom, "y0": obj.G, "x0": obj.x, "lw": obj.focal_ray.width})

    # Lichtquellen (Punkte)
    for src in cfg.light_sources:
        if not src.show: continue
        # Use first visible ray color for point
        p_color = src.central_ray.color if src.central_ray.show else (src.parallel_ray.color if src.parallel_ray.show else src.focal_ray.color)
        if src.source_size > 0:
            lines.append(rf"  \fill[{p_color}] ({_f4(src.x)},{_f4(src.y)}) circle ({src.source_size}pt);")
        if src.label:
            lines.append(rf"  \node[above, {p_color}] at ({_f4(src.x)},{_f4(src.y)}) {{{src.label}}};")
        
        if lenses:
            if src.parallel_ray.show:
                ray_defs.append({"color": src.parallel_ray.color, "m0": 0.0, "y0": src.y, "x0": src.x, "lw": src.parallel_ray.width})
            if src.central_ray.show:
                denom = lenses[0].x - src.x
                m0 = -src.y / denom if abs(denom) > 1e-9 else 0.0
                ray_defs.append({"color": src.central_ray.color, "m0": m0, "y0": src.y, "x0": src.x, "lw": src.central_ray.width})
            if src.focal_ray.show:
                F1_front = lenses[0].x - lenses[0].f
                denom = F1_front - src.x
                if abs(denom) > 1e-9:
                    ray_defs.append({"color": src.focal_ray.color, "m0": -src.y / denom, "y0": src.y, "x0": src.x, "lw": src.focal_ray.width})

    # Strahlen-Tracing
    for rd in ray_defs:
        xc, yc, m = rd["x0"], rd["y0"], rd["m0"]
        pts = [(xc, yc)]
        virtual_exts = []
        is_tel = bool(rd.get("is_telescope", False))
        path_images = calculate_images(cfg) if is_tel else calculate_images(cfg, x_start=xc, y_start=yc)

        for k, L in enumerate(lenses):
            if L.x <= xc + 1e-9: continue
            xn = L.x
            yn = yc + m * (xn - xc)
            pts.append((xn, yn))
            m_new = m - yn / L.f
            img = path_images[k]
            if math.isfinite(img["x"]) and math.isfinite(img["y"]) and img["virtual"]:
                ext_x = xn + (img["x"] - xn) * getattr(cfg, 'virtual_ray_extension', 1.0)
                ext_y = yn + (img["y"] - yn) * getattr(cfg, 'virtual_ray_extension', 1.0)
                virtual_exts.append(((xn, yn), (ext_x, ext_y)))
            elif (
                is_tel
                and k == 0
                and len(lenses) >= 2
                and math.isfinite(img["x"])
                and math.isfinite(img["y"])
                and lenses[1].x < img["x"] - 1e-9
            ):
                # Galilei-Fortsetzung: Objektiv-Strahlen gestrichelt bis zum Zwischenbild in F'1 weiterführen
                y_at_l2 = yn + m_new * (lenses[1].x - xn)
                virtual_exts.append(((lenses[1].x, y_at_l2), (img["x"], img["y"])))
            xc, yc, m = xn, yn, m_new

        pts.append((x_right, yc + m * (x_right - xc)))
        path_str = " -- ".join([rf"({_f4(p[0])},{_f4(p[1])})" for p in pts])
        lines.append(rf"  \draw[line width={rd['lw']}pt, {rd['color']}] {path_str};")
        for ext in virtual_exts:
            lines.append(rf"  \draw[dashed, line width={rd['lw']}pt, {rd['color']}] ({_f4(ext[0][0])},{_f4(ext[0][1])}) -- ({_f4(ext[1][0])},{_f4(ext[1][1])});")

    # Fernrohr-Zwischenbild & Winkelbögen
    if cfg.telescope_mode and lenses:
        L1 = lenses[0]
        m0 = math.tan(math.radians(-cfg.alpha))
        x_zw = L1.x + L1.f
        y_zw = L1.f * m0

        if cfg.show_telescope_intermediate_image and abs(y_zw) > 1e-6:
            is_virtual_zw = (L1.f < 0) or (len(lenses) >= 2 and lenses[1].x < x_zw - 1e-9)
            zw_style = "dashed, blue" if is_virtual_zw else "blue"
            lines.append(rf"  \draw[->, thick, {zw_style}] ({_f4(x_zw)},0) -- ({_f4(x_zw)},{_f4(y_zw)});")
            lines.append(rf"  \node[right, font=\scriptsize, blue] at ({_f4(x_zw)},{_f4(y_zw / 2.0)}) {{$B_1$}};")

        if cfg.show_telescope_angles and abs(cfg.alpha) > 0.05:
            r_in = min(1.6, max(0.8, 0.25 * abs(L1.f)))
            deg_in = cfg.alpha
            lines.append(rf"  \draw[green!60!black, thin] ({_f4(L1.x - r_in)},0) arc[start angle=180, end angle={_f4(180 - deg_in)}, radius={_f4(r_in)}];")
            mid_rad = math.radians(180 - deg_in / 2.0)
            lx = L1.x + (r_in + 0.32) * math.cos(mid_rad)
            ly = (r_in + 0.32) * math.sin(mid_rad)
            lines.append(rf"  \node[font=\scriptsize, green!60!black] at ({_f4(lx)},{_f4(ly)}) {{$\alpha$}};")

            if len(lenses) >= 2:
                L2 = lenses[1]
                d = L2.x - L1.x
                y2 = m0 * d
                m_out = m0 - y2 / L2.f
                if abs(m_out) > 1e-6:
                    x_cross = L2.x - y2 / m_out
                    if L2.x <= x_cross <= x_right - 0.5:
                        ang_out = math.degrees(math.atan(m_out))
                        r_out = min(1.2, max(0.5, (x_right - x_cross) * 0.45))
                        lines.append(rf"  \draw[green!60!black, thin] ({_f4(x_cross + r_out)},0) arc[start angle=0, end angle={_f4(ang_out)}, radius={_f4(r_out)}];")
                        mid_rad_out = math.radians(ang_out / 2.0)
                        lxo = x_cross + (r_out + 0.32) * math.cos(mid_rad_out)
                        lyo = (r_out + 0.32) * math.sin(mid_rad_out)
                        lines.append(rf"  \node[font=\scriptsize, green!60!black] at ({_f4(lxo)},{_f4(lyo)}) {{$\alpha'$}};")

    # Linsenumriss
    for i, L in enumerate(lenses):
        lh, lt = L.h / 2.0, ("Sammellinse" if L.f > 0 else "Zerstreuungslinse")
        if cfg.realistic_lens:
            sag = lh * 0.45
            if lt == "Sammellinse":
                lines.append(rf"  \draw[thick, shift={{({_f4(L.x)},0)}}] (0,{_f4(-lh)}) .. controls ({_f4(-sag)},{_f4(-lh/2)}) and ({_f4(-sag)},{_f4(lh/2)}) .. (0,{_f4(lh)}) .. controls ({_f4(sag)},{_f4(lh/2)}) and ({_f4(sag)},{_f4(-lh/2)}) .. (0,{_f4(-lh)});")
            else:
                lines.append(rf"  \draw[thick, shift={{({_f4(L.x)},0)}}] ({_f4(-sag)},{_f4(lh)}) -- ({_f4(sag)},{_f4(lh)}) .. controls (0,{_f4(lh/2)}) and (0,{_f4(-lh/2)}) .. ({_f4(sag)},{_f4(-lh)}) -- ({_f4(-sag)},{_f4(-lh)}) .. controls (0,{_f4(-lh/2)}) and (0,{_f4(lh/2)}) .. cycle;")
        else:
            if lt == "Sammellinse":
                lines.append(rf"  \draw[<->, thick, shift={{({_f4(L.x)},0)}}] (0,{_f4(-lh)}) -- (0,{_f4(lh)});")
            else:
                lines.append(rf"  \draw[thick, shift={{({_f4(L.x)},0)}}] (0,{_f4(-lh)}) -- (0,{_f4(lh)});")
                lines.append(rf"  \draw[thick, shift={{({_f4(L.x)},0)}}] (0,{_f4(lh)}) -- (-0.15,{_f4(lh + 0.3)}); \draw[thick, shift={{({_f4(L.x)},0)}}] (0,{_f4(lh)}) -- (0.15,{_f4(lh + 0.3)});")
                lines.append(rf"  \draw[thick, shift={{({_f4(L.x)},0)}}] (0,{_f4(-lh)}) -- (-0.15,{_f4(-lh - 0.3)}); \draw[thick, shift={{({_f4(L.x)},0)}}] (0,{_f4(-lh)}) -- (0.15,{_f4(-lh - 0.3)});")
        idx = "" if len(lenses) == 1 else f"_{i+1}"
        lines.append(rf"  \node[above] at ({_f4(L.x)}, {_f4(lh + 0.2)}) {{$L{idx}$}};")

    # Annotationen
    visible_objects = [o for o in cfg.objects if o.show]
    if cfg.telescope_mode:
        if cfg.show_annot_f and lenses:
            max_lh = max([L.h / 2.0 for L in lenses])
            y_zw_abs = abs(lenses[0].f * math.tan(math.radians(-cfg.alpha))) if cfg.show_telescope_intermediate_image else 0.0
            ann_f_y = max(max_lh + 0.35, y_zw_abs + 0.25)
            tick = 0.12
            def _tick(x, y): return rf"  \draw ({_f4(x)},{_f4(y - tick)}) -- ({_f4(x)},{_f4(y + tick)});"
            def _qty(v): return rf"\qty{{{_fmt_val(v)}}}{{cm}}"
            for i, L in enumerate(lenses):
                idx = "" if len(lenses) == 1 else f"_{i+1}"
                fp_x = L.x + L.f
                lines.append(rf"  \draw[<->] ({_f4(min(L.x, fp_x))},{_f4(ann_f_y)}) -- ({_f4(max(L.x, fp_x))},{_f4(ann_f_y)}) node[midway, above, font=\scriptsize] {{$f{idx} = {_qty(abs(L.f))}$}};")
                lines.append(_tick(L.x, ann_f_y)); lines.append(_tick(fp_x, ann_f_y))
    elif visible_objects:
        obj = visible_objects[0]
        images = calculate_images(cfg, x_start=obj.x, y_start=obj.G)
        if any([cfg.show_annot_g, cfg.show_annot_b, cfg.show_annot_f, cfg.show_annot_G, cfg.show_annot_B]):
            max_lh = max([L.h / 2.0 for L in lenses]) if lenses else 2.0
            tip_max = max([max_lh + 0.1, obj.G + 0.1] + [abs(img["y"]) + 0.1 for img in images if math.isfinite(img["x"]) and math.isfinite(img["y"])] + [0])
            ann_f_y, ann_gb_y, tick = tip_max, tip_max + 0.6, 0.12
            def _tick(x, y): return rf"  \draw ({_f4(x)},{_f4(y - tick)}) -- ({_f4(x)},{_f4(y + tick)});"
            def _qty(v): return rf"\qty{{{_fmt_val(v)}}}{{cm}}"

            for i, L in enumerate(lenses):
                idx = "" if len(lenses) == 1 else f"_{i+1}"
                if cfg.show_annot_f:
                    fp_x = L.x + L.f
                    lines.append(rf"  \draw[<->] ({_f4(min(L.x, fp_x))},{_f4(ann_f_y)}) -- ({_f4(max(L.x, fp_x))},{_f4(ann_f_y)}) node[midway, above, font=\scriptsize] {{$f{idx} = {_qty(abs(L.f))}$}};")
                    lines.append(_tick(L.x, ann_f_y)); lines.append(_tick(fp_x, ann_f_y))
                if cfg.show_annot_g:
                    okx = obj.x if i == 0 else images[i-1]["x"]
                    if math.isfinite(okx):
                        lines.append(rf"  \draw[<->] ({_f4(min(okx, L.x))},{_f4(ann_gb_y)}) -- ({_f4(max(okx, L.x))},{_f4(ann_gb_y)}) node[midway, above, font=\scriptsize] {{$g{idx} = {_qty(abs(L.x - okx))}$}};")
                        lines.append(_tick(okx, ann_gb_y)); lines.append(_tick(L.x, ann_gb_y))
                if cfg.show_annot_b and math.isfinite(images[i]["x"]):
                    lines.append(rf"  \draw[<->] ({_f4(min(L.x, images[i]['x']))},{_f4(ann_gb_y + 0.6)}) -- ({_f4(max(L.x, images[i]['x']))},{_f4(ann_gb_y + 0.6)}) node[midway, above, font=\scriptsize] {{$b{idx} = {_qty(abs(images[i]['x'] - L.x))}$}};")
                    lines.append(_tick(L.x, ann_gb_y + 0.6)); lines.append(_tick(images[i]["x"], ann_gb_y + 0.6))

            if cfg.show_annot_G:
                gx = obj.x - 0.45
                lines.append(rf"  \draw[<->] ({_f4(gx)},0) -- ({_f4(gx)},{_f4(obj.G)}) node[midway, left, font=\scriptsize] {{$G = {_qty(obj.G)}$}};")
            if cfg.show_annot_B and images and math.isfinite(images[-1]["x"]) and math.isfinite(images[-1]["y"]):
                bx = images[-1]["x"] + 0.45
                lines.append(rf"  \draw[<->] ({_f4(bx)},0) -- ({_f4(bx)},{_f4(images[-1]['y'])}) node[midway, right, font=\scriptsize] {{$B = {_qty(abs(images[-1]['y']))}$}};")

    lines.append(r"\end{tikzpicture}")
    return "\n".join(lines)


def _wrap_document(tikz_body: str, cfg: OptikConfig) -> str:
    """Bettet den TikZ-Code in ein minimales standalone-LaTeX-Dokument ein."""
    return render_latex_document(
        LatexDocumentSpec(
            body=tikz_body,
            class_options=("tikz", "border=6pt"),
            preamble_parts=(
                r"\usepackage{tikz}",
                r"\usetikzlibrary{arrows.meta}",
                r"\usepackage[locale=DE]{siunitx}",
                font_input(getattr(cfg, "font_family", "Lato")),
            ),
        )
    )
