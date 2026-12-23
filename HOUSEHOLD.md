# Homer household pilot

This build covers household roles, recurring chores, shared tasks and repair and improvement requests with photos. It introduces new household data without importing users or copying records. Guest mode and personal maintenance records still work independently.

## Try it with two accounts

1. Sign in, verify your email and create a home with a Kitchen. Wait for sync.
2. Open Household above Overview or in Settings. Choose a shared name, then Set up household.
3. In People, enter the other account’s email. Start with Member. Tell the other person to open Homer. The invitation appears inside the app for 72 hours. Homer sends no invitation email. Firebase sends verification emails on request.
4. In a separate browser profile, sign in to the matching verified account. Open Household and accept. There is no need to create a second home.
5. Report a problem in Kitchen. On the owner’s device, open the household and refresh. Open the request, assign it, set a date and save. The assignee can enter a resolution and mark it complete. Filter to Resolved to reopen it with a reason.
6. Try changing the member to Editor. Reopen the household and select Open shared home records. Save a change, wait for sync and use Return to my home. Check that the two personal records remain separate.
7. Remove the editor. Further reads and writes are blocked and open assignments return to New. Refresh to see the latest list.

## Recurring chores

Open **Maintenance → Recurring chores** or select a household and choose **Recurring chores**. Owners and editors can create a schedule. The first schedule sets a shared IANA time zone. The browser suggests its local zone. Check it against the property's location before saving.

- Choose a calendar schedule for bins or a completion-based interval for cleaning. Monthly calendar dates clamp to the last available day. A missing daylight-saving time moves to the first valid minute. A repeated hour runs once.
- Choose a fixed person, select people in rotation order, or use balanced random rounds. Preview the next three turns. A flexible preview assumes on-time completion. Saving creates one flexible turn or 28 calendar days of turns, with the first turn shown even for a distant start.
- In **People**, mark yourself away to skip newly generated turns. Already scheduled turns keep their assignee. Use **Request swap** for one turn. The original person remains responsible until the recipient accepts. Managers see unassigned turns on the board.
- Carry keeps one outstanding missed turn and closes subsequent turns through today. Skip marks a missed turn closed the next day. Pausing hides the series from active work. Resuming applies the missed-turn policy. Ending closes remaining turns. Editing future turns keeps individually changed assignments and completed work. Review the start date before confirming.
- Choose **Done** and use **Resolved → Undo completion** to correct a mistake. A flexible completion can be undone while its successor remains untouched. If offline with the item open, Done queues an opaque reference, version, membership identifier and action ID on this device. The same signed-in account retries on reconnection. A changed assignment or revoked membership can reject the update. Check the sync message.
- Overview and the bell include dated assignments through seven days ahead. A timed chore is overdue after its home-local due time. Date-only work becomes overdue the next day. The foreground badge combines personal and assigned overdue counts. Shared counts require opt-in on each device. See REMINDERS.md.

## Projects and requests · v24

Select **Household → Projects** or **Room projects** in an owned or shared editor home. A project has a primary room and can appear in other selected rooms. The list shows each project once. Start from **Link to project** on a request to create a project around the existing work. Linking keeps a single dated assignment. Resolving or reopening a repair leaves its project's status unchanged.

- Add project tasks, link existing requests and record milestones by phase. Assigned task titles and details are visible to the assignee. Keep private information in **Private notes**. A declined or duplicate request closes with a reporter-visible explanation. The original request link is restricted to editors and owners.
- Budget values are USD in integer cents. Record each commitment once with **New order**. Enter any initial deposit under **Already paid**. Later payments reduce the outstanding amount. Refunds reduce net paid without reopening a settled order. Available funds equal budget less net paid and outstanding commitments. Budget revisions need a reason. An overrun requires confirmation.
- Closing requires settled orders, completed milestones and resolved linked work. Refunds can still be recorded after close. A manager can reopen a project. Project plans, costs and notes require an online connection and manager access checked by the server. Personal HTML backups exclude them.
- Project lists and private notes use 25-entry pages. Pilot projects support 100 linked items and a 600 KB serialized plan including the ledger.

## Photos, receipts and closeout · local v25

