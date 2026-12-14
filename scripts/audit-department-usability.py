"""Inventory each registered route. HTML measures describe source order, not rendered height."""
import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]


class Profile(HTMLParser):
    def __init__(self):
        super().__init__()
        self.sections = []
        self.links = []
        self.tables = self.captions = self.downloads = self.controls = self.h1 = 0
        self.first_table = None
        self.nav = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'nav':
            self.nav = 'contents' in a.get('class', '').split()
        if tag == 'h2' and a.get('id'):
            self.sections.append(a['id'])
        if tag == 'h1':
            self.h1 += 1
        if tag == 'table':
            self.tables += 1
            if self.first_table is None:
                self.first_table = len(self.sections)
        if tag == 'caption':
            self.captions += 1
        if tag == 'a' and self.nav and a.get('href', '').startswith('#'):
            self.links.append(a['href'][1:])
        if tag == 'a' and 'download' in a:
            self.downloads += 1
        if tag in ('button', 'select', 'summary', 'input') or tag == 'a' and 'href' in a:
            self.controls += 1

    def handle_endtag(self, tag):
        if tag == 'nav':
            self.nav = False


def scan():
    orgs = json.loads((ROOT/'assets/department-pages.json').read_text())['organizations']
    aliases = json.loads((ROOT/'data/department-duplicate-routes.json').read_text())['routes']
    for org in orgs:
        path = org['path']
        source = (ROOT/path/'index.html').read_text()
        # Some legacy topic routes retain a complete fallback profile after the redirect.
        moved = re.search(r'''location[.]replace[(](?:new URL[(])?["']\.\./([a-z0-9-]+/)["']''', source)
        if org['id'] in aliases or moved:
            dest = aliases[org['id']] + '/' if org['id'] in aliases else moved[1]
            yield dict(route=path, language='both', kind='redirect', destination=dest,
                       issue='' if moved and moved[1] == dest and (ROOT/dest/'index.html').is_file() and 'location.search+location.hash' in source
                       and '/'+dest+'"' in source else 'Check redirect')
            continue
        for lang, other in [('en', 'fr'), ('fr', 'en')]:
            part = source.split('id="lang-'+lang+'"', 1)
            content = part[-1].split('id="lang-'+other+'"')[0].split('</main>')[0] if len(part)>1 else ''
            page = Profile()
            page.feed(content)
            issues = []
            if page.h1 != 1 or not page.links:
                issues.append('Check title or contents')
            if 'gc-shared-shell.js' not in source:
                issues.append('Missing shared navigation')
            if page.tables != page.captions:
                issues.append('Check table captions')
            if set(page.links) - set(page.sections):
                issues.append('Check contents targets')
            yield dict(route=path, kind='specialist' if org['specialized'] else 'standard',
                       language=lang, sections=len(page.sections), menu_links=len(page.links),
                       tables=page.tables, first_table_section=page.first_table,
                       controls=page.controls, download_links=page.downloads,
                       guide_before_first_table=bool(page.first_table and
                           {'data-guide','guide-donnees'}.intersection(page.sections[:page.first_table-1])),
                       issue=' | '.join(issues))


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--output', required=True, type=Path)
    opts = args.parse_args()
    rows = list(scan())
    with opts.output.open('w', encoding='utf-8-sig', newline='') as out:
        writer = csv.DictWriter(out, lineterminator='\n', fieldnames=list(dict.fromkeys(k for row in rows for k in row)))
        writer.writeheader()
        writer.writerows(rows)
    print(Counter(row['kind'] for row in rows), Counter(row['issue'] for row in rows if row['issue']))

    for lang in ('en','fr'):
        profiles = [r for r in rows if r['language']==lang]
        print(lang, len(profiles), 'profiles, guide before first source table',
              sum(r['guide_before_first_table'] for r in profiles),
              'profiles with at least 100 source controls',
              sum(r['controls']>=100 for r in profiles))
    if any(row['issue'] for row in rows):
        raise SystemExit('Review the route-specific issues in the audit CSV')
