"""Backend logic tests without Firebase credentials or network access."""
import copy
import json
import pathlib
import sys
import types
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "functions"))

class Conflict(Exception): pass
class FailedPrecondition(Exception): pass
sys.modules['google.api_core.exceptions'] = types.SimpleNamespace(
    AlreadyExists=Conflict, Conflict=Conflict, FailedPrecondition=FailedPrecondition)
STORE = {}
class Ref:
    def __init__(self, uid): self.uid = uid
    def get(self, transaction=None, **kwargs):
        value = copy.deepcopy(STORE.get(self.uid))
        return types.SimpleNamespace(to_dict=lambda: value, exists=value is not None, update_time=value)
    def create(self, data, **kwargs):
        if self.uid in STORE: raise Conflict()
        STORE[self.uid] = data
    def update(self, data, option, **kwargs):
        if option != STORE.get(self.uid): raise FailedPrecondition()
        STORE[self.uid] = data
class DB:
    def write_option(self, last_update_time): return last_update_time
    def collection(self, name):
        assert name in ("homeRecords","scanUsage")
        return types.SimpleNamespace(document=Ref)
    def transaction(self):
        return types.SimpleNamespace(set=lambda ref, data: STORE.__setitem__(ref.uid, data))
class HttpsError(Exception):
    def __init__(self, code, message):
        self.code = code
        super().__init__(message)

firestore = types.SimpleNamespace(client=DB, transactional=lambda fn: fn, SERVER_TIMESTAMP=None)
sys.modules["firebase_admin"] = types.SimpleNamespace(firestore=firestore, initialize_app=lambda: None)
codes = types.SimpleNamespace(UNAVAILABLE="unavailable", UNAUTHENTICATED="unauthenticated", INVALID_ARGUMENT="invalid-argument",
                              RESOURCE_EXHAUSTED="resource-exhausted", FAILED_PRECONDITION="failed-precondition")
sys.modules["firebase_functions"] = types.SimpleNamespace(https_fn=types.SimpleNamespace(
    on_call=lambda: lambda fn: fn, CallableRequest=object, HttpsError=HttpsError, FunctionsErrorCode=codes))
sys.modules["firebase_functions.options"] = types.SimpleNamespace(set_global_options=lambda **kw: None)
sys.modules["firebase_functions"].scheduler_fn=types.SimpleNamespace(on_schedule=lambda **kw:lambda fn:fn,ScheduledEvent=object)
import main
from domain import valid_domain, due

def sample():
    rule = {"id":"rule","title":"Filter","intervalMonths":6,"source":"","notes":""}
    object_ = {"id":"washer","key":"equipment","fields":["Washer","LG","123","","","","",""],"rules":[rule]}
    schedule = {"id":"schedule","ruleId":"rule","anchorDate":"2024-08-31","lastCompleted":"",
                "firstDue":"","nextDue":"2025-02-28"}
    instance = {"id":"instance","objectId":"washer","roomId":"room","area":"",
                "fields":["","","","Serial","2024-08-31","","",""],"schedules":[schedule],"logs":[]}
    return {"property":"Home","selected":["equipment","schedule"],
            "home":{"floors":1,"basement":False,"rooms":[{"id":"room","type":"Laundry room","name":"Laundry","floor":"1","direction":""}]},
            "rows":{"equipment":[["Washer","LG","123","Serial","2024-08-31","","",""]]},
            "inventory":{"paints":[],"links":{"equipment":[{"room":0,"paint":None,"area":""}]}},
            "domain":{"version":2,"objects":[object_],"instances":[instance]}}

def request(uid,payload):
    return types.SimpleNamespace(auth=types.SimpleNamespace(uid=uid) if uid else None,data=payload)

def planned_home():
    record = sample()
    record["home"]["floors"] = 2
    lower = {"rooms":{"1":"room"}, "runs":[[0,y,6,1] for y in range(6)],
             "cuts":{"0,0":[-1,-1]}, "openings":[["h",0,2,"Window","Garden"]],
             "stairs":[{"id":"stairs","x":3,"y":2,"room":1,"rise":1,"heading":0}],
             "pins":[{"id":"pin","x":2.4,"y":1.7,"room":1,"instanceId":"instance"},
                     {"id":"custom","x":1,"y":1,"room":1,"title":"Valve","notes":""}]}
    upper = copy.deepcopy(lower)
    upper.update(pins=[], rooms={"1":None}, openings=[])
    upper["stairs"][0].update(heading=2,rise=-1)
    record["floorPlan"] = {"version":1,"floors":{"0":lower,"1":upper}}
    return record


