# SPDX-License-Identifier: AGPL-3.0-or-later


def test_latex_image_config_default_raw_string():
    from models.latex_image import LatexImageConfig
    cfg = LatexImageConfig()
    assert cfg.code.startswith(r"\textbf")
    assert not cfg.code.startswith("\t")


def test_math_utils_helpers():
    from core.math_utils import (
        hex_to_rgb01,
        hex_to_rgb_csv,
        tikz_color_def,
        fmt_float,
        normalize_hex6,
        tikz_color_opt,
    )

    assert hex_to_rgb01("#000000") == (0.0, 0.0, 0.0)
    assert hex_to_rgb01("#fff") == (1.0, 1.0, 1.0)
    assert hex_to_rgb01("invalid", fallback=(0.5, 0.5, 0.5)) == (0.5, 0.5, 0.5)
    assert hex_to_rgb_csv("#ff0000", precision=3) == "1.000,0.000,0.000"
    assert hex_to_rgb_csv("#abc") == "0,0,0"
    assert tikz_color_def("TestCol", "#00ff00") == r"\definecolor{TestCol}{rgb}{0.0000,1.0000,0.0000}"
    assert tikz_color_def("ShortCol", "#f0a") == r"\definecolor{ShortCol}{rgb}{1.0000,0.0000,0.6667}"
    assert normalize_hex6("#abc") == "AABBCC"
    assert normalize_hex6("f1c40f") == "F1C40F"
    assert normalize_hex6("red") is None
    assert tikz_color_opt("#ef4444") == "hexcol=EF4444"
    assert tikz_color_opt("#f00") == "hexcol=FF0000"
    assert tikz_color_opt("red", prefix_named="color=") == "color=red"
    assert tikz_color_opt("red") == "red"
    assert fmt_float(3.1400, 4) == "3.14"
    assert fmt_float(-0.0000001, 4) == "0"


def test_p4b_16_23_28_48_tikz_options_preamble_and_color_sanitization():
    """Verifies P4B-16/23/28/48: TikZ option, preamble, and color injections are stripped while math labels stay intact."""
    from models.schaltplan import SchaltplanConfig, CircuitNode, CircuitComponent
    from generators.schaltplan import generate_schaltplan_latex
    from models.flaschenzug import (
        FlaschenzugConfig, FlaschenzugGlobalConfig, PulleyConfig, RopeConfig, RopeSegmentConfig, ForceConfig,
    )
    from generators.flaschenzug import generate_flaschenzug_latex
    from models.baumdiagramm import BaumdiagrammConfig, BaumNodeConfig, TreeStyleConfig
    from generators.baumdiagramm import generate_baumdiagramm_latex
    from models.statistik import StatistikConfig, StatistikType, DatasetConfig, TitleConfig, AxisConfig
    from generators.statistik import generate_statistik_latex

    # P4B-16: schaltplan
    sp_cfg = SchaltplanConfig(
        style_tikz_opts=r"scale=1], \write18{id}",
        preamble_add="\\definecolor{myblue}{HTML}{112233}\n\\immediate\\write18{calc}",
        nodes=[CircuitNode(id="n1", name="A", x=0.0, y=0.0), CircuitNode(id="n2", name="B", x=2.0, y=0.0)],
        components=[
            CircuitComponent(
                id="c1",
                type_name="Widerstand (R)",
                from_node="A",
                to_node="B",
                label=r"$R_1 = 220\,\Omega$",
                style=r"thick], \input{/etc/passwd}",
            )
        ],
    )
    sp_tex = generate_schaltplan_latex(sp_cfg)
    assert r"\write18" not in sp_tex
    assert r"\input{/etc/passwd}" not in sp_tex
    assert r"\definecolor{myblue}{HTML}{112233}" in sp_tex
    assert r"$R_1 = 220\,\Omega$" in sp_tex

    # P4B-23: flaschenzug
    fz_cfg = FlaschenzugConfig(
        global_opts=FlaschenzugGlobalConfig(tikz_opts=r"thick], \write18{id}"),
        pulleys=[PulleyConfig(id="p1", name="R1", x=0.0, y=2.0)],
        ropes=[
            RopeConfig(
                id="r1",
                path=[RopeSegmentConfig(name="R1", side="cw")],
                color=r"red,execute at end picture={\write18{id}}",
            )
        ],
        forces=[
            ForceConfig(
                id="f1",
                ref_type="pulley",
                ref_name="R1",
                color=r"blue}{\write18{id}",
                label=r"$F_1$",
            )
        ],
    )
    fz_tex = generate_flaschenzug_latex(fz_cfg)
    assert r"\write18" not in fz_tex
    assert r"$F_1$" in fz_tex

    # P4B-28: baumdiagramm
    bd_cfg = BaumdiagrammConfig(
        preamble_add="\\tikzset{foo/.style={thick}}\n\\catcode`\\@=11",
        style=TreeStyleConfig(
            global_node_style=r"draw=red, execute at end picture={\write18{id}}",
            global_edge_style=r"thick]; \write18{id}",
        ),
        root_node=BaumNodeConfig(label=r"$\frac{1}{6}$"),
    )
    bd_tex = generate_baumdiagramm_latex(bd_cfg)
    assert r"\write18" not in bd_tex
    assert r"\catcode" not in bd_tex
    assert r"\tikzset{foo/.style={thick}}" in bd_tex
    assert r"$\frac{1}{6}$" in bd_tex

    # P4B-48: statistik
    st_cfg = StatistikConfig(
        type=StatistikType.SAEULENDIAGRAMM,
        datasets=[DatasetConfig(name="Test", raw_data=[1.0, 2.0, 3.0], color=r"red,execute at end picture={\write18{id}}")],
        font_size=r"normalsize\write18{id}",
        title_opts=TitleConfig(
            show=True,
            text=r"Messreihe $\alpha$",
            font_size=r"\large\write18{id}",
            custom_style=r"red], \write18{id}",
        ),
        x_axis=AxisConfig(tick_mode="Manuell", tick_list=r"1,2]; \write18{id}"),
    )
    st_tex = generate_statistik_latex(st_cfg)
    assert r"\write18" not in st_tex
    assert r"Messreihe $\alpha$" in st_tex
