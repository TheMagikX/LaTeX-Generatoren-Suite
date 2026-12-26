# SPDX-License-Identifier: AGPL-3.0-or-later

import math
import re
import pytest

from models.koordinatensystem import CoordinateSystemConfig
from generators.koordinatensystem import (
    _format_pt,
    _sanitize_axis_label_custom_style,
    generate_koordinatensystem_latex,
)
from core.ai.handlers.koord2d import Koord2DAiHandler


def test_missing_mode_defaults_to_axis_description():
    cfg = CoordinateSystemConfig()
    assert cfg.axis_label_pos_mode == "axis_description"
    tex = generate_koordinatensystem_latex(cfg)
    assert "axis description cs:" in tex
    assert "ticklabel* cs:1" not in tex


@pytest.mark.parametrize("bad_mode", ["legacy_unknown", "", None, 123, True])
def test_unknown_mode_falls_back_to_axis_description(bad_mode):
    cfg = CoordinateSystemConfig(axis_label_pos_mode=bad_mode)
    assert cfg.axis_label_pos_mode == "axis_description"


def test_unknown_anchor_falls_back_to_defaults():
    cfg = CoordinateSystemConfig(xlabel_anchor="invalid", ylabel_anchor=None)
    assert cfg.xlabel_anchor == "west"
    assert cfg.ylabel_anchor == "south"


@pytest.mark.parametrize("bad_shift", ["abc", None, True, False, float("nan"), float("inf"), float("-inf"), 10**400])
def test_invalid_shift_falls_back_to_zero(bad_shift):
    cfg = CoordinateSystemConfig(
        xlabel_xshift=bad_shift,
        xlabel_yshift=bad_shift,
        ylabel_xshift=bad_shift,
        ylabel_yshift=bad_shift,
    )
    assert cfg.xlabel_xshift == 0.0
    assert cfg.xlabel_yshift == 0.0
    assert cfg.ylabel_xshift == 0.0
    assert cfg.ylabel_yshift == 0.0


@pytest.mark.parametrize("bad_sep", [None, True, False, float("nan"), float("inf"), "abc", 10**400])
def test_invalid_background_sep_falls_back_to_default(bad_sep):
    cfg = CoordinateSystemConfig(xlabel_background_sep=bad_sep, ylabel_background_sep=bad_sep)
    assert cfg.xlabel_background_sep == 1.5
    assert cfg.ylabel_background_sep == 1.5


def test_format_pt_non_finite_and_no_exponential_notation():
    assert _format_pt(float("nan")) == "0"
    assert _format_pt(float("inf")) == "0"
    assert _format_pt(float("-inf")) == "0"
    assert _format_pt(1e-5) == "0"
    assert _format_pt(1e6) == "500"
    assert _format_pt(-1e6) == "-500"
    assert _format_pt(1.5) == "1.5"
    assert _format_pt(2.0) == "2"

    cfg = CoordinateSystemConfig(
        axis_label_pos_mode="axis_end",
        xlabel_xshift=1e-5,
        xlabel_yshift=1e6,
    )
    tex = generate_koordinatensystem_latex(cfg)
    assert re.search(r"\d+[eE][+-]\d+", tex) is None
    assert "yshift=500pt" in tex
    assert "xshift=" not in tex


def test_decimal_comma_and_clamping():
    cfg = CoordinateSystemConfig(
        xlabel_xshift="1,5",
        xlabel_yshift=1000.0,
        ylabel_xshift=-1000.0,
        xlabel_background_sep="2,25",
    )
    assert cfg.xlabel_xshift == 1.5
    assert cfg.xlabel_yshift == 500.0
    assert cfg.ylabel_xshift == -500.0
    assert cfg.xlabel_background_sep == 2.25


def test_axis_end_output_format():
    cfg = CoordinateSystemConfig(
        axis_label_pos_mode="axis_end",
        xlabel_anchor="west",
        xlabel_xshift=0.0,
        xlabel_yshift=0.0,
        ylabel_anchor="south",
        ylabel_xshift=2.5,
        ylabel_yshift=0.0,
        xlabel_background=True,
        xlabel_background_sep=2.0,
    )
    tex = generate_koordinatensystem_latex(cfg)
    assert "xlabel style={at={(ticklabel* cs:1)}, anchor=west, fill=white, inner sep=2pt}" in tex
    assert "ylabel style={at={(ticklabel* cs:1)}, anchor=south, xshift=2.5pt}" in tex
    assert "xshift=0" not in tex
    assert "yshift=0" not in tex


def test_axis_end_position_keyword_anchor():
    cfg = CoordinateSystemConfig(
        axis_label_pos_mode="axis_end",
        xlabel_anchor="right",
        ylabel_anchor="above",
    )
    tex = generate_koordinatensystem_latex(cfg)
    assert "xlabel style={at={(ticklabel* cs:1)}, right}" in tex
    assert "ylabel style={at={(ticklabel* cs:1)}, above}" in tex


@pytest.mark.parametrize(
    "unsafe_style",
    [
        "",
        "   ",
        "anchor=west {",
        "anchor=west }",
        "anchor=west ]",
        "anchor=west ;",
        "font=\\",
        "font=abc \\",
        "anchor=west, % comment",
        "anchor=west, #1",
        "foo/.code={bar}",
        "foo/.code 2 args={#1#2}",
        "foo/.append code={bar}",
        "foo/.prefix code={bar}",
        "foo/.add code={bar}{baz}",
    ],
)
def test_custom_style_sanitizer_rejects_unsafe_inputs(unsafe_style):
    assert _sanitize_axis_label_custom_style(unsafe_style) == ""
    cfg = CoordinateSystemConfig(
        axis_label_pos_mode="custom",
        xlabel_custom_style=unsafe_style,
        ylabel_custom_style=unsafe_style,
    )
    tex = generate_koordinatensystem_latex(cfg)
    assert "xlabel style={at={(ticklabel* cs:1)}, anchor=west}" in tex
    assert "ylabel style={at={(ticklabel* cs:1)}, anchor=south}" in tex


def test_custom_style_valid_passthrough():
    cfg = CoordinateSystemConfig(
        axis_label_pos_mode="custom",
        xlabel_custom_style="at={(ticklabel* cs:1)}, anchor=west, xshift=3pt,",
        ylabel_custom_style="at={(ticklabel* cs:1)}, anchor=south, yshift=3pt",
    )
    tex = generate_koordinatensystem_latex(cfg)
    assert "xlabel style={at={(ticklabel* cs:1)}, anchor=west, xshift=3pt}" in tex
    assert "ylabel style={at={(ticklabel* cs:1)}, anchor=south, yshift=3pt}" in tex


def test_ai_handler_preserves_axis_label_fields():
    handler = Koord2DAiHandler()
    current = {
        "axis_label_pos_mode": "axis_end",
        "xlabel_anchor": "north east",
        "xlabel_xshift": 2.0,
        "xlabel_yshift": -1.5,
        "ylabel_anchor": "east",
        "ylabel_xshift": -2.0,
        "ylabel_yshift": 1.0,
        "xlabel_custom_style": "anchor=west",
        "ylabel_custom_style": "anchor=south",
    }
    generated = {
        "xmin": -2.0,
        "xmax": 4.0,
        "ymin": -1.0,
        "ymax": 5.0,
        "plots": [],
    }
    merged = handler.merge_config(generated, current)
    for k, v in current.items():
        assert merged[k] == v
