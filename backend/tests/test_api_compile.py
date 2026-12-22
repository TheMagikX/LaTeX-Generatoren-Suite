# SPDX-License-Identifier: AGPL-3.0-or-later

import base64
from types import SimpleNamespace
from unittest.mock import patch

from PIL import Image

SAMPLE_LATEX = r"\documentclass{article}\begin{document}Hi\end{document}"
FAKE_PDF = b"%PDF-1.4 mock"
FAKE_SVG = b"<svg></svg>"


def _fake_compile_ok():
    return SimpleNamespace(ok=True, pdf_bytes=FAKE_PDF, log="", compile_time_s=0.12)


def _fake_compile_fail(log="LaTeX Error"):
    return SimpleNamespace(ok=False, pdf_bytes=b"", log=log, compile_time_s=0.05)


def test_compile_rejects_empty_latex(api_client):
    res = api_client.post("/api/compile/", json={"latex": ""})
    assert res.status_code == 422


def test_compile_rejects_invalid_engine(api_client):
    res = api_client.post("/api/compile/", json={"latex": SAMPLE_LATEX, "engine": "invalid"})
    assert res.status_code == 400
    assert "Ungültige LaTeX-Engine" in res.json()["detail"]


def test_compile_failure_returns_ok_false(api_client):
    with patch("api.compile.compile_latex_to_pdf_bytes", return_value=_fake_compile_fail("Syntaxfehler")):
        res = api_client.post("/api/compile/", json={"latex": SAMPLE_LATEX, "engine": "pdflatex"})
    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is False
    assert data["log"] == "Syntaxfehler"
    assert data["engine"] == "pdflatex"
    assert data["compile_time"] == 0.05
    assert data["latex_size_bytes"] == len(SAMPLE_LATEX.encode("utf-8"))
    assert data["pdf_base64"] == ""


def test_compile_single_page_success_with_svg(api_client):
    img = Image.new("RGB", (4, 4), color="white")
    with (
        patch("api.compile.compile_latex_to_pdf_bytes", return_value=_fake_compile_ok()),
        patch("api.compile.pdf_bytes_to_first_image", return_value=(img, 0.03)),
        patch("api.compile.pil_to_png_bytes", return_value=b"PNGDATA"),
        patch("api.compile.is_svg_converter_available", return_value=True),
        patch("api.compile.pdf_to_svg_bytes", return_value=FAKE_SVG),
    ):
        res = api_client.post("/api/compile/", json={"latex": SAMPLE_LATEX, "dpi": 150})
    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is True
    assert data["engine"] == "xelatex"
    assert base64.b64decode(data["pdf_base64"]) == FAKE_PDF
    assert base64.b64decode(data["png_base64"]) == b"PNGDATA"
    assert base64.b64decode(data["svg_base64"]) == FAKE_SVG
    assert data["pdf_size_bytes"] == len(FAKE_PDF)
    assert data["png_size_bytes"] == len(b"PNGDATA")


def test_compile_single_page_svg_failure_falls_back(api_client):
    img = Image.new("RGB", (4, 4), color="white")
    with (
        patch("api.compile.compile_latex_to_pdf_bytes", return_value=_fake_compile_ok()),
        patch("api.compile.pdf_bytes_to_first_image", return_value=(img, 0.02)),
        patch("api.compile.pil_to_png_bytes", return_value=b"PNGDATA"),
        patch("api.compile.is_svg_converter_available", return_value=True),
        patch("api.compile.pdf_to_svg_bytes", side_effect=RuntimeError("svg boom")),
    ):
        res = api_client.post("/api/compile/", json={"latex": SAMPLE_LATEX})
    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is True
    assert data["svg_base64"] == ""
    assert data["png_base64"] != ""


def test_compile_all_pages_success_and_svg(api_client):
    img = Image.new("RGB", (4, 4), color="white")
    with (
        patch("api.compile.compile_latex_to_pdf_bytes", return_value=_fake_compile_ok()),
        patch("api.compile.pdf_bytes_to_all_images", return_value=([img, img], 0.04)),
        patch("api.compile.pil_to_png_bytes", side_effect=[b"PNG1", b"PNG2"]),
        patch("api.compile.is_svg_converter_available", return_value=True),
        patch("api.compile.pdf_to_all_svg_bytes", return_value=[b"<svg>1</svg>", b"<svg>2</svg>"]),
        patch("api.compile.pdf_bytes_to_separated_pdfs", return_value=[b"PDF1", b"PDF2"]),
    ):
        res = api_client.post("/api/compile/", json={"latex": SAMPLE_LATEX, "all_pages": True})
    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is True
    assert len(data["pages_png_base64"]) == 2
    assert len(data["pages_svg_base64"]) == 2
    assert len(data["pages_pdf_base64"]) == 2
    assert base64.b64decode(data["png_base64"]) == b"PNG1"
    assert base64.b64decode(data["svg_base64"]) == b"<svg>1</svg>"
    assert data["png_size_bytes"] == len(b"PNG1") + len(b"PNG2")


def test_compile_all_pages_fallbacks_on_svg_and_split_errors(api_client):
    img = Image.new("RGB", (4, 4), color="white")
    with (
        patch("api.compile.compile_latex_to_pdf_bytes", return_value=_fake_compile_ok()),
        patch("api.compile.pdf_bytes_to_all_images", return_value=([img], 0.01)),
        patch("api.compile.pil_to_png_bytes", return_value=b"PNG1"),
        patch("api.compile.is_svg_converter_available", return_value=True),
        patch("api.compile.pdf_to_all_svg_bytes", side_effect=RuntimeError("svg fail")),
        patch("api.compile.pdf_bytes_to_separated_pdfs", side_effect=RuntimeError("split fail")),
    ):
        res = api_client.post("/api/compile/", json={"latex": SAMPLE_LATEX, "all_pages": True})
    assert res.status_code == 200
    data = res.json()
    assert data["ok"] is True
    assert data["pages_svg_base64"] == []
    assert data["svg_base64"] == ""
    assert len(data["pages_pdf_base64"]) == 1
    assert base64.b64decode(data["pages_pdf_base64"][0]) == FAKE_PDF


def test_compile_image_conversion_error_returns_500(api_client):
    with (
        patch("api.compile.compile_latex_to_pdf_bytes", return_value=_fake_compile_ok()),
        patch("api.compile.pdf_bytes_to_first_image", side_effect=RuntimeError("poppler fail")),
    ):
        res = api_client.post("/api/compile/", json={"latex": SAMPLE_LATEX})
    assert res.status_code == 500
    assert "Bildkonvertierung" in res.json()["detail"]
