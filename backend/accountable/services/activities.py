"""Timeline reads and immutable stage-change history."""

from accountable.errors import ApiError
from accountable.services.records import Views, insert_record, invalid, lookup, select_rows, update_record
from accountable.tables import activities, contacts, deals


def timeline(connection, *, contact_id=None, deal_id=None, views=None):
    condition = activities.c.contact_id == contact_id if contact_id is not None else activities.c.deal_id == deal_id
    rows = select_rows(
        connection, activities, condition,
        order_by=(activities.c.occurred_at.desc(), activities.c.id.desc()),
    )
    views = views or Views(connection)
    return [views.activity(row) for row in rows]


def insert_stage_change(connection, deal_id, previous, destination, now):
    return insert_record(connection, activities, {
        "type": "stage_change",
        "contact_id": None,
        "deal_id": deal_id,
        "description": f"Moved from {previous.capitalize()} to {destination.capitalize()}",
        "occurred_at": now,
        "from_stage": previous,
        "to_stage": destination,
        "follow_up_date": None,
        "follow_up_done": False,
    }, now)["id"]


def create_activity(connection, fields, now):
    contact_id = fields.get("contact_id")
    deal_id = fields.get("deal_id")
    if (contact_id is None) == (deal_id is None):
        raise invalid("contact_id", "Choose exactly one source contact or deal.")
    if contact_id is not None:
        lookup(connection, contacts, contact_id, active=True)
    else:
        deal = lookup(connection, deals, deal_id, active=True)
        contact_id = deal["main_contact_id"]
    row = insert_record(connection, activities, {
        **fields,
        "contact_id": contact_id,
        "deal_id": deal_id,
        "occurred_at": fields.get("occurred_at") or now,
        "follow_up_done": False,
        "from_stage": None,
        "to_stage": None,
    }, now)
    return Views(connection).activity(row)


def edit_activity(connection, record_id, changes, now):
    old = lookup(connection, activities, record_id, active=True)
    if old["type"] == "stage_change":
        raise ApiError(409, "system_activity", "Stage-change activities cannot be edited.")
    changes = dict(changes)
    date = changes.get("follow_up_date", old["follow_up_date"])
    if date is None:
        if changes.get("follow_up_done") and "follow_up_date" not in changes:
            raise invalid("follow_up_done", "Choose a follow-up date before marking it done.")
        changes["follow_up_done"] = False
    return Views(connection).activity(update_record(connection, activities, old, changes, now))
