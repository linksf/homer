"""Assemble a private reviewer packet from the tested curriculum. No deploy."""
from pathlib import Path
import hashlib, json, zipfile

root = Path(__file__).resolve().parents[1]
out = root.parent / 'Homer-Skills-Plan'
packet = out / 'Final-Review'
lessons = json.loads((root / 'curriculum/review-register.json').read_text())
files = {'Homer-Skills.html': (out / 'Homer-Skills.html').read_bytes()}
assert len(lessons) == 12
for lesson in lessons:
    for doc in lesson['files']:
        name = doc['file']
        data = (root / '.rollout/public' / name).read_bytes()
        assert hashlib.sha256(data).hexdigest() == doc['sha256'], name
        assert data == (root / ('public' if (root/'public'/name).exists() else 'curriculum') / name).read_bytes()
        files['Guides/' + name] = data
assert len(files) == 25
files['Review-register.json'] = json.dumps(lessons, indent=2).encode()
files['Review.html'] = (root/'tools/final-review.html').read_text().replace(
    '/*LESSONS*/', json.dumps(lessons).replace('<', r'\u003c')).encode()
files['Review.html'] = files['Review.html'].replace(
    b'/*VERSION*/', hashlib.sha256(b''.join(files.values())).hexdigest().encode())
from html import escape
instructions = ['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Review instructions</title><style>body{margin:auto;max-width:740px;padding:20px;color:#103d37;font:17px/1.6 system-ui}</style>']
for line in (root/'tools/review-instructions.md').read_text().splitlines():
    if line:
        tag = 'h2' if line.startswith('##') else 'h1' if line.startswith('#') else 'p'
        instructions.append(f'<{tag}>{escape(line.lstrip("# "))}</{tag}>')
files['Instructions.html'] = '\n'.join(instructions).encode()
files['SHA256SUMS'] = ''.join(f'{hashlib.sha256(data).hexdigest()}  {name}\n'
                              for name,data in files.items()).encode()
with zipfile.ZipFile(out/'Homer-Final-Review.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for name,data in files.items():
        path = packet / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        archive.writestr('Final-Review/'+name,data)
