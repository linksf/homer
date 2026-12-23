# Homer v2 — implementation model

## Firestore persistence and ownership

Keep one account record at `homeRecords/{authenticatedUid}` and retain the existing transaction/revision conflict protection. The record is stored in the existing JSON field with an 800 KB application limit. This is a normalized logical domain model within one atomic Firestore document, not separate Firestore collections; it avoids reworking the offline sync protocol or requiring a destructive database migration. The existing deny-all direct Firestore rules remain unchanged. Only the authenticated callable reads and writes the caller's document; any supplied UID is ignored.

### Stored structures

- `home.rooms[]`: stable `id`, type, name, floor, direction.
- `domain.version`: 2.
- `domain.objects[]`: stable `id`, category `key`, shared field values, and `rules[]`.
- `domain.instances[]`: stable `id`, `objectId`, `roomId` (nullable for migrated unassigned entries), legacy/custom `area`, instance-specific field values, `schedules[]` and `logs[]`.
- Rule: `id`, `title`, `intervalMonths` (0 for one-time), `source`, `notes`.
- Schedule: `id`, `ruleId`, `anchorDate`, `lastCompleted`, `firstDue` (legacy explicit due override), `nextDue`.
- Log: `id`, ISO local calendar `date`, `description`, optional `ruleId` (historical reference may survive rule removal).
- Calendar: derived home-wide chronological agenda referencing schedules; no separately editable copy of dates.
- `rows` and `inventory.links`: validated compatibility projections for object-backed categories, plus original standalone legacy maintenance/service entries awaiting explicit linking. All normalized changes go through the domain model; the callable rejects inconsistent projections.

## Field ownership

Shared fields are defined by category in public/domain.js and functions/domain.py. Paint shares brand/product, color, sheen and formula; surface, applied date and storage are instance-specific. Equipment shares type, manufacturer and model; serial number, installation, warranty, receipt/manual location and service contact are instance-specific. Parts, utilities, finishes, exterior, contacts and other records have conservative category-specific splits. These defaults are design choices and can be refined without changing the object/instance concept.

## Lifecycle

An object catalogue edit affects every referencing instance. Editing shared fields through an instance forks the object and copies its rules; other instances remain unchanged. Reusing a definition keeps independent instance identity. Moving an instance changes only its room assignment, keeping schedules/logs. Whole-home equipment is assigned to its primary serviceable component's room.

Object rules generate one schedule per rule per instance. Monthly interval rules use a valid installation/application date as their initial anchor when available, otherwise the user sets one. One-time rules require an explicit due date. On completion, recurring rules calculate from the actual completion date, using calendar-month arithmetic with month-end clamping; one-time rules clear the due date. Completion creates a historical log; changing or removing rules does not rewrite logs. Existing legacy explicit due dates can be retained until task completion. Fixed-calendar or daily/weekly recurrence, notifications and a month-grid calendar are not implemented in this release.

## Non-destructive migration

The first load deterministically assigns stable IDs, converts shared object and instance fields, and preserves old room associations, unused saved paint definitions, all row values and unrelated records. Previously unassigned instances stay unassigned until edited. Legacy maintenance/service entries remain separate until explicitly linked. Converting a legacy task to a shared rule explicitly updates other instances of that object; it preserves the original description/dates in the selected instance's migration log. New records require a real room assignment when the home has rooms. Legacy HTML files can still be imported. Normalized HTML exports are complete read-only backups and printable; edits must take place in the app.

Automatically upload migrated data after a successful cloud read; pending device edits still use existing revision checks. A stale app cannot overwrite a migrated account because the server requires schemaVersion 2 and normalized data on subsequent writes.

## Release verification

1. Back up a real home via Export HTML copy on the device holding its latest data.
2. Deploy functions first, then hosting; reopen both devices after the service worker update. Do not clear site data containing pending edits.
3. Verify a signed-in user's existing home, rooms, old paints/appliances and unlinked maintenance/service records load on both phone and desktop.
4. Create two identical appliance instances in different rooms, one via room and one via catalogue. Verify object edits propagate, instance edits fork, and moving preserves logs.
5. Add a rule, set differing dates, complete one task, edit the rule, verify updated calendar dates and unchanged historical logs.
6. Verify a separate test account cannot retrieve the first account's home and that old-client writes to migrated records are rejected.
7. Test offline changes, reconnection, conflicts, and HTML backup/reimport.

The included tests exercise domain and sync logic and the callable with a mocked Firestore service; production Firebase and real browser/PWA interaction must still be tested before release.

## Floor plans

The inventory model remains version 2. The sync envelope retains schemaVersion 2 and includes planVersion 1 alongside suppliesVersion and safetyVersion. Client and server accept existing homes without a plan. Once a plan exists, the callable rejects older writers, including writes that omit the plan. The same revision covers the layout, inventory and home. Deploy the compatible sync_record and household functions before rolling out the new shell. Rolling back to a client that cannot write plans would make affected homes read-only.

The optional floorPlan field contains version 1 and a floors map. Floor 0 is home floor "1", floor -1 is "basement", and floor 29 is home floor "30". Each floor has its own local integer room numbers. A room number maps to a stable home room ID or null for an unlinked space. A linked room appears at most once. The map reads titles and instance data from the current home on open. It never stores a second inventory.

- runs holds horizontal spans [x, y, length, localRoom]. All levels use the same integer grid. A floor can contain 24 spaces and 2,400 cells.
- cuts maps corner coordinates to pairs of outward signs. Openings are [axis, line, start, kind, optionalLabel] on a straight two-cell wall.
- stairs share one ID, position and footprint across two distinct floors. Heading reverses and signed rise equals the destination index minus the source index. A direct connection creates no intermediate stair stops.
- The optional independent flag is true for floors excluded from outline propagation in both directions. Stair links remain traversable. Relinking removes the flag.
- Exterior doors may add a sixth opening field, front, back or side, after the label string. Only one front designation is allowed per home. Route exit references use the first four fields so label and designation changes preserve a route.
- The sync envelope includes layoutVersion 1. It is required when either saved or incoming records contain these additions. Routes also require routeVersion 1. Each route leg may transition to any other mapped level. The editor checks the paired stair ID, coordinates, heading and destination before showing or exporting routes.
- pins store an ID, local room and point. A linked pin stores an instanceId. A custom pin stores its own title and notes. Removing a linked pin leaves the inventory intact. Moving an item out of a mapped room or deleting it removes its obsolete marker. Moving a room to another floor unlinks the old shape. Custom pins stay with the shape.
- New items and converted custom pins use the ordinary Other record path. Placing an unassigned item assigns its room. Changes are committed together and undo restores the associated record while the editor stays open.

Personal records use the existing local cache and authenticated sync callable. The shared editor keeps pending edits in its encrypted draft and rechecks the access grant. The household owner backup includes the plan. The service worker caches the editor shell only. A newer account copy closes an obsolete editor. Conflicts keep the pending device record and offer the existing cloud/device choice. The editor checks the 800,000 byte record ceiling before accepting a layout change. The server enforces the limit on every write. Validate backup inputs before replacing a home.
