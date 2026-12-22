from fastapi import APIRouter

from accountable.dependencies import ClockDep, DatabaseDep, RecordId
from accountable.routers.deletion import register
from accountable.schemas import ActivityCreate, ActivityUpdate, SavedActivity
from accountable.services import activities
from accountable.tables import activities as activity_table


router = APIRouter(prefix="/activities")


@router.post("", response_model=SavedActivity, status_code=201)
def create(body: ActivityCreate, database: DatabaseDep, clock: ClockDep):
    with database.write() as connection:
        saved = activities.create_activity(connection, body.model_dump(), clock.now())
        return {**saved, "today": clock.today()}


@router.patch("/{record_id}", response_model=SavedActivity)
def edit(record_id: RecordId, body: ActivityUpdate, database: DatabaseDep, clock: ClockDep):
    with database.write() as connection:
        saved = activities.edit_activity(connection, record_id, body.model_dump(exclude_unset=True), clock.now())
        return {**saved, "today": clock.today()}


register(router, activity_table)
