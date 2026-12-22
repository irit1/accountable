from fastapi import APIRouter

from accountable.dependencies import ClockDep, DatabaseDep
from accountable.reporting import pipeline
from accountable.schemas import Pipeline


router = APIRouter()


@router.get("/pipeline", response_model=Pipeline)
def get_pipeline(database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return pipeline(connection, clock.today())
