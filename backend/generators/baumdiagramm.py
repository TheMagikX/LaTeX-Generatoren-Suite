# SPDX-License-Identifier: AGPL-3.0-or-later

import math
import re
from typing import List, Optional, Dict
from fractions import Fraction as _Fraction
from models.baumdiagramm import (
    BaumdiagrammConfig, BaumNodeConfig, TreeMode, 
    GrowDirection, NodeShape, EdgePositioning, ProbFormat
)
from core.latex_document import (
    LatexDocumentSpec,
    SAFE_XCOLOR_EXPR_RE,
    font_input,
    render_latex_document,
    sanitize_preamble_addition,
    sanitize_tikz_options,
    shared_commands_input,
    shared_package_input,
)

def _format_german_number(val: float, decimals: int) -> str:
    s = f"{val:.{decimals}f}"
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s.replace(".", "{,}")


def prob_to_latex(
    p: float,
    size_cmd: str = r"\tiny",
    prob_format: ProbFormat = ProbFormat.fraction,
    decimals: int = 2,
) -> str:
    """Convert a float probability to a formatted LaTeX string (fraction, decimal, or percent)."""
    if math.isnan(p) or math.isinf(p):
        return "?"
    try:
        if prob_format == ProbFormat.decimal:
            inner = _format_german_number(p, decimals)
        elif prob_format == ProbFormat.percent:
            inner = f"{_format_german_number(p * 100.0, decimals)}\\,\\%"
        else:
            frac = _Fraction(p).limit_denominator(100)
            if frac.denominator == 1:
                inner = str(frac.numerator)
            else:
                inner = f"\\dfrac{{{frac.numerator}}}{{{frac.denominator}}}"
        return f"{size_cmd} ${inner}$" if size_cmd else f"${inner}$"
    except Exception:
        return "?"

def parse_latex_prob(tex: str) -> float | None:
    """Extract a numeric probability from a LaTeX label string."""
    if not tex:
        return None
    # \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b}
    m = re.search(r'\\[dt]?frac\{(\d+)\}\{(\d+)\}', tex)
    if m:
        num, den = int(m.group(1)), int(m.group(2))
        return num / den if den != 0 else None
    # plain a/b (not preceded by a backslash)
    m = re.search(r'(?<!\\)\b(\d+)\s*/\s*(\d+)\b', tex)
    if m:
        num, den = int(m.group(1)), int(m.group(2))
        return num / den if den != 0 else None
    # plain decimal or integer in [0, 1]
    m = re.search(r'\b(0(?:\.\d+)?|1(?:\.0+)?|\.\d+)\b', tex)
    if m:
        return float(m.group(1))
    return None

def get_num_children(cfg: BaumdiagrammConfig, node_id: str, current_level: int) -> int:
    if current_level >= cfg.max_depth:
        return 0
    if cfg.mode == TreeMode.symmetric:
        return cfg.branches_global
    else:
        if node_id == "root":
            return cfg.root_node.num_children
        node_cfg = cfg.nodes.get(node_id)
        return node_cfg.num_children if node_cfg else 2

def get_all_paths(cfg: BaumdiagrammConfig, node_id: str, current_level: int) -> List[List[str]]:
    num_kids = get_num_children(cfg, node_id, current_level)
    if num_kids == 0:
        return [[node_id]]
    paths = []
    for k in range(num_kids):
        child_id = f"{k}" if node_id == "root" else f"{node_id}_{k}"
        sub_paths = get_all_paths(cfg, child_id, current_level + 1)
        for p in sub_paths:
            paths.append([node_id] + p)
    return paths

def calc_path_prob(cfg: BaumdiagrammConfig, path: List[str]) -> float | None:
    result = 1.0
    for i, node_id in enumerate(path[1:]):
        node_cfg = cfg.nodes.get(node_id)
        val = None
        if node_cfg:
            val = node_cfg.prob_value
            if val is None:
                val = parse_latex_prob(node_cfg.edge_label)
        
        if val is None:
            # Fallback: estimate from parent's child count
            parent_id = path[i]  # Since we are iterating path[1:], path[i] is the parent
            parent_level = i
            num_sibs = get_num_children(cfg, parent_id, parent_level)
            val = 1.0 / max(num_sibs, 1)
            
        result *= float(val)
    return result

