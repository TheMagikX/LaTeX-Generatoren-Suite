# SPDX-License-Identifier: AGPL-3.0-or-later

import ast
import math
import re
import pathlib
from models.koordinatensystem import CoordinateSystemConfig, PlotConfig, CSVPlotConfig, ParametricPlotConfig, PointConfig, NodeConfig

_PGFMATH_FUNCS = {
    "sin": lambda u: math.sin(math.radians(u)),
    "cos": lambda u: math.cos(math.radians(u)),
    "tan": lambda u: math.tan(math.radians(u)),
    "asin": lambda u: math.degrees(math.asin(u)),
    "acos": lambda u: math.degrees(math.acos(u)),
    "atan": lambda u: math.degrees(math.atan(u)),
    "deg": math.degrees,
    "rad": math.radians,
    "ln": math.log,
    "log10": math.log10,
    "log2": math.log2,
    "exp": math.exp,
    "sqrt": math.sqrt,
    "abs": abs,
    "sinh": math.sinh,
    "cosh": math.cosh,
    "tanh": math.tanh,
    "floor": math.floor,
    "ceil": math.ceil,
    "round": round,
}

_PGFMATH_CONSTS = {
    "pi": math.pi,
    "e": math.e,
}


def _eval_ast_node(node: ast.AST, x_val: float) -> float:
    if isinstance(node, ast.Expression):
        return _eval_ast_node(node.body, x_val)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name):
        if node.id == "x":
            return float(x_val)
        if node.id in _PGFMATH_CONSTS:
            return _PGFMATH_CONSTS[node.id]
        raise ValueError(f"Unbekannte Variable: {node.id}")
    if isinstance(node, ast.UnaryOp):
        val = _eval_ast_node(node.operand, x_val)
        if isinstance(node.op, ast.UAdd):
            return +val
        if isinstance(node.op, ast.USub):
            return -val
    if isinstance(node, ast.BinOp):
        left = _eval_ast_node(node.left, x_val)
        right = _eval_ast_node(node.right, x_val)
        if isinstance(node.op, ast.Add):
            return left + right
        if isinstance(node.op, ast.Sub):
            return left - right
        if isinstance(node.op, ast.Mult):
            return left * right
        if isinstance(node.op, ast.Div):
            return left / right
        if isinstance(node.op, ast.Pow):
            return float(left ** right)
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and len(node.args) == 1:
        fn = _PGFMATH_FUNCS.get(node.func.id)
        if fn is not None:
            return float(fn(_eval_ast_node(node.args[0], x_val)))
    raise ValueError("Nicht unterstützter Ausdruck")


def _eval_pgfmath_func(func_str: str, x_val: float) -> float | None:
    if not func_str or len(func_str) > 500:
        return None
    expr = func_str.replace("\\x", "x").replace("^", "**").strip()
    try:
        tree = ast.parse(expr, mode="eval")
        res = _eval_ast_node(tree, x_val)
        if math.isfinite(res):
            return res
    except Exception:
        return None
    return None


def _numerical_derivative(func_str: str, x0: float, eps: float = 0.001) -> float | None:
    y_plus = _eval_pgfmath_func(func_str, x0 + eps)
    y_minus = _eval_pgfmath_func(func_str, x0 - eps)
    if y_plus is None or y_minus is None:
        return None
    m = (y_plus - y_minus) / (2.0 * eps)
    return m if math.isfinite(m) else None

def _format_stroke_style(p: PlotConfig | CSVPlotConfig | ParametricPlotConfig) -> str:
    parts = []
    c = p.color or "#1e293b"
    if c.startswith("#"):
        parts.append(f"hexcol={c[1:].upper()}")
    elif c.startswith("hexcol="):
        parts.append(c)
    elif c:
        parts.append(c)

    if p.line_width:
        parts.append(p.line_width)

    if p.line_style and p.line_style != "solid":
        parts.append(p.line_style)

    if p.custom_style:
        parts.append(p.custom_style)

    if not parts:
        fallback = getattr(p, "settings", None) or getattr(p, "style", None)
        if fallback:
            return fallback
        return "black, very thick"

    return ", ".join(parts)


