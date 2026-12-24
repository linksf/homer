"""Private skills journal. Never include scores or positions in the home record."""
from datetime import date
import json
import time
from firebase_admin import firestore
from households import allow, check, key, read

# (number of lesson screens before the final, safety checkpoint offsets)
LESSONS = {"repaint": (13, [1, 2]), "hood": (4, [1]), "air": (4, [1]), "water": (4, [1]), "dishwasher": (4, [1])}


LESSONS.update(dict.fromkeys("alarms shutoffs dryer hoses weatherstrip aerator showerhead sinkleak seat hinges screen washer sprayarms fridgeseal purifier bathfan descale drafts gutters spigot sprinklers trim rain".split(), (4, [1])))

# Five topics with required safety checks after the first and third.
LESSONS.update(dict.fromkeys(("patch", "studs", "door", "knob", "caulk", "drain", "faucet", "toilet"), (7, [1, 4])))


def validate(event):
    check(isinstance(event, dict))
    eid = key(event, "id")
    skill = key(event, "skill")
    check(skill in LESSONS and event.get("version") == 1)
    check(type(event.get("at")) is int and 0 < event["at"] < (time.time() + 86400) * 1000)
    fields = {"id", "type", "skill", "version", "at"}
    if event.get("type") == "link":
        fields |= {"rule", "automatic"}
        check(key(event, "rule") == event["rule"] and type(event.get("automatic")) is bool)
    elif event.get("type") == "practice":
        fields |= {"date", "source"}
        check(event.get("source") in ("manual", "maintenance", "task", "project", "shared"))
        try:
            check(date.fromisoformat(event["date"]).isoformat() == event["date"])
        except (KeyError, TypeError, ValueError):
            check(False)
    else:
        check(event.get("type") in ("position", "result"))
        fields |= {"step", "answers", "checks", "supplies"}
        end, gates = LESSONS[skill]
        step = event.get("step")
        check(type(step) is int and 0 <= step <= end)
        for name, limit in (("answers", 5), ("checks", 5), ("supplies", 16)):
            values = event.get(name)
            check(isinstance(values, list) and len(values) <= limit)
            if name == "answers":
                check(all(type(x) is bool for x in values))
            else:
                check(all(type(x) is int and 0 <= x < 16 for x in values))
        check(all(g in event["checks"] for g in gates if step > g))
        answers = event["answers"]
        check(not answers or (step == end and answers[0]))
        check(event["type"] != "result" or len(answers) == 5)
    check(set(event) == fields and eid == event["id"] and skill == event["skill"])
    return event


def handle(db, auth, data):
    allow(auth and isinstance(data, dict) and data.get("account") == auth.uid)
    uid = auth.uid
    check(isinstance(data.get("reply", {}), dict))
    ref = db.collection("skillLearners").document(uid)
    changes = data.get("changes", [])
    check(isinstance(changes, list) and len(changes) <= 60)
    for event in changes:
        validate(event)

    @firestore.transactional
    def sync(tx):
        profile = read(tx, ref)
        entries = json.loads(profile.get("entries", "{}"))
        for event in changes:
            if event["type"] in ("position", "link"):
                name = ("position:" + event["skill"] if event["type"] == "position"
                        else "link:" + event["rule"])
                old = entries.get(name)
                if not old or (event["at"], event["id"]) > (old["at"], old["id"]):
                    entries[name] = event
            else:
                entries.setdefault("event:" + event["id"], event)
        # Read all membership and work documents before staging any writes.
        inbox = ref.collection("practiceOffers")
        offers = []
        remove = []
        for doc in inbox.limit(50).stream(transaction=tx):
            offer = doc.to_dict()
            group = db.collection("households").document(offer["home"])
            people = read(tx, group).get("people", {})
            if (uid not in people or people[uid].get("grant") != offer["grant"]
                    or offer["sender"] not in people
                    or people[offer["sender"]].get("grant") != offer.get("senderGrant")):
                remove.append(doc.reference)
                continue
            reply = data.get("reply") or {}
            if reply.get("id") == doc.id:
                allow(auth.token.get("email_verified"))
                check(type(reply.get("accept")) is bool)
                if reply["accept"]:
                    entries.setdefault("event:" + doc.id, offer["event"])
                remove.append(doc.reference)
            elif auth.token.get("email_verified"):
                offers.append(dict(id=doc.id, skill=offer["event"]["skill"],
                                   date=offer["event"]["date"], sender=people[offer["sender"]]["name"]))
        invite = data.get("invite")
        writes = []
        if invite:
            allow(auth.token.get("email_verified"))
            check(isinstance(invite, dict))
            home, item = key(invite, "home"), key(invite, "item")
            group = db.collection("households").document(home)
            people = read(tx, group).get("people", {})
            allow(uid in people)
            event = validate(invite.get("event"))
            check(event["type"] == "practice" and event["source"] == "shared")
            kind = invite.get("kind")
            check(kind in ("work", "projects"))
            work = read(tx, group.collection(kind).document(item))
            allow(work.get("status") == ("Closed" if kind == "projects" else "Resolved"))
            allow(people[uid]["role"] in ("owner", "editor") or
                  (kind == "work" and work.get("assigned") == uid))
            targets = invite.get("targets")
            check(isinstance(targets, list) and 0 < len(targets) <= 32)
            # A retry after a lost response must not revive a declined offer.
            receipt = ref.collection("sentPractice").document(event["id"])
            sent = read(tx, receipt)
            if not sent:
                writes.append((receipt, {"at": event["at"]}))
            for target in targets:
                allow(isinstance(target, str) and target != uid and target in people)
                if sent:
                    continue
                dest = ref.parent.document(target).collection("practiceOffers").document(event["id"])
                writes.append((dest, dict(home=home, sender=uid, senderGrant=people[uid].get("grant"), grant=people[target].get("grant"),
                                          event=event)))
        if changes or remove:
            payload = json.dumps(entries, separators=(",", ":"))
            check(len(payload) < 850000, "Skill history is full.", "RESOURCE_EXHAUSTED")
            tx.set(ref, {"entries": payload})
        for doc in remove:
            tx.delete(doc)
        for dest, offer in writes:
            tx.set(dest, offer)
        return dict(entries=list(entries.values()), offers=offers)

    return sync(db.transaction())