- **Report a problem** accepts an optional photo. Wait for the preview before sending. Open **Photos** on an existing request to add another image. The reporter, current assignee, owner and editors can view photos. Uploaders with access can remove their own images. Managers can remove any image.
- **New order**, **Record payment** and **Record refund** accept a receipt image. Open **Receipts** on the order to view, zoom, add or delete. Receipts remain restricted to the owner and editors even if a member can see related work. Keep financial details out of shared task descriptions.
- Each request or order allows six images. Use photos the browser can decode, up to 25 MB each. The browser resizes to 1920 pixels on the long side. The function validates and re-encodes JPEGs without original metadata, with a 700 KB limit per stored copy. PDFs and original-resolution archival storage are outside this version. Keep your originals.
- The callable stores bytes in separate private Firestore documents under the request or project order. Metadata and image writes and removals commit together. Each image fetch rechecks membership and access. Images have no public download links. Homer excludes them from the offline queue, app shell and personal HTML backup. Viewing requires connectivity. Revoking access cannot recall a copy someone already saved.
- To finish a project choose **Closed → Save status**. Settle any open work, milestones or outstanding orders. Optionally select a type and choose **Add room record** for each new finish, part, equipment item with warranty, or service visit. Select a project room for each entry. Review and confirm the additions. Empty closeouts add nothing to home records.
- Closeout creates independent records without changing existing equipment or maintenance rules. Service visits are room entries. Link them to equipment separately. Costs and receipts stay in the project unless you type details into the room form yourself. Closing updates the project and home together. The home needs the current synced schema for writeback.
- Install the updated Functions requirements including Pillow. No bucket, client Firestore access or new Firebase service is required. Image reads, writes and storage can increase Firestore usage. Deploy the household function before the v25 client.

## Boundaries

- One owned home per account, multiple joined homes. Only the owner can manage access. New households have independent IDs. Existing IDs stay valid. An owner can offer ownership to an editor through People. The offer expires after 72 hours. Acceptance keeps both personal homes intact and moves a copy of the currently shared records into the household. The previous owner becomes an editor. Use Open shared home records to edit that copy.
- Members see room names, roster names and roles, plus work they reported or were assigned and limited swap invitations. Notes and history are visible to everyone with access to that item. Editors have full read/write access to the inventory and maintenance record, including private details. Treat editors as trusted. Removing access cannot retract information already viewed.
- Shared work lives in households/{home}/work/{id}. People and pending invitations live in the parent document. All permissions are evaluated in authenticated Firebase functions. Direct database access is closed. Each household supports up to 32 people and 32 pending invitations. The board fetches authorized pages of 80 items and retrieves older history separately. Large boards still load all visible pages.
- Except for queued starts, chore completion and note-free task completion, shared actions need connectivity. A shared editor can save an encrypted draft on this device while offline. Existing personal offline storage remains available. HTML exports cover personal records only. No emergency dispatch or urgent notification is provided.
- Up to 32 active or paused schedules per household. The hourly job scans choreSeries and expands each due series once per home-local day. Opening the board or loading daily assignments also catches up. This adds scheduler, Functions and Firestore usage. Check cost, scheduler permissions and read volume before release. Removal revokes access first. Cleanup processes batches and can continue on the hourly job.

## Deployment

Run Deploy-Homer.command from this folder on a Mac with Python 3.14 and Firebase CLI. It targets homer-3d045 and deploys the deny-all Firestore rules, sync_record, household, reminder_device, send_reminders, schedule_chores and Hosting. It leaves the existing appliance scanner untouched. A fresh Firebase environment also needs Auth providers, the scanner and the service configuration described in README.md and REMINDERS.md. Reload once online after deployment.

## Local tests

