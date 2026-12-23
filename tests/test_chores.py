import sys
from pathlib import Path
from datetime import date, datetime, timezone
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions"))
import chores as c


class Calendar(unittest.TestCase):
    def test_calendar(self):
        tuesday = date(2027, 1, 5)
        weekly = dict(unit="week", interval=1, days=[1], flex=False)
        self.assertEqual(c.following(weekly, tuesday), date(2027, 1, 12))
        weekly.update(flex=True)
        self.assertEqual(c.following(weekly, tuesday + c.DAY), date(2027, 1, 13))
        monthly = dict(unit="month", interval=1, first="2027-01-31", flex=False)
        feb = c.following(monthly, date(2027, 1, 31))
        self.assertEqual(feb, date(2027, 2, 28))
        self.assertEqual(c.following(monthly, feb), date(2027, 3, 31))

    def test_dst(self):
        for day, wall, utc in [("2027-03-14", "02:30", 10), ("2027-11-07", "01:30", 8)]:
            at = c.instant("America/Los_Angeles", day, wall)
            self.assertEqual(datetime.fromtimestamp(at, timezone.utc).hour, utc)
            self.assertEqual(at % 3600, 0 if utc == 10 else 1800)

    def test_fair(self):
        people = dict(a={}, b={}, c={}, d=dict(away=True))
        rule = dict(order=list("abcde"), mode="shuffle", id="test", turn=0)
        prev = None
        for n in range(30):
            rule["turn"] = n * 3
            turns = [c.draw(rule, people) for _ in range(3)]
            self.assertEqual(sorted(turns), list("abc"))
            self.assertNotEqual(turns[0], prev)
            prev = turns[-1]
        rule.update(mode="rotate", last="a")
        self.assertEqual([c.draw(rule, people) for _ in range(4)], list("bcab"))
        self.assertEqual(c.draw(rule, {}), "")
