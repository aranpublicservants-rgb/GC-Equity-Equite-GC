#!/usr/bin/env python3
"""Check every Open Government Portal link on visitor pages against the portal's own catalogue.

For each dataset, information page or resource linked from a page (open.canada.ca or ouvert.canada.ca),
the portal's public catalogue API is asked whether the record still exists. A resource link is broken
when its dataset no longer lists that resource. Writes a Markdown report and exits 1 when a record is
missing. Needs network access; uses no paid service.

Usage: python3 scripts/check-open-government-links.py [report.md]
"""
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP_DIRS = {'.git', 'node_modules', 'archive-source'}
API = 'https://open.canada.ca/data/api/3/action/package_show?id='
UUID = r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
LINK = re.compile(r'https?://(?:open|ouvert)\.canada\.ca/data/(?:en/|fr/)?(?:dataset|info)/(' + UUID + r')(?:/resource/(' + UUID + r'))?')


def visitor_files():
    for path in ROOT.rglob('*'):
        if path.suffix not in ('.html', '.js') or not path.is_file():
            continue
        if SKIP_DIRS.intersection(path.relative_to(ROOT).parts):
            continue
        yield path


def collect():
    datasets, resources = {}, {}
    for path in visitor_files():
        text = path.read_text(encoding='utf-8', errors='replace')
        rel = str(path.relative_to(ROOT))
        for m in LINK.finditer(text):
            datasets.setdefault(m.group(1), set()).add(rel)
            if m.group(2):
                resources.setdefault((m.group(1), m.group(2)), set()).add(rel)
    return datasets, resources


def package(dataset_id):
    req = urllib.request.Request(API + dataset_id, headers={'User-Agent': 'GC-Equity-open-government-link-check'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r).get('result')
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            err = e
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            err = e
        time.sleep(3 * (attempt + 1))
    raise RuntimeError(f'{dataset_id}: catalogue not reached ({err})')


def main():
    out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    datasets, resources = collect()
    missing_ds, missing_res, unreached, titles = [], [], [], {}
    for ds in sorted(datasets):
        try:
            pkg = package(ds)
        except RuntimeError as e:
            unreached.append(str(e))
            continue
        if pkg is None:
            missing_ds.append(ds)
            continue
        titles[ds] = pkg.get('title') or ''
        have = {r.get('id') for r in pkg.get('resources', [])}
        for (d, res), pages in sorted(resources.items()):
            if d == ds and res not in have:
                missing_res.append((ds, res))
    lines = ['# Open Government Portal links', '',
             f'Checked {len(datasets)} datasets or information pages and {len(resources)} resource links '
             'on visitor pages against the portal catalogue.', '']
    if missing_ds:
        lines += ['## Records the portal no longer has', '']
        lines += [f'- `{d}` linked from: {", ".join(sorted(datasets[d]))}' for d in missing_ds]
        lines.append('')
    if missing_res:
        lines += ['## Resources no longer listed in their dataset', '']
        lines += [f'- `{d}/resource/{r}` ({titles.get(d, "")}) linked from: {", ".join(sorted(resources[(d, r)]))}'
                  for d, r in missing_res]
        lines.append('')
    if unreached:
        lines += ['## Not reached (not counted as broken)', ''] + [f'- {u}' for u in unreached] + ['']
    if not (missing_ds or missing_res):
        lines.append('No missing records.')
    report = '\n'.join(lines) + '\n'
    print(report)
    if out:
        out.write_text(report, encoding='utf-8')
    return 1 if (missing_ds or missing_res) else 0


if __name__ == '__main__':
    sys.exit(main())
