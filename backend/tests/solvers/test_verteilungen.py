# SPDX-License-Identifier: AGPL-3.0-or-later

import math

import pytest
from scipy.stats import binom, norm

from generators.verteilungen import (
    _MAX_BINOMIAL_BARS,
    compute_distribution,
    generate_verteilungen_latex,
)
from models.statistik import TitleConfig
from models.verteilungen import (
    AnnotationConfig,
    BinomialParams,
    DistributionType,
    FillPattern,
    HighlightConfig,
    HighlightMode,
    NormalOverlayOptions,
    NormalParams,
    OutputMode,
    TaskVisibilityConfig,
    VerteilungenAxisConfig,
    VerteilungenConfig,
    VerteilungenStyleConfig,
)


class TestBinomialMomentsAndProbabilities:
    def test_moments_and_interval_probability(self):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=20, p=0.4),
            highlight=HighlightConfig(mode=HighlightMode.INTERVAL, a=6, b=10),
        )
        res = compute_distribution(cfg)
        assert res.metrics.mu == pytest.approx(8.0)
        assert res.metrics.variance == pytest.approx(4.8)
        assert res.metrics.sigma == pytest.approx(math.sqrt(4.8))
        expected = float(binom.cdf(10, 20, 0.4) - binom.cdf(5, 20, 0.4))
        assert res.metrics.exact_probability == pytest.approx(expected, rel=1e-9)
        assert res.metrics.normal_probability is None
        assert res.metrics.laplace_ok is False
        assert sum(1 for b in res.bars if b.highlighted) == 5

    @pytest.mark.parametrize(
        "mode,a,b,expected_fn",
        [
            (HighlightMode.LEFT_TAIL, 7, 10, lambda: float(binom.cdf(7, 20, 0.4))),
            (HighlightMode.RIGHT_TAIL, 6, 12, lambda: float(binom.sf(11, 20, 0.4))),
            (
                HighlightMode.TWO_SIDED_OUTER,
                4,
                12,
                lambda: float(binom.cdf(4, 20, 0.4) + binom.sf(11, 20, 0.4)),
            ),
            (HighlightMode.SINGLE_VALUE, 8, 10, lambda: float(binom.pmf(8, 20, 0.4))),
            (HighlightMode.NONE, 6, 10, lambda: None),
        ],
    )
    def test_binomial_highlight_modes(self, mode, a, b, expected_fn):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=20, p=0.4),
            highlight=HighlightConfig(mode=mode, a=a, b=b),
        )
        res = compute_distribution(cfg)
        expected = expected_fn()
        if expected is None:
            assert res.metrics.exact_probability is None
        else:
            assert res.metrics.exact_probability == pytest.approx(expected, rel=1e-9)


