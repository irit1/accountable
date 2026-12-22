from fastapi import APIRouter

from accountable.dependencies import ClockDep, DatabaseDep
from accountable.reporting import dashboard
from accountable.schemas import Dashboard


router = APIRouter()


@router.get("/dashboard", response_model=Dashboard)
def get_dashboard(database: DatabaseDep, clock: ClockDep):
    with database.read() as connection:
        return dashboard(connection, clock.today())
