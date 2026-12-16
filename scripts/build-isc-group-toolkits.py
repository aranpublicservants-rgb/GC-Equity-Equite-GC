#!/usr/bin/env python3
"""Build the comparison-tool data for the ISC racialized, Indigenous and disability pages.

Writes isc/data/isc-{racialized,indigenous,disability}-toolkit.json. Every value is
copied from a file already published in this repository:

* isc/racialized-employees/data.json: 2024 PSES results for racialized groups at ISC
  and across the public service, PSC staffing activity, question metadata
* public-service-employee-survey/data/: 2024 PSES results by organization and employee
  group (EEINFODV extract), for ISC and the public service
* data/pses-2024-branches/17.json.gz with assets/department-branch-definitions.json:
  2024 PSES employee groups by ISC branch (EELEVEL2ID extract)
* data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv
* data/snps-wave1-2026-12/snps-2023-2025-{indigenous,visible-minorities}.csv

Nothing is estimated, imputed or reconstructed. Suppressed or unavailable cells stay
null. Gaps are calculated on the page from the published rounded percentages.

Usage:
  python3 scripts/build-isc-group-toolkits.py          # write the files
  python3 scripts/build-isc-group-toolkits.py --check  # fail if any file is stale
"""
import csv
import gzip
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'isc/racialized-employees/data.json'
BRANCH_ROWS = ROOT / 'data/pses-2024-branches/17.json.gz'
BRANCH_DEFS = ROOT / 'assets/department-branch-definitions.json'
TBS = ROOT / 'data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv'
SNPS = {
    'indigenous': ROOT / 'data/snps-wave1-2026-12/snps-2023-2025-indigenous.csv',
    'racialized': ROOT / 'data/snps-wave1-2026-12/snps-2023-2025-visible-minorities.csv',
}
FRENCH_THEMES = ROOT / 'racialized-racises/data/survey-2024.json'
PSED = ROOT / 'public-service-employee-survey/data'
ISC_EN = 'Indigenous Services Canada'

sys.dont_write_bytecode = True
from importlib import util as _util  # noqa: E402
_spec = _util.spec_from_file_location('black_toolkit', ROOT / 'scripts/build-isc-black-toolkit.py')
_black = _util.module_from_spec(_spec)
_spec.loader.exec_module(_black)
MEANS_FR, GATE_FR, SOURCES = _black.MEANS_FR, _black.GATE_FR, dict(_black.SOURCES)
SOURCES.update({
    'snps-2023': {
        'en': '2023 Staffing and Non-Partisanship Survey: open data',
        'fr': 'Sondage sur la dotation et l’impartialité politique de 2023 : données ouvertes',
        'url_en': 'https://open.canada.ca/data/en/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039',
        'url_fr': 'https://ouvert.canada.ca/data/fr/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039',
    },
    'snps-questionnaire-2023': {
        'en': '2023 questionnaire', 'fr': 'Questionnaire de 2023',
        'url_en': 'https://www.canada.ca/en/public-service-commission/services/staffing-and-non-partisanship-survey/2023-staffing-non-partisanship-survey.html',
        'url_fr': 'https://www.canada.ca/fr/commission-fonction-publique/services/sondage-dotation-et-impartialite-politique/sondage-dotation-impartialite-politique-2023.html',
    },
    'snps-questionnaire-2025': {
        'en': '2025 questionnaire', 'fr': 'Questionnaire de 2025',
        'url_en': 'https://www.canada.ca/en/public-service-commission/services/staffing-and-non-partisanship-survey/2025-staffing-non-partisanship-survey.html',
        'url_fr': 'https://www.canada.ca/fr/commission-fonction-publique/services/sondage-dotation-et-impartialite-politique/sondage-dotation-impartialite-politique-2025.html',
    },
})
SNPS_BASE = {
    'STA_14A': ('Respondents who took part in an advertised staffing process', 'Personnes ayant participé à un processus de dotation annoncé', 'lower'),
    'STA_13': ('All respondents', 'Tous les répondants', 'higher'),
    'STA_01E': ('All respondents who answered', 'Répondants qui ont répondu', 'higher'),
    'STA_01A': ('All respondents who answered', 'Répondants qui ont répondu', 'higher'),
    'STA_09C': ('Respondents who took part in a staffing activity', 'Personnes ayant participé à une activité de dotation', 'higher'),
    'STA_04': ('All respondents', 'Tous les répondants', 'higher'),
}