class TestNormalMomentsAndHighlightModes:
    @pytest.mark.parametrize(
        "sigma_k,expected",
        [
            (1.0, float(norm.cdf(1) - norm.cdf(-1))),
            (2.0, float(norm.cdf(2) - norm.cdf(-2))),
            (3.0, float(norm.cdf(3) - norm.cdf(-3))),
        ],
    )
    def test_sigma_bands(self, sigma_k, expected):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.NORMAL,
            normal=NormalParams(mu=100.0, sigma=15.0),
            highlight=HighlightConfig(mode=HighlightMode.SIGMA_BAND, sigma_k=sigma_k),
        )
        res = compute_distribution(cfg)
        assert res.metrics.mu == pytest.approx(100.0)
        assert res.metrics.sigma == pytest.approx(15.0)
        assert res.metrics.variance == pytest.approx(225.0)
        assert res.metrics.laplace_ok is None
        assert res.metrics.normal_probability == pytest.approx(expected, rel=1e-9)

    def test_all_normal_modes(self):
        base = dict(distribution_type=DistributionType.NORMAL, normal=NormalParams(mu=0.0, sigma=1.0))

        assert compute_distribution(
            VerteilungenConfig(**base, highlight=HighlightConfig(mode=HighlightMode.NONE))
        ).metrics.normal_probability is None

        assert compute_distribution(
            VerteilungenConfig(**base, highlight=HighlightConfig(mode=HighlightMode.INTERVAL, a=-1.0, b=1.0))
        ).metrics.normal_probability == pytest.approx(float(norm.cdf(1.0) - norm.cdf(-1.0)), rel=1e-9)

        assert compute_distribution(
            VerteilungenConfig(**base, highlight=HighlightConfig(mode=HighlightMode.LEFT_TAIL, a=1.645))
        ).metrics.normal_probability == pytest.approx(float(norm.cdf(1.645)), rel=1e-9)

        assert compute_distribution(
            VerteilungenConfig(**base, highlight=HighlightConfig(mode=HighlightMode.RIGHT_TAIL, b=1.96))
        ).metrics.normal_probability == pytest.approx(float(norm.sf(1.96)), rel=1e-9)

        assert compute_distribution(
            VerteilungenConfig(**base, highlight=HighlightConfig(mode=HighlightMode.TWO_SIDED_OUTER, a=-1.96, b=1.96))
        ).metrics.normal_probability == pytest.approx(0.05, abs=1e-4)

        single = compute_distribution(
            VerteilungenConfig(**base, highlight=HighlightConfig(mode=HighlightMode.SINGLE_VALUE, a=0.5))
        )
        assert single.metrics.normal_probability == 0.0
        assert any(w.code == "continuous_single_value" for w in single.metrics.warnings)


class TestContinuityCorrection:
    @pytest.mark.parametrize(
        "mode,a,b,expected_no_cc,expected_cc",
        [
            (
                HighlightMode.INTERVAL, 20, 30,
                float(norm.cdf(30, 25, math.sqrt(12.5)) - norm.cdf(20, 25, math.sqrt(12.5))),
                float(norm.cdf(30.5, 25, math.sqrt(12.5)) - norm.cdf(19.5, 25, math.sqrt(12.5))),
            ),
            (
                HighlightMode.LEFT_TAIL, 22, 30,
                float(norm.cdf(22, 25, math.sqrt(12.5))),
                float(norm.cdf(22.5, 25, math.sqrt(12.5))),
            ),
            (
                HighlightMode.RIGHT_TAIL, 20, 28,
                float(norm.sf(28, 25, math.sqrt(12.5))),
                float(norm.sf(27.5, 25, math.sqrt(12.5))),
            ),
            (
                HighlightMode.TWO_SIDED_OUTER, 18, 32,
                float(norm.cdf(18, 25, math.sqrt(12.5)) + norm.sf(32, 25, math.sqrt(12.5))),
                float(norm.cdf(18.5, 25, math.sqrt(12.5)) + norm.sf(31.5, 25, math.sqrt(12.5))),
            ),
            (
                HighlightMode.SINGLE_VALUE, 25, 25,
                0.0,
                float(norm.cdf(25.5, 25, math.sqrt(12.5)) - norm.cdf(24.5, 25, math.sqrt(12.5))),
            ),
        ],
    )
    def test_continuity_correction_delta(self, mode, a, b, expected_no_cc, expected_cc):
        cfg_no_cc = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=50, p=0.5),
            normal_overlay=NormalOverlayOptions(enabled=True),
            highlight=HighlightConfig(mode=mode, a=a, b=b, continuity_correction=False),
        )
        cfg_cc = cfg_no_cc.model_copy(
            update={"highlight": cfg_no_cc.highlight.model_copy(update={"continuity_correction": True})}
        )

        res_no = compute_distribution(cfg_no_cc)
        res_cc = compute_distribution(cfg_cc)
        assert res_no.metrics.normal_probability == pytest.approx(expected_no_cc, rel=1e-9)
        assert res_cc.metrics.normal_probability == pytest.approx(expected_cc, rel=1e-9)
        assert res_no.metrics.continuity_correction_applied is False
        assert res_cc.metrics.continuity_correction_applied is True
        assert res_cc.metrics.normal_probability != pytest.approx(res_no.metrics.normal_probability)


