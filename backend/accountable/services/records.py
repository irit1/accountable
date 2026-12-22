"""Shared CRUD, retained ID lookups and record views."""

import sqlalchemy as sa

from accountable.errors import ApiError
from accountable.tables import contacts, deals, organizations


def invalid(field, message):
    return ApiError(422, "invalid_input", "Check the supplied details.", {field: message})


def lookup(connection, table, record_id, *, active=False):
    row = connection.execute(sa.select(table).where(table.c.id == record_id)).mappings().one_or_none()
    if row is None:
        raise ApiError(404, "not_found", "This record could not be found.")
    if active and row["deleted_at"] is not None:
        raise ApiError(409, "record_deleted", "This record has been deleted.")
    return dict(row)


def select_rows(connection, table, *conditions, active=False, order_by=None):
    query = sa.select(table).where(*conditions)
    if active:
        query = query.where(table.c.deleted_at.is_(None))
    if order_by is None:
        order_by = (table.c.id,)
    return [dict(row) for row in connection.execute(query.order_by(*order_by)).mappings()]


def insert_record(connection, table, fields, now):
    result = connection.execute(table.insert().values(
        created_at=now, updated_at=now, deleted_at=None, **fields,
    ))
    return lookup(connection, table, result.inserted_primary_key[0])


def update_record(connection, table, old, changes, now):
    changes = {key: value for key, value in changes.items() if old[key] != value}
    if not changes:
        return old
    connection.execute(table.update().where(table.c.id == old["id"]).values(updated_at=now, **changes))
    return {**old, **changes, "updated_at": now}


def summary(row, *, contact=False):
    if row is None:
        return None
    result = {"id": row["id"], "name": row["name"], "deleted": row["deleted_at"] is not None}
    if contact:
        result["is_relevant"] = row["is_relevant"]
    return result


class Views:
    """Load relationship summaries once per read, including retained references."""

    def __init__(self, connection):
        self.connection = connection
        self.organizations = {row["id"]: row for row in select_rows(connection, organizations)}
        self.contacts = {row["id"]: row for row in select_rows(connection, contacts)}
        self.deals = {row["id"]: row for row in select_rows(connection, deals)}

    def organization(self, row):
        org_id = row["id"]
        return {
            **row,
            "contacts_count": sum(c["organization_id"] == org_id and c["deleted_at"] is None for c in self.contacts.values()),
            "deals_count": sum(d["organization_id"] == org_id and d["deleted_at"] is None for d in self.deals.values()),
        }

    def contact(self, row):
        return {**row, "organization": summary(self.organizations[row["organization_id"]])}

    def deal(self, row):
        return {
            **row,
            "organization": summary(self.organizations[row["organization_id"]]),
            "main_contact": summary(self.contacts.get(row["main_contact_id"]), contact=True),
            "value_cents": str(row["value_cents"]),
        }

    def activity(self, row):
        return {
            **row,
            "contact": summary(self.contacts.get(row["contact_id"]), contact=True),
            "deal": summary(self.deals.get(row["deal_id"])),
        }


def list_organizations(connection):
    views = Views(connection)
    return [views.organization(row) for row in views.organizations.values() if row["deleted_at"] is None]


def list_contacts(connection):
    views = Views(connection)
    return [views.contact(row) for row in views.contacts.values() if row["deleted_at"] is None]


def list_deals(connection):
    views = Views(connection)
    return [views.deal(row) for row in views.deals.values() if row["deleted_at"] is None]


def related_to(rows, field, record):
    return [
        row for row in rows
        if row[field] == record["id"] and (record["deleted_at"] is not None or row["deleted_at"] is None)
    ]


def organization_detail(connection, record_id):
    record = lookup(connection, organizations, record_id)
    views = Views(connection)
    return {
        "record": views.organization(record),
        "contacts": [views.contact(row) for row in related_to(views.contacts.values(), "organization_id", record)],
        "deals": [views.deal(row) for row in related_to(views.deals.values(), "organization_id", record)],
    }


def contact_detail(connection, record_id):
    from accountable.services.activities import timeline

    record = lookup(connection, contacts, record_id)
    views = Views(connection)
    return {
        "record": views.contact(record),
        "deals": [views.deal(row) for row in related_to(views.deals.values(), "main_contact_id", record)],
        "timeline": timeline(connection, contact_id=record_id, views=views),
    }


def deal_detail(connection, record_id):
    from accountable.services.activities import timeline

    record = lookup(connection, deals, record_id)
    views = Views(connection)
    return {"record": views.deal(record), "timeline": timeline(connection, deal_id=record_id, views=views)}


def create_organization(connection, fields, now):
    return Views(connection).organization(insert_record(connection, organizations, fields, now))


def edit_organization(connection, record_id, fields, now):
    old = lookup(connection, organizations, record_id, active=True)
    return Views(connection).organization(update_record(connection, organizations, old, fields, now))


def create_contact(connection, fields, now):
    from accountable.services.relationships import require_organization

    require_organization(connection, fields["organization_id"])
    row = insert_record(connection, contacts, fields, now)
    return Views(connection).contact(row)


def edit_contact(connection, record_id, fields, now):
    from accountable.services.relationships import validate_contact_change

    old = lookup(connection, contacts, record_id, active=True)
    validate_contact_change(connection, old, fields)
    row = update_record(connection, contacts, old, fields, now)
    return Views(connection).contact(row)
