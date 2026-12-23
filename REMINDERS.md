# Homer reminders and offline use

See HOUSEHOLD.md for deployment scope. Cloud Scheduler must be available in the Firebase project. The hourly job and Firestore operations use billable services. Keep the existing deny-all client Firestore rules. Only the backend should access homeRecords, reminderDevices and reminderConfig. The signing key is generated on first use. Do not delete it or expose it to clients.

## Using reminders

Open the bell for overdue items, today’s tasks and the next seven days. The list covers recurring and one-time maintenance, safety checks, replacements, supply rotation and plan reviews. In Settings → Notifications & offline access, sign in and enable notifications on each device. Choose a lead of 1, 3 or 7 days or turn off advance notice. On iPhone and iPad, install the app on the Home Screen and open it there to enable push.

The server checks once an hour, sending a single summary during the configured hour (default 9 a.m.) in the time zone saved at enrollment. Choose Update notifications to save a new time zone after moving. Counts include overdue entries every day until updated, today's items and items exactly the selected number of days away. The summary uses the latest cloud record. Device delivery depends on permissions and connectivity. Turn off notifications before switching accounts. Signing out in Homer also attempts to unsubscribe.

Enable household reminders separately on each device with a verified email. Choose quiet hours. If the scheduled hour falls within them, delivery shifts to their end. Matching start and end disable quiet hours. The scheduler checks membership again and combines counts without task names or costs. A single shared alert can open its item after access is checked. Delivery is a daily summary. The provider can delay or drop a message.

## Offline use

Open an assigned repair, improvement or task before going offline to queue Start work. You can also queue completion for open chores and tasks without notes. The queue stores opaque references and versions scoped to the account and home. Retry requires a current grant. For shared home edits, wait for confirmation that the draft is encrypted on this device or synced. Reopening a draft requires current access and an online check. Photos and private records are excluded from the queue.

Load online first. Check for Ready for offline use in Settings. Save changes before closing the app. On the same browser profile, records and HTML exports work offline. Guests keep their record locally. Signed-in edits upload when Homer is open and online again. If both copies changed, export before resolving the conflict. Local browser storage can be evicted or cleared. Keep a backup. New sign-ins, appliance scanning and fresh push delivery need connectivity.

## Deployment check

1. Reload online and confirm the bell appears on a configured home. Enable notifications and use Test local display to check local display. Choose Test cloud delivery for a real provider round trip.
2. Verify a scheduled alert on a test account with an outstanding task during its configured hour. An immediate test bypasses quiet hours and does not exercise Cloud Scheduler.
3. Check the offline indicator, save an edit offline, reopen the app and reconnect. Confirm the synced status and verify on another device.

## Home Screen badges and installation

Complete Setup guide or Settings → Take a tour in a browser to see installation instructions. The final card is omitted in standalone mode. If using a guest record, export a backup first because the installed app may use separate storage.

Personal dates become overdue the next local day. Timed assignments use the household cutoff. Date-only shared work becomes overdue on the next household day. The bell still includes today and the next seven days. Open it for counts by group. Homer refreshes the icon on edits, record changes, day changes while active and when returning to the app. While closed, it can refresh on a delivered daily reminder using the synced record. There is no silent push on days with no reminder. Changes made on another device may therefore leave a stale badge until the app opens or another reminder arrives.

On iPhone or iPad, open the Home Screen app, sign in, enable notifications under Settings → Notifications & offline access, and allow badges in system notification settings. Android launchers may display only an unread notification indicator.

After deploying, test with one item dated yesterday and another dated today. Expect one overdue item and two total bell items. Reschedule yesterday’s item for tomorrow and verify that the icon badge disappears on a supported device.


## Testing cloud delivery in v28

Only the registered account and matching subscription can request a test. The server sends a fixed message with a random test ID. Homer reports receipt after the service worker shows the notification and returns that ID, or the browser lists that exact notification. Provider acceptance alone leaves delivery unconfirmed. The test has a separate notification tag, leaves the overdue badge unchanged and is limited to one attempt per subscription per minute.

The opt-in integration test requires Playwright Firefox, a local Firestore emulator and network access. It sends a test and synthetic daily count through Mozilla Web Push to a temporary browser. It uses a local callable bridge, unsubscribes the test browser and never uses production records. Run with the port shown by the emulator.

    python -m playwright install firefox
    HOMER_TEST_PUSH=1 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 python tests/push_delivery.py

The daily job claims a date before delivery. If the provider fails, the same date stays claimed to avoid duplicates. The last successful change window stays in place for the next summary, up to 48 hours. A missed due-today count can change to overdue by then.
