"""CRUD, normalization and new/retained relationship eligibility."""

import pytest
import sqlalchemy as sa

from accountable.schemas import ContactCreate, DealCreate, OrganizationCreate
from accountable.services import deals as deal_service, records
from accountable.tables import activities, contacts, deals, organizations


def create(client, resource, **body):
    response = client.post(f"/api/{resource}", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def patch(client, resource, record_id, **body):
    response = client.patch(f"/api/{resource}/{record_id}", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def detail(client, resource, record_id):
    response = client.get(f"/api/{resource}/{record_id}")
    assert response.status_code == 200, response.text
    return response.json()


def items(client, resource):
    response = client.get(f"/api/{resource}")
    assert response.status_code == 200, response.text
    return response.json()["items"]


@pytest.fixture
def org(client):
    return create(client, "organizations", name="Horizon Works")


@pytest.fixture
def contact(client, org):
    return create(client, "contacts", name="Jordan Lee", organization_id=org["id"])


def new_deal(client, org_id, **fields):
    return create(client, "deals", **{
        "name": "Warehouse renewal", "organization_id": org_id, "stage": "new",
        "value_cents": "12501", "expected_close_date": "2026-12-29", **fields,
    })


def test_organization_crud_and_counts(client, database, factory, clock):
    one = create(client, "organizations", name="  Horizon Works  ", website="horizon.example", industry="  Logistics ", notes="   ")
    assert one["name"] == "Horizon Works" and one["website"] == "https://horizon.example/"
    assert one["industry"] == "Logistics" and one["notes"] is None
    two = create(client, "organizations", name="Horizon Works")
    assert two["id"] != one["id"]
    saved = patch(client, "organizations", one["id"], notes="  New note  ", website=None)
    assert saved["industry"] == "Logistics" and saved["website"] is None and saved["notes"] == "New note"
    person = create(client, "contacts", name="Jordan", organization_id=one["id"])
    deal = new_deal(client, one["id"])
    with database.write() as connection:
        factory.contact(connection, one["id"], deleted_at=clock.now())
        factory.deal(connection, one["id"], deleted_at=clock.now())
    row = next(row for row in items(client, "organizations") if row["id"] == one["id"])
    assert (row["contacts_count"], row["deals_count"]) == (1, 1)
    result = detail(client, "organizations", one["id"])
    assert [row["id"] for row in result["contacts"]] == [person["id"]]
    assert [row["id"] for row in result["deals"]] == [deal["id"]]


def test_contact_defaults_trim_duplicate_names_and_clears(client, org):
    first = create(client, "contacts", name=" Jane Smith ", organization_id=org["id"], email=" jane@horizon.example ", phone=" +44 (0) 123 456 ", job_title=" ")
    assert first["name"] == "Jane Smith" and first["status"] == "lead" and first["is_relevant"] is True
    assert first["email"] == "jane@horizon.example" and first["phone"] == "+44 (0) 123 456"
    assert first["job_title"] is None
    second = create(client, "contacts", name="Jane Smith", organization_id=org["id"], status="customer")
    assert first["id"] != second["id"]
    edited = patch(client, "contacts", first["id"], email=None, status="qualified", is_relevant=False)
    assert edited["phone"] == first["phone"] and edited["email"] is None
    assert edited["status"] == "qualified" and edited["is_relevant"] is False
    assert detail(client, "contacts", first["id"])["record"]["organization"]["id"] == org["id"]


@pytest.mark.parametrize("body", [
    {"name": " "}, {"name": None}, {"name": "Valid", "website": "javascript:alert(1)"},
    {"name": "Valid", "website": "file:///data/accountable.db"},
    {"name": "Valid", "website": "https://"}, {"name": "Valid", "id": 2},
])
def test_invalid_organizations(client, body):
    response = client.post("/api/organizations", json=body)
    assert response.status_code == 422 and response.json()["error"]["fields"]


@pytest.mark.parametrize("changes", [
    {"name": None}, {"email": "not-an-email"}, {"status": "prospect"},
    {"organization_id": None}, {"organization_id": 9999}, {"is_relevant": "true"}, {"website": None},
])
def test_invalid_contact_updates(client, contact, changes):
    response = client.patch(f"/api/contacts/{contact['id']}", json=changes)
    assert response.status_code == 422, response.text


@pytest.mark.parametrize("value", ["-1", "12.01", "9223372036854775808", "", 101, "1e2"])
def test_invalid_deal_amount(client, org, value):
    response = client.post("/api/deals", json={"name": "Deal", "organization_id": org["id"], "stage": "new", "value_cents": value, "expected_close_date": "2027-01-01"})
    assert response.status_code == 422


def test_deal_links_and_opt_in_clearing(client, org, contact):
    second_org = create(client, "organizations", name="New company")
    other = create(client, "contacts", name="Other", organization_id=second_org["id"])
    no_contact = new_deal(client, org["id"])
    assert no_contact["main_contact"] is None
    saved = new_deal(client, org["id"], main_contact_id=contact["id"], value_cents="9223372036854775807")
    assert saved["main_contact"]["name"] == contact["name"] and saved["value_cents"] == "9223372036854775807"
    route = f"/api/deals/{saved['id']}"
    assert client.patch(route, json={"organization_id": second_org["id"]}).status_code == 422
    assert client.patch(route, json={"main_contact_id": other["id"]}).status_code == 422
    cleared = patch(client, "deals", saved["id"], organization_id=second_org["id"], main_contact_id=None)
    assert cleared["main_contact_id"] is None
    assigned = patch(client, "deals", saved["id"], main_contact_id=other["id"])
    assert assigned["main_contact"]["id"] == other["id"]
    assert detail(client, "deals", saved["id"])["record"]["organization"]["id"] == second_org["id"]


def test_eligibility_and_retention(client, database, clock, org, contact):
    saved = new_deal(client, org["id"], main_contact_id=contact["id"])
    patch(client, "contacts", contact["id"], is_relevant=False)
    payload = {"name": "Another", "organization_id": org["id"], "main_contact_id": contact["id"], "value_cents": "100", "expected_close_date": "2027-01-01"}
    assert client.post("/api/deals", json=payload).status_code == 422
    with database.write() as connection:
        connection.execute(contacts.update().where(contacts.c.id == contact["id"]).values(deleted_at=clock.now()))
    assert client.post("/api/deals", json=payload).status_code == 422
    with database.write() as connection:
        connection.execute(organizations.update().where(organizations.c.id == org["id"]).values(deleted_at=clock.now()))
    assert client.post("/api/contacts", json={"name": "New", "organization_id": org["id"]}).status_code == 422
    assert client.post("/api/deals", json={**payload, "main_contact_id": None}).status_code == 422
    assert items(client, "organizations") == [] and items(client, "contacts") == []
    edited = patch(client, "deals", saved["id"], name="Retained")
    assert edited["organization"]["deleted"] and edited["main_contact"]["deleted"]
    moved = client.post(f"/api/deals/{saved['id']}/move", json={"source_stage": "new", "stage": "qualified", "destination_index": 0})
    assert moved.status_code == 200
    assert moved.json()["deal"]["main_contact_id"] == contact["id"]
    assert detail(client, "organizations", org["id"])["record"]["deleted_at"] is not None
    assert patch(client, "deals", saved["id"], main_contact_id=None)["main_contact"] is None


def test_contact_correction_conflicts_and_employer_change(client, database, factory, clock, org, contact):
    new_org = create(client, "organizations", name="New employer")
    former = patch(client, "contacts", contact["id"], email="jordan@horizon.example", status="customer")
    assigned = new_deal(client, org["id"], main_contact_id=former["id"])
    with database.write() as connection:
        activity_id = factory.activity(connection, contact_id=former["id"], deal_id=assigned["id"])
    response = client.patch(f"/api/contacts/{former['id']}", json={"organization_id": new_org["id"]})
    assert response.status_code == 409
    assert response.json()["error"]["conflicts"] == [{"id": assigned["id"], "name": assigned["name"]}]
    new = create(client, "contacts", name=former["name"], organization_id=new_org["id"], email="jordan@new.example")
    patch(client, "contacts", former["id"], is_relevant=False)
    old = detail(client, "contacts", former["id"])
    assert old["record"]["email"] == "jordan@horizon.example"
    assert old["record"]["status"] == "customer" and old["record"]["is_relevant"] is False
    assert old["timeline"][0]["id"] == activity_id and old["deals"][0]["id"] == assigned["id"]
    assert new["id"] != former["id"] and new["status"] == "lead"
    with database.write() as connection:
        connection.execute(deals.update().where(deals.c.id == assigned["id"]).values(deleted_at=clock.now()))
    assert patch(client, "contacts", former["id"], organization_id=new_org["id"])["organization_id"] == new_org["id"]


def test_validated_services_directly(database, clock):
    with database.write() as connection:
        org = records.create_organization(connection, OrganizationCreate(name="Direct").model_dump(), clock.now())
        contact = records.create_contact(connection, ContactCreate(name="Direct person", organization_id=org["id"]).model_dump(), clock.now())
        fields = DealCreate(name="Direct sale", organization_id=org["id"], main_contact_id=contact["id"], value_cents="500", expected_close_date=clock.today()).model_dump()
        saved = deal_service.create_deal(connection, fields, clock.today(), clock.now())
        changed, event_id = deal_service.edit_deal(connection, saved["id"], {"stage": "proposal"}, clock.today(), clock.now())
        assert changed["probability"] == 50 and event_id
    with database.read() as connection:
        assert connection.scalar(sa.select(deals.c.value_cents)) == 500
        assert connection.scalar(sa.select(activities.c.to_stage)) == "proposal"
