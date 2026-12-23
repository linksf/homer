"""Bounded, authenticated snapshot of one household. No identities or grants are imported."""

import base64
import hashlib
import hmac
import json
import secrets
import zlib
from firebase_admin import firestore
from households import check, read, allow
from records import valid_record

MAX_DOCS = 350
MAX_BYTES = 4_500_000
MAX_FILE = 6_300_000


def canonical(data):
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def digest(data):
    return hashlib.sha256(canonical(data)).hexdigest()


def collect(db, tx, group, home_ref, info):
    documents = {}
    size = 0

    def include(path, value):
        nonlocal size
        size += len(canonical(value))
        check(
            len(documents) < MAX_DOCS and size <= MAX_BYTES,
            "This household exceeds the single-transaction backup limit. No data was changed.",
        )
        documents[path] = value

    home = read(tx, home_ref)
    record = json.loads(home["json"])
    for supply in record.get("supplies", []):
        supply["claimed"] = ""
    include("record", record)
    include("settings", dict(zone=info.get("zone", ""), title=info["title"]))
    for name in ("work", "projects", "choreSeries"):
        for doc in group.collection(name).limit(MAX_DOCS + 1).stream(transaction=tx):
            path = name + "/" + doc.id
            item = doc.to_dict()
            images = []
            if name == "work":
                for k in ("lastCompletion", "lastStart", "swap"):
                    item.pop(k, None)
                images.extend((path + "/images/" + m["id"]) for m in item.get("images", []))
                for sub in ("privateNotes", "history"):
                    for note in doc.reference.collection(sub).limit(MAX_DOCS + 1).stream(transaction=tx):
                        include(path + "/" + sub + "/" + note.id, note.to_dict())
            elif name == "projects":
                for order in item["orders"]:
                    for m in order.get("images", []):
                        images.append(path + "/orderImages/" + order["id"] + "/images/" + m["id"])
            include(path, item)
            for image_path in images:
                image = read(tx, db.document(group.path + "/" + image_path))
                check(image.get("jpeg"), "An image is unavailable. Backup stopped.")
                image["jpeg"] = base64.b64encode(image["jpeg"]).decode("ascii")
                include(image_path, image)
    return documents, home["revision"]


def seal(secret, binding, docs):
    compressed = zlib.compress(canonical(docs), 4)
    encoded = base64.b64encode(compressed).decode("ascii")
    mac = hmac.new(secret, binding + compressed, hashlib.sha256).hexdigest()
    return {"format": "Homer-1", "contents": encoded, "signature": mac}


def unpack(secret, binding, file):
    check(isinstance(file, dict) and file.get("format") == "Homer-1", "Choose a Homer household backup.")
    value = file.get("contents")
    signature = file.get("signature")
    check(
        isinstance(value, str)
        and len(value) < MAX_FILE
        and isinstance(signature, str)
        and signature.isascii()
    )
    try:
        raw = base64.b64decode(value, validate=True)
    except ValueError:
        check(False, "This backup is damaged.")
    expected = hmac.new(secret, binding + raw, hashlib.sha256).hexdigest()
    check(
        hmac.compare_digest(signature, expected),
        "Backup changed or belongs to a different household or owner.",
    )
    docs = json.loads(zlib.decompress(raw))
    check(valid_record(docs["record"]), "Backup contains invalid home records.")
    return docs


def handle(db, tx, group, home_ref, info, data, uid):
    owner = info["people"][uid]
    allow(owner["role"] == "owner")
    secret_ref = group.collection("private").document("backupKey")
    secret = read(tx, secret_ref).get("key")
    action = data["action"]
    binding = canonical([group.id, uid, info.get("ownershipEpoch", "")])
    if action != "backup":
        check(secret, "Create a backup for this household first.")
        docs = unpack(secret, binding, data.get("file"))
    current, revision = collect(db, tx, group, home_ref, info)
    # Membership, claims, outstanding invitations, transfer offers, credentials and
    # notification subscriptions are never copied out of the current household.
    if action == "backup":
        if not secret:
            secret = secrets.token_bytes(32)
            tx.create(secret_ref, {"key": secret})
        return seal(secret, binding, current)
    expected = digest([current, revision, info, digest(docs)])
    if action == "reviewRestore":
        return dict(
            token=expected,
            title=docs["settings"]["title"],
            rooms=len(docs["record"].get("home", {}).get("rooms", [])),
            work=sum(k.startswith("work/") and k.count("/") == 1 for k in docs),
            projects=sum(k.startswith("projects/") and k.count("/") == 1 for k in docs),
            images=sum("/images/" in k for k in docs),
            previous=seal(secret, binding, current),
        )
    check(data.get("token") == expected, "The household changed. Review again before restoring.", "ABORTED")
    check(
        len(set(docs) | set(current)) <= MAX_DOCS
        and len(canonical(current)) + len(canonical(docs)) < 8_000_000,
        "This replacement exceeds transaction limits. Nothing changed.",
    )

    def ref(path):
        return db.document(group.path + "/" + path)

    for path in current.keys() - docs.keys():
        tx.delete(ref(path))
    for path, item in docs.items():
        if path in ("settings", "record"):
            continue
        if "/images/" in path:
            item["jpeg"] = base64.b64decode(item["jpeg"])
        if path.startswith("work/") and path.count("/") == 1:
            if item["status"] != "Resolved" and item["assigned"] not in info["people"]:
                item.update(assigned="", status="New", activeAssignee="")
            item["version"] = max(item["version"], current.get(path, {}).get("version", 0)) + 1
        elif path.startswith("choreSeries/"):
            item["order"] = [v for v in item["order"] if v in info["people"]]
            item["version"] = max(item["version"], current.get(path, {}).get("version", 0)) + 1
            item["through"] = ""
        elif path.startswith("projects/") and path.count("/") == 1:
            item["version"] = max(item["version"], current.get(path, {}).get("version", 0)) + 1
        tx.set(ref(path), item)
    encoded = json.dumps(docs["record"], separators=(",", ":"), ensure_ascii=False)
    check(len(encoded.encode()) <= 800000, "This record exceeds the home size limit.")
    tx.set(home_ref, dict(json=encoded, revision=revision + 1, updatedAt=firestore.SERVER_TIMESTAMP))
    for person in info["people"].values():
        person["grant"] = secrets.token_hex(16)
    tx.update(group, dict(**docs["settings"], people=info["people"], transfer=None))
    return dict(restored=True)
