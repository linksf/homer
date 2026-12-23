"""Transactional household membership and shared work. New households use independent IDs."""

import chores
from datetime import date, timedelta
import hashlib
import json
import re
import secrets
import time

from firebase_admin import firestore
from firebase_functions import https_fn


def check(ok, message="Check the form fields.", code="INVALID_ARGUMENT"):
    if not ok:
        raise https_fn.HttpsError(getattr(https_fn.FunctionsErrorCode, code), message)


def allow(ok):
    check(ok, "Access denied. Refresh your households.", "PERMISSION_DENIED")


def field(data, key, limit=120, optional=False):
    value = data.get(key, "")
    check(isinstance(value, str) and len(value) <= limit and (optional or value.strip()))
    return value.strip()


def key(data, name):
    value = field(data, name, 128)
    check(re.fullmatch(r"[A-Za-z0-9_-]+", value))
    return value


def read(tx, ref):
    return ref.get(transaction=tx).to_dict() or {}


def rows(tx, query):
    return [doc.to_dict() for doc in query.stream(transaction=tx)]


def record_ref(db, group, info):
    # Historical groups used a UID for the group id. Preserve their existing path.
    origin = info.get("recordOwner", group.id)
    if origin:
        return db.collection("homeRecords").document(origin)
    return group.collection("records").document("home")


def editor_access(db, tx, home, uid):
    group = db.collection("households").document(home)
    info = read(tx, group)
    allow(info.get("people", {}).get(uid, {}).get("role") in ("editor", "owner"))
    person = info["people"][uid]
    return record_ref(db, group, info), person["role"] == "owner", person.get("grant", "")


def assert_can_own(db, tx, uid):
    slot = db.collection("ownedHomes").document(uid)
    old = read(tx, db.collection("households").document(uid))
    check(
        not read(tx, slot) and old.get("people", {}).get(uid, {}).get("role") != "owner",
        "This account already owns a household.",
    )
    return slot


def event(item, people, actor, now, note):
    if item["assigned"] and item["assigned"] != item.get("activeAssignee") and item["status"] != "Resolved":
        item["assignmentAt"] = now
    item["activeAssignee"] = item["assigned"] if item["status"] != "Resolved" else ""
    item["version"] += 1
    item["updated"] = now
    item["history"].append(
        dict(
            actor=people[actor]["name"],
            at=now,
            status=item["status"],
            note=note,
            assignee=people.get(item["assigned"], {}).get("name", ""),
            due=item["due"],
        )
    )


def change(data, item, uid, people, rooms, now):
    action = data["action"]
    manager = people[uid]["role"] in ("owner", "editor")
    note = field(data, "note", 700, True)
    if action == "create":
        check(not item, "Already submitted. Refresh the list.", "ALREADY_EXISTS")
        kind = data.get("kind")
        check(kind in ("Repair", "Improvement", "Task", "Appointment"))
        allow(manager or kind in ("Repair", "Improvement"))
        room = field(data, "room", 128, True)
        check(not room or room in rooms, "Choose a current room.")
        priority = data.get("priority", "Normal")
        check(priority in ("Normal", "Urgent"))
        item = dict(
            id=key(data, "id"),
            title=field(data, "title"),
            kind=kind,
            room=room,
            location=rooms.get(room, "Whole home"),
            priority=priority,
            reporter=uid,
            assigned="",
            due="",
            status="New",
            version=0,
            history=[],
        )
    else:
        allow(item and (manager or uid in (item["reporter"], item["assigned"])))
        if action == "complete" and item["status"] == "Resolved":
            return item
        check(
            type(data.get("version")) is int and data["version"] == item["version"],
            "This item changed. Refresh before continuing.",
            "ABORTED",
        )
        if action == "reopen":
            allow(manager or uid == item["reporter"])
            check(item["status"] == "Resolved" and note, "Add a reason for reopening.")
            item.update(status="New", assigned="", due="")
            item.pop("duplicateOf", None)
            item.pop("decision", None)
        elif action in ("declineRequest", "duplicate"):
            allow(manager and item["kind"] in ("Repair", "Improvement"))
            check(item["status"] != "Resolved" and note, "Add an explanation for the reporter.")
            decision = "Declined" if action == "declineRequest" else "Duplicate"
            item.update(status="Resolved", decision=decision)
            note = decision + " · " + note
            if action == "duplicate":
                item["duplicateOf"] = key(data, "target")
        elif action == "convertTask":
            allow(manager and item["kind"] in ("Repair", "Improvement"))
            check(item["status"] != "Resolved" and not item.get("asTask"), "Choose an open request.")
            item["asTask"] = True
            note = "Added to tasks. The original request stays linked."
        elif action == "complete":
            allow(manager or item["assigned"] == uid)
            check(note or item["kind"] == "Task", "Add a resolution note.")
            item["status"] = "Resolved"
        else:
            allow(manager and action == "update")
            check(item["status"] != "Resolved", "Reopen this item first.")
    if action in ("create", "update") and manager:
        assigned = field(data, "assigned", 128, True)
        check(not assigned or assigned in people, "Choose a current household member.")
        due = field(data, "due", 10, True)
        try:
            check(not due or date.fromisoformat(due).isoformat() == due)
        except ValueError:
            check(False, "Check the due date.")
        status = data.get("status", "Assigned" if assigned else "New")
        check(
            status in ("New", "Assigned", "In progress", "Waiting") and (status == "New") == (not assigned),
            "Assign a person for active work.",
        )
        check(status != "Waiting" or (note and due), "Add a reason and review date.")
        item.update(assigned=assigned, due=due, status=status)
    event(item, people, uid, now, note)
    check(len(json.dumps(item).encode()) < 740000, "This history is full. Create a follow-up.")
    return item


