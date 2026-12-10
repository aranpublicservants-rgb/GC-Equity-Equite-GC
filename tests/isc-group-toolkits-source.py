#!/usr/bin/env python3
"""Check the ISC racialized, Indigenous and disability toolkit data against the published extracts.

1. Each JSON file must equal a fresh build (scripts/build-isc-group-toolkits.py --check).
2. Independent checks read the original files directly.
"""
import csv
import gzip
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(ROOT / 'scripts/build-isc-group-toolkits.py'), '--check'], check=True)
src = json.loads((ROOT / 'isc/racialized-employees/data.json').read_text(encoding='utf-8'))
p = src['pses']
key_of = {q['id']: k for k, q in p['questions'].items()}
rows = {(r[0], str(r[1]), str(r[2])): r for r in p['rows']}
pm = json.loads((ROOT / 'public-service-employee-survey/data/meta.json').read_text(encoding='utf-8'))
qpos = {q['id']: i for i, q in enumerate(pm['questions'])}
org = {code: json.loads(gzip.open(ROOT / f'public-service-employee-survey/data/org-{code}.json.gz', 'rt', encoding='utf-8').read()) for code in ('17', '00')}
tbs = list(csv.DictReader(open(ROOT / 'data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv', encoding='utf-8-sig')))
errors = []
counts = {}


def expect(label, got, want):
    if got != want:
        errors.append(f'{label}: got {got!r}, expected {want!r}')


GROUPS = {
    'racialized': {'tbs': 'Members of visible minorities', 'g': 'Racialized', 'o': 'Non-racialized'},
    'indigenous': {'tbs': 'Indigenous peoples', 'g': 'Indigenous', 'o': 'Non-Indigenous'},
    'disability': {'tbs': 'Persons with disabilities', 'g': 'Person with a disability', 'o': 'Person without a disability'},
}
for slug, cfg in GROUPS.items():
    d = json.loads((ROOT / f'isc/data/isc-{slug}-toolkit.json').read_text(encoding='utf-8'))
    n = 0
    for q in d['pses']['questions']:
        if q['better'] not in ('higher', 'lower'):
            errors.append(f'{slug} {q["id"]}: no direction')
        for k, v in q['v'].items():
            if v is None:
                continue
            if v[1] in (0, None):
                errors.append(f'{slug} {q["id"]} {k}: value without responses')
            code, grp = {'g': ('17', cfg['g']), 'o': ('17', cfg['o']), 'a': ('17', ''), 'pg': ('00', cfg['g']), 'po': ('00', cfg['o']), 'pa': ('00', '')}[k]
            arr = org[code]['all'][''] if grp == '' else org[code]['groups'][grp]
            x = arr[qpos[q['id']]]
            expect(f'{slug} {q["id"]} {k}', v, [x[7], x[9]])
            # Racialized values also match the separate ISC racialized extract (EEINFODV).
            if slug == 'racialized' and k in ('g', 'o', 'a', 'pg', 'po', 'pa'):
                o2, g2 = {'g': ('17', '10'), 'o': ('17', '11'), 'a': ('17', '197'), 'pg': ('0', '10'), 'po': ('0', '11'), 'pa': ('0', '197')}[k]
                r = rows[(o2, g2, key_of[q['id']])]
                expect(f'racialized cross-check {q["id"]} {k}', v, [r[10], r[16]])
            n += 1
    counts[slug] = n
    # Representation, read straight from the CSV.
    isc25 = next(r for r in tbs if r['year'] == '2025' and r['group_en'] == cfg['tbs'] and r['organization_en'] == 'Indigenous Services Canada')
    expect(f'{slug} ISC 2025 count', d['representation']['isc'][-1][1], int(isc25['group_count']))
    expect(f'{slug} ISC 2025 share', d['representation']['isc'][-1][3], float(isc25['representation_pct']) if '.' in isc25['representation_pct'] else int(isc25['representation_pct']))
    for bq in d['branches']['questions']:
        for bid, (gv, ov) in bq['cells'].items():
            if not gv or gv[1] in (0, None) or (ov is not None and ov[1] == 0):
                errors.append(f'{slug} branch {bid} {bq["id"]}: zero-response placeholder')
    for key, s in d['sources'].items():
        for lang in ('en', 'fr'):
            if not s['url_' + lang].startswith('https://') or not s[lang]:
                errors.append(f'{slug} source {key} {lang}')
    if slug == 'disability' and 'visible minorities' in d['sources']['tbs-representation']['en']:
        errors.append('disability page uses the visible minority representation source')

# Branch values for racialized respondents match the separate branch extract in data.json.
d = json.loads((ROOT / 'isc/data/isc-racialized-toolkit.json').read_text(encoding='utf-8'))
b = src['branch']
bq = {q['id']: i for i, q in enumerate(b['questions'])}
brows = {(int(r[0]), int(r[1]), int(r[2])): r for r in b['rows']}
checked = 0
for q in d['branches']['questions']:
    if q['id'] not in bq:
        continue
    for bid, (gv, ov) in q['cells'].items():
        r = brows.get((int(bid), 4, bq[q['id']]))
        if r is None:
            errors.append(f'racialized branch {bid} {q["id"]}: missing in data.json')
            continue
        expect(f'racialized branch {bid} {q["id"]}', gv, [r[10], r[15]])
        checked += 1

# SNPS, read straight from the CSV.
for slug, path, group in (('indigenous', 'snps-2023-2025-indigenous.csv', 'Indigenous Peoples'), ('racialized', 'snps-2023-2025-visible-minorities.csv', 'Racialized (Visible minority)')):
    d = json.loads((ROOT / f'isc/data/isc-{slug}-toolkit.json').read_text(encoding='utf-8'))
    raw = list(csv.DictReader(open(ROOT / 'data/snps-wave1-2026-12' / path, encoding='utf-8-sig')))
    for s in d['snps']:
        r = next(x for x in raw if x['organization_en'] == 'Indigenous Services Canada' and x['group_en'] == group and x['question_code_2025'] == s['q'])
        expect(f'{slug} {s["q"]} 2025', s['y2025']['g'], [int(r['pct_2025']), int(r['n_2025'])])

if errors:
    print('\n'.join(errors[:50]))
    sys.exit(1)
print('PASS isc group toolkit source checks:', counts, f'{checked} racialized branch cells')
