"""FastAPI dependencies constructed by the application lifespan."""

from typing import Annotated

from fastapi import Depends, Path, Request

from accountable.clock import Clock
from accountable.db import Database


def get_database(request: Request) -> Database:
    return request.app.state.database


def get_clock(request: Request) -> Clock:
    return request.app.state.clock


DatabaseDep = Annotated[Database, Depends(get_database)]
ClockDep = Annotated[Clock, Depends(get_clock)]
RecordId = Annotated[int, Path(gt=0)]