# Keep year-specific identifiers from the source files throughout the reader and CSV.
SNPS_CODES_2023 = {
    'STA_14A': 'sta_57', 'STA_13': 'sta_56', 'STA_01E': 'sta_10a_e',
    'STA_01A': 'sta_10a_a', 'STA_09C': 'sta_38c', 'STA_04': 'sta_20',
}
# Publisher questionnaire lookback dates. The question codes link to each complete
# questionnaire; the reader labels are short descriptions rather than quotations.
SNPS_PERIOD = {
    '2023': {'en': 'September 16, 2022 to September 15, 2023',
             'fr': 'Du 16 septembre 2022 au 15 septembre 2023'},
    '2025': {'en': 'April 1, 2024 to March 31, 2025',
             'fr': 'Du 1er avril 2024 au 31 mars 2025'},
}

GROUPS = {
    'racialized': {
        'g': 'Racialized', 'o': 'Non-racialized',
        'subgroups': ['Black', 'East Asian', 'South Asian', 'Southeast Asian', 'West Asian', 'Arab', 'Latin American', 'Another racial group', 'White', 'Racialized, Woman', 'Racialized, Executives'],
        'branch': ('DRACE = 1', 'DRACE = 2'),
        'tbs': 'Members of visible minorities',
        'snps': ('Racialized (Visible minority)', 'Non-racialized (Not a visible minority)'),
        'pipeline': 'ALL',
    },
    'indigenous': {
        'g': 'Indigenous', 'o': 'Non-Indigenous',
        'subgroups': ['First Nation', 'Métis', 'Inuk (Inuit)', 'Indigenous, Woman', 'Indigenous, Executives'],
        'branch': ('DIID = 1', 'DIID = 2'),
        'tbs': 'Indigenous peoples',
        'snps': ('Indigenous Peoples', 'Non-Indigenous'),
        'pipeline': None,
    },
    'disability': {
        'g': 'Person with a disability', 'o': 'Person without a disability',
        'subgroups': ['Person with a chronic health condition', 'Person with a mental health-related disability', 'Person with a pain-related disability',
                      'Person with a sensory or environmental disability', 'Person with a learning disability', 'Person with a cognitive disability',
                      'Person with a memory disability', 'Person with a mobility disability', 'Person with a flexibility disability',
                      'Person with a seeing disability', 'Person with a hearing disability', 'Person with a dexterity disability',
                      'Person with a developmental disability', 'Person with a speech or communication disability', 'Person with a disability n.i.e.',
                      'Person with a disability, Woman', 'Person with a disability, Executives'],
        'branch': ('DDSB = 1', 'DDSB = 2'),
        'tbs': 'Persons with disabilities',
        'snps': None,
        'pipeline': None,
    },
}

pct, count, num = _black.pct, _black.count, _black.num


def pair(value, n):
    p, c = pct(value), count(n)
    if p is None or c == 0:
        return None
    return [p, c]


def load_common():
    d = json.loads(DATA.read_text(encoding='utf-8'))
    p = d['pses']
    french = json.loads(FRENCH_THEMES.read_text(encoding='utf-8'))
    theme_fr = {}
    for q in french['q']:
        for en_key, fr_key in (('ind_en', 'ind_fr'), ('sub_en', 'sub_fr')):
            if q.get(en_key) and q.get(fr_key):
                theme_fr[q[en_key]] = q[fr_key]
    themes = {str(t['id']): {'en': t['name'], 'fr': theme_fr[t['name']]} for t in p['themes']}
    subs = {str(s['id']): {'en': s['name'], 'fr': theme_fr[s['name']], 'theme': str(s['theme'])} for s in p['subs']}
    meta = {q['id']: q for q in p['questions'].values()}
    key_of = {q['id']: k for k, q in p['questions'].items()}
    rows = {(r[0], str(r[1]), str(r[2])): r for r in p['rows']}
    return d, themes, subs, meta, key_of, rows


def question_entry(q, better, means_en, means_fr):
    return {
        'id': q['id'], 'en': q['en'], 'fr': q['fr'], 'theme': str(q['theme']), 'sub': str(q['sub']),
        'better': better, 'means_en': means_en, 'means_fr': means_fr,
        'gate_en': q['gate'] or '', 'gate_fr': GATE_FR[q['gate']] if q['gate'] else '',
    }


