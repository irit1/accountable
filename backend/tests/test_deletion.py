"""Soft deletion keeps the saved data, links, history and active tasks."""

from datetime import timedelta

import pytest
import sqlalchemy as sa

from accountable.services import deletion
from accountable.tables import activities, contacts, deals, organizations

from test_records import create, detail, items, new_deal, patch
from test_activities import log


def remove(client, resource, ident):
    response = client.delete(f"/api/{resource}/{ident}")
    assert response.status_code == 200, response.text
    return response.json()


def impact(client, resource, ident):
    response = client.get(f"/api/{resource}/{ident}/delete-impact")
    assert response.status_code == 200, response.text
    return response.json()


def test_impacts_idempotence_and_only_deleted_at_changes(client, database, clock):
    organization = create(client, "organizations", name="Company")
    contact = create(client, "contacts", name="Person", organization_id=organization["id"])
    deal = new_deal(client, organization["id"], main_contact_id=contact["id"])
    activity = log(client, deal_id=deal["id"], follow_up_date="2026-12-19")
    assert impact(client, "organizations", organization["id"]) == {
        "id": organization["id"], "label": "Company", "contacts_count": 1, "deals_count": 1,
    }
    assert impact(client, "contacts", contact["id"])["activities_count"] == 1
    assert impact(client, "contacts", contact["id"])["deals_count"] == 1
    assert impact(client, "deals", deal["id"])["activities_count"] == 1
    assert impact(client, "deals", deal["id"])["outstanding_tasks_count"] == 1
    assert impact(client, "activities", activity["id"])["outstanding"] is True

    for table, record in ((organizations, organization), (contacts, contact), (deals, deal), (activities, activity)):
        with database.read() as connection:
            before = dict(connection.execute(sa.select(table).where(table.c.id == record["id"])).mappings().one())
        response = remove(client, table.name, record["id"])
        clock.instant += timedelta(minutes=5)
        assert remove(client, table.name, record["id"]) == response
        with database.read() as connection:
            after = dict(connection.execute(sa.select(table).where(table.c.id == record["id"])).mappings().one())
        assert {k: v for k, v in after.items() if k != "deleted_at"} == {k: v for k, v in before.items() if k != "deleted_at"}
        assert after["deleted_at"] is not None
    assert items(client, "organizations") == [] and items(client, "contacts") == [] and items(client, "deals") == []
    historical = detail(client, "organizations", organization["id"])
    assert historical["contacts"][0]["id"] == contact["id"] and historical["deals"][0]["id"] == deal["id"]
    assert historical["contacts"][0]["deleted_at"] and historical["deals"][0]["deleted_at"]
    assert detail(client, "deals", deal["id"])["timeline"][0]["deleted_at"]
    assert client.get("/api/dashboard").json()["follow_ups"] == []


def test_deleted_parents_leave_active_links_metrics_and_tasks_editable(client):
    organization = create(client, "organizations", name="Former company")
    other = create(client, "organizations", name="Active company")
    contact = create(client, "contacts", name="Person", organization_id=organization["id"])
    deal = new_deal(client, organization["id"], main_contact_id=contact["id"])
    task = log(client, deal_id=deal["id"], follow_up_date="2026-12-18")
    old = client.get("/api/dashboard").json()
    remove(client, "organizations", organization["id"])
    assert detail(client, "contacts", contact["id"])["record"]["organization"]["deleted"]
    assert patch(client, "contacts", contact["id"], phone="+1 555 1234")["phone"] == "+1 555 1234"
    assert client.get("/api/dashboard").json()["open_totals"] == old["open_totals"]
    remove(client, "contacts", contact["id"])
    assert patch(client, "deals", deal["id"], name="Still active")["main_contact"]["deleted"]
    assert patch(client, "deals", deal["id"], organization_id=other["id"], main_contact_id=None)["organization"]["id"] == other["id"]
    assert client.get("/api/dashboard").json()["open_totals"] == old["open_totals"]
    remove(client, "deals", deal["id"])
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["open_totals"]["count"] == 0
    assert dashboard["follow_ups"][0]["deal"]["deleted"] and dashboard["follow_ups"][0]["contact"]["deleted"]
    assert dashboard["recent_activity"][0]["id"] == task["id"]
    assert patch(client, "activities", task["id"], description="Follow-up still active")["description"] == "Follow-up still active"
    assert patch(client, "activities", task["id"], follow_up_done=True)["follow_up_done"]
    assert client.get("/api/dashboard").json()["follow_ups"] == []
    patch(client, "activities", task["id"], follow_up_done=False)
    assert len(client.get("/api/dashboard").json()["follow_ups"]) == 1
    remove(client, "activities", task["id"])
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["follow_ups"] == [] and dashboard["recent_activity"] == []
    assert detail(client, "deals", deal["id"])["timeline"][0]["id"] == task["id"]


def test_deleted_stage_event_retained_and_deal_removed_from_funnel_and_months(client):
    org = create(client, "organizations", name="Company")
    deal = new_deal(client, org["id"])
    patch(client, "deals", deal["id"], stage="won")
    event = detail(client, "deals", deal["id"])["timeline"][0]
    before = client.get("/api/dashboard").json()
    remove(client, "activities", event["id"])
    after = client.get("/api/dashboard").json()
    assert after["funnel"] == before["funnel"] and after["months"] == before["months"]
    assert after["recent_activity"] == []
    remove(client, "deals", deal["id"])
    after = client.get("/api/dashboard").json()
    assert all(row["value_cents"] == "0" and row["count"] == 0 for row in after["funnel"])
    assert all(row["won_count"] == 0 and row["won_revenue_cents"] == "0" for row in after["months"])


def test_failed_delete_rolls_back(database, factory, clock):
    with database.write() as connection:
        org_id = factory.organization(connection)
    with pytest.raises(RuntimeError, match="inject"), database.write() as connection:
        deletion.delete(connection, organizations, org_id, clock.now())
        raise RuntimeError("inject")
    with database.read() as connection:
        assert connection.scalar(sa.select(organizations.c.deleted_at)) is None
