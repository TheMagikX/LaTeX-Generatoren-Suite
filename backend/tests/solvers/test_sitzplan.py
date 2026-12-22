# SPDX-License-Identifier: AGPL-3.0-or-later

from models.sitzplan import SitzplanRequest, StudentConfig, LayoutConfig, HardRuleConfig
from generators.sitzplan import solve_sitzplan


def test_sitzplan_solver_allocation():
    # In classroom layout, front rows are indexed at the bottom: range(rows - front_rows, rows)
    # For rows=2, cols=2, front_rows=1:
    # Row 0: seats 0, 1 (hinten)
    # Row 1: seats 2, 3 (vorne an der Tafel)
    req = SitzplanRequest(
        students=[
            StudentConfig(name="Lukas", wants_front=True),
            StudentConfig(name="Mia", wants_front=True),
            StudentConfig(name="Jonas", wants_front=False),
        ],
        layout=LayoutConfig(rows=2, cols=2, front_rows=1),
        hard_rules=HardRuleConfig()
    )
    res = solve_sitzplan(req)
    assert res is not None
    assert len(res.assignment) == 3
    # Lukas and Mia want front row (row 1), seats 2 or 3
    assert res.assignment["Lukas"] in [2, 3]
    assert res.assignment["Mia"] in [2, 3]
    # Jonas should be in row 0, seats 0 or 1
    assert res.assignment["Jonas"] in [0, 1]


def test_sitzplan_dislikes_symmetric():
    # Felix dislikes Tom (one-way in config), but solver and report must treat it symmetrically
    req = SitzplanRequest(
        students=[
            StudentConfig(name="Felix", dislikes_neighbors=["Tom"]),
            StudentConfig(name="Tom", dislikes_neighbors=[]),
            StudentConfig(name="Anna", dislikes_neighbors=[]),
        ],
        layout=LayoutConfig(rows=1, cols=3, front_rows=1),
        dislike_distance=1,
        hard_rules=HardRuleConfig()
    )
    res = solve_sitzplan(req)
    assert res is not None
    assert len(res.assignment) == 3
    pos_felix = res.assignment["Felix"]
    pos_tom = res.assignment["Tom"]
    # In 1x3 row, distance must be > 1 (so distance >= 2)
    assert abs(pos_felix - pos_tom) > 1
    # Check report: neither violates dislike
    assert res.per_student_report["Felix"]["violates_dislike"] is False
    assert res.per_student_report["Tom"]["violates_dislike"] is False


def test_sitzplan_solve_greedy_deterministic():
    from generators.sitzplan import solve_greedy
    import numpy as np

    req = SitzplanRequest(
        students=[
            StudentConfig(name="Alice", wants_neighbors=["Bob", "Charlie"], wants_front=True),
            StudentConfig(name="Bob", wants_neighbors=["Alice"]),
            StudentConfig(name="Charlie", wants_neighbors=["Alice"], dislikes_neighbors=["David"]),
            StudentConfig(name="David", dislikes_neighbors=["Charlie"]),
            StudentConfig(name="Eve", wants_front=True),
            StudentConfig(name="Frank"),
        ],
        layout=LayoutConfig(rows=3, cols=3, front_rows=1),
        hard_rules=HardRuleConfig(no_alone=True),
    )

    assignment1 = solve_greedy(req)
    assignment2 = solve_greedy(req)

    assert assignment1 == assignment2
    assert len(assignment1) == 6
    for name, seat in assignment1.items():
        assert isinstance(seat, (int, np.integer))
        assert 0 <= int(seat) < 9


