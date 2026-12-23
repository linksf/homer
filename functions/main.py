from records import valid_record
from floor_plan import uses_layout_features
import households
import json

from firebase_admin import firestore, initialize_app
from firebase_functions import https_fn
from firebase_functions.options import set_global_options

initialize_app()
set_global_options(max_instances=10)


@https_fn.on_call()
def sync_record(req: https_fn.CallableRequest):
    return sync_home(req)


def sync_home(req):
    if not req.auth:
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.UNAUTHENTICATED, "Sign in to access your record."
        )
    db = firestore.client()
    payload = req.data
    if not isinstance(payload, dict):
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.INVALID_ARGUMENT, "Invalid request.")
    home = households.key(payload, "homeId") if "homeId" in payload else req.auth.uid
    if "homeId" in payload:
        households.allow(req.auth.token.get("email_verified") is True)
    writing = "record" in payload
    if writing:
        if type(payload.get("revision")) is not int or not valid_record(payload["record"]):
            raise https_fn.HttpsError(https_fn.FunctionsErrorCode.INVALID_ARGUMENT, "Invalid record.")
        # Store as JSON because Firestore does not support nested arrays.
        encoded = json.dumps(payload["record"], ensure_ascii=False, separators=(",", ":"))
        if len(encoded.encode()) > 800_000:
            raise https_fn.HttpsError(
                https_fn.FunctionsErrorCode.RESOURCE_EXHAUSTED, "Record exceeds 800 KB."
            )

    @firestore.transactional
    def sync(transaction):
        ref, owner, grant = (
            households.editor_access(db, transaction, home, req.auth.uid)
            if "homeId" in payload
            else (db.collection("homeRecords").document(req.auth.uid), True, None)
        )
        current = ref.get(transaction=transaction).to_dict() or {}
        revision = current.get("revision", 0)
        recovery = {}
        if grant is not None:
            # Keep the encryption secret out of board responses and device storage.
            import secrets, hashlib

            if "editGrant" in payload:
                households.allow(bool(grant) and payload["editGrant"] == grant)
            if not writing and grant and payload.get("recoverDrafts") is True:
                name = "draft-" + hashlib.sha256(req.auth.uid.encode()).hexdigest()
                secret = db.collection("households").document(home).collection("private").document(name)
                saved = households.read(transaction, secret)
                if saved.get("grant") != grant:
                    saved = {"grant": grant, "key": secrets.token_hex(32)}
                    transaction.set(secret, saved)
                recovery = {"draftKey": saved["key"], "editGrant": grant}
        if not writing or revision != payload["revision"]:
            return {
                "revision": revision,
                "record": json.loads(current.get("json", "null")),
                "conflict": writing,
                "owner": owner,
                **recovery,
            }
        existing = json.loads(current.get("json", "null"))
        if payload.get("precisionVersion") != 1 and any(
            "precision" in floor for r in (existing, payload["record"]) if r
            for floor in r.get("floorPlan", {}).get("floors", {}).values()
        ):
            raise https_fn.HttpsError(https_fn.FunctionsErrorCode.FAILED_PRECONDITION,
                                      "Update Homer to protect measured floor plans.")
        if payload.get("materialsVersion") != 1 and any(
            r and ("measures" in r or any("once" in s for s in r.get("supplies", [])))
            for r in (existing, payload["record"])
        ):
            raise https_fn.HttpsError(https_fn.FunctionsErrorCode.FAILED_PRECONDITION,
                                      "Update Homer to protect measurements and one-time purchases.")
        if payload.get("layoutVersion") != 1 and any(map(uses_layout_features, (existing, payload["record"]))):
            raise https_fn.HttpsError(https_fn.FunctionsErrorCode.FAILED_PRECONDITION,
                                      "Update Homer before saving floor outlines, exterior doors or multi-level stairs.")
        if (any(r and r.get("floorPlan", {}).get("routes") for r in (existing, payload["record"]))
                and payload.get("routeVersion") != 1):
            raise https_fn.HttpsError(https_fn.FunctionsErrorCode.FAILED_PRECONDITION,
                                      "Update Homer to protect your escape routes.")
        if ("floorPlan" in payload["record"] or (existing and "floorPlan" in existing)) and payload.get("planVersion") != 1:
            raise https_fn.HttpsError(https_fn.FunctionsErrorCode.FAILED_PRECONDITION,
                                      "Update Homer before saving this floor plan.")
        if (
            existing
            and "supplies" in existing
            and (payload.get("suppliesVersion") != 1 or "supplies" not in payload["record"])
        ):
            raise https_fn.HttpsError(
                https_fn.FunctionsErrorCode.FAILED_PRECONDITION, "Update Homer to protect your supplies."
            )
        if (
            existing
            and "safety" in existing
            and (payload.get("safetyVersion") != 1 or "safety" not in payload["record"])
        ):
            raise https_fn.HttpsError(
                https_fn.FunctionsErrorCode.FAILED_PRECONDITION, "Update Homer before saving safety data."
            )
        if (
            existing
            and "domain" in existing
            and (payload.get("schemaVersion") != 2 or "domain" not in payload["record"])
        ):
            raise https_fn.HttpsError(
                https_fn.FunctionsErrorCode.FAILED_PRECONDITION, "Update Homer before saving this home."
            )
        transaction.set(
            ref, {"revision": revision + 1, "json": encoded, "updatedAt": firestore.SERVER_TIMESTAMP}
        )
        return {"revision": revision + 1}

    return sync(db.transaction())