def _extract_draw_color(style: str) -> str:
    """Extract and validate the color value from a TikZ draw= option."""
    m = re.search(r'(?:^|,)\s*draw\s*=\s*([^,\]]+)', style or "")
    if m:
        candidate = m.group(1).strip()
        if SAFE_XCOLOR_EXPR_RE.match(candidate):
            return candidate
    return "red!70!black"

def _safe_node_index(node_id: str, default: int = 0) -> int:
    try:
        return int(node_id.rsplit("_", 1)[-1])
    except (ValueError, IndexError, AttributeError):
        return default

def get_node_label(node_cfg: BaumNodeConfig, standard_label: str) -> str:
    if getattr(node_cfg, "labelHidden", False):
        return ""
    return (node_cfg.label or "").strip() or standard_label

def get_edge_label(cfg: BaumdiagrammConfig, node_cfg: BaumNodeConfig, num_kids: int) -> str:
    if getattr(node_cfg, "edgeLabelHidden", False):
        return ""
    if cfg.use_numeric_probs:
        _pv = node_cfg.prob_value
        if _pv is None:
            _pv = round(1.0 / max(num_kids, 1), 6)
        return prob_to_latex(float(_pv), prob_format=cfg.prob_format, decimals=cfg.prob_decimals)

    default_prob = f"\\tiny $\\dfrac{{1}}{{{num_kids}}}$"
    return node_cfg.edge_label if node_cfg.edge_label else default_prob

def _edge_pos_opts(positioning: EdgePositioning, k: int, num_kids: int) -> str:
    """Return TikZ edge label positioning options for branch index k."""
    if positioning == EdgePositioning.auto:
        return "auto"
    if positioning == EdgePositioning.outside:
        return "auto, swap" if k < (num_kids / 2) else "auto"
    if positioning == EdgePositioning.inside:
        return "auto" if k < (num_kids / 2) else "auto, swap"
    if positioning == EdgePositioning.on_path:
        return "fill=white"
    return ""


def _binomial_prob_fraction(n: int, k: int, p: float) -> _Fraction:
    """Compute exact P(X=k) = C(n,k) * p^k * (1-p)^(n-k) as a Fraction."""
    p_clamped = max(0.0, min(1.0, float(p)))
    p_frac = _Fraction(p_clamped).limit_denominator(1000)
    q_frac = 1 - p_frac
    return _Fraction(math.comb(n, k)) * (p_frac ** k) * (q_frac ** (n - k))


def _format_fraction_inner(
    frac: _Fraction,
    prob_format: ProbFormat = ProbFormat.fraction,
    decimals: int = 2,
    frac_cmd: str = r"\frac",
) -> str:
    """Format a Fraction as an inner LaTeX math expression (without $ delimiters)."""
    if prob_format == ProbFormat.decimal:
        return _format_german_number(float(frac), decimals)
    if prob_format == ProbFormat.percent:
        return f"{_format_german_number(float(frac) * 100.0, decimals)}\\,\\%"
    if frac.denominator == 1:
        return str(frac.numerator)
    return f"{frac_cmd}{{{frac.numerator}}}{{{frac.denominator}}}"


