"""Due-date calculation and per-device web push delivery."""

import base64
import hashlib
import json
import logging
from datetime import date, timedelta
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo
from domain import valid_date, due


def dates(record):
    for instance in record.get("domain", {}).get("instances", []):
        for task in instance["schedules"]:
            yield task["nextDue"]
    for row in record.get("rows", {}).get("schedule", []):
        row = row + [""] * 6
        if row[5]:
            yield row[5]
        elif valid_date(row[3], False) and str(row[4]).isascii() and str(row[4]).isdigit():
            months = str(row[4]).lstrip("0")
            if months and len(months) <= 6:
                yield due({"intervalMonths": int(months)}, {"firstDue": "", "lastCompleted": row[3]})
    safety = record.get("safety")
    if safety:
        yield safety["plan"][8]
        for gear in safety["gear"]:
            yield gear[4]
            yield gear[6]
        for batch in safety["stock"]:
            yield batch[4]


def reminder_payload(record, today, lead):
    upcoming = (today + timedelta(days=lead)).isoformat()
    now = today.isoformat()
    counts = [0, 0, 0]
    for value in dates(record):
        if not valid_date(value, False):
            continue
        if value < now:
            counts[0] += 1
        elif value == now:
            counts[1] += 1
        elif lead and value == upcoming:
            counts[2] += 1
    body = " · ".join(
        f"{n} {label}"
        for n, label in zip(
            counts, ("overdue", "due today", "due tomorrow" if lead == 1 else f"due in {lead} days")
        )
        if n
    )
    return {"body": body, "overdue": counts[0]}


def summary(record, today, lead):
    return reminder_payload(record, today, lead)["body"]


def encode(value):
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


def signing_keys(db):
    from google.api_core.exceptions import AlreadyExists
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives import serialization as fmt

    ref = db.collection("reminderConfig").document("vapid")
    keys = ref.get().to_dict()
    if keys:
        return keys
    key = ec.generate_private_key(ec.SECP256R1())
    keys = {
        "public": encode(
            key.public_key().public_bytes(fmt.Encoding.X962, fmt.PublicFormat.UncompressedPoint)
        ),
        "private": encode(key.private_bytes(fmt.Encoding.DER, fmt.PrivateFormat.PKCS8, fmt.NoEncryption())),
    }
    try:
        ref.create(keys)
    except AlreadyExists:
        return ref.get().to_dict()
    return keys


def subscription_id(endpoint):
    if not isinstance(endpoint, str) or len(endpoint) > 3000 or not endpoint.isascii():
        raise ValueError()
    url = urlsplit(endpoint)
    if (
        url.scheme != "https"
        or url.netloc
        not in (
            "fcm.googleapis.com",
            "updates.push.services.mozilla.com",
            "web.push.apple.com",
            "wns2-bl2p.notify.windows.com",
        )
        or len(url.path) < 8
        or url.fragment
    ):
        raise ValueError()
    return hashlib.sha256(endpoint.encode()).hexdigest()


def test_delivery(db, uid, ref, sub):
    """Send a fixed test only to this user's registered browser."""
    import secrets
    import time
    from google.api_core.exceptions import FailedPrecondition
    from pywebpush import WebPushException, webpush

    snap = ref.get()
    device = snap.to_dict() or {}
    saved = device.get("subscription", {})
    if (
        device.get("uid") != uid
        or saved.get("keys") != sub.get("keys")
        or saved.get("endpoint") != sub.get("endpoint")
    ):
        return {"status": "expired"}
    now = int(time.time())
    if now - device.get("lastTest", 0) < 60:
        return {"status": "limited"}
    try:
        ref.update({"lastTest": now}, option=db.write_option(last_update_time=snap.update_time))
    except FailedPrecondition:
        return {"status": "limited"}
    token = secrets.token_hex(12)
    try:
        webpush(
            subscription_info=saved,
            data=json.dumps({"test": token, "body": "Cloud delivery reached this device."}),
            vapid_private_key=signing_keys(db)["private"],
            vapid_claims={"sub": "https://homer-3d045.web.app"},
            ttl=60,
            timeout=10,
        )
    except WebPushException as exc:
        code = getattr(exc.response, "status_code", None)
        if code in (404, 410):
            return {"status": "expired"}
        logging.warning("Test notification failed with status %s", code)
        return {"status": "failed"}
    except Exception as exc:
        logging.warning("Test notification failed (%s)", type(exc).__name__)
        return {"status": "failed"}
    return {"status": "accepted", "test": token}


