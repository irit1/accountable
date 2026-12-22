"""New assignment eligibility and rules for retained references."""

import sqlalchemy as sa

from accountable.errors import ApiError
from accountable.services.records import invalid
from accountable.tables import contacts, deals, organizations


def require_organization(connection, organization_id):
    row = connection.execute(sa.select(organizations).where(organizations.c.id == organization_id)).mappings().one_or_none()
    if row is None or row["deleted_at"] is not None:
        raise invalid("organization_id", "Choose an active organization.")
    return row


def require_contact(connection, contact_id, organization_id):
    row = connection.execute(sa.select(contacts).where(contacts.c.id == contact_id)).mappings().one_or_none()
    if (
        row is None or row["deleted_at"] is not None or not row["is_relevant"]
        or row["organization_id"] != organization_id
    ):
        raise invalid("main_contact_id", "Choose an active, relevant contact at this organization.")
    return row


def validate_contact_change(connection, old, fields):
    organization_id = fields.get("organization_id", old["organization_id"])
    if organization_id == old["organization_id"]:
        return
    require_organization(connection, organization_id)
    conflicts = connection.execute(
        sa.select(deals.c.id, deals.c.name).where(
            deals.c.main_contact_id == old["id"],
            deals.c.deleted_at.is_(None),
            deals.c.organization_id != organization_id,
        ).order_by(deals.c.id)
    ).mappings().all()
    if conflicts:
        raise ApiError(
            409, "relationship_conflict",
            "Clear or replace this contact on the affected deals before changing organization.",
            {"organization_id": "This contact is the main contact on deals at another organization."},
            conflicts=[dict(row) for row in conflicts],
        )


def validate_deal_links(connection, fields, old=None):
    organization_id = fields.get("organization_id") if old is None else fields.get("organization_id", old["organization_id"])
    main_contact_id = fields.get("main_contact_id") if old is None else fields.get("main_contact_id", old["main_contact_id"])
    organization_changed = old is None or old["organization_id"] != organization_id
    contact_changed = old is None or old["main_contact_id"] != main_contact_id
    if organization_changed:
        require_organization(connection, organization_id)
        if old is not None and old["main_contact_id"] is not None and "main_contact_id" not in fields:
            raise invalid("main_contact_id", "Clear or replace the main contact when changing organization.")
    if main_contact_id is not None and (organization_changed or contact_changed):
        require_organization(connection, organization_id)
        require_contact(connection, main_contact_id, organization_id)
