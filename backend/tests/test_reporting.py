"""Known-answer monetary, calendar, historical and task reporting."""

import json
from datetime import date, timedelta
from pathlib import Path

import pytest

from accountable.reporting import weighted_cents

from test_records import create, detail, new_deal, patch
from test_activities import log


CASES = json.loads((Path(__file__).resolve().parents[2] / "shared" / "expected-revenue-cases.json").read_text())
STAGES = ("new", "qualified", "proposal", "negotiation", "won")


@pytest.mark.parametrize("case", CASES["cases"])
def test_weighted_cases(case):
    assert str(weighted_cents(case["value_cents"], case["probability"])) == case["expected_revenue_cents"]


@pytest.mark.parametrize("group", CASES["groups"])
def test_sum_individually_rounded_values(client, database, factory, clock, group):
    with database.write() as connection:
        org = factory.organization(connection)
        for record in group["deals"]:
            factory.deal(connection, org, value_cents=int(record["value_cents"]), probability=record["probability"],
                         expected_close_date=date(2026, 12, 1))
        factory.deal(connection, org, stage="lost", actual_close_date=date(2026, 12, 19), probability=0)
        factory.deal(connection, org, deleted_at=clock.now())
    actual = client.get("/api/dashboard").json()["open_totals"]
    assert actual == {"count": len(group["deals"]), "value_cents": group["value_cents"], "expected_revenue_cents": group["expected_revenue_cents"]}
    assert client.get("/api/pipeline").json()["open_totals"] == actual


def test_twelve_months_boundaries_current_and_corrections(client, database, factory, clock):
    clock.day = date(2027, 1, 15)
    with database.write() as connection:
        org = factory.organization(connection, deleted_at=clock.now())
        for day, cents, stage in [
            (date(2026, 1, 31), 100, "won"), (date(2026, 2, 1), 200, "won"),
            (date(2026, 2, 28), 300, "won"), (date(2027, 1, 1), 400, "won"),
            (date(2027, 1, 15), 500, "won"), (date(2027, 1, 1), 999, "lost"),
        ]:
            ident = factory.deal(connection, org, stage=stage, probability=100 if stage == "won" else 0,
                                  value_cents=cents, actual_close_date=day)
            if cents == 500:
                correct_id = ident
        factory.deal(connection, org, stage="won", probability=100, actual_close_date=clock.today(), deleted_at=clock.now())
    result = client.get("/api/dashboard").json()
    assert [row["month"] for row in result["months"]] == [f"2026-{m:02}" for m in range(2, 13)] + ["2027-01"]
    assert result["months"][0] == {"month": "2026-02", "won_count": 2, "won_revenue_cents": "500"}
    assert result["months"][-1] == {"month": "2027-01", "won_count": 2, "won_revenue_cents": "900"}
    assert all(row["won_count"] == 0 for row in result["months"][1:-1])
    patch(client, "deals", correct_id, actual_close_date="2026-02-02")
    corrected = client.get("/api/dashboard").json()
    assert corrected["funnel"] == result["funnel"]
    assert corrected["months"][0]["won_revenue_cents"] == "1000" and corrected["months"][-1]["won_revenue_cents"] == "400"
    patch(client, "deals", correct_id, stage="new", expected_close_date="2027-02-01")
    reopened = client.get("/api/dashboard").json()
    assert reopened["funnel"] == result["funnel"] and reopened["months"][0]["won_revenue_cents"] == "500"
    assert reopened["open_totals"]["value_cents"] == "500"


def test_approved_mockup_funnel(client, database, factory, clock):
    groups = {
        "new": [("Website refresh", 18500), ("Office furniture", 9200), ("Service agreement", 7600)],
        "qualified": [("Inventory rollout", 24000), ("Annual support", 15600), ("Retail displays", 11200)],
        "proposal": [("Workshop upgrade", 32500), ("Booking system", 28000), ("Staff training", 14000)],
        "negotiation": [("Second site fit-out", 41000), ("Equipment lease", 18200), ("Annual renewal", 13500)],
        "won": [(f"Won {i}", value) for i, value in enumerate([
            18600, 24800, 12500, 22400, 16500, 27000, 21800, 18300, 27400, 17500, 14100, 23800, 35000, 19200, 12000, 11000, 15500, 21800, 9600,
        ])],
        "lost": [("Delivery portal", 17000), ("Lobby renovation", 12400), ("IT refresh", 8800)],
    }
    history = {
        "Inventory rollout": "negotiation", "Annual renewal": "won", "Delivery portal": "proposal",
        "Lobby renovation": "qualified", "IT refresh": "new",
    }
    probabilities = dict(zip((*STAGES, "lost"), (10, 25, 50, 75, 100, 0), strict=True))
    with database.write() as connection:
        org = factory.organization(connection)
        for stage, group in groups.items():
            for position, (name, value) in enumerate(group):
                closed = stage in ("won", "lost")
                deal_id = factory.deal(connection, org, name=name, stage=stage, probability=probabilities[stage],
                                       value_cents=value * 100, position=position,
                                       actual_close_date=date(2026, 12, 15) if closed else None)
                if name in history:
                    factory.activity(connection, deal_id=deal_id, type="stage_change", from_stage=history[name], to_stage=stage,
                                     description="Historical migration", deleted_at=clock.now() if name == "Inventory rollout" else None)
    result = client.get("/api/dashboard").json()
    assert result["open_totals"] == {"count": 12, "value_cents": "23330000", "expected_revenue_cents": "10800500"}
    assert [row["count"] for row in result["funnel"]] == [34, 30, 27, 23, 20]
    assert [row["value_cents"] for row in result["funnel"]] == ["64030000", "59620000", "55700000", "46550000", "38230000"]
    assert client.get("/api/pipeline").json()["columns"][4]["value_cents"] == "36880000"


