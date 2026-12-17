#!/usr/bin/env python3
"""Preservation-first update of the shared presentation on existing department profiles.

No full-page reconstruction, copied departmental data, registry changes, or
redirect rewrites. Default mode reports candidate changes without writing.
The explicit --write mode is for a reviewed development branch, never main.
"""
import argparse
import importlib.util
import json
import collections
import os
from html.parser import HTMLParser
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('shared_shell', ROOT / 'scripts/apply-shared-shell.py')
SHELL = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SHELL)
# The only exempted markup is a verified pair of external shell assets in <head>.
# Never exempt arbitrary inline code, unrelated links or extra attributes.
TAG = re.compile(r'<link\b[^>]*\bdata-gce-shared-shell=["\x27][^"\x27]+["\x27][^>]*>|<script\b[^>]*\bdata-gce-shared-shell=["\x27][^"\x27]+["\x27][^>]*>\s*</script\s*>', re.I)
HEAD = re.compile(r'<head\b[^>]*>[\s\S]*?</head\s*>', re.I)

class Markup(HTMLParser):
    def __init__(self, raw):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.ids = set()
        self.sections = set()
        self.scripts = set()
        self.feed(raw)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, attrs))
        if a.get('id'):
            self.ids.add(a['id'])
        if tag == 'section':
            self.sections.update(filter(None, (a.get('id'), a.get('aria-labelledby'))))
        if tag == 'script' and a.get('src'):
            self.scripts.add(a['src'].split('?')[0].rsplit('/', 1)[-1])

def validate_shell(path, text, required=False):
    count = text.count(SHELL.MARK)
    if not count and not required:
        return
    matches = list(TAG.finditer(text))
    head = HEAD.search(text)
    if count != 2 or len(matches) != 2 or not head:
        raise ValueError(f'{path}: invalid or duplicate shared-shell elements')
    rel = os.path.relpath(ROOT, path.parent).replace(os.sep, '/')
    seen = set()
    for match in matches:
        if not (head.start() <= match.start() < match.end() <= head.end()):
            raise ValueError(f'{path}: shared-shell element outside head')
        tags = Markup(match.group()).tags
        if len(tags) != 1:
            raise ValueError(f'{path}: unexpected shared-shell markup')
        tag, attrs = tags[0]
        a = dict(attrs)
        kind = a.get(SHELL.MARK)
        if kind in seen or len(a) != len(attrs):
            raise ValueError(f'{path}: duplicated shared-shell asset or attribute')
        seen.add(kind)
        if kind == 'css' and tag == 'link':
            key, suffix, expected = 'href', 'css', {'rel', 'href', SHELL.MARK}
            valid = a.get('rel') == 'stylesheet'
        elif kind == 'js' and tag == 'script':
            key, suffix, expected = 'src', 'js', {'src', 'defer', SHELL.MARK}
            valid = a.get('defer') in (None, '', 'defer')
        else:
            raise ValueError(f'{path}: unknown shared-shell asset')
        if not valid or set(a) != expected or not re.fullmatch(
                re.escape(rel + '/gc-shared-shell.' + suffix) + r'(?:\?v=[A-Za-z0-9._-]+)?', a.get(key) or ''):
            raise ValueError(f'{path}: unapproved shared-shell URL or attributes')

def preserved_content(text):
    return TAG.sub('', text)

def candidate(path, original):
    if not SHELL.eligible(path, original):
        return original
    validate_shell(path, original)
    updated = SHELL.apply(path, original)
    validate_shell(path, updated, required=True)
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
        if entry['id'] in registry.get('redirects', {}):
            skipped.append(entry['id'] + '/ (retired duplicate address)')
            continue
        relative = Path(entry['path']) / 'index.html'
        path = (ROOT / relative).resolve()
        if not path.is_relative_to(ROOT) or path in seen:
            raise ValueError(f'invalid or duplicate registered path: {relative}')
        seen.add(path)
        original = path.read_bytes().decode('utf-8')
        if not SHELL.eligible(path, original):
            skipped.append(relative.as_posix())
            continue
        updated = candidate(path, original)
        if candidate(path, updated) != updated:
            raise ValueError(f'{relative}: update is not idempotent')
        preserved.append(relative.as_posix())
        if original != updated:
            changes.append((path, original, updated))
    return changes, preserved, skipped

def inventory():
    """Report structural feature differences; never infer data availability."""
    registry = json.loads((ROOT / 'assets/department-pages.json').read_text(encoding='utf-8'))
    profiles = []
    for entry in registry['organizations']:
        if entry['id'] in registry.get('redirects', {}):
            continue
        path = ROOT / entry['path'] / 'index.html'
        raw = path.read_bytes().decode('utf-8')
        if not SHELL.eligible(path, raw):
            continue
        doc = Markup(raw)
        registered = entry.get('sections', [])
        profiles.append({
            'id': entry['id'], 'path': entry['path'], 'en': entry['en'], 'fr': entry['fr'],
            'specialized': bool(entry.get('specialized')),
            'registered_sections': registered,
            'registered_targets_not_found': sorted(set(registered) - doc.ids - doc.sections),
            'section_targets': sorted(doc.sections),
            'bilingual_panel_ids': {'en': 'lang-en' in doc.ids, 'fr': 'lang-fr' in doc.ids},
            'scripts': sorted(doc.scripts),
        })
    counts = collections.Counter(k for profile in profiles for k in profile['registered_sections'])
    return {'profiles': profiles, 'registered_section_counts': dict(sorted(counts.items())),
            'profiles_with_unmatched_registered_targets': sum(bool(p['registered_targets_not_found']) for p in profiles),
            'note': 'Structural inventory only. An absent section or script is a review lead, not proof of missing published data. Preserve unique sections and verify exact employer, source and population before adding evidence.'}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Apply only verified presentation changes on a development branch.')
    parser.add_argument('--report', type=Path, help='Write a read-only structural coverage report outside the repository.')
    args = parser.parse_args()
    if args.report and args.report.resolve().is_relative_to(ROOT):
        raise SystemExit('Choose a report path outside the repository.')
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
    if args.report:
        report = inventory()
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(json.dumps({k: v for k, v in report.items() if k != 'profiles'}, ensure_ascii=False))
    print(json.dumps({'profiles_checked':len(preserved),'redirects_or_ineligible_skipped':skipped,
        'changed_candidates':[str(p.relative_to(ROOT)) for p,_,_ in changes],
        'body_and_non_shell_content_preserved':True,'wrote_profiles':args.write},ensure_ascii=False))

if __name__ == '__main__':
    main()
