#!/usr/bin/env python3
"""Check the ISC Black toolkit data against the published extracts it is built from.

1. The JSON must equal a fresh build (scripts/build-isc-black-toolkit.py --check).
2. Independent spot checks read the original files directly, without the builder.
"""
import csv
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(ROOT / 'scripts/build-isc-black-toolkit.py'), '--check'], check=True)

tk = json.loads((ROOT / 'isc/data/isc-black-toolkit.json').read_text(encoding='utf-8'))
src = json.loads((ROOT / 'isc/racialized-employees/data.json').read_text(encoding='utf-8'))
errors = []


def expect(label, got, want):
    if got != want:
        errors.append(f'{label}: got {got!r}, expected {want!r}')


# PSES 2024: every stored value equals the published row (positive measure and response count).
p = src['pses']
key_of = {q['id']: k for k, q in p['questions'].items()}
rows = {(r[0], str(r[1]), str(r[2])): r for r in p['rows']}
groups = {'g': ('17', '150'), 'o': ('17', '151'), 'a': ('17', '197'), 'pg': ('0', '150'), 'po': ('0', '151'), 'pa': ('0', '197')}
checked = 0
for q in tk['pses']['questions']:
    k = key_of[q['id']]
    expect(q['id'] + ' direction', p['questions'][k]['dir'], 1)
    for g, (org, grp) in groups.items():
        r = rows.get((org, grp, k))
        v = q['v'][g]
        if v is None:
            ok = r is None or not isinstance(r[10], (int, float)) or r[10] == 9999 or r[16] == 0
            if not ok:
                errors.append(f'{q["id"]} {g}: published value dropped')
        else:
            expect(f'{q["id"]} {g}', v, [r[10], r[16]])
            checked += 1
expect('Toolkit group', tk.get('group'), 'black')
expect('Every question counts the most positive answer', {q.get('better') for q in tk['pses']['questions']}, {'higher'})
expect('Workforce availability (none published for Black employees)', {r[4] for r in tk['representation']['isc'] + tk['representation']['ps']} | {r[5] for r in tk['representation']['depts']}, {None})
expect('PSES questions with a direction', len(tk['pses']['questions']), sum(1 for q in p['questions'].values() if q.get('dir') == 1))
q24 = next(q for q in tk['pses']['questions'] if q['id'] == 'Q24')
expect('Q24 Black ISC', q24['v']['g'], [48, 155])
expect('Q24 not Black ISC', q24['v']['o'], [74, 3325])
q65 = next(q for q in tk['pses']['questions'] if q['id'] == 'Q65')
expect('Q65 yes, Black ISC', q65['yes']['g'], [15, 155])
expect('Q65 yes, not Black ISC', q65['yes']['o'], [9, 3325])

# Branches: no zero-response placeholder is shown as a result.
for bq in tk['branches']['questions']:
    for bid, (black, other) in bq['cells'].items():
        if black is None or black[1] in (0, None):
            errors.append(f'branch {bid} {bq["id"]}: Black cell without published responses')
        if other is not None and other[1] == 0:
            errors.append(f'branch {bid} {bq["id"]}: comparison cell with zero responses')

# TBS representation, read straight from the CSV.
with (ROOT / 'data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv').open(encoding='utf-8-sig') as fh:
    tbs = [r for r in csv.DictReader(fh) if r['group_en'] == 'Black employees']
isc25 = next(r for r in tbs if r['year'] == '2025' and r['organization_en'] == 'Indigenous Services Canada')
ps25 = next(r for r in tbs if r['year'] == '2025' and r['organization_en'] == 'Public Service')
expect('ISC 2025', tk['representation']['isc'][-1], [2025, int(isc25['group_count']), int(isc25['population']), float(isc25['representation_pct']), None])
expect('Public service 2025', tk['representation']['ps'][-1], [2025, int(ps25['group_count']), int(ps25['population']), float(ps25['representation_pct']), None])
expect('Organizations 2025', len(tk['representation']['depts']), sum(1 for r in tbs if r['year'] == '2025' and r['organization_en'] != 'Public Service'))

# PSC staffing: shares equal the published fractions.
for year, stage, cnt, share in tk['pipeline']:
    match = [r for r in src['psc'] if r['en'] == 'Black' and r['year'] == year and r['typeEn'] == stage]
    if not match or round(match[0]['share'] * 100, 1) != share or int(match[0]['count']) != cnt:
        errors.append(f'PSC {year} {stage}')
expect('PSC 2024-25 applicants', [r for r in tk['pipeline'] if r[0] == '2024-2025' and r[1] == 'Applicants'][0][2:], [2111, 14.8])

# SNPS 2025, read straight from the CSV.
with (ROOT / 'data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv').open(encoding='utf-8-sig') as fh:
    snps = [r for r in csv.DictReader(fh) if r['subgroup_en'] == 'Black']
for s in tk['snps']:
    isc = next(r for r in snps if r['organization_en'] == 'Indigenous Services Canada' and r['question_code'] == s['q'])
    fed = next(r for r in snps if r['organization_en'] == 'Federal Public Service' and r['question_code'] == s['q'])
    expect(s['q'] + ' ISC Black', s['y2025']['g'], [int(isc['subgroup_pct']), int(isc['subgroup_n'])])
    expect(s['q'] + ' ISC all', s['y2025']['a'], [int(isc['org_all_pct']), int(isc['org_all_n'])])
    expect(s['q'] + ' public service all', s['y2025']['pa'], [int(fed['org_all_pct']), int(fed['org_all_n'])])
    expect(s['q'] + ' public service Black', s['y2025']['pg'], [int(fed['subgroup_pct']), int(fed['subgroup_n'])])

# The 2025 questionnaire and reference period match the shared ISC group toolkit files.
rac = json.loads((ROOT / 'isc/data/isc-racialized-toolkit.json').read_text(encoding='utf-8'))
expect('2025 questionnaire source', tk['sources']['snps-questionnaire-2025'], rac['sources']['snps-questionnaire-2025'])
expect('2025 staffing survey source', tk['sources']['snps-2025'], rac['sources']['snps-2025'])
expect('2025 reference period', tk['snps_period']['2025'], rac['snps_period']['2025'])

# Sources: https only, both languages.
for key, s in tk['sources'].items():
    for lang in ('en', 'fr'):
        if not s['url_' + lang].startswith('https://') or not s[lang]:
            errors.append(f'source {key} {lang}')

if errors:
    print('\n'.join(errors))
    sys.exit(1)
print(f'PASS isc-black-toolkit source checks: {checked} PSES values, {len(tk["pipeline"])} PSC rows, {len(tk["snps"])} SNPS measures, representation and branches')
