"""Three synthetic browser profiles on one demo Firestore household. No outbound services."""

import os
import http.server
from pathlib import Path
import threading
from datetime import datetime, timezone, timedelta
from playwright.sync_api import sync_playwright
from household_emulator import Pilot, HttpsError

assert os.environ["FIRESTORE_EMULATOR_HOST"].startswith("127.0.0.1:")
root = Path(__file__).resolve().parents[1]
proof = os.getenv("HOMER_REVIEW")
os.chdir(root / "public")


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


http.server.ThreadingHTTPServer.request_queue_size = 64
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
pilot = Pilot()
pilot.setUp()
pilot.join("pat", "editor")
pilot.join("alex")
pilot.record.update(
    property="Oak Street",
    domain=dict(version=2, objects=[], instances=[]),
    inventory=dict(paints=[], links={}),
)
today = datetime.now(timezone.utc).date()
pilot.record["rows"]["schedule"] = [
    ["Check furnace filter", "", "", "", "", str(today - timedelta(days=2))]
]
pilot.record["domain"]["objects"].append(
    dict(id="oven", key="equipment", fields=["Oven", "Acme", "A-42", "", "", "", "", ""], rules=[])
)
pilot.record["domain"]["instances"].append(
    dict(
        id="one",
        objectId="oven",
        roomId="r1",
        area="",
        fields=["", "", "", "PRIVATE-SERIAL", "2026-01-04", "2031-01-04", "", ""],
        schedules=[],
        logs=[],
    )
)
pilot.record["rows"]["equipment"] = [
    ["Oven", "Acme", "A-42", "PRIVATE-SERIAL", "2026-01-04", "2031-01-04", "", ""]
]
pilot.record["inventory"]["links"]["equipment"] = [dict(room=0, paint=None, area="")]
pilot.sync("pat", record=pilot.record, revision=1)
errors = []


def click(page, name):
    page.get_by_role("button", name=name, exact=True).first.click()


def open_board(page, role):
    page.locator("#household-shortcut").click()
    click(page, "Oak Street · " + role)
    page.get_by_role("button", name="Report a problem").wait_for()


def close(page):
    page.locator("#dismiss").click()
    page.locator("#sheet").wait_for(state="hidden")


def snap(page, name):
    if proof:
        page.screenshot(path=Path(proof) / (name + ".png"), animations="disabled")


def bridge(actor, service, data):
    try:
        if service == "sync_record":
            if "homeId" in data:
                assert data.pop("homeId") == pilot.home
                return dict(data=pilot.sync(actor, **data))
            return dict(
                data=pilot.sync(actor, **data) if actor == "owner" else dict(record=None, revision=0)
            )
        if service != "household":
            raise AssertionError(service)
        return dict(data=pilot.call(actor, **{k: v for k, v in data.items() if k != "home"}))
    except HttpsError as e:
        return dict(error=e.message, code="functions/" + e.code.value)