def pses_orgs(cfg, meta):
    """2024 PSES by organization and employee group (EEINFODV extract on this site).
    Row layout: seven answer shares, most positive share, most negative share, rounded responses.
    ISC is organization 17 and the public service is organization 00."""
    pm = json.loads((PSED / 'meta.json').read_text(encoding='utf-8'))
    qids = [q['id'] for q in pm['questions']]
    names = {g['id']: g for g in pm['groups']}
    isc = json.loads(gzip.open(PSED / 'org-17.json.gz', 'rt', encoding='utf-8').read())
    ps = json.loads(gzip.open(PSED / 'org-00.json.gz', 'rt', encoding='utf-8').read())
    org_names = {o['id']: o['en'] for o in pm['orgs']}
    if org_names.get('17') != ISC_EN or org_names.get('00') != 'Public Service':
        raise SystemExit('Unexpected organization codes in the PSES extract')
    def get(obj, group, i):
        arr = obj['all'][''] if group == '' else obj['groups'].get(group)
        x = arr[i] if arr else None
        return pair(x[7], x[9]) if x else None
    out = []
    for i, qid in enumerate(qids):
        q = meta.get(qid)
        if not q or q.get('dir') != 1:
            continue
        e = question_entry(q, 'higher', q['means'], MEANS_FR[q['means']])
        e['v'] = {'g': get(isc, cfg['g'], i), 'o': get(isc, cfg['o'], i), 'a': get(isc, '', i),
                  'pg': get(ps, cfg['g'], i), 'po': get(ps, cfg['o'], i), 'pa': get(ps, '', i)}
        e['sg'] = {s: get(isc, s, i) for s in cfg['subgroups']}
        out.append(e)
    labels = {s: {'en': s, 'fr': names[s]['fr']} for s in cfg['subgroups']}
    return out, labels


def branches(cfg, d, meta):
    defs = json.loads(BRANCH_DEFS.read_text(encoding='utf-8'))
    schema = defs['schema']
    if schema[7] != 'MOSTPOS' or schema[9] != 'MOSTNEG' or schema[12] != 'ANSCOUNT':
        raise SystemExit('Unexpected branch schema')
    codes = [x['code'] for x in defs['demographics']]
    gi, oi = codes.index(cfg['branch'][0]), codes.index(cfg['branch'][1])
    rows = json.loads(gzip.open(BRANCH_ROWS, 'rt', encoding='utf-8').read())
    by = {(r[0], r[1], r[2]): r for r in rows}
    names = {int(b['id']): b for b in d['branch']['branches']}
    used = sorted({r[0] for r in rows})
    if set(used) - set(names):
        raise SystemExit('Unknown ISC branch in EELEVEL2ID extract')
    out = []
    for qi, q in enumerate(defs['questions']):
        m = meta.get(q['id'])
        if not m or m.get('dir') != 1:
            continue
        cells = {}
        for b in used:
            g, o = by.get((b, gi, qi)), by.get((b, oi, qi))
            gv = pair(g[10], g[15]) if g else None
            ov = pair(o[10], o[15]) if o else None
            if gv:
                cells[str(b)] = [gv, ov]
        if cells:
            out.append({'id': q['id'], 'cells': cells})
    blist = [{'id': str(b), 'en': names[b]['en'], 'fr': names[b]['fr']} for b in used]
    return {'list': blist, 'questions': out}


def representation(cfg):
    rep = {'isc': [], 'ps': [], 'depts': []}
    with TBS.open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            if r['group_en'] != cfg['tbs']:
                continue
            entry = [int(r['year']), num(r['group_count']), num(r['population']), num(r['representation_pct']), num(r['wfa_pct'])]
            if r['organization_en'] == ISC_EN:
                rep['isc'].append(entry)
            elif r['organization_en'] == 'Public Service':
                rep['ps'].append(entry)
            if r['year'] == '2025' and r['organization_en'] != 'Public Service':
                rep['depts'].append([r['organization_en'], r['organization_fr'], num(r['population']), num(r['group_count']),
                                     num(r['representation_pct']), num(r['wfa_pct'])])
    rep['isc'].sort(); rep['ps'].sort(); rep['depts'].sort(key=lambda x: x[0])
    if not rep['isc'] or not rep['ps']:
        raise SystemExit('Missing representation rows for ' + cfg['tbs'])
    return rep


