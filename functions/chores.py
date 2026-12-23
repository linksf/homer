"""Calendar and assignment rules. A cursor advances only when a turn is scheduled."""

import calendar
import hashlib
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

DAY = timedelta(days=1)


def local_day(zone, now):
    return datetime.fromtimestamp(now, ZoneInfo(zone)).date()


def local_clock(zone, stamp):
    return datetime.fromtimestamp(stamp, ZoneInfo(zone)).strftime("%H:%M")


def instant(zone, day, clock):
    tz = ZoneInfo(zone)
    wall = datetime.fromisoformat(f"{day}T{clock}")
    # fold=0 selects the first occurrence. Round trip to detect a spring gap.
    while True:
        stamp = int(wall.replace(tzinfo=tz, fold=0).timestamp())
        if datetime.fromtimestamp(stamp, tz).replace(tzinfo=None) == wall:
            return stamp
        wall += timedelta(minutes=1)


def validate(rule, now):
    try:
        today = local_day(rule["zone"], now)
        first = date.fromisoformat(rule["first"])
        return (
            today <= first <= today + 3650 * DAY
            and first.isoformat() == rule["first"]
            and datetime.strptime(rule["clock"], "%H:%M").strftime("%H:%M") == rule["clock"]
        )
    except (ValueError, ZoneInfoNotFoundError, OverflowError):
        return False


def following(rule, current):
    n = rule["interval"]
    if rule["unit"] == "day":
        return current + n * DAY
    if rule["unit"] == "week":
        if rule["flex"]:
            return current + 7 * n * DAY
        wd = current.weekday()
        later = next((d for d in rule["days"] if d > wd), 7 * n + rule["days"][0])
        return current + (later - wd) * DAY
    year, month = divmod(current.year * 12 + current.month - 1 + n, 12)
    anchor = current.day if rule["flex"] else date.fromisoformat(rule["first"]).day
    return date(year, month + 1, min(anchor, calendar.monthrange(year, month + 1)[1]))


def draw(rule, people):
    eligible = [u for u in rule["order"] if u in people and not people[u].get("away")]
    if not eligible:
        return ""
    if rule["mode"] == "shuffle":
        bag = [u for u in rule.get("bag", []) if u in eligible]
        if not bag:
            seed = f"{rule['id']}:{rule['turn']}:"
            bag = sorted(eligible, key=lambda u: hashlib.sha256((seed + u).encode()).digest())
            if len(bag) > 1 and bag[0] == rule.get("last"):
                bag[0], bag[1] = bag[1], bag[0]
        rule["bag"] = bag[1:]
        person = bag[0]
    else:
        order = rule["order"]
        start = (order.index(rule["last"]) + 1) if rule.get("last") in order else 0
        person = next(u for u in order[start:] + order[:start] if u in eligible)
    rule["last"] = person
    return person


def turn(rule, people):
    due = date.fromisoformat(rule["next"])
    person = draw(rule, people)
    rule["turn"] += 1
    rule["next"] = following(rule, due).isoformat()
    stamp = instant(rule["zone"], due, rule["clock"])
    return dict(
        turn=rule["turn"],
        due=str(due),
        assigned=person,
        dueAt=stamp,
        clock=local_clock(rule["zone"], stamp),
    )


def plan(rule, people, now, pending):
    """Return new assignments and automatic closures. Caller persists all changes atomically."""
    today = local_day(rule["zone"], now)
    new, close = [], []
    if rule["state"] != "active":
        return new, close
    if rule["flex"]:
        if not pending:
            new.append(turn(rule, people))
    else:
        # Catch up without creating a backlog of expired work after downtime.
        while rule["next"] < str(today):
            turn(rule, people)
        while rule["next"] < str(today + 28 * DAY) or (not pending and not new):
            new.append(turn(rule, people))
        old = sorted((i for i in pending if i["due"] < str(today)), key=lambda i: i["due"])
        if rule["miss"] == "skip":
            close = old
        elif old:
            # Keep the oldest carried task. Suppress subsequent turns through today.
            close = old[1:] + [i for i in pending if i["due"] == str(today)]
            new = [i for i in new if i["due"] != str(today)]
    rule["through"] = str(today)
    return new, close
