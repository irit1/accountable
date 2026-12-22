"""Idempotent soft deletion and confirmation impact."""

import sqlalchemy as sa

from accountable.services.records import lookup
from accountable.tables import activities, contacts, deals, organizations


def count(connection, table, *conditions):
    return connection.scalar(sa.select(sa.func.count()).select_from(table).where(table.c.deleted_at.is_(None), *conditions))


def outstanding(row):
    return row["deleted_at"] is None and row["follow_up_date"] is not None and not row["follow_up_done"]


def impact(connection, table, record_id):
    row = lookup(connection, table, record_id)
    result = {"id": record_id}
    if table is activities:
        return {**result, "label": row["description"], "type": row["type"], "outstanding": outstanding(row)}
    result["label"] = row["name"]
    if table is organizations:
        result.update(
            contacts_count=count(connection, contacts, contacts.c.organization_id == record_id),
            deals_count=count(connection, deals, deals.c.organization_id == record_id),
        )
    elif table is contacts:
        result.update(
            deals_count=count(connection, deals, deals.c.main_contact_id == record_id),
            activities_count=count(connection, activities, activities.c.contact_id == record_id),
        )
    elif table is deals:
        result.update(
            activities_count=count(connection, activities, activities.c.deal_id == record_id),
            outstanding_tasks_count=count(connection, activities, activities.c.deal_id == record_id,
                                         activities.c.follow_up_date.is_not(None), activities.c.follow_up_done.is_(False)),
        )
    return result


def delete(connection, table, record_id, now):
    row = lookup(connection, table, record_id)
    deleted_at = row["deleted_at"]
    if deleted_at is None:
        connection.execute(table.update().where(table.c.id == record_id).values(deleted_at=now))
        deleted_at = now
    return {"id": record_id, "deleted_at": deleted_at, "deleted": True}
