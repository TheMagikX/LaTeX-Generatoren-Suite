# SPDX-License-Identifier: AGPL-3.0-or-later

import math

from models.optik import OptikConfig, OptikObject, LensConfig
from generators.optik import calculate_images


def test_optik_lens_formula_real_image():
    # f = 2, g = 6 -> 1/b = 1/2 - 1/6 = 2/6 = 1/3 -> b = 3
    # G = 2 -> Image height y = -G * (b/g) = -2 * (3/6) = -1.0 (inverted)
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[LensConfig(x=0.0, f=2.0, h=5.0)],
        objects=[OptikObject(x=-6.0, G=2.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 1
    img = images[0]
    assert math.isclose(img["g"], 6.0, abs_tol=1e-2)
    assert math.isclose(img["b"], 3.0, abs_tol=1e-2)
    assert img["virtual"] is False
    assert math.isclose(img["y"], -1.0, abs_tol=1e-2)


def test_optik_lens_formula_virtual_image():
    # f = 4, g = 2 -> 1/b = 1/4 - 1/2 = -1/4 -> b = -4 (virtual)
    # Magnification m = b/g or |b|/g
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[LensConfig(x=0.0, f=4.0, h=5.0)],
        objects=[OptikObject(x=-2.0, G=1.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 1
    img = images[0]
    assert math.isclose(img["b"], -4.0, abs_tol=1e-2)
    assert img["virtual"] is True
    assert math.isclose(abs(img["m"]), 2.0, abs_tol=1e-2)


def test_optik_multi_lens_object_at_focal_point_collimator_converging():
    """Objekt im Brennpunkt der 1. Linse -> Bild im Unendlichen -> 2. Sammellinse fokussiert in Brennebene."""
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[
            LensConfig(x=0.0, f=3.0, h=5.0),
            LensConfig(x=5.0, f=4.0, h=5.0),
        ],
        objects=[OptikObject(x=-3.0, G=2.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 2

    # Bild 1: Im Unendlichen
    img1 = images[0]
    assert math.isclose(img1["g"], 3.0, abs_tol=1e-4)
    assert not math.isfinite(img1["b"])
    assert not math.isfinite(img1["x"])
    assert not math.isfinite(img1["y"])

    # Bild 2: In Brennebene von Linse 2 (x = 5 + 4 = 9.0), y = -(G / f1) * f2 = -2/3 * 4 = -8/3
    img2 = images[1]
    assert math.isclose(img2["b"], 4.0, abs_tol=1e-4)
    assert math.isclose(img2["x"], 9.0, abs_tol=1e-4)
    assert math.isclose(img2["y"], -8.0 / 3.0, abs_tol=1e-4)
    assert img2["virtual"] is False
    assert math.isfinite(img2["x"])
    assert math.isfinite(img2["y"])


def test_optik_multi_lens_object_at_focal_point_collimator_diverging():
    """Objekt im Brennpunkt der 1. Linse -> Bild im Unendlichen -> 2. Zerstreuungslinse fokussiert virtuell."""
    cfg = OptikConfig(
        telescope_mode=False,
        lenses=[
            LensConfig(x=0.0, f=3.0, h=5.0),
            LensConfig(x=5.0, f=-4.0, h=5.0),
        ],
        objects=[OptikObject(x=-3.0, G=2.0, label="G")]
    )
    images = calculate_images(cfg)
    assert len(images) == 2

    img1 = images[0]
    assert not math.isfinite(img1["x"])

    img2 = images[1]
    assert math.isclose(img2["b"], -4.0, abs_tol=1e-4)
    assert math.isclose(img2["x"], 1.0, abs_tol=1e-4)
    assert math.isclose(img2["y"], 8.0 / 3.0, abs_tol=1e-4)
    assert img2["virtual"] is True
    assert math.isfinite(img2["x"])
    assert math.isfinite(img2["y"])


def test_optik_telescope_kepler_metrics():
    from generators.optik import calculate_telescope_metrics

    cfg = OptikConfig(
        telescope_mode=True,
        alpha=5.0,
        lenses=[
            LensConfig(x=0.0, f=8.0, h=6.0),
            LensConfig(x=10.0, f=2.0, h=3.5),
        ],
    )
    tm = calculate_telescope_metrics(cfg)
    assert tm["telescope_type"] == "kepler"
    assert tm["is_afocal"] is True
    assert math.isclose(tm["distance"], 10.0, abs_tol=1e-4)
    assert math.isclose(tm["magnification"], -4.0, abs_tol=1e-4)
    assert tm["alpha_out_deg"] < 0.0
    assert math.isclose(abs(tm["alpha_out_deg"]), math.degrees(math.atan(4.0 * math.tan(math.radians(5.0)))), abs_tol=1e-3)


def test_optik_telescope_galilei_metrics():
    from generators.optik import calculate_telescope_metrics

    cfg = OptikConfig(
        telescope_mode=True,
        alpha=5.0,
        lenses=[
            LensConfig(x=0.0, f=8.0, h=6.0),
            LensConfig(x=6.0, f=-2.0, h=3.5),
        ],
    )
    tm = calculate_telescope_metrics(cfg)
    assert tm["telescope_type"] == "galilei"
    assert tm["is_afocal"] is True
    assert math.isclose(tm["distance"], 6.0, abs_tol=1e-4)
    assert math.isclose(tm["magnification"], 4.0, abs_tol=1e-4)
    assert tm["alpha_out_deg"] > 0.0


def test_optik_telescope_central_ray_hits_l1_center():
    from generators.optik import generate_optik_latex

    cfg = OptikConfig(
        telescope_mode=True,
        alpha=3.0,
        show_annot_f=True,
        show_telescope_intermediate_image=True,
        show_telescope_angles=True,
        lenses=[
            LensConfig(x=0.0, f=8.0, h=6.0),
            LensConfig(x=10.0, f=2.0, h=3.5),
        ],
        axis_extra=2.5,
    )
    latex = generate_optik_latex(cfg, calculate_images(cfg))
    # Zentralstrahl (green!60!black) muss exakt durch (0,0) verlaufen
    assert "green!60!black" in latex
    assert "-- (0,0) --" in latex
    # Brennweiten-Annotationen müssen im Fernrohr-Modus erhalten bleiben
    assert "$f_1 = \\qty{8}{cm}$" in latex
    assert "$f_2 = \\qty{2}{cm}$" in latex
    # Zwischenbild und Winkelbögen
    assert "$B_1$" in latex
    assert "$\\alpha$" in latex
    assert "$\\alpha'$" in latex