def _format_plot_style(p: PlotConfig) -> str:
    return _format_stroke_style(p)


def _format_csv_style(p: CSVPlotConfig) -> str:
    return _format_stroke_style(p)


def _format_param_style(p: ParametricPlotConfig) -> str:
    return _format_stroke_style(p)

def _clean_mark_style(style_str: str) -> str:
    if not style_str:
        return ""
    color_names = {"black", "darkgray", "gray", "lightgray", "blue", "red", "green", "purple", "violet", "orange", "teal", "cyan", "magenta", "yellow", "white"}
    tokens = [t.strip() for t in style_str.split(",") if t.strip()]
    cleaned = []
    for t in tokens:
        t_low = t.lower()
        if t_low in color_names or t_low.startswith("hexcol=") or t_low.startswith("#") or t_low.startswith("color="):
            continue
        cleaned.append(t)
    return ", ".join(cleaned)

from core.latex_document import PGFPLOTS_FALLBACK_PACKAGES, render_standalone_tikz, sanitize_tikz_options

_POSITION_ANCHOR_KEYWORDS = {
    "above", "below", "left", "right",
    "above left", "above right", "below left", "below right",
}

_EXTENDED_DANGEROUS_TIKZ_CODE_RE = re.compile(
    r"/\.code(?:\s+\w+)*\s*=|/\.(?:append|prefix|add)\s+code\s*=",
    re.IGNORECASE,
)


def _format_pt(value: float, min_val: float = -500.0, max_val: float = 500.0) -> str:
    try:
        fval = float(value)
    except (TypeError, ValueError, OverflowError):
        return "0"
    if not math.isfinite(fval):
        return "0"
    clamped = max(min_val, min(max_val, fval))
    s = f"{clamped:.3f}".rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


def _sanitize_axis_label_custom_style(raw: str) -> str:
    if not raw or not isinstance(raw, str):
        return ""
    cleaned = sanitize_tikz_options(raw)
    if not cleaned:
        return ""
    # Unescapetes % würde die schließende } in \begin{axis}[...] auskommentieren
    if re.search(r"(?<!\\)((?:\\\\)*)%", cleaned):
        return ""
    # Ungerades abschließendes \ würde die schließende } escapen
    if re.search(r"(?<!\\)(?:\\\\)*\\$", cleaned):
        return ""
    # Unescapetes # (Illegal parameter number)
    if re.search(r"(?<!\\)((?:\\\\)*)#", cleaned):
        return ""
    # Erweiterte /.code-Varianten abweisen
    if _EXTENDED_DANGEROUS_TIKZ_CODE_RE.search(cleaned):
        return ""
    cleaned = cleaned.strip().strip(",").strip()
    if not cleaned:
        return ""
    if re.search(r"(?<!\\)(?:\\\\)*\\$", cleaned):
        return ""
    return cleaned


def _format_axis_end_style(
    anchor: str,
    xshift: float,
    yshift: float,
    bg_enabled: bool,
    bg_sep: float,
    rotate_90: bool = False,
) -> str:
    parts = ["at={(ticklabel* cs:1)}"]
    if anchor in _POSITION_ANCHOR_KEYWORDS:
        parts.append(anchor)
    else:
        parts.append(f"anchor={anchor}")

    xshift_str = _format_pt(xshift)
    if xshift_str != "0":
        parts.append(f"xshift={xshift_str}pt")
    yshift_str = _format_pt(yshift)
    if yshift_str != "0":
        parts.append(f"yshift={yshift_str}pt")

    if bg_enabled:
        parts.append("fill=white")
        parts.append(f"inner sep={_format_pt(bg_sep, 0.0, 50.0)}pt")

    if rotate_90:
        parts.append("rotate=90")

    return ", ".join(parts)


