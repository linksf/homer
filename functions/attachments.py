"""Small, private JPEG attachments. Blob and parent metadata commit together."""

import base64
import binascii
import io

from PIL import Image, ImageOps
from households import allow, check, key, read

LIMIT = 6
PREFIX = "data:image/jpeg;base64,"


def normalize(value):
    check(
        isinstance(value, str) and len(value) <= 2_800_000 and value.startswith(PREFIX),
        "Choose a smaller photo.",
    )
    try:
        raw = base64.b64decode(value[len(PREFIX) :], validate=True)
        with Image.open(io.BytesIO(raw), formats=["JPEG"]) as source:
            check(max(source.size) <= 2048, "Reduce the image to 2048 pixels or smaller.")
            image = ImageOps.exif_transpose(source).convert("RGB")
            image.info.clear()
            for quality in (88, 76, 62, 48):
                output = io.BytesIO()
                image.save(output, "JPEG", quality=quality)
                if output.tell() <= 700_000:
                    return output.getvalue()
    except (binascii.Error, OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        check(False, "Unable to read this JPEG.")
    check(False, "Choose a smaller photo.")


def attach(tx, parent, record, data, uid, now):
    files = record.setdefault("images", [])
    file_id = key(data, "imageId")
    check(len(files) < LIMIT, "Remove an image before adding another.")
    file = dict(id=file_id, by=uid, at=now)
    tx.create(parent.collection("images").document(file_id), dict(file, jpeg=normalize(data.get("image"))))
    files.append(file)


def handle(tx, group, data, manager, uid, now):
    kind = data.get("scope")
    check(kind in ("request", "receipt"))
    receipt = kind == "receipt"
    if receipt:
        allow(manager)
    parent = group.collection("projects" if receipt else "work").document(key(data, "id"))
    doc = read(tx, parent)
    allow(doc)
    if receipt:
        order_id = key(data, "order")
        record = next((o for o in doc["orders"] if o["id"] == order_id), None)
        check(record, "Order unavailable.")
        storage = parent.collection("orderImages").document(order_id)
    else:
        allow(
            doc["kind"] in ("Repair", "Improvement")
            and (manager or uid in (doc["reporter"], doc["assigned"]))
        )
        storage, record = parent, doc

    action = data["action"]
    image_id = key(data, "imageId")
    meta = next((f for f in record.get("images", []) if f["id"] == image_id), None)
    blob = storage.collection("images").document(image_id)
    if action == "viewImage":
        check(meta, "This image has been removed.")
        stored = read(tx, blob)
        check(stored, "Image unavailable.")
        return dict(image=PREFIX + base64.b64encode(stored["jpeg"]).decode("ascii"))
    if action == "addImage" and meta:
        allow(meta["by"] == uid)
        return dict(id=image_id)
    check(
        type(data.get("version")) is int and data["version"] == doc["version"],
        "This record changed. Refresh before continuing.",
        "ABORTED",
    )
    if action == "addImage":
        attach(tx, storage, record, data, uid, now)
    else:
        allow(action == "removeImage" and meta and (manager or meta["by"] == uid))
        record["images"].remove(meta)
        tx.delete(blob)
    doc["version"] += 1
    tx.set(parent, doc)
    return dict(id=image_id)