class TestFloorPlan(unittest.TestCase):
    def setUp(self):
        STORE.clear()

    def test_precision_roundtrip_and_old_client_protection(self):
        record = planned_home()
        floor = record["floorPlan"]["floors"]["0"]
        dim = {"width": 10, "depth": 3.25, "shape": "42", "unit": "m"}
        floor["precision"] = {"1": dim}
        main.sync_record(request("owner", {"revision": 0, "record": record, "schemaVersion": 2,
                                           "planVersion": 1, "precisionVersion": 1}))
        with self.assertRaises(HttpsError) as exc:
            main.sync_record(request("owner", {"revision": 1, "record": planned_home(),
                                               "schemaVersion": 2, "planVersion": 1}))
        self.assertEqual(exc.exception.code, "failed-precondition")
        self.assertEqual(main.sync_record(request("owner", {}))["record"], record)
        for bad in (None, {}, {"2": dim}, {"1": dict(dim, width=True)}, {"1": dict(dim, depth=-1)},
                    {"1": dict(dim, shape="bad")}, {"1": dict(dim, unit="in")}):
            floor["precision"] = bad
            self.assertFalse(main.valid_record(record))

    def test_routes_sync_and_guard_older_clients(self):
        record = planned_home()
        legs = [{"level":1,"points":[[2,2],[3,2]],"stair":["stairs",3,2,2]},
                {"level":0,"points":[[3,4],[2,4],[2,3],[2,2],[2,1],[2,0]],"exit":["h",0,2,"Window"]}]
        record["floorPlan"]["routes"] = [{"name":"Bedroom","meeting":"Oak","legs":legs}]
        self.assertTrue(main.valid_record(record))
        main.sync_record(request("owner",{"revision":0,"record":record,"schemaVersion":2,"planVersion":1,"routeVersion":1}))
        with self.assertRaises(HttpsError) as exc:
            main.sync_record(request("owner",{"revision":1,"record":planned_home(),"schemaVersion":2,"planVersion":1}))
        self.assertEqual(exc.exception.code,"failed-precondition")
        self.assertEqual(main.sync_record(request("owner",{}))["record"],record)
        legs[0]["points"][0]=[4,4]
        self.assertFalse(main.valid_record(record))

    def test_independent_layout_door_roles_and_multilevel_stairs(self):
        record = planned_home()
        record["home"]["floors"] = 3
        floors = record["floorPlan"]["floors"]
        floors["2"] = copy.deepcopy(floors["1"])
        floors["1"]["stairs"] = []
        floors["2"]["independent"] = True
        floors["0"]["stairs"][0]["rise"] = 2
        floors["2"]["stairs"][0]["rise"] = -2
        door = ["h",6,1,"Door","Porch","front"]
        floors["0"]["openings"].append(door)
        self.assertTrue(main.valid_record(record))
        payload = {"revision":0,"record":record,"schemaVersion":2,"planVersion":1,"routeVersion":1,"layoutVersion":1}
        main.sync_record(request("owner",payload))
        with self.assertRaises(HttpsError) as exc:
            main.sync_record(request("owner",{"revision":1,"record":planned_home(),"schemaVersion":2,"planVersion":1,"routeVersion":1}))
        self.assertEqual(exc.exception.code,"failed-precondition")
        floors["2"]["openings"].append(door.copy())
        self.assertFalse(main.valid_record(record))
        door[5] = "side"
        self.assertTrue(main.valid_record(record))
        door[3] = "Window"
        self.assertFalse(main.valid_record(record))
        door[3] = "Door"
        floors["2"]["stairs"][0]["rise"] = -1
        self.assertFalse(main.valid_record(record))

    def test_pair_and_legacy_write_guard(self):
        record = planned_home()
        self.assertTrue(main.valid_record(record))
        main.sync_record(request("owner",{"revision":0,"record":record,"schemaVersion":2,"planVersion":1}))
        for stale in (sample(),record):
            with self.assertRaises(HttpsError) as exc:
                main.sync_record(request("owner",{"revision":1,"record":stale,"schemaVersion":2}))
            self.assertEqual(exc.exception.code,"failed-precondition")
        self.assertEqual(main.sync_record(request("owner",{}))["record"],record)
        self.assertIsNone(main.sync_record(request("outsider",{}))["record"])

    def test_reject_bad_geometry_and_references(self):
        for mutate in [
                lambda f: f["1"].update(stairs=[]),
                lambda f: f["1"]["stairs"][0].update(x=2),
                lambda f: f["1"]["stairs"][0].update(heading=0),
                lambda f: f["1"]["rooms"].update({"1":"room"}),
                lambda f: f["0"]["pins"][0].update(instanceId="missing"),
                lambda f: f["0"]["pins"][0].update(x=-1),
                lambda f: f["0"]["pins"][0].update(x=float("nan")),
                lambda f: f["0"]["pins"][1].update(id="pin"),
                lambda f: f["0"]["cuts"].update({"3,3":[1,1]}),
                lambda f: f["0"]["openings"].append(["h",0,3,"Door"]),
                lambda f: f["0"]["runs"].append([0,0,1,1]),
                lambda f: f["0"]["runs"].append([0,1,9000,1]),
                lambda f: f["0"]["runs"].append([0,8,6,1]),
                lambda f: f["0"].update(domain={}),
                lambda f: f["0"].update(pins=None)]:
            record = planned_home()
            mutate(record["floorPlan"]["floors"])
            self.assertFalse(main.valid_record(record))

    def test_quota_preserves_last_good_record(self):
        record = planned_home()
        main.sync_record(request("owner",{"revision":0,"record":record,"schemaVersion":2,"planVersion":1}))
        large = dict(record,property="x"*800000)
        with self.assertRaises(HttpsError) as exc:
            main.sync_record(request("owner",{"revision":1,"record":large,"schemaVersion":2,"planVersion":1}))
        self.assertEqual(exc.exception.code,"resource-exhausted")
        self.assertEqual(main.sync_record(request("owner",{}))["record"],record)


