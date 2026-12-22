"""The shared confirmation and deletion endpoints for every resource."""

from accountable.dependencies import ClockDep, DatabaseDep, RecordId
from accountable.schemas import DeleteImpact, DeletionResult
from accountable.services import deletion


def register(router, table):
    @router.get("/{record_id}/delete-impact", response_model=DeleteImpact, response_model_exclude_none=True)
    def get_impact(record_id: RecordId, database: DatabaseDep):
        with database.read() as connection:
            return deletion.impact(connection, table, record_id)

    @router.delete("/{record_id}", response_model=DeletionResult)
    def delete(record_id: RecordId, database: DatabaseDep, clock: ClockDep):
        with database.write() as connection:
            return deletion.delete(connection, table, record_id, clock.now())
