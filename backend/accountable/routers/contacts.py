from fastapi import APIRouter

from accountable.routers.deletion import register
from accountable.tables import contacts as contacts_table

from accountable.dependencies import ClockDep, DatabaseDep, RecordId
from accountable.schemas import Collection, Contact, ContactCreate, ContactDetail, ContactUpdate
from accountable.services import records


router = APIRouter(prefix="/contacts")


@router.get("", response_model=Collection[Contact])
def list_contacts(database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return {"items": records.list_contacts(connection), "today": clock.today()}


@router.post("", response_model=Contact, status_code=201)
def create(body: ContactCreate, database: DatabaseDep, clock: ClockDep):
    with database.write() as connection:
        return records.create_contact(connection, body.model_dump(), clock.now())


@router.get("/{record_id}", response_model=ContactDetail)
def detail(record_id: RecordId, database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return {**records.contact_detail(connection, record_id), "today": clock.today()}


@router.patch("/{record_id}", response_model=Contact)
def edit(record_id: RecordId, body: ContactUpdate, database: DatabaseDep, clock: ClockDep):
    with database.write() as connection:
        return records.edit_contact(connection, record_id, body.model_dump(exclude_unset=True), clock.now())

register(router, contacts_table)
