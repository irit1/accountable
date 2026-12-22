"""Interactive local reset command."""

import argparse
import sys


import sqlalchemy as sa

from accountable.clock import Clock
from accountable.db import Database, database_path, disposable_test_path
from accountable.sample_data import DOMAIN_TABLES, reset


def current_counts(path):
    if not path.exists():
        return {table.name: 0 for table in DOMAIN_TABLES}
    database = Database(path)
    try:
        with database.read() as connection:
            existing = set(sa.inspect(connection).get_table_names())
            return {
                table.name: connection.scalar(sa.select(sa.func.count()).select_from(table)) if table.name in existing else 0
                for table in DOMAIN_TABLES
            }
    finally:
        database.close()


def seed(path, *, confirmed_test_reset=False, input_stream=None, output=None, clock=None):
    if confirmed_test_reset:
        path = disposable_test_path(path)
    input_stream = input_stream or sys.stdin
    output = output or sys.stdout
    print(f"Database: {path}", file=output)
    print("All saved records, including deleted history, will be replaced.", file=output)
    for table, count in current_counts(path).items():
        print(f"  {table.capitalize()}: {count}", file=output)
    if not confirmed_test_reset:
        if not input_stream.isatty():
            print("Reset cancelled. Run this command in an interactive terminal.", file=output)
            return 1
        print("Type RESET to restore the sample data:", file=output, flush=True)
        if input_stream.readline().strip() != "RESET":
            print("Reset cancelled.", file=output)
            return 1
    database = Database(path)
    try:
        database.migrate()
        reset(database, clock or Clock())
    finally:
        database.close()
    print("Sample data restored.", file=output)
    return 0


def main():
    parser = argparse.ArgumentParser(description="Accountable local database commands")
    subcommands = parser.add_subparsers(dest="command", required=True)
    seed_command = subcommands.add_parser("seed")
    seed_command.add_argument("--database", help="Explicit absolute database file")
    seed_command.add_argument("--confirm-test-reset", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    try:
        path = database_path(args.database)
        if args.confirm_test_reset:
            if args.database is None:
                parser.error("A confirmed test reset requires an explicit disposable database path.")
            path = disposable_test_path(path)
        return seed(path, confirmed_test_reset=args.confirm_test_reset)
    except (OSError, ValueError, sa.exc.SQLAlchemyError):
        print("Could not reset the database. Check that Accountable can access the file and try again.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