def _build_axis_label_opts(cfg: CoordinateSystemConfig) -> list[str]:
    if cfg.axis_label_pos_mode == "axis_end":
        x_style = _format_axis_end_style(
            anchor=cfg.xlabel_anchor,
            xshift=cfg.xlabel_xshift,
            yshift=cfg.xlabel_yshift,
            bg_enabled=cfg.xlabel_background,
            bg_sep=cfg.xlabel_background_sep,
        )
        y_style = _format_axis_end_style(
            anchor=cfg.ylabel_anchor,
            xshift=cfg.ylabel_xshift,
            yshift=cfg.ylabel_yshift,
            bg_enabled=cfg.ylabel_background,
            bg_sep=cfg.ylabel_background_sep,
            rotate_90=cfg.ylabel_rot,
        )
        return [
            f"xlabel={{{cfg.xlabel}}}",
            f"xlabel style={{{x_style}}}",
            f"ylabel={{{cfg.ylabel}}}",
            f"ylabel style={{{y_style}}}",
        ]

    if cfg.axis_label_pos_mode == "custom":
        x_style = _sanitize_axis_label_custom_style(cfg.xlabel_custom_style) or "at={(ticklabel* cs:1)}, anchor=west"
        y_style = _sanitize_axis_label_custom_style(cfg.ylabel_custom_style) or "at={(ticklabel* cs:1)}, anchor=south"
        return [
            f"xlabel={{{cfg.xlabel}}}",
            f"xlabel style={{{x_style}}}",
            f"ylabel={{{cfg.ylabel}}}",
            f"ylabel style={{{y_style}}}",
        ]

    # Modus "axis_description" (exakter Bestandsschutz)
    xlab_bg = f",fill=white,inner sep={cfg.xlabel_background_sep}pt" if cfg.xlabel_background else ""
    ylab_bg = f",fill=white,inner sep={cfg.ylabel_background_sep}pt" if cfg.ylabel_background else ""
    yrot = "rotate=90" if cfg.ylabel_rot else ""
    yanch = "north east" if cfg.ylabel_rot else "west"
    return [
        f"xlabel={{{cfg.xlabel}}}",
        f"every axis x label/.style={{at={{(axis description cs:{cfg.xlabel_pos})}}, anchor=east}}",
        f"ylabel={{{cfg.ylabel}}}",
        f"every axis y label/.style={{at={{(axis description cs:{cfg.ylabel_pos})}}, anchor={yanch}}}",
        f"x label style={{{xlab_bg}}}",
        f"y label style={{ {ylab_bg},{yrot} }}",
    ]

def _format_node_opts(n: NodeConfig) -> str:
    parts = []
    c = n.color or "#1e293b"
    if c.startswith("#"):
        parts.append(f"hexcol={c[1:].upper()}")
        parts.append("draw=none")
    elif c.startswith("hexcol="):
        parts.append(c)
        parts.append("draw=none")
    elif c:
        parts.append(c)
        parts.append("draw=none")

    if n.font_size:
        parts.append(f"font={n.font_size}")

    if n.anchor:
        if "=" in n.anchor:
            parts.append(n.anchor)
        elif n.anchor in {"above", "below", "left", "right"}:
            parts.append(n.anchor)
        else:
            parts.append(f"anchor={n.anchor}")

    if n.bg_white:
        parts.append("fill=white")

    if n.custom_opts:
        parts.append(n.custom_opts)

    if not parts and n.opts:
        return n.opts

    return ", ".join(parts)

def _format_point_label_style(pt: PointConfig, pt_col: str) -> str:
    parts = [pt_col, "draw=none"]
    if pt.anchor:
        if "=" in pt.anchor:
            parts.append(pt.anchor)
        elif pt.anchor in {"above", "below", "left", "right"}:
            parts.append(pt.anchor)
        else:
            parts.append(f"anchor={pt.anchor}")
            
    if pt.custom_label_style:
        parts.append(pt.custom_label_style)
        
    if len(parts) == 2 and pt.label_style:
        parts.append(pt.label_style)
        
    return ", ".join(parts)

