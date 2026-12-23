"""Chromium against real household transactions with synthetic sign-in and a local callable bridge."""

import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright
from household_emulator import Pilot

assert os.getenv("FIRESTORE_EMULATOR_HOST", "").startswith("127.0.0.1:")
os.chdir(Path(__file__).resolve().parents[1] / "public")


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


http.server.ThreadingHTTPServer.request_queue_size = 64
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    for width in (320, 375, 1280):
        pilot = Pilot()
        pilot.setUp()
        pilot.join("alex")
        pilot.join("pat", "editor")
        pilot.record.update(
            domain=dict(version=2, objects=[], instances=[]), inventory=dict(paints=[], links={})
        )
        pilot.sync("pat", record=pilot.record, revision=1)
        errors = []
        page = browser.new_page(
            viewport=dict(width=width, height=780),
            service_workers="block",
            color_scheme="dark" if width == 320 else "light",
        )
        page.set_default_timeout(10000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route(
            "**/vendor/firebase-*.js",
            lambda route: route.fulfill(body="", content_type="application/javascript"),
        )
        page.expose_function(
            "invoke", lambda data: pilot.call("owner", **{k: v for k, v in data.items() if k != "home"})
        )
        page.add_init_script("""
          const fakeUser={uid:'%s',emailVerified:true};
          window.firebase={initializeApp(){},auth:()=>({currentUser:fakeUser,useEmulator(){},onAuthStateChanged:f=>f(fakeUser)}),
            functions:()=>({useEmulator(){},httpsCallable:name=>async data=>({data:name==='household'?await invoke(data):{record:null,revision:0}})})};
        """ % pilot.user("owner").uid)
        page.goto("http://127.0.0.1:" + str(server.server_port) + "/")

        assert not errors, errors

        def click(name):
            page.get_by_role("button", name=name, exact=True).first.click()

        def fit():
            assert page.locator("#sheet").evaluate("e=>e.scrollWidth<=e.clientWidth+1"), width

        def open_home():
            page.locator("#household-shortcut").click()
            click("Oak Street · Owner")

        def upload(label):
            page.get_by_label(label, exact=True).set_input_files(str(Path("icon-192.png").resolve()))
            page.get_by_text("Ready to upload when you save.").wait_for()

        def inspect_image():
            page.locator(".hh-image-frame img").wait_for()
            assert page.locator(".hh-image-frame img").evaluate(
                "img=>img.decode().then(()=>img.naturalWidth>0)"
            )
            click("Zoom in")
            fit()
            click("Fit to width")
            assert not page.evaluate("JSON.stringify(localStorage).includes('image/jpeg;base64,')")

        for selector in ("#chores-link", "#household-shortcut"):
            bounds = page.locator(selector).bounding_box()
            assert (
                bounds and 0 <= bounds["x"] and bounds["x"] + bounds["width"] <= width and bounds["y"] < 240
            )
        page.locator("#chores-link").click()
        page.get_by_role("button", name="New chore").wait_for()
        fit()
        page.keyboard.press("Escape")
        open_home()
        click("Report a problem")
        page.get_by_label("What needs attention?").fill("Leak photo")
        upload("Photo (optional)")
        click("Send request")
        page.locator(".hh-item").filter(has_text="Leak photo").click()
        page.get_by_text("Photos (1)", exact=True).click()
        click("View photo 1")
        inspect_image()
        page.once("dialog", lambda d: d.accept())
        click("Delete photo")
        page.get_by_text("Photos (0)", exact=True).wait_for()
        click("Back to work")
        click("Projects")
        click("New project")
        page.get_by_label("Project name").fill("Oven replacement")
        click("Save project")
        page.get_by_role("combobox", name="Project status").select_option("Closed")
        click("Save status")
        click("Add room record")
        page.get_by_label("Appliance or equipment").fill("Oven")
        page.get_by_label("Full model number").fill("Oven-42")
        page.get_by_label("Warranty ends").fill("2030-01-01")
        fit()
        page.once("dialog", lambda d: d.accept())
        click("Confirm closeout")
        page.get_by_text("1 room record saved at closeout.").wait_for()
        assert pilot.sync("owner")["record"]["rows"]["equipment"][0][2] == "Oven-42"
        click("Projects")
        click("New project")
        page.get_by_label("Project name").fill("Kitchen cabinets")
        page.get_by_label("Budget (USD)").fill("2000")
        click("Save project")
        page.get_by_text("$2,000.00 available").wait_for()
        click("New order")
        page.get_by_label("Vendor").fill("Cabinet installer")
        page.get_by_label("Amount (USD)").fill("720")
        page.get_by_label("Already paid (USD)").fill("400")
        upload("Receipt image (optional)")
        click("New order")
        page.get_by_text("$1,280.00 available").wait_for()
        page.get_by_text("$400.00 paid · $0.00 refunded · $320.00 outstanding").wait_for()
        fit()
        page.get_by_text("Receipts (1)", exact=True).click()
        click("View receipt 1")
        inspect_image()
        click("Back")
        page.get_by_text("Receipts (1)", exact=True).click()
        upload("Receipt image")
        click("Add receipt")
        page.get_by_text("Receipts (2)", exact=True).wait_for()
        fit()
        click("Add project task")
        page.get_by_label("Task", exact=True).fill("Inspect cabinet")
        click("Save task")
        page.get_by_text("0 of 1 done", exact=False).wait_for()
        click("Projects")
        click("Back to work")
        page.locator(".hh-item").filter(has_text="Inspect cabinet").first.click()
        click("Private notes")
        page.get_by_label("Private note", exact=True).fill("Quote pending")
        click("Save private note")
        page.get_by_text("Quote pending", exact=True).wait_for()
        click("Back to request")
        click("Back to work")
        click("Recurring chores")
        click("New chore")
        if width == 320:
            page.add_style_tag(content="html{font-size:125%}")
        page.get_by_placeholder("Take the bins out").fill("Bins")
        page.get_by_label("Home time zone").fill("UTC")
        from datetime import datetime, timezone

        page.get_by_label("First due date").fill(str(datetime.now(timezone.utc).date()))
        page.get_by_role("combobox", name="Assignment").select_option("rotate")
        click("Add · alex")
        fit()
        click("Preview next 3")
        page.get_by_text("Next three turns").wait_for()
        fit()
        assert page.locator("#picker .hh-card p").all_inner_texts() == ["owner", "alex", "owner"]
        click("Save schedule")
        page.get_by_text("Schedule saved.").wait_for()
        click("Back to work")
        fit()
        page.reload()
        page.locator("#my-day button").first.wait_for()
        page.locator("#reminders").click()
        page.locator("#picker button").first.click()
        click("Done")
        page.get_by_text("Saved.", exact=True).wait_for()
        page.get_by_role("combobox", name="Show").select_option("closed")
        page.locator(".hh-item").first.click()
        click("Undo completion")
        page.get_by_text("Saved.", exact=True).wait_for()
        page.locator(".hh-item").first.click()
        page.context.set_offline(True)
        click("Done")
        page.get_by_text("Pending completion", exact=True).wait_for()
        queued = page.evaluate(
            "Object.entries(localStorage).filter(([k])=>k.startsWith('homer.chore.done.'))"
        )
        assert len(queued) == 1 and "Bins" not in str(queued)
        page.context.set_offline(False)
        page.get_by_text("1 confirmed", exact=True).wait_for()
        assert not errors, errors
        print(width, "passed")
        page.close()
    browser.close()
