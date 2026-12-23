"""Validate the versioned, normalized home model before an account save."""
from calendar import monthrange
from datetime import date
import re

SHARED = {
    "paint": (8, {2, 3, 4, 5}),
    "equipment": (8, {0, 1, 2}),
    "parts": (6, {1, 2, 3, 4}),
    "utilities": (6, {0}),
    "finishes": (7, {1, 2, 3, 4, 5}),
    "exterior": (6, {0, 1, 2}),
    "contacts": (6, {0, 1, 3}),
    "other": (5, {0}),
}


def valid_id(value):
    return isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_-]{1,100}", value) is not None


def valid_date(value, empty=True):
    if value == "":
        return empty
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def due(rule, schedule):
    if schedule["firstDue"]:
        return schedule["firstDue"]
    months = rule["intervalMonths"]
    if not months:
        return "" if schedule["lastCompleted"] else schedule["anchorDate"]
    base = schedule["lastCompleted"] or schedule["anchorDate"]
    if not base:
        return ""
    start = date.fromisoformat(base)
    year, month = divmod(start.year * 12 + start.month - 1 + months, 12)
    if year > 9999:
        return ""
    return date(year, month + 1, min(start.day, monthrange(year, month + 1)[1])).isoformat()


def unique(items):
    return (isinstance(items, list) and all(isinstance(i, dict) and valid_id(i.get("id")) for i in items)
            and len({i["id"] for i in items}) == len(items))


def fields_valid(fields, key, shared):
    width, positions = SHARED[key]
    return (isinstance(fields, list) and len(fields) == width
            and all(isinstance(value, str) and (not value or (index in positions) == shared)
                    for index, value in enumerate(fields)))


def valid_domain(record):
    if "domain" not in record:
        return True
    domain = record["domain"]
    if not isinstance(domain, dict) or set(domain) != {"version", "objects", "instances"} or domain["version"] != 2:
        return False
    rooms = record.get("home", {}).get("rooms", [])
    objects, instances = domain["objects"], domain["instances"]
    if not all(unique(items) for items in (rooms, objects, instances)):
        return False
    room_ids = {r["id"]: j for j, r in enumerate(rooms)}
    index = {obj["id"]: obj for obj in objects}
    for obj in objects:
        if (set(obj) != {"id", "key", "fields", "rules"} or not isinstance(obj["key"], str)
                or obj["key"] not in SHARED or not fields_valid(obj["fields"], obj["key"], True)
                or not unique(obj["rules"])):
            return False
        for rule in obj["rules"]:
            if (set(rule) != {"id", "title", "intervalMonths", "source", "notes"}
                    or not all(isinstance(rule[k], str) for k in ("title", "source", "notes"))
                    or not rule["title"].strip() or type(rule["intervalMonths"]) is not int
                    or not 0 <= rule["intervalMonths"] <= 1200):
                return False
    projected = {k: [] for k in SHARED}
    links = {k: [] for k in SHARED}
    for instance in instances:
        if (set(instance) != {"id", "objectId", "roomId", "area", "fields", "schedules", "logs"}
                or not valid_id(instance["objectId"]) or instance["objectId"] not in index
                or not isinstance(instance["area"], str)
                or (instance["roomId"] is not None and
                    (not valid_id(instance["roomId"]) or instance["roomId"] not in room_ids))
                or not unique(instance["schedules"]) or not unique(instance["logs"])):
            return False
        obj = index[instance["objectId"]]
        key = obj["key"]
        if not fields_valid(instance["fields"], key, False):
            return False
        rules = {r["id"]: r for r in obj["rules"]}
        schedules = instance["schedules"]
        if len(schedules) != len(rules):
            return False
        seen = set()
        for schedule in schedules:
            if (set(schedule) != {"id", "ruleId", "anchorDate", "lastCompleted", "firstDue", "nextDue"}
                    or not valid_id(schedule["ruleId"]) or schedule["ruleId"] not in rules
                    or schedule["ruleId"] in seen
                    or not all(valid_date(schedule[k]) for k in ("anchorDate", "lastCompleted", "firstDue", "nextDue"))
                    or schedule["nextDue"] != due(rules[schedule["ruleId"]], schedule)):
                return False
            seen.add(schedule["ruleId"])
        for log in instance["logs"]:
            if (set(log) != {"id", "date", "description", "ruleId"} or not valid_date(log["date"], empty=False)
                    or not isinstance(log["description"], str) or not log["description"].strip()
                    or (log["ruleId"] is not None and not valid_id(log["ruleId"]))):
                return False
        row = [obj["fields"][j] if j in SHARED[key][1] else v for j, v in enumerate(instance["fields"])]
        room_index = room_ids.get(instance["roomId"])
        if key == "paint":
            row[0] = (rooms[room_index]["name"] if room_index is not None else "") or instance["area"] or row[0]
        projected[key].append(row)
        links[key].append({"room": room_index, "paint": None, "area": instance["area"]})
    # The projection is deliberately validated to prevent a stale client from
    # editing compatibility rows while leaving normalized records unchanged.
    for key in SHARED:
        actual = record["rows"].get(key, [])
        actual_links = record.get("inventory", {}).get("links", {}).get(key, [])
        if actual != projected[key] or actual_links != links[key]:
            return False
    return not record.get("inventory", {}).get("paints", [])
