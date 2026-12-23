# Homer release status

## v45 · Live December 21, 2026

Released Precision mode, the revised Skills library and guided tours to homer-3d045 after updating sync_record, household and schedule_chores. All 72 Hosting files matched the release. All 46 Node and 27 Python tests passed. Guest checks on production verified all 36 tour steps in Chromium and WebKit at 390 and 1280 pixels, plus 12 offline lessons and 24 PDF files in Chromium.

The production v44 guest cache changed to v45 but the first immediate offline reload failed. A fresh production offline check passed after activation. Repeating the upgrade locally from archived v44 through v45 activation passed offline. Refresh older clients online before editing measured plans. Physical device testing and signed-in production sync were not performed for this release.

## Separate feature tours · pre-release notes

The main tour now introduces Floor plan and Skills once each. The first visit to either feature opens its own tour. Both are available under Settings. The demo keeps tour preferences separate. Skills opens to the full library. Both tours highlight controls in the working screens using an isolated example home. Verified first visits, dismissal, returning after reload, Settings replay and navigation in Chromium and WebKit on phone and desktop layouts. Production remains v44.

## Guided tour · earlier local preview

The v45 preview includes a guided example at /?demo=1&tour=1 and a topic menu in Settings → Take a tour. Tested the example, jump menu, replay from Skills and exit in Chromium and WebKit at 320, 390 and 1280 pixels. Setup, account controls, installation prompts and normal demo isolation passed. Production remains v44.

## Phase 6 · Optional precision mode · local preview

Production remains v44. The v45 preview adds confirmed room spans to floor geometry. Run node tools/build-curriculum.cjs --stage-only with the local demo-homer emulators. Open /?demo=1 and choose Floor plan, Living room, Precision mode and Set dimensions. The example living room can reuse 16 × 12 ft after checking orientation.

Passed 46 Node and 27 Python tests, eight browser suites including the two-browser emulator round trip, v39 restoration, independence and relink checks, route and PDF tests. Physical devices and homeowner usability review are pending. Before a future authorized release, deploy the new floor-plan validator and sync_record precisionVersion guard together with all backend readers of valid_record before enabling the frontend. Older clients must refresh to handle measured plans.

## v44 · Skills live, December 21, 2026

Released all 12 lessons to homer-3d045 after updating sync_record, sync_learning, household and schedule_chores. Verified all 70 live Hosting files byte-for-byte. In a fresh production guest session, verified every lesson opened offline and all 24 PDF links returned the expected bytes. Repainting assessment, downloads, feedback and demo navigation passed. Unauthenticated learning sync returned permission denied. Signed-in learning writes were tested in emulation only.

Professional and editorial approval, physical device and print checks remain open. Publication does not record approval. The private review package predates removal of the preview labels. For emergency rollback, restore only the archived v39 Hosting files, retaining the compatible backend and new records. Clients with new measurements or purchases need v44 to edit those records.

Earlier entries below describe historical builds.

## Phase 5 · Encrypted private pilot, December 21, 2026

Firebase Hosting preview version 026abcaf66582f29 expires December 28, 2026. Only a launcher and encrypted example app were uploaded. The pilot uses the Rivera home, disables Firebase connections and discards changes at exit. Feedback stays on the device until the participant copies and shares it. Production remains on v39.

All 12 complete guides end with alphabetical glossaries using the interactive lesson definitions. The one-page quick references are unchanged.

The hosted pilot passed Chromium and WebKit walkthroughs, covering the locked state, task return, glossary, PDF receipt, shopping, floor plan and demo reset. Verified 41 Node, 26 Python and 29 emulator tests plus browser flows for guest transfer, interrupted signup, two browser profiles, offline recovery and practice. The archived v39 guest profile survived the service worker upgrade and an offline HTML restore. Import strips shopping assignments by design.

Release pending human pilot results, physical iOS and Android tests, editorial and professional approvals, media and print review. Never promote the encrypted demo channel to live. Keep a verified v39 release for rollback and preserve all new account records. The production directory still excludes the eight unapproved repair lessons.

## Phase 4 · Full Skills library (private review)

The local preview has 12 lessons and 24 downloadable PDFs. Each new repair has five topics, two safety checkpoints, five final questions, an illustrated four-page guide and a one-page field checklist. Verified all new lesson flows and offline downloads in Chrome, synced assessment validation in the local Firestore emulator, rendered pages and grayscale fit for Letter and A4, QR decoding and matching YouTube metadata. Actual playback, captions, physical print checks, named editorial ownership and professional sign-off are pending. The eight additions remain outside production Hosting.

## Phase 3 · Materials and shopping (local only)

