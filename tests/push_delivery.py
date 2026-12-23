"""Opt-in external Web Push test. Synthetic account, temporary Firefox and local Firestore only."""

import os, sys, threading, http.server, json
from uuid import uuid4
from pathlib import Path
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright
from google.cloud.firestore import Client
from google.auth.credentials import AnonymousCredentials

if os.getenv("HOMER_TEST_PUSH") != "1" or not os.environ.get("FIRESTORE_EMULATOR_HOST", "").startswith(
    "127.0.0.1:"
):
    raise SystemExit("Requires HOMER_TEST_PUSH=1 and loopback Firestore emulator.")
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "functions"))
from reminders import configure, dispatch

os.chdir(root / "public")


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path.startswith("/vendor/firebase-"):
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript")
            self.end_headers()
        else:
            super().do_GET()


http.server.ThreadingHTTPServer.request_queue_size = 64
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
db = Client(project="demo-push" + uuid4().hex[:8], credentials=AnonymousCredentials())
now = datetime.now(timezone.utc)
record = {
    "property": "Fixture",
    "selected": ["schedule"],
    "rows": {"schedule": [["Test", "", "", "", "", str(now.date())]]},
    "domain": {"version": 2, "objects": [], "instances": []},
}


def bridge(name, data):
    if name == "sync_record":
        return {"record": record, "revision": 1}
    if name == "household":
        return {"homes": [], "offers": []}
    assert name == "reminder_device"
    return configure(db, "fixture", data)


with sync_playwright() as pw:
    browser = pw.firefox.launch(
        firefox_user_prefs={
            "dom.push.enabled": True,
            "dom.push.connection.enabled": True,
            "dom.push.serverURL": "wss://push.services.mozilla.com/",
        }
    )
    page = browser.new_page(
        permissions=["notifications"], viewport={"width": 375, "height": 720}, timezone_id="UTC"
    )
    page.set_default_timeout(35000)
    page.on("pageerror", lambda e: print("error", e.name))
    page.expose_function("invoke", bridge)
    page.add_init_script("""const fake={uid:'fixture',emailVerified:true};
    window.firebase={initializeApp(){},auth:()=>({currentUser:fake,useEmulator(){},onAuthStateChanged:f=>f(fake)}),
    functions:()=>({useEmulator(){},httpsCallable:name=>async data=>({data:await invoke(name,data)})})};""")

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    try:
        page.goto("http://127.0.0.1:" + str(server.server_port) + "/")
        page.wait_for_function("!!navigator.serviceWorker.controller")
        page.locator("#settings").click()
        page.locator("#alert-settings").click()
        page.get_by_label("Daily summary hour").select_option(str(now.hour))
        page.get_by_label("Quiet hours start").select_option("0")
        page.get_by_label("Quiet hours end").select_option("0")
        click("Enable notifications")
        page.get_by_text("Notifications on ·", exact=False).wait_for()
        print("enrolled")
        click("Test cloud delivery")
        page.get_by_text("Cloud test received on this device.", exact=True).wait_for()
        print("cloud delivery confirmed")
        if os.getenv("HOMER_REVIEW"):
            page.screenshot(path=Path(os.environ["HOMER_REVIEW"]) / "push.png")
        click("Test cloud delivery")
        page.get_by_text("Wait a minute", exact=False).wait_for()
        db.collection("homeRecords").document("fixture").set({"json": json.dumps(record)})
        dispatch(db, now)
        page.wait_for_function(
            "async()=> (await (await navigator.serviceWorker.ready).getNotifications()).some(n=>n.body==='1 due today')"
        )
        print("scheduled push received")
        click("Turn off notifications")
        page.get_by_text("Off on this device", exact=True).wait_for()
        assert not list(db.collection("reminderDevices").stream())
        print("unsubscribed")
    except Exception:
        print(page.locator("body").inner_text()[-500:])
        raise
    finally:
        page.evaluate(
            "async()=>{const r=await navigator.serviceWorker.getRegistration();if(!r)return;for(const n of await r.getNotifications())n.close();await (await r.pushManager.getSubscription())?.unsubscribe()}"
        )
        browser.close()
