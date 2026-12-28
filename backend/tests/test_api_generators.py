# SPDX-License-Identifier: AGPL-3.0-or-later

from unittest.mock import patch

import pytest

# (endpoint, valid_payload, invalid_payload, expected_keys)
GENERATOR_ENDPOINTS = [
    (
        "/api/generators/statistik",
        {
            "type": "Boxplot",
            "datasets": [
                {
                    "name": "Rohdaten",
                    "data_mode": "Raw",
                    "raw_data": [1, 2, 3, 4, 5],
                },
                {
                    "name": "Parameter",
                    "data_mode": "Parameters",
                    "params": {"min": 1, "q1": 2, "median": 3, "q3": 4, "max": 5},
                },
            ],
        },
        {"type": "UngueltigerTyp"},
        ("latex", "results"),
    ),
    (
        "/api/generators/verteilungen",
        {
            "distribution_type": "binomial",
            "binomial": {"n": 20, "p": 0.4},
            "highlight": {"mode": "interval", "a": 6, "b": 10},
        },
        {"binomial": {"n": 0}},
        ("latex", "metrics", "warnings"),
    ),
    (
        "/api/generators/stellenwerttafel",
        {
            "columns": [
                {"id": "h", "label": "H"},
                {"id": "z", "label": "Z"},
                {"id": "e", "label": "E"},
            ],
            "rows": [{"id": "r1", "values": {"h": 1, "z": 2, "e": 3}}],
        },
        {},  # required: columns
        ("latex",),
    ),
    (
        "/api/generators/sitzplan",
        {
            "students": [{"name": "Anna"}, {"name": "Ben"}],
            "layout": {"rows": 2, "cols": 2},
            "hard_rules": {},
        },
        {},  # required: students, layout, hard_rules
        ("assignment", "report", "per_student_report"),
    ),
    (
        "/api/generators/schaltplan",
        {},
        {"show_grid": []},
        ("latex",),
    ),
    (
        "/api/generators/bruch",
        {"zaehler": 3, "nenner": 4},
        {"nenner": 0},  # ge=1
        ("latex",),
    ),
    (
        "/api/generators/zahlenstrahl",
        {},
        {"min_val": "nicht-numerisch"},
        ("latex",),
    ),
    (
        "/api/generators/lateximage",
        {},
        {"code": 12345},
        ("latex",),
    ),
    (
        "/api/generators/erwartungshorizont",
        {},
        {"code": 12345},
        ("latex",),
    ),
    (
        "/api/generators/tikzpicture",
        {},
        {"code": 12345},
        ("latex",),
    ),
    (
        "/api/generators/arbeitsblatt/generate",
        {"template_text": r"Aufgabe: {{ a }}", "variables": {"a": 1}},
        {},  # required: template_text
        ("latex_tasks", "latex_solutions", "variables"),
    ),
    (
        "/api/generators/koordinatensystem",
        {},
        {"xmin": "nicht-numerisch"},
        ("latex",),
    ),
    (
        "/api/generators/koordinatensystem3d",
        {},
        {"xmin": "nicht-numerisch"},
        ("latex",),
    ),
    (
        "/api/generators/baumdiagramm",
        {},
        {"max_depth": "kein-int"},
        ("latex",),
    ),
    (
        "/api/generators/glucksrad",
        {},
        {"sectors": "kein-array"},
        ("latex",),
    ),
    (
        "/api/generators/geometrie",
        {"shape": "Triangle"},
        {"shape": "Polygon"},
        ("latex", "solved", "error"),
    ),
    (
        "/api/generators/optik",
        {},
        {"lenses": [{"x": 0.0, "f": 0.0, "h": 4.0}]},  # f != 0
        ("latex", "metrics", "telescope_metrics"),
    ),
    (
        "/api/generators/flaschenzug",
        {},
        {"pulleys": "kein-array"},
        ("latex",),
    ),
    (
        "/api/generators/strahlenoptik",
        {},
        {"light_sources": "kein-array"},
        ("latex",),
    ),
]


@pytest.mark.parametrize(
    ("endpoint", "payload", "_invalid", "expected_keys"),
    GENERATOR_ENDPOINTS,
    ids=[ep.removeprefix("/api/generators/") for ep, *_ in GENERATOR_ENDPOINTS],
)
def test_generator_endpoint_happy_path(api_client, endpoint, payload, _invalid, expected_keys):
    res = api_client.post(endpoint, json=payload)
    assert res.status_code == 200, f"{endpoint} failed: {res.status_code} {res.text}"
    data = res.json()
    for key in expected_keys:
        assert key in data, f"Key '{key}' missing in response from {endpoint}"


@pytest.mark.parametrize(
    ("endpoint", "_valid", "invalid_payload", "_keys"),
    GENERATOR_ENDPOINTS,
    ids=[ep.removeprefix("/api/generators/") for ep, *_ in GENERATOR_ENDPOINTS],
)
def test_generator_endpoint_validation_error(api_client, endpoint, _valid, invalid_payload, _keys):
    res = api_client.post(endpoint, json=invalid_payload)
    assert res.status_code == 422, f"{endpoint} expected 422, got {res.status_code}: {res.text}"


def test_statistik_endpoint_internal_error_returns_500(api_client):
    with patch("api.generators.generate_statistik_latex", side_effect=RuntimeError("boom")):
        res = api_client.post("/api/generators/statistik", json={})
    assert res.status_code == 500
    assert "Fehler" in res.json()["detail"]


def test_verteilungen_endpoint_internal_error_returns_500(api_client):
    with patch("api.generators.generate_verteilungen_latex", side_effect=RuntimeError("boom")):
        res = api_client.post("/api/generators/verteilungen", json={})
    assert res.status_code == 500
    assert "Fehler" in res.json()["detail"]


def test_baumdiagramm_endpoint_value_error_returns_422(api_client):
    with patch("api.generators.generate_baumdiagramm_latex", side_effect=ValueError("ungueltiger Baum")):
        res = api_client.post("/api/generators/baumdiagramm", json={})
    assert res.status_code == 422
    assert "ungueltiger Baum" in res.json()["detail"]


def test_geometrie_endpoint_quadrilateral_branch(api_client):
    res = api_client.post("/api/generators/geometrie", json={"shape": "Quadrilateral"})
    assert res.status_code == 200
    data = res.json()
    assert "latex" in data
    assert "solved" in data
    assert "error" in data


def test_optik_endpoint_telescope_and_non_finite_metric(api_client):
    fake_images = [
        {"x": float("inf"), "y": 0.0, "b": float("nan"), "g": 5.0, "m": -1.0, "virtual": False}
    ]
    with (
        patch("api.generators.calculate_images", return_value=fake_images),
        patch("api.generators.generate_optik_latex", return_value="% mocked"),
        patch("api.generators.calculate_telescope_metrics", return_value={"magnification": 2.0}),
    ):
        res = api_client.post("/api/generators/optik", json={"telescope_mode": True})
    assert res.status_code == 200
    data = res.json()
    assert data["metrics"][0]["x"] is None
    assert data["metrics"][0]["b"] is None
    assert data["telescope_metrics"] == {"magnification": 2.0}


def test_strahlenoptik_endpoint_internal_error_returns_500(api_client):
    with patch("api.generators.generate_strahlenoptik_latex", side_effect=RuntimeError("boom")):
        res = api_client.post("/api/generators/strahlenoptik", json={})
    assert res.status_code == 500
    assert "Fehler" in res.json()["detail"]
