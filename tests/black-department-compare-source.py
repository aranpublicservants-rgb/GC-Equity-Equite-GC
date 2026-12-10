#!/usr/bin/env python3
"""Check communities/black/data/black-department-compare.json against the published extracts."""
import csv
import gzip
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(ROOT / 'scripts/build-black-department-compare.py'), '--check'], check=True)
d = json.loads((ROOT / 'communities/black/data/black-department-compare.json').read_text(encoding='utf-8'))
pm = json.loads((ROOT / 'public-service-employee-survey/data/meta.json').read_text(encoding='utf-8'))
qpos = {q['id']: i for i, q in enumerate(pm['questions'])}
src = json.loads((ROOT / 'isc/racialized-employees/data.json').read_text(encoding='utf-8'))
p = src['pses']
key_of = {q['id']: k for k, q in p['questions'].items()}
rows = {(r[0], str(r[1]), str(r[2])): r for r in p['rows']}
errors, checked = [], 0
for o in d['orgs']:
    raw = json.loads(gzip.open(ROOT / f'public-service-employee-survey/data/org-{o["id"]}.json.gz', 'rt', encoding='utf-8').read())
    for i, q in enumerate(d['questions']):
        b, a = o['v'][i]
        x = raw['groups']['Black'][qpos[q['id']]]
        y = raw['all'][''][qpos[q['id']]]
        if b is not None:
            if b != [x[7], x[9]] or b[1] == 0:
                errors.append(f'{o["en"]} {q["id"]} Black {b} != {x[7], x[9]}')
            checked += 1
        if a is not None and a != [y[7], y[9]]:
            errors.append(f'{o["en"]} {q["id"]} all')
# ISC and public service Black values equal the separate ISC EEINFODV extract.
for org_id, code in (('17', '17'), ('00', '0')):
    o = next(x for x in d['orgs'] if x['id'] == org_id)
    for i, q in enumerate(d['questions']):
        r = rows.get((code, '150', key_of[q['id']]))
        if o['v'][i][0] is not None and (not r or o['v'][i][0] != [r[10], r[16]]):
            errors.append(f'cross-check {org_id} {q["id"]}')
isc = next(x for x in d['orgs'] if x['id'] == '17')
if isc['yes'][1] != [15, 155] or isc['tbs'][-1] != [2025, 380, 8389, 4.5] or isc['snps']['STA_14A'][:2] != [26, 174]:
    errors.append('ISC headline values')
ps = d['orgs'][0]
if ps['tbs'][-1] != [2025, 13741, 266935, 5.1] or ps['yes'][1][0] != 15:
    errors.append('public service headline values')
snps = list(csv.DictReader(open(ROOT / 'data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv', encoding='utf-8-sig')))
for o in d['orgs'][1:]:
    for code, v in o['snps'].items():
        r = next(x for x in snps if x['organization_en'] in (o['en'], 'Elections Canada') and x['subgroup_en'] == 'Black' and x['question_code'] == code)
        if v[0] != int(r['subgroup_pct']):
            errors.append(f'SNPS {o["en"]} {code}')
if errors:
    print('\n'.join(errors[:40]))
    sys.exit(1)
print(f'PASS black department comparison source checks: {len(d["orgs"])} organizations, {checked} Black values')
