#!/usr/bin/env python3
"""Read-only inventory of potential HTML forwarding pages; never authorizes deletion."""
import argparse
import json
import re
import runpy
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

AUDIT = runpy.run_path(str(Path(__file__).with_name('audit-route-retirement.py')))
ROOT = AUDIT['ROOT']
SKIP = AUDIT['SKIP'] | AUDIT['MAINTENANCE']
local_route = AUDIT['local_route']
canonical = AUDIT['canonical']


class ForwardingPage(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refresh, self.canonical, self.links, self.scripts = [], [], [], []
        self.inline = []
        self.in_script = False
        self.flags = set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta' and (a.get('http-equiv') or '').lower() == 'refresh':
            m = re.search(r'\burl\s*=\s*(.+)', a.get('content') or '', re.I)
            if m:
                self.refresh.append(m.group(1).strip(" '\""))
        if tag == 'link' and 'canonical' in (a.get('rel') or '').lower().split():
            if a.get('href'):
                self.canonical.append(a['href'])
        if tag == 'a' and a.get('href'):
            self.links.append(a['href'])
        if tag == 'script':
            self.in_script = True
            if a.get('src'):
                self.scripts.append(a['src'])
        if tag in {'table', 'form', 'iframe', 'canvas', 'video', 'audio', 'input', 'select', 'textarea', 'button'}:
            self.flags.add('interactive-or-data-markup')
        if any(k.startswith(('data-gce-wave', 'data-gce-placement', 'data-gce-views')) for k in a):
            self.flags.add('embedded-evidence')

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False

    def handle_data(self, value):
        if self.in_script:
            self.inline.append(value)


def discover(root, paths):
    tracked = set(paths)
    rows, errors = [], []
    scanned = 0
    for rel in sorted(tracked):
        p = Path(rel)
        if p.suffix.lower() != '.html' or SKIP.intersection(p.parts):
            continue
        scanned += 1
        try:
            page = ForwardingPage()
            page.feed((root / p).read_text(encoding='utf-8-sig'))
        except (OSError, UnicodeError, ValueError) as exc:
            errors.append({'file': rel, 'error': str(exc)})
            continue
        inline = '\n'.join(page.inline)
        redirects = bool(re.search(r'\b(?:window\.)?location\s*\.\s*(?:replace|assign)\s*\(', inline))
        if not page.refresh and not redirects:
            continue  # canonical tags on normal pages are not redirects
        route = canonical(rel)
        flags = set(page.flags)
        # Canonical links are hints; retain the original query/fragment evidence.
        hints = [{'kind': kind, 'value': v, 'route': local_route(v, rel)}
                 for kind, vals in [('refresh', page.refresh), ('canonical', page.canonical), ('fallback', page.links)]
                 for v in vals if not v.startswith('#')]
        destinations = {h['route'] for h in hints if h['route'] is not None and h['route'] != route}
        if any(h['route'] is None for h in hints):
            flags.add('external-or-unresolved-link')
        if any(h['route'] == route for h in hints):
            flags.add('self-reference')
        if len(destinations) != 1:
            flags.add('multiple-or-unresolved-destinations')
        missing = sorted(d for d in destinations if
                         (d + 'index.html' if not d or d.endswith('/') else d) not in tracked
                         and (d + '/index.html') not in tracked)
        if missing:
            flags.add('missing-tracked-destination')
        if any(re.search(r'\.(csv|xlsx?|pdf|zip|gz|json)(?:[?#]|$)', v, re.I) for v in page.links):
            flags.add('download-or-source-file')
        if page.scripts:
            flags.add('external-script-review')
        if redirects and re.search(r'location\.(?:search|hash)|URLSearchParams|searchParams|history\.replaceState|localStorage', inline):
            flags.add('query-or-fragment-behaviour')
        if any(urlsplit(h['value']).query or urlsplit(h['value']).fragment for h in hints):
            flags.add('query-or-fragment-destination')
        if p.name == 'index.html' and p.parent != Path('.'):
            prefix = p.parent.as_posix() + '/'
            if any(x.startswith(prefix) and x != rel for x in tracked):
                flags.add('other-files-in-directory')
        rows.append({'route': route, 'file': rel, 'refresh': page.refresh, 'canonical': page.canonical,
                     'fallback_links': page.links, 'inline_redirect': redirects,
                     'destination_hints': hints, 'missing_destinations': missing,
                     'review_flags': sorted(flags)})
    targets = {r['route'] for r in rows if r['route']}
    # The existing audit skips candidate pages themselves, so separately review
    # links between forwarding pages using the destination hints above.
    refs = AUDIT['audit'](root, tracked, targets)
    for row in rows:
        row['visitor_reference_candidates'] = sum(f['route'] == row['route'] and not f['maintenance'] for f in refs['findings'])
        row['maintenance_reference_candidates'] = sum(f['route'] == row['route'] and f['maintenance'] for f in refs['findings'])
    return {'html_scanned': scanned, 'forwarding_candidates': len(rows),
            'candidates': rows, 'scan_errors': errors, 'reference_audit': refs,
            'limits': 'Static signals only, not proof of redirect-only content or permission to delete. Review unique fallback content, source links, language, dynamic URLs, candidate-to-candidate links and rendered behavior.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    result = discover(ROOT, AUDIT['git_paths'](ROOT, 'ls-files', '-z'))
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return int(bool(result['scan_errors'] or result['reference_audit']['scan_errors']))


if __name__ == '__main__':
    raise SystemExit(main())
