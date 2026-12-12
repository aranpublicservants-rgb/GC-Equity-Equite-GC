#!/usr/bin/env python3
"""Check the department comparison data for the Black, racialized and disability federal pages against the published extracts."""
import csv
import gzip
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(ROOT / 'scripts/build-department-compare.py'), '--check'], check=True)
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
        b, a, other = o['v'][i]
        if other is not None:
            errors.append('Black file has an other-respondents value')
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
if isc['yes'][1] != [15, 155] or isc['tbs'][-1][:4] != [2025, 380, 8389, 4.5] or isc['snps']['STA_14A'][:2] != [26, 174]:
    errors.append('ISC headline values')
ps = d['orgs'][0]
if ps['tbs'][-1][:4] != [2025, 13741, 266935, 5.1] or ps['yes'][1][0] != 15:
    errors.append('public service headline values')
snps = list(csv.DictReader(open(ROOT / 'data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv', encoding='utf-8-sig')))
for o in d['orgs'][1:]:
    for code, v in o['snps'].items():
        r = next(x for x in snps if x['organization_en'] in (o['en'], 'Elections Canada') and x['subgroup_en'] == 'Black' and x['question_code'] == code)
        if v[0] != int(r['subgroup_pct']):
            errors.append(f'SNPS {o["en"]} {code}')
# Racialized and disability files
GROUPS = {'racialized': ('racialized-racises/data/racialized-department-compare.json', 'Racialized', 'Non-racialized', 'Members of visible minorities', ('10', '11')),
          'disability': ('accessibility-inclusion/data/disability-department-compare.json', 'Person with a disability', 'Person without a disability', 'Persons with disabilities', None)}
tbs = list(csv.DictReader(open(ROOT / 'data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv', encoding='utf-8-sig')))
counts = {'black': checked}
for slug, (path, g, o_name, tbs_group, codes) in GROUPS.items():
    dd = json.loads((ROOT / path).read_text(encoding='utf-8'))
    if dd['group'] != slug:
        errors.append(slug + ' group label')
    n = 0
    for o in dd['orgs']:
        raw = json.loads(gzip.open(ROOT / f'public-service-employee-survey/data/org-{o["id"]}.json.gz', 'rt', encoding='utf-8').read())
        for i, q in enumerate(dd['questions']):
            for k, arr in ((0, raw['groups'].get(g)), (1, raw['all']['']), (2, raw['groups'].get(o_name))):
                v = o['v'][i][k]
                if v is None:
                    continue
                x = arr[qpos[q['id']]]
                if v != [x[7], x[9]] or v[1] == 0:
                    errors.append(f'{slug} {o["en"]} {q["id"]} {k}')
                n += 1
        t25 = next((r for r in tbs if r['year'] == '2025' and r['group_en'] == tbs_group and r['organization_en'] == ('Public Service' if o['id'] == '00' else o['en'])), None)
        if t25 and o['tbs'] and o['tbs'][-1][1] != int(t25['group_count']):
            errors.append(f'{slug} {o["en"]} TBS')
    if codes:
        isc_o = next(x for x in dd['orgs'] if x['id'] == '17')
        for i, q in enumerate(dd['questions']):
            for k, code in ((0, codes[0]), (2, codes[1])):
                r = rows.get(('17', code, key_of[q['id']]))
                if isc_o['v'][i][k] is not None and isc_o['v'][i][k] != [r[10], r[16]]:
                    errors.append(f'{slug} ISC cross-check {q["id"]} {k}')
    counts[slug] = n
if errors:
    print('\n'.join(errors[:40]))
    sys.exit(1)
print('PASS department comparison source checks:', counts)
