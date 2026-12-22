# SPDX-License-Identifier: AGPL-3.0-or-later

from models.tikz_picture import TikzPictureConfig
from generators.tikz_picture import generate_tikz_picture_latex


def test_tikz_picture_empty_options_and_body_stripping():
    cfg = TikzPictureConfig(
        code="  \\draw (0,0) -- (2,0);\n  ",
        options="",
        pakete_laden=False,
        command_laden=False,
        font_family="Lato",
    )
    latex = generate_tikz_picture_latex(cfg)
    assert r"\begin{tikzpicture}" in latex
    assert r"\begin{tikzpicture}[]" not in latex
    assert r"\draw (0,0) -- (2,0);" in latex
    assert r"\usepackage{tikz}" in latex
    assert r"Pakete.tex" not in latex


def test_tikz_picture_with_options_and_shared_inputs():
    cfg = TikzPictureConfig(
        code=r"\node {Hallo};",
        options="line join=round, scale=1.2",
        pakete_laden=True,
        command_laden=True,
        font_family="Fira",
    )
    latex = generate_tikz_picture_latex(cfg)
    assert r"\begin{tikzpicture}[line join=round, scale=1.2]" in latex
    assert r"\node {Hallo};" in latex
    assert r"Pakete" in latex
    assert r"commands" in latex
    assert r"TikZ" in latex
