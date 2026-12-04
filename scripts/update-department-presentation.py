#!/usr/bin/env python3
"""Preservation-first update of the shared presentation on existing department profiles.

No full-page reconstruction, copied departmental data, registry changes, or
redirect rewrites. Default mode reports candidate changes without writing.
The explicit --write mode is for a reviewed development branch, never main.
"""
import argparse
import importlib.util
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('shared_shell', ROOT / 'scripts/apply-shared-shell.py')
SHELL = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SHELL)
TAG = re.compile(r'<(?:link|script)\b[^>]*\bdata-gce-shared-shell=["\'](?:css|js)["\'][^>]*>(?:\s*</script>)?', re.I)
# Strip only the two marked shared-shell elements for exact comparison.
def preserved_content(text):
    return TAG.sub('', text)

def candidate(path, original):
    if not SHELL.eligible(path, original):
        return original
    updated = SHELL.apply(path, original)
    if updated.count(SHELL.MARK) != 2:
        raise ValueError(f'{path}: missing or duplicate shared-shell elements')
    if preserved_content(original) != preserved_content(updated):
        raise ValueError(f'{path}: unexpected content change outside shared-shell tags')
    # Do not accept changes to any existing body text, markup or embedded data.
    body = re.compile(r'<body\b[\s\S]*?</body\s*>', re.I)
    before, after = body.search(original), body.search(updated)
    if not before or not after or before.group(0) != after.group(0):
        raise ValueError(f'{path}: body content changed or could not be located')
    return updated

def plan():
    registry = json.loads((ROOT / 'assets/department-pages.json').read_text(encoding='utf-8'))
    seen = set()
    changes, preserved, skipped = [], [], []
    for entry in registry['organizations']:
        relative = Path(entry['path']) / 'index.html'
        path = (ROOT / relative).resolve()
        if not path.is_relative_to(ROOT) or path in seen:
            raise ValueError(f'invalid or duplicate registered path: {relative}')
        seen.add(path)
        original = path.read_bytes().decode('utf-8')
        if entry['id'] in registry.get('redirects', {}) or not SHELL.eligible(path, original):
            skipped.append(relative.as_posix())
            continue
        updated = candidate(path, original)
        if candidate(path, updated) != updated:
            raise ValueError(f'{relative}: update is not idempotent')
        preserved.append(relative.as_posix())
        if original != updated:
            changes.append((path, original, updated))
    return changes, preserved, skipped

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Apply only verified presentation changes on a development branch.')
    args = parser.parse_args()
    if args.write:
        branch = subprocess.run(['git','branch','--show-current'],cwd=ROOT,text=True,capture_output=True,check=True).stdout.strip()
        if not branch or branch == 'main':
            raise SystemExit('Use a development branch, not main or a detached checkout.')
        if subprocess.check_output(['git','status','--porcelain'],cwd=ROOT,text=True).strip():
            raise SystemExit('Use a clean development branch.')
    changes, preserved, skipped = plan()
    if args.write:
        for path, old, new in changes:
            if path.read_bytes().decode('utf-8') != old:
                raise SystemExit(f'Profile changed during planning: {path}')
        for path, old, new in changes:
            path.write_bytes(new.encode('utf-8'))
    print(json.dumps({'profiles_checked':len(preserved),'redirects_or_ineligible_skipped':skipped,
        'changed_candidates':[str(p.relative_to(ROOT)) for p,_,_ in changes],
        'body_and_non_shell_content_preserved':True,'wrote_profiles':args.write},ensure_ascii=False))

if __name__ == '__main__':
    main()
