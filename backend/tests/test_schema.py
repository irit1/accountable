from datetime import date, datetime, timedelta, timezone

import pytest
import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError, StatementError

from accountable import db as db_module
from accountable.db import Database
from accountable.tables import activities, app_metadata, contacts, deals, organizations


def test_fresh_migration_has_all_tables_constraints_and_indexes(database):
    inspector = sa.inspect(database.engine)
    assert set(inspector.get_table_names()) == {
        "alembic_version", "app_metadata", "organizations", "contacts", "deals", "activities",
    }
    expected_indexes = {
        "organizations": {("deleted_at",)},
        "contacts": {
            ("organization_id", "deleted_at"), ("status", "deleted_at"),
            ("is_relevant", "deleted_at"),
        },
        "deals": {
            ("organization_id", "deleted_at"), ("main_contact_id", "deleted_at"),
            ("stage", "deleted_at", "position"), ("stage", "deleted_at", "actual_close_date"),
        },
        "activities": {
            ("contact_id", "occurred_at"), ("deal_id", "occurred_at"),
            ("deleted_at", "occurred_at"), ("deleted_at", "follow_up_done", "follow_up_date"),
        },
    }
    for table, indexes in expected_indexes.items():
        assert {tuple(index["column_names"]) for index in inspector.get_indexes(table)} == indexes
        names = {check["name"] for check in inspector.get_check_constraints(table)}
        assert {"positive_id", "created_at_utc", "updated_at_utc", "deleted_at_utc"} <= names
    for table, column, parent in [
        ("contacts", "organization_id", "organizations"),
        ("deals", "organization_id", "organizations"),
        ("deals", "main_contact_id", "contacts"),
        ("activities", "contact_id", "contacts"),
        ("activities", "deal_id", "deals"),
    ]:
        key = next(fk for fk in inspector.get_foreign_keys(table) if fk["constrained_columns"] == [column])
        assert key["referred_table"] == parent
        assert key["options"]["ondelete"] == "RESTRICT"
    with database.read() as connection:
        assert connection.scalar(sa.select(sa.func.count()).select_from(app_metadata)) == 0


@pytest.fixture
def parents(database, factory):
    with database.write() as connection:
        organization_id = factory.organization(connection)
        contact_id = factory.contact(connection, organization_id)
        deal_id = factory.deal(connection, organization_id)
        return organization_id, contact_id, deal_id


@pytest.mark.parametrize("fields", [
    {"organization_id": None},
    {"organization_id": 9999},
    {"main_contact_id": 9999},
    {"stage": "invalid"},
    {"probability": -1},
    {"probability": 101},
    {"probability": 0.1},
    {"value_cents": -1},
    {"value_cents": 1.5},
    {"position": -1},
    {"position": 0.5},
    {"expected_close_date": None},
    {"expected_close_date": sa.literal("2026-02-31")},
    {"actual_close_date": date(2026, 12, 18)},
    {"stage": "won", "probability": 100},
    {"stage": "won", "probability": 75, "actual_close_date": date(2026, 12, 19)},
    {"stage": "lost", "probability": 10, "actual_close_date": date(2026, 12, 19)},
])
def test_deal_constraints(database, factory, parents, fields):
    with pytest.raises(IntegrityError), database.write() as connection:
        factory.deal(connection, **{"organization_id": parents[0], **fields})


@pytest.mark.parametrize("fields", [
    {"organization_id": None},
    {"organization_id": 9999},
    {"name": " "},
    {"status": "prospect"},
    {"is_relevant": sa.literal(2)},
])
def test_contact_constraints(database, factory, parents, fields):
    with pytest.raises(IntegrityError), database.write() as connection:
        factory.contact(connection, **{"organization_id": parents[0], **fields})