def _format_plot_label_style(p: PlotConfig) -> str:
    parts = []
    anchor = (p.label_anchor or "above").strip()
    if anchor:
        if "=" in anchor or anchor in {
            "above", "below", "left", "right",
            "above left", "above right", "below left", "below right",
        }:
            parts.append(anchor)
        else:
            parts.append(f"anchor={anchor}")

    if p.label_sloped:
        parts.append("sloped")

    if p.label_font_size:
        parts.append(f"font={p.label_font_size}")

    if p.label_bg_white:
        parts.append("fill=white")
        inner_sep = p.label_inner_sep if p.label_inner_sep is not None else 1.0
        parts.append(f"inner sep={inner_sep:g}pt")

    if p.label_custom_style and p.label_custom_style.strip():
        parts.append(p.label_custom_style.strip())

    if not parts and p.label_style:
        return p.label_style

    return ", ".join(parts)


_HEX_COLOR_RE = re.compile(r"^#([0-9a-fA-F]{6})$")


def _resolve_shade_color(color_str: str, color_name: str) -> tuple[str, list[str]]:
    c = (color_str or "").strip()
    if not c or c.lower() == "none":
        return "none", []
    m = _HEX_COLOR_RE.match(c)
    if m:
        hex_val = m.group(1).upper()
        return color_name, [rf"\definecolor{{{color_name}}}{{HTML}}{{{hex_val}}}"]
    if c.lower().startswith("hexcol="):
        hex_val = c.split("=", 1)[1].strip().upper()
        if re.match(r"^[0-9A-F]{6}$", hex_val):
            return color_name, [rf"\definecolor{{{color_name}}}{{HTML}}{{{hex_val}}}"]
    return c, []


def _format_pattern_option(pattern: str, distance: float, color_token: str) -> str:
    pat = (pattern or "none").strip()
    if not pat or pat.lower() == "none":
        return ""
    dist = max(0.2, float(distance if distance is not None else 3.0))
    dist_str = f"{dist:g}pt"
    pat_map = {
        "north east lines": f"{{Lines[angle=45, distance={dist_str}]}}",
        "north west lines": f"{{Lines[angle=-45, distance={dist_str}]}}",
        "horizontal lines": f"{{Lines[angle=0, distance={dist_str}]}}",
        "vertical lines": f"{{Lines[angle=90, distance={dist_str}]}}",
        "dots": f"{{Dots[distance={dist_str}]}}",
        "crosshatch": f"{{Hatch[angle=45, distance={dist_str}]}}",
        "grid": f"{{Hatch[angle=0, distance={dist_str}]}}",
    }
    meta_spec = pat_map.get(pat.lower())
    color_part = f", pattern color={color_token}" if color_token and color_token != "none" else ""
    if meta_spec:
        return f", pattern={meta_spec}{color_part}"
    return f", pattern={pat}{color_part}"


def _format_shade_style_and_defs(s, prefix: str) -> tuple[str, list[str]]:
    defs: list[str] = []
    fill_token, fill_defs = _resolve_shade_color(s.fill, f"{prefix}fill")
    defs.extend(fill_defs)

    draw_show = bool(getattr(s, "draw_show", False))
    raw_draw_legacy = (getattr(s, "draw", "none") or "none").strip()
    raw_draw_color = getattr(s, "draw_color", None)

    if draw_show or (raw_draw_legacy.lower() != "none" and not ("draw_show" in s.model_fields_set)):
        if raw_draw_color and raw_draw_color.strip() and raw_draw_color.strip().lower() != "none":
            draw_token, draw_defs = _resolve_shade_color(raw_draw_color, f"{prefix}draw")
            defs.extend(draw_defs)
        elif raw_draw_legacy.lower() != "none" and raw_draw_color is None and not draw_show:
            draw_token, draw_defs = _resolve_shade_color(raw_draw_legacy, f"{prefix}draw")
            defs.extend(draw_defs)
        else:
            draw_token = fill_token
    else:
        draw_token = "none"

    pat_str = _format_pattern_option(s.pattern, getattr(s, "pattern_distance", 3.0), fill_token)
    style = f"fill={fill_token}{pat_str}, draw={draw_token}, fill opacity={s.alpha}, forget plot"
    return style, defs


