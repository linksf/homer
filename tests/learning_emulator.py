"""Run with FIRESTORE_EMULATOR_HOST=127.0.0.1:8289."""
import time
import unittest
import household_emulator
import learning
from firebase_functions.https_fn import HttpsError


class LearningTest(unittest.TestCase):
    setUp = household_emulator.Pilot.setUp
    call = household_emulator.Pilot.call
    user = household_emulator.Pilot.user
    join = household_emulator.Pilot.join
    invite = household_emulator.Pilot.invite

    def sync(self, who, **kwargs):
        person = self.user(who)
        return learning.handle(self.db, person, dict(account=person.uid, **kwargs))

    def test_results(self):
        stamp = int(time.time()*1000)
        event = dict(skill="air", type="result", answers=[True, False, True, True, True],
                     step=4, supplies=[], checks=[1], at=stamp, id="test", version=1)
        for e in [dict(event, checks=[]), dict(event, answers=[False]*5), dict(event, version=0)]:
            self.assertRaises(HttpsError, self.sync, "owner", changes=[e])
        new = dict(event, id="new", type="position", step=2, answers=[])
        old = dict(new, id="old", step=1, at=stamp-1)
        self.sync("owner", changes=[event,new])
        self.sync("owner", changes=[event,old])
        self.assertCountEqual(self.sync("owner")["entries"],[event,new])
        self.assertEqual(self.sync("alex")["entries"],[])

    def test_repair_results(self):
        for skill in ("patch", "studs", "door", "knob", "caulk", "drain", "faucet", "toilet"):
            result = dict(skill=skill, type="result", answers=[True, False, True, True, True],
                          step=7, supplies=[0], checks=[1, 4], at=int(time.time()*1000), id=skill, version=1)
            for gates in ([], [1], [4]):
                self.assertRaises(HttpsError, self.sync, "owner", changes=[dict(result, checks=gates)])
            self.assertRaises(HttpsError, self.sync, "owner", changes=[dict(result, answers=[False]+[True]*4)])
            self.sync("owner", changes=[result, result])
        self.assertEqual(len(self.sync("owner")["entries"]), 8)
        self.assertEqual(self.sync("alex")["entries"], [])

    def test_offers(self):
        for name in ["alex","jo","pat"]:
            self.join(name)
        self.call("owner","create",id="task",kind="Task",title="Repaint a room")
        event = dict(skill="repaint", id="job", at=int(time.time()*1000), version=1,
                     type="practice", source="shared",date="2026-04-24")
        invite = dict(home=self.home, item="task",kind="work",event=event,
                      targets=[self.user(k).uid for k in ["alex","jo","pat"]])
        self.assertRaises(HttpsError,self.sync,"owner",invite=invite)
        self.call("owner","complete",id="task",version=1)
        self.assertRaises(HttpsError,self.sync,"owner",invite=dict(invite,targets=["stranger"]))
        self.sync("owner",invite=invite)
        for name in ["alex","jo","pat"]:
            data=self.sync(name)
            self.assertEqual(data["entries"],[])
            self.assertEqual(len(data["offers"]),1)
        self.call("owner","remove",target=self.user("pat").uid)
        self.assertEqual(self.sync("pat",reply=dict(id="job",accept=True))["entries"],[])
        self.sync("alex",reply=dict(id="job",accept=True))
        self.sync("jo",reply=dict(id="job",accept=False))
        self.sync("owner",invite=dict(invite,targets=invite["targets"][:2]))
        self.assertEqual(self.sync("jo"),dict(offers=[],entries=[]))
        self.assertEqual(self.sync("alex"),dict(offers=[],entries=[event]))
        self.assertEqual(self.sync("owner")["entries"],[])


if __name__=="__main__":
    unittest.main()
