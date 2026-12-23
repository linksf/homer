"""Private project plans. Only the household manager branch calls this module."""

from datetime import date
import json
from households import check, field, key, read, rows


def amount(data, name, allow_zero=False):
    value = data.get(name)
    check(
        type(value) is int and (0 if allow_zero else 1) <= value <= 100_000_000_000,
        "Enter a valid amount in cents.",
    )
    return value


def calendar(data, name, optional=False):
    value = field(data, name, 10, optional)
    try:
        check(not value or str(date.fromisoformat(value)) == value)
    except ValueError:
        check(False, "Check the date.")
    return value


def totals(project):
    paid = outstanding = 0
    for order in project["orders"]:
        paid += order["paid"] - order["refunded"]
        outstanding += order["amount"] - order["paid"]
    return dict(paid=paid, outstanding=outstanding, available=project["budget"] - paid - outstanding)


def plan(data, rooms):
    room = key(data, "room")
    linked = data.get("linked", [])
    check(
        room in rooms
        and isinstance(linked, list)
        and len(linked) <= 32
        and all(isinstance(k, str) and k in rooms and k != room for k in linked),
        "Choose current rooms.",
    )
    start = calendar(data, "start", True)
    target = calendar(data, "target", True)
    check(not start or not target or start <= target, "Target must follow the start date.")
    return dict(
        title=field(data, "title"),
        goal=field(data, "goal", 700, True),
        room=room,
        linked=list(dict.fromkeys(linked)),
        start=start,
        target=target,
    )


def handle(tx, group, data, rooms, uid, now, home_ref):
    projects = group.collection("projects")
    action = data["action"]
    if action == "projects":
        query = projects.order_by("id")
        if data.get("after"):
            query = query.start_after({"id": key(data, "after")})
        page = rows(tx, query.limit(26))
        return dict(
            projects=[
                dict(
                    {k: p[k] for k in ("id", "title", "room", "linked", "target", "status", "work")},
                    nextMilestone=min(
                        (m for m in p["milestones"] if not m["done"]), key=lambda m: m["due"], default=None
                    ),
                )
                for p in page[:25]
            ],
            more=len(page) > 25,
        )
    ref = projects.document(key(data, "id"))
    p = read(tx, ref)
    if action == "project":
        check(p, "Project unavailable.")
        return dict(p, totals=totals(p))
    if action == "newProject":
        check(not p, "This project already exists.", "ALREADY_EXISTS")
        p = dict(
            id=ref.id,
            **plan(data, rooms),
            budget=amount(data, "budget", True),
            orders=[],
            work=[],
            milestones=[],
            ledger=[],
            status="Planning",
            version=0,
        )
    else:
        check(
            p and type(data.get("version")) is int and data["version"] == p["version"],
            "This project changed. Refresh and try again.",
            "ABORTED",
        )
        check(p["status"] != "Closed" or action in ("projectStatus", "refund"), "Reopen the project first.")
    entry = dict(action=action, actor=uid, at=now)
    if action in ("newProject", "linkWork"):
        if action == "linkWork" or data.get("item"):
            item = key(data, "item")
            task = read(tx, group.collection("work").document(item))
            check(
                task and not task.get("series") and item not in p["work"] and len(p["work"]) < 100,
                "Choose an unlinked request or task.",
            )
            p["work"].append(item)
    elif action == "editProject":
        p.update(plan(data, rooms))
    elif action == "milestone":
        p["milestones"].append(
            dict(
                title=field(data, "title"),
                phase=field(data, "phase", 80, True),
                due=calendar(data, "due"),
                done=False,
            )
        )
    elif action == "toggleMilestone":
        index = data.get("index")
        check(type(index) is int and 0 <= index < len(p["milestones"]))
        mark = p["milestones"][index]
        mark["done"] = not mark["done"]
    elif action == "projectStatus":
        status = data.get("status")
        check(status in ("Planning", "In progress", "On hold", "Closed"))
        if status == "Closed":
            check(not totals(p)["outstanding"], "Settle outstanding orders before closing.")
            check(all(m["done"] for m in p["milestones"]), "Complete open milestones first.")
            refs = [group.collection("work").document(i) for i in p["work"]]
            if refs:
                check(
                    all(doc.exists and doc.get("status") == "Resolved" for doc in tx.get_all(refs)),
                    "Resolve open work first.",
                )
            if data.get("records"):
                from closeout import append_records

                append_records(tx, home_ref, p, data["records"])
                p["savedRecords"] = p.get("savedRecords", 0) + len(data["records"])
        p["status"] = status
    elif action == "budget":
        entry.update(previous=p["budget"], reason=field(data, "reason", 250))
        p["budget"] = amount(data, "budget", True)
    elif action in ("order", "payment", "refund"):
        order_id = key(data, "order")
        value = amount(data, "amount")
        entry.update(order=order_id, amount=value, date=calendar(data, "date"))
        order = next((o for o in p["orders"] if o["id"] == order_id), None)
        if action == "order":
            check(not order, "Duplicate order.")
            paid = amount(data, "paid", True)
            check(paid <= value, "Deposit exceeds the order amount.")
            entry["deposit"] = paid
            p["orders"].append(
                dict(
                    id=order_id,
                    vendor=field(data, "vendor"),
                    category=field(data, "category", 80),
                    date=entry["date"],
                    amount=value,
                    paid=paid,
                    refunded=0,
                )
            )
        elif action == "payment":
            check(order and value <= order["amount"] - order["paid"], "Payment exceeds the unpaid balance.")
            order["paid"] += value
        else:
            check(order and value <= order["paid"] - order["refunded"], "Refund exceeds payments.")
            order["refunded"] += value
    else:
        check(False)
    if action in ("order", "budget"):
        check(
            totals(p)["available"] >= 0 or data.get("confirmOver") is True,
            "This exceeds the budget. Review and confirm before saving.",
        )
    if action in ("order", "payment", "refund", "newProject", "budget"):
        entry["budget"] = p["budget"]
        p["ledger"].append(entry)
    p["version"] += 1
    check(len(json.dumps(p).encode()) < 600000, "This pilot project is full.")
    if "image" in data and action in ("order", "payment", "refund"):
        import attachments

        target = p["orders"][-1] if action == "order" else order
        attachments.attach(tx, ref.collection("orderImages").document(order_id), target, data, uid, now)
    tx.set(ref, p)
    return dict(p, totals=totals(p))