class TestBackend(unittest.TestCase):
    def setUp(self): STORE.clear()

    def test_normalized_record_and_bad_references(self):
        record=sample()
        self.assertTrue(main.valid_record(record))
        record["domain"]["instances"][0]["roomId"]="no-room"
        self.assertFalse(main.valid_record(record))

    def test_mismatched_projection_rejected(self):
        record=sample()
        record["rows"]["equipment"][0][2]="Untracked edit"
        self.assertFalse(main.valid_record(record))

    def test_incorrect_due_date_rejected(self):
        record=sample()
        record["domain"]["instances"][0]["schedules"][0]["nextDue"]="2025-02-27"
        self.assertFalse(valid_domain(record))

    def test_safety_sync(self):
        record=sample()
        record["safety"]={"plan":["3"]+[""]*8,"stock":[["Home","Water (US gal)","4.5","Garage","2027-03-02",""]],
                          "gear":[["Smoke alarm","","Hall","Test","2027-01-01","1","",""]]}
        main.sync_record(request("owner",{"record":record,"revision":0,"schemaVersion":2,"safetyVersion":1}))
        self.assertEqual(main.sync_record(request("owner",{}))["record"],record)
        with self.assertRaises(HttpsError):
            main.sync_record(request("owner",{"record":sample(),"revision":1,"schemaVersion":2}))
        record["safety"]["stock"][0][4]="2027-02-29"
        self.assertFalse(main.valid_record(record))

    def test_account_isolation_and_revision_conflicts(self):
        record=sample()
        self.assertEqual(main.sync_record(request("owner",{"record":record,"schemaVersion":2,"revision":0})),{"revision":1})
        self.assertEqual(main.sync_record(request("owner",{}))["record"],record)
        self.assertIsNone(main.sync_record(request("different",{"uid":"owner"}))["record"])
        other=copy.deepcopy(record)
        other["property"]="Other user's home"
        main.sync_record(request("different",{"record":other,"revision":0,"schemaVersion":2,"uid":"owner"}))
        self.assertEqual(main.sync_record(request("owner",{}))["record"],record)
        self.assertEqual(main.sync_record(request("different",{}))["record"],other)
        self.assertTrue(main.sync_record(request("owner",{"record":other,"revision":0,"schemaVersion":2}))["conflict"])
        self.assertEqual(main.sync_record(request("owner",{}))["record"],record)

    def test_unauthenticated_and_stale_clients_rejected(self):
        with self.assertRaises(HttpsError) as err: main.sync_record(request(None,{}))
        self.assertEqual(err.exception.code,"unauthenticated")
        record=sample()
        main.sync_record(request("owner",{"record":record,"revision":0,"schemaVersion":2}))
        with self.assertRaises(HttpsError) as err: main.sync_record(request("owner",{"record":record,"revision":1}))
        self.assertEqual(err.exception.code,"failed-precondition")
        legacy=copy.deepcopy(record); legacy.pop("domain")
        with self.assertRaises(HttpsError): main.sync_record(request("owner",{"record":legacy,"revision":1,"schemaVersion":2}))
        self.assertEqual(json.loads(STORE["owner"]["json"]),record)


