"""Append explicitly reviewed records to the latest home in the project transaction."""

import json
from uuid import uuid4
from firebase_admin import firestore
from records import valid_record
from domain import SHARED, valid_date
from households import check, read

TYPES = {"equipment": 0, "parts": 1, "finishes": 1, "services": 2}


def append_records(tx, ref, project, entries):
    check(isinstance(entries, list) and 1 <= len(entries) <= 20, "Choose up to 20 room records.")
    stored = read(tx, ref)
    record = json.loads(stored.get("json", "{}"))
    check(valid_record(record) and "domain" in record, "Open and sync the home before adding records.")
    rooms = {room["id"]: i for i, room in enumerate(record["home"]["rooms"])}
    domain = record["domain"]
    links = record.setdefault("inventory", dict(paints=[], links={}))["links"]
    for entry in entries:
        check(isinstance(entry, dict))
        room = entry.get("room")
        section = entry.get("section")
        values = entry.get("values")
        check(
            isinstance(room, str) and room in rooms and room in [project["room"], *project["linked"]],
            "Choose a current project room.",
        )
        check(isinstance(section, str) and section in TYPES)
        width, shared = SHARED.get(section, (8, set()))
        check(
            isinstance(values, list)
            and len(values) == width
            and all(isinstance(v, str) and len(v) <= 300 for v in values)
            and values[TYPES[section]].strip(),
            "Complete the required room fields.",
        )
        if section == "equipment":
            check(
                valid_date(values[4]) and valid_date(values[5]),
                "Check the installation and warranty dates.",
            )
        if section == "services":
            check(valid_date(values[0], False), "Choose the service date.")
        else:
            # A new object keeps this installation independent of existing maintenance rules.
            oid = uuid4().hex
            domain["objects"].append(
                dict(
                    id=oid,
                    key=section,
                    rules=[],
                    fields=[v if i in shared else "" for i, v in enumerate(values)],
                )
            )
            domain["instances"].append(
                dict(
                    id=uuid4().hex,
                    objectId=oid,
                    roomId=room,
                    fields=["" if i in shared else v for i, v in enumerate(values)],
                    area="",
                    schedules=[],
                    logs=[],
                )
            )
        rows = record["rows"].setdefault(section, [])
        indices = links.setdefault(section, [])
        indices.extend([None] * (len(rows) - len(indices)))
        indices.append(dict(room=rooms[room], paint=None, area=""))
        rows.append(values)
        if section not in record["selected"]:
            record["selected"].append(section)
    encoded = json.dumps(record, ensure_ascii=False, separators=(",", ":"))
    check(valid_record(record), "Room records could not be validated. No changes were saved.")
    check(len(encoded.encode()) <= 800000, "The home exceeds 800 KB. Choose fewer records.")
    tx.set(ref, dict(revision=stored["revision"] + 1, json=encoded, updatedAt=firestore.SERVER_TIMESTAMP))