class TestLaplaceAndEdgeCases:
    def test_laplace_boundary_strict_gt_3(self):
        # n=36, p=0.5 -> sigma = sqrt(9) = 3.0 -> NOT strictly > 3
        cfg_eq = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=36, p=0.5),
            normal_overlay=NormalOverlayOptions(enabled=True),
        )
        res_eq = compute_distribution(cfg_eq)
        assert res_eq.metrics.sigma == pytest.approx(3.0)
        assert res_eq.metrics.laplace_ok is False
        assert any(w.code == "laplace_not_met" for w in res_eq.metrics.warnings)

        # Ensure Laplace warning NEVER leaks into exported LaTeX/TikZ
        latex = generate_verteilungen_latex(cfg_eq, precomputed=res_eq)
        assert "Laplace" not in latex
        assert "σ ≤ 3" not in latex
        assert "ungenau" not in latex

        # n=37, p=0.5 -> sigma = sqrt(9.25) > 3 -> OK
        cfg_gt = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=37, p=0.5),
            normal_overlay=NormalOverlayOptions(enabled=True),
        )
        res_gt = compute_distribution(cfg_gt)
        assert res_gt.metrics.laplace_ok is True
        assert not any(w.code == "laplace_not_met" for w in res_gt.metrics.warnings)

    @pytest.mark.parametrize("p_val", [0.0, 1.0])
    def test_degenerate_binomial_with_overlay(self, p_val):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=20, p=p_val),
            normal_overlay=NormalOverlayOptions(enabled=True),
        )
        res = compute_distribution(cfg)
        assert res.metrics.sigma == 0.0
        assert res.normal_curve_active is False
        assert any(w.code == "degenerate_normal_overlay" for w in res.metrics.warnings)
        latex = generate_verteilungen_latex(cfg, precomputed=res)
        assert r"\begin{axis}" in latex

    def test_large_n_auto_windowing(self):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=1000, p=0.3),
            normal_overlay=NormalOverlayOptions(enabled=True),
            highlight=HighlightConfig(mode=HighlightMode.INTERVAL, a=280, b=320),
        )
        res = compute_distribution(cfg)
        assert res.bars_grouped is False
        assert len(res.bars) <= _MAX_BINOMIAL_BARS
        assert res.x_min < 260
        assert res.x_max > 340

    def test_bar_grouping_preserves_area_sum(self):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=1000, p=0.3),
            x_axis=VerteilungenAxisConfig(min=0, max=1000),
        )
        res = compute_distribution(cfg)
        assert res.bars_grouped is True
        assert len(res.bars) <= _MAX_BINOMIAL_BARS
        assert any(w.code == "bars_grouped" for w in res.metrics.warnings)
        total_area = sum(b.height * res.bar_group_size for b in res.bars)
        assert total_area == pytest.approx(1.0, abs=1e-4)

    def test_inverted_interval_and_overlapping_tails(self):
        inv = compute_distribution(
            VerteilungenConfig(
                distribution_type=DistributionType.BINOMIAL,
                binomial=BinomialParams(n=20, p=0.4),
                highlight=HighlightConfig(mode=HighlightMode.INTERVAL, a=12, b=6),
            )
        )
        assert inv.metrics.exact_probability == 0.0
        assert any(w.code == "inverted_interval" for w in inv.metrics.warnings)

        ov = compute_distribution(
            VerteilungenConfig(
                distribution_type=DistributionType.BINOMIAL,
                binomial=BinomialParams(n=20, p=0.4),
                highlight=HighlightConfig(mode=HighlightMode.TWO_SIDED_OUTER, a=10, b=10),
            )
        )
        assert ov.metrics.exact_probability == 1.0
        assert any(w.code == "overlapping_tails" for w in ov.metrics.warnings)

    def test_german_comma_formatting_and_no_icomma_needed(self):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=20, p=0.4),
            highlight=HighlightConfig(mode=HighlightMode.INTERVAL, a=6, b=10, show_probability_label=True),
        )
        latex = generate_verteilungen_latex(cfg)
        assert "/pgf/number format/fixed" in latex
        assert "/pgf/number format/precision=6" in latex
        assert "/pgf/number format/use comma" in latex
        assert "/pgf/number format/1000 sep={}" in latex
        assert "{,}" in latex
        assert r"\usepackage{icomma}" not in latex
        assert "bar shift=0pt" in latex
        assert "densely dashed" not in latex
        assert "axis on top=true" not in latex
        assert "set layers=verteilungen" in latex
        assert "fill opacity=0.20" in latex
        assert "fill opacity=0.55" in latex