def save_work(tx, ref, item):
    # Newest updates stay inline. Older immutable chunks load only on demand.
    if len(item["history"]) > 10:
        count = item.get("archived", 0)
        batch = item["history"][:-5]
        count += len(batch)
        tx.set(ref.collection("history").document(str(count)), dict(end=count, events=batch))
        item.update(history=item["history"][-5:], archived=count)
    tx.set(ref, item)


def release_assignments(db, job):
    @firestore.transactional
    def batch(tx):
        task = read(tx, job)
        if not task:
            return False
        group = job.parent.parent
        people = read(tx, group)["people"]
        target = job.id
        check(target not in people)
        work = group.collection("work")
        found = {
            i["id"]: i
            for prop in ("activeAssignee", "swap")
            for i in rows(tx, work.where(prop, "==", target).limit(40))
        }
        if not found:
            tx.delete(job)
            return False
        owner = next(uid for uid, p in people.items() if p["role"] == "owner")
        for i in found.values():
            note = "Swap canceled."
            if i["assigned"] == target and i["status"] != "Resolved":
                i.update(assigned="", status="New")
                note = "Assignee left the household."
            i["swap"] = ""
            event(i, people, owner, task["at"], note)
            i["history"][-1]["actor"] = task["actor"]
            save_work(tx, work.document(i["id"]), i)
        return True

    for _ in range(12):
        if not batch(db.transaction()):
            return


def board_page(tx, work, uid, manager, data):
    from google.cloud.firestore_v1.base_query import FieldFilter, Or

    query = work.order_by("__name__")
    if not manager:
        query = query.where(
            filter=Or([FieldFilter(k, "==", uid) for k in ("assigned", "reporter", "swap")])
        )
    if data.get("after"):
        query = query.start_after({"__name__": work.document(key(data, "after"))})
    page = rows(tx, query.limit(81))
    return {i["id"]: i for i in page[:80]}, page[79]["id"] if len(page) > 80 else ""


