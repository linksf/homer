"""Validate compact floor geometry against the signed-in home's rooms and inventory."""
from math import isfinite
import re

from domain import valid_id


def integer(n, low=-5000, high=5000):
    return type(n) is int and low <= n <= high


def text(value, limit):
    return isinstance(value, str) and len(value) <= limit


def uses_layout_features(record):
    # Called only for validated home records. Also guard deleted stair links
    # whose saved route is still awaiting review.
    plan = (record or {}).get("floorPlan", {})
    return (any(p.get("independent") or any(len(o) == 6 for o in p["openings"])
                or any(abs(s["rise"]) > 1 for s in p["stairs"])
                for p in plan.get("floors", {}).values())
            or any(abs(a["level"]-b["level"]) > 1 for r in plan.get("routes", [])
                   for a, b in zip(r["legs"], r["legs"][1:])))


def valid_plan(record):
    if "floorPlan" not in record:
        return True
    try:
        return _valid(record)
    except (KeyError, TypeError, ValueError, IndexError, AttributeError, OverflowError):
        return False


def _valid(record):
    data, home = record["floorPlan"], record["home"]
    if not isinstance(data, dict) or set(data) not in ({"version", "floors"}, {"version","floors","routes"}) or not integer(data["version"], 1, 1):
        return False
    floors = data["floors"]
    if not isinstance(floors, dict) or "0" not in floors or len(floors) > 31:
        return False
    if not valid_routes(data.get("routes", []), floors):
        return False
    rooms = {r["id"]: r["floor"] for r in home["rooms"]}
    items = {i["id"]: i["roomId"] for i in record["domain"]["instances"]}
    front = False
    seen_rooms, seen_items, stairs = set(), set(), {}
    for key, floor in floors.items():
        n = int(key)
        if str(n) != key or not -int(home["basement"]) <= n < home["floors"]:
            return False
        if (not isinstance(floor, dict) or floor.get("independent", True) is not True
                or set(floor) - {"independent", "precision"} != {"rooms", "runs", "cuts", "openings", "pins", "stairs"}):
            return False
        links = floor["rooms"]
        if not isinstance(links, dict) or not 1 <= len(links) <= 24:
            return False
        if "precision" in floor:
            dims = floor["precision"]
            if not isinstance(dims, dict) or not dims or not dims.keys() <= links.keys():
                return False
            for dim in dims.values():
                if (not isinstance(dim, dict) or set(dim) != {"depth", "shape", "unit", "width"}
                        or dim["unit"] not in ("ft", "m")
                        or not isinstance(dim["shape"], str) or not re.fullmatch(r"[0-9]{1,10}", dim["shape"])
                        or any(type(x) not in (int, float) or not .01 <= x <= 100000
                               for x in (dim["width"], dim["depth"]))):
                    return False
        for local, room_id in links.items():
            if not re.fullmatch(r"[1-9][0-9]?", local):
                return False
            if room_id is not None:
                if (rooms.get(room_id) != ("basement" if n == -1 else str(n+1))
                        or room_id in seen_rooms):
                    return False
                seen_rooms.add(room_id)
        if not all(isinstance(floor[k], list) for k in ("runs", "openings", "pins", "stairs")):
            return False
        cells = {}
        for row in floor["runs"]:
            if not isinstance(row, list) or len(row) != 4 or not all(integer(v) for v in row):
                return False
            x, y, length, room = row
            if length <= 0 or len(cells) + length > 2400 or str(room) not in links:
                return False
            for i in range(x, x+length):
                if (i, y) in cells or i > 5000:
                    return False
                cells[i, y] = room
        for local in links:
            left = {xy for xy, r in cells.items() if r == int(local)}
            if len(left) < 6:
                return False
            stack = [next(iter(left))]
            while stack:
                xy = stack.pop()
                if xy in left:
                    left.remove(xy)
                    x, y = xy
                    stack.extend(((x+1,y), (x-1,y), (x,y+1), (x,y-1)))
            if left:
                return False
        cuts = {}
        for pos, direction in floor["cuts"].items():
            x, y = map(int, pos.split(","))
            dx, dy = direction
            if (not isinstance(direction, list) or not integer(dx) or not integer(dy)
                    or abs(dx) != 1 or abs(dy) != 1 or pos != f"{x},{y}"
                    or (x,y) not in cells or (x+dx,y) in cells or (x,y+dy) in cells):
                return False
            cuts[x,y] = (dx,dy)
        occupied = set()
        for o in floor["openings"]:
            if not isinstance(o, list) or len(o) not in (4, 5, 6) or (len(o) >= 5 and not text(o[4], 36)):
                return False
            axis, line, start, kind = o[:4]
            if (axis not in ("h","v") or not integer(line) or not integer(start)
                    or kind not in ("Door","Passage","Window")):
                return False
            if len(o) == 6:
                if kind != "Door" or o[5] not in ("front", "back", "side"):
                    return False
                if o[5] == "front":
                    if front:
                        return False
                    front = True
            for i in (start,start+1):
                a,b = ((i,line-1),(i,line)) if axis == "h" else ((line-1,i),(line,i))
                pair = cells.get(a), cells.get(b)
                dim = int(axis == "h")
                if ((len(o) == 6 and all(pair)) or pair[0] == pair[1] or (i != start and pair != previous)
                        or cuts.get(a,(0,0))[dim] == 1 or cuts.get(b,(0,0))[dim] == -1
                        or (axis,line,i) in occupied):
                    return False
                previous = pair
                occupied.add((axis,line,i))
        pin_ids = set()
        for pin in floor["pins"]:
            if (not isinstance(pin,dict) or not valid_id(pin["id"]) or pin["id"] in pin_ids
                    or not integer(pin["room"]) or not all(type(pin[k]) in (float,int)
                    and isfinite(pin[k]) for k in ("x","y"))):
                return False
            pin_ids.add(pin["id"])
            xy = (int(pin["x"]//1), int(pin["y"]//1))
            if cells.get(xy) != pin["room"] or xy in cuts:
                return False
            base = {"id","room","x","y"}
            if "instanceId" in pin:
                ident = pin["instanceId"]
                if (set(pin) != base | {"instanceId"} or ident in seen_items or not items.get(ident)
                        or items[ident] != links[str(pin["room"])]):
                    return False
                seen_items.add(ident)
            elif (set(pin) != base | {"title","notes"} or not text(pin["title"],50)
                  or not pin["title"].strip() or not text(pin["notes"],150)):
                return False
        used = set()
        for st in floor["stairs"]:
            if (not isinstance(st,dict) or set(st) != {"id","room","rise","heading","x","y"}
                    or not valid_id(st["id"]) or not all(integer(st[k]) for k in st if k != "id")
                    or st["heading"] not in range(4) or not 1 <= abs(st["rise"]) <= 30):
                return False
            width = 3 if st["heading"] % 2 else 2
            for x in range(st["x"],st["x"]+width):
                for y in range(st["y"],st["y"]+5-width):
                    if cells.get((x,y)) != st["room"] or (x,y) in used or (x,y) in cuts:
                        return False
                    used.add((x,y))
            stairs.setdefault(st["id"], []).append((n,st))
    for ends in stairs.values():
        if len(ends) != 2:
            return False
        (n,a),(m,b) = ends
        if (n+a["rise"] != m or m+b["rise"] != n or a["x"] != b["x"] or a["y"] != b["y"]
                or (a["heading"]+2)%4 != b["heading"]):
            return False
    return True


def valid_routes(routes, floors):
    if not isinstance(routes, list) or len(routes) > 48:
        return False
    for r in routes:
        if (not isinstance(r, dict) or set(r) != {"name","meeting","legs"}
                or not text(r["name"],60) or not r["name"].strip() or not text(r["meeting"],120)
                or not isinstance(r["legs"],list) or not 1 <= len(r["legs"]) <= 31):
            return False
        for i, leg in enumerate(r["legs"]):
            last = i == len(r["legs"])-1
            key = "exit" if last else "stair"
            if (not isinstance(leg,dict) or set(leg) != {"level","points",key}
                    or not integer(leg["level"]) or str(leg["level"]) not in floors
                    or not isinstance(leg["points"],list) or not 1 <= len(leg["points"]) <= 2400):
                return False
            for j, p in enumerate(leg["points"]):
                if (not isinstance(p,list) or len(p) != 2 or not all(integer(v,-5001,5001) for v in p)
                        or j and sum(abs(a-b) for a,b in zip(p,leg["points"][j-1])) != 1):
                    return False
            a = leg[key]
            if (not isinstance(a,list) or len(a) != 4
                    or not all(integer(v,-5001,5001) for v in a[1:3])):
                return False
            if last:
                if a[0] not in ("h","v") or a[3] not in ("Door","Window","Passage"):
                    return False
            elif (not valid_id(a[0]) or not integer(a[3],0,3)
                  or leg["level"] == r["legs"][i+1]["level"]):
                return False
    return True