class TestScan(unittest.TestCase):
    def setUp(self):
        import base64
        STORE.clear()
        self.req = types.SimpleNamespace(auth=types.SimpleNamespace(uid='test', token={}),
            data={'photo':base64.b64encode(b'\xff\xd8\xff'+b'x'*30+b'\xff\xd9').decode()})

    def test_access(self):
        for auth in (None, types.SimpleNamespace(token={'firebase':{'sign_in_provider':'anonymous'}})):
            self.req.auth = auth
            with self.assertRaises(HttpsError) as error:
                main.scan_appliance(self.req)
            self.assertEqual(error.exception.code,'unauthenticated')
        self.assertFalse(STORE)

    def test_image_validation(self):
        for bad in (None,'not-an-image','A'*2800001):
            self.req.data['photo']=bad
            with self.assertRaises(HttpsError) as error:
                main.scan_appliance(self.req)
            self.assertEqual(error.exception.code,'invalid-argument')
        self.assertFalse(STORE)

    def test_quota(self):
        from unittest.mock import patch
        with patch('appliance.identify',return_value={'type':'Washer'}) as identify:
            for _ in range(20):
                self.assertEqual(main.scan_appliance(self.req)['type'],'Washer')
            with self.assertRaises(HttpsError) as error:
                main.scan_appliance(self.req)
            self.assertEqual(error.exception.code,'resource-exhausted')
            self.assertEqual(identify.call_count,20)
            self.assertEqual(set(next(iter(STORE.values()))),{'count','day'})

    def test_create_race_and_day_reset(self):
        from unittest.mock import patch
        def race(ref, data, **kwargs):
            STORE[ref.uid] = data
            raise Conflict()
        with patch.object(Ref,'create',race):
            self.assertTrue(main._reserve_scan('test'))
        usage = next(iter(STORE.values()))
        self.assertEqual(usage['count'],2)
        usage.update(day='2000-01-01', count=20)
        self.assertTrue(main._reserve_scan('test'))
        self.assertEqual(next(iter(STORE.values()))['count'],1)

    def test_last_slot_race(self):
        from unittest.mock import patch
        main._reserve_scan('test')
        usage = next(iter(STORE.values()))
        usage['count'] = 19
        update = Ref.update
        def race(ref, *args, **kwargs):
            usage['count'] = 20
            update(ref, *args, **kwargs)
        with patch.object(Ref,'update',race):
            self.assertFalse(main._reserve_scan('test'))
        self.assertEqual(usage['count'],20)

    def test_storage_failure_isolated(self):
        from unittest.mock import patch
        with patch.object(Ref,'get',side_effect=PermissionError('private')), patch('appliance.identify') as ai:
            with self.assertLogs(level='ERROR') as logs, self.assertRaises(HttpsError) as error:
                main.scan_appliance(self.req)
            self.assertEqual(error.exception.code,'unavailable')
            self.assertIn('stage=firestore_quota',logs.output[0])
            self.assertNotIn('private',logs.output[0])
            ai.assert_not_called()

    def test_response(self):
        from appliance import normalize
        tasks=[{'title':'Clean filter','months':3},{'title':'Clean FILTER','months':6},
               {'title':'Bad','months':True},{'title':'Negative','months':-1},{}]
        result=normalize({'type':'Dryer','brand':'<script>','model':'001A/2','serial':'unknown','tasks':tasks})
        self.assertEqual(result['tasks'],tasks[:1])
        self.assertEqual(result['model'],'001A/2')
        self.assertEqual(result['brand'],'')
        self.assertEqual(result['serial'],'')
        self.assertEqual(normalize({'tasks':tasks})['tasks'],[])
        with self.assertRaises(ValueError):
            normalize({'tasks':'bad'})

if __name__=="__main__": unittest.main()