def handle(db, auth, data):
    check(auth, "Sign in first.", "UNAUTHENTICATED")
    check(isinstance(data, dict))
    uid = auth.uid
    email = auth.token.get("email", "").strip().lower()
    check(
        email and auth.token.get("email_verified") is True,
        "Verify your email first.",
        "FAILED_PRECONDITION",
    )
    action = field(data, "action", 24)
    name = (auth.token.get("name") or email.split("@")[0])[:60]
    home = key(data, "home") if "home" in data else uid
    if action == "start":
        allow(home == uid)
        home = "h_" + secrets.token_hex(16)
    groups = db.collection("households")
    group = groups.document(home)
    work = group.collection("work")

    schedules = group.collection("choreSeries")
    if action in ("board", "day", "week") and not data.get("after"):
        # Authenticate before catch-up and recheck inside every transaction.
        allow(uid in (group.get().to_dict() or {}).get("people", {}))
        now = int(time.time())
        for doc in schedules.where("state", "==", "active").stream():
            rule = doc.to_dict()
            if rule.get("through") != str(chores.local_day(rule["zone"], now)):
                refresh_series(db, doc.reference, now, uid)

    def address_id(address):
        return hashlib.sha256(address.encode()).hexdigest()

    @firestore.transactional
    def execute(tx):
        now = int(time.time())
        if action == "list":
            homes = [
                dict(
                    home=g["home"],
                    title=g["title"],
                    role=g["people"][uid]["role"],
                    personal=g.get("recordOwner", g["home"]) == uid,
                )
                for g in rows(tx, groups.where("users", "array_contains", uid))
            ]
            offers = []
            for g in rows(tx, groups.where("pending", "array_contains", address_id(email))):
                offer = g["invites"][address_id(email)]
                if offer["expires"] > now and uid not in g["people"]:
                    offers.append(dict(offer, home=g["home"], title=g["title"]))
            return dict(homes=homes, offers=offers)
        info = read(tx, group)
        people = info.get("people", {})
        invites = {k: v for k, v in info.get("invites", {}).items() if v["expires"] > now}

        if action == "start":
            info["recordOwner"] = uid
        home_record = record_ref(db, group, info)
        transfer = info.get("transfer")
        if transfer and transfer["expires"] <= now:
            transfer = None

        def save():
            tx.set(
                group,
                dict(
                    home=home,
                    title=info["title"],
                    people=people,
                    users=list(people),
                    invites=invites,
                    pending=list(invites),
                    zone=info.get("zone", ""),
                    recordOwner=info.get("recordOwner", home),
                    transfer=transfer,
                    ownershipEpoch=info.get("ownershipEpoch", ""),
                ),
            )
            return dict(home=home)

        def record():
            return json.loads(read(tx, home_record).get("json", "{}"))

        if action == "start":
            slot = assert_can_own(db, tx, uid)
            check("title" not in info, "Household already exists. Refresh to open it.")
            check(record().get("home"), "Create a home and sync it first.")
            info["title"] = field(data, "title", 64)
            tx.create(slot, {"home": home})
            people[uid] = dict(
                name=name, grant=secrets.token_hex(16), role="owner", address=address_id(email)
            )
            return save()
        if action in ("accept", "decline"):
            offer = invites.pop(address_id(email), None)
            allow(offer and offer["id"] == data.get("id") and uid not in people)
            if action == "accept":
                check(
                    not read(tx, group.collection("pendingRemoval").document(uid)),
                    "Assignment cleanup is still running. Try again later.",
                )
                check(len(people) < 32, "Household is full.")
                people[uid] = dict(
                    name=name, grant=secrets.token_hex(16), role=offer["role"], address=address_id(email)
                )
            return save()
        allow(uid in people)
        role = people[uid]["role"]
        if action in ("backup", "reviewRestore", "restore"):
            import backup

            return backup.handle(db, tx, group, home_record, info, data, uid)
        if action == "offerTransfer":
            allow(role == "owner")
            target = key(data, "target")
            allow(target in people and people[target]["role"] == "editor")
            assert_can_own(db, tx, target)
            transfer = dict(id=secrets.token_hex(16), source=uid, target=target, expires=now + 72 * 3600)
            return save()
        if action in ("cancelTransfer", "acceptTransfer"):
            allow(
                transfer
                and transfer["id"] == data.get("id")
                and uid in (transfer["source"], transfer["target"])
            )
            if action == "acceptTransfer":
                source = transfer["source"]
                allow(transfer["target"] == uid and role == "editor" and people[source]["role"] == "owner")
                slot = assert_can_own(db, tx, uid)
                old_slot = db.collection("ownedHomes").document(source)
                check(read(tx, old_slot).get("home", home) == home)
                if info.get("recordOwner", home):
                    # Detach the current revision. Neither private account record is overwritten.
                    current = read(tx, home_record)
                    check(current.get("json"), "Sync the household record before transfer.")
                    tx.create(group.collection("records").document("home"), current)
                    info["recordOwner"] = ""
                people[uid].update(role="owner", grant=secrets.token_hex(16))
                people[source].update(role="editor", grant=secrets.token_hex(16))
                info["ownershipEpoch"] = secrets.token_hex(16)
                invites.clear()
                tx.delete(old_slot)
                tx.create(slot, {"home": home})
            transfer = None
            return save()
        if action in ("invite", "cancel", "role", "remove", "leave"):
            allow(role == "owner" or (action == "leave" and role != "owner"))
            if action in ("invite", "role"):
                check(data.get("role") in ("member", "editor"))
            if action in ("invite", "cancel"):
                address = field(data, "email", 254).lower()
                check(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", address), "Enter a valid email.")
                token = address_id(address)
                if action == "invite":
                    check(all(p["address"] != token for p in people.values()), "Already a member.")
                    check(token in invites or len(invites) < 32, "Too many pending invitations.")
                    invites[token] = dict(
                        email=address,
                        role=data["role"],
                        id=secrets.token_hex(16),
                        inviter=email,
                        expires=now + 72 * 3600,
                    )
                else:
                    invites.pop(token, None)
            else:
                target = uid if action == "leave" else key(data, "target")
                allow(target in people and people[target]["role"] != "owner")
                if transfer and transfer["target"] == target:
                    transfer = None
                if action == "role":
                    people[target].update(role=data["role"], grant=secrets.token_hex(16))
                else:
                    rules = rows(tx, schedules.where("state", "in", ["active", "paused"]))
                    for rule in rules:
                        if target in rule["order"]:
                            rule["order"].remove(target)
                            rule["version"] += 1
                            tx.set(schedules.document(rule["id"]), rule)
                    tx.set(
                        group.collection("pendingRemoval").document(target),
                        dict(actor=people[uid]["name"], at=now),
                    )
                    del people[target]
            return save()
        rooms = {r["id"]: r["name"] for r in record().get("home", {}).get("rooms", []) if r.get("id")}
        manager = role != "member"
        if action in ("addImage", "removeImage", "viewImage"):
            import attachments

            return attachments.handle(tx, group, data, manager, uid, now)
        if action in (
            "projects",
            "project",
            "newProject",
            "editProject",
            "linkWork",
            "milestone",
            "toggleMilestone",
            "projectStatus",
            "budget",
            "order",
            "payment",
            "refund",
        ):
            allow(manager)
            import projects

            return projects.handle(tx, group, data, rooms, uid, now, home_record)
        if action == "week":
            try:
                start = date.fromisoformat(field(data, "start", 10))
                end = start + timedelta(days=7)
            except (ValueError, OverflowError):
                check(False, "Choose a valid week.")
            paused = {r["id"] for r in rows(tx, schedules.where("state", "==", "paused"))}
            fields = (
                "id",
                "title",
                "location",
                "kind",
                "due",
                "dueAt",
                "clock",
                "room",
                "assigned",
                "status",
                "asTask",
            )
            query = (
                work.where("due", ">=", str(start))
                .where("due", "<", str(end))
                .select([*fields, "reporter", "series"])
            )
            # Page work and milestone sources independently. Recheck the current
            # membership on every read, including pages with no visible results.
            cursor = data.get("after", {})
            check(isinstance(cursor, dict))
            work_cursor = cursor.get("work", {})
            project_cursor = cursor.get("project", "")
            entries = []
            more_work = more_projects = None
            page = []
            if work_cursor is not None:
                check(isinstance(work_cursor, dict))
                query = query.order_by("due").order_by("__name__")
                if work_cursor:
                    due = field(work_cursor, "due", 10)
                    check(str(start) <= due < str(end))
                    query = query.start_after(
                        {"due": due, "__name__": work.document(key(work_cursor, "id"))}
                    )
                page = rows(tx, query.limit(81))
                if len(page) > 80:
                    more_work = {"id": page[79]["id"], "due": page[79]["due"]}
            for i in page[:80]:
                if i["status"] == "Resolved" or i.get("series") in paused:
                    continue
                if manager or uid in (i["assigned"], i["reporter"]):
                    entries.append({k: i[k] for k in fields if k in i})
            if manager and project_cursor is not None:
                projects_ref = group.collection("projects")
                query = projects_ref.select(["id", "title", "status", "room", "milestones"]).order_by(
                    "__name__"
                )
                if project_cursor:
                    query = query.start_after({"__name__": projects_ref.document(key(cursor, "project"))})
                projects_page = rows(tx, query.limit(11))
                if len(projects_page) > 10:
                    more_projects = projects_page[9]["id"]
                for project in projects_page[:10]:
                    if project["status"] == "Closed":
                        continue
                    for n, m in enumerate(project["milestones"]):
                        if not m["done"] and str(start) <= m["due"] < str(end):
                            entries.append(
                                dict(
                                    id=project["id"] + "-" + str(n),
                                    project=project["id"],
                                    title=project["title"] + " · " + m["title"],
                                    kind="Milestone",
                                    room=project["room"],
                                    due=m["due"],
                                    assigned="",
                                    location=rooms.get(project["room"], "Former room"),
                                )
                            )
            return dict(
                items=entries,
                grant=people[uid].get("grant", ""),
                after={"work": more_work, "project": more_projects} if more_work or more_projects else None,
                role=role,
                rooms=rooms,
                people={k: v["name"] for k, v in people.items()},
                zone=info.get("zone", ""),
                title=info["title"],
            )
        if action in ("shopping", "claim", "release", "receive"):
            home_ref = home_record
            saved = read(tx, home_ref)
            current = json.loads(saved.get("json", "{}"))
            def needed(s):
                return max(s["min"] - s["stock"], s.get("once", 0))

            low = [s for s in current.get("supplies", []) if s["shared"] and needed(s)]
            if action == "shopping":
                return dict(
                    revision=saved.get("revision", 0),
                    items=[
                        dict(
                            id=s["id"],
                            name=s["name"],
                            unit=s["unit"],
                            needed=needed(s),
                            claimed=s["claimed"] if s["claimed"] in people else "",
                        )
                        for s in low
                    ],
                )
            check(
                type(data.get("revision")) is int and data["revision"] == saved["revision"],
                "Stock changed. Refresh the list first.",
                "ABORTED",
            )
            item = next((s for s in low if s["id"] == key(data, "id")), None)
            check(item, "This item is no longer needed.")
            holder = item["claimed"] if item["claimed"] in people else ""
            if action == "claim":
                check(not holder, "Already claimed.")
                item["claimed"] = uid
            else:
                allow(manager or holder == uid)
                if action == "receive":
                    amount = data.get("quantity")
                    check(
                        type(amount) is int and 0 < amount <= 10**12 - item["stock"],
                        "Enter a valid quantity.",
                    )
                    item["stock"] += amount
                    if "once" in item:
                        item["once"] = max(0, item["once"] - amount)
                if action == "release" or not needed(item):
                    item["claimed"] = ""
            encoded = json.dumps(current, ensure_ascii=False, separators=(",", ":"))
            check(len(encoded.encode()) <= 800000, "Home storage is full.")
            tx.set(
                home_ref,
                dict(json=encoded, revision=saved["revision"] + 1, updatedAt=firestore.SERVER_TIMESTAMP),
            )
            return dict(id=item["id"])
        if action == "day":
            paused = {r["id"] for r in rows(tx, schedules.where("state", "==", "paused"))}
            fields = (
                "id",
                "title",
                "due",
                "dueAt",
                "clock",
                "status",
                "kind",
                "location",
                "series",
                "room",
            )
            mode = data.get("scope", "mine")
            check(mode in ("mine", "household", "unassigned"))
            allow(manager or mode == "mine")
            if mode == "mine":
                query = work.where("activeAssignee", "==", uid)
            elif mode == "unassigned":
                query = work.where("assigned", "==", "")
            else:
                query = work.where("status", "in", ["New", "Assigned", "In progress", "Waiting"])
            query = query.select([*fields, "assigned", "asTask"]).order_by("__name__")
            if data.get("after"):
                query = query.start_after({"__name__": work.document(key(data, "after"))})
            page = rows(tx, query.limit(81))
            items = []
            for item in page[:80]:
                if item["status"] == "Resolved" or item.get("series") in paused:
                    continue
                row = {k: item[k] for k in fields if k in item}
                if item.get("asTask"):
                    row["kind"] = "Task"
                if mode != "mine":
                    row["assignee"] = people.get(item["assigned"], {}).get("name", "Unassigned")
                items.append(row)
            return dict(
                zone=info.get("zone", ""),
                role=role,
                grant=people[uid].get("grant", ""),
                after=page[79]["id"] if len(page) > 80 else "",
                items=items,
            )
        if action == "away":
            check(type(data.get("away")) is bool)
            people[uid]["away"] = data["away"]
            return save()
        if action in ("preview", "schedule", "pause", "resume", "end"):
            allow(manager)
            ref = schedules.document(key(data, "id"))
            old = read(tx, ref)
            pending = pending_items(tx, work, old) if old else []
            protected = set(old.get("finished", [])) | {i["due"] for i in pending if i.get("exception")}
            if action in ("preview", "schedule"):
                rule = parse_rule(data, info, rooms, now)
                if old:
                    rule["turn"] = old["turn"]
                if action == "preview":
                    turns = []
                    while len(turns) < 3:
                        slot = chores.turn(rule, people)
                        if slot["due"] not in protected or rule["flex"]:
                            turns.append(slot)
                    return dict(turns=turns)
                if not old:
                    check(not data.get("version"))
                    check(
                        len(rows(tx, schedules.where("state", "in", ["active", "paused"]).limit(32))) < 32,
                        "End an existing schedule first.",
                    )
                info["zone"] = rule["zone"]
            else:
                check(old and old["state"] != "ended")
                rule = old.copy()
                rule["state"] = {"pause": "paused", "resume": "active", "end": "ended"}[action]
            if old:
                check(
                    old["state"] != "ended" and old["version"] == data.get("version"),
                    "Schedule changed. Refresh first.",
                    "ABORTED",
                )
                rule.update(version=old["version"] + 1, turn=old["turn"])
                if action in ("schedule", "end"):
                    keep = []
                    for i in pending:
                        if action == "schedule" and (i.get("exception") or i["due"] < rule["first"]):
                            keep.append(i)
                        else:
                            i.update(status="Resolved", automatic=True, swap="")
                            event(i, people, uid, now, "Canceled by schedule change")
                            save_work(tx, work.document(i["id"]), i)
                    pending = keep
                    if action == "schedule":
                        check(
                            not pending or not (rule["flex"] or old["flex"]),
                            "Finish outstanding exceptions before changing a flexible schedule.",
                        )
                        rule["finished"] = old.get("finished", [])
                        rule["protected"] = sorted(protected) if not rule["flex"] else []
            generate(tx, ref, rule, people, now, pending)
            return save()
        if action == "history":
            ref = work.document(key(data, "id"))
            item = read(tx, ref)
            allow(item and (manager or uid in (item["assigned"], item["reporter"])))
            page = ref.collection("history").order_by("end", direction="DESCENDING")
            if data.get("before"):
                check(type(data["before"]) is int)
                page = page.start_after({"end": data["before"]})
            chunks = rows(tx, page.limit(3))
            return dict(
                events=[event for chunk in chunks[:2] for event in reversed(chunk["events"])],
                before=chunks[1]["end"] if len(chunks) > 2 else None,
            )
        if action == "board":
            items, after = board_page(tx, work, uid, manager, data)
            for i in items.values():
                if not manager:
                    i.pop("duplicateOf", None)
                i.pop("cursor", None)
                i.pop("lastCompletion", None)
                i.pop("lastStart", None)
            rules = rows(tx, schedules.where("state", "in", ["active", "paused"]))
            paused = {r["id"] for r in rules if r["state"] == "paused"}
            for i in items.values():
                if i.get("series") and role == "member" and i.get("swap") == uid:
                    i.update(history=[], instructions="", archived=0)
                if i.get("series") in paused:
                    i["paused"] = True
            roster = {
                k: dict(name=p["name"], role=p["role"], away=p.get("away", False))
                for k, p in people.items()
            }
            return dict(
                title=info["title"],
                home=home,
                role=role,
                grant=people[uid].get("grant", ""),
                personal=info.get("recordOwner", home) == uid,
                transfer=transfer if transfer and uid in (transfer["target"], transfer["source"]) else None,
                rooms=rooms,
                people=roster,
                zone=info.get("zone", ""),
                series=rules if manager else [],
                invites=list(invites.values()) if role == "owner" else [],
                after=after,
                items=sorted(items.values(), key=lambda x: -x["updated"]),
            )
        check(
            action
            in (
                "create",
                "update",
                "complete",
                "reopen",
                "beginWork",
                "convertTask",
                "declineRequest",
                "duplicate",
                "privateNotes",
                "addPrivateNote",
                "skip",
                "undo",
                "swap",
                "acceptSwap",
                "cancelSwap",
            )
        )
        ref = work.document(key(data, "id"))
        before = read(tx, ref)
        if action in ("privateNotes", "addPrivateNote"):
            allow(manager and before and not before.get("series"))
            notes = ref.collection("privateNotes")
            if action == "privateNotes":
                query = notes.order_by("sort", direction="DESCENDING")
                if data.get("after"):
                    query = query.start_after({"sort": key(data, "after")})
                page = rows(tx, query.limit(26))
                return dict(notes=page[:25], more=len(page) > 25)
            note = notes.document(key(data, "noteId"))
            if not read(tx, note):
                tx.create(
                    note,
                    dict(
                        text=field(data, "note", 700),
                        actor=people[uid]["name"],
                        at=now,
                        sort=f"{time.time_ns()}_{note.id[:64]}",
                    ),
                )
            return dict(id=note.id)
        if action == "duplicate":
            allow(manager)
            target = read(tx, work.document(key(data, "target")))
            check(
                target
                and target["id"] != ref.id
                and target["kind"] in ("Repair", "Improvement")
                and target["status"] != "Resolved",
                "Select a different open request.",
            )
            check(
                not rows(tx, work.where("duplicateOf", "==", ref.id).limit(1)),
                "Other requests point here. Keep this as the original.",
            )
        if action == "beginWork":
            allow(
                before
                and before.get("assigned") == uid
                and not before.get("series")
                and before.get("kind") in ("Task", "Repair", "Improvement")
            )
            allow(data.get("grant") == people[uid].get("grant", ""))
            action_id = key(data, "actionId")
            if before.get("lastStart") == action_id:
                return {"id": ref.id}
            check(
                type(data.get("version")) is int
                and data["version"] == before["version"]
                and before["status"] == "Assigned",
                "Work changed. Refresh and review it.",
                "ABORTED",
            )
            before.update(status="In progress", lastStart=action_id)
            event(before, people, uid, now, "Started work")
            save_work(tx, ref, before)
            return {"id": ref.id}
        if before.get("series"):
            chore_action(tx, ref, before, data, people, uid, now)
            return {"id": ref.id}
        check(not ref.id.startswith("chore_"))
        if action == "complete" and "actionId" in data:
            allow(data.get("grant") == people[uid].get("grant", ""))
            key(data, "actionId")
        duplicate = action == "complete" and before.get("status") == "Resolved"
        item = change(data, before, uid, people, rooms, now)
        if item["kind"] == "Appointment" and action in ("create", "update", "reopen"):
            if action == "reopen":
                item.pop("clock", None)
                item.pop("dueAt", None)
            else:
                clock = field(data, "clock", 5)
                check(
                    re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]", clock) and item["due"],
                    "Choose a date and time.",
                )
                zone = info.get("zone") or field(data, "zone", 64)
                try:
                    stamp = chores.instant(zone, item["due"], clock)
                except (KeyError, ValueError, OverflowError):
                    check(False, "Check the home time zone.")
                item.update(clock=chores.local_clock(zone, stamp), dueAt=stamp)
                if not info.get("zone"):
                    info["zone"] = zone
                    save()
        if action == "create" and "image" in data:
            check(item["kind"] in ("Repair", "Improvement"))
            import attachments

            attachments.attach(tx, ref, item, data, uid, now)
        if action == "create" and data.get("project"):
            allow(manager and item["kind"] == "Task")
            project_ref = group.collection("projects").document(key(data, "project"))
            project = read(tx, project_ref)
            check(
                project and project["status"] != "Closed" and len(project["work"]) < 100,
                "Choose an open project with fewer than 100 tasks.",
            )
            check(
                project["version"] == data.get("projectVersion"),
                "Project changed. Refresh first.",
                "ABORTED",
            )
            project["work"].append(item["id"])
            project["version"] += 1
            tx.set(project_ref, project)
        if duplicate:
            return {"id": ref.id}
        if action == "complete" and "actionId" in data:
            item["lastCompletion"] = data["actionId"]
        save_work(tx, ref, item)
        return {"id": item["id"]}

    # The emulator may exhaust its lock retries when two readers upgrade to writers.
    try:
        response = execute(db.transaction())
        if action in ("leave", "remove"):
            target = uid if action == "leave" else key(data, "target")
            release_assignments(db, group.collection("pendingRemoval").document(target))
        return response
    except ValueError as exc:
        if action != "complete" or "Failed to commit transaction" not in str(exc):
            raise
        time.sleep(secrets.randbelow(250) / 1000)
        return execute(db.transaction())


