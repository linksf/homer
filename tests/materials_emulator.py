"""Synthetic shared purchasing and backup checks against local Firestore only."""
import unittest
import household_emulator as fixtures
from firebase_functions.https_fn import HttpsError
from records import valid_record


class MaterialsTest(unittest.TestCase):
    setUp, call, user = fixtures.Pilot.setUp, fixtures.Pilot.call, fixtures.Pilot.user
    join, invite, sync = fixtures.Pilot.join, fixtures.Pilot.invite, fixtures.Pilot.sync

    def test_shared_materials(self):
        self.join("editor", "editor")
        self.join("member")
        m = dict(room="r1", height=8, unit="ft", walls=[16, 12, 16, 12], shape="",
                 openings=[dict(ref="manual-Door-123", width=3.5, height=7)])
        s = dict(id="roller", name="Roller covers", storage="Shelf", unit="each", min=2000,
                 stock=1000, shared=True, claimed="", schedule="", once=2000)
        record = dict(self.record, measures=dict(version=1, rooms=[m]), supplies=[s])
        for change in [dict(unit="yd"), dict(height=False), dict(walls=[]), dict(room="missing")]:
            self.assertFalse(valid_record(dict(record, measures=dict(version=1, rooms=[dict(m, **change)]))))
        self.assertFalse(valid_record(dict(record, supplies=[dict(s, once=-1)])))
        opts = dict(materialsVersion=1, suppliesVersion=1, revision=1, record=record)
        self.assertRaises(HttpsError, self.sync, "member", **opts)
        self.assertEqual(self.sync("editor", **opts)["revision"], 2)
        self.assertTrue(self.sync("editor", **opts)["conflict"])
        self.assertRaises(HttpsError, self.sync, "editor", record=dict(self.record, supplies=[]),
                          suppliesVersion=1, revision=2)
        backup = self.call("owner", "backup")
        items = self.call("member", "shopping")["items"]
        self.assertEqual(items, [dict(id="roller", name="Roller covers", unit="each", needed=2000, claimed="")])
        self.assertRaises(HttpsError, self.call, "member", "receive", id="roller", revision=2, quantity=1000)
        self.call("owner", "receive", id="roller", revision=2, quantity=1000)
        self.assertRaises(HttpsError, self.call, "owner", "receive", id="roller", revision=2, quantity=1000)
        self.assertEqual(self.call("owner", "shopping")["items"][0]["needed"], 1000)
        self.call("owner", "receive", id="roller", revision=3, quantity=1000)
        self.assertEqual(self.call("member", "shopping")["items"], [])
        self.assertEqual(self.sync("owner")["record"]["supplies"], [dict(s, once=0, stock=3000)])
        review = self.call("owner", "reviewRestore", file=backup)
        self.call("owner", "restore", token=review["token"], file=backup)
        self.assertEqual(self.sync("editor")["record"], record)


if __name__ == "__main__":
    unittest.main()
