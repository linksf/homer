**Household pilot** — Start with [HOUSEHOLD.md](HOUSEHOLD.md) for installation, access rules and testing. The older design notes cover the personal record only.

# Homer

Homer turns the Omnificology Home Maintenance Record into an installable web app. Each account holds one property record. Signed-out edits use a separate local record. Creating a new email or Google account in that browser saves the guest home to the new account. Homer keeps the guest copy until Firebase confirms the upload and retries pending edits after reconnecting. Wait for **Synced with Firebase** before clearing device data or switching devices.

Signing into an existing account opens its own home and leaves the guest record on the device. For an existing empty account, open the profile after sync and choose **Save this device’s guest home to my account**. If there is already a home, use **Export HTML copy** and **Import HTML copy** only for an intentional replacement. Keep a backup of each home first. Legacy exports remain editable without Homer; normalized v2 exports are complete printable backups and must be imported into Homer for editing.

## Example home

Select **Explore example home** on the welcome page or beside **Take a tour** in Settings. The link `/?demo=1` opens the same demo. Tap **AR** to meet the family. Alex and Jordan handle shopping and maintenance. Maya and Leo share chores. The household runs in memory with three sample turns per schedule. Account changes, invitations, cloud sync, notifications, scans and uploads are disabled in the demo. **Exit demo** discards the session. Reopening starts with fresh example data.

Run `node tests/demo.cjs` with Playwright and Chrome against a local server at port 5313 or set ORIGIN. Set DEMO_SIGNED_IN=1 only for the local demo-homer emulator.

## Appliance scanning

Sign in online, open a room → Add record → Appliances & equipment (or edit an existing instance), then Take photo or Choose photo → Scan photo. The camera option may open a file picker on desktop. Frame one item; for precise identifiers use the rating plate. Confirm the editable type, manufacturer, model and serial. Unread fields keep their prior values. Check any proposed maintenance you want and adjust the number of months, then Save record. Cancel discards the draft. Changing type, brand or model clears the suggestions. No purchase dates, warranties, links or service contacts are guessed.

Intervals are AI estimates, not a manufacturer manual search. Verify them before accepting. Only whole-month reminders are proposed; per-use tasks are excluded. New rules use each linked appliance’s installation date or today's local date if unknown. Matching titles ignore case and extra spaces; other wording can produce similar tasks. Existing rules are not replaced. The editor asks before adding rules to other linked instances. Shared variants still inherit the original rules, so review inherited tasks when changing models.

**Setup before deployment:** Enable billing and the Vertex AI API in homer-3d045. Give the scan function runtime identity permission to invoke the model (e.g. Vertex AI User on this project). Use the Python environment below and deploy both functions and hosting. Default model: gemini-3.5-flash on the global Vertex endpoint. To change it set HOMER_SCAN_MODEL in functions/.env.homer-3d045 to an available image + structured-output model ID before deployment. No browser API key is needed for Vertex.

Homer sends a resized JPEG including any visible identifiers only after Scan photo. The function sends it to Vertex AI; Homer does not store the photo. Saved fields and rules use the existing private record sync. The server stores a UTC day and attempt count in scanUsage keyed by a hash of the account UID. Limit: 20 valid requests/day per non-anonymous account, including failed AI calls. This is not a global spending cap. Set project budgets/quotas before public use. The local emulator does not emulate Vertex AI; the automated tests mock it. For a live smoke test use a test account and a non-sensitive label, check OCR, select one reminder, save, verify sync and next due date on another device. After deployment reload the app online to update its cached shell.

## Using Homer

My day shows up to three priorities across personal and shared work. Open the bell for all reminders. Select one to edit it. Use **Add record** to choose a category, or open a room to preselect its location. **Edit home** changes the name and the sections shown on the overview and in print.

In a room’s name and location editor, **Save room** saves and closes the editor. **Save & Next** saves and opens the next room in list order, with its name selected. Enter in the name field initially saves normally; after using **Save & Next** it continues through the rooms. The last room saves normally. Cancel or navigating away ends the sequence.

