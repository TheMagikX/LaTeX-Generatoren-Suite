# SPDX-License-Identifier: AGPL-3.0-or-later

from dataclasses import dataclass, field
import math
from typing import Optional

import numpy as np
from scipy.stats import binom, norm

from models.verteilungen import (
    DistributionType,
    HighlightMode,
    VerteilungenConfig,
    VerteilungenMetrics,
    VerteilungenWarning,
)

_MAX_BINOMIAL_BARS = 250
_DEFAULT_SIGMA_WINDOW = 4.0
_SMALL_N_FULL_RANGE = 25
_MAX_AUTO_TICKS = 20


@dataclass(frozen=True)
class BarPoint:
    x: float
    height: float
    highlighted: bool
    exact_k: Optional[int]
    prob_sum: float


@dataclass(frozen=True)
class CurvePoint:
    x: float
    y: float


@dataclass(frozen=True)
class HighlightRegion:
    x_start: float
    x_end: float
    curve_points: list[CurvePoint]


@dataclass(frozen=True)
class BoundaryLine:
    x: float
    label_tex: str
    kind: str  # "lower" | "upper" | "single" | "sigma_lower" | "sigma_upper"


@dataclass
class ComputedDistribution:
    bars: list[BarPoint]
    normal_curve: list[CurvePoint]
    highlight_regions: list[HighlightRegion]
    boundary_lines: list[BoundaryLine]
    x_min: float
    x_max: float
    y_min: float
    y_max: float
    x_step: float
    y_step: float
    bars_grouped: bool
    bar_group_size: int
    normal_curve_active: bool
    bounds_label_tex: str
    single_value_x: Optional[float]
    metrics: VerteilungenMetrics
    k_bounds: dict[str, Optional[int]] = field(default_factory=dict)


def _round_clean(val: float, decimals: int = 10) -> float:
    if not math.isfinite(val):
        return 0.0
    rounded = round(val, decimals)
    return 0.0 if abs(rounded) < 1e-12 else rounded


def _fmt_de_plain(val: float, decimals: int = 2, strip_trailing: bool = True) -> str:
    if abs(val) < 1e-12:
        val = 0.0
    s = f"{val:.{decimals}f}"
    if strip_trailing and "." in s:
        s = s.rstrip("0").rstrip(".")
    return s.replace(".", ",")


def _fmt_de_tex(val: float, decimals: int = 2, strip_trailing: bool = True) -> str:
    return _fmt_de_plain(val, decimals=decimals, strip_trailing=strip_trailing).replace(",", "{,}")


def nice_step(span: float, target_ticks: int = 8, integer_only: bool = False) -> float:
    """Calculate a human-friendly tick spacing for the given axis span."""
    if not math.isfinite(span) or span <= 0.0:
        return 1.0
    raw = span / max(target_ticks, 1)
    if integer_only:
        if raw <= 1.0:
            return 1.0
        exp = math.floor(math.log10(raw))
        base = 10.0 ** exp
        frac = raw / base
        if frac <= 1.0:
            mult = 1.0
        elif frac <= 2.0:
            mult = 2.0
        elif frac <= 2.5 and base >= 10.0:
            mult = 2.5
        elif frac <= 5.0:
            mult = 5.0
        else:
            mult = 10.0
        return float(max(1, int(round(mult * base))))

    exp = math.floor(math.log10(raw))
    base = 10.0 ** exp
    frac = raw / base
    if frac <= 1.0:
        mult = 1.0
    elif frac <= 2.0:
        mult = 2.0
    elif frac <= 2.5:
        mult = 2.5
    elif frac <= 5.0:
        mult = 5.0
    else:
        mult = 10.0
    return _round_clean(mult * base, decimals=max(0, -exp + 2))


def _clamp_prob(val: float) -> float:
    if not math.isfinite(val):
        return 0.0
    return float(max(0.0, min(1.0, val)))


