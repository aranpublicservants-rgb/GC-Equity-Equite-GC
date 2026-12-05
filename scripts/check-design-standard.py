#!/usr/bin/env python3
"""Enforce the structural rules of docs/DESIGN-STANDARD.md on every published page.

Each visitor page must declare its language, character set, viewport and title, have a
main landmark, give every image a text alternative, and load the shared GC Equity shell
(except separately managed network pages). Redirect pages and archived source pages are
not checked. The three reviewed native alias pages are exempt only from loading the
shared shell. Run from check-site.py.
"""
import hashlib, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKIP = ('archive-source/', 'lib/', 'vendor/', 'node_modules/', 'tests/')
SEPARATE = ('racialized-executives/',)
# These exact legacy pages contain only a reviewed head redirect and native
# English/French links. Pin their complete bytes, including the canonical URL:
# /departments/ -> /index.html#department-data, /departments/dfo/ -> /dfo/,
# and /departments/dnd/ -> /dnd/. Any edit must be reviewed before updating a
# pin. Only the shared-shell requirement is waived; RULES always still apply.
REVIEWED_NATIVE_ALIASES = {
    'departments/index.html': 'c090098c5f08164147140a11a1406b07074f8fa918a4dbea7eeedf362e921c65',
    'departments/dfo/index.html': '28d097350da9ef5a69f9e58cb7b40d1e7466d518b4415454dd53064bab12a14e',
    'departments/dnd/index.html': 'ee77f9807d6adc7835599f52611e6d2792d5b2a3a3d677aa560a93902d070488',
}


def is_reviewed_native_alias(name):
    expected = REVIEWED_NATIVE_ALIASES.get(name)
    return expected is not None and hashlib.sha256((ROOT / name).read_bytes()).hexdigest() == expected


RULES = {
    'language declared on <html>': lambda s: re.search(r'<html[^>]*\blang=["\']?(en|fr)', s, re.I),
    'character set declared': lambda s: 'charset' in s[:1000].lower(),
    'mobile viewport declared': lambda s: re.search(r'<meta[^>]+name=["\']viewport', s, re.I),
    'page title present': lambda s: re.search(r'<title[^>]*>\s*\S', s, re.I),
    'main landmark present': lambda s: re.search(r'<main[\s>]|role=["\']main', s, re.I),
    'every image has alt text': lambda s: not re.search(r'<img(?![^>]*\balt=)[^>]*>', s, re.I),
}
failures = []
pages = 0
for name in subprocess.check_output(['git', 'ls-files', '*.html'], cwd=ROOT, text=True).split():
    if name.startswith(SKIP):
        continue
    s = (ROOT / name).read_text(encoding='utf-8', errors='replace')
    if re.search(r'http-equiv=["\']?refresh', s, re.I) or s.lstrip().lower().startswith('<!-- source'):
        continue
    pages += 1
    for rule, ok in RULES.items():
        if not ok(s):
            failures.append(f'{name}: {rule}')
    has_shell = s.count('data-gce-shared-shell') == 2
    if name.startswith(SEPARATE):
        if has_shell:
            failures.append(f'{name}: separately managed page must not carry GC Equity navigation')
    elif not has_shell and not is_reviewed_native_alias(name):
        failures.append(f'{name}: shared GC Equity shell missing')
print(f'DESIGN STANDARD: {pages} pages checked, {len(failures)} problems')
for f in failures[:50]:
    print('DESIGN-STANDARD:', f)
sys.exit(1 if failures else 0)