def _build_hit_count_tikz(cfg: BaumdiagrammConfig, edges_style_safe: str) -> tuple[str, str]:
    """Build TikZ children and merge-edge draw commands for 'Anzahl Treffer' mode."""
    n = cfg.max_depth
    left_pos = _edge_pos_opts(cfg.style.edge_positioning, 0, 2)
    right_pos = _edge_pos_opts(cfg.style.edge_positioning, 1, 2)
    left_edge_style = f"{edges_style_safe}, {left_pos}".lstrip(", ").strip() if left_pos else edges_style_safe
    right_edge_style = f"{edges_style_safe}, {right_pos}".lstrip(", ").strip() if right_pos else edges_style_safe

    if cfg.use_numeric_probs or not (cfg.hit_edge_label or "").strip():
        hit_edge_txt = prob_to_latex(cfg.hit_prob, prob_format=cfg.prob_format, decimals=cfg.prob_decimals)
    else:
        hit_edge_txt = cfg.hit_edge_label.strip()

    if cfg.use_numeric_probs or not (cfg.miss_edge_label or "").strip():
        miss_edge_txt = prob_to_latex(1.0 - cfg.hit_prob, prob_format=cfg.prob_format, decimals=cfg.prob_decimals)
    else:
        miss_edge_txt = cfg.miss_edge_label.strip()

    safe_res_style = sanitize_tikz_options(cfg.style_results or "")
    res_dist = cfg.style_result_dist
    merge_edges: list[tuple[int, int, int, int]] = []

    def _edge_clause(style_str: str, txt: str) -> str:
        if txt and not cfg.style.hide_edge_labels:
            return f"edge from parent node[{style_str}] {{{txt}}}"
        return ""

    def _emit_node(level: int, hits: int) -> str:
        node_name = f"n{level}-{hits}"
        node_txt = "" if cfg.hide_hit_node_labels else str(hits)
        inner = ""

        if level < n:
            if cfg.hit_on_right:
                left_hits, left_txt, is_spine = hits, miss_edge_txt, (hits == 0)
                right_hits, right_txt = hits + 1, hit_edge_txt
            else:
                left_hits, left_txt, is_spine = hits + 1, hit_edge_txt, (hits == level)
                right_hits, right_txt = hits, miss_edge_txt

            if is_spine:
                left_child = _emit_node(level + 1, left_hits)
                left_edge = _edge_clause(left_edge_style, left_txt)
                inner += f"child {{ {left_child} {left_edge} }} "
            else:
                inner += "child[missing] "
                merge_edges.append((level, hits, level + 1, left_hits))

            right_child = _emit_node(level + 1, right_hits)
            right_edge = _edge_clause(right_edge_style, right_txt)
            inner += f"child {{ {right_child} {right_edge} }} "
        else:
            result_txt = (cfg.results.get(str(hits), "") or "").strip()
            if cfg.show_path_prob_in_result:
                p_frac = _binomial_prob_fraction(n, hits, cfg.hit_prob)
                p_inner = _format_fraction_inner(
                    p_frac, prob_format=cfg.prob_format, decimals=cfg.prob_decimals, frac_cmd=r"\frac"
                )
                prob_tex = f"$P(X={hits}) = {p_inner}$"
                result_txt = f"{result_txt} {prob_tex}".strip() if result_txt else prob_tex

            if result_txt:
                res_opts_list = [f"name=res-{n}-{hits}"]
                if safe_res_style:
                    res_opts_list.append(safe_res_style)
                res_opts = "[" + ", ".join(res_opts_list) + "]"
                inner += (
                    f"child[level distance={res_dist}cm] "
                    f"{{ node {res_opts} {{{result_txt}}} edge from parent[draw=none] }} "
                )

        return f"node [name={node_name}] {{{node_txt}}} {inner}".strip()

    if cfg.hit_on_right:
        root_left = _emit_node(1, 0)
        root_right = _emit_node(1, 1)
        left_root_edge = _edge_clause(left_edge_style, miss_edge_txt)
        right_root_edge = _edge_clause(right_edge_style, hit_edge_txt)
    else:
        root_left = _emit_node(1, 1)
        root_right = _emit_node(1, 0)
        left_root_edge = _edge_clause(left_edge_style, hit_edge_txt)
        right_root_edge = _edge_clause(right_edge_style, miss_edge_txt)
    children_code = (
        f"child {{ {root_left} {left_root_edge} }} "
        f"child {{ {root_right} {right_root_edge} }} "
    )

    merge_edge_txt = miss_edge_txt if cfg.hit_on_right else hit_edge_txt
    merge_code = ""
    for l1, k1, l2, k2 in merge_edges:
        if merge_edge_txt and not cfg.style.hide_edge_labels:
            merge_code += f"    \\draw (n{l1}-{k1}) -- node[{left_edge_style}] {{{merge_edge_txt}}} (n{l2}-{k2});\n"
        else:
            merge_code += f"    \\draw (n{l1}-{k1}) -- (n{l2}-{k2});\n"

    return children_code, merge_code


