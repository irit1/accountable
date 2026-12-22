"""Local trust boundary, invalid input and safe error responses."""

import pytest

from test_records import create, detail


def test_known_deleted_unknown_and_forbidden_writes(client):
    org = create(client, "organizations", name="Company")
    assert client.get("/api/organizations/999999").status_code == 404
    assert client.get("/api/organizations/0").status_code == 422
    client.delete(f"/api/organizations/{org['id']}")
    assert detail(client, "organizations", org["id"])["record"]["deleted_at"]
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": "Invalid"})
    assert response.status_code == 409 and response.json()["error"]["code"] == "record_deleted"
    assert client.delete("/api/organizations/999999").status_code == 404


@pytest.mark.parametrize("body", [
    {"name": "", "id": 1}, {"name": "Valid", "website": "javascript:alert(1)"},
    {"name": "Valid", "website": "data:text/html,hi"}, {"name": "Valid", "deleted_at": None},
])
def test_input_errors_have_field_messages(client, body):
    response = client.post("/api/organizations", json=body)
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["fields"] and error["message"] and error["code"] == "invalid_input"
    assert "Traceback" not in response.text and "SQLAlchemy" not in response.text


def test_hosts_origins_and_content_type(client):
    url = "/api/organizations"
    assert client.get("/api/meta", headers={"Host": "localhost:8799"}).status_code == 200
    assert client.get("/api/meta", headers={"Host": "evil.example:8799"}).status_code == 403
    assert client.post(url, json={"name": "Allowed"}, headers={"Origin": "http://127.0.0.1:5199"}).status_code == 201
    assert client.post(url, json={"name": "Allowed"}, headers={"Origin": "http://localhost:5199"}).status_code == 201
    for origin in ("null", "https://evil.example", "http://localhost:8888"):
        assert client.post(url, json={"name": "Blocked"}, headers={"Origin": origin}).status_code == 403
    assert client.post(url, content="name=Bad", headers={"Content-Type": "application/x-www-form-urlencoded"}).status_code == 400
    response = client.post(url, content="{", headers={"Content-Type": "application/json"})
    assert response.status_code == 400 and response.json()["error"]["code"] == "malformed_json"
    assert client.patch("/api/organizations/1", json={"name": "Changed"}).status_code == 200
    assert client.delete("/api/organizations/1", headers={"Origin": "https://evil.example"}).status_code == 403


def test_forged_activity_relationship_and_system_fields(client):
    org = create(client, "organizations", name="Company")
    contact = create(client, "contacts", name="Person", organization_id=org["id"])
    activity = create(client, "activities", description="Note", contact_id=contact["id"])
    for fields in ({"contact_id": contact["id"]}, {"from_stage": "new"}, {"to_stage": "won"}, {"type": "stage_change"}):
        assert client.patch(f"/api/activities/{activity['id']}", json=fields).status_code == 422
    assert client.post("/api/activities", json={"type": "note", "description": "Forged", "contact_id": contact["id"], "from_stage": "new"}).status_code == 422
