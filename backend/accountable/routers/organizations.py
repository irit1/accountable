from fastapi import APIRouter

from accountable.routers.deletion import register
from accountable.tables import organizations as organizations_table

from accountable.dependencies import ClockDep, DatabaseDep, RecordId
from accountable.schemas import Collection, Organization, OrganizationCreate, OrganizationDetail, OrganizationUpdate
from accountable.services import records


router = APIRouter(prefix="/organizations")


@router.get("", response_model=Collection[Organization])
def list_organizations(database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return {"items": records.list_organizations(connection), "today": clock.today()}


@router.post("", response_model=Organization, status_code=201)
def create(body: OrganizationCreate, database: DatabaseDep, clock: ClockDep):
    with database.write() as connection:
        return records.create_organization(connection, body.model_dump(), clock.now())


@router.get("/{record_id}", response_model=OrganizationDetail)
def detail(record_id: RecordId, database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return {**records.organization_detail(connection, record_id), "today": clock.today()}


@router.patch("/{record_id}", response_model=Organization)
def edit(record_id: RecordId, body: OrganizationUpdate, database: DatabaseDep, clock: ClockDep):
    with database.write() as connection:
        return records.edit_organization(connection, record_id, body.model_dump(exclude_unset=True), clock.now())

register(router, organizations_table)