@pytest.mark.parametrize("fields", [
    {"contact_id": None, "deal_id": None},
    {"contact_id": 9999},
    {"deal_id": 9999},
    {"type": "meeting"},
    {"description": " "},
    {"follow_up_done": True},
    {"follow_up_date": sa.literal("2026-02-30")},
    {"from_stage": "new"},
    {"to_stage": "new"},
])
def test_user_activity_constraints(database, factory, parents, fields):
    with pytest.raises(IntegrityError), database.write() as connection:
        factory.activity(connection, **{"contact_id": parents[1], **fields})


@pytest.mark.parametrize("fields", [
    {"contact_id": 1},
    {"deal_id": None},
    {"from_stage": None},
    {"to_stage": None},
    {"from_stage": "invalid"},
    {"to_stage": "invalid"},
    {"to_stage": "new"},
    {"follow_up_date": date(2026, 12, 20)},
    {"follow_up_done": True},
])
def test_stage_change_constraints(database, factory, parents, fields):
    with pytest.raises(IntegrityError), database.write() as connection:
        factory.activity(connection, **{
            "deal_id": parents[2], "type": "stage_change",
            "from_stage": "new", "to_stage": "proposal", **fields,
        })


def test_foreign_keys_on_new_connection_and_restrict_physical_deletion(database, factory, parents):
    database.engine.dispose()
    with pytest.raises(IntegrityError), database.write() as connection:
        factory.contact(connection, 9999)
    with pytest.raises(IntegrityError), database.write() as connection:
        connection.execute(organizations.delete().where(organizations.c.id == parents[0]))


def test_round_trip_dates_amounts_optional_fields_and_utc(database, factory, clock):
    local = datetime(2026, 12, 19, 11, 0, 0, 123456, tzinfo=timezone(timedelta(hours=2)))
    with database.write() as connection:
        org_id = factory.organization(connection, created_at=local)
        deal_id = factory.deal(connection, org_id, value_cents=2**63 - 1)
        activity_id = factory.activity(connection, deal_id=deal_id, occurred_at=local)
    with database.read() as connection:
        org = connection.execute(sa.select(organizations).where(organizations.c.id == org_id)).mappings().one()
        deal = connection.execute(sa.select(deals).where(deals.c.id == deal_id)).mappings().one()
        activity = connection.execute(sa.select(activities).where(activities.c.id == activity_id)).mappings().one()
        assert org["website"] is None and org["notes"] is None
        assert org["created_at"] == activity["occurred_at"] == local.astimezone(timezone.utc)
        assert activity["occurred_at"].tzinfo == timezone.utc
        assert deal["main_contact_id"] is None and deal["actual_close_date"] is None
        assert deal["expected_close_date"] == date(2026, 12, 31)
        assert deal["value_cents"] == 2**63 - 1
        assert connection.scalar(sa.select(sa.cast(organizations.c.created_at, sa.String))) == "2026-12-19T09:00:00.123456Z"
        assert connection.scalar(sa.select(sa.cast(deals.c.expected_close_date, sa.String))) == "2026-12-31"
    with database.write() as connection:
        connection.execute(organizations.update().where(organizations.c.id == org_id).values(deleted_at=clock.now()))
        next_id = factory.organization(connection)
        assert next_id > org_id
    with pytest.raises(StatementError), database.write() as connection:
        factory.organization(connection, created_at=datetime(2026, 12, 19, 9, 0))


def test_write_rollback_and_repeated_migration_preserve_retained_rows(database, factory, clock):
    with database.write() as connection:
        org_id = factory.organization(connection, deleted_at=clock.now(), notes="Retained")
        contact_id = factory.contact(connection, org_id)
        deal_id = factory.deal(connection, org_id, main_contact_id=contact_id)
        factory.activity(connection, deal_id=deal_id, contact_id=contact_id)
    with pytest.raises(RuntimeError, match="injected"), database.write() as connection:
        connection.execute(organizations.update().values(notes="Changed"))
        factory.organization(connection)
        raise RuntimeError("injected")
    database.migrate()
    with database.read() as connection:
        org = connection.execute(sa.select(organizations)).mappings().one()
        assert org["id"] == org_id and org["notes"] == "Retained" and org["deleted_at"] == clock.now()
        assert connection.scalar(sa.select(deals.c.main_contact_id)) == contact_id
        assert connection.scalar(sa.select(activities.c.deal_id)) == deal_id