def tikz_tree_recurse(cfg: BaumdiagrammConfig, parent_id: str, current_level: int, max_levels: int, edge_style_safe: str, path_so_far=None):
    if path_so_far is None:
        path_so_far = ["root"]

    num_kids = get_num_children(cfg, parent_id, current_level - 1)
    if num_kids == 0:
        return ""

    code = ""
    for k in range(num_kids):
        child_id = f"{k}" if parent_id == "root" else f"{parent_id}_{k}"
        child_path = path_so_far + [child_id]

        node_cfg = cfg.nodes.get(child_id, BaumNodeConfig())
        
        # Default labels logic
        default_lbl = ["K", "Z"][k % 2] if num_kids == 2 else f"A{k+1}"
        node_txt = get_node_label(node_cfg, default_lbl)
        
        edge_txt = get_edge_label(cfg, node_cfg, num_kids)
        
        spec_node_style = sanitize_tikz_options(node_cfg.node_style or "")
        spec_edge_style = sanitize_tikz_options(node_cfg.edge_style or "")
        node_name = "n" + child_id.replace("_", "-")
        name_part = f"name={node_name}"
        node_opts = f"[{name_part}, {spec_node_style}]" if spec_node_style else f"[{name_part}]"
        
        pos_opts_raw = _edge_pos_opts(cfg.style.edge_positioning, k, num_kids)
        pos_opts = f", {pos_opts_raw}" if pos_opts_raw else ""

        full_edge_style = f"{edge_style_safe}{pos_opts}".lstrip(", ").strip()
        if spec_edge_style:
            full_edge_style = f"{full_edge_style}, {spec_edge_style}" if full_edge_style else spec_edge_style

        edge_code = ""
        if edge_txt and not cfg.style.hide_edge_labels:
            edge_code = f"edge from parent node[{full_edge_style}] {{{edge_txt}}}"
            
        grandchildren_code = ""
        if current_level < max_levels:
            grandchildren_code = tikz_tree_recurse(cfg, child_id, current_level + 1, max_levels, edge_style_safe, child_path)

        if get_num_children(cfg, child_id, current_level) == 0:
            result_txt = cfg.results.get(child_id, "")
            if cfg.show_path_prob_in_result:
                _path_prob = calc_path_prob(cfg, child_path)
                _prob_tex = (
                    prob_to_latex(_path_prob, prob_format=cfg.prob_format, decimals=cfg.prob_decimals)
                    if _path_prob is not None
                    else "?"
                )
                result_txt = f"{result_txt} {_prob_tex}".strip() if result_txt else _prob_tex
            
            if result_txt:
                # NEU: Dem Result-Knoten einen Namen geben, um ihn referenzieren zu können
                res_name = f"res-{child_id.replace('_', '-')}"
                res_opts_list = [f"name={res_name}"]
                if cfg.style_results:
                    safe_res_style = sanitize_tikz_options(cfg.style_results)
                    if safe_res_style:
                        res_opts_list.append(safe_res_style)
                res_opts = "[" + ", ".join(res_opts_list) + "]"
                
                res_dist = cfg.style_result_dist
                grandchildren_code += f"child[level distance={res_dist}cm] {{ node {res_opts} {{{result_txt}}} edge from parent[draw=none] }} "

        code += f"child {{ node {node_opts} {{{node_txt}}} {grandchildren_code} {edge_code} }} "
        
    return code

MAX_TREE_NODES = 512


def _count_tree_nodes(cfg: BaumdiagrammConfig, limit: int = MAX_TREE_NODES) -> int:
    """Zählt die Gesamtknoten des Baums mit Early-Exit, sobald `limit` überschritten wird."""
    if cfg.max_depth <= 0:
        return 1
    if cfg.mode == TreeMode.hit_count:
        n = cfg.max_depth
        return ((n + 1) * (n + 2)) // 2
    if cfg.mode == TreeMode.symmetric:
        b = max(0, cfg.branches_global)
        if b == 0:
            return 1
        if b == 1:
            return min(limit + 1, cfg.max_depth + 1)
        total = 1
        level_nodes = 1
        for _ in range(cfg.max_depth):
            level_nodes *= b
            total += level_nodes
            if total > limit:
                return total
        return total

    # TreeMode.flexible: Breitensuche mit sofortigem Abbruch ab limit + 1
    total = 1
    queue: list[tuple[str, int]] = [("root", 0)]
    while queue:
        node_id, level = queue.pop(0)
        num_kids = max(0, get_num_children(cfg, node_id, level))
        total += num_kids
        if total > limit:
            return total
        if level + 1 < cfg.max_depth:
            for k in range(num_kids):
                child_id = f"{k}" if node_id == "root" else f"{node_id}_{k}"
                queue.append((child_id, level + 1))
    return total


