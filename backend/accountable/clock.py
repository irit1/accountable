"""Local calendar date and UTC occurrence time."""

from datetime import date, datetime, timezone


class Clock:
    def today(self) -> date:
        return date.today()

    def now(self) -> datetime:
        return datetime.now(timezone.utc)
