"""Exact monetary aggregates and ordered Pipeline views."""

import sqlalchemy as sa

from accountable.services.records import Views, select_rows
from accountable.tables import OPEN_STAGES, STAGES, activities


def weighted_cents(value_cents, probability):
    return (int(value_cents) * probability + 50) // 100


def totals(rows, *, weighted=True):
    return {
        "count": len(rows),
        "value_cents": str(sum(int(row["value_cents"]) for row in rows)),
        "expected_revenue_cents": str(sum(weighted_cents(row["value_cents"], row["probability"]) for row in rows)) if weighted else None,
    }


def active_deals(views):
    return [row for row in views.deals.values() if row["deleted_at"] is None]


def open_totals(rows):
    return totals([row for row in rows if row["stage"] in OPEN_STAGES])


def pipeline(connection, today):
    views = Views(connection)
    rows = active_deals(views)
    columns = []
    for stage in STAGES:
        cards = sorted((row for row in rows if row["stage"] == stage), key=lambda row: (row["position"], row["id"]))
        columns.append({
            "stage": stage, **totals(cards, weighted=stage in OPEN_STAGES),
            "items": [views.deal(row) for row in cards],
        })
    return {"open_totals": open_totals(rows), "columns": columns, "today": today}


def calendar_months(today):
    current = today.year * 12 + today.month - 1
    return [
        f"{year:04d}-{month + 1:02d}"
        for year, month in (divmod(number, 12) for number in range(current - 11, current + 1))
    ]


def monthly_wins(rows, today):
    months = {month: {"month": month, "won_count": 0, "won_revenue_cents": 0} for month in calendar_months(today)}
    for row in rows:
        if row["stage"] != "won":
            continue
        key = row["actual_close_date"].isoformat()[:7]
        if key in months:
            months[key]["won_count"] += 1
            months[key]["won_revenue_cents"] += row["value_cents"]
    return [{**bucket, "won_revenue_cents": str(bucket["won_revenue_cents"])} for bucket in months.values()]


def historical_funnel(connection, rows):
    ranks = {stage: index for index, stage in enumerate(STAGES[:5])}
    furthest = {row["id"]: ranks.get(row["stage"], 0) for row in rows}
    history = connection.execute(
        sa.select(activities.c.deal_id, activities.c.from_stage, activities.c.to_stage)
        .where(activities.c.type == "stage_change")
    )
    for event in history:
        if event.deal_id in furthest:
            furthest[event.deal_id] = max(furthest[event.deal_id], ranks.get(event.from_stage, 0), ranks.get(event.to_stage, 0))
    counts = [0] * len(ranks)
    values = [0] * len(ranks)
    for row in rows:
        for index in range(furthest[row["id"]] + 1):
            counts[index] += 1
            values[index] += row["value_cents"]
    return [
        {"stage": stage, "count": counts[index], "value_cents": str(values[index])}
        for stage, index in ranks.items()
    ]


def due_status(date, today):
    if date < today:
        return "overdue"
    if date == today:
        return "due_today"
    return "upcoming"


def dashboard(connection, today):
    views = Views(connection)
    rows = active_deals(views)
    tasks = select_rows(
        connection, activities, activities.c.follow_up_date.is_not(None), activities.c.follow_up_done.is_(False),
        active=True, order_by=(activities.c.follow_up_date, activities.c.id),
    )
    feed = connection.execute(
        sa.select(activities).where(activities.c.deleted_at.is_(None))
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc()).limit(10)
    ).mappings()
    return {
        "open_totals": open_totals(rows),
        "months": monthly_wins(rows, today),
        "funnel": historical_funnel(connection, rows),
        "follow_ups": [{**views.activity(row), "due_status": due_status(row["follow_up_date"], today)} for row in tasks],
        "recent_activity": [views.activity(dict(row)) for row in feed],
        "today": today,
    }
