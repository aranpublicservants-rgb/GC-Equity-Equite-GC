#!/usr/bin/env python3
"""Build the "compare departments and agencies" data for the federal group pages.

Writes one file per group:
  communities/black/data/black-department-compare.json
  racialized-racises/data/racialized-department-compare.json
  accessibility-inclusion/data/disability-department-compare.json

For every organization in the site's 2024 PSES extract, it keeps the published most positive
share and rounded responses for the group, all respondents and, where the extract publishes it,
the other respondents (not in the group) on each question with a favourable direction, plus the
published "yes" share for harassment (Q58) and discrimination (Q65). It adds Treasury Board
representation (core public administration, 2017 to 2025, with workforce availability where
published) and 2025 staffing survey results where the same organization name is published.

Sources (all already in this repository):
* public-service-employee-survey/data/ (2024 PSES by organization and group, EEINFODV)
* isc/racialized-employees/data.json (question metadata: topic, direction, measure)
* data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv
* data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv

Nothing is estimated or reconstructed; suppressed and unavailable cells stay null.
Usage: python3 scripts/build-department-compare.py [--check]
"""
import csv
import gzip
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent.parent
PSED = ROOT / 'public-service-employee-survey/data'
TBS = ROOT / 'data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv'
SNPS_BLACK = ROOT / 'data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv'
SNPS_VM = ROOT / 'data/snps-wave1-2026-12/snps-2023-2025-visible-minorities.csv'
GROUPS = {
    'black': {'out': 'communities/black/data/black-department-compare.json', 'g': 'Black', 'o': None, 'tbs': 'Black employees', 'snps': 'black'},
    'racialized': {'out': 'racialized-racises/data/racialized-department-compare.json', 'g': 'Racialized', 'o': 'Non-racialized', 'tbs': 'Members of visible minorities', 'snps': 'vm'},
    'disability': {'out': 'accessibility-inclusion/data/disability-department-compare.json', 'g': 'Person with a disability', 'o': 'Person without a disability', 'tbs': 'Persons with disabilities', 'snps': None},
}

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


def build(slug):
    cfg = GROUPS[slug]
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
            if r['group_en'] == cfg['tbs']:
                tbs.setdefault(r['organization_en'], []).append([int(r['year']), num(r['group_count']), num(r['population']), num(r['representation_pct']), num(r['wfa_pct'])])
    # SNPS 2025: [group %, group base, all %, all base, others %, others base]
    snps, snps_measures = {}, {}
    with SNPS_BLACK.open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            snps_measures.setdefault(r['question_code'], {'en': r['measure_en'], 'fr': r['measure_fr']})
            if cfg['snps'] == 'black' and r['subgroup_en'] == 'Black' and r['survey_year'] == '2025':
                snps.setdefault(r['organization_en'], {})[r['question_code']] = [num(r['subgroup_pct']), num(r['subgroup_n']), num(r['org_all_pct']), num(r['org_all_n']), None, None]
    if cfg['snps'] == 'vm':
        with SNPS_VM.open(encoding='utf-8-sig', newline='') as fh:
            rows_vm = list(csv.DictReader(fh))
        by = {(r['organization_en'], r['group_en'], r['question_code_2025']): r for r in rows_vm}
        for (org, grp, code), r in by.items():
            if grp != 'Racialized (Visible minority)' or num(r['pct_2025']) is None:
                continue
            a = by.get((org, 'All respondents', code)); o = by.get((org, 'Non-racialized (Not a visible minority)', code))
            snps.setdefault(org, {})[code] = [num(r['pct_2025']), num(r['n_2025']), num(a['pct_2025']) if a else None, num(a['n_2025']) if a else None,
                                              num(o['pct_2025']) if o else None, num(o['n_2025']) if o else None]

    orgs = []
    for o in pm['orgs']:
        path = PSED / f"org-{o['id']}.json.gz"
        d = json.loads(gzip.open(path, 'rt', encoding='utf-8').read())
        group, every = d['groups'].get(cfg['g']), d['all']['']
        other = d['groups'].get(cfg['o']) if cfg['o'] else None
        # Each value: [group, all respondents, other respondents]. The extract has no "not Black" group.
        vals = []
        for i, _ in keep:
            vals.append([pair(group[i], 7) if group else None, pair(every[i], 7), pair(other[i], 7) if other else None])
        if not any(v[0] for v in vals):
            continue
        yes = [pair(group[i], 0) if group else None for i in yes_idx]
        yes_all = [pair(every[i], 0) for i in yes_idx]
        yes_other = [pair(other[i], 0) if other else None for i in yes_idx]
        name = ALIASES.get(o['en'], o['en'])
        orgs.append({'id': o['id'], 'en': o['en'], 'fr': o['fr'], 'ps': o['id'] == '00',
                     'v': vals, 'yes': yes, 'yesAll': yes_all, 'yesOther': yes_other,
                     'tbs': sorted(tbs.get('Public Service' if o['id'] == '00' else name, [])),
                     'snps': snps.get('Federal Public Service' if o['id'] == '00' else name, {})})
    if not orgs or orgs[0]['id'] != '00':
        raise SystemExit('Public service row missing')
    sources = {k: SOURCES[k] for k in ('pses', 'tbs-subgroups', 'tbs-representation', 'snps-2025')}
    if slug == 'disability':
        sources['tbs-representation'] = {
            'en': 'Treasury Board of Canada Secretariat: representation of persons with disabilities by department, with workforce availability',
            'fr': 'Secrétariat du Conseil du Trésor du Canada : représentation des personnes handicapées par ministère, avec la disponibilité au sein de la population active',
            'url_en': 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-persons-disabilities-department-agency-departmental-workforce-availability-estimates.html',
            'url_fr': 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-personnes-handicapees-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html'}
    return {
        'note': 'Built by scripts/build-department-compare.py from files already published in this repository. Do not edit by hand.',
        'group': slug, 'sources': sources, 'themes': themes, 'subs': subs, 'questions': questions,
        'snpsMeasures': {k: snps_measures[k] for k in SNPS_ORDER}, 'orgs': orgs,
    }


def main():
    stale = []
    for slug, cfg in GROUPS.items():
        out = ROOT / cfg['out']
        text = json.dumps(build(slug), ensure_ascii=False, separators=(',', ':')) + '\n'
        if '--check' in sys.argv:
            if not out.exists() or out.read_text(encoding='utf-8') != text:
                stale.append(cfg['out'])
            continue
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding='utf-8')
        print('wrote', cfg['out'], len(text), 'bytes')
    if stale:
        raise SystemExit('Out of date: ' + ', '.join(stale) + '; run scripts/build-department-compare.py')
    if '--check' in sys.argv:
        print('department comparison files are current')


if __name__ == '__main__':
    main()