def generate_koordinatensystem_latex(cfg: CoordinateSystemConfig) -> str:
    # --- PGFPLOTS CONSTRUCTION ---

    # 1. Deklaration von Funktionen für Wiederverwendung (z.B. in Steigungsdreiecken, Tangenten)
    declared_functions = []
    for i, p in enumerate(cfg.plots):
        if not (p.func and p.show):
            continue
        any_slope_active = any(s.show for s in p.slopes)
        any_tangent_active = any(t.show for t in p.tangents)
        if any_slope_active or any_tangent_active:
            func_body = re.sub(r'(?<!\\)\bx\b', r'\\x', p.func)
            declared_functions.append(f"func_{i}(\\x)={func_body};")

    declare_opts = f"declare function={{{' '.join(declared_functions)}}}" if declared_functions else ""

    # 2. Basis-Optionen für die Axis-Umgebung
    axis_extras_clean = cfg.axis_extras.strip().lstrip(",").strip() if cfg.axis_extras else ""
    axis_extras = f", {axis_extras_clean}" if axis_extras_clean else ""
    opts = [
        f"width={cfg.width_cm}cm",
        f"unit vector ratio*={cfg.scale_x} {cfg.scale_y}",
        "scale only axis", "clip=true",
        f"xmin={cfg.xmin}, xmax={cfg.xmax}", f"ymin={cfg.ymin}, ymax={cfg.ymax}",
        "axis lines=center", f"axis line style={{line width={cfg.axis_width}pt,draw={cfg.axis_color}{axis_extras}}}",
    ]
    if declare_opts:
        opts.append(declare_opts)

    if cfg.xlog:
        opts.append("xmode=log")
    if cfg.ylog:
        opts.append("ymode=log")

    # 3. Ticks Logic
    tausendertrennerx = "." if cfg.sep_x else ""
    fracanzeige_x = "frac" if cfg.xtickfrac else ""
    if cfg.tick_mode == "Manuell" and cfg.x_tick_pos_manuell:
        xticks_manual = [s.strip() for s in cfg.x_tick_pos_manuell.split(",") if s.strip()]
        if xticks_manual:
            opts.append(f"xtick={{{','.join(xticks_manual)}}}")
    elif cfg.tick_mode == "Bereich" and cfg.xticklist:
        xticks = [t.strip() for t in cfg.xticklist.split(",") if t.strip()]
        if xticks:
            opts.append(f"xtick={{{','.join(xticks)}}}")

    if cfg.majorticklabels:
        if cfg.tick_mode == "Manuell" and cfg.x_tick_pos_manuell and cfg.x_tick_label_manuell:
            x_lab = [s.strip() for s in cfg.x_tick_label_manuell.split(",") if s.strip()]
            if x_lab:
                opts.append(f"xticklabels={{{','.join(x_lab)}}}")
        else:
            opts += [
                rf"xticklabel={{\pgfmathparse{{\tick*{cfg.mult_x}}}\pgfmathprintnumber[fixed, fixed zerofill, precision={cfg.prec_x},use comma,{fracanzeige_x}]{{\pgfmathresult}}{cfg.label_suffix_x}}}",
                f"xticklabel style={{{cfg.xtickformat},/pgf/number format/1000 sep={tausendertrennerx}}}",
            ]
    else:
        opts.append("xticklabel={\\empty}")

    tausendertrennery = "." if cfg.sep_y else ""
    fracanzeige_y = "frac" if cfg.ytickfrac else ""
    if cfg.tick_mode == "Manuell" and cfg.y_tick_pos_manuell:
        yticks_manual = [s.strip() for s in cfg.y_tick_pos_manuell.split(",") if s.strip()]
        if yticks_manual:
            opts.append(f"ytick={{{','.join(yticks_manual)}}}")
    elif cfg.tick_mode == "Bereich" and cfg.yticklist:
        yticks = [t.strip() for t in cfg.yticklist.split(",") if t.strip()]
        if yticks:
            opts.append(f"ytick={{{','.join(yticks)}}}")

    if cfg.majorticklabels:
        if cfg.tick_mode == "Manuell" and cfg.y_tick_pos_manuell and cfg.y_tick_label_manuell:
            y_lab = [s.strip() for s in cfg.y_tick_label_manuell.split(",") if s.strip()]
            if y_lab:
                opts.append(f"yticklabels={{{','.join(y_lab)}}}")
        else:
            opts += [
                rf"yticklabel={{\pgfmathparse{{\tick*{cfg.mult_y}}}\pgfmathprintnumber[fixed, fixed zerofill, precision={cfg.prec_y},use comma,{fracanzeige_y}]{{\pgfmathresult}}{cfg.label_suffix_y}}}",
                f"yticklabel style={{{cfg.ytickformat},/pgf/number format/1000 sep={tausendertrennery}}}",
            ]
    else:
        opts.append("yticklabel={\\empty}")

    tick_extras_clean = cfg.tick_extras.strip().lstrip(",").strip() if cfg.tick_extras else ""
    tick_extras = f", {tick_extras_clean}" if tick_extras_clean else ""
    opts.append(f"major tick style={{line width={cfg.tick_width}pt,draw={cfg.tick_color}{tick_extras}}}" if cfg.ticks_show else "major tick style={draw=none}")

    if cfg.label_show:
        opts += _build_axis_label_opts(cfg)

    opts += [
        "xmajorgrids=true", "ymajorgrids=true", "xminorgrids=true", "yminorgrids=true",
        f"minor x tick num={cfg.minor_x}", f"minor y tick num={cfg.minor_y}",
        "minor tick style={draw=none}", "major tick length=8pt",
    ]

    if cfg.grid_show:
        major_extras_clean = cfg.grid_major_extras.strip().lstrip(",").strip() if cfg.grid_major_extras else ""
        major_extras = f", {major_extras_clean}" if major_extras_clean else ""
        minor_extras_clean = cfg.grid_minor_extras.strip().lstrip(",").strip() if cfg.grid_minor_extras else ""
        minor_extras = f", {minor_extras_clean}" if minor_extras_clean else ""
        opts += [
            f"major grid style={{line width={cfg.grid_major_width}pt, draw={cfg.grid_major_color}{major_extras}}}",
            f"minor grid style={{line width={cfg.grid_minor_width}pt, draw={cfg.grid_minor_color}{minor_extras}}}",
        ]
    else:
        opts.append("grid=none")

    # 4. Plot Contents Assembly
    csv_cmds = []
    for p in cfg.csv_plots:
        if not p.show:
            continue
        raw_path = (p.path or "").replace("\\", "/").strip()
        if not (raw_path and p.xcol and p.ycol):
            continue

        # Falls ein absoluter Windows- oder Unix-Pfad vorliegt (aeltere Presets),
        # extrahieren wir den reinen Dateinamen, um Pfad-Traversals zu verhindern
        # und die Datei im Datensatz-Verzeichnis aufzuloesen.
        if re.match(r"^[A-Za-z]:|^/", raw_path):
            clean_path = pathlib.Path(raw_path).name
        else:
            clean_path = raw_path

        # Sicherheitsvalidierung gegen Path-Traversal und LaTeX-Injection
        if (
            ".." in clean_path.split("/")
            or any(ch in clean_path for ch in ("{", "}", "$", "%", "\\", ":"))
            or not clean_path.lower().endswith((".csv", ".txt", ".dat"))
        ):
            continue

        base_style = _format_csv_style(p)
        style_parts = [base_style, f"restrict y to domain={cfg.ymin}:{cfg.ymax}"]

        if p.only_marks:
            style_parts.append("only marks")
            style_parts.append(f"mark={p.marker_symbol}")
            style_parts.append(f"mark size={p.marker_size}pt")

        table_opts = [f"x={p.xcol}", f"y={p.ycol}", f"col sep={p.sep}"]
        if p.read_comma:
            table_opts.append("/pgf/number format/read comma as period")

        csv_cmds.append(fr"\addplot[{', '.join(style_parts)}] table[{','.join(table_opts)}] {{{clean_path}}};")

    curve_cmds = []
    shade_under_cmds = []
    shade_between_cmds = []
    slope_cmds = []

    for i, p in enumerate(cfg.plots):
        if not (p.func and p.show):
            continue

        px_min = p.xmin if p.xmin is not None else cfg.xmin
        px_max = p.xmax if p.xmax is not None else cfg.xmax

        curve_name = f"curve{i}"
        lbl_snip = ""
        if p.label_show and p.label_text:
            lbl_style = _format_plot_label_style(p)
            lbl_snip = rf" node[pos={p.label_pos}, {lbl_style}] {{{p.label_text}}}"

        plot_style = _format_plot_style(p)
        curve_cmds.append(rf"\addplot[{plot_style}, name path={curve_name}, domain={px_min}:{px_max}, samples={cfg.samples}, restrict y to domain={cfg.ymin}:{cfg.ymax}] {{{p.func}}}{lbl_snip};")

        # Shades (Unter Kurve)
        for j, s in enumerate(p.shades):
            if not s.show:
                continue

            a = s.a if s.a is not None else px_min
            b = s.b if s.b is not None else px_max
            style_str, color_defs = _format_shade_style_and_defs(s, f"sh{i}x{j}")

            base = f"base{i}_{j}"
            shade_under_cmds.extend(color_defs)
            shade_under_cmds += [
                rf"\path[name path={base}] (axis cs:{px_min},0) -- (axis cs:{px_max},0);",
                rf"\addplot[{style_str}] fill between[of={curve_name} and {base}, soft clip={{domain={a}:{b}}}];"
            ]

        # Between (Zwischen zwei Kurven)
        for j, b in enumerate(p.betweens):
            if not b.show:
                continue
            if not (0 <= b.other_index < len(cfg.plots)):
                continue
            other_plot = cfg.plots[b.other_index]
            if not (other_plot.show and other_plot.func):
                continue

            val_a = b.a if b.a is not None else px_min
            val_b = b.b if b.b is not None else px_max
            style_str, color_defs = _format_shade_style_and_defs(b, f"bt{i}x{j}")

            shade_between_cmds.extend(color_defs)
            shade_between_cmds.append(
                rf"\addplot[{style_str}] "
                rf"fill between[of={curve_name} and curve{b.other_index}, soft clip={{domain={val_a}:{val_b}}}];"
            )

        # Slopes (Steigungsdreiecke)
        for j, sl in enumerate(p.slopes):
            if not sl.show:
                continue

            sl_style = _format_stroke_style(sl)
            cA = f"(axis cs: {sl.x0}, {{func_{i}({sl.x0})}})"
            cB = f"(axis cs: {sl.x0+sl.dx}, {{func_{i}({sl.x0})}})"
            cC = f"(axis cs: {sl.x0+sl.dx}, {{func_{i}({sl.x0+sl.dx})}})"
            slope_cmds.append(rf"\draw[{sl_style}] {cA} -- {cB} -- {cC} -- cycle;")

            if sl.label_show:
                slope_cmds.append(rf"\node[below, {sl.label_style}] at ($ {cA}!0.5!{cB} $) {{{sl.label_x}}};")
                slope_cmds.append(rf"\node[right, {sl.label_style}] at ($ {cB}!0.5!{cC} $) {{{sl.label_y}}};")

        # Tangents/Normals
        for j, ta in enumerate(p.tangents):
            if not ta.show:
                continue
            
            x0 = ta.x0
            txmin = ta.xmin if ta.xmin is not None else cfg.xmin
            txmax = ta.xmax if ta.xmax is not None else cfg.xmax
            ta_style = _format_stroke_style(ta)
            
            eps = 0.001
            # Numerical derivative at x0
            m_expr = f"(func_{i}(({x0})+{eps}) - func_{i}(({x0})-{eps})) / (2*{eps})"
            y0_expr = f"func_{i}({x0})"
            m_val = _numerical_derivative(p.func, x0, eps)

            lbl = ""
            if ta.label_show and ta.label_text:
                lbl = f" node[pos={ta.label_pos}, above, sloped, font=\\small] {{{ta.label_text}}}"
            
            if ta.is_normal:
                if m_val is not None and abs(m_val) < 1e-5:
                    style_tokens = [t.strip() for t in ta_style.split(",") if t.strip()]
                    if not any(t in {"dashed", "dotted", "dashdotted", "densely dashed", "loosely dashed", "solid"} for t in style_tokens):
                        style_tokens.append("dashed")
                    normal_style = ", ".join(style_tokens) if style_tokens else "dashed"
                    curve_cmds.append(
                        rf"\draw[{normal_style}] (axis cs:{x0},{cfg.ymin}) -- (axis cs:{x0},{cfg.ymax}){lbl};"
                    )
                    continue
                # Normal: y = -1/m * (x - x0) + y0
                func_expr = f"(ifthenelse(abs({m_expr}) < 0.00001, 0, -1 / ({m_expr}))) * (x - ({x0})) + ({y0_expr})"
            else:
                # Tangent: y = m * (x - x0) + y0
                func_expr = f"({m_expr}) * (x - ({x0})) + ({y0_expr})"
            
            curve_cmds.append(rf"\addplot[{ta_style}, domain={txmin}:{txmax}, samples=2, forget plot] {{{func_expr}}}{lbl};")

    node_cmds = []
    for j, n in enumerate(cfg.nodes):
        if not n.show:
            continue
        name = f"ann{j}"
        node_style = _format_node_opts(n)
        node_cmds.append(rf"\node ({name})[{node_style}] at (axis cs:{n.x},{n.y}) {{{n.text}}};")
        if n.arrow:
            if n.dx != 0 or n.dy != 0:
                node_cmds[-1] = rf"\node ({name})[{node_style}] at ($ (axis cs:{{ {n.x} + {n.dx} }},{{ {n.y} + {n.dy} }})$) {{{n.text}}};"
            node_cmds.append(rf"\draw[{n.arrow_style}] ({name}) -- (axis cs:{n.x},{n.y});")
        if n.marker:
            node_cmds.append(rf"\addplot[{n.mark_style}, mark size={n.mark_size}pt] coordinates {{({n.x},{n.y})}};")

    point_cmds = []
    for i, pt in enumerate(cfg.points):
        point_cmds.append(rf"\coordinate (P{i}) at (axis cs:{pt.x},{pt.y});")
        if not pt.show:
            continue
        c = pt.color or "#1e293b"
        pt_col = f"hexcol={c[1:].upper()}" if c.startswith("#") else c
        
        # Clean any redundant color tokens from mark_style
        cleaned_style = _clean_mark_style(pt.mark_style)
        style_parts = ["only marks", f"mark={pt.mark}"]
        if cleaned_style:
            style_parts.append(cleaned_style)
        style_parts.append(pt_col)
        style_parts.append(f"mark size={pt.size}pt")
        
        point_cmds.append(rf"\addplot[{', '.join(style_parts)}] coordinates {{({pt.x},{pt.y})}};")
        clean_lbl = (pt.label or "").strip().strip("$").strip()
        if clean_lbl:
            node_style = _format_point_label_style(pt, pt_col)
            point_cmds.append(rf"\node[{node_style}] at (axis cs:{pt.x},{pt.y}) {{$ {clean_lbl} $}};")

    param_cmds = []
    for i, pp in enumerate(cfg.parametric_plots):
        if not pp.show:
            continue
        if pp.x_t and pp.y_t:
            param_style = _format_param_style(pp)
            lbl = ""
            if pp.label_show and pp.label_text:
                lbl = rf" node[pos={pp.label_pos}, {pp.label_style}] {{{pp.label_text}}}"
            param_cmds.append(rf"\addplot[{param_style}, domain={pp.tmin}:{pp.tmax}, samples={cfg.samples}, variable=t] ({{{pp.x_t}}},{{{pp.y_t}}}){lbl};")

    # Manueller TikZ-Code einfügen
    manual_cmds = [cfg.manual_code] if cfg.manual_code else []

    # Final Assembly
    cmds = curve_cmds + param_cmds + csv_cmds + shade_under_cmds + shade_between_cmds + slope_cmds + point_cmds + node_cmds + manual_cmds
    body = "\\begin{axis}[" + ",\n    ".join(opts) + "]\n    " + "\n    ".join(cmds) + "\n\\end{axis}"

    return render_standalone_tikz(
        body,
        font_family=getattr(cfg, "font_family", "Lato"),
        include_shared_packages=cfg.pakete_laden,
        include_commands=cfg.command_laden,
        fallback_packages=PGFPLOTS_FALLBACK_PACKAGES,
    )
