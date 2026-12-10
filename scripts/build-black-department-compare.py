#!/usr/bin/env python3
"""Build communities/black/data/black-department-compare.json for the federal Black employees page.

For every organization in the site's 2024 PSES extract, it keeps the published most positive
share and rounded responses for Black respondents, other respondents (not Black) and all
respondents on each question with a favourable direction, plus the published "yes" share for
harassment (Q58) and discrimination (Q65). It adds Treasury Board Black representation (core
public administration, 2017 to 2025) and 2025 staffing survey results for Black respondents
where the same organization name is published.

Sources (all already in this repository):
* public-service-employee-survey/data/ (2024 PSES by organization and group, EEINFODV)
* isc/racialized-employees/data.json (question metadata: topic, direction, measure)
* data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv
* data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv

Nothing is estimated or reconstructed; suppressed and unavailable cells stay null.
Usage: python3 scripts/build-black-department-compare.py [--check]
"""
import csv
import gzip
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'communities/black/data/black-department-compare.json'
PSED = ROOT / 'public-service-employee-survey/data'
TBS = ROOT / 'data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv'
SNPS = ROOT / 'data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv'

from importlib import util as _util  # noqa: E402
_spec = _util.spec_from_file_location('black_toolkit', ROOT / 'scripts/build-isc-black-toolkit.py')
_black = _util.module_from_spec(_spec)
_spec.loader.exec_module(_black)
MEANS_FR, GATE_FR, SOURCES = _black.MEANS_FR, _black.GATE_FR, _black.SOURCES
pct, count, num = _black.pct, _black.count, _black.num
# The same organization under the name each source uses.
ALIASES = {'Office of the Chief Electoral Officer': 'Elections Canada'}
SNPS_ORDER = ['STA_14A', 'STA_13', 'STA_01E', 'STA_01F', 'STA_01A', 'STA_09C', 'STA_04']


def pair(row, i):
    if not row:
        return None
    p, n = pct(row[i]), count(row[9])
    if p is None or n == 0:
        return None
    return [p, n]


def build():
    pm = json.loads((PSED / 'meta.json').read_text(encoding='utf-8'))
    src = json.loads((ROOT / 'isc/racialized-employees/data.json').read_text(encoding='utf-8'))
    meta = {q['id']: q for q in src['pses']['questions'].values()}
    themes = {}
    french = json.loads((ROOT / 'racialized-racises/data/survey-2024.json').read_text(encoding='utf-8'))
    theme_fr = {}
    for q in french['q']:
        for a, b in (('ind_en', 'ind_fr'), ('sub_en', 'sub_fr')):
            if q.get(a) and q.get(b):
                theme_fr[q[a]] = q[b]
    themes = {str(t['id']): {'en': t['name'], 'fr': theme_fr[t['name']]} for t in src['pses']['themes']}
    subs = {str(s['id']): {'en': s['name'], 'fr': theme_fr[s['name']]} for s in src['pses']['subs']}
    qids = [q['id'] for q in pm['questions']]
    keep = [(i, qid) for i, qid in enumerate(qids) if meta.get(qid, {}).get('dir') == 1]
    questions = []
    for i, qid in keep:
        q = meta[qid]
        questions.append({'id': qid, 'en': q['en'], 'fr': q['fr'], 'theme': str(q['theme']), 'sub': str(q['sub']),
                          'means_en': q['means'], 'means_fr': MEANS_FR[q['means']],
                          'gate_en': q['gate'] or '', 'gate_fr': GATE_FR[q['gate']] if q['gate'] else ''})
    yes_idx = [qids.index('Q58'), qids.index('Q65')]

    tbs = {}
    with TBS.open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            if r['group_en'] == 'Black employees':
                tbs.setdefault(r['organization_en'], []).append([int(r['year']), num(r['group_count']), num(r['population']), num(r['representation_pct'])])
    snps = {}
    with SNPS.open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            if r['subgroup_en'] == 'Black' and r['survey_year'] == '2025':
                snps.setdefault(r['organization_en'], {})[r['question_code']] = [num(r['subgroup_pct']), num(r['subgroup_n']), num(r['org_all_pct']), num(r['org_all_n'])]
    snps_measures = {}
    with SNPS.open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            snps_measures.setdefault(r['question_code'], {'en': r['measure_en'], 'fr': r['measure_fr']})

    orgs = []
    for o in pm['orgs']:
        path = PSED / f"org-{o['id']}.json.gz"
        d = json.loads(gzip.open(path, 'rt', encoding='utf-8').read())
        black, other, every = d['groups'].get('Black'), d['groups'].get('Not Black'), d['all']['']
        # "Not Black" is not in this extract; other respondents are those who did not select Black.
        vals = []
        for i, _ in keep:
            vals.append([pair(black[i], 7) if black else None, pair(every[i], 7)])
        if not any(v[0] for v in vals):
            continue
        yes = [pair(black[i], 0) if black else None for i in yes_idx]
        yes_all = [pair(every[i], 0) for i in yes_idx]
        name = ALIASES.get(o['en'], o['en'])
        orgs.append({'id': o['id'], 'en': o['en'], 'fr': o['fr'], 'ps': o['id'] == '00',
                     'v': vals, 'yes': yes, 'yesAll': yes_all,
                     'tbs': sorted(tbs.get('Public Service' if o['id'] == '00' else name, [])),
                     'snps': snps.get('Federal Public Service' if o['id'] == '00' else name, {})})
    if not orgs or orgs[0]['id'] != '00':
        raise SystemExit('Public service row missing')
    sources = {k: SOURCES[k] for k in ('pses', 'tbs-subgroups', 'snps-2025')}
    return {
        'note': 'Built by scripts/build-black-department-compare.py from files already published in this repository. Do not edit by hand.',
        'sources': sources, 'themes': themes, 'subs': subs, 'questions': questions,
        'snpsMeasures': {k: snps_measures[k] for k in SNPS_ORDER}, 'orgs': orgs,
    }


def main():
    text = json.dumps(build(), ensure_ascii=False, separators=(',', ':')) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            raise SystemExit('communities/black/data/black-department-compare.json is out of date')
        print('black-department-compare.json is current')
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(text, encoding='utf-8')
    print('wrote', OUT.relative_to(ROOT), len(text), 'bytes')


if __name__ == '__main__':
    main()
