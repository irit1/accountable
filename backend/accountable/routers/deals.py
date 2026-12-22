from fastapi import APIRouter

from accountable.routers.deletion import register
from accountable.tables import deals as deals_table

from accountable.dependencies import ClockDep, DatabaseDep, RecordId
from accountable.reporting import pipeline
from accountable.schemas import Collection, Deal, DealCreate, DealDetail, DealMove, DealUpdate, MoveResult, SavedDeal
from accountable.services import deals, records



router = APIRouter(prefix="/deals")


@router.get("", response_model=Collection[Deal])
def list_deals(database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return {"items": records.list_deals(connection), "today": clock.today()}


@router.post("", response_model=SavedDeal, status_code=201)
def create(body: DealCreate, database: DatabaseDep, clock: ClockDep):
    today = clock.today()
    with database.write() as connection:
        return {**deals.create_deal(connection, body.model_dump(), today, clock.now()), "today": today}


@router.get("/{record_id}", response_model=DealDetail)
def detail(record_id: RecordId, database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return {**records.deal_detail(connection, record_id), "today": clock.today()}


@router.patch("/{record_id}", response_model=SavedDeal)
def edit(record_id: RecordId, body: DealUpdate, database: DatabaseDep, clock: ClockDep):
    today = clock.today()
    with database.write() as connection:
        saved, _ = deals.edit_deal(connection, record_id, body.model_dump(exclude_unset=True), today, clock.now())
        return {**saved, "today": today}


@router.post("/{record_id}/move", response_model=MoveResult)
def move(record_id: RecordId, body: DealMove, database: DatabaseDep, clock: ClockDep):
    fields = {"stage": body.stage}
    if "expected_close_date" in body.model_fields_set:

        fields["expected_close_date"] = body.expected_close_date
    today = clock.today()
    with database.write() as connection:
        saved, event_id = deals.edit_deal(
            connection, record_id, fields, today, clock.now(),
            source_stage=body.source_stage, destination_index=body.destination_index,
        )
        return {"deal": saved, "pipeline": pipeline(connection, today), "stage_change_activity_id": event_id}

register(router, deals_table)