def test_failed_fresh_migration_rolls_back_schema(tmp_path, monkeypatch):
    database = Database(tmp_path / "failed.db")
    real_upgrade = db_module.command.upgrade

    def fail_after_upgrade(config, revision):
        real_upgrade(config, revision)
        raise RuntimeError("injected migration failure")

    with monkeypatch.context() as patch:
        patch.setattr(db_module.command, "upgrade", fail_after_upgrade)
        with pytest.raises(RuntimeError, match="injected"):
            database.migrate()
    assert sa.inspect(database.engine).get_table_names() == []
    database.migrate()
    assert "deals" in sa.inspect(database.engine).get_table_names()
    database.close()


def test_failed_migration_preserves_existing_rows(database, factory, clock, monkeypatch):
    with database.write() as connection:
        org_id = factory.organization(connection, deleted_at=clock.now(), notes="Saved")

    def fail(config, revision):
        connection = config.attributes["connection"]
        connection.execute(organizations.update().values(notes="Bad migration"))
        sa.Table("new_schema", sa.MetaData(), sa.Column("id", sa.Integer)).create(connection)
        raise RuntimeError("injected migration failure")

    with monkeypatch.context() as patch:
        patch.setattr(db_module.command, "upgrade", fail)
        with pytest.raises(RuntimeError, match="injected"):
            database.migrate()
    with database.read() as connection:
        assert connection.scalar(sa.select(organizations.c.notes).where(organizations.c.id == org_id)) == "Saved"
    assert "new_schema" not in sa.inspect(database.engine).get_table_names()


def test_metadata_is_ready_after_migration(client):
    response = client.get("/api/meta")
    assert response.status_code == 200
    meta = response.json()
    assert meta["today"] == "2026-12-19"
    assert [item["stage"] for item in meta["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [item["default_probability"] for item in meta["stages"]] == [10, 25, 50, 75, 100, 0]
    assert meta["contact_statuses"] == ["lead", "qualified", "customer"]
    assert meta["activity_types"] == ["note", "call", "email"]


def test_local_request_boundary(client):
    assert client.get("/api/meta", headers={"Host": "malicious.example"}).status_code == 403
    response = client.post("/api/organizations", json={}, headers={"Origin": "https://malicious.example"})
    assert response.status_code == 403 and response.json()["error"]["code"] == "invalid_origin"
    response = client.post("/api/organizations", content="bad")
    assert response.status_code == 400 and response.json()["error"]["code"] == "invalid_content_type"
    assert client.get("/api/unknown").json()["error"]["code"] == "not_found"


def test_database_path_is_rooted_and_requires_absolute_override(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("ACCOUNTABLE_DB", raising=False)
    assert db_module.database_path() == db_module.DEFAULT_DB
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "disposable.db"))
    assert db_module.database_path() == (tmp_path / "disposable.db").resolve()
    monkeypatch.setenv("ACCOUNTABLE_DB", "relative.db")
    with pytest.raises(ValueError, match="absolute path"):
        db_module.database_path()


def test_valid_closed_deals_and_structured_event(database, factory, parents, clock):
    organization_id, _, deal_id = parents
    with database.write() as connection:
        factory.deal(
            connection, organization_id, stage="won", probability=100,
            expected_close_date=None, actual_close_date=clock.today(),
        )
        factory.deal(
            connection, organization_id, stage="lost", probability=0,
            actual_close_date=clock.today(),
        )
        event_id = factory.activity(
            connection, deal_id=deal_id, type="stage_change",
            from_stage="qualified", to_stage="new",
            description="Moved from Qualified to New",
        )
    with database.read() as connection:
        event = connection.execute(
            sa.select(activities).where(activities.c.id == event_id)
        ).mappings().one()
        assert event["contact_id"] is None
        assert (event["from_stage"], event["to_stage"]) == ("qualified", "new")
        assert event["follow_up_date"] is None and not event["follow_up_done"]
