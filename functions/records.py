"""Home schema validation shared by sync and project closeout."""

from safety import valid_safety
from floor_plan import valid_plan
from domain import valid_domain, valid_id

WIDTHS = dict(
    paint=8,
    equipment=8,
    schedule=7,
    services=8,
    parts=6,
    utilities=6,
    finishes=7,
    exterior=6,
    contacts=6,
    other=5,
)
PAINT_FIELDS = {"surface", "product", "color", "sheen", "formula"}


def valid_home(home):
    if not isinstance(home, dict) or set(home) != {"floors", "basement", "rooms"}:
        return False
    floors, basement, rooms = home["floors"], home["basement"], home["rooms"]
    if (
        type(floors) is not int
        or not 1 <= floors <= 30
        or type(basement) is not bool
        or not isinstance(rooms, list)
        or len(rooms) > 500
    ):
        return False
    locations = ["", "outside", *(str(floor) for floor in range(1, floors + 1))]
    if basement:
        locations.append("basement")

    def valid_text(value, max_length):
        return isinstance(value, str) and bool(value.strip()) and len(value) <= max_length

    return all(
        isinstance(room, dict)
        and set(room)
        in ({"type", "name", "floor", "direction"}, {"id", "type", "name", "floor", "direction"})
        and ("id" not in room or valid_id(room["id"]))
        and valid_text(room["type"], 80)
        and valid_text(room["name"], 120)
        and room["floor"] in locations
        and room["direction"] in ("", "North", "South", "East", "West")
        for room in rooms
    )


def valid_inventory(inventory, rows, room_count):
    if not isinstance(inventory, dict) or set(inventory) != {"paints", "links"}:
        return False
    paints, links = inventory["paints"], inventory["links"]
    if (
        not isinstance(paints, list)
        or not isinstance(links, dict)
        or not all(
            isinstance(paint, dict)
            and set(paint) == PAINT_FIELDS
            and all(isinstance(value, str) for value in paint.values())
            for paint in paints
        )
    ):
        return False

    def valid_index(index, size):
        return index is None or (type(index) is int and 0 <= index < size)

    for key, entries in links.items():
        if key not in rows or not isinstance(entries, list) or len(entries) > len(rows[key]):
            return False
        for entry in entries:
            if entry is None:
                continue
            if (
                not isinstance(entry, dict)
                or set(entry) != {"room", "paint", "area"}
                or not isinstance(entry["area"], str)
                or not valid_index(entry["room"], room_count)
                or not valid_index(entry["paint"], len(paints) if key == "paint" else 0)
            ):
                return False
    return True


def valid_record(data):
    required = {"property", "selected", "rows"}
    if not isinstance(data, dict) or not required <= data.keys() <= required | {
        "home",
        "inventory",
        "domain",
        "safety",
        "supplies",
        "floorPlan",
        "measures",
    }:
        return False
    if "supplies" in data and not valid_supplies(data["supplies"]):
        return False
    if "safety" in data and not valid_safety(data["safety"]):
        return False
    if "home" in data and not valid_home(data["home"]):
        return False
    if "measures" in data and not valid_measures(data):
        return False
    selected, rows = data["selected"], data["rows"]
    return (
        isinstance(data["property"], str)
        and isinstance(selected, list)
        and all(isinstance(k, str) and k in WIDTHS for k in selected)
        and len(set(selected)) == len(selected)
        and isinstance(rows, dict)
        and all(
            k in WIDTHS
            and isinstance(entries, list)
            and all(
                isinstance(row, list)
                and len(row) <= WIDTHS[k]
                and all(isinstance(v, str) or v is None for v in row)
                for row in entries
            )
            for k, entries in rows.items()
        )
        and (
            "inventory" not in data
            or valid_inventory(data["inventory"], rows, len(data.get("home", {}).get("rooms", [])))
        )
        and valid_domain(data) and valid_plan(data)
    )


def valid_supplies(items):
    from domain import valid_date

    def amount(value):
        return type(value) is int and 0 <= value <= 10**12

    if not isinstance(items, list) or len(items) > 500:
        return False
    ids = set()
    required = {"id", "name", "unit", "storage", "stock", "min", "schedule", "shared", "claimed"}
    for row in items:
        if not isinstance(row, dict) or not required <= row.keys() <= required | {"undo", "once"}:
            return False
        if not amount(row.get("once", 0)):
            return False
        if not valid_id(row["id"]) or row["id"] in ids:
            return False
        ids.add(row["id"])
        if not all(
            isinstance(row[k], str) and len(row[k]) <= 150 for k in ("name", "unit", "storage", "claimed")
        ):
            return False
        if not row["name"].strip() or not row["unit"].strip() or type(row["shared"]) is not bool:
            return False
        if (
            not amount(row["stock"])
            or not amount(row["min"])
            or (row["schedule"] != "" and not valid_id(row["schedule"]))
        ):
            return False
        if "undo" in row:
            u = row["undo"]
            if (
                not isinstance(u, dict)
                or set(u) != {"log", "used", "firstDue", "lastCompleted"}
                or not valid_id(u["log"])
                or not amount(u["used"])
                or not valid_date(u["firstDue"])
                or not valid_date(u["lastCompleted"])
            ):
                return False
    return True


def valid_measures(data):
    def dim(n):
        return type(n) in (float, int) and 0 < n <= 100000

    m = data["measures"]
    if not isinstance(m, dict) or set(m) != {"rooms", "version"} or type(m["version"]) is not int or m["version"] != 1:
        return False
    if not isinstance(m["rooms"], list) or len(m["rooms"]) > 500:
        return False
    ids = {room.get("id") for room in data.get("home", {}).get("rooms", [])}
    for r in m["rooms"]:
        if not isinstance(r, dict) or set(r) != {"room", "unit", "height", "walls", "openings", "shape"}:
            return False
        if not valid_id(r["room"]) or r["room"] not in ids or r["unit"] not in ("ft", "m") or not dim(r["height"]):
            return False
        ids.remove(r["room"])
        shape = r["shape"]
        if not isinstance(shape, str) or len(shape) > 10 or (shape and not (shape.isascii() and shape.isdigit())):
            return False
        walls = r["walls"]
        if not isinstance(walls, list) or not 1 <= len(walls) <= 80 or not all(map(dim, walls)):
            return False
        openings = r["openings"]
        if not isinstance(openings, list) or len(openings) > 100:
            return False
        refs = set()
        for o in openings:
            if not isinstance(o, dict) or set(o) != {"width", "height", "ref"}:
                return False
            ref = o["ref"]
            if not isinstance(ref, str) or not 1 <= len(ref) <= 100 or ref in refs or not dim(o["width"]) or not dim(o["height"]):
                return False
            refs.add(ref)
    return True
