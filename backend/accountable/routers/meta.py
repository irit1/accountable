from typing import Annotated

from fastapi import APIRouter, Depends

from accountable.clock import Clock
from accountable.dependencies import get_clock

from accountable.schemas import Meta, StageMetadata
from accountable.tables import CONTACT_STATUSES, STAGES, STAGE_PROBABILITIES, USER_ACTIVITY_TYPES


router = APIRouter()


@router.get("/meta", response_model=Meta)
def get_meta(clock: Annotated[Clock, Depends(get_clock)]):
    return Meta(
        stages=[
            StageMetadata(stage=stage, label=stage.capitalize(), default_probability=STAGE_PROBABILITIES[stage])
            for stage in STAGES
        ],
        contact_statuses=list(CONTACT_STATUSES),
        activity_types=list(USER_ACTIVITY_TYPES),
        today=clock.today(),
    )
