"""Deterministic first-run data, restart and atomic reset proof."""

from datetime import date
from io import StringIO

import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient

from accountable.cli import seed
from accountable.db import Database
from accountable.main import create_app
from accountable import sample_data
from accountable.reporting import calendar_months
from accountable.tables import activities, app_metadata, contacts, deals, organizations


def snapshot(database):
    with database.read() as connection:
        return {
            table.name: connection.execute(sa.select(table).order_by(table.c.id)).mappings().all()
            for table in (organizations, contacts, deals, activities)
        }


def verify_sample(database, clock):
    data = snapshot(database)
    assert [len(data[name]) for name in ("organizations", "contacts", "deals", "activities")] == [20, 50, 48, 160]
    assert len({org["industry"] for org in data["organizations"]}) >= 5
    assert {row["status"] for row in data["contacts"]} == {"lead", "qualified", "customer"}
    assert any(not row["is_relevant"] for row in data["contacts"])
    counts = {stage: sum(row["stage"] == stage for row in data["deals"]) for stage in ("new", "qualified", "proposal", "negotiation", "won", "lost")}
    assert counts == {"new": 6, "qualified": 6, "proposal": 6, "negotiation": 6, "won": 16, "lost": 8}
    assert sum(row["main_contact_id"] is None for row in data["deals"]) >= 6
    open_deals = [row for row in data["deals"] if row["stage"] not in ("won", "lost")]
    assert sum(row["expected_close_date"] < clock.today() for row in open_deals) >= 5
    assert any(row["expected_close_date"] == clock.today() for row in open_deals)
    assert (max(row["expected_close_date"] for row in open_deals) - clock.today()).days >= 60
    defaults = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75}
    assert sum(row["probability"] != defaults[row["stage"]] for row in open_deals) >= 3
    assert set(row["actual_close_date"].isoformat()[:7] for row in data["deals"] if row["stage"] == "won") == set(calendar_months(clock.today()))
    assert all(row["actual_close_date"] <= clock.today() for row in data["deals"] if row["actual_close_date"])
    tasks = [row for row in data["activities"] if row["follow_up_date"] and not row["follow_up_done"]]
    assert len(tasks) >= 16
    assert sum(row["follow_up_date"] < clock.today() for row in tasks) >= 5
    assert sum(row["follow_up_date"] == clock.today() for row in tasks) >= 2
    assert sum(row["follow_up_date"] > clock.today() for row in tasks) >= 5
    by_id = {row["id"]: row for row in data["deals"]}
    history = [row for row in data["activities"] if row["type"] == "stage_change"]
    assert any(row["from_stage"] == "won" and row["to_stage"] == "negotiation" for row in history)
    assert any(row["from_stage"] == "negotiation" and row["to_stage"] == "qualified" for row in history)
    assert len({row["from_stage"] for row in history if row["to_stage"] == "lost"}) >= 3
    for event in history:
        deal = by_id[event["deal_id"]]
        assert event["contact_id"] is None and event["to_stage"] == deal["stage"]
        assert deal["created_at"] <= event["occurred_at"] <= clock.now()
    for activity in data["activities"]:
        assert activity["occurred_at"] <= clock.now()
    return data


@pytest.mark.parametrize("day", [date(2026, 12, 1), date(2026, 12, 31)])
def test_sample_first_and_last_day_and_determinism(tmp_path, clock, day):
    clock.day = day
    clock.instant = clock.instant.replace(year=day.year, month=day.month, day=day.day)
    first, second = Database(tmp_path / "first.db"), Database(tmp_path / "second.db")
    try:
        for db in (first, second):
            db.migrate()
            assert sample_data.initialize(db, clock)
        assert verify_sample(first, clock) == verify_sample(second, clock)
    finally:
        first.close()
        second.close()


def test_startup_once_restart_retains_edits_and_all_deleted(database, clock):
    def start():
        return TestClient(create_app(database.path, clock=clock, backend_port=8799), base_url="http://127.0.0.1:8799")
    with start() as client:
        assert client.get("/api/meta").status_code == 200
        org = client.get("/api/organizations").json()["items"][0]
        client.patch(f"/api/organizations/{org['id']}", json={"name": "Changed"})
        client.delete(f"/api/organizations/{org['id']}")
    verify_sample(database, clock)
    with start() as client:
        assert client.get(f"/api/organizations/{org['id']}").json()["record"]["name"] == "Changed"
        assert client.get(f"/api/organizations/{org['id']}").json()["record"]["deleted_at"]
    with database.write() as connection:
        for table in sample_data.DOMAIN_TABLES:
            connection.execute(table.update().values(deleted_at=clock.now()))
    before = snapshot(database)
    with start() as client:
        assert client.get("/api/organizations").json()["items"] == []
        assert client.get("/api/dashboard").json()["open_totals"]["count"] == 0
    assert snapshot(database) == before


def test_preexisting_rows_are_marked_initialized_without_replacement(database, factory, clock):
    with database.write() as connection:
        factory.organization(connection, name="Existing")
    assert sample_data.initialize(database, clock)
    assert not sample_data.initialize(database, clock)
    assert len(snapshot(database)["organizations"]) == 1
    assert snapshot(database)["organizations"][0]["name"] == "Existing"


def test_failed_initialization_retries_cleanly(database, clock, monkeypatch):
    original = sample_data.create_sample
    def fail(connection, today, now):
        original(connection, today, now)
        raise RuntimeError("seed failure")
    with monkeypatch.context() as patch:
        patch.setattr(sample_data, "create_sample", fail)
        with pytest.raises(RuntimeError, match="seed failure"):
            sample_data.initialize(database, clock)
    with database.read() as connection:
        assert connection.scalar(sa.select(sa.func.count()).select_from(app_metadata)) == 0
        assert all(count == 0 for count in sample_data.counts(connection).values())
    assert sample_data.initialize(database, clock)
    verify_sample(database, clock)


class Interactive(StringIO):
    def isatty(self):
        return True


def test_cancel_reset_and_atomic_restore(database, clock, factory):
    with database.write() as connection:
        org_id = factory.organization(connection, name="Keep", deleted_at=clock.now())
        factory.contact(connection, org_id)
    before = snapshot(database)
    denied = seed(database.path, input_stream=StringIO("RESET\n"), output=StringIO(), clock=clock)
    cancelled = seed(database.path, input_stream=Interactive("no\n"), output=StringIO(), clock=clock)
    assert denied == cancelled == 1 and snapshot(database) == before
    output = StringIO()
    assert seed(database.path, input_stream=Interactive("RESET\n"), output=output, clock=clock) == 0
    assert "Organizations: 1" in output.getvalue() and str(database.path) in output.getvalue()
    verify_sample(database, clock)
    assert all(row["name"] != "Keep" for row in snapshot(database)["organizations"])


def test_failed_reset_keeps_all_rows_and_history(database, factory, clock, monkeypatch):
    sample_data.initialize(database, clock)
    with database.write() as connection:
        connection.execute(activities.update().values(deleted_at=clock.now()))
    before = snapshot(database)
    original = sample_data.create_sample
    def fail(connection, today, now):
        original(connection, today, now)
        raise RuntimeError("reset failure")
    monkeypatch.setattr(sample_data, "create_sample", fail)
    with pytest.raises(RuntimeError, match="reset failure"):
        sample_data.reset(database, clock)
    assert snapshot(database) == before
