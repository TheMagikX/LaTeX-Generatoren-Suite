# SPDX-License-Identifier: AGPL-3.0-or-later


def test_baumdiagramm_node_limit_guard():
    from models.baumdiagramm import BaumdiagrammConfig
    from generators.baumdiagramm import generate_baumdiagramm_latex
    import pytest

    cfg = BaumdiagrammConfig(max_depth=6, branches_global=4)
    with pytest.raises(ValueError, match="512"):
        generate_baumdiagramm_latex(cfg)


def test_baumdiagramm_prob_format():
    from models.baumdiagramm import BaumdiagrammConfig, BaumNodeConfig, ProbFormat
    from generators.baumdiagramm import prob_to_latex, generate_baumdiagramm_latex

    assert r"\dfrac{1}{4}" in prob_to_latex(0.25, prob_format=ProbFormat.fraction)
    assert "0{,}25" in prob_to_latex(0.25, prob_format=ProbFormat.decimal, decimals=2)
    res_half_dec = prob_to_latex(0.5, prob_format=ProbFormat.decimal, decimals=2)
    assert "0{,}5" in res_half_dec
    assert "0{,}50" not in res_half_dec
    assert r"12{,}5\,\%" in prob_to_latex(0.125, prob_format=ProbFormat.percent, decimals=1)
    assert prob_to_latex(0.0, prob_format=ProbFormat.decimal, decimals=0) == r"\tiny $0$"
    assert prob_to_latex(float("nan"), prob_format=ProbFormat.percent) == "?"

    cfg = BaumdiagrammConfig(
        use_numeric_probs=True,
        show_path_prob_in_result=True,
        prob_format=ProbFormat.decimal,
        prob_decimals=2,
        nodes={
            "0": BaumNodeConfig(label="A", prob_value=0.25, num_children=2),
            "1": BaumNodeConfig(label="B", prob_value=0.75, num_children=2),
            "0_0": BaumNodeConfig(label="A", prob_value=0.5, num_children=0),
            "0_1": BaumNodeConfig(label="B", prob_value=0.5, num_children=0),
            "1_0": BaumNodeConfig(label="A", prob_value=0.5, num_children=0),
            "1_1": BaumNodeConfig(label="B", prob_value=0.5, num_children=0),
        },
        results={"0_0": "AA", "0_1": "AB", "1_0": "BA", "1_1": "BB"},
    )
    tex = generate_baumdiagramm_latex(cfg)
    assert "{,}" in tex


def test_baumdiagramm_hit_count_mode():
    from models.baumdiagramm import BaumdiagrammConfig, TreeMode, ProbFormat
    from generators.baumdiagramm import generate_baumdiagramm_latex, _count_tree_nodes

    cfg = BaumdiagrammConfig(
        mode=TreeMode.hit_count,
        max_depth=3,
        use_numeric_probs=True,
        show_path_prob_in_result=True,
        hit_prob=0.5,
    )
    cfg.style.sibling_distance_base = 3.0

    assert _count_tree_nodes(cfg) == 10

    tex = generate_baumdiagramm_latex(cfg)
    assert r"\node [name=nroot] {}" in tex
    assert "level 1/.style={sibling distance=3.00cm" in tex
    assert "level 2/.style={sibling distance=3.00cm" in tex
    assert "level 3/.style={sibling distance=3.00cm" in tex
    for nid in ["n1-1", "n1-0", "n2-2", "n2-1", "n2-0", "n3-3", "n3-2", "n3-1", "n3-0"]:
        assert f"name={nid}" in tex
    assert "child[missing]" in tex
    assert "(n1-0) --" in tex and "(n2-1)" in tex
    assert "(n2-1) --" in tex and "(n3-2)" in tex
    assert "(n2-0) --" in tex and "(n3-1)" in tex
    assert r"$P(X=3) = \frac{1}{8}$" in tex
    assert r"$P(X=2) = \frac{3}{8}$" in tex
    assert r"$P(X=1) = \frac{3}{8}$" in tex
    assert r"$P(X=0) = \frac{1}{8}$" in tex

    # Symbolic edge labels + decimal P(X=k)
    cfg_sym = BaumdiagrammConfig(
        mode=TreeMode.hit_count,
        max_depth=2,
        use_numeric_probs=False,
        hit_prob=0.25,
        hit_edge_label="$p$",
        miss_edge_label="$1-p$",
        show_path_prob_in_result=True,
        prob_format=ProbFormat.decimal,
        prob_decimals=4,
    )
    tex_sym = generate_baumdiagramm_latex(cfg_sym)
    assert "{$p$}" in tex_sym
    assert "{$1-p$}" in tex_sym
    assert "$P(X=2) = 0{,}0625$" in tex_sym

    # Mirrored (hit_on_right=True): left=miss, right=hit, 0..n from left to right
    cfg_mirrored = BaumdiagrammConfig(
        mode=TreeMode.hit_count,
        max_depth=3,
        use_numeric_probs=False,
        hit_prob=0.25,
        hit_edge_label="$p$",
        miss_edge_label="$1-p$",
        hit_on_right=True,
        show_path_prob_in_result=True,
    )
    tex_mir = generate_baumdiagramm_latex(cfg_mirrored)
    assert "(n1-1) --" in tex_mir and "(n2-1)" in tex_mir
    assert "(n2-1) --" in tex_mir and "(n3-1)" in tex_mir
    assert "(n2-2) --" in tex_mir and "(n3-2)" in tex_mir
    # Leftmost spine has n1-0 -> n2-0 -> n3-0 before n3-3
    assert tex_mir.index("name=n3-0") < tex_mir.index("name=n3-1") < tex_mir.index("name=n3-2") < tex_mir.index("name=n3-3")
    # Merge edges carry miss label ($1-p$)
    assert r"\draw (n1-1) -- node[midway, font=\scriptsize, inner sep=1pt, auto, swap] {$1-p$} (n2-1);" in tex_mir