def parse_rule(data, info, rooms, now):
    series = key(data, "id")
    check(re.fullmatch(r"[a-f0-9-]{36}", series))
    first = field(data, "first", 10)
    zone = field(data, "zone", 64)
    check(not info.get("zone") or zone == info["zone"], "Use the household time zone.")
    room = field(data, "room", 128, True)
    check(not room or room in rooms, "Choose a current room.")
    order = data.get("order")
    check(
        isinstance(order, list)
        and 1 <= len(order) <= 32
        and all(isinstance(u, str) and u in info["people"] for u in order)
        and len(order) == len(set(order)),
        "Choose eligible people in order.",
    )
    rule = dict(
        id=series,
        title=field(data, "title"),
        instructions=field(data, "instructions", 700, True),
        first=first,
        next=first,
        zone=zone,
        clock=field(data, "clock", 5),
        unit=data.get("unit"),
        interval=data.get("interval"),
        flex=data.get("flex"),
        days=data.get("days", []),
        mode=data.get("mode"),
        order=order,
        miss=data.get("miss"),
        room=room,
        location=rooms.get(room, "Whole home"),
        turn=0,
        state="active",
        pending=[],
        version=1,
    )
    check(chores.validate(rule, now), "Check the home time zone, time and first date (today or later).")
    check(
        rule["unit"] in ("day", "week", "month")
        and type(rule["interval"]) is int
        and 1 <= rule["interval"] <= 52
        and type(rule["flex"]) is bool
        and rule["miss"] in ("skip", "carry")
        and rule["mode"] in ("fixed", "rotate", "shuffle")
    )
    check(rule["mode"] != "fixed" or len(order) == 1, "Choose one person for fixed assignment.")
    days = rule["days"]
    check(isinstance(days, list) and len(days) <= 7 and all(type(d) is int and 0 <= d <= 6 for d in days))
    rule["days"] = sorted(set(days))
    if rule["unit"] == "week" and not rule["flex"]:
        check(date.fromisoformat(first).weekday() in days, "Include the first due weekday.")
    return rule


