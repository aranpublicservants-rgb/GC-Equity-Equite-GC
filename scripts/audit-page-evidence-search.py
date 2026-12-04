#!/usr/bin/env python3
"""Inventory visitor routes and flag evidence/search review candidates, without editing data."""
import argparse
import csv
import json
import re
import subprocess
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
TECHNICAL = {'assets', 'data', 'tests', 'archive-source', 'lib', 'vendor', 'dist', 'qa-screenshots'}
PATTERNS = {
    'employee-survey': r'\bpses\b|public service employee survey|sondage auprès des fonctionnaires|\bsaff\b',
    'staffing-survey': r'\bsnps\b|\bfsnps\b|staffing and non-partisanship survey|sondage sur la dotation et l[’\x27]impartialité',
    'representation': r'workforce representation|representation in the workforce|représentation dans l[’\x27]effectif|employment equity representation|org-representation',
    'branch-survey': r'pses.*branch|branch.*pses|branch-survey|gce-branch-output|branch-results|branch-equity\.html',
    'workplace-evidence': r'\bbarrier-comparisons\b|where-data-agree\.html|department-evidence-explorer|\bq(58|65|86|87)\b',
}
FINDER = {
    'shared-shell': r'data-gce-shared-shell',
    'assistant-catalogue': r'gc-data-assistant(?:-flow)?\.js|id=["\x27]gce-guided-finder',
    'local-search': r'gc-local-search\.js|id=["\x27]gce-local-search',
    'workspace-search': r'gc-workspace\.js|gcw-search-button',
    'semantic-search': r'gc-(?:neural|semantic)-search|Search by meaning',
    'page-assistant': r'gce-data-assistant|gce-department-guide|guide-main|career-ai|chatLauncher|id=["\x27](?:assistant|chat-panel|assistant-panel)',
    'page-query-control': r'type=["\x27]search["\x27]',
}

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = []
        self.in_title = False
        self.headings = 0
        self.tables = 0
        self.urls = []
        self.refresh = False
        self.canonical = ''
        self.lang = ''

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'title':
            self.in_title = True
        if tag in ('h1', 'h2', 'h3'):
            self.headings += 1
        if tag == 'table':
            self.tables += 1
        if tag in ('a', 'script', 'link'):
            u = a.get('href') or a.get('src')
            if u:
                self.urls.append(u)
        if tag == 'meta' and a.get('http-equiv', '').lower() == 'refresh':
            self.refresh = True
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical = a.get('href', '')
        if tag == 'html':
            self.lang = a.get('lang', '')

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title.append(data)


def read(rel):
    return json.loads((ROOT / rel).read_text(encoding='utf-8'))


def route_file(route):
    p = unquote(urlsplit(route).path).lstrip('/')
    return 'index.html' if p in ('', './') else p + 'index.html' if p.endswith('/') else p


def public_path(file):
    return file[:-10] if file.endswith('/index.html') else '' if file == 'index.html' else file


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', required=True)
    parser.add_argument('--summary', required=True)
    args = parser.parse_args()
    registry = read('website-directory/routes.json')
    groups = defaultdict(set)
    for entry in registry:
        groups[route_file(entry['path'])].add(entry['group'])
    departments = {route_file(o['path']): o for o in read('assets/department-pages.json')['organizations']}
    datasets = read('assets/assistant-catalogue.json')['datasets']
    by_org = defaultdict(list)
    for d in datasets:
        if not d.get('orgField'):
            continue
        for org in d.get('organizations', []):
            by_org[org].append(d)
    tracked = subprocess.check_output(['git', 'ls-files', '-z', '--', '*.html'], cwd=ROOT).decode().split('\0')
    counts, priorities, classes = Counter(), Counter(), Counter()
    rows = []
    for file in sorted(filter(None, tracked)):
        path = ROOT / file
        raw = path.read_text(encoding='utf-8')
        doc = Page()
        doc.feed(raw)
        parts = Path(file).parts
        kind = 'visitor'
        if any(part in TECHNICAL or part.startswith('.') for part in parts[:-1]) or file == '404.html':
            kind = 'technical'
        elif doc.refresh or (doc.headings <= 1 and len(raw) < 5500 and re.search(r'location\.(?:replace|assign)\(', raw)):
            kind = 'redirect'
        elif not re.search(r'<body(?:\s[^>]*)?>', raw, re.I):
            kind = 'non-visitor'
        elif parts[0] == 'racialized-executives':
            kind = 'independent-in-repo'
        org = departments.get(file)
        families = [k for k, pattern in PATTERNS.items() if re.search(pattern, raw, re.I)]
        finder = [k for k, pattern in FINDER.items() if re.search(pattern, raw, re.I)]
        exact = by_org.get((org or {}).get('name_en') or (org or {}).get('name') or (org or {}).get('en'), [])
        linked_downloads = sorted({u for u in doc.urls if re.search(r'\.(?:csv|xlsx|parquet|json)(?:\.gz)?$', urlsplit(u).path, re.I)})
        present = groups.get(file, set())
        lead = 'not-applicable'
        if kind == 'visitor':
            if org:
                lead = 'check-organization-scope-and-deep-links'
            elif present & {'equity', 'comparisons'} or file.startswith(('communities/', 'women-femmes/', 'pride-fierte/', 'racialized-racises/')):
                lead = 'check-group-or-issue-evidence'
            elif present & {'rights', 'systemic'}:
                lead = 'check-issue-evidence-where-relevant'
            else:
                lead = 'keep-purpose-specific'
            for f in families:
                counts['visitor-signal:'+f] += 1
            for f in finder:
                counts['visitor-surface:'+f] += 1
            priorities[lead] += 1
        classes[kind] += 1
        rows.append({
            'path': file, 'public_route': public_path(file), 'title': ' '.join(''.join(doc.title).split()),
            'record_type': kind, 'directory_groups': '|'.join(sorted(present)),
            'source_signals': '|'.join(families), 'finder_signals': '|'.join(finder),
            'rendered_in_static_html_table_count': doc.tables, 'direct_download_links': len(linked_downloads),
            'catalogue_exact_org_scoped_records': len(exact) if org else '',
            'catalogue_org_scoped_survey_candidates': sum('experience' in d.get('topics', []) for d in exact) if org else '',
            'catalogue_org_scoped_representation_candidates': sum('representation' in d.get('topics', []) for d in exact) if org else '',
            'review_priority': lead, 'canonical_url': doc.canonical,
        })
    with Path(args.csv).open('w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys())
        w.writeheader()
        w.writerows(rows)
    result = {
        'revision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT).decode().strip(),
        'tracked_html': len(rows), 'directory_entries_including_section_links': len(registry),
        'catalogued_records': len(datasets), 'types': dict(classes), 'review_priorities': dict(priorities),
        'visitor_signal_counts': dict(counts),
        'scope': 'Static source signals only. These counts are not evidence of usable tables, query results, or missing data. A catalogue candidate requires an exact organization match and a published organization field; relevance and suppression still need verification.',
    }
    Path(args.summary).write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
