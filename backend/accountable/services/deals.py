"""Atomic deal creation, edits and board placement."""

import sqlalchemy as sa

from accountable.errors import ApiError
from accountable.services import activities
from accountable.services.records import Views, insert_record, invalid, lookup, select_rows, update_record
from accountable.services.relationships import validate_deal_links
from accountable.tables import OPEN_STAGES, STAGE_PROBABILITIES, deals


def column_rows(connection, stage, *, exclude_id=None):
    conditions = [deals.c.stage == stage]
    if exclude_id is not None:
        conditions.append(deals.c.id != exclude_id)
    return select_rows(connection, deals, *conditions, active=True, order_by=(deals.c.position, deals.c.id))


def renumber(connection, rows, now):
    for index, row in enumerate(rows):
        if row["position"] != index:
            connection.execute(deals.update().where(deals.c.id == row["id"]).values(position=index, updated_at=now))


def create_deal(connection, fields, today, now):
    validate_deal_links(connection, fields)
    stage = fields["stage"]
    expected = fields.get("expected_close_date")
    if stage in OPEN_STAGES:
        if expected is None:
            raise invalid("expected_close_date", "Choose an expected close date.")
        actual = None
    else:
        if expected is not None:
            raise invalid("expected_close_date", "A new closed deal does not have an expected close date.")
        actual = today
    rows = column_rows(connection, stage)
    renumber(connection, rows, now)
    row = insert_record(connection, deals, {
        **fields,
        "value_cents": int(fields["value_cents"]),
        "probability": STAGE_PROBABILITIES[stage],
        "expected_close_date": expected,
        "actual_close_date": actual,
        "position": len(rows),
    }, now)
    return Views(connection).deal(row)


def business_changes(old, fields, today):
    stage = fields.get("stage", old["stage"])
    changed = stage != old["stage"]
    open_stage = stage in OPEN_STAGES
    was_open = old["stage"] in OPEN_STAGES
    default = STAGE_PROBABILITIES[stage]
    probability = default if changed or not open_stage else fields.get("probability", old["probability"])
    if "probability" in fields and (changed or not open_stage) and fields["probability"] != probability:
        raise invalid("probability", f"The {stage.capitalize()} stage requires {probability}% probability.")

    if open_stage:
        expected = fields.get("expected_close_date", old["expected_close_date"] if was_open else None)
        if expected is None:
            raise invalid("expected_close_date", "Choose a new expected close date." if not was_open else "Choose an expected close date.")
        if fields.get("actual_close_date") is not None:
            raise invalid("actual_close_date", "Open deals have an expected close date.")
        actual = None
    else:
        expected = old["expected_close_date"]
        if "expected_close_date" in fields and fields["expected_close_date"] != expected:
            raise invalid("expected_close_date", "The saved expected date is retained for a closed deal.")
        if changed:
            if fields.get("actual_close_date") is not None:
                raise invalid("actual_close_date", "The actual close date is set when the stage changes.")
            actual = today
        else:
            actual = fields.get("actual_close_date", old["actual_close_date"])
            if actual is None or actual > today:
                raise invalid("actual_close_date", "Choose an actual close date on or before today.")

    result = {
        **fields, "stage": stage, "probability": probability,
        "expected_close_date": expected, "actual_close_date": actual,
    }
    if "value_cents" in fields:
        result["value_cents"] = int(fields["value_cents"])
    return result


def edit_deal(connection, record_id, fields, today, now, *, source_stage=None, destination_index=None):
    old = lookup(connection, deals, record_id, active=True)
    if source_stage is not None and source_stage != old["stage"]:
        raise ApiError(409, "stale_stage", "This deal has moved. Refresh the pipeline and try again.")
    if destination_index is not None and "expected_close_date" in fields:
        if old["stage"] in OPEN_STAGES or fields.get("stage") not in OPEN_STAGES:
            raise invalid("expected_close_date", "Choose an expected date only when reopening a closed deal.")
    validate_deal_links(connection, fields, old)
    changes = business_changes(old, fields, today)
    destination = changes["stage"]
    stage_changed = destination != old["stage"]
    event_id = None

    if stage_changed or destination_index is not None:
        destination_rows = column_rows(connection, destination, exclude_id=record_id)
        index = len(destination_rows) if destination_index is None else destination_index
        if not 0 <= index <= len(destination_rows):
            raise invalid("destination_index", "Choose an available position in the destination stage.")
        changes["position"] = index
        saved = update_record(connection, deals, old, changes, now)
        destination_rows.insert(index, saved)
        renumber(connection, destination_rows, now)
        if stage_changed:
            renumber(connection, column_rows(connection, old["stage"]), now)
            event_id = activities.insert_stage_change(connection, record_id, old["stage"], destination, now)
    else:
        update_record(connection, deals, old, changes, now)

    return Views(connection).deal(lookup(connection, deals, record_id)), event_id