def test_sitzplan_seed_variation_and_reproducibility():
    from generators.sitzplan import solve_greedy

    base_kwargs = dict(
        students=[
            StudentConfig(name="Anna"),
            StudentConfig(name="Ben"),
            StudentConfig(name="Clara"),
            StudentConfig(name="David"),
        ],
        layout=LayoutConfig(rows=3, cols=3, front_rows=1),
        hard_rules=HardRuleConfig(),
    )

    # 1. Reproducibility with seed=101
    req_101 = SitzplanRequest(**base_kwargs, seed=101)
    res_101_a = solve_sitzplan(req_101)
    res_101_b = solve_sitzplan(req_101)
    assert res_101_a.seed_used == 101
    assert res_101_b.seed_used == 101
    assert res_101_a.assignment == res_101_b.assignment
    assert len(res_101_a.assignment) == 4
    assert all(isinstance(v, int) for v in res_101_a.assignment.values())

    # 2. Variance between seed=42 and seed=202
    res_42 = solve_sitzplan(SitzplanRequest(**base_kwargs, seed=42))
    res_202 = solve_sitzplan(SitzplanRequest(**base_kwargs, seed=202))
    assert res_42.seed_used == 42
    assert res_202.seed_used == 202
    assert len(res_202.assignment) == 4
    assert len(set(res_202.assignment.values())) == 4
    assert res_42.assignment != res_202.assignment

    # 3. Greedy determinism and variance
    req_202 = SitzplanRequest(**base_kwargs, seed=202)
    g_101_a = solve_greedy(req_101)
    g_101_b = solve_greedy(req_101)
    g_202_a = solve_greedy(req_202)
    g_202_b = solve_greedy(req_202)
    assert g_101_a == g_101_b
    assert g_202_a == g_202_b
    assert g_101_a != g_202_a


def test_sitzplan_manual_assignment_and_hard_rule_report():
    from models.sitzplan import MinDistanceRule

    # 3x3 layout:
    # Row 0: 0, 1, 2
    # Row 1: 3, 4, 5
    # Row 2: 6, 7, 8
    req = SitzplanRequest(
        students=[
            StudentConfig(name="Anna"),
            StudentConfig(name="Ben"),
            StudentConfig(name="Clara"),
            StudentConfig(name="David"),
        ],
        layout=LayoutConfig(rows=3, cols=3, blocked_seats=[(0, 1)], front_rows=1),
        hard_rules=HardRuleConfig(
            not_same_row=[("Anna", "Clara")],
            min_distance=[MinDistanceRule(names=["Ben", "Clara"], k=2)],
        ),
        manual_assignment={"Anna": 6, "Ben": 7, "Clara": 8, "David": 0},
    )

    res = solve_sitzplan(req)
    assert res.solver_used == "manual"
    assert res.assignment == {"Anna": 6, "Ben": 7, "Clara": 8, "David": 0}

    # Anna (6 -> r=2,c=0) and Clara (8 -> r=2,c=2) are in the same row
    assert res.per_student_report["Anna"]["violates_hard_rule"] is True
    assert "Gleiche Reihe mit Clara" in res.per_student_report["Anna"]["hard_rule_violations"]
    assert res.per_student_report["Clara"]["violates_hard_rule"] is True
    assert "Gleiche Reihe mit Anna" in res.per_student_report["Clara"]["hard_rule_violations"]

    # Ben (7 -> r=2,c=1) and Clara (8 -> r=2,c=2) have Manhattan distance 1 < 2
    assert res.per_student_report["Ben"]["violates_hard_rule"] is True
    assert "Abstand < 2 zu Clara" in res.per_student_report["Ben"]["hard_rule_violations"]
    assert "Abstand < 2 zu Ben" in res.per_student_report["Clara"]["hard_rule_violations"]

    # David (0 -> r=0,c=0) has no violations
    assert res.per_student_report["David"]["violates_hard_rule"] is False
    assert res.per_student_report["David"]["hard_rule_violations"] == []

    # Check report table records contain Regelverstöße
    david_row = next(r for r in res.report if r["Schüler"] == "David")
    assert david_row["Regelverstöße"] == "✅"
    anna_row = next(r for r in res.report if r["Schüler"] == "Anna")
    assert "Gleiche Reihe mit Clara" in anna_row["Regelverstöße"]