def _is_k_highlighted(
    k: int,
    mode: HighlightMode,
    lo_int: Optional[int],
    hi_int: Optional[int],
    single_k: Optional[int],
) -> bool:
    if mode == HighlightMode.NONE:
        return False
    if mode == HighlightMode.INTERVAL or mode == HighlightMode.SIGMA_BAND:
        if lo_int is None or hi_int is None or lo_int > hi_int:
            return False
        return lo_int <= k <= hi_int
    if mode == HighlightMode.LEFT_TAIL:
        return lo_int is not None and k <= lo_int
    if mode == HighlightMode.RIGHT_TAIL:
        return hi_int is not None and k >= hi_int
    if mode == HighlightMode.TWO_SIDED_OUTER:
        hit_left = lo_int is not None and k <= lo_int
        hit_right = hi_int is not None and k >= hi_int
        return hit_left or hit_right
    if mode == HighlightMode.SINGLE_VALUE:
        return single_k is not None and k == single_k
    return False


def _resolve_x_window(
    config: VerteilungenConfig,
    mu: float,
    sigma: float,
    warnings: list[VerteilungenWarning],
) -> tuple[float, float]:
    is_binom = config.distribution_type == DistributionType.BINOMIAL
    n = config.binomial.n

    if is_binom:
        if n <= _SMALL_N_FULL_RANGE:
            auto_min = -0.5
            auto_max = n + 0.5
        elif sigma == 0.0:
            center = round(mu)
            k_min = max(0, center - 2)
            k_max = min(n, center + 2)
            auto_min = k_min - 0.5
            auto_max = k_max + 0.5
        else:
            k_min = max(0, math.floor(mu - _DEFAULT_SIGMA_WINDOW * sigma))
            k_max = min(n, math.ceil(mu + _DEFAULT_SIGMA_WINDOW * sigma))
            auto_min = k_min - 0.5
            auto_max = k_max + 0.5
    else:
        auto_min = _round_clean(mu - _DEFAULT_SIGMA_WINDOW * sigma, decimals=6)
        auto_max = _round_clean(mu + _DEFAULT_SIGMA_WINDOW * sigma, decimals=6)

    x_min = config.x_axis.min if config.x_axis.min is not None else auto_min
    x_max = config.x_axis.max if config.x_axis.max is not None else auto_max

    if x_min > x_max:
        x_min, x_max = x_max, x_min
        warnings.append(
            VerteilungenWarning(
                code="swapped_x_bounds",
                severity="info",
                message="X-Minimum war größer als X-Maximum; die Grenzen wurden getauscht.",
            )
        )
    elif math.isclose(x_min, x_max):
        pad = 1.0 if is_binom or sigma == 0.0 else max(sigma, 1.0)
        x_min -= pad
        x_max += pad
        warnings.append(
            VerteilungenWarning(
                code="expanded_x_bounds",
                severity="info",
                message="X-Minimum und X-Maximum waren gleich; der Ausschnitt wurde automatisch erweitert.",
            )
        )

    return float(x_min), float(x_max)