Each record category has an **Object catalogue**. Choose an existing shared object in the room or category editor to create a new instance; edit its shared fields in that form to create a variant. Select **Edit shared details** in the catalogue to apply a change to all its instances. **Maintenance & logs** opens an instance’s history and schedules; use **Add shared rule** or edit rules in the catalogue to create or change maintenance schedules for all instances. **Edit / move instance** relocates an instance without changing its identity. The Maintenance calendar lists the resulting dates and completing a task creates an instance log and calculates its next due date.

Existing homes are migrated automatically on the device and saved with the next successful cloud synchronization. Standalone legacy maintenance and service records remain visible until the user chooses **Link to instance**; the app does not guess what appliance or surface a historical record referred to.

On phones, **More** opens the remaining categories. On desktop, use the sidebar. The person icon opens sign-in and account creation. Initials or the Google photo open account and sync controls after sign-in. The gear opens import, export, print and supported installation controls. On iPhone, use Safari’s Share menu and Add to Home Screen.

## Run locally

Install the Firebase CLI, a JDK supported by the Firestore emulator, and Python 3.14. From the project root run:

```sh
python3.14 -m venv functions/venv
functions/venv/bin/python -m pip install -r functions/requirements.txt
firebase emulators:start --project demo-homer --only auth,firestore,functions,hosting
```

Open the Hosting emulator URL (configured port 5002). Localhost and 127.0.0.1 use the demo project and local services. Create a test account, edit a record, and open another browser profile with the same account to verify sync. After opening the app online, reload offline and edit a field. Reconnect to sync it.

## Deploy

The configured target is `homer-3d045`. Confirm that this is the intended project, Cloud Functions billing is enabled, and the default Firestore database exists. The checked-in rules reserve all direct Firestore access for server-side services. They apply to the entire default database.

```sh
firebase login
# For upgrading an existing Homer project, deploy the callable first:
firebase deploy --project homer-3d045 --only functions
firebase deploy --project homer-3d045 --only hosting
```

For a brand-new project, also configure Auth and deploy the checked-in Firestore rules. For an existing project, no rules or authentication changes are needed for this release. Verify email/password and Google sign-in in Firebase Authentication and use the Hosting URL printed by the CLI. Production reads its Firebase web configuration from the Hosting reserved initialization URL. On iOS, open that URL in Safari and use **Share → Add to Home Screen**.

## Data and offline behavior

For shared records and encrypted draft recovery, see [HOUSEHOLD.md](HOUSEHOLD.md). The following details cover personal records.

The callable Python function derives the document path from the signed-in user's UID and transactionally checks its revision before writing. A stale revision prompts the user to choose which copy to keep. The editor saves to browser storage as you type and checks Firebase on edits, on focus, when connectivity returns, and periodically while open. Account records are cached on the device for offline use. On a fresh device Homer waits for authentication and a successful cloud lookup before offering to create a home. A failed lookup displays an error and a retry action, not a blank setup screen. New homes are saved locally and uploaded immediately; keep the app open until the header says **Synced with Firebase**. **Account → Sync now** retries an upload or fetch. If an upload fails, preserve your HTML export and check the callable error and Cloud Functions logs before replacing the device copy. Clearing site data removes unsynced device edits. HTML exports are independent backups.

The service worker caches public app assets and public Firebase configuration. Bump the cache version in `public/sw.js` when changing shell assets. The vendored Firebase web SDK is version 12.15.0.

## Version 2 domain model

See [DOMAIN_MODEL.md](DOMAIN_MODEL.md) for the stored schema, field ownership, migration and release verification.

Offline tests (no Firebase credentials required):

```sh
node --test tests/*.test.cjs
python3 -m unittest discover -s tests -p 'test_backend.py' -v
```

## Walkthrough
Choose Take a tour on the welcome page or open `/?demo=1&tour=1` for a guided visit to the Rivera home. The step counter opens a topic menu. Done and Skip tour leave the example open for exploration. Exit demo discards changes. Explore example home still opens without the tour.

Setup guide is available before creating a home. The dashboard tour opens after first creation. Skip tour or Escape dismisses it. Settings → Take a tour replays it. The preference is local to the current account and browser. Skipping the setup guide also opts out of the automatic dashboard tour.

