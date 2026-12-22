"""Deterministic, relative-date sample records and initialization."""

from datetime import date, timedelta

import sqlalchemy as sa

from accountable.reporting import calendar_months
from accountable.schemas import ActivityCreate, ContactCreate, DealCreate, OrganizationCreate
from accountable.services import activities as activity_service
from accountable.services import deals as deal_service
from accountable.services import records
from accountable.tables import activities, app_metadata, contacts, deals, organizations


COMPANIES = (
    ("Horizon Works", "Construction"), ("Beacon Supply", "Distribution"), ("Maple House", "Hospitality"),
    ("Juniper Studio", "Creative services"), ("Cedar & Co.", "Manufacturing"), ("Northline Retail", "Retail"),
    ("Alder Manufacturing", "Manufacturing"), ("Harbour Health", "Healthcare"), ("Oakridge Partners", "Professional services"),
    ("Parkside Foods", "Food & beverage"), ("Fieldstone Logistics", "Distribution"), ("Willow Design", "Creative services"),
    ("Ellis & Finch", "Professional services"), ("Pine & Vale", "Retail"), ("Westbrook Labs", "Healthcare"),
    ("Cypress Office", "Professional services"), ("Riverbend Tools", "Manufacturing"), ("Summit Hospitality", "Hospitality"),
    ("Meridian Market", "Retail"), ("Birch Transport", "Distribution"),
)
FIRST_NAMES = ("Amelia", "Owen", "Maya", "Eli", "Sofia", "Liam", "Nadia", "Alex", "Jordan", "Noah")
LAST_NAMES = ("Clarke", "Brooks", "Patel", "Morgan", "Lee")
DEAL_NAMES = (
    "Website refresh", "Office furniture", "Service agreement", "Retail launch", "Customer portal", "Site assessment",
    "Inventory rollout", "Annual support", "Retail displays", "Network upgrade", "Training proposal", "Delivery equipment",
    "Workshop upgrade", "Booking system", "Staff training", "Process redesign", "Warehouse expansion", "Online store",
    "Annual renewal", "Second site fit-out", "Equipment lease", "Managed services", "New showroom", "Facilities support",
    "Support renewal", "New office", "Content package", "Warehouse extension", "Payment terminals", "Equipment update",
    "Brand refresh", "Facilities service", "Support package", "Office refit", "Website update", "Service upgrade",
    "Shop launch", "Consulting", "Reception update", "Training session",
    "Delivery portal", "Lobby renovation", "IT refresh", "Expansion plan", "Systems integration", "Training pilot",
    "Catalog launch", "Summer project",
)
OPEN_DAYS = (-12, -7, -3, -1, -20, 0, 3, 7, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85)
DESCRIPTIONS = (
    "Discussed requirements and next steps.", "Sent a summary of the meeting.",
    "Review pricing and confirm approval.", "Asked about the target delivery schedule.",
    "Share the revised estimate.", "Confirm the decision-maker and timeline.",
    "Prepare the renewal options.", "Check feedback on the proposal.",
    "Follow up on the introduction.", "Arrange a brief product demonstration.",
    "Confirm the agreed scope.", "Send the requested documentation.",
)


def slug(name):
    return "".join(character.lower() for character in name if character.isalnum())