@pytest.mark.parametrize("initial,transitions,furthest", [
    ("new", [], 0), ("proposal", [], 2), ("won", [], 4), ("lost", [], 0),
    ("new", ["negotiation"], 3), ("proposal", ["qualified", "new"], 2),
    ("negotiation", ["lost"], 3), ("won", ["qualified"], 4),
    ("won", ["lost"], 4), ("new", ["proposal", "qualified", "proposal", "won"], 4),
])
def test_each_deal_contributes_once_up_to_furthest_stage(client, initial, transitions, furthest):
    org = create(client, "organizations", name="Company")
    deal = new_deal(client, org["id"], stage=initial, value_cents="10000",
                    expected_close_date=None if initial in ("won", "lost") else "2027-01-03")
    stage = initial
    for target in transitions:
        fields = {"stage": target}
        if stage in ("won", "lost") and target not in ("won", "lost"):
            fields["expected_close_date"] = "2027-02-01"
        patch(client, "deals", deal["id"], **fields)
        stage = target
    expected = [1 if i <= furthest else 0 for i in range(5)]
    result = client.get("/api/dashboard").json()
    assert [row["count"] for row in result["funnel"]] == expected
    assert [row["value_cents"] for row in result["funnel"]] == [str(count * 10000) for count in expected]
    for event in detail(client, "deals", deal["id"])["timeline"]:
        client.delete(f"/api/activities/{event['id']}")
    patch(client, "deals", deal["id"], value_cents="5000")
    result = client.get("/api/dashboard").json()
    assert [row["value_cents"] for row in result["funnel"]] == [str(count * 5000) for count in expected]
    client.delete(f"/api/deals/{deal['id']}")
    result = client.get("/api/dashboard").json()
    assert [row["count"] for row in result["funnel"]] == [0] * 5


def test_task_order_status_and_recent_feed(client, database, factory, clock):
    org = create(client, "organizations", name="Company")
    contact = create(client, "contacts", name="Person", organization_id=org["id"])
    deal = new_deal(client, org["id"], main_contact_id=contact["id"])
    upcoming = log(client, deal_id=deal["id"], follow_up_date="2027-01-01")
    overdue = log(client, contact_id=contact["id"], follow_up_date="2026-12-18")
    today = log(client, deal_id=deal["id"], follow_up_date="2026-12-19")
    same = log(client, contact_id=contact["id"], follow_up_date="2026-12-19")
    done = log(client, contact_id=contact["id"], follow_up_date="2026-12-18")
    patch(client, "activities", done["id"], follow_up_done=True)
    deleted = log(client, deal_id=deal["id"], follow_up_date="2026-12-18")
    client.delete(f"/api/activities/{deleted['id']}")
    client.delete(f"/api/contacts/{contact['id']}")
    result = client.get("/api/dashboard").json()
    assert [row["id"] for row in result["follow_ups"]] == [overdue["id"], today["id"], same["id"], upcoming["id"]]
    assert [row["due_status"] for row in result["follow_ups"]] == ["overdue", "due_today", "due_today", "upcoming"]
    assert all(row["contact"]["deleted"] for row in result["follow_ups"])
    with database.write() as connection:
        ids = [factory.activity(connection, deal_id=deal["id"], contact_id=contact["id"],
                                occurred_at=clock.now() + timedelta(days=1)) for _ in range(12)]
    feed = client.get("/api/dashboard").json()["recent_activity"]
    assert [row["id"] for row in feed] == ids[-1:-11:-1]
    assert len({row["id"] for row in feed}) == 10


def test_funnel_not_limited_to_month_window(client, database, factory):
    with database.write() as connection:
        org_id = factory.organization(connection)
        factory.deal(connection, org_id, stage="won", probability=100, actual_close_date=date(2020, 1, 1))
    result = client.get("/api/dashboard").json()
    assert [row["count"] for row in result["funnel"]] == [1] * 5
    assert sum(row["won_count"] for row in result["months"]) == 0
