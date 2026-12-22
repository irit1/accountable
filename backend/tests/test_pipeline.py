"""Persisted board ordering and exact totals."""


import sqlalchemy as sa

from accountable.services import activities
from accountable.tables import deals

from test_records import create, detail, new_deal, patch


def board(client):
    response = client.get("/api/pipeline")
    assert response.status_code == 200
    return response.json()


def stage_ids(snapshot, stage):
    column = next(column for column in snapshot["columns"] if column["stage"] == stage)
    assert [row["position"] for row in column["items"]] == list(range(len(column["items"])))
    return [row["id"] for row in column["items"]]


def move(client, record_id, source, destination, index, **fields):
    response = client.post(f"/api/deals/{record_id}/move", json={
        "source_stage": source, "stage": destination, "destination_index": index, **fields,
    })
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["pipeline"] == board(client)
    return result


def test_six_columns_append_and_all_insertion_slots(client, database):
    org = create(client, "organizations", name="Company")
    new = [new_deal(client, org["id"], name=f"New {i}")["id"] for i in range(3)]
    qualified = [new_deal(client, org["id"], stage="qualified", name=f"Qualified {i}")["id"] for i in range(3)]
    for stage in ("proposal", "negotiation", "won", "lost"):
        new_deal(client, org["id"], stage=stage, expected_close_date=None if stage in ("won", "lost") else "2027-01-03")
    snapshot = board(client)
    assert [column["stage"] for column in snapshot["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert stage_ids(snapshot, "new") == new
    assert stage_ids(move(client, new[2], "new", "new", 0)["pipeline"], "new") == [new[2], new[0], new[1]]
    assert stage_ids(move(client, new[2], "new", "new", 1)["pipeline"], "new") == [new[0], new[2], new[1]]
    assert stage_ids(move(client, new[2], "new", "new", 2)["pipeline"], "new") == new
    result = move(client, new[0], "new", "qualified", 0)
    assert stage_ids(result["pipeline"], "qualified") == [new[0], *qualified]
    assert stage_ids(result["pipeline"], "new") == new[1:]
    result = move(client, new[1], "new", "qualified", 2)
    assert stage_ids(result["pipeline"], "qualified") == [new[0], qualified[0], new[1], *qualified[1:]]
    result = move(client, new[2], "new", "qualified", 5)
    assert stage_ids(result["pipeline"], "qualified")[-1] == new[2]
    result = move(client, qualified[1], "qualified", "new", 0)
    assert stage_ids(result["pipeline"], "new") == [qualified[1]]
    patch(client, "deals", qualified[1], stage="qualified")
    assert stage_ids(board(client), "qualified")[-1] == qualified[1]
    database.engine.dispose()
    with database.read() as connection:
        stored = connection.execute(sa.select(deals.c.id).where(deals.c.stage == "qualified").order_by(deals.c.position, deals.c.id)).scalars().all()
    assert stored == stage_ids(board(client), "qualified")


def test_tied_legacy_positions_sort_by_id(client, database, factory):
    with database.write() as connection:
        org = factory.organization(connection)
        ids = [factory.deal(connection, org, position=4) for _ in range(3)]
    column = board(client)["columns"][0]
    assert [row["id"] for row in column["items"]] == ids
    result = move(client, ids[2], "new", "new", 0)
    assert stage_ids(result["pipeline"], "new") == [ids[2], ids[0], ids[1]]


def test_stale_bad_position_and_deleted_deal_leave_board(client, database, clock):
    org = create(client, "organizations", name="Company")
    row = new_deal(client, org["id"])
    url = f"/api/deals/{row['id']}/move"
    old = board(client)
    assert client.post(url, json={"source_stage": "proposal", "stage": "qualified", "destination_index": 0}).status_code == 409
    for index in (-1, 1, 0.5):
        assert client.post(url, json={"source_stage": "new", "stage": "new", "destination_index": index}).status_code == 422
    assert board(client) == old and detail(client, "deals", row["id"])["timeline"] == []
    with database.write() as connection:
        connection.execute(deals.update().where(deals.c.id == row["id"]).values(deleted_at=clock.now()))
    assert client.post(url, json={"source_stage": "new", "stage": "won", "destination_index": 0}).status_code == 409


def test_totals_and_same_stage_override_and_reopening(client):
    org = create(client, "organizations", name="Company")
    a = new_deal(client, org["id"], value_cents="5")
    b = new_deal(client, org["id"], value_cents="5")
    c = new_deal(client, org["id"], stage="qualified", value_cents="12501")
    snapshot = board(client)
    assert snapshot["open_totals"] == {"count": 3, "value_cents": "12511", "expected_revenue_cents": "3127"}
    patch(client, "deals", a["id"], probability=30)
    reordered = move(client, a["id"], "new", "new", 1)
    assert reordered["deal"]["probability"] == 30
    assert reordered["stage_change_activity_id"] is None and detail(client, "deals", a["id"])["timeline"] == []
    closed = move(client, c["id"], "qualified", "won", 0)
    assert closed["pipeline"]["open_totals"] == {"count": 2, "value_cents": "10", "expected_revenue_cents": "3"}
    assert closed["pipeline"]["columns"][4]["expected_revenue_cents"] is None
    assert closed["deal"]["actual_close_date"] == "2026-12-19"
    url = f"/api/deals/{c['id']}/move"
    assert client.post(url, json={"source_stage": "won", "stage": "proposal", "destination_index": 0}).status_code == 422
    assert board(client) == closed["pipeline"]
    reopened = move(client, c["id"], "won", "proposal", 0, expected_close_date="2027-01-02")
    assert reopened["deal"]["actual_close_date"] is None and reopened["deal"]["probability"] == 50
    assert reopened["pipeline"]["open_totals"]["expected_revenue_cents"] == "6254"


def test_failed_board_move_rolls_back_positions(client, monkeypatch):
    org = create(client, "organizations", name="Company")
    row = new_deal(client, org["id"])
    new_deal(client, org["id"])
    new_deal(client, org["id"], stage="qualified")
    original = activities.insert_stage_change

    def fail(*args):
        original(*args)
        raise RuntimeError("injected")

    monkeypatch.setattr(activities, "insert_stage_change", fail)
    old = board(client)
    response = client.post(f"/api/deals/{row['id']}/move", json={
        "source_stage": "new", "stage": "qualified", "destination_index": 0,
    })
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "internal_error"
    assert "injected" not in response.text
    assert board(client) == old
    assert detail(client, "deals", row["id"])["timeline"] == []
