#!/usr/bin/env python3
"""Validate department-level reading extracts and expose reproducible barrier source cells.
Only published, exact organization cells are used. Suppressed cells stay suppressed.
"""
import csv
import re
import html
import base64
import gzip
import hashlib
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
index = json.loads((ROOT / 'assets/department-profile-index.json').read_text())
result = []
for name, rec in index['organizations'].items():
    payload = gzip.decompress(base64.b64decode((ROOT / rec['path']).read_text()))
    assert hashlib.sha256(payload).hexdigest() == rec['sha256'], name
    profile = json.loads(payload)
    assert profile['organization'] == name and profile['period'] == '2024', name
    overall = profile['overall']
    result.append([name, profile['fr'], *[overall.get(q, ['', '']) for q in ('Q72', 'Q86', 'Q87', 'Q88')]])
assert len(result) == len(index['organizations'])

print('BARRIER SOURCE AUDIT: verified', len(result), 'organization profiles and conditional question bases')
# Verify the static bilingual HTML and CSV against each exact source cell.
csv_path = ROOT / 'barrier-comparisons/pses-2024-organization-source-cells.csv'
with csv_path.open(newline='', encoding='utf-8') as stream:
    rows = list(csv.DictReader(stream))
assert len(rows) == len(result)
by_name = {r['organization']: r for r in rows}
assert len(by_name) == len(rows)
page = (ROOT / 'barrier-comparisons/index.html').read_text()
for lang in ('en', 'fr'):
    for j, q in enumerate(('Q72', 'Q86', 'Q87', 'Q88'), start=2):
        section = re.search(r'<section id="' + lang + '-' + q.lower() + r'">.*?</section>', page, re.S)
        assert section, (lang, q)
        published = {}
        for org, rate, base in re.findall(r'<tr data-source-org="([^"]+)"><th scope="row">.*?</th><td>([^<]+)</td><td>([^<]+)</td>', section.group(), re.S):
            name = html.unescape(org)
            assert name not in published, (lang, q, name)
            published[name] = (html.unescape(rate).replace(' ', '').rstrip('%'), html.unescape(base))
        expected = {}
        for row in result:
            name, french = row[:2]
            v, n = row[j]
            stored = by_name[name]
            assert stored[q] == v and stored[q+'_n'] == n, (name, q)
            assert stored['organization_fr'] == french and stored['period'] == '2024'
            assert stored['profile_source'] == index['organizations'][name]['path']
            if re.fullmatch(r'\d+(?:\.\d+)?', v):
                expected[name] = (v, n or '–')
        assert published == expected, (lang, q, len(published), len(expected))
        print('STATIC BARRIER TABLE:', lang, q, len(published), 'exact source rows')
print('PASS: static bilingual barrier comparison and 92-row source CSV agree with the original profiles.')

# Public service comparators shown beside each measure must equal the published source rows.
src = ROOT / 'data/open-canada-2026-11/pses-2024/subset-1-sous-ensemble-1.csv.gz'
fields = {'Q72': 'POSITIVE', 'Q86': 'ANSWER1', 'Q87': 'POSITIVE', 'Q88': 'POSITIVE'}
ps = {}
with gzip.open(src, 'rt', encoding='latin-1', newline='') as stream:
    for r in csv.DictReader(stream):
        if r['QUESTION'] in fields and r['SURVEYR'] == '2024' and r['DEMCODE'] == '' and r['LEVEL1ID'] == '00' and r['DEPT_E'].strip() == 'Public Service':
            ps[r['QUESTION']] = (r[fields[r['QUESTION']]].strip(), r['ANSCOUNT'].strip())
assert set(ps) == set(fields), ps
tbs = json.loads((ROOT / 'data/tbs-departmental-representation-2017-2025.json').read_text())['orgs']['Public Service']
women = json.loads((ROOT / 'data/tbs-women-departmental-2025.json').read_text())['orgs']['Total']
rep = {'w': (women['representation'], women['wfa'])}
for g in 'idv':
    rep[g] = tuple(tbs[g]['2025'][2:4])
for lang in ('en', 'fr'):
    for q in fields:
        tag = re.search(r'<div class="bc-chart" data-bc-chart data-bc-kind="survey" data-ps-value="([^"]+)" data-ps-base="([^"]+)"', re.search(r'<section id="' + lang + '-' + q.lower() + r'">.*?</section>', page, re.S).group())
        assert (tag[1], tag[2]) == ps[q], (lang, q, tag.groups(), ps[q])
    for g, (r_, a_) in rep.items():
        tag = re.search(r'data-bc-kind="rep" data-ps-value="([^"]+)" data-ps-avail="([^"]+)"', re.search(r'<section id="' + lang + '-rep-' + g + r'">.*?</section>', page, re.S).group())
        assert (float(tag[1]), float(tag[2])) == (r_, a_), (lang, g, tag.groups(), (r_, a_))
print('PASS: public service comparators match the 2024 PSES Public Service row and the 2025 Treasury Board total rows.')