def pending_items(tx, work, rule):
    refs = [work.document(k) for k in rule["pending"]]
    return (
        [doc.to_dict() for doc in tx.get_all(refs) if doc.exists and doc.get("status") != "Resolved"]
        if refs
        else []
    )


def generate(tx, ref, rule, people, now, pending):
    work = ref.parent.parent.collection("work")
    today = str(chores.local_day(rule["zone"], now))
    rule["finished"] = [d for d in rule.get("finished", []) if d >= today]
    new, expired = chores.plan(rule, people, now, pending)
    owner = next(k for k, person in people.items() if person["role"] == "owner")
    for item in expired:
        item.update(status="Resolved", automatic=True, swap="")
        event(item, people, owner, now, "Missed · closed by schedule")
        item["history"][-1]["actor"] = "Homer"
        save_work(tx, work.document(item["id"]), item)
    rule["pending"] = [i["id"] for i in pending if i["status"] != "Resolved"]
    reserved = {i["due"] for i in pending if i.get("exception")}
    for slot in new:
        if slot["due"] in rule.get("protected", []) or slot["due"] in reserved:
            continue
        occurrence = f"chore_{rule['id']}_{slot.pop('turn')}_{slot['due']}"
        item = dict(
            id=occurrence,
            series=rule["id"],
            title=rule["title"],
            kind="Chore",
            room=rule["room"],
            location=rule["location"],
            priority="Normal",
            reporter="",
            status="Assigned" if slot["assigned"] else "New",
            version=0,
            history=[],
            instructions=rule["instructions"],
            **slot,
        )
        event(item, people, owner, now, "Scheduled automatically")
        # Future turns should only generate alerts when due or explicitly reassigned.
        item.pop("assignmentAt", None)
        item["history"][-1]["actor"] = "Homer"
        tx.create(work.document(occurrence), item)
        rule["pending"].append(occurrence)
    tx.set(ref, rule)


