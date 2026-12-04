#!/usr/bin/env python3
"""Build the Pride hub's staffing survey data from the Public Service Commission open data held on this site.

Inputs (all in data/register-gaps-2026-11, as recorded in data/register-gaps-manifest.json):
  2025 SNPS  CFPPSC_SNPS01 all respondents, SNPS04 visible minorities, SNPS05 Indigenous Peoples,
             SNPS18 sexual orientation, SNPS19 identity, SNPS22 visible minority subgroup, SNPS23 Indigenous subgroup
  2023 SNPS  CFPPSC_SNPS18 2SLGBTQIA+ identity
Output: pride-fierte/data/snps-sogi.json and CSV files in pride-fierte/data/csv.

Method (the same as data/snps-2025-by-organization.json): weighted shares rounded to whole per cent; for a group of
fewer than 2,000 weighted respondents the published percentages are added, for a larger group the weighted counts
are used. The shares of each subgroup who selected an orientation or identity are small, so they keep the
Commission's own percentage to one decimal place. "Don't know" stays in the base. A result with no "All respondents" row was not published (fewer than 10
respondents) and is left out, never set to zero. Run: python3 scripts/build-pride-snps-data.py
"""
import csv
import gzip
import io
import json
import pathlib
from decimal import Decimal, ROUND_HALF_UP

ROOT = pathlib.Path(__file__).resolve().parent.parent
RG = ROOT / 'data/register-gaps-2026-11'
OUT = ROOT / 'pride-fierte/data'
F25 = {'all': 'u-19392a36dfbfdff8/cfppsc_snps01-1.csv.gz', 'vm': 'u-def38a8a1ff025f7/cfppsc_snps04-1.csv.gz', 'ind': 'u-6737bbc4706467bd/cfppsc_snps05-1.csv.gz',
       'orient': 'u-1f6059cc279a04b5/cfppsc_snps18.csv.gz', 'ident': 'u-969fabf4c089fd6c/cfppsc_snps19.csv.gz',
       'vmsub': 'u-ef5190c33dd0919e/cfppsc_snps22.csv.gz', 'indsub': 'u-041b1683aef966ce/cfppsc_snps23.csv.gz'}
F23 = 'u-8a4016ff8d2c3856/cfppsc_snps18.csv.gz'
PS25, PS23 = 'Federal Public Service', 'Federal public service'
LARGE = 2000
AGREE = ['To a moderate extent', 'To a great extent']

ORIENT = [('Heterosexual', 'hetero', 'Hétérosexuels'), ('Lesbian', 'lesbian', 'Lesbiennes'), ('Gay', 'gay', 'Gais'), ('Bisexual', 'bisexual', 'Bisexuels'),
          ('Asexual', 'asexual', 'Asexuels'), ('Pansexual', 'pansexual', 'Pansexuels'), ('Another sexual orientation', 'otherorient', 'Autre orientation sexuelle'),
          ('Prefer not to specify', 'pnsorient', 'Préfèrent ne pas répondre (orientation)')]
IDENT = [('Cisgender', 'cis', 'Cisgenres'), ('Two-Spirit', 'twospirit', 'Bispirituels'), ('Transgender', 'trans', 'Transgenres'), ('Queer', 'queer', 'Queers'),
         ('Questioning', 'questioning', 'En questionnement'), ('Intersex', 'intersex', 'Intersexes'), ('Gender non-binary', 'nonbinary', 'Non binaires'),
         ('Another gender identity', 'otherid', 'Autre identité de genre')]
VMSUB = [('Black', 'Noirs'), ('Chinese', 'Chinois'), ('South Asian', 'Sud-Asiatiques'), ('Southeast Asian', 'Asiatiques du Sud-Est'), ('Filipino', 'Philippins'),
         ('Arab', 'Arabes'), ('West Asian', 'Asiatiques occidentaux'), ('Latin American', 'Latino-Américains'), ('Korean', 'Coréens'), ('Japanese', 'Japonais'),
         ('Other', 'Autre minorité visible')]
