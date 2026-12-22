"""Database path, migrations and transactions independent of the HTTP layer."""

import os
import tempfile
from contextlib import contextmanager
from pathlib import Path
from threading import RLock

import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from sqlalchemy.engine import Engine, URL


REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"
BACKEND_ROOT = REPO_ROOT / "backend"


def database_path(override=None):
    value = override if override is not None else os.environ.get("ACCOUNTABLE_DB")
    if value is None:
        return DEFAULT_DB
    path = Path(value).expanduser()
    if not path.is_absolute():
        raise ValueError("ACCOUNTABLE_DB must be an absolute path.")
    return path.resolve()


def disposable_test_path(value):
    """Resolve and reject any browser-test path outside its owned temporary directory."""
    path = Path(value)
    if not path.is_absolute():
        raise ValueError("An absolute test database path is required.")
    path = path.resolve()
    temp = Path(tempfile.gettempdir()).resolve()
    if path == DEFAULT_DB.resolve() or path.parent.parent != temp or not path.parent.name.startswith("accountable-e2e-"):
        raise ValueError("Refusing to modify a database outside an owned browser-test directory.")
    return path


def create_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = sa.create_engine(
        URL.create("sqlite", database=str(path)),
        connect_args={"autocommit": False, "timeout": 5, "check_same_thread": False},
        hide_parameters=True,
    )

    @sa.event.listens_for(engine, "connect")
    def configure_connection(connection, _):
        # SQLite only changes this pragma outside a transaction.
        original = connection.autocommit
        connection.autocommit = True
        try:
            cursor = connection.cursor()
            try:
                cursor.execute("PRAGMA foreign_keys=ON")
            finally:
                cursor.close()
        finally:
            connection.autocommit = original

    return engine


def migrate(engine: Engine):
    config = Config(str(BACKEND_ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_ROOT / "alembic").replace("%", "%%"))
    # Use one external transaction, including Alembic's version bookkeeping.
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")


class Database:
    def __init__(self, path=None):
        self.path = database_path(path)
        self.engine = create_engine(self.path)
        self._write_lock = RLock()

    def migrate(self):
        with self._write_lock:
            migrate(self.engine)

    @contextmanager
    def read(self):
        with self.engine.begin() as connection:
            yield connection

    @contextmanager
    def write(self):
        with self._write_lock, self.engine.begin() as connection:
            yield connection

    def close(self):
        self.engine.dispose()
