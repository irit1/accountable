"""Controlled browser fixture operations, restricted to owned temporary databases."""

import argparse



import sqlalchemy as sa

from accountable.clock import Clock
from accountable.db import Database, disposable_test_path
from accountable.sample_data import DOMAIN_TABLES, mark_initialized, reset
from accountable.services import records
from accountable.tables import activities, contacts, deals, organizations
from accountable.services import deals as deal_service
from accountable.schemas import DealCreate


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("database")
    parser.add_argument("mode", choices=("sample", "empty", "performance"))
    args = parser.parse_args()
    db = Database(disposable_test_path(args.database))
    clock = Clock()
    try:
        db.migrate()
        if args.mode == "sample":
            reset(db, clock)
            return
        with db.write() as connection:
            for table in DOMAIN_TABLES:
                connection.execute(table.delete())
            mark_initialized(connection)
            if args.mode == "performance":
                orgs = [records.insert_record(connection, organizations, {"name": f"Company {i}"}, clock.now()) for i in range(80)]
                people = [records.insert_record(connection, contacts, {"name": f"Contact {i}", "organization_id": orgs[i % 80]["id"]}, clock.now()) for i in range(150)]
                for i in range(170):
                    stage = ("new", "qualified", "proposal", "negotiation")[i % 4]
                    row = deal_service.create_deal(connection, DealCreate(name=f"Deal {i}", organization_id=orgs[i % 80]["id"], stage=stage, value_cents=str(250000 + i * 100), expected_close_date=clock.today()).model_dump(), clock.today(), clock.now())
                    if i >= 140:
                        connection.execute(deals.update().where(deals.c.id == row["id"]).values(deleted_at=clock.now()))
                for i in range(200):
                    records.insert_record(connection, activities, {"type": "note", "description": f"Activity {i}", "contact_id": people[i % 150]["id"], "occurred_at": clock.now()}, clock.now())
                for table in (contacts, activities):
                    ids = connection.execute(sa.select(table.c.id).order_by(table.c.id.desc()).limit(35)).scalars().all()
                    connection.execute(table.update().where(table.c.id.in_(ids)).values(deleted_at=clock.now()))
    finally:
        db.close()


if __name__ == "__main__":
    main()
