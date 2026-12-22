"""Persistent model. All foreign keys restrict physical deletion."""

from datetime import datetime, timezone

import sqlalchemy as sa
from sqlalchemy.types import TypeDecorator


STAGES = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES = STAGES[:4]
STAGE_PROBABILITIES = dict(zip(STAGES, (10, 25, 50, 75, 100, 0), strict=True))
CONTACT_STATUSES = ("lead", "qualified", "customer")
USER_ACTIVITY_TYPES = ("note", "call", "email")
MAX_CENTS = 2**63 - 1


class UTCDateTime(TypeDecorator):
    """Store canonical UTC ISO text, return timezone-aware datetimes."""

    impl = sa.String(27)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if not isinstance(value, datetime) or value.utcoffset() is None:
            raise ValueError("A timezone-aware datetime is required.")
        return value.astimezone(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")

    def process_result_value(self, value, dialect):
        return None if value is None else datetime.fromisoformat(value)


metadata = sa.MetaData()


def enum_check(column, choices):
    values = ", ".join(f"'{value}'" for value in choices)
    return f"{column} IN ({values})"


def integer_check(column, minimum, maximum):
    return f"typeof({column}) = 'integer' AND {column} BETWEEN {minimum} AND {maximum}"


def date_check(column):
    return (
        f"{column} IS NULL OR (date({column}, '+0 days') IS NOT NULL "
        f"AND date({column}, '+0 days') = {column} "
        f"AND substr({column}, 1, 4) <> '0000')"
    )


def timestamp_check(column):
    return f"{column} IS NULL OR (length({column}) = 27 AND {column} GLOB '????-??-??T??:??:??.??????Z')"


def common_columns():
    return [
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("created_at", UTCDateTime(), nullable=False),
        sa.Column("updated_at", UTCDateTime(), nullable=False),
        sa.Column("deleted_at", UTCDateTime(), nullable=True),
        sa.CheckConstraint("id > 0", name="positive_id"),
        *(sa.CheckConstraint(timestamp_check(field), name=f"{field}_utc")
          for field in ("created_at", "updated_at", "deleted_at")),
    ]


def name_column():
    return [
        sa.Column("name", sa.Text, nullable=False),
        sa.CheckConstraint("name = trim(name) AND length(name) > 0", name="nonblank_name"),
    ]


organizations = sa.Table(
    "organizations", metadata,
    *common_columns(),
    *name_column(),
    sa.Column("website", sa.Text),
    sa.Column("industry", sa.Text),
    sa.Column("notes", sa.Text),
    sqlite_autoincrement=True,
)

contacts = sa.Table(
    "contacts", metadata,
    *common_columns(),
    *name_column(),
    sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False),
    sa.Column("email", sa.Text),
    sa.Column("phone", sa.Text),
    sa.Column("job_title", sa.Text),
    sa.Column("status", sa.Text, nullable=False, server_default="lead"),
    sa.Column("is_relevant", sa.Boolean(create_constraint=True, name="valid_relevance"), nullable=False, server_default=sa.true()),
    sa.CheckConstraint(enum_check("status", CONTACT_STATUSES), name="valid_contact_status"),
    sqlite_autoincrement=True,
)