def create_sample(connection, today, now):
    org_ids = []
    person_ids = []
    people_by_org = {}
    deal_rows = []
    early = now - timedelta(days=400)
    for name, industry in COMPANIES:
        body = OrganizationCreate(
            name=name, industry=industry, website=f"https://{slug(name)}.example",
            notes=f"Account in {industry.lower()}.",
        )
        org_id = records.create_organization(connection, body.model_dump(), early)["id"]
        org_ids.append(org_id)
        people_by_org[org_id] = []
    for index in range(50):
        org_index = index % len(org_ids)
        org_id = org_ids[org_index]
        first, last = FIRST_NAMES[index % len(FIRST_NAMES)], LAST_NAMES[index // len(FIRST_NAMES)]
        name = f"{first} {last}"
        body = ContactCreate(
            name=name, organization_id=org_id, email=f"{first.lower()}.{last.lower()}@{slug(COMPANIES[org_index][0])}.example",
            phone=f"+1 202 555 {1000 + index}", job_title=("Operations manager", "Buyer", "Director", "Account manager")[index % 4],
            status=("lead", "qualified", "customer")[index % 3],
        )
        person_id = records.create_contact(connection, body.model_dump(), early + timedelta(days=2))["id"]
        person_ids.append(person_id)
        people_by_org[org_id].append(person_id)

    months = calendar_months(today)
    for index, name in enumerate(DEAL_NAMES):
        org_id = org_ids[index % len(org_ids)]
        main_contact_id = None if index % 7 == 0 else people_by_org[org_id][index % len(people_by_org[org_id])]
        amount = str((7600 + (index * 3709) % 31000) * 100)
        if index < 24:
            stage = ("new", "qualified", "proposal", "negotiation")[index // 6]
            expected = today + timedelta(days=OPEN_DAYS[index])
            created = now - timedelta(days=35 + index)
            # Backward move and reopened Won are both represented in retained history.
            initial = {6: "negotiation", 18: "won"}.get(index, stage)
            body = DealCreate(name=name, organization_id=org_id, main_contact_id=main_contact_id,
                              stage=initial, value_cents=amount,
                              expected_close_date=None if initial == "won" else expected)
            row = deal_service.create_deal(connection, body.model_dump(), today - timedelta(days=30), created)
            if initial != stage:
                fields = {"stage": stage}
                if initial == "won":
                    fields["expected_close_date"] = expected
                row, _ = deal_service.edit_deal(connection, row["id"], fields, today - timedelta(days=8), now - timedelta(days=8))
            if index in (2, 8, 15):
                row, _ = deal_service.edit_deal(connection, row["id"], {"probability": (18, 37, 62)[(2, 8, 15).index(index)]}, today, now - timedelta(days=1))
        elif index < 40:
            month = months[(index - 24) % 12]
            year, number = map(int, month.split("-"))
            closed = date(year, number, 1)
            closed += timedelta(days=min(9, max(0, (today - closed).days)))
            created = now - timedelta(days=(today - closed).days + 21)
            close_time = now - timedelta(days=(today - closed).days)
            body = DealCreate(name=name, organization_id=org_id, main_contact_id=main_contact_id,
                              stage="proposal", value_cents=amount, expected_close_date=closed)
            row = deal_service.create_deal(connection, body.model_dump(), closed, created)
            row, _ = deal_service.edit_deal(connection, row["id"], {"stage": "won"}, closed, close_time)
        else:
            closed = today - timedelta(days=3 + (index - 40) * 7)
            initial = ("new", "qualified", "proposal", "negotiation", "won", "proposal", "negotiation", "qualified")[index - 40]
            created = now - timedelta(days=(today - closed).days + 25)
            close_time = now - timedelta(days=(today - closed).days)
            body = DealCreate(name=name, organization_id=org_id, main_contact_id=main_contact_id,
                              stage=initial, value_cents=amount,
                              expected_close_date=None if initial == "won" else closed)
            row = deal_service.create_deal(connection, body.model_dump(), closed - timedelta(days=10), created)
            row, _ = deal_service.edit_deal(connection, row["id"], {"stage": "lost"}, closed, close_time)
        deal_rows.append(row)

    for index in (4, 17, 29, 42):
        records.edit_contact(connection, person_ids[index], {"is_relevant": False}, now - timedelta(days=1))

    history_count = connection.scalar(sa.select(sa.func.count()).select_from(activities))
    due_offsets = (-9, -6, -4, -2, -1, -12, 0, 0, 2, 3, 5, 6, 8, 11, 15, 18, 22, 30, 35, 40)
    for index in range(160 - history_count):
        if index % 3 == 0:
            source = {"contact_id": person_ids[index % len(person_ids)]}
            occurred = now - timedelta(days=index % 50, hours=(index % 7) + 1)
        else:
            deal = deal_rows[index % len(deal_rows)]
            source = {"deal_id": deal["id"]}
            occurred = max(deal["created_at"], now - timedelta(days=index % 50, hours=(index % 7) + 1))
        due = None
        if index < len(due_offsets):
            due = today + timedelta(days=due_offsets[index])
        elif index < len(due_offsets) + 8:
            due = today - timedelta(days=(index % 8) + 1)
        body = ActivityCreate(type=("note", "call", "email")[index % 3], description=DESCRIPTIONS[index % len(DESCRIPTIONS)],
                              occurred_at=occurred, follow_up_date=due, **source)
        saved = activity_service.create_activity(connection, body.model_dump(), occurred)
        if len(due_offsets) <= index < len(due_offsets) + 8:
            activity_service.edit_activity(connection, saved["id"], {"follow_up_done": True}, now)


DOMAIN_TABLES = (activities, deals, contacts, organizations)
INITIALIZED = "initialized"


def counts(connection):
    return {table.name: connection.scalar(sa.select(sa.func.count()).select_from(table)) for table in DOMAIN_TABLES}


def mark_initialized(connection):
    connection.execute(app_metadata.delete().where(app_metadata.c.key == INITIALIZED))
    connection.execute(app_metadata.insert().values(key=INITIALIZED, value="true"))


def initialize(database, clock):
    with database.write() as connection:
        initialized = connection.scalar(sa.select(app_metadata.c.value).where(app_metadata.c.key == INITIALIZED))
        if initialized is not None:
            return False
        # A preexisting user dataset must be preserved during migration.
        if not any(counts(connection).values()):
            create_sample(connection, clock.today(), clock.now())
        mark_initialized(connection)
        return True


def reset(database, clock):
    with database.write() as connection:
        for table in DOMAIN_TABLES:
            connection.execute(table.delete())
        create_sample(connection, clock.today(), clock.now())
        mark_initialized(connection)