def _compute_highlight_intervals(
    config: VerteilungenConfig,
    mu: float,
    sigma: float,
    warnings: list[VerteilungenWarning],
) -> tuple[
    Optional[float],
    Optional[float],
    list[tuple[float, float]],
    list[BoundaryLine],
    dict[str, Optional[int]],
    Optional[float],
    str,
    str,
    bool,
]:
    """Compute discrete/continuous highlight bounds, regions, boundary lines, and labels."""
    hl = config.highlight
    mode = hl.mode
    is_binom = config.distribution_type == DistributionType.BINOMIAL
    cc_requested = bool(is_binom and hl.continuity_correction)

    lo_int: Optional[int] = None
    hi_int: Optional[int] = None
    single_k: Optional[int] = None
    raw_regions: list[tuple[float, float]] = []
    boundary_lines: list[BoundaryLine] = []
    single_value_x: Optional[float] = None
    label_plain = ""
    label_tex = ""
    cc_applied = False

    if mode == HighlightMode.NONE:
        return None, None, [], [], {"lo": None, "hi": None, "single": None}, None, "", "", False

    if mode == HighlightMode.INTERVAL:
        a, b = float(hl.a), float(hl.b)
        if a > b:
            warnings.append(
                VerteilungenWarning(
                    code="inverted_interval",
                    severity="warning",
                    message="Das Intervall ist invertiert (a > b); die Wahrscheinlichkeit ist 0.",
                )
            )
            if is_binom:
                label_plain = f"{_fmt_de_plain(a)} ≤ X ≤ {_fmt_de_plain(b)}"
                label_tex = rf"{_fmt_de_tex(a)} \le X \le {_fmt_de_tex(b)}"
            else:
                label_plain = f"{_fmt_de_plain(a)} ≤ X ≤ {_fmt_de_plain(b)}"
                label_tex = rf"{_fmt_de_tex(a)} \le X \le {_fmt_de_tex(b)}"
            return (
                a, b, [], [],
                {"lo": None, "hi": None, "single": None},
                None, label_plain, label_tex, False,
            )

        if is_binom:
            lo_int = int(math.ceil(a))
            hi_int = int(math.floor(b))
            label_plain = f"{lo_int} ≤ X ≤ {hi_int}"
            label_tex = rf"{lo_int} \le X \le {hi_int}"
            if lo_int <= hi_int:
                if cc_requested:
                    cc_applied = True
                    r_lo, r_hi = lo_int - 0.5, hi_int + 0.5
                else:
                    r_lo, r_hi = float(a), float(b)
                if r_lo < r_hi:
                    raw_regions.append((r_lo, r_hi))
                boundary_lines.append(BoundaryLine(x=r_lo, label_tex=_fmt_de_tex(lo_int if not cc_applied else r_lo), kind="lower"))
                boundary_lines.append(BoundaryLine(x=r_hi, label_tex=_fmt_de_tex(hi_int if not cc_applied else r_hi), kind="upper"))
            else:
                warnings.append(
                    VerteilungenWarning(
                        code="empty_discrete_interval",
                        severity="info",
                        message="Im angegebenen Intervall liegt keine ganze Zahl k.",
                    )
                )
        else:
            label_plain = f"{_fmt_de_plain(a)} ≤ X ≤ {_fmt_de_plain(b)}"
            label_tex = rf"{_fmt_de_tex(a)} \le X \le {_fmt_de_tex(b)}"
            if a < b:
                raw_regions.append((a, b))
            boundary_lines.append(BoundaryLine(x=a, label_tex=_fmt_de_tex(a), kind="lower"))
            if not math.isclose(a, b):
                boundary_lines.append(BoundaryLine(x=b, label_tex=_fmt_de_tex(b), kind="upper"))

    elif mode == HighlightMode.LEFT_TAIL:
        a = float(hl.a)
        if is_binom:
            lo_int = int(math.floor(a))
            label_plain = f"X ≤ {lo_int}"
            label_tex = rf"X \le {lo_int}"
            if cc_requested:
                cc_applied = True
                r_hi = lo_int + 0.5
            else:
                r_hi = float(a)
            raw_regions.append((-math.inf, r_hi))
            boundary_lines.append(BoundaryLine(x=r_hi, label_tex=_fmt_de_tex(lo_int if not cc_applied else r_hi), kind="upper"))
        else:
            label_plain = f"X ≤ {_fmt_de_plain(a)}"
            label_tex = rf"X \le {_fmt_de_tex(a)}"
            raw_regions.append((-math.inf, a))
            boundary_lines.append(BoundaryLine(x=a, label_tex=_fmt_de_tex(a), kind="upper"))

    elif mode == HighlightMode.RIGHT_TAIL:
        b = float(hl.b)
        if is_binom:
            hi_int = int(math.ceil(b))
            label_plain = f"X ≥ {hi_int}"
            label_tex = rf"X \ge {hi_int}"
            if cc_requested:
                cc_applied = True
                r_lo = hi_int - 0.5
            else:
                r_lo = float(b)
            raw_regions.append((r_lo, math.inf))
            boundary_lines.append(BoundaryLine(x=r_lo, label_tex=_fmt_de_tex(hi_int if not cc_applied else r_lo), kind="lower"))
        else:
            label_plain = f"X ≥ {_fmt_de_plain(b)}"
            label_tex = rf"X \ge {_fmt_de_tex(b)}"
            raw_regions.append((b, math.inf))
            boundary_lines.append(BoundaryLine(x=b, label_tex=_fmt_de_tex(b), kind="lower"))

    elif mode == HighlightMode.TWO_SIDED_OUTER:
        a, b = float(hl.a), float(hl.b)
        if is_binom:
            lo_int = int(math.floor(a))
            hi_int = int(math.ceil(b))
            label_plain = f"X ≤ {lo_int} oder X ≥ {hi_int}"
            label_tex = rf"X \le {lo_int} \;\text{{oder}}\; X \ge {hi_int}"
            if cc_requested:
                cc_applied = True
                r_lo, r_hi = lo_int + 0.5, hi_int - 0.5
            else:
                r_lo, r_hi = float(a), float(b)
            if lo_int >= hi_int or r_lo >= r_hi:
                warnings.append(
                    VerteilungenWarning(
                        code="overlapping_tails",
                        severity="warning",
                        message="Die beiden äußeren Bereiche überlappen sich (Gesamtwahrscheinlichkeit = 1).",
                    )
                )
                raw_regions.append((-math.inf, math.inf))
            else:
                raw_regions.append((-math.inf, r_lo))
                raw_regions.append((r_hi, math.inf))
            boundary_lines.append(BoundaryLine(x=r_lo, label_tex=_fmt_de_tex(lo_int if not cc_applied else r_lo), kind="lower"))
            if not math.isclose(r_lo, r_hi):
                boundary_lines.append(BoundaryLine(x=r_hi, label_tex=_fmt_de_tex(hi_int if not cc_applied else r_hi), kind="upper"))
        else:
            label_plain = f"X ≤ {_fmt_de_plain(a)} oder X ≥ {_fmt_de_plain(b)}"
            label_tex = rf"X \le {_fmt_de_tex(a)} \;\text{{oder}}\; X \ge {_fmt_de_tex(b)}"
            if a >= b:
                warnings.append(
                    VerteilungenWarning(
                        code="overlapping_tails",
                        severity="warning",
                        message="Die beiden äußeren Bereiche überlappen sich (a ≥ b; Gesamtwahrscheinlichkeit = 1).",
                    )
                )
                raw_regions.append((-math.inf, math.inf))
            else:
                raw_regions.append((-math.inf, a))
                raw_regions.append((b, math.inf))
            boundary_lines.append(BoundaryLine(x=a, label_tex=_fmt_de_tex(a), kind="lower"))
            if not math.isclose(a, b):
                boundary_lines.append(BoundaryLine(x=b, label_tex=_fmt_de_tex(b), kind="upper"))

    elif mode == HighlightMode.SIGMA_BAND:
        k_sig = float(hl.sigma_k)
        k_plain = _fmt_de_plain(k_sig, decimals=2)
        k_tex = _fmt_de_tex(k_sig, decimals=2)
        low = mu - k_sig * sigma
        high = mu + k_sig * sigma
        if is_binom:
            lo_int = int(math.ceil(low))
            hi_int = int(math.floor(high))
            label_plain = f"μ - {k_plain}σ ≤ X ≤ μ + {k_plain}σ"
            label_tex = rf"\mu - {k_tex}\sigma \le X \le \mu + {k_tex}\sigma"
            if lo_int <= hi_int:
                if cc_requested:
                    cc_applied = True
                    r_lo, r_hi = lo_int - 0.5, hi_int + 0.5
                else:
                    r_lo, r_hi = low, high
                if r_lo < r_hi:
                    raw_regions.append((r_lo, r_hi))
                boundary_lines.append(BoundaryLine(x=r_lo, label_tex=rf"\mu - {k_tex}\sigma", kind="sigma_lower"))
                boundary_lines.append(BoundaryLine(x=r_hi, label_tex=rf"\mu + {k_tex}\sigma", kind="sigma_upper"))
        else:
            label_plain = f"μ - {k_plain}σ ≤ X ≤ μ + {k_plain}σ"
            label_tex = rf"\mu - {k_tex}\sigma \le X \le \mu + {k_tex}\sigma"
            if low < high:
                raw_regions.append((low, high))
            boundary_lines.append(BoundaryLine(x=low, label_tex=rf"\mu - {k_tex}\sigma", kind="sigma_lower"))
            if not math.isclose(low, high):
                boundary_lines.append(BoundaryLine(x=high, label_tex=rf"\mu + {k_tex}\sigma", kind="sigma_upper"))

    elif mode == HighlightMode.SINGLE_VALUE:
        if is_binom:
            single_k = int(round(hl.a))
            lo_int = single_k
            hi_int = single_k
            single_value_x = float(single_k)
            label_plain = f"X = {single_k}"
            label_tex = rf"X = {single_k}"
            if cc_requested:
                cc_applied = True
                raw_regions.append((single_k - 0.5, single_k + 0.5))
            boundary_lines.append(BoundaryLine(x=float(single_k), label_tex=str(single_k), kind="single"))
        else:
            val = float(hl.a)
            single_value_x = val
            label_plain = f"X = {_fmt_de_plain(val)}"
            label_tex = rf"X = {_fmt_de_tex(val)}"
            warnings.append(
                VerteilungenWarning(
                    code="continuous_single_value",
                    severity="info",
                    message="Bei einer stetigen Normalverteilung gilt stets P(X = k) = 0.",
                )
            )
            boundary_lines.append(BoundaryLine(x=val, label_tex=_fmt_de_tex(val), kind="single"))

    return (
        hl.a,
        hl.b,
        raw_regions,
        boundary_lines,
        {"lo": lo_int, "hi": hi_int, "single": single_k},
        single_value_x,
        label_plain,
        label_tex,
        cc_applied,
    )