Floor plan and Skills each have a single introduction in the main walkthrough. Each feature starts its own tour the first time it opens. Use Settings → Floor plan tour or Settings → Skills tour to replay one without leaving the current screen. Each step opens the relevant screen in a temporary copy of the Rivera example home and highlights the actual control. Closing the walkthrough restores the original screen. Skills opens to the searchable menu of 12 lessons. Select a lesson to start it or download either PDF. The topic picker jumps to any step. Opening a feature tour marks only that feature as seen for the current account or guest on this browser. When local storage is unavailable, the preference lasts for the page session. Example homes track visits in memory until exit.

Run node tests/feature-tours.cjs for first visits, repeat visits, topic selection, replay and demo isolation. Run node tests/tour-demo.cjs against the local demo-homer preview on port 5202 for mobile and desktop examples, topic jumps, replay and isolation. Run node tests/mobile.cjs for installation prompts. Run the browser smoke test with Python Playwright and Chromium installed using `python tests/tour_smoke.py`. Set CHROMIUM_PATH to use a local browser executable.

## Floor plan editor

Choose **Floor plan** from Overview, Rooms or a room page. Start with a room or divide an outline. Existing rooms for that floor and rooms without an assigned location appear above the new room form. Choose **Link a Homer room** on an empty space. To correct an assignment, unlink the room, then choose another. Unlinking keeps inventory records.

Use **Items & pins** to place a room's existing inventory, assign unplaced items, or make a custom pin. Open a linked marker to reach the item's maintenance and history. From a mapped item's details choose **Show on floor plan** or **Place on floor plan**. Confirmed edits save with the home. The standalone prototype and its browser drafts remain separate.

**Settings → Export HTML copy** includes the editable plan in the home backup. **Import HTML copy** replaces the entire home. A backup without a plan requires an additional confirmation if the current home has one. Reopen the backup in Homer to edit the map. The printable record does not render a floor plan.

With the local demo emulators running and Playwright and Chrome available, run the integration check from this directory.

```sh
node tests/plan-emulator.cjs
```

The check uses temporary browser profiles and a synthetic account in demo-homer. It exercises real callable requests, cross-device sync, offline reloads, inventory links and conversions, stairs, recovery, conflicts, and HTML export/import. Use the normal test commands above for isolated model tests. The public editor lives in public/floor-plan.html and is opened through the home app. The prototype in the older development checkout is separate from this release.

### Correcting a misplaced room

Choose **Merge rooms** from a room or a shared wall. Pick a neighbor and choose which assigned room stays on the plan. If only one is assigned, Homer keeps it. Two unassigned spaces stay unassigned. All shared walls and their openings disappear. The combined room keeps both sets of pins and stairs. Pinned inventory follows the chosen room. The other room and its unpinned records remain in Homer. Set new Precision dimensions after merging. Undo restores both spaces while the editor is open.

Tap the inside of a room, choose **Remove from plan**, and review the affected openings, pins and stair links. The room remains in Homer for placement elsewhere. Use Undo in the open editor to restore the layout. **Unlink room** keeps the existing shape instead. Removing the final room from a single-floor drawing clears the plan. On a multi-floor drawing the last room on a floor resets that level to an unlinked outline.

Run the guest-only removal test with Chrome and Playwright using a local static server. Serve public on port 5313 and run `node tests/remove-room.cjs` or set HOMER_PORT to the local Hosting emulator port.

### Linked floors

Tap the stairs or choose **Move / edit stairs**, tap a new spot in any room on this floor, then choose **Save both ends**. Homer snaps to nearby space that fits on both levels. Use Undo to restore both landings.

On linked outlines, changes to outside walls, including additions, removals and angled corners, follow stairs through connected levels. Interior partitions and room assignments are independent. Earlier differences in outlines remain until edited. If another floor cannot accommodate the change, resolve the reported conflict on that floor and try again.

Use the same local server as the removal test to run `node tests/linked-floors.cjs` with a disposable guest home.

### Escape routes

Open a floor plan, choose **Escape routes**, choose the starting floor, then tap **Draw route**. Tap a clear spot and add points to guide the line. Choose a staircase to continue on its paired floor. Pick a numbered exterior opening, review the path, choose **Finish**, and save a name and optional outside meeting place. The default meeting place is copied from Safety when creating the drawing. Save a separate drawing for an alternate route.

