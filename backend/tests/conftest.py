from datetime import date, datetime, timezone

import pytest
from fastapi.testclient import TestClient

from accountable.clock import Clock
from accountable.db import DEFAULT_DB, Database
from accountable.main import create_app
from accountable.sample_data import mark_initialized
from accountable.tables import activities, contacts, deals, organizations


class FixedClock(Clock):
    def __init__(self):
        self.day = date(2026, 12, 19)
        self.instant = datetime(2026, 12, 19, 9, 0, 0, tzinfo=timezone.utc)

    def today(self):
        return self.day

    def now(self):
        return self.instant


@pytest.fixture
def clock():
    return FixedClock()


@pytest.fixture
def database(tmp_path):
    path = (tmp_path / "test.db").resolve()
    assert path != DEFAULT_DB.resolve()
    database = Database(path)
    try:
        database.migrate()
        yield database
    finally:
        database.close()


@pytest.fixture
def client(database, clock):
    with database.write() as connection:
        mark_initialized(connection)
    app = create_app(database.path, clock=clock, frontend_port=5199, backend_port=8799)
    with TestClient(app, base_url="http://127.0.0.1:8799", raise_server_exceptions=False) as client:
        yield client


@pytest.fixture
def factory(clock):
    class Factory:
        def insert(self, connection, table, **fields):
            values = {
                "created_at": clock.now(),
                "updated_at": clock.now(),
                "deleted_at": None,
                **fields,
            }
            return connection.execute(table.insert().values(**values)).inserted_primary_key[0]

        def organization(self, connection, **fields):
            return self.insert(connection, organizations, **{"name": "Horizon Works", **fields})

        def contact(self, connection, organization_id, **fields):
            return self.insert(connection, contacts, **{
                "name": "Jordan Lee", "organization_id": organization_id,
                "status": "lead", "is_relevant": True, **fields,
            })

        def deal(self, connection, organization_id, **fields):
            return self.insert(connection, deals, **{
                "name": "Warehouse renewal", "organization_id": organization_id,
                "stage": "new", "value_cents": 12501, "probability": 10,
                "position": 0, "expected_close_date": date(2026, 12, 31), **fields,
            })

        def activity(self, connection, **fields):
            return self.insert(connection, activities, **{
                "type": "note", "description": "Left a message.",
                "occurred_at": clock.now(), "follow_up_done": False, **fields,
            })

    return Factory()
