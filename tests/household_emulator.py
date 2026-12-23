"""Run separately with FIRESTORE_EMULATOR_HOST pointing to a local emulator."""

import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace
from uuid import uuid4
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions"))
from google.cloud.firestore import Client
from google.auth.credentials import AnonymousCredentials
from firebase_functions.https_fn import HttpsError
import households as hh
import main
from unittest.mock import patch


class Pilot(unittest.TestCase):
    def setUp(self):
        if not os.getenv("FIRESTORE_EMULATOR_HOST", "").startswith("127.0.0.1:"):
            self.skipTest("Set FIRESTORE_EMULATOR_HOST to a local port")
        self.db = Client(project="demo-homer", credentials=AnonymousCredentials())
        self.tag = uuid4().hex
        self.home = "owner" + self.tag
        self.record = {
            "property": "private address",
            "selected": [],
            "rows": {},
            "home": {
                "rooms": [dict(id="r1", name="Kitchen", floor="1", type="Kitchen", direction="")],
                "floors": 1,
                "basement": False,
            },
        }
        self.db.collection("homeRecords").document(self.home).set(
            dict(json=json.dumps(self.record), revision=1)
        )
        self.home = self.call("owner", "start", title="Oak Street")["home"]

    def user(self, name):
        return SimpleNamespace(
            uid=name + self.tag,
            token=dict(name=name, email=name + self.tag + "@example.org", email_verified=True),
        )

    def call(self, name, action, **kw):
        return hh.handle(self.db, self.user(name), dict(action=action, home=self.home, **kw))

    def invite(self, name, role="member"):
        self.call("owner", "invite", email=self.user(name).token["email"], role=role)
        return self.call(name, "list")["offers"][0]["id"]

    def join(self, name, role="member"):
        self.call(name, "accept", id=self.invite(name, role))

    def sync(self, name, **kw):
        with patch.object(main.firestore, "client", return_value=self.db):
            return main.sync_home(SimpleNamespace(auth=self.user(name), data=dict(homeId=self.home, **kw)))

    def schedule_args(self):
        from datetime import datetime, timezone

        return dict(
            id=str(uuid4()),
            title="Bins",
            first=str(datetime.now(timezone.utc).date()),
            zone="UTC",
            clock="19:00",
            unit="day",
            interval=1,
            mode="rotate",
            order=[self.user("alex").uid, self.user("owner").uid],
            flex=False,
            miss="carry",
        )

    def test_week_and_task_conversion(self):
        self.join("alex")
        self.join("pat", "editor")
        self.join("jo")
        date = "2027-03-14"
        args = dict(
            id="visit",
            kind="Appointment",
            title="Plumber",
            room="r1",
            due=date,
            clock="02:30",
            zone="America/Los_Angeles",
            assigned=self.user("alex").uid,
        )
        self.assertRaises(HttpsError, self.call, "alex", "create", **args)
        self.call("pat", "create", **args)
        self.call("alex", "create", id="leak", kind="Repair", title="Dripping")
        self.assertRaises(HttpsError, self.call, "alex", "convertTask", id="leak", version=1)
        self.call("pat", "convertTask", id="leak", version=1)
        self.call("pat", "update", id="leak", version=2, assigned=self.user("alex").uid, due=date)
        self.call("owner", "newProject", id="reno", room="r1", budget=10000, title="Cabinet", item="leak")
        self.call("pat", "milestone", id="reno", title="Review bid", due=date, version=1)
        self.assertEqual(
            self.call("pat", "projects")["projects"][0]["nextMilestone"]["title"], "Review bid"
        )

        def week(user):
            return self.call(user, "week", start="2027-03-08")["items"]

        self.assertEqual(len(week("owner")), 3)
        mine = week("alex")
        self.assertEqual(len(mine), 2)
        self.assertEqual(week("jo"), [])
        self.assertNotIn("Cabinet", json.dumps(mine))
        self.assertEqual(next(i for i in mine if i["id"] == "visit")["clock"], "03:00")
        self.assertTrue(next(i for i in mine if i["id"] == "leak")["asTask"])
        self.assertEqual(self.call("alex", "week", start="2027-03-15")["items"], [])
        self.call("owner", "remove", target=self.user("alex").uid)
        self.assertRaises(HttpsError, week, "alex")

    def test_swap_recipient_can_decline(self):
        self.join("alex")
        self.join("jo")
        self.call("owner", "schedule", **self.schedule_args())
        item = self.call("alex", "board")["items"][0]
        self.call("alex", "swap", id=item["id"], target=self.user("jo").uid, version=1)
        self.call("jo", "cancelSwap", id=item["id"], version=2)
        self.assertEqual(self.call("jo", "board")["items"], [])
        self.assertTrue(any(i["id"] == item["id"] for i in self.call("alex", "day")["items"]))

    def test_shared_digest(self):
        from reminders import digest_payload, delivery_hour, push_ttl
        from datetime import datetime, timezone, timedelta

        now = datetime.now(timezone.utc)
        today = str(now.date())
        self.join("alex")
        actor = self.user("alex").uid
        self.call(
            "owner", "create", kind="Task", title="Confidential title", id="one", assigned=actor, due=today
        )
        settings = dict(uid=actor, lead=1, zone="UTC", shared=True, enabledAt=int(now.timestamp()) - 10)

        def payload():
            return digest_payload(self.db, settings, now, {})

        self.assertEqual(payload()["body"], "Household · 1 due today")
        self.assertEqual(payload()["target"]["item"], "one")
        self.assertNotIn("Confidential", json.dumps(payload()))
        self.call(
            "owner", "update", id="one", version=1, assigned=actor, due=str(now.date() - timedelta(days=1))
        )
        self.assertEqual(payload()["overdue"], 1)
        self.call("owner", "schedule", **self.schedule_args())
        self.assertNotIn("assigned", payload()["body"])
        self.assertEqual(push_ttl({}, now.replace(hour=20, minute=45, second=0, microsecond=0)), 900)
        self.assertEqual(delivery_hour(23, 21, 8), 8)
        self.assertEqual(delivery_hour(7, 21, 8), 8)
        self.assertEqual(delivery_hour(12, 21, 8), 12)
        self.assertEqual(delivery_hour(9, 9, 9), 9)
        self.call("owner", "remove", target=actor)
        self.assertEqual(payload()["body"], "")

    def test_unassigned_digest(self):
        from reminders import digest_payload
        from datetime import datetime, timezone

        now = datetime.now(timezone.utc)
        self.join("alex")
        self.call("owner", "schedule", **self.schedule_args())
        group = self.db.collection("households").document(self.home)
        row = next(group.collection("work").where("due", "==", str(now.date())).stream())
        row.reference.update(dict(updated=1, assigned="", activeAssignee="", status="New"))
        for who, expected in (("owner", "Household · 1 unassigned"), ("alex", "")):
            device = dict(
                uid=self.user(who).uid, lead=0, zone="UTC", shared=True, enabledAt=int(now.timestamp())
            )
            self.assertEqual(digest_payload(self.db, device, now, {})["body"], expected)
        self.assertEqual(len(self.call("owner", "day", scope="unassigned")["items"]), 1)

    def test_start_work(self):
        self.join("alex")
        self.join("jo")
        self.call("owner", "create", id="task", kind="Task", title="Task", assigned=self.user("alex").uid)
        args = dict(id="task", grant=self.call("alex", "board")["grant"], version=1, actionId="one")
        self.assertRaises(HttpsError, self.call, "jo", "beginWork", **args)
        self.assertRaises(HttpsError, self.call, "alex", "beginWork", **dict(args, grant="old"))
        for _ in range(2):
            self.call("alex", "beginWork", **args)
        item = self.call("alex", "board")["items"][0]
        self.assertEqual((item["version"], item["status"]), (2, "In progress"))
        self.assertRaises(HttpsError, self.call, "alex", "beginWork", **dict(args, actionId="stale"))

    def test_shopping(self):
        self.join("alex")
        self.join("pat", "editor")
        item = dict(
            id="filter",
            name="Filter",
            unit="pack",
            stock=1000,
            min=3000,
            storage="private shelf",
            shared=True,
            schedule="",
            claimed="",
        )
        self.record["supplies"] = [item, dict(item, id="other", name="Private", shared=False)]
        self.sync("owner", record=self.record, revision=1, suppliesVersion=1)
        view = self.call("alex", "shopping")
        self.assertEqual(len(view["items"]), 1)
        self.assertNotIn("private", json.dumps(view).lower())
        self.assertEqual(view["items"][0]["needed"], 2000)
        self.assertRaises(HttpsError, self.call, "alex", "claim", id="other", revision=2)
        self.call("alex", "claim", id="filter", revision=2)
        self.assertRaises(HttpsError, self.call, "pat", "claim", id="filter", revision=2)
        self.call("alex", "receive", id="filter", revision=3, quantity=2000)
        self.assertRaises(HttpsError, self.call, "alex", "receive", id="filter", revision=3, quantity=2000)
        self.assertEqual(self.call("pat", "shopping")["items"], [])
        self.assertEqual(self.sync("owner")["record"]["supplies"][0]["stock"], 3000)
        self.assertRaises(HttpsError, self.sync, "owner", record=self.record, revision=4)

    def test_transfer(self):
        self.join("alex")
        self.join("pat", "editor")
        old = self.user("owner").uid
        new = self.user("pat").uid
        self.assertNotEqual(self.home, old)
        self.db.collection("homeRecords").document(new).set(
            dict(revision=10, json=json.dumps(dict(self.record, property="Separate")))
        )
        self.assertRaises(HttpsError, self.call, "owner", "offerTransfer", target=self.user("alex").uid)
        self.call("owner", "offerTransfer", target=new)
        offer = self.call("pat", "board")["transfer"]
        self.assertIsNone(self.call("alex", "board")["transfer"])
        self.assertRaises(HttpsError, self.call, "alex", "acceptTransfer", id=offer["id"])
        self.call("pat", "cancelTransfer", id=offer["id"])
        self.assertRaises(HttpsError, self.call, "pat", "acceptTransfer", id=offer["id"])
        self.call("owner", "offerTransfer", target=new)
        transfer = self.call("pat", "board")["transfer"]
        self.call("pat", "acceptTransfer", id=transfer["id"])
        self.assertRaises(HttpsError, self.call, "pat", "acceptTransfer", id=transfer["id"])
        result = self.call("pat", "board")
        self.assertEqual([k for k, p in result["people"].items() if p["role"] == "owner"], [new])
        self.assertEqual(result["home"], self.home)
        self.assertFalse(result["personal"])
        self.assertTrue(self.sync("pat")["owner"])
        self.assertFalse(self.sync("owner")["owner"])
        self.assertRaises(HttpsError, self.call, "owner", "remove", target=new)
        self.assertRaises(
            HttpsError, hh.handle, self.db, self.user("pat"), dict(action="start", title="Second")
        )
        self.sync("pat", record=dict(self.record, property="Transferred"), revision=1)
        self.assertEqual(self.sync("owner")["record"]["property"], "Transferred")
        for who, title in [(new, "Separate"), (old, "private address")]:
            data = self.db.collection("homeRecords").document(who).get().to_dict()
            self.assertEqual(json.loads(data["json"])["property"], title)
        self.call("pat", "remove", target=old)
        self.assertRaises(HttpsError, self.sync, "owner")
        self.call("pat", "schedule", **dict(self.schedule_args(), order=[new], mode="fixed"))
        self.assertEqual(len(self.call("pat", "day")["items"]), 28)

    def test_backup(self):
        from PIL import Image
        import io, base64, copy

        buffer = io.BytesIO()
        Image.new("RGB", (5, 5), "green").save(buffer, "JPEG")
        photo = "data:image/jpeg;base64," + base64.b64encode(buffer.getvalue()).decode()
        self.join("alex")
        self.join("pat", "editor")
        self.call(
            "alex",
            "create",
            id="tap",
            title="Repair",
            kind="Repair",
            room="r1",
            image=photo,
            imageId="photo",
        )
        self.call("owner", "addPrivateNote", id="tap", note="Private", noteId="p1")
        self.call("owner", "schedule", **self.schedule_args())
        self.call("pat", "newProject", id="reno", title="Reno", room="r1", budget=500, item="tap")
        self.call(
            "pat",
            "order",
            id="reno",
            version=1,
            order="fitting",
            amount=500,
            paid=200,
            date="2027-01-01",
            vendor="Vendor",
            category="Parts",
            image=photo,
            imageId="receipt",
        )
        self.assertRaises(HttpsError, self.call, "pat", "backup")
        file = self.call("owner", "backup")
        self.assertRaises(HttpsError, self.call, "pat", "reviewRestore", file=file)
        corrupt = copy.deepcopy(file)
        corrupt["contents"] = "AAAA"
        self.assertRaises(HttpsError, self.call, "owner", "reviewRestore", file=corrupt)
        review = self.call("owner", "reviewRestore", file=file)
        self.assertEqual(review["images"], 2)
        self.call("owner", "remove", target=self.user("alex").uid)
        self.assertRaises(HttpsError, self.call, "owner", "restore", token=review["token"], file=file)
        self.call("owner", "removeImage", id="tap", version=1, scope="request", imageId="photo")
        self.call("owner", "create", id="later", title="Later", kind="Task")
        new = self.call("owner", "reviewRestore", file=file)
        self.call("owner", "restore", token=new["token"], file=file)
        board = self.call("owner", "board")
        self.assertNotIn(self.user("alex").uid, board["people"])
        self.assertFalse(
            any(i["id"] == "later" or i["assigned"] == self.user("alex").uid for i in board["items"])
        )
        self.assertTrue(
            self.call("owner", "viewImage", id="tap", scope="request", imageId="photo")["image"].startswith(
                "data:image/jpeg"
            )
        )
        self.assertEqual(self.call("owner", "privateNotes", id="tap")["notes"][0]["text"], "Private")
        self.assertEqual(self.call("owner", "project", id="reno")["work"], ["tap"])
        self.assertRaises(HttpsError, self.call, "owner", "restore", token=new["token"], file=file)
        self.assertEqual(self.call("owner", "reviewRestore", file=new["previous"])["images"], 1)

    def test_pages_history_and_large_removal(self):
        self.join("alex")
        self.join("jo")
        uid = self.user("alex").uid
        self.call("owner", "create", id="tap", title="Tap", kind="Task", assigned=uid)
        for n in range(1, 16):
            self.call("owner", "update", id="tap", assigned=uid, note=str(n), version=n)
        original = self.call("alex", "board")["items"][0]
        old = self.call("alex", "history", id="tap")["events"]
        self.assertEqual(len(original["history"]) + len(old), 16)
        self.assertRaises(HttpsError, self.call, "jo", "history", id="tap")
        batch = self.db.batch()
        work = self.db.collection("households").document(self.home).collection("work")
        for i in range(125):
            ref = work.document("item" + str(i))
            batch.set(ref, dict(original, id=ref.id, archived=0))
        batch.commit()
        for name, scope in (("owner", "household"), ("alex", "mine")):
            first = self.call(name, "day", scope=scope)
            self.assertEqual(len(first["items"]), 80)
            second = self.call(name, "day", scope=scope, after=first["after"])
            self.assertEqual(len(second["items"]), 46)
            self.assertFalse(second["after"])
        self.assertRaises(HttpsError, self.call, "alex", "day", scope="household")
        self.assertRaises(HttpsError, self.call, "alex", "day", scope="unassigned")
        for name in ("owner", "alex"):
            first = self.call(name, "board")
            self.assertEqual(len(first["items"]), 80)
            second = self.call(name, "board", after=first["after"])
            self.assertEqual(len(set(i["id"] for i in first["items"] + second["items"])), 126)
            self.assertFalse(second["after"])
        self.call("owner", "remove", target=uid)
        self.assertFalse(list(work.where("activeAssignee", "==", uid).stream()))
        self.assertRaises(HttpsError, self.call, "alex", "history", id="tap")

    def test_schedule(self):
        self.join("alex")
        self.join("pat", "editor")
        self.join("jo")
        args = self.schedule_args()
        self.assertRaises(HttpsError, self.call, "alex", "schedule", **args)
        preview = self.call("pat", "preview", **args)["turns"]
        self.call("pat", "schedule", **args)
        self.assertRaises(HttpsError, self.call, "pat", "schedule", **args)
        hh.advance_all(self.db)
        board = self.call("owner", "board")
        items = sorted(board["items"], key=lambda i: i["due"])
        self.assertEqual(len(items), 28)
        self.assertEqual([i["assigned"] for i in items[:3]], [i["assigned"] for i in preview])
        self.assertEqual(len(self.call("alex", "board")["items"]), 14)
        self.assertFalse(self.call("jo", "board")["series"])
        item = items[0]["id"]
        self.call("alex", "swap", id=item, target=self.user("jo").uid, version=1)
        self.assertRaises(HttpsError, self.call, "pat", "acceptSwap", id=item, version=2)
        self.call("jo", "acceptSwap", id=item, version=2)
        self.call("jo", "complete", id=item, version=3)
        self.call("jo", "complete", id=item, version=3)
        self.call("jo", "undo", id=item, version=4)
        self.call("owner", "pause", id=args["id"], version=1)
        self.assertRaises(HttpsError, self.call, "jo", "complete", id=item, version=5)
        self.call("owner", "resume", id=args["id"], version=2)
        self.call("owner", "schedule", version=3, **dict(args, title="Trash"))
        self.assertEqual(self.call("jo", "board")["items"][0]["assigned"], self.user("jo").uid)
        self.call("owner", "end", id=args["id"], version=4)
        self.assertFalse(self.call("owner", "board")["series"])

    def test_flexible(self):
        self.join("alex")
        args = dict(self.schedule_args(), unit="week", flex=True)
        self.call("owner", "schedule", **args)
        (first,) = self.call("alex", "board")["items"]
        from datetime import date, timedelta
        import time

        with patch.object(hh.time, "time", return_value=time.time() + 86400):
            self.call("alex", "complete", id=first["id"], version=1)
            (current,) = [i for i in self.call("owner", "board")["items"] if i["status"] != "Resolved"]
            self.assertEqual(current["due"], str(date.fromisoformat(first["due"]) + timedelta(days=8)))
            self.assertNotIn("cursor", self.call("alex", "board")["items"][0])
            self.call("alex", "undo", id=first["id"], version=2)
            (restored,) = self.call("owner", "board")["items"]
            self.assertEqual(restored["status"], "Assigned")

    def test_offline_revoke(self):
        self.join("alex", "editor")
        args = self.schedule_args()
        self.call("owner", "schedule", **args)
        b = self.call("alex", "board")
        first = min(b["items"], key=lambda i: i["due"])
        queued = dict(id=first["id"], version=1, actionId=str(uuid4()), grant=b["grant"])
        self.call("owner", "role", target=self.user("alex").uid, role="member")
        self.assertRaises(HttpsError, self.call, "alex", "complete", **queued)
        queued["grant"] = self.call("alex", "board")["grant"]
        self.call("alex", "complete", **queued)
        self.call("alex", "complete", **queued)
        self.call("owner", "schedule", version=1, **args)
        matches = [i for i in self.call("owner", "board")["items"] if i["due"] == first["due"]]
        self.assertEqual(len(matches), 1)
        self.assertEqual(matches[0]["version"], 2)
        self.call("owner", "remove", target=self.user("alex").uid)
        self.assertRaises(HttpsError, self.call, "alex", "day")
        self.assertRaises(HttpsError, self.call, "alex", "complete", **queued)
        self.join("alex")
        self.assertRaises(HttpsError, self.call, "alex", "complete", **queued)
        self.assertFalse(self.call("alex", "day")["items"])
        self.assertNotIn(self.user("alex").uid, self.call("owner", "board")["series"][0]["order"])

    def test_missed(self):
        import time
        from datetime import date, timedelta

        self.join("alex")
        self.call("alex", "away", away=True)
        for policy in ("carry", "skip"):
            args = dict(self.schedule_args(), miss=policy, mode="fixed", order=[self.user("alex").uid])
            self.call("owner", "schedule", **args)
            with patch.object(hh.time, "time", return_value=time.time() + 86400 * 3):
                today = str(date.fromisoformat(args["first"]) + timedelta(days=3))
                active = [
                    i
                    for i in self.call("owner", "board")["items"]
                    if i["series"] == args["id"] and i["status"] != "Resolved"
                ]
                self.assertTrue(all(not i["assigned"] for i in active))
                self.assertEqual(
                    [i["due"] for i in active if i["due"] <= today],
                    [args["first"] if policy == "carry" else today],
                )
                self.assertEqual(len(active), 28)

    def test_kitchen_project(self):
        self.join("alex")
        self.join("pat", "editor")
        self.call("alex", "create", id="sink", title="Drip", kind="Repair", room="r1")
        self.call("pat", "update", id="sink", assigned=self.user("alex").uid, version=1)
        args = dict(
            id="kitchen",
            title="Cabinet repair",
            room="r1",
            budget=200000,
            item="sink",
            goal="private scope",
        )
        self.assertRaises(HttpsError, self.call, "alex", "newProject", **args)
        p = self.call("pat", "newProject", **args)

        def edit(action, **kw):
            nonlocal p
            p = self.call("owner", action, id=p["id"], version=p["version"], **kw)

        common = dict(category="Materials", vendor="private company", date="2026-12-19")
        edit("order", order="materials", amount=68000, paid=68000, **common)
        edit("order", order="install", amount=72000, paid=0, **common)
        self.assertEqual(p["totals"]["available"], 60000)
        edit("payment", order="install", amount=40000, date=common["date"])
        self.assertEqual(p["totals"], dict(paid=108000, outstanding=32000, available=60000))
        self.assertRaises(HttpsError, edit, "projectStatus", status="Closed")
        self.assertRaises(
            HttpsError,
            self.call,
            "pat",
            "payment",
            id=p["id"],
            version=p["version"] - 1,
            order="install",
            amount=100,
            date=common["date"],
        )
        for action in ("project", "projects", "order", "payment", "linkWork", "budget", "refund"):
            self.assertRaises(HttpsError, self.call, "alex", action, id=p["id"])
        member = json.dumps(self.call("alex", "board"))
        for private in ("private company", "private scope", "Cabinet repair", "108000", "72000"):
            self.assertNotIn(private, member)
        self.call("alex", "complete", id="sink", version=2, note="Fixed")
        edit("payment", order="install", amount=32000, date=common["date"])
        self.assertEqual(p["totals"], dict(paid=140000, outstanding=0, available=60000))
        edit("projectStatus", status="Closed")
        edit("refund", order="materials", amount=5000, date=common["date"])
        self.assertEqual(p["totals"], dict(paid=135000, outstanding=0, available=65000))
        self.assertRaises(HttpsError, edit, "refund", order="materials", amount=68000, date=common["date"])
        self.call("alex", "reopen", id="sink", version=3, note="Dripping again")
        self.assertEqual(self.call("pat", "project", id=p["id"])["status"], "Closed")
        edit("projectStatus", status="In progress")
        self.assertRaises(HttpsError, edit, "projectStatus", status="Closed")
        self.assertRaises(HttpsError, edit, "budget", budget=100000, reason="Reduced")
        edit("budget", budget=100000, reason="Reduced", confirmOver=True)
        self.assertEqual(p["totals"]["available"], -35000)
        self.assertEqual(self.call("pat", "projects")["projects"][0]["work"], ["sink"])
        self.call("owner", "role", target=self.user("pat").uid, role="member")
        self.assertRaises(HttpsError, self.call, "pat", "project", id=p["id"])

    def test_private_images(self):
        import base64, io
        from PIL import Image

        jpeg = io.BytesIO()
        meta = Image.Exif()
        meta[270] = "sensitive metadata"
        Image.new("RGB", (20, 15), "navy").save(jpeg, "JPEG", exif=meta)
        image = "data:image/jpeg;base64," + base64.b64encode(jpeg.getvalue()).decode()
        self.join("alex")
        self.join("pat", "editor")
        self.join("jo")
        create = dict(id="leak", title="Leak", kind="Repair", imageId="a")
        for bad in ("data:text/html;base64,QQ==", "data:image/jpeg;base64,QQ==", "x" * 2800001):
            self.assertRaises(HttpsError, self.call, "alex", "create", image=bad, **create)
        self.assertFalse(self.call("alex", "board")["items"])
        self.call("alex", "create", image=image, **create)
        args = dict(id="leak", imageId="a", scope="request")
        self.assertNotIn("base64", json.dumps(self.call("alex", "board")))
        self.assertRaises(HttpsError, self.call, "jo", "viewImage", **args)
        output = self.call("pat", "viewImage", **args)["image"]
        raw = base64.b64decode(output.split(",")[1])
        self.assertNotIn(b"sensitive metadata", raw)
        self.assertEqual(Image.open(io.BytesIO(raw)).size, (20, 15))
        self.call("owner", "update", id="leak", version=1, assigned=self.user("jo").uid)
        self.assertEqual(self.call("jo", "viewImage", **args)["image"], output)
        self.assertRaises(HttpsError, self.call, "jo", "removeImage", version=2, **args)
        self.call("owner", "update", id="leak", version=2, assigned="")
        self.assertRaises(HttpsError, self.call, "jo", "viewImage", **args)
        self.call("alex", "removeImage", version=3, **args)
        self.assertRaises(HttpsError, self.call, "owner", "viewImage", **args)
        self.assertFalse(self.db.document("households/" + self.home + "/work/leak/images/a").get().exists)
        self.call("owner", "newProject", id="leak", title="Repair", room="r1", budget=500, item="leak")
        self.call(
            "owner",
            "order",
            id="leak",
            version=1,
            order="parts",
            amount=500,
            paid=500,
            date="2026-12-19",
            category="Parts",
            vendor="Shop",
        )
        receipt = dict(id="leak", order="parts", scope="receipt", imageId="a")
        for _ in range(2):
            self.call("pat", "addImage", image=image, version=2, **receipt)
        self.assertEqual(self.call("owner", "viewImage", **receipt)["image"], output)
        p = self.call("owner", "project", id="leak")
        self.assertEqual(p["version"], 3)
        self.assertEqual(len(p["orders"][0]["images"]), 1)
        self.assertRaises(HttpsError, self.call, "owner", "viewImage", **args)
        for action in ("viewImage", "removeImage", "addImage"):
            self.assertRaises(HttpsError, self.call, "alex", action, version=3, image=image, **receipt)
        self.call("owner", "role", target=self.user("pat").uid, role="member")
        self.assertRaises(HttpsError, self.call, "pat", "viewImage", **receipt)
        self.call("owner", "removeImage", version=3, **receipt)
        self.assertRaises(HttpsError, self.call, "owner", "viewImage", **receipt)
        self.call("owner", "remove", target=self.user("alex").uid)
        self.assertRaises(HttpsError, self.call, "alex", "addImage", version=4, image=image, **args)

    def test_closeout(self):
        self.join("pat", "editor")
        self.join("alex")
        self.record.update(
            domain=dict(version=2, objects=[], instances=[]), inventory=dict(paints=[], links={})
        )
        self.assertEqual(self.sync("pat", record=self.record, revision=1)["revision"], 2)
        project = self.call("owner", "newProject", id="reno", title="Kitchen", room="r1", budget=200000)
        updates = [
            dict(
                section="equipment",
                room="r1",
                values=["Oven", "Maker", "Model", "S1", "2026-12-19", "2030-01-01", "", ""],
            ),
            dict(section="parts", room="r1", values=["Oven", "Filter", "", "Part-42", "", ""]),
            dict(section="finishes", room="r1", values=["Wall", "Tile", "Brand", "Green", "SKU", "", ""]),
            dict(
                section="services",
                room="r1",
                values=["2026-12-19", "Kitchen", "Install", "", "", "", "", ""],
            ),
        ]
        args = dict(id="reno", status="Closed", version=project["version"], records=updates)
        self.assertRaises(HttpsError, self.call, "alex", "projectStatus", **args)
        self.assertRaises(
            HttpsError,
            self.call,
            "pat",
            "projectStatus",
            **dict(args, records=updates + [dict(updates[1], room="other")])
        )
        self.assertEqual(self.sync("pat")["revision"], 2)
        self.assertEqual(self.call("owner", "project", id="reno")["status"], "Planning")
        result = self.call("pat", "projectStatus", **args)
        self.assertEqual(result["savedRecords"], 4)
        self.assertRaises(HttpsError, self.call, "pat", "projectStatus", **args)
        home = self.sync("owner")
        self.assertEqual(home["revision"], 3)
        record = home["record"]
        self.assertTrue(main.valid_record(record))
        self.assertEqual(record["property"], "private address")
        self.assertEqual(len(record["domain"]["instances"]), 3)
        for entry in updates:
            kind = entry["section"]
            self.assertEqual(record["rows"][kind], [entry["values"]])
            self.assertEqual(record["inventory"]["links"][kind][0]["room"], 0)
        self.assertNotIn("Model", json.dumps(self.call("alex", "board")))
        self.assertTrue(self.sync("pat", record=self.record, revision=2, schemaVersion=2)["conflict"])

    def test_request_review(self):
        self.join("pat", "editor")
        self.join("alex")
        self.call("alex", "create", kind="Repair", id="drip", room="r1", title="Leaking")
        self.call("owner", "create", kind="Repair", id="second", title="Restricted title")
        for _ in range(2):
            self.call("pat", "addPrivateNote", id="drip", noteId="note1", note="private quote")
        self.assertEqual(len(self.call("owner", "privateNotes", id="drip")["notes"]), 1)
        for action in ("privateNotes", "addPrivateNote", "declineRequest", "duplicate"):
            self.assertRaises(
                HttpsError, self.call, "alex", action, id="drip", version=1, note="test", target="second"
            )
        self.call("pat", "duplicate", id="drip", version=1, note="Already scheduled", target="second")
        self.assertEqual(
            self.call("owner", "board")["items"][0].get("decision")
            or next(i for i in self.call("owner", "board")["items"] if i["id"] == "drip")["decision"],
            "Duplicate",
        )
        (report,) = self.call("alex", "board")["items"]
        self.assertNotIn("duplicateOf", report)
        self.assertNotIn("private quote", json.dumps(report))
        self.assertIn("Already scheduled", report["history"][-1]["note"])
        self.call("alex", "reopen", id="drip", version=2, note="Different pipe")
        self.assertRaises(HttpsError, self.call, "pat", "declineRequest", id="drip", version=3)
        self.call("pat", "declineRequest", id="drip", version=3, note="Handled by landlord")
        self.assertEqual(self.call("alex", "board")["items"][0]["decision"], "Declined")
        self.call("owner", "role", target=self.user("pat").uid, role="member")
        self.assertRaises(HttpsError, self.call, "pat", "privateNotes", id="drip")

    def test_invitation(self):
        old = self.invite("alex")
        new = self.invite("alex")
        self.assertRaises(HttpsError, self.call, "alex", "accept", id=old)
        self.assertRaises(HttpsError, self.call, "other", "accept", id=new)
        with patch.object(hh.time, "time", return_value=2300000000):
            self.assertRaises(HttpsError, self.call, "alex", "accept", id=new)
        self.call("alex", "accept", id=new)
        self.assertRaises(HttpsError, self.call, "alex", "accept", id=new)
        self.assertRaises(HttpsError, self.call, "alex", "role", target="alex" + self.tag, role="editor")
        user = self.user("alex")
        user.token["email_verified"] = False
        self.assertRaises(HttpsError, hh.handle, self.db, user, {"action": "list"})

    def test_week_pages(self):
        self.join("alex")
        self.join("jo")
        group = self.db.collection("households").document(self.home)
        batch = self.db.batch()
        for n in range(91):
            ref = group.collection("work").document("week" + str(n))
            batch.set(
                ref,
                dict(
                    id=ref.id,
                    assigned=self.user("alex").uid,
                    reporter=self.user("owner").uid,
                    status="Assigned",
                    due="2027-03-09",
                    title="Work",
                ),
            )
        for n in range(12):
            ref = group.collection("projects").document("pr" + str(n))
            batch.set(
                ref,
                dict(
                    id=ref.id,
                    title="Private",
                    status="Active",
                    room="r1",
                    milestones=[dict(title="Bid", due="2027-03-10", done=False)],
                ),
            )
        batch.commit()
        for who, count in [("owner", 103), ("alex", 91), ("jo", 0)]:
            first = self.call(who, "week", start="2027-03-08")
            second = self.call(who, "week", start="2027-03-08", after=first["after"])
            self.assertIsNone(second["after"])
            all_items = first["items"] + second["items"]
            self.assertEqual(len({i["id"] for i in all_items}), count)
            if who != "owner":
                self.assertNotIn("Private", json.dumps(all_items))
        self.call("owner", "remove", target=self.user("jo").uid)
        self.assertRaises(HttpsError, self.call, "jo", "week", start="2027-03-08", after=first["after"])

    def test_draft_key_access(self):
        self.join("alex", "editor")
        self.join("pat", "editor")
        first = self.sync("alex", recoverDrafts=True)
        self.assertEqual(len(first["draftKey"]), 64)
        self.assertNotIn("draftKey", self.sync("alex"))
        self.assertEqual(self.sync("alex", recoverDrafts=True)["draftKey"], first["draftKey"])
        self.assertNotEqual(self.sync("pat", recoverDrafts=True)["draftKey"], first["draftKey"])
        self.assertNotIn(first["draftKey"], json.dumps(self.call("alex", "board")))
        self.call("owner", "role", target=self.user("alex").uid, role="member")
        self.assertRaises(HttpsError, self.sync, "alex", recoverDrafts=True)
        self.call("owner", "role", target=self.user("alex").uid, role="editor")
        fresh = self.sync("alex", recoverDrafts=True)
        self.assertNotEqual(first["draftKey"], fresh["draftKey"])
        self.assertRaises(
            HttpsError, self.sync, "alex", editGrant=first["editGrant"], record=self.record, revision=1
        )

    def test_shared_plan_access_and_backup(self):
        self.join("alex", "editor")
        self.join("pat")
        record = self.record
        record["domain"] = dict(version=2, objects=[], instances=[])
        record["inventory"] = dict(links={}, paints=[])
        plan = {"version":1,"floors":{"0":{"rooms":{"1":"r1"},"runs":[[0,0,4,1],[0,1,4,1]],
                "cuts":{},"openings":[],"stairs":[],"pins":[dict(id="pin",room=1,x=1,y=1,title="Valve",notes="")]}}}
        record["floorPlan"] = plan
        self.assertEqual(self.sync("alex",record=record,revision=1,planVersion=1,schemaVersion=2)["revision"],2)
        self.assertRaises(HttpsError,self.sync,"pat")
        self.assertNotIn("Valve",json.dumps(self.call("pat","board")))
        self.assertRaises(HttpsError,self.sync,"alex",record=record,revision=2,schemaVersion=2)
        backup=self.call("owner","backup")
        review=self.call("owner","reviewRestore",file=backup)
        self.call("owner","restore",token=review["token"],file=backup)
        self.assertEqual(self.sync("alex")["record"]["floorPlan"],plan)
        self.call("owner","role",target="alex"+self.tag,role="member")
        self.assertRaises(HttpsError,self.sync,"alex")

    def test_editor(self):
        self.join("alex", "editor")
        self.assertEqual(self.sync("alex")["record"], self.record)
        self.record["property"] = "Edited"
        self.assertEqual(self.sync("alex", record=self.record, revision=1)["revision"], 2)
        self.assertTrue(self.sync("alex", record=self.record, revision=1)["conflict"])
        self.call("owner", "role", target="alex" + self.tag, role="member")
        self.assertRaises(HttpsError, self.sync, "alex")
        self.assertRaises(HttpsError, self.sync, "alex", record=self.record, revision=2)
        self.assertNotIn("Edited", json.dumps(self.call("alex", "board")))

    def test_concurrent(self):
        from concurrent.futures import ThreadPoolExecutor

        self.join("alex")
        self.call(
            "owner", "create", id="task", kind="Task", assigned="alex" + self.tag, title="Check drain"
        )
        with ThreadPoolExecutor(2) as pool:
            results = list(
                pool.map(lambda n: self.call(n, "complete", id="task", version=1), ["owner", "alex"])
            )
        self.assertEqual(results, [{"id": "task"}] * 2)
        saved = self.call("owner", "board")["items"][0]
        self.assertEqual(saved["version"], 2)
        self.assertEqual(len(saved["history"]), 2)

    def test_cancel_leave(self):
        invite = self.invite("alex")
        self.call("owner", "cancel", email=self.user("alex").token["email"])
        self.assertRaises(HttpsError, self.call, "alex", "accept", id=invite)
        self.join("alex")
        self.assertRaises(HttpsError, self.call, "owner", "leave")
        self.call("alex", "leave")
        self.assertEqual(self.call("alex", "list")["homes"], [])
        self.assertRaises(HttpsError, self.call, "alex", "board")

    def test_work(self):
        self.join("alex")
        self.join("other")
        self.call(
            "alex",
            "create",
            kind="Repair",
            id="sink",
            room="r1",
            title="Drip",
            assigned=self.user("owner").uid,
        )
        self.assertEqual(self.call("other", "board")["items"], [])
        self.assertEqual(self.call("owner", "board")["items"][0]["assigned"], "")
        self.assertRaises(HttpsError, self.call, "alex", "complete", id="sink", version=1, note="Done")
        self.call("owner", "update", id="sink", version=1, assigned="other" + self.tag, due="2027-01-10")
        self.assertRaises(HttpsError, self.call, "owner", "update", id="sink", version=1)
        for _ in range(2):
            self.call("other", "complete", id="sink", version=2, note="Fixed")
        self.assertEqual(len(self.call("alex", "board")["items"][0]["history"]), 3)
        self.call("alex", "reopen", id="sink", version=3, note="Still wet")
        self.call(
            "owner", "create", id="task", kind="Task", assigned="other" + self.tag, title="Check drain"
        )
        self.call("owner", "remove", target="other" + self.tag)
        self.assertRaises(HttpsError, self.call, "other", "board")
        self.assertRaises(HttpsError, self.call, "other", "complete", id="task", version=1)
        self.assertTrue(
            all(i["status"] == "New" and not i["assigned"] for i in self.call("owner", "board")["items"])
        )


if __name__ == "__main__":
    unittest.main()