Use the floor buttons on a saved route to follow it. A changed staircase, blocked path or missing exit can trigger **Review routes**. Homer hides affected paths until you redraw them or restore the original layout. Undo point reverses a drawing step, including a floor change. Layout Undo can restore deleted routes while the editor remains open.

These are household planning sketches. The line follows mapped doorways and passages between taps. It cannot check real access, hazards, furniture, window suitability, or where an exterior opening leads. Review and practice in person. See the [US Fire Administration planning worksheet](https://www.usfa.fema.gov/downloads/pdf/publications/escape_grid.pdf).

Serve public on port 5313 and run `node tests/escape.cjs` for the guest journey. The signed-in demo emulator journey in `tests/plan-emulator.cjs` also checks escape routes across devices, offline and through HTML backup restore.

### Print an escape plan

From **Floor plan → Escape routes → Export printable PDF**, select saved routes, preview each floor, then choose **Download PDF** or **Share PDF** on supported devices. Print the downloaded US Letter document at actual size, or fit it to your paper. The download works offline after Homer has cached the editor. Like room handoff PDFs, export is available for your own home and guest drawings. Shared editors need the owner to export.

Every drawn level has one page, including levels with no selected route. Follow matching route numbers and stair IDs between pages. Exit numbers match the editor’s exterior openings. Routes that need review are identified and excluded. A partial selection is marked on the sheets. If directions would crowd the drawing, export smaller groups of routes. The meeting place comes from each route, falling back to Safety’s outside meeting spot. An empty location is marked “Not set”.

These are image-based planning sketches. Check the preview against the actual home and replace printed copies after changes. The PDF includes room names, paths and meeting details. Inventory and pin notes are omitted.

With public served on port 5313, run `node tests/escape.cjs` and `node tests/escape-pdf.cjs` with Playwright and Chrome. Set ESCAPE_PDF to a local output path for a downloadable example from the second test.

### Independent outlines, stair destinations and outside doors

In the floor picker, switch to the desired floor and choose **Unlink outline**. The current shape, rooms, openings, stair links, routes and inventory remain. Future exterior edits on that floor stay local and changes on other floors skip it. Other linked levels can still share edits across an independent middle floor. **Relink outline** resumes future changes without copying another floor's current shape. Undo works while the editor stays open.

Use **Add stairs** or **Move / edit stairs** and choose a **Destination**. A direct connection has paired ends at the same coordinates. By default, each missing floor starts with the stair room’s shape and coordinates, including angled corners. The new space is independent and unassigned. Visit it and use **Add room** to build outward. Choose **Full main floor outline** during setup to divide the whole footprint instead. Adding a floor directly from the floor menu uses the selected room.

On upper floors and basements, the floor menu toggles the dashed main floor perimeter independently of the alignment grid. The guide follows the main floor as it changes. It does not block construction. On any secondary floor, open the floor menu and choose **Restart Floor**. Select the connecting stair room if there are several flights. Without stairs, the selected room supplies the shape. Review the affected drawing details and confirm. The new space is independent and unassigned. Both ends of any stair that cannot fit are listed for removal. Room records and inventory stay in Homer. Review saved escape routes after changing the layout. Undo restores the prior layout while the editor stays open.

For a stop on a middle floor, add separate flights to and from that landing. Moving a staircase updates both ends even on independent floors. Removing it from either end removes its pair and flags affected routes for review.

Tap an outside wall, add or select a door, and choose **Set front, back or side door**. Assigning a new front door replaces the previous designation after confirmation. Custom labels stay with their original doors. Use **No designation** to clear a role before enclosing a door with another room. Existing homes have no assigned entrances until you choose them. Designations appear on the map, in route choices and in the PDF.

Run `node tests/floor-options.cjs` against the local guest server on port 5313. Set ESCAPE_PDF to save the sample three-level export.


### Account browser check

Use the local demo emulators and run `node tests/account-emulator.cjs` with Chrome and Playwright. Override HOMER_PORT for a different local Hosting port. The test uses synthetic email and Google identities, a simulated Google avatar and separate browser contexts.

## Skills · Private Phase 1 preview

Serve public/ on localhost and open /#skills. The example home and standalone preview use no real home details in the lesson. Repaint a room is the only active lesson. Checklist and quiz state last for the current visit. Production deployment, personal history, maintenance actions and shared shopping integration are separate phases.

The lesson and print templates use public/repaint.js and public/paint-art.js. With Chrome and Node packages playwright, qrcode and pdf-lib available, run these commands from Homer-Household.

    node tools/print-repaint.cjs
    node tools/skills-preview.cjs
    python3 -m http.server 5340 --bind 127.0.0.1 --directory public

In another terminal run node tests/skills.cjs. The test checks downloaded bytes and page counts, offline access, safety retries, quiz thresholds, mobile navigation and the demo. Rebuild the portable preview after editing the PDFs or lessons. Bump the shell cache before publishing changed assets.

## Phase 2 Skills preview

Learning records use a separate account journal and the sync_learning callable. Deploy the callable with the client when releasing. Use My progress to see assessment attempts and practice. In the Rivera home, open Maintenance, find Change return air filter and choose Learn how. Return to the reminder and complete it to try the optional practice prompt. Exiting the demo discards progress.

Rebuild filter PDFs with node tools/print-filters.cjs before regenerating the standalone preview. For local integration tests, use the demo-homer emulator project only. The following shell commands prepare a disposable hosting copy for the alternate emulator ports.

    mkdir -p .rollout/public
    cp -R public/. .rollout/public/
    perl -pi -e 's/:9099/:19299/g;s/hostname,5001/hostname,5201/g' .rollout/public/app.js
    firebase emulators:start --project demo-homer --config firebase.rollout.json --only auth,firestore,functions,hosting

In a second terminal with Playwright, Chrome and pdf-lib available, run

    node --test tests/*.test.cjs
    node tests/learning.cjs
    ORIGIN=http://127.0.0.1:5202 node tests/skills.cjs
    FIRESTORE_EMULATOR_HOST=127.0.0.1:8289 functions/venv/bin/python tests/learning_emulator.py

## Phase 3 Skills preview

Open Skills → Project calculators → Paint calculator and choose Living room in the Rivera demo. The example uses 56 ft of walls, 8 ft high, with a door, window and passage totaling 68 ft². The default estimate calls for three gallons. Try editing Measurements under Rooms or inside a linked space on the floor plan. Saved dimensions never resize the drawing. A changed room outline prompts for review of wall lengths. Changed openings require review for paint and affected joints. Manual entry remains available.

The optional measures collection in the record uses version 1. The shape fingerprint only detects changes. Opening references use the floor, wall orientation, coordinates and type, or a stable manual ID. The optional supply field once tracks the remaining one-time quantity in thousandths. Shopping shows the greater of that quantity and the standing shortage. Only receipts reduce once. A repeated review counts pending amounts toward the same need. Keep reserves adds the standing minimum to the required stock before the comparison. Account writes use materialsVersion 1, existing role checks and record revision checks. Deploy compatible server functions before enabling the client. One shopping draft per account and home can be saved on the device. Shared editor drafts use the household draft encryption key.

Use the Phase 2 emulator setup above, then run

    node --test tests/materials.test.cjs
    node tests/materials.cjs
    node tests/materials_sync.cjs
    FIRESTORE_EMULATOR_HOST=127.0.0.1:8289 functions/venv/bin/python tests/materials_emulator.py

The standalone HTML includes manual estimates and checklists. Use the full app for inventory, shopping, room measurements and account sync.

## Phase 4 · Private curriculum review

Use the following commands from Homer-Household with Chrome, Playwright and qrcode available. The second command stages the local 12-lesson app, the account-free HTML preview with all 24 PDFs embedded, and a technical review register. Use it in place of the Phase 2 copy step. The eight repair lessons and proofs live outside production Hosting in curriculum/. Never deploy the emulator copy.

    node tools/print-repairs.cjs
    node tools/build-curriculum.cjs
    firebase emulators:start --project demo-homer --config firebase.rollout.json --only auth,firestore,functions,hosting

In a separate terminal, run these checks with synthetic accounts.

    node tests/curriculum.cjs
    FIRESTORE_EMULATOR_HOST=127.0.0.1:8289 functions/venv/bin/python tests/learning_emulator.py

The generated curriculum/review-register.json is a snapshot of unsigned review items. Keep actual approvals separately with reviewer identity, date, lesson version, media URLs and both PDF hashes. Changes to safety checkpoints require a new lesson revision and a matching learner migration. The preview build grants no publication approval.

### In-lesson definitions

Edit public/skill-terms.js to expand the glossary. Put ambiguous words in the relevant lesson group. Definitions apply to authored text, with a separate lookup row for words in quiz options so looking up a term never submits an answer. Run node tools/build-curriculum.cjs and node tests/skill-terms.cjs against the private preview to verify offline touch, hover, keyboard, contextual definitions and lesson coverage. The PDFs remain static.

## Phase 5 · Private pilot

The Firebase preview channel hosts an encrypted, temporary example app. Its key stays outside the Hosting directory. Do not share real credentials, upload personal information, or promote this channel to production. Feedback is copied locally and no response is sent by the pilot. The account and cross-device tests run separately on demo-homer.

For another approved pilot, archive the prior key securely first. Run node tools/build-curriculum.cjs and node tools/pilot/build.cjs. Serve .skills-pilot/site on loopback port 5244 and run node tests/pilot.cjs with Playwright Chromium and WebKit available. For an authorized channel use firebase.pilot.json with a unique skills- channel name, short expiry and --no-authorized-domains. Compare the three hosted files with the staging tree before running tests/pilot.cjs with PILOT_URL set to the channel URL with trailing slash.

Run node tests/skills-upgrade.cjs with the archived v39 ZIP and local emulator preview available. The test builds a temporary same-origin guest profile, updates its service worker, checks the home offline and restores the old HTML export.

The v44 public tree includes all 12 lessons. For future updates, node tools/build-curriculum.cjs stages the curriculum for local tests. Use --release to copy the eight repair lessons, diagrams and handouts into public for an authorized release. Update the cache version in public/sw.js and check the upgrade and live tests for version expectations. Deploy compatible backend changes first. Run node tests/skills-live.cjs after Hosting deployment. Keep review evidence separate from the generated register.

Definitions use the first case-insensitive occurrence of each glossary term in lesson order, including questions, choices and explanations. The outline and results do not consume the first use. Run node tests/first-use.cjs after building the curriculum to check every lesson and the resume path. For an update to the same active pilot, node tools/pilot/build.cjs --refresh preserves the existing key and generates a fresh IV.


### Full guide glossaries

The print scripts collect terms from lesson text, assessments and rendered guide pages using the same glossary as the interactive lessons. After changing content or definitions, rebuild from this directory with Chrome, Playwright and pdf-lib installed.

    for lesson in repaint filters repairs; do node tools/print-$lesson.cjs --guides-only; done
    python3 tests/guide-glossaries.py
    node tools/build-curriculum.cjs
    node tests/curriculum.cjs

The Python check requires pypdfium2. If pagination changes, update guidePages in public/skills.js before building the curriculum. The guides-only flag preserves the quick references.


### Precision mode

Open Floor plan and select Precision mode in the room panel. The editor opens in Sketch each time. Confirm horizontal width and vertical depth in decimal feet or meters. For rectangular rooms the editor can copy saved opposite wall pairs into the preview. Check orientation and swap the spans if needed. Calculator values remain separate. A change to a room’s sketch or cuts marks its saved dimensions for review.

Each optional floor.precision entry uses a local space ID and stores width, depth, unit and a fingerprint of the cells and cuts. public/precision.js constrains grid lines in meters and interpolates positions between them. Linked levels share exterior turns and stair endpoints. Independent levels keep navigation links but solve separately. Incompatible dimensions block Apply. Releasing a room returns both spans to estimates and is committed only after confirmation. Undo restores the complete previous plan.

The floor PDF contains the selected floor and a room table. It excludes inventory and route details. Escape routes keep their separate sketch-based emergency export. Only the overall confirmed spans are measured. Interior offsets, openings and corner angles are illustrative.

Run node --test tests/*.test.cjs and functions/venv/bin/python -m unittest discover -s tests. With firebase.rollout.json and project demo-homer running, run node tools/build-curriculum.cjs --stage-only, HOMER_PORT=5202 node tests/precision.cjs and HOMER_PORT=5202 node tests/plan-emulator.cjs.