Room details and the floor plan share measured dimensions. Skills includes paint and caulk estimates, inventory matching, one-time purchases, reserve handling and shopping drafts. Verified in mobile Chrome emulation with the Rivera example and synthetic accounts. Local Firestore checks cover role restrictions, stale revisions, partial receipt, old-client protection and backup restoration. Production remains v39. Precision drawing, physical device testing and rollout are separate phases.

## Phase 2 · Skills preview (local only)

My progress keeps per-account lesson position, quiz attempts and practice separate from household data. The four lessons cover repainting, return air filters, refrigerator water filters and dishwasher filters. Eight more are planned. The Rivera home includes maintenance links and optional practice logging. Demo changes disappear on exit. Guest records stay on the device until transferred.

Verified in Chrome and local Firebase emulators with synthetic accounts, including offline edits, resume across browser contexts, separate histories, repeat sync, confirmation of shared practice and all eight portable PDF downloads. Physical device testing, professional content review and production rollout remain pending.

## Phase 1 · Skills preview (local only)

The Skills tab, welcome shortcut, interactive repainting lesson, 11-page illustrated guide and two-page quick sheet are ready for private review. The other 11 lessons are marked planned. Session progress is temporary. Desktop Chrome checks included phone widths, keyboard controls, reduced motion, offline downloads, assessment retries, QR targets and demo isolation. No physical phone, assisted screen reader session, professional safety sign-off or production release.

## Live v39 · interactive example home

Hosting only. Both production domains matched all 34 files. The welcome screen, Settings and /?demo=1 open a temporary Rivera home. The example uses in-memory household activity and three turns per chore schedule. All 37 Node tests passed. The live guest journey covered both buttons, the direct link, assignments, chores, shopping, home edits, three escape routes, offline projects, reset and unchanged browser storage. The signed-in test used a local Firebase emulator and confirmed the original cloud property after exit. Phone-sized Chrome simulation only.

## v38 · account button and guest home signup

Hosting only. Both production domains matched all 33 files. Live signed-out checks passed for Account, Settings and the Household shortcut at 320–1280 px. All 37 Node tests passed. Local Firebase emulator tests covered new email and Google signup, pending upload recovery, a second browser reading the same home, separate guest and existing cloud homes, opt-in empty account transfer, a simulated profile photo and initials fallback. No production accounts were created or edited.

## v37 · independent outlines, stair destinations and exterior doors

Hosting plus sync_record and household deployed. Both domains matched all 33 files. 37 Node and 26 Python checks passed. The authenticated emulator journey covered two-device sync, offline reload, route viewing, HTML backup and conflicts. The guest journey on live Hosting exercised independent outlines, multi-level stairs, door designations, deletion, recovery and a three-page PDF. The three pages were visually reviewed. Mobile browser simulation only.

## v36 · printable escape plans

Hosting only. All 33 files matched on both domains. Local checks passed for 36 Node tests and two guest browser journeys. Offline export was also checked on live Hosting with a synthetic home in phone-sized Chrome. The two-page US Letter sample was rendered for visual review. No physical printer, mobile share sheet or physical phone test was performed.

## v35 · escape routes

Hosting, sync_record and household deployed. Both domains matched all 32 hosted files. Optional routes in floorPlan contain named, ordered legs with grid points, paired stair references and an exterior opening. Sync requires routeVersion 1 when saved or incoming records contain routes. Older homes need no migration. Broken drawings remain available for correction with the path hidden. The editor cannot assess real-world safety.

36 Node and 25 Python tests passed. The mobile guest journey exercised stair transitions, warning after relocation, deletion and Undo. The authenticated demo emulator journey verified cross-device sync, offline viewing, conflicts and HTML backup restore. Physical device testing remains outstanding.

## v34 · linked outlines and stair movement

Hosting only. Exterior edits follow the connected staircase network as a single undoable change. Separate interior partitions and previously different footprints are preserved outside the edited area. Stairs can move between rooms from either end. Verified 31 files on both production domains and the three-level mobile guest journey locally and on web.app. Local removal journey and 34 Node and 24 Python checks passed.

## v33 · remove a misplaced room

Hosting release only. The mobile guest journey passed locally and on the live site. Cancel, re-placement, opening and stair removal, inventory preservation, Undo, Redo, final room and separated wings were verified. Both production domains matched the 31 hosted files.

## v32 · floor plans

The active source for homer-3d045 is Homer-Household. The release started with all 28 hosted assets matching v30 and the function sources matching its release archive. The editor is integrated here with household access, planVersion 1, safety, supplies and encrypted draft recovery. The older prototype checkout is not the production release source.

Updated sync_record and household before publishing the editor. Version 32 fetches the offline shell with release-specific URLs to avoid a mixture of cached versions. After the update, both Hosting domains matched all 31 files and all seven functions were active. Reopen or reload an existing install online after the service worker finishes updating.

