from contextlib import chdir
from tempfile import TemporaryDirectory
import json
import sys
import unittest
from pathlib import Path
from datetime import date, datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions"))
from reminders import reminder_payload, summary, subscription_id, dispatch, signing_keys, encode, configure


class Reminders(unittest.TestCase):
    def test_dates(self):
        record = {
            "rows": {
                "schedule": [
                    ["Filter", "", "", "2024-01-31", "1"],
                    ["Inspect", "", "", "", "", "2024-03-01"],
                ]
            },
            "domain": {"instances": [{"schedules": [{"nextDue": ""}, {"nextDue": "2024-02-28"}]}]},
            "safety": {
                "plan": [""] * 8 + ["2024-03-01"],
                "gear": [["", "", "", "", "2024-02-29", "", "2024-03-09", ""]],
                "stock": [["", "", "", "", "2024-02-29", ""]],
            },
        }
        self.assertEqual(summary(record, date(2024, 2, 29), 1), "1 overdue · 3 due today · 2 due tomorrow")
        self.assertEqual(summary(record, date(2024, 2, 29), 0), "1 overdue · 3 due today")
        self.assertEqual(reminder_payload(record, date(2024, 2, 29), 1)["overdue"], 1)
        self.assertFalse(summary({}, date.today(), 1))

    def test_endpoint(self):
        for host in [
            "http://fcm.googleapis.com/abc123456",
            "https://example.org/abcdef1234",
            "https://fcm.googleapis.com@example.org/1234567890",
        ]:
            with self.assertRaises(ValueError):
                subscription_id(host)

    def test_cloud_test_scope(self):
        db = MagicMock()
        ref = db.collection.return_value.document.return_value
        sub = {
            "endpoint": "https://fcm.googleapis.com/fcm/send/fixture123",
            "keys": {"auth": "one", "p256dh": "two"},
        }
        saved = {"uid": "alice", "subscription": sub}
        ref.get.return_value.to_dict.return_value = saved
        with patch("pywebpush.webpush") as send, patch(
            "reminders.signing_keys", return_value={"private": "test"}
        ):
            request = {"action": "test", "subscription": sub}
            self.assertEqual(configure(db, "bob", request)["status"], "expired")
            self.assertEqual(
                configure(db, "alice", dict(request, subscription=dict(sub, keys={})))["status"], "expired"
            )
            send.assert_not_called()
            result = configure(db, "alice", request)
            self.assertEqual(result["status"], "accepted")
            self.assertEqual(json.loads(send.call_args.kwargs["data"])["test"], result["test"])
            saved.update(ref.update.call_args.args[0])
            self.assertEqual(configure(db, "alice", request)["status"], "limited")
            send.assert_called_once()
            self.assertNotIn("sent", saved)

    def test_failed_send_keeps_change_window(self):
        db = MagicMock()
        ref = MagicMock()
        device = dict(uid="alice", zone="UTC", lead=1, subscription={}, lastDigest=42)
        ref.update.side_effect = lambda fields, **kwargs: device.update(fields) or SimpleNamespace(
            update_time=1
        )
        db.collection.return_value.stream.return_value = [
            SimpleNamespace(reference=ref, update_time=0, to_dict=lambda: device)
        ]
        db.collection.return_value.document.return_value.get.return_value.to_dict.return_value = {
            "json": "{}"
        }
        with patch("pywebpush.webpush", side_effect=TimeoutError()), patch(
            "reminders.signing_keys", return_value={"private": "test"}
        ), patch("reminders.digest_payload", return_value={"body": "due"}):
            with self.assertLogs(level="WARNING"):
                dispatch(db, datetime(2026, 12, 18, 9, tzinfo=timezone.utc))
        self.assertEqual(device["lastDigest"], 42)

    def test_device(self):
        from pywebpush import webpush

        db = MagicMock()
        keys_ref, devices, records = MagicMock(), MagicMock(), MagicMock()
        db.collection.side_effect = {
            "reminderConfig": keys_ref,
            "reminderDevices": devices,
            "homeRecords": records,
        }.__getitem__
        keys_ref.document.return_value.get.return_value.to_dict.return_value = None
        keys = signing_keys(db)
        keys_ref.document.return_value.get.return_value.to_dict.return_value = keys
        sub = {
            "endpoint": "https://fcm.googleapis.com/fcm/send/fixture123",
            "keys": {"p256dh": keys["public"], "auth": encode(bytes(16))},
        }
        configure(
            db, "user", {"subscription": sub, "action": "on", "lead": 1, "zone": "America/Los_Angeles"}
        )
        stored = devices.document.return_value.set.call_args.args[0]
        ref = MagicMock()
        ref.update.side_effect = lambda data, **kwargs: stored.update(data) or SimpleNamespace(
            update_time=1
        )
        devices.stream.return_value = [
            SimpleNamespace(reference=ref, update_time=0, to_dict=lambda: stored)
        ]
        records.document.return_value.get.return_value.to_dict.return_value = {
            "json": json.dumps({"rows": {"schedule": [["", "", "", "", "", "2026-12-18"]]}})
        }
        with patch("pywebpush.webpush") as push:
            for hour in [16, 17, 17, 18]:
                dispatch(db, datetime(2026, 12, 18, hour, tzinfo=timezone.utc))
            push.assert_called_once()
            self.assertEqual(
                stored["lastDigest"], int(datetime(2026, 12, 18, 17, tzinfo=timezone.utc).timestamp())
            )
            kwargs = push.call_args.kwargs
            self.assertEqual(json.loads(kwargs["data"])["body"], "1 due today")
            self.assertEqual(json.loads(kwargs["data"])["overdue"], 0)
            # Exercise real signing and encryption without sending to a push service.
            with TemporaryDirectory() as tmp, chdir(tmp):
                self.assertIn("curl", webpush(**kwargs, curl=True))


if __name__ == "__main__":
    unittest.main()