def _compute_probabilities(
    config: VerteilungenConfig,
    mu: float,
    sigma: float,
    k_bounds: dict[str, Optional[int]],
    normal_available: bool,
) -> tuple[Optional[float], Optional[float]]:
    hl = config.highlight
    mode = hl.mode
    if mode == HighlightMode.NONE:
        return None, None

    is_binom = config.distribution_type == DistributionType.BINOMIAL
    cc = bool(is_binom and hl.continuity_correction)
    n = config.binomial.n
    p = config.binomial.p
    lo_int = k_bounds["lo"]
    hi_int = k_bounds["hi"]
    single_k = k_bounds["single"]

    exact_prob: Optional[float] = None
    normal_prob: Optional[float] = None

    if is_binom:
        if mode == HighlightMode.INTERVAL:
            if hl.a > hl.b or lo_int is None or hi_int is None or lo_int > hi_int:
                exact_prob = 0.0
            else:
                exact_prob = float(binom.cdf(hi_int, n, p) - binom.cdf(lo_int - 1, n, p))
        elif mode == HighlightMode.LEFT_TAIL:
            exact_prob = float(binom.cdf(lo_int, n, p)) if lo_int is not None else 0.0
        elif mode == HighlightMode.RIGHT_TAIL:
            exact_prob = float(binom.sf(hi_int - 1, n, p)) if hi_int is not None else 0.0
        elif mode == HighlightMode.TWO_SIDED_OUTER:
            if lo_int is not None and hi_int is not None and lo_int >= hi_int:
                exact_prob = 1.0
            else:
                left = float(binom.cdf(lo_int, n, p)) if lo_int is not None else 0.0
                right = float(binom.sf(hi_int - 1, n, p)) if hi_int is not None else 0.0
                exact_prob = left + right
        elif mode == HighlightMode.SIGMA_BAND:
            if lo_int is None or hi_int is None or lo_int > hi_int:
                exact_prob = 0.0
            else:
                exact_prob = float(binom.cdf(hi_int, n, p) - binom.cdf(lo_int - 1, n, p))
        elif mode == HighlightMode.SINGLE_VALUE:
            if single_k is not None and 0 <= single_k <= n:
                exact_prob = float(binom.pmf(single_k, n, p))
            else:
                exact_prob = 0.0
        exact_prob = _clamp_prob(exact_prob) if exact_prob is not None else None

    if normal_available and sigma > 0.0:
        if mode == HighlightMode.INTERVAL:
            if hl.a > hl.b:
                normal_prob = 0.0
            elif cc:
                if lo_int is None or hi_int is None or lo_int > hi_int:
                    normal_prob = 0.0
                else:
                    normal_prob = float(
                        norm.cdf(hi_int + 0.5, mu, sigma) - norm.cdf(lo_int - 0.5, mu, sigma)
                    )
            else:
                normal_prob = float(norm.cdf(hl.b, mu, sigma) - norm.cdf(hl.a, mu, sigma))
        elif mode == HighlightMode.LEFT_TAIL:
            upper = (lo_int + 0.5) if (cc and lo_int is not None) else hl.a
            normal_prob = float(norm.cdf(upper, mu, sigma))
        elif mode == HighlightMode.RIGHT_TAIL:
            lower = (hi_int - 0.5) if (cc and hi_int is not None) else hl.b
            normal_prob = float(norm.sf(lower, mu, sigma))
        elif mode == HighlightMode.TWO_SIDED_OUTER:
            if cc and lo_int is not None and hi_int is not None:
                c_lo, c_hi = lo_int + 0.5, hi_int - 0.5
                if c_lo >= c_hi:
                    normal_prob = 1.0
                else:
                    normal_prob = float(norm.cdf(c_lo, mu, sigma) + norm.sf(c_hi, mu, sigma))
            else:
                if hl.a >= hl.b:
                    normal_prob = 1.0
                else:
                    normal_prob = float(norm.cdf(hl.a, mu, sigma) + norm.sf(hl.b, mu, sigma))
        elif mode == HighlightMode.SIGMA_BAND:
            if cc and lo_int is not None and hi_int is not None:
                if lo_int > hi_int:
                    normal_prob = 0.0
                else:
                    normal_prob = float(
                        norm.cdf(hi_int + 0.5, mu, sigma) - norm.cdf(lo_int - 0.5, mu, sigma)
                    )
            else:
                k_sig = float(hl.sigma_k)
                normal_prob = float(
                    norm.cdf(mu + k_sig * sigma, mu, sigma)
                    - norm.cdf(mu - k_sig * sigma, mu, sigma)
                )
        elif mode == HighlightMode.SINGLE_VALUE:
            if cc and single_k is not None:
                normal_prob = float(
                    norm.cdf(single_k + 0.5, mu, sigma) - norm.cdf(single_k - 0.5, mu, sigma)
                )
            else:
                normal_prob = 0.0
        normal_prob = _clamp_prob(normal_prob) if normal_prob is not None else None

    return exact_prob, normal_prob