INDSUB = [('First Nations', 'Premières Nations'), ('Métis', 'Métis'), ('Inuk (Inuit)', 'Inuit'), ('Yes, but prefer not to specify', 'Oui, mais préfèrent ne pas préciser')]
# GDR_11A_n and GDR_11B_n options, from the 2025 list of questions (CFPPSC_SNPS14)
GDR = {'GDR_11A_1': ('Lesbian', 'Lesbienne'), 'GDR_11A_2': ('Gay', 'Gai'), 'GDR_11A_3': ('Bisexual', 'Bisexuel'), 'GDR_11A_4': ('Asexual', 'Asexuel'),
       'GDR_11A_5': ('Pansexual', 'Pansexuel'), 'GDR_11A_7': ('Another sexual orientation', 'Autre orientation sexuelle'),
       'GDR_11B_2': ('Two-Spirit', 'Bispirituel'), 'GDR_11B_3': ('Transgender', 'Transgenre'), 'GDR_11B_4': ('Queer', 'Queer'), 'GDR_11B_5': ('Questioning', 'En questionnement'),
       'GDR_11B_6': ('Intersex', 'Intersexe'), 'GDR_11B_7': ('Gender non-binary', 'Non binaire'), 'GDR_11B_8': ('Another gender identity', 'Autre identité de genre')}
# question -> answers counted, better direction, English, French
Q25 = {
    'STA_14A': (['Yes'], 'neg', 'Experienced biases or barriers that disadvantaged them in a staffing process', 'Ont été confrontés à des préjugés ou à des obstacles qui les ont désavantagés dans un processus de dotation'),
    'STA_13': (['Yes'], 'pos', 'Staffing processes in their organization reduce or eliminate biases and barriers', 'Les processus de dotation de leur organisation réduisent ou éliminent les préjugés et les obstacles'),
    'STA_01E': (AGREE, 'pos', 'Selection for a position in their work unit is done fairly', 'Dans leur unité de travail, la sélection d’une personne pour un poste est équitable'),
    'STA_01F': (AGREE, 'pos', 'Non-advertised appointments in their work unit are done fairly', 'Dans leur unité de travail, les nominations non annoncées sont équitables'),
    'STA_01A': (AGREE, 'pos', 'Staffing in their work unit is carried out in a transparent way', 'Dans leur unité de travail, la dotation est menée de manière transparente'),
    'STA_09C': (['Yes'], 'pos', 'Received an offer of appointment', 'Ont reçu une offre de nomination'),
    'STA_04': (['Yes'], 'pos', 'Acted in a position for 4 months or longer', 'Ont occupé un poste par intérim pendant 4 mois ou plus'),
}
GROUNDS = {'STA_14B_7': ('Sexual orientation', 'Orientation sexuelle'), 'STA_14B_8': ('Gender identity or expression', 'Identité ou expression de genre'),
           'STA_14B_6': ('Sex', 'Sexe'), 'STA_14B_1': ('Race', 'Race'), 'STA_14B_2': ('National or ethnic origin', 'Origine nationale ou ethnique'),
           'STA_14B_12': ('Disability', 'Déficience'), 'STA_14B_5': ('Age', 'Âge')}
STAGES = {'STA_14C_1': ('Job application', 'Soumission de la candidature'), 'STA_14C_2': ('Automated screening', 'Présélection automatisée'),
          'STA_14C_3': ('Organizational screening', 'Présélection organisationnelle'), 'STA_14C_4': ('Written exam', 'Examen écrit'), 'STA_14C_5': ('Interviews', 'Entrevues'),
          'STA_14C_6': ('Reference checks', 'Vérification des références'), 'STA_14C_7': ('Appointments', 'Nominations'),
          'STA_14C_8': ('Second language evaluation', 'Évaluation de langue seconde'), 'STA_14C_9': ('Security clearance', 'Autorisation de sécurité')}
COMP = {'VISMIN_FL': ['Visible minority'], 'IIDFLAG': ['Indigenous identity'], 'DDIS_FL': ['Yes, has at least one disability'],
        'GDR_10': ['Woman']}