def generate_baumdiagramm_latex(cfg: BaumdiagrammConfig) -> str:
    if _count_tree_nodes(cfg, MAX_TREE_NODES) > MAX_TREE_NODES:
        raise ValueError(
            f"Das Baumdiagramm überschreitet das Sicherheitslimit von {MAX_TREE_NODES} Knoten."
        )
    root_txt = get_node_label(cfg.root_node, "")
    root_style = sanitize_tikz_options(cfg.root_node.node_style or "")
    root_opts = f"[name=nroot, {root_style}]" if root_style else "[name=nroot]"
    
    nodes_style_safe = sanitize_tikz_options(cfg.style.global_node_style or "")
    edges_style_safe = sanitize_tikz_options(cfg.style.global_edge_style or "")
    
    merge_edges_code = ""
    if cfg.mode == TreeMode.hit_count:
        children_str, merge_edges_code = _build_hit_count_tikz(cfg, edges_style_safe)
    else:
        children_str = tikz_tree_recurse(cfg, "root", 1, cfg.max_depth, edges_style_safe)
        
    # Level Styles
    level_opts_list = []
    branches_calc = cfg.branches_global if cfg.mode == TreeMode.symmetric else 2 
    
    for l in range(1, cfg.max_depth + 1):
        if cfg.mode == TreeMode.hit_count:
            dist = (
                cfg.style.manual_sibling_distances.get(l, cfg.style.sibling_distance_base)
                if cfg.style.manual_sibling_dist_active
                else cfg.style.sibling_distance_base
            )
        elif cfg.style.manual_sibling_dist_active:
            dist = cfg.style.manual_sibling_distances.get(l, 1.5)
        else:
            dist = cfg.style.sibling_distance_base * (branches_calc ** (cfg.max_depth - l))
            
        dist_s = f"{dist:.2f}"
        ldist_s = f"{cfg.style.level_distance:.2f}"
        level_opts_list.append(f"level {l}/.style={{sibling distance={dist_s}cm, level distance={ldist_s}cm}}")
    
    level_opts_str = ", ".join(level_opts_list)

    grow_opt = f"grow={cfg.style.grow_direction.value}"
    shape_opt = cfg.style.node_shape.value

    # Level Labels
    level_labels_code = ""
    if cfg.level_labels.enabled:
        ll_offset = cfg.level_labels.offset
        ll_style = sanitize_tikz_options(cfg.level_labels.style or "")
        ll_opts = f"[{ll_style}]" if ll_style else ""
        
        for l in range(0, cfg.max_depth + 1):
            ll_txt = cfg.level_labels.texts.get(l, "")
            if ll_txt:
                ld = cfg.style.level_distance * l
                
                if cfg.style.grow_direction == GrowDirection.down:
                    coord = f"({ll_offset}, -{ld})"
                elif cfg.style.grow_direction == GrowDirection.up:
                    coord = f"({ll_offset}, {ld})"
                elif cfg.style.grow_direction == GrowDirection.right:
                    coord = f"({ld}, {ll_offset})"
                elif cfg.style.grow_direction == GrowDirection.left:
                    coord = f"(-{ld}, {ll_offset})"
                else:
                    coord = f"(0,0)"
                
                level_labels_code += f"    \\node {ll_opts} at {coord} {{{ll_txt}}};\n"

    # Highlights
    highlight_code = ""
    highlighted_nodes: Dict[str, str] = {}
    default_hl_style = sanitize_tikz_options(cfg.style.highlight_style_default or "")
    hl_paths = [] if cfg.mode == TreeMode.hit_count else get_all_paths(cfg, "root", 0)
    for hl_path in hl_paths:
        leaf_id = hl_path[-1]
        hl_cfg = cfg.highlights.get(leaf_id)
        if hl_cfg and hl_cfg.enabled:
            hl_style = sanitize_tikz_options(hl_cfg.style or "") or default_hl_style
            node_refs = []
            for node in hl_path:
                if node == "root":
                    node_refs.append("(nroot)")
                else:
                    node_refs.append("(n" + node.replace("_", "-") + ")")
            draw_hl_opt = f"[{hl_style}]" if hl_style else ""
            highlight_code += f"    \\draw{draw_hl_opt} {' -- '.join(node_refs)};\n"
            text_color = _extract_draw_color(hl_style)
            for i in range(len(hl_path) - 1):
                parent_id = hl_path[i]
                child_id = hl_path[i+1]
                
                # Referenzen für Start und Ziel der Kante bauen
                p_ref = "(nroot)" if parent_id == "root" else f"(n{parent_id.replace('_', '-')})"
                c_ref = f"(n{child_id.replace('_', '-')})"
                
                c_cfg = cfg.nodes.get(child_id, BaumNodeConfig())
                
                edge_txt = get_edge_label(cfg, c_cfg, get_num_children(cfg, parent_id, i))
                
                # auto / swap Positionierung nachbilden
                k = _safe_node_index(child_id)
                num_kids = get_num_children(cfg, parent_id, i)
                
                pos_opts = _edge_pos_opts(cfg.style.edge_positioning, k, num_kids)
                
                # Komma nur einfügen, wenn pos_opts einen Wert hat
                pos_str = f", {pos_opts}" if pos_opts else ""
                
                # Highlight-Node über den originalen Pfad legen
                if edge_txt and not cfg.style.hide_edge_labels:
                    hl_edge_opts = f"{edges_style_safe}{pos_str}".lstrip(", ").strip()
                    hl_edge_prefix = f"{hl_edge_opts}, " if hl_edge_opts else ""
                    highlight_code += (
                        f"    \\path {p_ref} -- node[{hl_edge_prefix}text={text_color}, draw=none] "
                        f"{{{edge_txt}}} {c_ref};\n"
                    )
            res_txt = cfg.results.get(leaf_id, "")
            if cfg.show_path_prob_in_result:
                _path_prob = calc_path_prob(cfg, hl_path)
                _prob_tex = (
                    prob_to_latex(_path_prob, prob_format=cfg.prob_format, decimals=cfg.prob_decimals)
                    if _path_prob is not None
                    else "?"
                )
                res_txt = f"{res_txt} {_prob_tex}".strip() if res_txt else _prob_tex
                
            if res_txt:
                res_ref = f"(res-{leaf_id.replace('_', '-')})"
                res_opts_hl = sanitize_tikz_options(cfg.style_results or "")
                res_hl_prefix = f"{res_opts_hl}, " if res_opts_hl else ""
                
                # Overlay passgenau über den Result-Knoten legen
                highlight_code += (
                    f"    \\node[{res_hl_prefix}text={text_color}, draw=none, fill=none] "
                    f"at {res_ref} {{{res_txt}}};\n"
                )
            for node in hl_path:
                highlighted_nodes[node] = text_color

    # Text-color overlays
    nodes_style_safe_hl = nodes_style_safe
    hl_node_prefix = f"{nodes_style_safe_hl}, " if nodes_style_safe_hl else ""
    for node_id, text_color in highlighted_nodes.items():
        if node_id == "root":
            node_ref = "(nroot)"
            node_text = get_node_label(cfg.root_node, "")
        else:
            node_cfg = cfg.nodes.get(node_id, BaumNodeConfig())
            node_ref = "(n" + node_id.replace("_", "-") + ")"
            
            idx_in_parent = _safe_node_index(node_id)
            # Wir gehen hier als Fallback von einem Standard-Baum (2 Äste) aus:
            default_node_text = ["K", "Z"][idx_in_parent % 2]
            node_text = get_node_label(node_cfg, default_node_text)
        highlight_code += (
            f"    \\node[{hl_node_prefix}shape={shape_opt}, text={text_color}, draw=none, fill=none]"
            f" at {node_ref} {{{node_text}}};\n"
        )

    every_node_opts = f"{nodes_style_safe}, shape={shape_opt}" if nodes_style_safe else f"shape={shape_opt}"
    body = f"""
    \\begin{{tikzpicture}}[
        {grow_opt},
        every node/.style={{{every_node_opts}}},
        {level_opts_str}
    ]
    \\node {root_opts} {{{root_txt}}}
    {children_str};
{merge_edges_code}{highlight_code}{level_labels_code}    \\end{{tikzpicture}}
    """
    if getattr(cfg, "width_cm", None) and cfg.width_cm > 0:
        body = f"\\resizebox{{{cfg.width_cm}cm}}{{!}}{{\n{body}\n}}"

    default_pakete = r"""\usepackage[utf8]{inputenc}\usepackage{graphicx}\usepackage{tikz}\usetikzlibrary{trees, calc, shadows, shapes}\usepackage{amsmath, amssymb}"""
    return render_latex_document(
        LatexDocumentSpec(
            body=body,
            class_options=("border=2pt",),
            preamble_parts=(
                shared_package_input(cfg.pakete_laden, default_pakete),
                shared_commands_input(cfg.command_laden),
                font_input(getattr(cfg, "font_family", "Lato")),
                sanitize_preamble_addition(cfg.preamble_add or ""),
            ),
        )
    )