def compute_distribution(config: VerteilungenConfig) -> ComputedDistribution:
    """Compute moments, bars, normal curve, highlight regions, probabilities, and warnings."""
    warnings: list[VerteilungenWarning] = []
    is_binom = config.distribution_type == DistributionType.BINOMIAL

    if is_binom:
        n = config.binomial.n
        p = config.binomial.p
        mu = float(n * p)
        variance = float(n * p * (1.0 - p))
        sigma = float(math.sqrt(max(0.0, variance)))
        laplace_ok: Optional[bool] = bool(sigma > 3.0)
        normal_requested = bool(config.normal_overlay.enabled)
        if normal_requested and sigma == 0.0:
            normal_curve_active = False
            warnings.append(
                VerteilungenWarning(
                    code="degenerate_normal_overlay",
                    severity="warning",
                    message=(
                        "Normal-Näherung wurde übersprungen, da σ = 0 (entartete Binomialverteilung "
                        f"mit p = {_fmt_de_plain(p, decimals=4)})."
                    ),
                )
            )
        else:
            normal_curve_active = normal_requested

        if not laplace_ok and normal_requested:
            warnings.append(
                VerteilungenWarning(
                    code="laplace_not_met",
                    severity="warning",
                    message=(
                        f"Laplace-Bedingung nicht erfüllt (σ = {_fmt_de_plain(sigma, decimals=2, strip_trailing=False)} ≤ 3). "
                        f"Die Normalverteilung nähert B({n}; {_fmt_de_plain(p, decimals=4)}) hier nur ungenau an."
                    ),
                )
            )
    else:
        mu = float(config.normal.mu)
        sigma = float(config.normal.sigma)
        variance = float(sigma * sigma)
        laplace_ok = None
        normal_curve_active = True

    x_min, x_max = _resolve_x_window(config, mu, sigma, warnings)

    (
        _raw_a,
        _raw_b,
        raw_regions,
        boundary_lines,
        k_bounds,
        single_value_x,
        bounds_label_plain,
        bounds_label_tex,
        cc_applied,
    ) = _compute_highlight_intervals(config, mu, sigma, warnings)

    # Check whether finite highlight boundary lines lie outside the visible window
    if config.highlight.mode != HighlightMode.NONE and boundary_lines:
        outside = any(bl.x < x_min - 1e-9 or bl.x > x_max + 1e-9 for bl in boundary_lines)
        if outside:
            warnings.append(
                VerteilungenWarning(
                    code="highlight_outside_window",
                    severity="info",
                    message="Mindestens eine Markierungsgrenze liegt außerhalb des sichtbaren X-Bereichs.",
                )
            )

    # Binomial bars (with automatic grouping above _MAX_BINOMIAL_BARS)
    bars: list[BarPoint] = []
    bars_grouped = False
    bar_group_size = 1
    max_bar_h = 0.0

    if is_binom:
        n = config.binomial.n
        p = config.binomial.p
        k_start = max(0, int(math.ceil(x_min - 0.5)))
        k_end = min(n, int(math.floor(x_max + 0.5)))
        visible_count = max(0, k_end - k_start + 1)

        if visible_count > 0:
            if visible_count <= _MAX_BINOMIAL_BARS:
                ks = np.arange(k_start, k_end + 1)
                pmfs = binom.pmf(ks, n, p)
                for k_val, h_val in zip(ks, pmfs):
                    k_int = int(k_val)
                    h_float = float(h_val) if math.isfinite(h_val) else 0.0
                    bars.append(
                        BarPoint(
                            x=float(k_int),
                            height=h_float,
                            highlighted=_is_k_highlighted(
                                k_int,
                                config.highlight.mode,
                                k_bounds["lo"],
                                k_bounds["hi"],
                                k_bounds["single"],
                            ),
                            exact_k=k_int,
                            prob_sum=h_float,
                        )
                    )
                    if h_float > max_bar_h:
                        max_bar_h = h_float
            else:
                bars_grouped = True
                bar_group_size = int(math.ceil(visible_count / _MAX_BINOMIAL_BARS))
                g_start = k_start
                while g_start <= k_end:
                    g_end = min(k_end, g_start + bar_group_size - 1)
                    width = g_end - g_start + 1
                    prob_sum = float(binom.cdf(g_end, n, p) - binom.cdf(g_start - 1, n, p))
                    prob_sum = _clamp_prob(prob_sum)
                    density_h = prob_sum / bar_group_size
                    center_x = (g_start + g_end) / 2.0

                    if config.highlight.mode == HighlightMode.SINGLE_VALUE:
                        sk = k_bounds["single"]
                        is_hl = sk is not None and g_start <= sk <= g_end
                    elif config.highlight.mode == HighlightMode.NONE:
                        is_hl = False
                    else:
                        hl_count = sum(
                            1
                            for kk in range(g_start, g_end + 1)
                            if _is_k_highlighted(
                                kk,
                                config.highlight.mode,
                                k_bounds["lo"],
                                k_bounds["hi"],
                                k_bounds["single"],
                            )
                        )
                        is_hl = (hl_count / width) >= 0.5

                    bars.append(
                        BarPoint(
                            x=float(center_x),
                            height=float(density_h),
                            highlighted=is_hl,
                            exact_k=None,
                            prob_sum=prob_sum,
                        )
                    )
                    if density_h > max_bar_h:
                        max_bar_h = density_h
                    g_start += bar_group_size

                warnings.append(
                    VerteilungenWarning(
                        code="bars_grouped",
                        severity="info",
                        message=(
                            f"Wegen des großen X-Bereichs wurden jeweils {bar_group_size} benachbarte "
                            "Balken zu einem Dichtebalken zusammengefasst (Fläche bleibt erhalten)."
                        ),
                    )
                )

    # Normal curve sampling
    normal_curve: list[CurvePoint] = []
    max_curve_y = 0.0
    samples = config.normal_overlay.samples if is_binom else config.style.curve_samples
    if normal_curve_active and sigma > 0.0:
        xs = np.linspace(x_min, x_max, samples)
        ys = norm.pdf(xs, mu, sigma)
        for xv, yv in zip(xs, ys):
            yf = float(yv) if math.isfinite(yv) else 0.0
            normal_curve.append(CurvePoint(x=float(xv), y=yf))
            if yf > max_curve_y:
                max_curve_y = yf

    # Highlight regions for normal curve (used in NORMAL mode or binomial overlay area)
    highlight_regions: list[HighlightRegion] = []
    if normal_curve_active and sigma > 0.0 and raw_regions:
        region_samples = max(25, samples // 2)
        for r_start_raw, r_end_raw in raw_regions:
            r_start = max(x_min, r_start_raw)
            r_end = min(x_max, r_end_raw)
            if r_end <= r_start + 1e-12:
                continue
            r_xs = np.linspace(r_start, r_end, region_samples)
            r_ys = norm.pdf(r_xs, mu, sigma)
            pts = [
                CurvePoint(x=float(xv), y=float(yv) if math.isfinite(yv) else 0.0)
                for xv, yv in zip(r_xs, r_ys)
            ]
            highlight_regions.append(HighlightRegion(x_start=float(r_start), x_end=float(r_end), curve_points=pts))

    # Probabilities (exact for binomial; normal for NORMAL or active overlay)
    exact_prob, normal_prob = _compute_probabilities(
        config=config,
        mu=mu,
        sigma=sigma,
        k_bounds=k_bounds,
        normal_available=(not is_binom) or (normal_curve_active and sigma > 0.0),
    )

    # Bar value skip warning (if requested on too many bars / grouped bars)
    if is_binom and config.annotations.show_bar_values and (bars_grouped or len(bars) > 45):
        warnings.append(
            VerteilungenWarning(
                code="bar_values_skipped",
                severity="info",
                message="Balkenwerte wurden ausgeblendet, da mehr als 45 Balken sichtbar bzw. gruppiert sind.",
            )
        )

    # Y-axis range & tick steps
    y_min = max(0.0, float(config.y_axis.min)) if config.y_axis.min is not None else 0.0
    max_y = max(max_bar_h, max_curve_y)
    if max_y <= 0.0:
        max_y = 0.1
    headroom = 1.28 if (is_binom and config.annotations.show_bar_values and not bars_grouped and len(bars) <= 45) else 1.18
    raw_y_top = max(max_y * headroom, y_min + 1e-6)

    y_step = float(config.y_axis.step) if config.y_axis.step is not None else nice_step(raw_y_top - y_min, target_ticks=5)
    if config.y_axis.max is not None:
        y_max = float(config.y_axis.max)
        if y_max <= y_min:
            y_max = y_min + max(y_step, raw_y_top - y_min)
            warnings.append(
                VerteilungenWarning(
                    code="adjusted_y_max",
                    severity="info",
                    message="Y-Maximum war kleiner oder gleich Y-Minimum und wurde automatisch angepasst.",
                )
            )
    else:
        steps_needed = math.ceil((raw_y_top - y_min) / y_step)
        y_max = _round_clean(y_min + max(1, steps_needed) * y_step, decimals=8)

    # X-axis tick step
    x_span = x_max - x_min
    if config.x_axis.step is not None:
        x_step = float(config.x_axis.step)
    elif is_binom:
        x_step = nice_step(x_span, target_ticks=10, integer_only=True)
    else:
        x_step = nice_step(x_span, target_ticks=8, integer_only=False)

    # Protect against excessively dense automatic ticks
    if x_step > 0 and x_span / x_step > _MAX_AUTO_TICKS and config.x_axis.step is None:
        x_step = nice_step(x_span, target_ticks=8, integer_only=is_binom)

    metrics = VerteilungenMetrics(
        distribution_type=config.distribution_type,
        mu=_round_clean(mu, decimals=8),
        variance=_round_clean(variance, decimals=8),
        sigma=_round_clean(sigma, decimals=8),
        laplace_ok=laplace_ok,
        exact_probability=exact_prob,
        normal_probability=normal_prob,
        continuity_correction_applied=cc_applied,
        effective_bounds_label=bounds_label_plain,
        effective_x_min=_round_clean(x_min, decimals=6),
        effective_x_max=_round_clean(x_max, decimals=6),
        effective_y_max=_round_clean(y_max, decimals=6),
        bars_grouped=bars_grouped,
        bar_group_size=bar_group_size,
        warnings=warnings,
    )

    return ComputedDistribution(
        bars=bars,
        normal_curve=normal_curve,
        highlight_regions=highlight_regions,
        boundary_lines=boundary_lines,
        x_min=x_min,
        x_max=x_max,
        y_min=y_min,
        y_max=y_max,
        x_step=x_step,
        y_step=y_step,
        bars_grouped=bars_grouped,
        bar_group_size=bar_group_size,
        normal_curve_active=normal_curve_active,
        bounds_label_tex=bounds_label_tex,
        single_value_x=single_value_x,
        metrics=metrics,
        k_bounds=k_bounds,
    )