Q23 = {
    'sta_57': (['Yes'], 'neg', 'Experienced biases or barriers that disadvantaged them in a staffing process', 'Ont été confrontés à des préjugés ou à des obstacles qui les ont désavantagés dans un processus de dotation'),
    'sta_56': (['Yes'], 'pos', 'Staffing processes in their organization reduce or eliminate biases and barriers', 'Les processus de dotation de leur organisation réduisent ou éliminent les préjugés et les obstacles'),
    'sta_10a_e': (AGREE, 'pos', 'Selection for a position in their work unit is done fairly', 'Dans leur unité de travail, la sélection d’une personne pour un poste est équitable'),
    'sta_10a_a': (AGREE, 'pos', 'Staffing in their work unit is carried out in a transparent way', 'Dans leur unité de travail, la dotation est menée de manière transparente'),
    'sta_38c': (['Yes'], 'pos', 'Received an offer of appointment', 'Ont reçu une offre de nomination'),
    'sta_20': (['Yes'], 'pos', 'Acted in a position for 4 months or longer', 'Ont occupé un poste par intérim pendant 4 mois ou plus'),
    'sta_66': (AGREE, 'pos', 'Diversity and inclusion initiatives related to staffing in their organization are adequate', 'Les initiatives de diversité et d’inclusion liées à la dotation dans leur organisation sont adéquates'),
}
G23 = {'Identifies as 2SLGBTQIA+': 'lgbt', 'Does not identify as 2SLGBTQIA+': 'notlgbt', 'Prefer not to say': 'pns', 'All respondents': 'all'}


def rows(rel, enc='utf-8-sig'):
    raw = gzip.open(RG / rel).read()
    return list(csv.DictReader(io.StringIO(raw.decode(enc))))


def share_of(share, count, total):
    p = Decimal(100 * count) / Decimal(total) if total >= LARGE else 100 * share
    return int(p.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def num(x):
    x = (x or '').strip()
    return Decimal(x) if x else None


def accumulate(data, gcol, qdefs, gmap=None, keep_dept=None):
    """Return {dept: {group: {question: [share, count, total]}}} for the answers counted in qdefs."""
    acc, fr = {}, {}
    for r in data:
        q = r['question']
        if q not in qdefs:
            continue
        g = 'all' if gcol is None else (gmap.get(r[gcol]) if gmap else r[gcol])
        if not g:
            continue
        dept = r['dept_e'].strip()
        if keep_dept and dept != keep_dept:
            continue
        fr.setdefault(dept, r['dept_f'].strip())
        s, n = num(r['shr_w_resp']), num(r['total_w_resp'])
        if s is None or n is None:
            continue
        cell = acc.setdefault(dept, {}).setdefault(g, {}).setdefault(q, [Decimal(0), 0, None])
        if r['question_value_e'] == 'All respondents':
            cell[2] = int(n)
        elif r['question_value_e'] in qdefs[q]:
            cell[0] += s
            cell[1] += int(n)
    return acc, fr


def finish(groups):
    """{group: {q: [pct, base]}} for published cells only."""
    return {g: {q: [share_of(*c), c[2]] for q, c in sorted(qs.items()) if c[2]} for g, qs in groups.items()}


def finish_pub(groups):
    """{group: {q: [published percentage to one decimal, base]}}: the Commission's own percentage, for small shares."""
    return {g: {q: [float((100 * c[0]).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP)), c[2]] for q, c in sorted(qs.items()) if c[2]} for g, qs in groups.items()}


