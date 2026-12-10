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
from decimal import Decimal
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
branch_def = json.loads((ROOT / 'assets/department-branch-definitions.json').read_text(encoding='utf-8'))
branch_raw = json.loads(gzip.open(ROOT / 'data/pses-2024-branches/17.json.gz', 'rt', encoding='utf-8').read())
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
SUBGROUPS = {
    'racialized': ('Black', 'East Asian', 'South Asian', 'Southeast Asian', 'West Asian', 'Arab', 'Latin American',
                   'Another racial group', 'White', 'Racialized, Woman', 'Racialized, Executives'),
    'indigenous': ('First Nation', 'Métis', 'Inuk (Inuit)', 'Indigenous, Woman', 'Indigenous, Executives'),
    'disability': ('Person with a chronic health condition', 'Person with a mental health-related disability',
                   'Person with a pain-related disability', 'Person with a sensory or environmental disability',
                   'Person with a learning disability', 'Person with a cognitive disability',
                   'Person with a memory disability', 'Person with a mobility disability',
                   'Person with a flexibility disability', 'Person with a seeing disability',
                   'Person with a hearing disability', 'Person with a dexterity disability',
                   'Person with a developmental disability', 'Person with a speech or communication disability',
                   'Person with a disability n.i.e.', 'Person with a disability, Woman', 'Person with a disability, Executives'),
}
BRANCH_CODES = {'racialized': ('DRACE = 1', 'DRACE = 2'), 'indigenous': ('DIID = 1', 'DIID = 2'),
                'disability': ('DDSB = 1', 'DDSB = 2')}


def published_pair(share, responses):
    # The repository extracts use null and 9999 for unavailable values. A valid
    # published zero share with positive responses is a result; a share with
    # zero or unavailable response count must not appear as measured evidence.
    share_ok = type(share) in (int, float) and 0 <= share <= 100
    count_ok = type(responses) in (int, float) and responses > 0 and responses != 9999 and int(responses) == responses
    return [share, int(responses)] if share_ok and count_ok else None


for share, n, wanted in ((0, 30, [0, 30]), (100, 30, [100, 30]), (0, 0, None),
                        (44, 0, None), (None, 30, None), (9999, 30, None),
                        (44, None, None), (44, 9999, None), (False, 30, None)):
    expect(f'publisher sentinel {share!r}/{n!r}', published_pair(share, n), wanted)


def org_pair(code, grp, qid):
    a = org[code]['all'][''] if grp == '' else org[code]['groups'][grp]
    r = a[qpos[qid]]
    return None if r is None else published_pair(r[7], r[9])


def decimal_or_none(raw):
    return None if not raw.strip() else float(Decimal(raw))


branch_codes = {x['code']: i for i, x in enumerate(branch_def['demographics'])}
branch_qpos = {q['id']: i for i, q in enumerate(branch_def['questions'])}
branch_pos = 3 + branch_def['schema'].index('MOSTPOS')
branch_count = 3 + branch_def['schema'].index('ANSCOUNT')
branch_by_key = {tuple(r[:3]): r for r in branch_raw}
expect('unique branch source keys', len(branch_by_key), len(branch_raw))
branch_ids = sorted({r[0] for r in branch_raw})
org_group_meta = {g['id']: g for g in pm['groups']}
directional_ids = {q['id'] for q in p['questions'].values() if q.get('dir') == 1}


def branch_pair(b, d, q):
    r = branch_by_key.get((b, d, q))
    return None if r is None else published_pair(r[branch_pos], r[branch_count])


for slug, cfg in GROUPS.items():
    d = json.loads((ROOT / f'isc/data/isc-{slug}-toolkit.json').read_text(encoding='utf-8'))
    expect(f'{slug} question coverage and order', [q['id'] for q in d['pses']['questions']],
           [q['id'] for q in pm['questions'] if q['id'] in directional_ids])
    expect(f'{slug} subgroup labels', d['pses']['subgroups'],
           {s: {'en': s, 'fr': org_group_meta[s]['fr']} for s in SUBGROUPS[slug]})
    n = 0
    for q in d['pses']['questions']:
        code = q['id']
        locales = {'g': ('17', cfg['g']), 'o': ('17', cfg['o']), 'a': ('17', ''),
                   'pg': ('00', cfg['g']), 'po': ('00', cfg['o']), 'pa': ('00', '')}
        expect(f'{slug} {code} published comparators including unavailable', q['v'],
               {k: org_pair(organization, group, code) for k, (organization, group) in locales.items()})
        expect(f'{slug} {code} published subgroups including unavailable', q['sg'],
               {s: org_pair('17', s, code) for s in SUBGROUPS[slug]})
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
    rep_source = [r for r in tbs if r['group_en'] == cfg['tbs']]
    fields = ('group_count', 'population', 'representation_pct', 'wfa_pct')
    expect(f'{slug} representation source keys unique', len({(r['year'], r['organization_en']) for r in rep_source}), len(rep_source))
    for tag, name in (('isc', 'Indigenous Services Canada'), ('ps', 'Public Service')):
        expected_rep = [[int(r['year']), *(decimal_or_none(r[k]) for k in fields)]
                        for r in rep_source if r['organization_en'] == name]
        expect(f'{slug} {tag} full series incl. population and WFA', d['representation'][tag], sorted(expected_rep))
    expected_depts = [[r['organization_en'], r['organization_fr'],
                       *(decimal_or_none(r[k]) for k in ('population', 'group_count', 'representation_pct', 'wfa_pct'))]
                      for r in rep_source if r['year'] == '2025' and r['organization_en'] != 'Public Service']
    expect(f'{slug} departmental rows incl. population and WFA', d['representation']['depts'],
           sorted(expected_depts, key=lambda r: r[0]))

    gr, other = (branch_codes[k] for k in BRANCH_CODES[slug])
    wanted_questions = []
    for qid, qix in branch_qpos.items():
        if qid not in directional_ids:
            continue
        cells = {}
        for b in branch_ids:
            g = branch_pair(b, gr, qix)
            if g is not None:
                cells[str(b)] = [g, branch_pair(b, other, qix)]
        if cells:
            wanted_questions.append({'id': qid, 'cells': cells})
    expect(f'{slug} ordered branch roster', [b['id'] for b in d['branches']['list']], [str(b) for b in branch_ids])
    expect(f'{slug} branch coverage and order', [q['id'] for q in d['branches']['questions']], [q['id'] for q in wanted_questions])
    by_question = {q['id']: q['cells'] for q in d['branches']['questions']}
    for q in wanted_questions:
        expect(f'{slug} branch {q["id"]} both sides incl. unavailable', by_question.get(q['id']), q['cells'])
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
