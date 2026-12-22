"""Alembic migrations run on the same connection settings as the app."""

from alembic import context
from accountable.db import create_engine, database_path
from accountable.tables import metadata


def run(connection):
    context.configure(
        connection=connection,
        target_metadata=metadata,
        render_as_batch=True,
        transactional_ddl=True,
    )
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    raise RuntimeError("Accountable migrations require a live local database.")
elif context.config.attributes.get("connection") is not None:
    run(context.config.attributes["connection"])
else:
    engine = create_engine(database_path())
    try:
        with engine.begin() as connection:
            run(connection)
    finally:
        engine.dispose()
