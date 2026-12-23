#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
project=homer-3d045
if command -v firebase >/dev/null; then
  cli=(firebase)
elif command -v npx >/dev/null; then
  cli=(npx --yes firebase-tools@16.0.1)
else
  echo "Install Firebase CLI or Node.js with npm, then try again."
  exit 1
fi
if ! command -v python3.14 >/dev/null; then
  echo 'Python 3.14 is required. With Homebrew, run brew install python@3.14.'
  exit 1
fi
python3.14 -m venv functions/venv
functions/venv/bin/python -m pip install -r functions/requirements.txt
"${cli[@]}" login
"${cli[@]}" deploy --project "$project" --only firestore:rules,functions:sync_record,functions:sync_learning,functions:household,functions:reminder_device,functions:send_reminders,functions:schedule_chores
"${cli[@]}" deploy --project "$project" --only hosting
echo 'Checking published files...'
for asset in index.html app.css app.js editor.js projects.js supplies.js handoff.js week.js household.js home.js reminders.js navigation.js tour.js sw.js; do
  curl -fsSL "https://$project.web.app/$asset?verify=$(date +%s)" | cmp - "public/$asset" || { echo "Deployment finished but could not verify $asset. Check Hosting before retrying."; exit 1; }
done
echo "Verified Homer household frontend at https://$project.web.app/#overview"
