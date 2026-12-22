# SPDX-License-Identifier: AGPL-3.0-or-later

import pytest
from pydantic import ValidationError

from models.bruch import BruchConfig
from generators.bruch import (
    _gcd,
    _get_rect_dim,
    _random_filled_indices,
    build_kreis,
    build_mixed_kreis,
    build_mixed_rechteck,
    build_rechteck,
    generate_bruch_latex,
)


def test_get_rect_dim_auto_and_manual():
    assert _get_rect_dim(12, 0) == (3, 4)
    assert _get_rect_dim(9, 0) == (3, 3)
    assert _get_rect_dim(7, 0) == (1, 7)
    assert _get_rect_dim(1, 0) == (1, 1)
    assert _get_rect_dim(10, 3) == (3, 4)


def test_gcd_and_random_filled_indices():
    assert _gcd(12, 18) == 6
    assert _gcd(7, 5) == 1
    assert _gcd(0, 4) == 4

    assert _random_filled_indices(6, 3, seed=42) == _random_filled_indices(6, 3, seed=42)
    assert _random_filled_indices(4, 10, seed=1) == {0, 1, 2, 3}
    assert _random_filled_indices(4, 0, seed=1) == set()


def test_bruch_zero_and_denominator_one():
    cfg_zero = BruchConfig(zaehler=0, nenner=5, form="Rechteck", show_kuerzen=True)
    res_zero = generate_bruch_latex(cfg_zero)
    assert r"\dfrac{0}{5}" in res_zero["latex"]
    assert "kuerzen_latex" in res_zero
    assert r"\div 5" in res_zero["kuerzen_latex"]

    kreis_one = build_kreis(1, 1, "#4A90D9", "#1a1a2e", seed=0, split_factor=3, split_highlight=True)
    assert "circle (2.0cm)" in kreis_one
    assert "draw=red" in kreis_one

    kreis_zero = build_kreis(0, 1, "#4A90D9", "#1a1a2e", seed=0)
    assert r"\fill[white] (0,0) circle (2.0cm);" in kreis_zero


def test_bruch_label_override_and_pattern_sanitizing():
    rect = build_rechteck(
        2,
        4,
        "#112233",
        "#000000",
        seed=5,
        show_label=True,
        label_override="  $ \\frac{1}{2} $  ",
        fill_pattern="north east lines",
        split_factor=2,
        split_mode="Vertikal",
        split_highlight=False,
    )
    assert r"{$\frac{1}{2}$}" in rect
    assert r"\fill[pattern=north east lines, pattern color=FillCol]" in rect
    assert "draw=BorderCol" in rect


def test_bruch_mixed_numbers_exact_and_remainder():
    exact_rect = build_mixed_rechteck(6, 3, "#4A90D9", "#1a1a2e", seed=1, show_label=True)
    assert "{ $2$ }" not in exact_rect
    assert "{$2$}" in exact_rect
    assert exact_rect.count(r"\begin{scope}") == 2

    rem_kreis = build_mixed_kreis(7, 4, "#4A90D9", "#1a1a2e", seed=1, show_label=True)
    assert r"{$1\dfrac{3}{4}$}" in rem_kreis
    assert rem_kreis.count(r"\begin{scope}") == 2

    # When zaehler <= nenner, mixed_number=True falls back to regular figure
    cfg_fallback = BruchConfig(zaehler=4, nenner=4, form="Kreis", mixed_number=True)
    latex = generate_bruch_latex(cfg_fallback)["latex"]
    assert r"\begin{scope}" not in latex
    assert r"\dfrac{4}{4}" in latex


def test_bruch_erweitern_and_kuerzen_both_forms():
    for form in ("Rechteck", "Kreis"):
        cfg = BruchConfig(
            zaehler=6,
            nenner=8,
            form=form,
            show_erweitern=True,
            show_kuerzen=True,
            erweiter_faktor=3,
            split_mode="Vertikal",
            split_style="Standard",
        )
        res = generate_bruch_latex(cfg)
        assert "latex" in res
        assert "erweitern_latex" in res
        assert "kuerzen_latex" in res
        assert r"\times 3" in res["erweitern_latex"]
        assert r"\dfrac{18}{24}" in res["erweitern_latex"]
        assert r"\div 2" in res["kuerzen_latex"]
        assert r"\dfrac{3}{4}" in res["kuerzen_latex"]


def test_bruch_config_validation():
    with pytest.raises(ValidationError):
        BruchConfig(zaehler=1, nenner=0)
    with pytest.raises(ValidationError):
        BruchConfig(zaehler=-1, nenner=4)