deals = sa.Table(
    "deals", metadata,
    *common_columns(),
    *name_column(),
    sa.Column("organization_id", sa.Integer, sa.ForeignKey("organizations.id", ondelete="RESTRICT"), nullable=False),
    sa.Column("main_contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="RESTRICT")),
    sa.Column("stage", sa.Text, nullable=False),
    sa.Column("value_cents", sa.BigInteger, nullable=False),
    sa.Column("probability", sa.Integer, nullable=False),
    sa.Column("expected_close_date", sa.Date),
    sa.Column("actual_close_date", sa.Date),
    sa.Column("position", sa.Integer, nullable=False),
    sa.CheckConstraint(enum_check("stage", STAGES), name="valid_stage"),
    sa.CheckConstraint(integer_check("value_cents", 0, MAX_CENTS), name="valid_value"),
    sa.CheckConstraint(integer_check("probability", 0, 100), name="valid_probability"),
    sa.CheckConstraint(integer_check("position", 0, MAX_CENTS), name="valid_position"),
    sa.CheckConstraint("stage <> 'won' OR probability = 100", name="won_probability"),
    sa.CheckConstraint("stage <> 'lost' OR probability = 0", name="lost_probability"),
    sa.CheckConstraint(date_check("expected_close_date"), name="valid_expected_date"),
    sa.CheckConstraint(date_check("actual_close_date"), name="valid_actual_date"),
    sa.CheckConstraint(
        "(stage IN ('won', 'lost') AND actual_close_date IS NOT NULL) "
        "OR (stage NOT IN ('won', 'lost') AND expected_close_date IS NOT NULL AND actual_close_date IS NULL)",
        name="stage_dates",
    ),
    sqlite_autoincrement=True,
)

activities = sa.Table(
    "activities", metadata,
    *common_columns(),
    sa.Column("type", sa.Text, nullable=False),
    sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="RESTRICT")),
    sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="RESTRICT")),
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("from_stage", sa.Text),
    sa.Column("to_stage", sa.Text),
    sa.Column("occurred_at", UTCDateTime(), nullable=False),
    sa.Column("follow_up_date", sa.Date),
    sa.Column("follow_up_done", sa.Boolean(create_constraint=True, name="valid_completion"), nullable=False, server_default=sa.false()),
    sa.CheckConstraint(enum_check("type", (*USER_ACTIVITY_TYPES, "stage_change")), name="valid_activity_type"),
    sa.CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL", name="has_activity_parent"),
    sa.CheckConstraint("length(trim(description)) > 0", name="nonblank_description"),
    sa.CheckConstraint(timestamp_check("occurred_at"), name="occurred_at_utc"),
    sa.CheckConstraint(date_check("follow_up_date"), name="valid_follow_up_date"),
    sa.CheckConstraint("follow_up_date IS NOT NULL OR follow_up_done = 0", name="completion_requires_date"),
    sa.CheckConstraint(
        "(type = 'stage_change' AND deal_id IS NOT NULL AND contact_id IS NULL "
        "AND follow_up_date IS NULL AND follow_up_done = 0 "
        "AND from_stage IS NOT NULL AND to_stage IS NOT NULL "
        f"AND {enum_check('from_stage', STAGES)} AND {enum_check('to_stage', STAGES)} "
        "AND from_stage <> to_stage) "
        "OR (type <> 'stage_change' AND from_stage IS NULL AND to_stage IS NULL)",
        name="stage_change_shape",
    ),
    sqlite_autoincrement=True,
)

app_metadata = sa.Table(
    "app_metadata", metadata,
    sa.Column("key", sa.Text, primary_key=True),
    sa.Column("value", sa.Text, nullable=False),
)

sa.Index("ix_organizations_deleted", organizations.c.deleted_at)
sa.Index("ix_contacts_organization_deleted", contacts.c.organization_id, contacts.c.deleted_at)
sa.Index("ix_contacts_status_deleted", contacts.c.status, contacts.c.deleted_at)
sa.Index("ix_contacts_relevance_deleted", contacts.c.is_relevant, contacts.c.deleted_at)
sa.Index("ix_deals_organization_deleted", deals.c.organization_id, deals.c.deleted_at)
sa.Index("ix_deals_contact_deleted", deals.c.main_contact_id, deals.c.deleted_at)
sa.Index("ix_deals_stage_deleted_position", deals.c.stage, deals.c.deleted_at, deals.c.position)
sa.Index("ix_deals_stage_deleted_actual", deals.c.stage, deals.c.deleted_at, deals.c.actual_close_date)
sa.Index("ix_activities_contact_occurred", activities.c.contact_id, activities.c.occurred_at)
sa.Index("ix_activities_deal_occurred", activities.c.deal_id, activities.c.occurred_at)
sa.Index("ix_activities_deleted_occurred", activities.c.deleted_at, activities.c.occurred_at)
sa.Index("ix_activities_tasks", activities.c.deleted_at, activities.c.follow_up_done, activities.c.follow_up_date)
