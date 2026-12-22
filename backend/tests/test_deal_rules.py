"""Stage defaults, every transition, dates and atomic stage history."""

from datetime import date

import pytest
import sqlalchemy as sa

from accountable.services import activities
from accountable.tables import activities as activity_table, contacts, deals

from test_records import create, detail, new_deal, patch


STAGES = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}
OPEN = ("new", "qualified", "proposal", "negotiation")


def setup_deal(client, stage):
    org = create(client, "organizations", name="Company")
    contact = create(client, "contacts", name="Person", organization_id=org["id"], status="qualified")
    deal = new_deal(
        client, org["id"], stage=stage, main_contact_id=contact["id"],
        expected_close_date="2027-01-03" if stage in OPEN else None,
    )
    return deal, contact


@pytest.mark.parametrize("stage", STAGES)
def test_create_each_stage(client, database, stage):
    deal, contact = setup_deal(client, stage)
    assert deal["probability"] == STAGES[stage]
    assert deal["expected_close_date"] == ("2027-01-03" if stage in OPEN else None)
    assert deal["actual_close_date"] == (None if stage in OPEN else "2026-12-19")
    assert detail(client, "deals", deal["id"])["timeline"] == []
    with database.read() as connection:
        assert connection.scalar(sa.select(deals.c.probability)) == STAGES[stage]
        assert connection.scalar(sa.select(contacts.c.status)) == "qualified"


@pytest.mark.parametrize("stage", OPEN)
def test_open_creation_requires_expected_date(client, stage):
    org = create(client, "organizations", name="Company")
    response = client.post("/api/deals", json={"name": "No date", "organization_id": org["id"], "stage": stage, "value_cents": "100"})
    assert response.status_code == 422 and "expected_close_date" in response.json()["error"]["fields"]


@pytest.mark.parametrize("source,destination", [(s, d) for s in STAGES for d in STAGES if s != d])
def test_all_cross_stage_transitions(client, database, source, destination):
    deal, contact = setup_deal(client, source)
    if source in OPEN:
        patch(client, "deals", deal["id"], probability=31)
    changes = {"stage": destination}
    if source not in OPEN and destination in OPEN:
        changes["expected_close_date"] = "2026-12-18"
    saved = patch(client, "deals", deal["id"], **changes)
    assert saved["stage"] == destination and saved["probability"] == STAGES[destination]
    expected = "2026-12-18" if source not in OPEN and destination in OPEN else deal["expected_close_date"]
    assert saved["expected_close_date"] == expected
    assert saved["actual_close_date"] == (None if destination in OPEN else "2026-12-19")
    history = detail(client, "deals", deal["id"])["timeline"]
    assert len(history) == 1
    assert history[0]["from_stage"] == source and history[0]["to_stage"] == destination
    assert history[0]["deal_id"] == deal["id"] and history[0]["contact_id"] is None
    assert history[0]["description"] == f"Moved from {source.capitalize()} to {destination.capitalize()}"
    assert history[0]["occurred_at"] == "2026-12-19T09:00:00.000000Z"
    assert detail(client, "contacts", contact["id"])["timeline"] == []
    with database.read() as connection:
        row = connection.execute(sa.select(deals)).mappings().one()
        assert row["stage"] == destination and row["probability"] == STAGES[destination]
        assert row["actual_close_date"] == (None if destination in OPEN else date(2026, 12, 19))
        assert connection.scalar(sa.select(contacts.c.status)) == "qualified"
        assert connection.scalar(sa.select(sa.func.count()).select_from(activity_table)) == 1


def test_same_stage_probability_and_date_corrections(client):
    deal, _ = setup_deal(client, "new")
    deal_id = deal["id"]
    patch(client, "deals", deal_id, probability=33, expected_close_date="2026-12-18")
    saved = patch(client, "deals", deal_id, name="Edited")
    assert saved["probability"] == 33 and saved["expected_close_date"] == "2026-12-18"
    assert detail(client, "deals", deal_id)["timeline"] == []
    assert client.patch(f"/api/deals/{deal_id}", json={"stage": "won", "probability": 33}).status_code == 422
    closed = patch(client, "deals", deal_id, stage="won")
    assert closed["actual_close_date"] == "2026-12-19" and closed["expected_close_date"] == "2026-12-18"
    assert client.patch(f"/api/deals/{deal_id}", json={"probability": 99}).status_code == 422
    assert client.patch(f"/api/deals/{deal_id}", json={"actual_close_date": "2026-12-20"}).status_code == 422
    corrected = patch(client, "deals", deal_id, actual_close_date="2026-11-30")
    assert corrected["actual_close_date"] == "2026-11-30" and corrected["probability"] == 100
    assert patch(client, "deals", deal_id, name="Still won")["actual_close_date"] == "2026-11-30"
    assert patch(client, "deals", deal_id, actual_close_date="2026-12-19")["actual_close_date"] == "2026-12-19"
    assert len(detail(client, "deals", deal_id)["timeline"]) == 1
    for changes in ({"stage": "new"}, {"stage": "new", "expected_close_date": None}, {"stage": "new", "expected_close_date": "2026-02-31"}):
        assert client.patch(f"/api/deals/{deal_id}", json=changes).status_code == 422
    reopened = patch(client, "deals", deal_id, stage="qualified", expected_close_date="2027-01-01")
    assert reopened["actual_close_date"] is None and reopened["probability"] == 25
    assert len(detail(client, "deals", deal_id)["timeline"]) == 2


def test_cross_open_expected_date_is_optional_and_closed_stage_resets_actual(client):
    deal, _ = setup_deal(client, "proposal")
    deal_id = deal["id"]
    moved = patch(client, "deals", deal_id, stage="negotiation", expected_close_date="2027-02-01")
    assert moved["expected_close_date"] == "2027-02-01"
    patch(client, "deals", deal_id, stage="lost")
    patch(client, "deals", deal_id, actual_close_date="2026-08-03")
    won = patch(client, "deals", deal_id, stage="won")
    assert won["actual_close_date"] == "2026-12-19" and won["expected_close_date"] == "2027-02-01"


def test_failed_history_insert_rolls_back_stage_and_order(client, database, monkeypatch):
    deal, _ = setup_deal(client, "new")
    from accountable.services import deals as service
    old = client.get("/api/pipeline").json()
    original = activities.insert_stage_change

    def fail(*args, **kwargs):
        original(*args, **kwargs)
        raise RuntimeError("Injected history failure")

    monkeypatch.setattr(activities, "insert_stage_change", fail)
    with pytest.raises(RuntimeError, match="Injected"), database.write() as connection:
        from datetime import date, datetime, timezone
        service.edit_deal(connection, deal["id"], {"stage": "proposal"}, date(2026, 12, 19), datetime(2026, 12, 19, tzinfo=timezone.utc))
    assert client.get("/api/pipeline").json() == old
    assert detail(client, "deals", deal["id"])["timeline"] == []
