"""Shared activity attribution, timeline ordering and task edits."""

import pytest
import sqlalchemy as sa

from accountable.tables import activities, contacts, deals

from test_records import create, detail, new_deal, patch


def log(client, **fields):
    return create(client, "activities", **{"type": "note", "description": "  A note  ", **fields})


@pytest.fixture
def linked(client):
    org = create(client, "organizations", name="Company")
    one = create(client, "contacts", name="First", organization_id=org["id"])
    two = create(client, "contacts", name="Second", organization_id=org["id"])
    deal = new_deal(client, org["id"], main_contact_id=one["id"])
    return org, one, two, deal


def test_contact_only_deal_only_and_shared_attribution(client, database, linked):
    org, one, two, deal = linked
    contact_only = log(client, contact_id=one["id"])
    shared = log(client, deal_id=deal["id"], type="call", occurred_at="2026-12-19T11:00:00+02:00", follow_up_date="2026-12-20")
    without = new_deal(client, org["id"])
    deal_only = log(client, deal_id=without["id"], type="email")
    assert contact_only["deal_id"] is None and deal_only["contact_id"] is None
    assert shared["contact_id"] == one["id"] and shared["deal_id"] == deal["id"]
    assert shared["description"] == "A note" and shared["occurred_at"] == "2026-12-19T09:00:00.000000Z"
    assert [row["id"] for row in detail(client, "contacts", one["id"])["timeline"]] == [shared["id"], contact_only["id"]]
    assert [row["id"] for row in detail(client, "deals", deal["id"])["timeline"]] == [shared["id"]]
    edited = patch(client, "activities", shared["id"], description="Edited", type="email")
    assert edited["id"] == shared["id"] and edited["contact_id"] == one["id"]
    assert detail(client, "contacts", one["id"])["timeline"][0]["description"] == "Edited"
    assert detail(client, "deals", deal["id"])["timeline"][0]["description"] == "Edited"
    with database.read() as connection:
        assert connection.scalar(sa.select(sa.func.count()).select_from(activities)) == 3


def test_reassigned_main_contact_does_not_change_history(client, linked):
    _, one, two, deal = linked
    old = log(client, deal_id=deal["id"])
    patch(client, "contacts", one["id"], is_relevant=False)
    assert log(client, deal_id=deal["id"])["contact_id"] == one["id"]
    client.delete(f"/api/contacts/{one['id']}")
    retained = log(client, deal_id=deal["id"])
    assert retained["contact"]["deleted"] is True and retained["contact_id"] == one["id"]
    patch(client, "deals", deal["id"], main_contact_id=two["id"])
    new = log(client, deal_id=deal["id"])
    assert new["contact_id"] == two["id"]
    assert old["id"] in [row["id"] for row in detail(client, "contacts", one["id"])["timeline"]]
    assert [row["id"] for row in detail(client, "contacts", two["id"])["timeline"]] == [new["id"]]


@pytest.mark.parametrize("changes", [
    {}, {"type": "stage_change"}, {"description": " "}, {"occurred_at": "2026-12-19T09:00:00"},
    {"occurred_at": 1660000000}, {"follow_up_date": "2026-02-31"}, {"from_stage": "new"},
])
def test_invalid_activity_inputs(client, linked, changes):
    _, one, _, deal = linked
    body = {"description": "Note", **changes}
    if changes:
        body["contact_id"] = one["id"]
    assert client.post("/api/activities", json=body).status_code == 422


def test_ambiguous_source_deleted_parent_and_system_immutability(client, linked):
    _, one, _, deal = linked
    body = {"description": "Note", "contact_id": one["id"], "deal_id": deal["id"]}
    assert client.post("/api/activities", json=body).status_code == 422
    patch(client, "deals", deal["id"], stage="qualified")
    event = detail(client, "deals", deal["id"])["timeline"][0]
    assert client.patch(f"/api/activities/{event['id']}", json={"description": "Forgery"}).status_code == 409
    assert client.patch(f"/api/activities/{event['id']}", json={"type": "note"}).status_code == 409
    assert client.patch(f"/api/activities/{event['id']}", json={"follow_up_date": "2027-01-01"}).status_code == 409
    client.delete(f"/api/contacts/{one['id']}")
    client.delete(f"/api/deals/{deal['id']}")
    for source in ({"contact_id": one["id"]}, {"deal_id": deal["id"]}):
        assert client.post("/api/activities", json={"description": "Note", **source}).status_code == 409


def test_task_completion_reset_clear_and_timeline_order(client, linked):
    _, one, _, deal = linked
    first = log(client, deal_id=deal["id"], occurred_at="2026-12-18T10:00:00Z")
    task = log(client, deal_id=deal["id"], occurred_at="2026-12-19T09:00:00Z", follow_up_date="2026-12-19")
    newer_id = log(client, contact_id=one["id"], occurred_at="2026-12-19T09:00:00Z")
    assert [row["id"] for row in detail(client, "contacts", one["id"])["timeline"]] == [newer_id["id"], task["id"], first["id"]]
    completed = patch(client, "activities", task["id"], follow_up_done=True)
    assert completed["follow_up_done"] is True
    assert patch(client, "activities", task["id"], follow_up_date="2027-01-01")["follow_up_done"] is True
    assert patch(client, "activities", task["id"], follow_up_done=False)["follow_up_done"] is False
    patch(client, "activities", task["id"], follow_up_done=True)
    cleared = patch(client, "activities", task["id"], follow_up_date=None)
    assert cleared["follow_up_done"] is False and cleared["follow_up_date"] is None
    assert client.patch(f"/api/activities/{task['id']}", json={"follow_up_done": True}).status_code == 422
    assert client.patch(f"/api/activities/{task['id']}", json={"contact_id": one["id"]}).status_code == 422
    assert client.patch(f"/api/activities/{task['id']}", json={"occurred_at": None}).status_code == 422
    client.delete(f"/api/activities/{task['id']}")
    assert client.patch(f"/api/activities/{task['id']}", json={"description": "Deleted"}).status_code == 409
    assert next(row for row in detail(client, "deals", deal["id"])["timeline"] if row["id"] == task["id"])["deleted_at"]
