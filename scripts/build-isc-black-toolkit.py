#!/usr/bin/env python3
"""Build isc/data/isc-black-toolkit.json for the ISC Black employees page.

Every value is copied from a file already published in this repository:

* isc/racialized-employees/data.json (PSES 2024 department and public service
  rows, PSES 2024 branch rows, PSC staffing activity, TBS subgroups)
* data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv
  (TBS Black employees by department and public service total, 2017 to 2025)
* data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv
  (2025 Staffing and Non-Partisanship Survey, Black respondents)
* racialized-racises/data/survey-2024.json (French PSES theme names already used on the site)

No value is estimated, imputed or reconstructed. Suppressed or unavailable
cells stay null. Percentage-point gaps are not stored; the page calculates them
from the published rounded percentages and says so.

Usage:
  python3 scripts/build-isc-black-toolkit.py          # write the JSON
  python3 scripts/build-isc-black-toolkit.py --check  # fail if the JSON is stale
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'isc/data/isc-black-toolkit.json'
DATA = ROOT / 'isc/racialized-employees/data.json'
TBS = ROOT / 'data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv'
SNPS = ROOT / 'data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv'
FRENCH_THEMES = ROOT / 'racialized-racises/data/survey-2024.json'

ISC_EN = 'Indigenous Services Canada'
ISC_ORG = '17'
PS_ORG = '0'
G_BLACK, G_NOT_BLACK, G_ALL = '150', '151', '197'
# ISC racial-identity groups shown beside Black respondents in the question view.
SUBGROUPS = ['150', '152', '154', '156', '158', '160', '162', '166', '164']
BRANCH_BLACK, BRANCH_NOT_BLACK = 16, 10
YES_NO = ('Q58', 'Q65')

MEANS_FR = {
    'the share who agreed': 'la part des répondants d’accord',
    'the share who disagreed': 'la part des répondants en désaccord',
    'the share who answered no': 'la part des répondants ayant répondu non',
    'the share who answered yes': 'la part des répondants ayant répondu oui',
    'the share who reported the least of it, the most positive end of this scale':
        'la part ayant choisi le bas de l’échelle, soit la réponse la plus favorable',
    'the share who gave the most positive answers': 'la part ayant donné les réponses les plus favorables',
    'the survey’s own most positive answer, which the published file does not name':
        'la réponse la plus favorable selon le sondage, que le fichier publié ne nomme pas',
}
GATE_FR = {
    'Asked only of respondents who reported harassment':
        'Posée seulement aux répondants ayant déclaré du harcèlement',
    'Asked only of respondents who reported discrimination':
        'Posée seulement aux répondants ayant déclaré de la discrimination',
    'Asked only of respondents who reported harassment and did not file a grievance or formal complaint':
        'Posée seulement aux répondants ayant déclaré du harcèlement sans déposer de grief ni de plainte officielle',
    'Asked only of respondents who reported discrimination and did not file a grievance or formal complaint':
        'Posée seulement aux répondants ayant déclaré de la discrimination sans déposer de grief ni de plainte officielle',
    'Asked only of respondents who had a pay or compensation issue':
        'Posée seulement aux répondants ayant eu un problème de paye ou de rémunération',
    'Put to some respondents only, in a way the file does not record':
        'Posée à certains répondants seulement, selon une règle que le fichier ne précise pas',
    'Asked only of respondents who requested workplace accommodation':
        'Posée seulement aux répondants ayant demandé des mesures d’adaptation',
    'Asked only of respondents who had accommodation measures implemented':
        'Posée seulement aux répondants pour qui des mesures d’adaptation ont été mises en place',
}
SOURCES = {
    'pses': {
        'en': '2024 Public Service Employee Survey, results by employment equity group',
        'fr': 'Sondage auprès des fonctionnaires fédéraux de 2024, résultats par groupe visé par l’équité en matière d’emploi',
        'url_en': 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
        'url_fr': 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
    },
    'pses-branches': {
        'en': '2024 Public Service Employee Survey, employee groups by second organizational level (CSV)',
        'fr': 'Sondage auprès des fonctionnaires fédéraux de 2024, groupes d’employés par deuxième niveau organisationnel (CSV)',
        'url_en': 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2024/EELEVEL2ID.csv',
        'url_fr': 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2024/EELEVEL2ID.csv',
    },
    'tbs-subgroups': {
        'en': 'Treasury Board of Canada Secretariat: distribution of employees by designated subgroup and department, members of visible minorities',
        'fr': 'Secrétariat du Conseil du Trésor du Canada : répartition des employés par sous-groupe désigné et par ministère, membres des minorités visibles',
        'url_en': 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-members-visible-minorities.html',
        'url_fr': 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-membres-minorites-visibles.html',
    },
    'tbs-representation': {
        'en': 'Treasury Board of Canada Secretariat: representation of members of visible minorities by department, with workforce availability',
        'fr': 'Secrétariat du Conseil du Trésor du Canada : représentation des membres des minorités visibles par ministère, avec la disponibilité au sein de la population active',
        'url_en': 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-members-visible-minority-group-department-agency-departmental-workforce-availability-estimates.html',
        'url_fr': 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-membres-minorites-visibles-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html',
    },
    'psc-ee': {
        'en': 'Public Service Commission: employment equity data by organization',
        'fr': 'Commission de la fonction publique : données sur l’équité en matière d’emploi par organisation',
        'url_en': 'https://www5.psc-cfp.gc.ca/dsad-dsda/ee-by-org/index-en.html',
        'url_fr': 'https://www5.psc-cfp.gc.ca/dsad-dsda/ee-by-org/index-fr.html',
    },
    'snps-2025': {
        'en': '2025 Staffing and Non-Partisanship Survey open data',
        'fr': 'Données ouvertes du Sondage sur la dotation et l’impartialité politique de 2025',
        'url_en': 'https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
        'url_fr': 'https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
    },
}
# SNPS measures: True when a higher share is the more favourable result.
# The 2025 questionnaire and the lookback period it gives for questions about recent staffing activities.
SNPS_QUESTIONNAIRE_2025 = {
    'en': '2025 questionnaire', 'fr': 'Questionnaire de 2025',
    'url_en': 'https://www.canada.ca/en/public-service-commission/services/staffing-and-non-partisanship-survey/2025-staffing-non-partisanship-survey.html',
    'url_fr': 'https://www.canada.ca/fr/commission-fonction-publique/services/sondage-dotation-et-impartialite-politique/sondage-dotation-impartialite-politique-2025.html',
}
SNPS_PERIOD_2025 = {'en': 'April 1, 2024 to March 31, 2025', 'fr': 'Du 1er avril 2024 au 31 mars 2025'}
SNPS_HIGHER_IS_BETTER = {
    'STA_14A': False, 'STA_13': True, 'STA_01E': True, 'STA_01F': True,
    'STA_01A': True, 'STA_09C': True, 'STA_04': True,
}
STAGES = [('Applicants', 'Postulants'), ('Hires', 'Embauches'), ('Promotions', 'Promotions'),
          ('Acting appointments', 'Nominations intérimaires'), ('Employees', 'Employés')]


def pct(v):
    """Published percentage, or None for suppressed, unavailable or invalid cells."""
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v == 9999 or not 0 <= v <= 100:
        return None
    return v


def count(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v == 9999 or v < 0 or v != int(v):
        return None
    return int(v)


def pair(row, pos_index, n_index):
    if not row:
        return None
    p = pct(row[pos_index])
    n = count(row[n_index])
    # A percentage published with zero responses is a placeholder, not a result.
    if p is None or n == 0:
        return None
    return [p, n]


def num(text):
    text = (text or '').strip()
    if not text:
        return None
    value = float(text)
    return int(value) if value == int(value) else value


def build():
    d = json.loads(DATA.read_text(encoding='utf-8'))
    p = d['pses']
    if p['metrics'][7] != 'positive' or p['metrics'][13] != 'anscount':
        raise SystemExit('Unexpected PSES metric order')
    groups = p['groups']
    expected = {G_BLACK: 'EEDV_19 = 1', G_NOT_BLACK: 'EEDV_19 = 2'}
    for gid, code in expected.items():
        if groups[gid]['code'] != code:
            raise SystemExit('Unexpected PSES group ' + gid)
    if groups[G_ALL]['en'] != 'All respondents':
        raise SystemExit('Unexpected PSES all-respondents group')

    french = json.loads(FRENCH_THEMES.read_text(encoding='utf-8'))
    theme_fr = {}
    for q in french['q']:
        for en_key, fr_key in (('ind_en', 'ind_fr'), ('sub_en', 'sub_fr')):
            if q.get(en_key) and q.get(fr_key):
                theme_fr[q[en_key]] = q[fr_key]
    themes = {}
    for t in p['themes']:
        themes[str(t['id'])] = {'en': t['name'], 'fr': theme_fr[t['name']]}
    subs = {}
    for s in p['subs']:
        subs[str(s['id'])] = {'en': s['name'], 'fr': theme_fr[s['name']], 'theme': str(s['theme'])}

    rows = {(r[0], str(r[1]), str(r[2])): r for r in p['rows']}
    POS, N = 3 + 7, 3 + 13
    questions = []
    for key, q in p['questions'].items():
        if q.get('dir') != 1:
            continue
        # Keys follow the shared ISC group toolkit: g = Black, o = not Black, a = all respondents,
        # at ISC; pg, po and pa = the same groups across the public service.
        values = {
            'g': pair(rows.get((ISC_ORG, G_BLACK, key)), POS, N),
            'o': pair(rows.get((ISC_ORG, G_NOT_BLACK, key)), POS, N),
            'a': pair(rows.get((ISC_ORG, G_ALL, key)), POS, N),
            'pg': pair(rows.get((PS_ORG, G_BLACK, key)), POS, N),
            'po': pair(rows.get((PS_ORG, G_NOT_BLACK, key)), POS, N),
            'pa': pair(rows.get((PS_ORG, G_ALL, key)), POS, N),
        }
        sg = {g: pair(rows.get((ISC_ORG, g, key)), POS, N) for g in SUBGROUPS}
        extra = {}
        if q['id'] in YES_NO:
            # Published share answering "yes" (first response option) for the two victimization questions.
            labels = p['responseOptions'][q['id']]['en']
            if labels[:2] != ['Yes', 'No']:
                raise SystemExit('Unexpected response options for ' + q['id'])
            extra['yes'] = {k: pair(rows.get((org, g, key)), 3, N) for k, org, g in (
                ('g', ISC_ORG, G_BLACK), ('o', ISC_ORG, G_NOT_BLACK), ('a', ISC_ORG, G_ALL),
                ('pg', PS_ORG, G_BLACK), ('po', PS_ORG, G_NOT_BLACK))}
        questions.append({**extra,
            'id': q['id'], 'en': q['en'], 'fr': q['fr'],
            'theme': str(q['theme']), 'sub': str(q['sub']), 'better': 'higher',
            'means_en': q['means'], 'means_fr': MEANS_FR[q['means']],
            'gate_en': q['gate'] or '', 'gate_fr': GATE_FR[q['gate']] if q['gate'] else '',
            'v': values, 'sg': sg,
        })
    subgroup_labels = {g: {'en': groups[g]['en'], 'fr': groups[g]['fr']} for g in SUBGROUPS}

    # Branch results: Black and not Black respondents, positive measure only.
    b = d['branch']
    if b['metrics'][7] != 'MOSTPOS' or b['metrics'][12] != 'ANSCOUNT':
        raise SystemExit('Unexpected branch metric order')
    if b['groups'][str(BRANCH_BLACK)]['code'] != 'Q114A = 1' or b['groups'][str(BRANCH_NOT_BLACK)]['code'] != 'Q114A = 2':
        raise SystemExit('Unexpected branch groups')
    brows = {(int(r[0]), int(r[1]), int(r[2])): r for r in b['rows']}
    direction = {q['id']: q for q in p['questions'].values()}
    branch_q = []
    for qi, q in enumerate(b['questions']):
        meta = direction.get(q['id'])
        if not meta or meta.get('dir') != 1:
            continue
        cells = {}
        for br in b['branches']:
            black = pair(brows.get((int(br['id']), BRANCH_BLACK, qi)), 10, 15)
            other = pair(brows.get((int(br['id']), BRANCH_NOT_BLACK, qi)), 10, 15)
            if black:
                cells[br['id']] = [black, other]
        if any(c[0] for c in cells.values()):
            branch_q.append({'id': q['id'], 'cells': cells})
    branches = [{'id': br['id'], 'en': br['en'], 'fr': br['fr']} for br in b['branches']]

    # Representation: TBS Black employees, ISC and the public service total.
    rep = {'isc': [], 'ps': [], 'depts': []}
    with TBS.open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            if r['group_en'] != 'Black employees':
                continue
            # No Black-specific workforce availability is published, so the last value is always None.
            entry = [int(r['year']), num(r['group_count']), num(r['population']), num(r['representation_pct']), None]
            if r['organization_en'] == ISC_EN:
                rep['isc'].append(entry)
            elif r['organization_en'] == 'Public Service':
                rep['ps'].append(entry)
            if r['year'] == '2025' and r['organization_en'] != 'Public Service':
                rep['depts'].append([r['organization_en'], r['organization_fr'], num(r['population']),
                                     num(r['group_count']), num(r['representation_pct']), None])
    rep['isc'].sort(); rep['ps'].sort()
    rep['source'] = 'tbs-subgroups'
    rep['depts'].sort(key=lambda x: x[0])
    # Cross-check against the TBS subgroup extract already used on the page.
    for year, cnt, total, share, _ in rep['isc']:
        match = [s for s in d['subgroups'] if s['en'] == 'Black' and s['year'] == year]
        if len(match) != 1 or (match[0]['count'], match[0]['total'], match[0]['share']) != (cnt, total, share):
            raise SystemExit('ISC Black representation does not match the TBS subgroup extract for %s' % year)
    rep['iscRacialized'] = [[r['year'], r['share'], r['wfa'], r['basis']] for r in sorted(d['representation'], key=lambda r: r['year'])]

    # Staffing activity: published PSC shares are fractions of all ISC records at that stage.
    pipeline = []
    for r in d['psc']:
        if r['en'] != 'Black' or r['source'] != 'psc-ee':
            continue
        stage = [s for s in STAGES if s[0] == r['typeEn']]
        if not stage:
            continue
        share = r['share']
        if not isinstance(share, (int, float)) or not 0 <= share <= 1:
            raise SystemExit('Unexpected PSC share')
        pipeline.append([r['year'], r['typeEn'], int(r['count']), round(share * 100, 1)])
    pipeline = sorted({tuple(x) for x in pipeline})
    pipeline = [list(x) for x in pipeline]

    # 2025 SNPS: Black respondents at ISC, all ISC respondents, Black respondents public-service-wide.
    snps = {}
    with SNPS.open(encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh):
            if r['subgroup_en'] != 'Black' or r['survey_year'] != '2025':
                continue
            org = r['organization_en']
            if org not in (ISC_EN, 'Federal Public Service'):
                continue
            item = snps.setdefault(r['question_code'], {
                'q': r['question_code'], 'en': r['measure_en'], 'fr': r['measure_fr'],
                'better': 'higher' if SNPS_HIGHER_IS_BETTER[r['question_code']] else 'lower'})
            year = item.setdefault('y2025', {})
            if org == ISC_EN:
                year['g'] = [num(r['subgroup_pct']), num(r['subgroup_n'])]
                year['a'] = [num(r['org_all_pct']), num(r['org_all_n'])]
            else:
                year['pg'] = [num(r['subgroup_pct']), num(r['subgroup_n'])]
                year['pa'] = [num(r['org_all_pct']), num(r['org_all_n'])]
    order = ['STA_14A', 'STA_13', 'STA_01E', 'STA_01F', 'STA_01A', 'STA_09C', 'STA_04']
    snps_list = [snps[k] for k in order if k in snps]
    if len(snps_list) != len(order) or any(not all(k in x['y2025'] for k in ('g', 'a', 'pg', 'pa')) for x in snps_list):
        raise SystemExit('Missing SNPS comparison rows')

    for item in snps_list:
        item['code2025'] = item['q']
    return {
        'note': 'Built by scripts/build-isc-black-toolkit.py from files already published in this repository. Do not edit by hand.',
        'group': 'black',
        'sources': {**SOURCES, 'snps-questionnaire-2025': SNPS_QUESTIONNAIRE_2025},
        # self: the subgroup that is the same population as g (Black respondents at ISC).
        'pses': {'themes': themes, 'subs': subs, 'subgroups': subgroup_labels, 'self': G_BLACK, 'questions': questions},
        'branches': {'list': branches, 'questions': branch_q, 'meta': {}},
        'representation': rep,
        'pipeline': pipeline,
        'snps': snps_list,
        'snps_period': {'2025': SNPS_PERIOD_2025},
    }


def main():
    text = json.dumps(build(), ensure_ascii=False, separators=(',', ':')) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            raise SystemExit('isc/data/isc-black-toolkit.json is out of date; run scripts/build-isc-black-toolkit.py')
        print('isc-black-toolkit.json is current')
        return
    OUT.write_text(text, encoding='utf-8')
    print('wrote', OUT.relative_to(ROOT), len(text), 'bytes')


if __name__ == '__main__':
    main()