def configure(db, uid, data):
    if not isinstance(data, dict):
        raise ValueError()
    if data.get("action") == "key":
        return {"key": signing_keys(db)["public"]}
    sub = data["subscription"]
    ref = db.collection("reminderDevices").document(subscription_id(sub["endpoint"]))
    if data["action"] == "test":
        return test_delivery(db, uid, ref, sub)
    if data["action"] == "off":
        snap = ref.get()
        if (snap.to_dict() or {}).get("uid") == uid:
            ref.delete(option=db.write_option(last_update_time=snap.update_time))
        return {"enabled": False}
    if data["action"] != "on" or data["lead"] not in (0, 1, 3, 7):
        raise ValueError()
    import time

    try:
        ZoneInfo(data["zone"])
    except KeyError:
        raise ValueError("Invalid time zone")
    hours = {
        key: data.get(key, default) for key, default in (("hour", 9), ("quietStart", 21), ("quietEnd", 8))
    }
    if any(type(value) is not int or not 0 <= value < 24 for value in hours.values()):
        raise ValueError("Invalid delivery hours")
    keys = {}
    for k, length in (("auth", 16), ("p256dh", 65)):
        value = sub["keys"][k]
        if (
            not isinstance(value, str)
            or len(value) > 100
            or len(base64.urlsafe_b64decode(value + "==")) != length
        ):
            raise ValueError()
        keys[k] = value
    old = ref.get().to_dict() or {}
    same = old.get("uid") == uid
    ref.set(
        {
            "uid": uid,
            "zone": data["zone"],
            "lead": data["lead"],
            **hours,
            "shared": data.get("shared") is True,
            "enabledAt": (
                old.get("enabledAt", int(time.time()))
                if same and old.get("shared") == bool(data.get("shared"))
                else int(time.time())
            ),
            "subscription": {"endpoint": sub["endpoint"], "keys": keys},
        },
        merge=same,
    )
    return {"enabled": True}


def delivery_hour(hour, quiet_start, quiet_end):
    if quiet_start == quiet_end:
        return hour
    inside = (
        quiet_start <= hour < quiet_end
        if quiet_start < quiet_end
        else hour >= quiet_start or hour < quiet_end
    )
    return quiet_end if inside else hour


def shared_digest(db, device, now):
    """Only return counts and opaque item references, never titles, notes or costs."""
    uid = device["uid"]
    result = {}
    since = max(
        device.get("lastDigest", 0),
        device.get("enabledAt", 0),
        int(now.timestamp()) - 48 * 3600,
    )
    for group in db.collection("households").where("users", "array_contains", uid).stream():
        info = group.to_dict()
        person = info.get("people", {}).get(uid)
        if not person:
            continue
        today = now.astimezone(ZoneInfo(info.get("zone") or device["zone"])).date()
        early = today + timedelta(days=device["lead"])
        work = group.reference.collection("work")
        paused = {
            r.id for r in group.reference.collection("choreSeries").where("state", "==", "paused").stream()
        }
        fields = [
            "assigned",
            "reporter",
            "series",
            "due",
            "dueAt",
            "status",
            "updated",
            "automatic",
            "assignmentAt",
            "swap",
        ]
        # Merge by canonical work ID so new assignments due today count once.
        queries = [("activeAssignee", "==", uid), ("updated", ">", since)]
        # A turn generated weeks ago can become unassigned and due today.
        if person["role"] != "member":
            queries.append(("due", "==", str(today)))
        docs = {
            s.id: s.to_dict()
            for prop, op, value in queries
            for s in work.where(prop, op, value).select(fields).stream()
        }
        for item_id, item in docs.items():
            if item.get("series") in paused or item.get("automatic"):
                continue
            due = item.get("due", "")
            label = None
            if item["status"] == "Resolved":
                if item.get("reporter") == uid and item["updated"] > since:
                    label = "resolved"
            elif item.get("assigned") == uid:
                late = item["dueAt"] < now.timestamp() if item.get("dueAt") else due and due < str(today)
                if late:
                    label = "overdue"
                elif due == str(today):
                    label = "today"
                elif due == str(early) and item.get("status") != "Waiting":
                    label = "upcoming"
                elif item.get("assignmentAt", 0) > since:
                    label = "assigned"
            elif item.get("swap") == uid and item["updated"] > since:
                label = "swaps"
            elif (
                person["role"] != "member"
                and not item.get("assigned")
                and item.get("series")
                and due == str(today)
            ):
                label = "unassigned"
            if label:
                result[(group.id, item_id)] = label
        # Discard data affected by a concurrent access or role change.
        current = group.reference.get().to_dict() or {}
        if current.get("people", {}).get(uid) != person:
            result = {k: v for k, v in result.items() if k[0] != group.id}
    return result