def write_csv(name, header, body):
    (OUT / 'csv').mkdir(parents=True, exist_ok=True)
    with open(OUT / 'csv' / name, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(body)


def main():
    out = {'source': {'en': 'Public Service Commission of Canada, Staffing and Non-Partisanship Survey open data', 'fr': 'Commission de la fonction publique du Canada, données ouvertes du Sondage sur la dotation et l’impartialité politique'},
           'dataset2025': 'https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
           'files': {k: v for k, v in F25.items()} | {'2023': F23}}
    q25 = {q: d[0] for q, d in Q25.items()} | {q: ['Selected'] for q in list(GROUNDS) + list(STAGES)}
    gr = {}
    allr, _ = accumulate(rows(F25['all']), None, q25 | {k: ['Selected'] for k in GDR} | COMP)
    orient, fr_o = accumulate(rows(F25['orient']), 'gdr_11A_e', q25 | COMP, {e: i for e, i, _ in ORIENT})
    ident, fr_i = accumulate(rows(F25['ident']), 'gdr_11B_e', q25 | COMP, {e: i for e, i, _ in IDENT})
    ps = {}
    ps.update(finish(allr.get(PS25, {})))
    ps.update(finish(orient.get(PS25, {})))
    ps.update(finish(ident.get(PS25, {})))
    out['y2025'] = {
        'period': {'en': 'Survey June 5 to August 14, 2025; staffing experiences from April 1, 2024, to March 31, 2025', 'fr': 'Sondage du 5 juin au 14 août 2025; expériences de dotation du 1er avril 2024 au 31 mars 2025'},
        'groups': [{'id': 'all', 'en': 'All respondents', 'fr': 'Ensemble des répondants', 'kind': 'all'}]
                  + [{'id': i, 'en': e, 'fr': f, 'kind': 'orient'} for e, i, f in ORIENT] + [{'id': i, 'en': e, 'fr': f, 'kind': 'ident'} for e, i, f in IDENT],
        'questions': {q: {'dir': d, 'en': e, 'fr': f} for q, (_, d, e, f) in Q25.items()},
        'grounds': {q: {'en': e, 'fr': f} for q, (e, f) in GROUNDS.items()},
        'stages': {q: {'en': e, 'fr': f} for q, (e, f) in STAGES.items()},
        'comp': {q: {'en': e, 'fr': f} for q, (e, f) in {'VISMIN_FL': ('Members of visible minorities', 'Membres des minorités visibles'), 'IIDFLAG': ('Indigenous', 'Autochtones'),
                                                          'DDIS_FL': ('Persons with a disability', 'Personnes en situation de handicap'), 'GDR_10': ('Women', 'Femmes')}.items()},
        'ps': ps,
    }
    # Two-Spirit respondents by Indigenous identity flag, as published (weighted counts and the Commission's own shares)
    ts = {}
    for r in rows(F25['ident']):
        if r['dept_e'].strip() == PS25 and r['gdr_11B_e'] == 'Two-Spirit' and r['question'] == 'IIDFLAG':
            key = {'Indigenous identity': 'ind', 'Non-Indigenous identity': 'notind', 'All respondents': 'all'}.get(r['question_value_e'])
            if key:
                ts[key] = {'pct': float((100 * num(r['shr_w_resp'])).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP)), 'n': int(num(r['total_w_resp']))}
    out['y2025']['twospirit_iid'] = ts
    # organizations: the seven questions for each orientation and identity group
    orgs = {}
    for src, frn in ((orient, fr_o), (ident, fr_i)):
        for dept, groups in src.items():
            if dept == PS25:
                continue
            rec = orgs.setdefault(dept, {'fr': frn.get(dept, dept), 'r': {}})
            for g, vals in finish({g: {q: c for q, c in qs.items() if q in Q25} for g, qs in groups.items()}).items():
                if vals:
                    rec['r'][g] = {q: v[0] for q, v in vals.items()}
    for dept, groups in allr.items():
        if dept in orgs:
            vals = finish({'all': {q: c for q, c in groups.get('all', {}).items() if q in Q25}})['all']
            if vals:
                orgs[dept]['r']['all'] = {q: v[0] for q, v in vals.items()}
    out['y2025']['orgs'] = dict(sorted(orgs.items()))

    # intersections: share of each visible minority and Indigenous subgroup who selected each orientation or identity
    gq = {k: ['Selected'] for k in GDR}
    inter = {}
    for key, rel, col, names in (('vmsub', F25['vmsub'], 'pg_05_e', VMSUB), ('indsub', F25['indsub'], 'abm_01_e', INDSUB)):
        acc, _ = accumulate(rows(rel), col, gq, keep_dept=PS25)
        cells = finish_pub(acc.get(PS25, {}))
        inter[key] = [{'en': e, 'fr': f, 'r': cells.get(e, {})} for e, f in names]
    for key, rel, col, gmap in (('vm', F25['vm'], 'vismin_fl_e', {'Members of Visible Minorities': 'vm', 'Not members of visible minorities': 'notvm'}),
                                ('ind', F25['ind'], 'iidflag_e', {'Indigenous': 'ind', 'Non-Indigenous': 'notind'})):
        acc, _ = accumulate(rows(rel), col, gq, gmap, keep_dept=PS25)
        inter[key] = finish_pub(acc.get(PS25, {}))
    inter['all'] = finish_pub({'all': allr.get(PS25, {}).get('all', {})}).get('all', {})
    inter['all'] = {q: v for q, v in inter['all'].items() if q in GDR}
    inter['options'] = {q: {'en': e, 'fr': f} for q, (e, f) in GDR.items()}
    out['y2025']['inter'] = inter

    # 2023: 2SLGBTQIA+ identity flag
    d23 = rows(F23)
    acc23, fr23 = accumulate(d23, 'gdrplus_fl_e', {q: d[0] for q, d in Q23.items()}, G23)
    out['y2023'] = {
        'period': {'en': 'Staffing experiences from September 16, 2022, to September 15, 2023', 'fr': 'Expériences de dotation du 16 septembre 2022 au 15 septembre 2023'},
        'questions': {q: {'dir': d, 'en': e, 'fr': f} for q, (_, d, e, f) in Q23.items()},
        'ps': finish(acc23.get(PS23, {})),
        'orgs': {dept: {'fr': fr23.get(dept, dept), 'r': {g: {q: v[0] for q, v in qs.items()} for g, qs in finish(groups).items() if qs}}
                 for dept, groups in sorted(acc23.items()) if dept != PS23},
    }
    (OUT / 'snps-sogi.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    # CSV files
    gl = out['y2025']['groups']
    write_csv('snps2025-staffing-by-orientation-identity.csv', ['Question', 'Measure', 'Mesure', 'Group', 'Groupe', 'Result (%)', 'Weighted respondents in base'],
              [[q, Q25[q][2], Q25[q][3], g['en'], g['fr'], ps.get(g['id'], {}).get(q, [None])[0], ps.get(g['id'], {}).get(q, [None, None])[1]] for q in Q25 for g in gl])
    write_csv('snps2025-grounds-stages-by-orientation-identity.csv', ['Question', 'Item', 'Élément', 'Group', 'Groupe', 'Selected (%)', 'Weighted respondents in base'],
              [[q, lab[0], lab[1], g['en'], g['fr'], ps.get(g['id'], {}).get(q, [None])[0], ps.get(g['id'], {}).get(q, [None, None])[1]]
               for q, lab in list(GROUNDS.items()) + list(STAGES.items()) for g in gl])
    write_csv('snps2025-orientation-identity-by-racial-and-indigenous-subgroup.csv', ['Subgroup', 'Sous-groupe', 'Orientation or identity', 'Orientation ou identité', 'Selected (%)', 'Weighted respondents who answered'],
              [[s['en'], s['fr'], GDR[q][0], GDR[q][1], s['r'].get(q, [None])[0], s['r'].get(q, [None, None])[1]] for key in ('vmsub', 'indsub') for s in inter[key] for q in GDR])
    write_csv('snps2025-staffing-by-orientation-identity-by-organization.csv', ['Organization', 'Organisation', 'Group', 'Groupe', 'Question', 'Measure', 'Result (%)'],
              [[d, rec['fr'], g['en'], g['fr'], q, Q25[q][2], rec['r'].get(g['id'], {}).get(q)] for d, rec in out['y2025']['orgs'].items() for g in gl for q in Q25 if rec['r'].get(g['id'], {}).get(q) is not None])
    write_csv('snps2023-staffing-by-2slgbtqia-identity.csv', ['Organization', 'Organisation', 'Question', 'Measure', '2SLGBTQIA+ (%)', 'Not 2SLGBTQIA+ (%)', 'Prefer not to say (%)', 'All respondents (%)'],
              [[PS23, 'Fonction publique fédérale', q, Q23[q][2]] + [out['y2023']['ps'].get(g, {}).get(q, [None])[0] for g in ('lgbt', 'notlgbt', 'pns', 'all')] for q in Q23]
              + [[d, rec['fr'], q, Q23[q][2]] + [rec['r'].get(g, {}).get(q) for g in ('lgbt', 'notlgbt', 'pns', 'all')] for d, rec in out['y2023']['orgs'].items() for q in Q23])
    print('2025 groups', len(ps), 'orgs', len(out['y2025']['orgs']), '| 2023 orgs', len(out['y2023']['orgs']), '| subgroups', len(inter['vmsub']), len(inter['indsub']))


if __name__ == '__main__':
    main()