def refresh_series(db, ref, now, viewer=None):
    @firestore.transactional
    def refresh(tx):
        people = read(tx, ref.parent.parent).get("people", {})
        if viewer:
            allow(viewer in people)
        rule = read(tx, ref)
        if (
            not rule
            or rule["state"] != "active"
            or rule.get("through") == str(chores.local_day(rule["zone"], now))
        ):
            return
        pending = pending_items(tx, ref.parent.parent.collection("work"), rule)
        generate(tx, ref, rule, people, now, pending)

    refresh(db.transaction())


def advance_all(db):
    for job in db.collection_group("pendingRemoval").stream():
        release_assignments(db, job.reference)
    now = int(time.time())
    for doc in db.collection_group("choreSeries").stream():
        rule = doc.to_dict()
        if rule["state"] == "active" and rule.get("through") != str(chores.local_day(rule["zone"], now)):
            refresh_series(db, doc.reference, now)


def chore_action(tx, ref, item, data, people, uid, now):
    manager = people[uid]["role"] in ("owner", "editor")
    action = data["action"]
    assigned = item["assigned"] == uid
    allow(manager or assigned or (action in ("acceptSwap", "cancelSwap") and uid == item.get("swap")))
    if action == "complete" and "actionId" in data:
        allow(data.get("grant") == people[uid].get("grant", ""))
        request_id = key(data, "actionId")
        if item.get("lastCompletion") == request_id and item.get("completedBy") == uid:
            return
        item["lastCompletion"] = request_id
    if action == "complete" and item["status"] == "Resolved" and not item.get("automatic"):
        return
    check(
        type(data.get("version")) is int and data["version"] == item["version"],
        "This turn changed. Refresh first.",
        "ABORTED",
    )
    series = ref.parent.parent.collection("choreSeries").document(item["series"])
    rule = read(tx, series)
    check(rule["state"] == "active", "This schedule is paused or ended.")
    note = field(data, "note", 700, True)
    if action == "undo":
        check(item["status"] == "Resolved" and not item.get("automatic"))
        allow(manager or item.get("completedBy") == uid)
        if not rule["flex"]:
            check(
                not any(i["due"] == item["due"] for i in pending_items(tx, ref.parent, rule)),
                "Another turn is already open for this date.",
            )
        if rule["flex"]:
            check(
                rule.get("previous") == item["id"] and len(rule["pending"]) == 1,
                "A later turn has changed.",
            )
            successor = ref.parent.document(rule["pending"][0])
            check(read(tx, successor).get("version") == 1, "The next turn has already changed.")
            tx.delete(successor)
            rule.update(item.pop("cursor"))
            rule.pop("previous", None)
        if item["assigned"] not in people:
            item["assigned"] = ""
        item.update(status="Assigned" if item["assigned"] else "New", completedBy="")
        rule["pending"].append(item["id"])
        if item["due"] in rule.get("finished", []):
            rule["finished"].remove(item["due"])
        tx.set(series, rule)
        note = "Completion undone"
    else:
        check(item["status"] != "Resolved")
        if action in ("complete", "skip"):
            allow(manager or action == "complete")
            item.update(status="Resolved", completedBy=uid, swap="")
            note = "Skipped" if action == "skip" else note or "Done"
            check(item["id"] in rule["pending"], "Refresh this schedule first.")
            rule["pending"].remove(item["id"])
            if not rule["flex"]:
                rule.setdefault("finished", []).append(item["due"])
            if rule["flex"]:
                item["cursor"] = {k: rule.get(k, []) for k in ("bag", "last", "next")}
                rule["previous"] = item["id"]
                base = (
                    chores.local_day(rule["zone"], now)
                    if action == "complete"
                    else date.fromisoformat(item["due"])
                )
                rule["next"] = str(chores.following(rule, base))
                generate(tx, series, rule, people, now, [])
            else:
                tx.set(series, rule)
        elif action == "swap":
            target = key(data, "target")
            allow(assigned and target in people and target != uid and not people[target].get("away"))
            item["swap"] = target
            note = "Swap requested with " + people[target]["name"]
        elif action in ("acceptSwap", "cancelSwap"):
            allow(
                item.get("swap")
                and (uid == item["swap"] or (action == "cancelSwap" and (manager or assigned)))
            )
            if action == "acceptSwap":
                check(not people[uid].get("away"))
                item.update(assigned=uid, exception=True)
                note = "Swap accepted"
            else:
                note = "Swap canceled"
            item["swap"] = ""
        else:
            allow(manager and action == "update")
            target = field(data, "assigned", 128, True)
            check(not target or target in people)
            due = field(data, "due", 10)
            try:
                check(date.fromisoformat(due).isoformat() == due)
            except ValueError:
                check(False, "Check the due date.")
            check(
                not any(
                    i["id"] != item["id"] and i["due"] == due for i in pending_items(tx, ref.parent, rule)
                ),
                "There is already a turn on this date.",
            )
            stamp = chores.instant(rule["zone"], due, rule["clock"])
            item.update(
                assigned=target,
                due=due,
                dueAt=stamp,
                clock=chores.local_clock(rule["zone"], stamp),
                status="Assigned" if target else "New",
                swap="",
                exception=True,
            )
            note = "Changed this turn only"
    event(item, people, uid, now, note)
    save_work(tx, ref, item)