def digest_payload(db, device, now, personal):
    local = now.astimezone(ZoneInfo(device["zone"]))
    payload = reminder_payload(personal, local.date(), device["lead"])
    if not device.get("shared"):
        return payload
    shared = shared_digest(db, device, now)
    if not shared:
        return payload
    if not payload["body"] and len(shared) == 1:
        home, item = next(iter(shared))
        payload["target"] = {"home": home, "item": item}
    counts = list(shared.values())
    payload["overdue"] += counts.count("overdue")
    summary = " · ".join(
        f"{counts.count(k)} {text}"
        for k, text in (
            ("overdue", "overdue"),
            ("today", "due today"),
            ("upcoming", "upcoming"),
            ("assigned", "assigned"),
            ("resolved", "resolved"),
            ("swaps", "swap requests"),
            ("unassigned", "unassigned"),
        )
        if k in counts
    )
    payload["body"] = " · ".join(filter(None, [payload["body"], "Household · " + summary]))
    return payload


def push_ttl(device, local):
    # Do not retain a queued push at the provider through the next quiet period.
    start = device.get("quietStart", 21)
    if start == device.get("quietEnd", 8):
        return 21600
    end = local.replace(hour=start, minute=0, second=0, microsecond=0)
    if end < local:
        end += timedelta(days=1)
    return max(0, min(21600, int(end.timestamp() - local.timestamp())))


def dispatch(db, now):
    from pywebpush import webpush, WebPushException
    from google.api_core.exceptions import FailedPrecondition

    private = None
    for snap in db.collection("reminderDevices").stream():
        data = snap.to_dict()
        try:
            local = now.astimezone(ZoneInfo(data["zone"]))
        except (KeyError, ValueError, TypeError):
            logging.warning("Skipping reminder with invalid device zone")
            continue
        day = local.date().isoformat()
        hour = delivery_hour(data.get("hour", 9), data.get("quietStart", 21), data.get("quietEnd", 8))
        if local.hour != hour or data.get("sent") == day:
            continue
        try:
            doc = db.collection("homeRecords").document(data["uid"]).get().to_dict() or {}
            payload = digest_payload(db, data, now, json.loads(doc.get("json", "{}")))
        except Exception:
            logging.exception("Unable to prepare reminder digest")
            continue
        if not payload["body"]:
            continue
        private = private or signing_keys(db)["private"]
        ref = snap.reference
        try:
            # Claim the date once, even if two scheduler invocations overlap.
            claim = ref.update(
                {"sent": day},
                option=db.write_option(last_update_time=snap.update_time),
            )
        except FailedPrecondition:
            continue
        except Exception as exc:
            logging.warning("Reminder claim failed (%s)", type(exc).__name__)
            continue
        try:
            webpush(
                subscription_info=data["subscription"],
                data=json.dumps(payload),
                vapid_private_key=private,
                vapid_claims={"sub": "https://homer-3d045.web.app"},
                ttl=push_ttl(data, local),
                timeout=10,
            )
        except WebPushException as exc:
            status = getattr(exc.response, "status_code", None)
            if status in (404, 410):
                try:
                    ref.delete(option=db.write_option(last_update_time=claim.update_time))
                except Exception as error:
                    logging.warning("Expired subscription cleanup skipped (%s)", type(error).__name__)
            else:
                logging.warning("Reminder push failed with status %s", status)
        except Exception as exc:
            logging.warning("Reminder delivery failed (%s)", type(exc).__name__)
        else:
            # Advance the change window only after the provider accepts the push.
            # The date claim still prevents duplicate deliveries on concurrent invocations.
            try:
                ref.update(
                    {"lastDigest": int(now.timestamp())},
                    option=db.write_option(last_update_time=claim.update_time),
                )
            except Exception as error:
                logging.warning("Reminder receipt could not be recorded (%s)", type(error).__name__)