def snps(cfg):
    if not cfg['snps']:
        return []
    group, other = cfg['snps']
    items = {}
    with SNPS[cfg['slug']].open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            org = r['organization_en']
            if org not in (ISC_EN, 'Federal Public Service'):
                continue
            key = {(ISC_EN, group): 'g', (ISC_EN, other): 'o', (ISC_EN, 'All respondents'): 'a',
                   ('Federal Public Service', group): 'pg', ('Federal Public Service', other): 'po',
                   ('Federal Public Service', 'All respondents'): 'pa'}.get((org, r['group_en']))
            if not key:
                continue
            code = r['question_code_2025']
            base = SNPS_BASE[code]
            item = items.setdefault(code, {'q': code, 'en': r['measure_en'], 'fr': r['measure_fr'], 'better': base[2],
                                           'base_en': base[0], 'base_fr': base[1], 'y2025': {}, 'y2023': {},
                                           'code2025': code, 'code2023': SNPS_CODES_2023[code]})
            for year in ('2025', '2023'):
                v = num(r['pct_' + year]); n = num(r['n_' + year])
                if v is not None:
                    item['y' + year][key] = [v, n]
    order = ['STA_14A', 'STA_13', 'STA_01E', 'STA_01A', 'STA_09C', 'STA_04']
    out = [items[k] for k in order if k in items]
    if any('g' not in x['y2025'] for x in out):
        raise SystemExit('Missing ISC SNPS value')
    return out


def pipeline(cfg, d):
    if not cfg['pipeline']:
        return []
    out = set()
    for r in d['psc']:
        if r['en'] != cfg['pipeline'] or r['source'] != 'psc-ee' or r['typeEn'] not in dict(_black.STAGES):
            continue
        share = r['share']
        if not isinstance(share, (int, float)) or not 0 <= share <= 1:
            raise SystemExit('Unexpected PSC share')
        out.add((r['year'], r['typeEn'], int(r['count']), round(share * 100, 1)))
    return [list(x) for x in sorted(out)]


TBS_SOURCE = {
    'racialized': None,
    'indigenous': {
        'en': 'Treasury Board of Canada Secretariat: representation of Indigenous Peoples by department, with workforce availability',
        'fr': 'Secrétariat du Conseil du Trésor du Canada : représentation des Autochtones par ministère, avec la disponibilité au sein de la population active',
        'url_en': 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-indigenous-peoples-department-agency-departmental-workforce-availability-estimates.html',
        'url_fr': 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-autochtones-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html',
    },
    'disability': {
        'en': 'Treasury Board of Canada Secretariat: representation of persons with disabilities by department, with workforce availability',
        'fr': 'Secrétariat du Conseil du Trésor du Canada : représentation des personnes handicapées par ministère, avec la disponibilité au sein de la population active',
        'url_en': 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-persons-disabilities-department-agency-departmental-workforce-availability-estimates.html',
        'url_fr': 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-personnes-handicapees-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html',
    },
}


def build(slug):
    cfg = dict(GROUPS[slug], slug=slug)
    d, themes, subs, meta, key_of, rows = load_common()
    questions, sg_labels = pses_orgs(cfg, meta)
    coverage = 'full'
    branch = branches(cfg, d, meta)
    # Question text and topic for every question used by the branch view.
    needed = {q['id'] for q in branch['questions']} - {q['id'] for q in questions}
    branch['meta'] = {qid: question_entry(meta[qid], 'higher', meta[qid]['means'], MEANS_FR[meta[qid]['means']]) for qid in sorted(needed)}
    sources = dict(SOURCES)
    if TBS_SOURCE[slug]:
        sources['tbs-representation'] = TBS_SOURCE[slug]
    return {
        'note': 'Built by scripts/build-isc-group-toolkits.py from files already published in this repository. Do not edit by hand.',
        'group': slug,
        'sources': sources,
        'pses': {'coverage': coverage, 'themes': themes, 'subs': subs, 'subgroups': sg_labels, 'questions': questions},
        'branches': branch,
        'representation': representation(cfg),
        'pipeline': pipeline(cfg, d),
        'snps': snps(cfg),
        'snps_period': SNPS_PERIOD if cfg['snps'] else {},
    }


def main():
    stale = []
    for slug in GROUPS:
        out = ROOT / f'isc/data/isc-{slug}-toolkit.json'
        text = json.dumps(build(slug), ensure_ascii=False, separators=(',', ':')) + '\n'
        if '--check' in sys.argv:
            if not out.exists() or out.read_text(encoding='utf-8') != text:
                stale.append(out.name)
        else:
            out.write_text(text, encoding='utf-8')
            print('wrote', out.relative_to(ROOT), len(text), 'bytes')
    if stale:
        raise SystemExit('Out of date: ' + ', '.join(stale) + '; run scripts/build-isc-group-toolkits.py')
    if '--check' in sys.argv:
        print('ISC group toolkit files are current')


if __name__ == '__main__':
    main()
