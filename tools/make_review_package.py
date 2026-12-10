#!/usr/bin/env python3
"""Build CHATGPT-FINAL-REVIEW.zip (review package) and juragan-source-clean.zip (git archive of HEAD).
Usage: python tools/make_review_package.py [outdir]. No secrets: scans for obvious key patterns and aborts."""
import sys, re, zipfile, subprocess, hashlib, json
from pathlib import Path
root = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist-review'
out.mkdir(parents=True, exist_ok=True)
head = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
include = ['reports/CHATGPT-FINAL-REVIEW.md', 'reports/STATE.json', 'docs/subsystem-registry.json', 'docs/EVENT-CATALOG.json',
           'docs/UI-COMMAND-MAP.json', 'docs/CHANGELOG.md', 'docs/OWNER-FEEDBACK.md', 'docs/RELEASE-GATES.md', 'docs/ADR-0001-runtime.md',
           'docs/DESIGN-V37-LIFE-EVENTS.md']
files = [root / p for p in include if (root / p).exists()]
files += [p for p in (root / 'docs/security').glob('*.md')]
for sp in sorted((root / 'reports/sprints').glob('*')):
    for p in sp.rglob('*'):
        if p.is_file() and p.stat().st_size < 3_000_000 and p.suffix.lower() in ('.md', '.json', '.log', '.txt', '.png', '.err'):
            files.append(p)
pat = re.compile(r'(AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{30,})')
for p in files:
    if p.suffix.lower() != '.png' and pat.search(p.read_text(encoding='utf-8', errors='ignore')):
        sys.exit(f'secret-like pattern in {p}; aborting')
manifest = {'head': head, 'files': []}
zp = out / 'CHATGPT-FINAL-REVIEW.zip'
with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in files:
        rel = p.relative_to(root).as_posix()
        z.write(p, rel)
        manifest['files'].append({'path': rel, 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()})
    z.writestr('MANIFEST.json', json.dumps(manifest, indent=1))
src = out / 'juragan-source-clean.zip'
subprocess.check_call(['git', 'archive', '--format=zip', '-o', str(src), 'HEAD'], cwd=root)
for f in (zp, src):
    print(f, f.stat().st_size // 1024, 'KB', hashlib.sha256(f.read_bytes()).hexdigest()[:16])