Install functions/requirements.txt in a virtual environment, then run the following from the project root. The DOM tests require jsdom. Run the emulator suite in a separate Python process because the unit suite substitutes Firebase modules.

    node --test tests/*.test.cjs
    python -m unittest discover -s tests
    node tests/mobile.cjs
    node tests/household_ui.cjs
    firebase emulators:start --only firestore --project demo-homer

In a second terminal with the virtual environment active, use the local port printed by the emulator.

    FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 python tests/household_emulator.py


With Playwright and Chromium installed, keep the demo Firestore emulator running and run each command separately. The chore browser test uses synthetic auth and a local function bridge.

    FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 python tests/chores_browser.py
    FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 python tests/household_journey.py
    python tests/tour_smoke.py
    python tests/offline_smoke.py

## Household access · v26

Use **Household** or **Chores** above the main content. Chores opens the selected household or the only one available. With several households, select one. If none exists yet, choose **Set up household** to schedule chores for yourself. Inviting people is optional. Members see their assignments and swap invitations. Owners and editors can create and manage schedules.

The production runtime uses the project role `homerRecordAndScan`. Alongside database access and individual document get, create and update, it needs `datastore.entities.list` for queries and `datastore.entities.delete` for image removal and flexible chore undo. Client database access stays denied. If the service reports a database access problem, check the runtime identity and role. A signed-out probe and local emulator tests cannot verify production permissions. Verify a signed-in directory read in the installed app after release.

## Using v27

- My day prioritizes overdue work before today and upcoming entries. The bell opens the longer list. Week combines maintenance, assignments, appointments and milestones according to access. Downloading an event saves a static calendar copy. Changes in Homer do not update that copy.
- Under Supplies, set a minimum, quantity, unit and storage location. Link maintenance to confirm usage at completion. Enable sharing per supply. Below minimum, the household shopping list shows one shortage without the private storage location. Claim the item and enter the quantity received. Recount by editing the supply.
- In a room, open Room handoff PDF, select fields, check free text and review the preview. The PDF uses image pages, up to 20. Download or share explicitly. Keep sensitive information out of fields you choose.
- In People, the owner can download a household backup. Store it securely. It contains private notes, photos and receipts and is signed but unencrypted. Restore requires the same household and ownership period and the server key in the household's private backupKey document. It cannot recover a deleted backend. The preview requires a current backup before replacement. Membership stays current. Pending claims, invitations, credentials and notification subscriptions are excluded from restored data.
- Backup stops at 350 entries or 4.5 MB of serialized content. Restore also checks the combined entry set and an 8 MB combined size limit. A changed household invalidates the preview. Keep original files separately.
- No new external service or role grant is required by this release. Shared digests, calendar queries, backups, history and removal batches add Firestore reads, writes and function time. Monitor usage and verify query indexes on the release project.


## Using v28

- Overview opens to Mine. Owners and editors can select Household or Unassigned for dated work across households they manage. The bell and icon still count their own work. Use the work board for undated reports.
- Start work is available to the assignee of an assigned task, repair or improvement. A pending start can be canceled while offline. The server checks assignment, membership grant, action ID and item version before accepting it. Text and attachments stay out of the offline queue.
- Day queries use 80-item pages. An extra query for managers catches unassigned turns that were scheduled days before the digest. The optional cloud test uses normal callable, Firestore and Web Push resources. No new service, IAM role or public data access is required.
- Use the existing deployment sequence in this folder when a release is authorized. Update the backend before Hosting. Refresh online until the notification sheet offers separate local and cloud tests on an enrolled device.

For mobile WebKit coverage install the Playwright WebKit browser and run the following against the local emulator.

    HOMER_WEBKIT=1 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 python tests/household_journey.py

## Shared draft recovery in v30

Open a shared record online first. After saving a change in the editor, wait for **Encrypted draft saved** or **Synced with Firebase** before closing. Unsaved form inputs are not part of the record. The personal home cache and the shared editor have separate storage.

After reconnecting, open the same shared home in the same browser profile. Choose **Review draft**. Homer checks membership again, compares the draft with the cloud revision and lists sections that differ. **Load cloud copy** discards this draft. **Keep device edits** replaces the shared record with the reviewed draft after confirmation and a revision check. This operation replaces the entire record. It does not merge other people's changes automatically. If another tab still has pending changes, let it finish before reviewing its draft.

Drafts use AES-GCM with a random IV and the account, household and draft identifier as authenticated data. The key is returned only to a verified owner or editor for the current grant. The browser keeps the key in memory. The backend stores one private key record per participating account in the household's private subcollection. Role changes, removal, ownership transfers affecting the account and a backup restore can invalidate the grant. Old encrypted drafts can become unreadable. Browser eviction, clearing site data or a full quota can prevent recovery. Encryption cannot retract information already viewed.

No new external service, client database permission or IAM grant is needed. First unlock adds a private document read and may initialize or rotate a key. Each calendar page rechecks authorization, reading up to 80 work items and 10 manager-only project records plus lookahead. The page sizes limit each transaction. Total reads still scale with household size.