def profile(browser, name, width):
    p = browser.new_page(
        is_mobile=width < 600,
        has_touch=width < 600,
        viewport={"width": width, "height": 740},
        service_workers="block",
        timezone_id="UTC",
    )
    p.set_default_timeout(25000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route("**/vendor/firebase-*.js", lambda r: r.fulfill(body="", content_type="application/javascript"))
    p.expose_function("invoke", lambda service, data: bridge(name, service, data))
    p.add_init_script("""const user={uid:'%s',emailVerified:true};
    window.firebase={initializeApp(){},auth:()=>({currentUser:user,useEmulator(){},onAuthStateChanged:f=>f(user)}),
    functions:()=>({useEmulator(){},httpsCallable:name=>async data=>{
      const r=await invoke(name,data);
      if(r.error)throw Object.assign(Error(r.error),{code:r.code});
      return r;
    }})};""" % pilot.user(name).uid)
    p.goto("http://127.0.0.1:" + str(server.server_port) + "/")
    return p


with sync_playwright() as pw:
    browser = (
        pw.webkit.launch()
        if os.getenv("HOMER_WEBKIT")
        else pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    )
    owner = profile(browser, "owner", 375)
    editor = profile(browser, "pat", 1280)
    member = profile(browser, "alex", 320)
    pilot.call("owner", "create", kind="Task", id="screen", title="Fix window screen", due=str(today))
    pilot.call(
        "owner",
        "create",
        kind="Task",
        id="light",
        title="Check porch light",
        due=str(today),
        assigned=pilot.user("pat").uid,
    )
    scope = owner.locator(".agenda-scope")
    scope.get_by_text("Household", exact=True).tap()
    owner.locator("#my-day").get_by_text("Check porch light", exact=True).wait_for()
    assert owner.locator("#my-day").get_by_text("Fix window screen", exact=True).is_visible()
    assert not member.locator(".agenda-scope").count()
    scope.get_by_text("Unassigned", exact=True).tap()
    owner.locator("#my-day h3").get_by_text("Unassigned", exact=True).wait_for()
    assert not owner.locator("#my-day").get_by_text("Check porch light", exact=True).count()
    assert owner.locator("#my-day").get_by_text("Fix window screen", exact=True).is_visible()
    scope.get_by_text("Mine", exact=True).tap()
    assert not owner.locator("#my-day").get_by_text("Fix window screen", exact=True).count()
    for width, height, zoom in [(320, 568, 120), (390, 844, 100), (740, 320, 100), (375, 740, 100)]:
        owner.set_viewport_size(dict(width=width, height=height))
        owner.evaluate("z=>document.documentElement.style.fontSize=z+'%'", zoom)
        assert owner.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
        assert scope.evaluate("g=>Array.from(g.children).every(b=>b.offsetHeight>=46 && b.offsetWidth>=46)")
        snap(owner, "overview-" + str(width))
    owner.get_by_role("link", name="Rooms", exact=True).click()
    owner.get_by_role("button", name="Kitchen", exact=False).first.click()
    click(owner, "Room handoff PDF")
    assert not owner.get_by_role("checkbox", name="Serial number", exact=False).is_checked()
    click(owner, "Preview PDF")
    assert "PRIVATE-SERIAL" not in owner.locator("#picker").text_content()
    with owner.expect_download() as pdf:
        click(owner, "Download PDF")
    assert pdf.value.path().read_bytes().startswith(b"%PDF-1.4")
    if proof:
        pdf.value.save_as(Path(proof) / "room-sample.pdf")
    close(owner)
    owner.get_by_role("link", name="Overview", exact=True).click()
    owner.get_by_role("button", name="Supplies").first.click()
    click(owner, "Add supply")
    owner.get_by_label("Supply name").fill("Vent filters")
    owner.get_by_label("Minimum").fill("3")
    owner.get_by_label("Share low stock").check()
    click(owner, "Save supply")
    close(owner)
    owner.wait_for_function("() => !session.pending && state.supplies?.length === 1")
    open_board(member, "Member")
    click(member, "Shopping list")
    click(member, "Claim item")
    click(member, "Receive")
    member.get_by_text("No shared supplies are below minimum.").wait_for()
    assert pilot.sync("owner")["record"]["supplies"][0]["stock"] == 3000
    click(member, "Back to work")
    assert not member.get_by_role("button", name="Projects", exact=True).count()
    click(member, "Report a problem")
    member.set_viewport_size({"width": 320, "height": 365})
    member.get_by_label("What needs attention?").fill("Loose tap")
    assert member.locator("#sheet").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    assert member.locator("#sheet select:visible").evaluate_all(
        "els=>els.length>0 && els.every(el=>el.offsetHeight>=46)"
    )
    snap(member, "short-form")
    member.set_viewport_size({"width": 320, "height": 740})
    member.get_by_role("combobox", name="Location").select_option("r1")
    click(member, "Send request")
    member.get_by_text("Request received.").wait_for()
    close(member)
    open_board(editor, "Editor")
    editor.locator(".hh-item").filter(has_text="Loose tap").click()
    editor.get_by_role("combobox", name="Assign to").select_option(pilot.user("alex").uid)
    editor.get_by_label("Due or review date").fill(str(today))
    click(editor, "Save update")
    editor.get_by_text("Saved.", exact=True).wait_for()
    member.reload()
    member.locator("#my-day .agenda-item").filter(has_text="Loose tap").click()
    member.context.set_offline(True)
    click(member, "Start work")
    member.get_by_text("Pending start", exact=True).wait_for()
    queue = member.evaluate("Object.entries(localStorage).filter(([k])=>k.startsWith('homer.chore.done.'))")
    assert len(queue) == 1 and "Loose tap" not in str(queue)
    editor.evaluate("([k,v])=>localStorage.setItem(k,v)", queue[0])
    editor.evaluate("window.dispatchEvent(new Event('online'))")
    click(editor, "Refresh")
    editor.locator(".hh-item").filter(has_text="Loose tap").wait_for()
    assert editor.evaluate("k=>localStorage.getItem(k)", queue[0][0]) == queue[0][1]
    assert pilot.call("alex", "board")["items"][0]["status"] == "Assigned"
    member.context.set_offline(False)
    member.get_by_text("1 confirmed", exact=True).wait_for()
    close(member)
    member.locator("#my-day .agenda-item").filter(has_text="Loose tap").click()
    member.get_by_text("Started work", exact=True).wait_for()
    member.get_by_label("How was it resolved?").fill("Replaced washer")
    click(member, "Mark complete")
    member.get_by_text("Saved.", exact=True).wait_for()
    click(editor, "Refresh")
    editor.get_by_role("combobox", name="Show").select_option("closed")
    editor.locator(".hh-item").filter(has_text="Loose tap").wait_for()
    close(editor)
    close(member)
    click(owner, "View week")
    click(owner, "Add appointment")
    owner.get_by_label("Appointment", exact=True).fill("Plumber visit")
    owner.get_by_label("Time", exact=True).fill("15:30")
    click(owner, "Save appointment")
    visit = owner.locator(".hh-item").filter(has_text="Plumber visit")
    visit.wait_for()
    snap(owner, "week")
    visit.click()
    with owner.expect_download() as download:
        click(owner, "Download calendar file")
    ics = download.value.path().read_text()
    assert "SUMMARY:Plumber visit" in ics and "T153000Z" in ics and "RRULE" not in ics
    close(owner)
    pilot.call("owner", "schedule", **pilot.schedule_args())
    member.reload()
    member.locator("#my-day .agenda-item").filter(has_text="Bins").first.click()
    member.context.set_offline(True)
    click(member, "Done")
    member.get_by_text("Pending completion", exact=True).wait_for()
    pilot.call("owner", "remove", target=pilot.user("alex").uid)
    member.context.set_offline(False)
    member.locator("#chore-sync").filter(has_text="failed").wait_for()
    assert not member.locator("#my-day").get_by_text("Bins").count()
    assert not member.evaluate("Object.keys(localStorage).some(k=>k.startsWith('homer.chore.done.'))")
    assert not any(
        i["status"] == "Resolved" for i in pilot.call("owner", "board")["items"] if i.get("series")
    )
    # Reopen a shared edit after losing connectivity and closing the page.
    editor.evaluate("home=>sessionStorage.setItem(editorKey(uid),home)", pilot.home)
    editor.reload()
    editor.wait_for_function("typeof draftKey!=='undefined' && !!draftKey && !running")
    editor.context.set_offline(True)
    editor.evaluate("state.property='Private local draft'; changed(true)")
    editor.wait_for_function("draftSafe")
    saved = editor.evaluate("Object.entries(localStorage).filter(([k])=>k.startsWith('homer.draft.'))")
    assert (
        len(saved) == 1 and "Private local draft" not in str(saved) and "PRIVATE-SERIAL" not in str(saved)
    )
    editor.evaluate("clearTimeout(timer);callSync=null")
    editor.context.set_offline(False)
    current = pilot.sync("owner")
    pilot.sync(
        "owner",
        record=dict(current["record"], property="Concurrent change"),
        revision=current["revision"],
        suppliesVersion=1,
        schemaVersion=2,
    )
    editor.reload()
    editor.locator("#drafts").wait_for()
    editor.get_by_role("button", name="Review draft", exact=False).click()
    editor.locator("#conflict").wait_for()
    editor.locator("#conflict small").filter(has_text="Home name").wait_for()
    assert editor.evaluate("state.property") == "Private local draft"
    snap(editor, "draft-review")
    assert pilot.sync("owner")["record"]["property"] != "Private local draft"
    editor.once("dialog", lambda dlg: dlg.accept())
    editor.locator("#push").click()
    editor.wait_for_function("!session.pending && !running")
    assert pilot.sync("owner")["record"]["property"] == "Private local draft"
    assert not editor.evaluate("storedDrafts().length")
    editor.context.set_offline(True)
    editor.evaluate("state.property='Remove me';changed(true)")
    editor.wait_for_function("draftSafe")
    pilot.call("owner", "role", target=pilot.user("pat").uid, role="member")
    editor.context.set_offline(False)
    editor.wait_for_function(
        "typeof authReady!=='undefined' && authReady && !sharedEditor && !Object.keys(localStorage).some(k=>k.startsWith('homer.draft.'))"
    )
    assert pilot.sync("owner")["record"]["property"] == "Private local draft"
    assert not errors, errors
    print("Three profiles, assignments, calendar, export and revoked offline completion passed")
    browser.close()