@https_fn.on_call()
def household(req: https_fn.CallableRequest):
    from google.api_core.exceptions import Forbidden
    import logging

    try:
        return households.handle(firestore.client(), req.auth, req.data)
    except Forbidden as exc:
        logging.exception("Household database access denied for the runtime identity")
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.UNAVAILABLE,
            "Homer’s server was denied access to the household database. Your household role is not the cause.",
            {"reason": "household-database-access"},
        ) from exc


def _reserve_scan(uid):
    """Keep the existing daily quota, without a Firestore transaction or rollback."""
    import hashlib
    import time
    from datetime import datetime, timezone
    from google.api_core.exceptions import Conflict, FailedPrecondition

    db = firestore.client()
    ref = db.collection("scanUsage").document(hashlib.sha256(uid.encode()).hexdigest())
    for attempt in range(5):
        snapshot = ref.get(retry=None, timeout=4)
        day = datetime.now(timezone.utc).date().isoformat()
        usage = snapshot.to_dict() or {}
        count = usage.get("count", 0) if usage.get("day") == day else 0
        if count >= 20:
            return False
        data = {"day": day, "count": count + 1}
        try:
            if snapshot.exists:
                # Never overwrite a reservation made since our read.
                option = db.write_option(last_update_time=snapshot.update_time)
                ref.update(data, option=option, retry=None, timeout=4)
            else:
                ref.create(data, retry=None, timeout=4)
            return True
        except (Conflict, FailedPrecondition):
            if attempt == 4:
                raise
            time.sleep(0.025 * 2**attempt)


@https_fn.on_call()
def scan_appliance(req: https_fn.CallableRequest):
    import logging
    import appliance

    if not req.auth or req.auth.token.get("firebase", {}).get("sign_in_provider") == "anonymous":
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.UNAUTHENTICATED, "Sign in to scan.")
    photo = req.data.get("photo") if isinstance(req.data, dict) else None
    if not appliance.valid_photo(photo):
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.INVALID_ARGUMENT, "Choose a smaller JPEG.")
    try:
        reserved = _reserve_scan(req.auth.uid)
    except Exception as exc:
        # Do not log request data, identifiers or document contents.
        logging.error(
            "Appliance scan failed: stage=firestore_quota error=%s code=%s",
            type(exc).__name__,
            getattr(exc, "code", None),
        )
        raise https_fn.HttpsError(
            https_fn.FunctionsErrorCode.UNAVAILABLE, "Could not check scan limit."
        ) from None
    if not reserved:
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.RESOURCE_EXHAUSTED, "Daily limit reached.")
    try:
        return appliance.identify(photo)
    except Exception as exc:
        # Never include the request, response body or serial number in logs.
        logging.error(
            "Appliance scan failed: stage=vertex error=%s HTTP=%s",
            type(exc).__name__,
            getattr(getattr(exc, "response", None), "status_code", None),
        )
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.UNAVAILABLE, "Scan unavailable.") from None


from firebase_functions import scheduler_fn
from reminders import configure, dispatch


@https_fn.on_call()
def reminder_device(req: https_fn.CallableRequest):
    if not req.auth:
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.UNAUTHENTICATED, "Sign in for reminders.")
    try:
        if isinstance(req.data, dict) and req.data.get("shared") is True:
            households.allow(req.auth.token.get("email_verified") is True)
        return configure(firestore.client(), req.auth.uid, req.data)
    except (KeyError, ValueError, TypeError, AttributeError):
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.INVALID_ARGUMENT, "Unsupported subscription.")


@scheduler_fn.on_schedule(schedule="0 * * * *", timezone="UTC", timeout_sec=300)
def send_reminders(event: scheduler_fn.ScheduledEvent):
    from datetime import datetime, timezone

    dispatch(firestore.client(), datetime.now(timezone.utc))


@scheduler_fn.on_schedule(schedule="5 * * * *", timezone="UTC", timeout_sec=300)
def schedule_chores(event: scheduler_fn.ScheduledEvent):
    households.advance_all(firestore.client())


@https_fn.on_call()
def sync_learning(req: https_fn.CallableRequest):
    import learning
    return learning.handle(firestore.client(), req.auth, req.data)