class TestTaskModeAndSanitization:
    def test_task_mode_hides_solution_overlays(self):
        cfg_sol = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            output_mode=OutputMode.SOLUTION,
            binomial=BinomialParams(n=15, p=0.4),
            highlight=HighlightConfig(
                mode=HighlightMode.TWO_SIDED_OUTER,
                a=3,
                b=9,
                fill_pattern=FillPattern.NORTH_EAST,
                show_probability_label=True,
                show_alpha_label=True,
                alpha_label_text=r"\alpha",
            ),
            annotations=AnnotationConfig(show_bar_values=True, show_mu_line=True),
        )
        cfg_task = cfg_sol.model_copy(
            update={
                "output_mode": OutputMode.TASK,
                "task_visibility": TaskVisibilityConfig(
                    hide_highlight=True,
                    hide_values=True,
                    hide_critical_labels=True,
                    hide_mu_sigma=True,
                ),
            }
        )
        tex_sol = generate_verteilungen_latex(cfg_sol)
        tex_task = generate_verteilungen_latex(cfg_task)

        assert "north east lines" in tex_sol
        assert r"\approx" in tex_sol
        assert r"\alpha" in tex_sol
        assert r"\mu =" in tex_sol

        assert "north east lines" not in tex_task
        assert r"\approx" not in tex_task
        assert r"\alpha" not in tex_task
        assert r"\mu =" not in tex_task
        assert "ybar" in tex_task  # base bars remain visible

    def test_sanitization_blocks_tex_injections(self):
        cfg = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=20, p=0.5),
            highlight=HighlightConfig(
                mode=HighlightMode.TWO_SIDED_OUTER,
                a=6,
                b=14,
                show_alpha_label=True,
                alpha_label_text=r"\write18{id}",
                color="red];\\input{/etc/passwd}",
            ),
            title_opts=TitleConfig(show=True, text=r"\input{/etc/passwd}"),
            x_axis=VerteilungenAxisConfig(
                label=r"\def\evil{1}",
                tick_mode="Manuell",
                tick_list="0,2];\\write18{whoami}",
            ),
            style=VerteilungenStyleConfig(bar_color="blue!50;\\write18{x}"),
        )
        latex = generate_verteilungen_latex(cfg)
        assert r"\write18" not in latex
        assert r"\input{/etc/passwd}" not in latex
        assert r"\def\evil" not in latex
        assert "\n    title={" not in latex
        assert "xtick={0,2]" not in latex

    def test_axis_show_label_toggle(self):
        cfg_hidden = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=20, p=0.4),
            x_axis=VerteilungenAxisConfig(show_label=False, label="Treffer"),
            y_axis=VerteilungenAxisConfig(show_label=False, label="Wahrsch."),
        )
        tex_hidden = generate_verteilungen_latex(cfg_hidden)
        assert "xlabel=" not in tex_hidden
        assert "ylabel=" not in tex_hidden

        cfg_mixed = VerteilungenConfig(
            distribution_type=DistributionType.BINOMIAL,
            binomial=BinomialParams(n=20, p=0.4),
            x_axis=VerteilungenAxisConfig(show_label=True, label="Treffer"),
            y_axis=VerteilungenAxisConfig(show_label=False, label="Wahrsch."),
        )
        tex_mixed = generate_verteilungen_latex(cfg_mixed)
        assert "xlabel={Treffer}" in tex_mixed
        assert "ylabel=" not in tex_mixed