Checks passed for 34 Node tests, 24 Python tests, 25 Firestore emulator scenarios and a two-browser account journey including backup, conflict and offline sync. An isolated production guest profile upgraded from v31 and exercised pins, stairs and offline reopening. The v30 to v32 transition was also checked locally. Signed-in production homes were not edited.

## v30 · original plan review

Published the verified v30 archive to homer-3d045. Both domains matched all 28 assets and all seven functions were active. A Chromium guest profile upgraded from v29 to v30, retained its synthetic record and opened the weekly calendar both online and offline. Signed-in draft recovery was tested with the emulator.

| Phase | In v29 | v30 and remaining checks |
|---|---|---|
| A · Shared access | Invitations, roles, transfers, requests, photos, private notes, project conversion and batched removal | Recheck grants when opening drafts and on conflicts. The work board still collects all authorized pages. |
| B · Chores | Fixed and flexible schedules, rotation, balanced random, preview, exceptions, swaps and undo | Exercise missed turns and schedule changes across two physical devices. |
| C · My Day and sync | Unified agenda, filters, badges, push, quiet hours and queued work actions | Encrypted recovery for pending shared edits. Check notification delivery and install upgrades on physical phones. |
| D · Projects | Linked rooms, assignments, milestones, budget, payments, receipts and closeout | Project list now highlights the earliest incomplete milestone and phase, including overdue dates. |
| E · Companion features | Supplies, shopping, weekly calendar, single-event export, room handoff and owner backup | Calendar reads are paged. Sensitive PDF fields are flagged. Restore is still bounded and tied to the current ownership period. |

Local verification includes 31 Node tests, 21 Python unit tests and 24 emulator scenarios. Chromium and WebKit passed the draft recovery and revocation journey. Browser coverage uses synthetic accounts and local Firestore transactions. Release verification did not write to production households.

## Earlier v29 release · section headings

Published the v28 features and Option B together. Section titles sit outside record lists, dates and quantities have column labels, and View week has a calendar icon. Both domains matched all 28 public files. All seven functions were active. The suite passed 29 Node tests, 21 Python tests, 22 emulator scenarios and Chromium and WebKit journeys. A fresh live guest profile worked online and offline. The first warm live profile still showed Week during activation. The local v27 to v29 upgrade passed after waiting for controller change and reloading. Verify installed phones separately.

## Earlier v28 testing

This build added a confirmed cloud test, separate local test, scoped agenda filters, offline work starts, paged daily reads, mobile layout fixes and room handoffs for transferred owners.

29 Node tests, 21 Python tests and 22 Firestore scenarios passed. DOM, Chromium, mobile WebKit, tour and offline checks passed. A temporary Firefox subscription received actual Web Push messages using a local backend and synthetic records. Both production scheduler jobs reported successful recent runs. The production jobs were inspected without triggering a broadcast.

## Earlier v27 release

Published from Homer-Household-v27.zip to homer-3d045. All 28 assets and the root matched on both Hosting and homer.omnificology.com. All seven functions were active after the five scoped updates. The installed desktop app took two refreshes to show v27. Verified signed-in sync, the owner chore list, household board and weekly calendar. A separate clean Chromium profile reloaded v27 offline.

| Phase | Local changes |
|---|---|
| A · Sharing | Independent household IDs, accepted transfers, request conversion, paged work, separate history and batched removal. |
| B · Chores | Compact mobile setup, visible preview action, fewer repeated future turns, swap and retry fixes. |
| C · My day | Unified priorities, overdue counts, queued note-free task completion, opt-in shared digests, quiet hours and links. |
| D · Projects | Existing budgets, receipts and closeout integrated with the weekly view and backup. |
| E · Companion features | Supplies, shopping, appointments, weekly filters, static event export, room PDF and owner backup with restore preview. |

## v27 verification

All public scripts passed syntax checks. 27 Node tests, 19 Python unit tests, 20 Firestore emulator scenarios and the DOM checks passed. Chromium passed at widths of 320, 375 and 1280 pixels. Three synthetic profiles exercised shopping, reporting, assignment, completion, calendar export and revocation while offline. Tour and personal offline checks passed. See HOUSEHOLD.md for limits and test commands.

## Remaining checks

Confirm mobile upgrades, production scheduler delivery, quiet hours and refresh on physical iOS and Android devices. An isolated Chrome subscription timed out. Production write and restore flows remain untested. Shared drafts require an online authorization check to reopen. Large boards read every authorized page. Backup limits and ownership restrictions are documented in HOUSEHOLD.md.

To resume locally from this folder run `firebase emulators:start --project demo-homer --only firestore` and follow the second-terminal instructions in HOUSEHOLD.md.
