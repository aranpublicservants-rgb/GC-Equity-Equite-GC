"""Racialized employees hub page. Called by scripts/build-group-hubs-pages.py."""
import csv
import importlib.util
import json
import pathlib
import re
import unicodedata

import docx

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('ghp', HERE / 'build-group-hubs-pages.py')
ghp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ghp)
from group_hub_lib import (ROOT, S, P, UL, OL, esc, pe, pf, ne, nf, dec, pts, Tables, td_pct, td_num, td_pts, td_text, th_row,
                           dir_note, compare, srcline, section, h3, details, line_chart, src, page_shell, hero, toc)

HUB = 'racialized-racises'
HD = ROOT / HUB
ALIAS = {'libraryandarchivesofcanada': 'libraryandarchivescanada', 'veteranaffairscanada': 'veteransaffairscanada',
         'royalcanadianmountedpolicepublicserviceemployees': 'royalcanadianmountedpolice', 'electionscanada': 'officeofthechiefelectoralofficer',
         'civilianreviewandcomplaintscommissionfortheroyalcanadianmountedpolice': 'civilianreviewandcomplaintscommissionforthercmp',
         'royalcanadianmountedpoliceexternalreviewcommittee': 'rcmpexternalreviewcommittee'}


def key(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r'[^a-z]', '', s)
    return ALIAS.get(s, s)


def rcsv(path):
    return list(csv.DictReader(open(path, encoding='utf-8-sig')))


def sig(raw):
    """PSC promotion study cell like '9.5%**' -> (9.5, 2)."""
    m = re.match(r'\s*(-?[\d.]+)%?(\**)', raw)
    return float(m.group(1)), len(m.group(2))


def promo_tables():
    d = docx.Document(ROOT / 'data/ee-reports/psc-promotion-rate-study-five-year-update-2024-en.docx')
    out = []
    for t in d.tables:
        out.append([[c.text.strip() for c in r.cells] for r in t.rows])
    return out


GRP_FR = {'Women': 'Femmes', 'Members of visible minorities': 'Membres des minorités visibles', 'Black': 'Noirs', 'Chinese': 'Chinois', 'Filipino': 'Philippins',
          'Japanese': 'Japonais', 'Korean': 'Coréens', 'Non-white Latin American': 'Latino-Américains non blancs', 'Person of mixed origin': 'Personnes d’origine mixte',
          'Person of Mixed Origin': 'Personnes d’origine mixte', 'South Asian / East Indian': 'Sud-Asiatiques ou Indiens de l’Est', 'Southeast Asian': 'Asiatiques du Sud-Est',
          'Non-white West Asian, North African or Arab': 'Asiatiques occidentaux, Nord-Africains ou Arabes non blancs', 'Other visible minority': 'Autre minorité visible',
          'Indigenous Peoples': 'Autochtones', 'Persons with disabilities': 'Personnes en situation de handicap'}


def build_racialized():
    T = Tables(HD)
    s24 = ghp.load(HUB, 'survey-2024.json')
    s22 = ghp.load(HUB, 'survey-2022.json')
    orgs = ghp.load(HUB, 'pses-orgs-2024.json')
    bidx = ghp.load(HUB, 'branches/index.json')
    tbs = ghp.load(HUB, 'tbs-departments-2025.json')
    SN = ghp.SNPS
    R = s24['r']
    Q = {q['id']: q for q in s24['q']}
    keyq = orgs['q']
    kq = {q['id']: q for q in keyq}
    G, O = 'rac', 'nonrac'
    gl = {g['id']: g for g in s24['groups']}

    def vv(q, g=G):
        return ghp.v(R, q, g)

    def nn(q, g=G):
        return ghp.n_(R, q, g)

    rep = rcsv(HD / 'data/csv/visible-minorities-representation-2017-2025.csv')
    rep = {int(r['As of March 31']): r for r in rep}
    subs = rcsv(HD / 'data/csv/visible-minority-subgroups-2017-2025.csv')
    hps = rcsv(HD / 'data/csv/visible-minorities-hires-promotions-separations-2016-2025.csv')
    occ = rcsv(HD / 'data/csv/visible-minorities-largest-occupational-groups-2025.csv')
    exrep = rcsv(ROOT / 'racialized-executives/executive-representation-2017-2025.csv')
    exsub = rcsv(ROOT / 'racialized-executives/racialized-executive-subgroups-2025.csv')
    exmov = rcsv(ROOT / 'racialized-executives/executive-movements-2024-2025.csv')
    extr = rcsv(ROOT / 'racialized-executives/executive-workforce-trends-2017-2025.csv')
    chrc = rcsv(ROOT / 'racialized-executives/chrc-management-executive-barriers-2025.csv')
    sal = rcsv(ROOT / 'women-femmes/data/csv/salary-distribution-by-group-2025.csv')
    audit = rcsv(ROOT / 'women-femmes/data/csv/psc-audit-recruitment-stages.csv')
    ar4a = [r for r in rcsv(ROOT / 'data/psc/ar4a.csv') if r['emp_equity_designated_group_e'] == 'Members of visible minorities']
    ar4c = {r['FISCAL_YEAR']: r for r in rcsv(ROOT / 'data/psc/ar4c.csv') if r['emp_equity_designated_group_e'] == 'Members of visible minorities'}
    PT = promo_tables()
    snps_org = json.load(open(ROOT / 'data/snps-2025-by-organization.json', encoding='utf-8'))

    y0, y1 = 2017, 2025
    vm0, vm1 = float(rep[y0]['Representation (%)']), float(rep[y1]['Representation (%)'])
    w1 = float(rep[y1]['Workforce availability (%)'])

    # ---------------------------------------------------- combined organization list
    tk = {key(o['en']): o for o in tbs['orgs'] if o['en'] != 'Public Service'}
    pk = {key(o['en']): o for o in orgs['orgs']}
    sk = {key(n): (n, d) for n, d in snps_org['orgs'].items()}
    combined = []
    for k in sorted(set(tk) | set(pk), key=lambda k: (tk.get(k) or pk.get(k))['en']):
        t, p = tk.get(k), pk.get(k)
        base = p or t
        combined.append({'k': k, 'en': base['en'], 'fr': (p['fr'] if p else t.get('fr') or t['en']), 't': t, 'p': p, 's': sk.get(k)})
    # files for the profile tool
    for o in orgs['orgs']:
        o['branch'] = any(d['id'] == o['id'] for d in bidx['depts'])
    (HD / 'data/pses-orgs-2024.json').write_text(json.dumps(orgs, ensure_ascii=False, separators=(',', ':')))
    snps_hub = {'orgs': [{'en': p['en'], 'r': {g: sk[key(p['en'])][1].get(g, {}) for g in ('all', 'rac', 'nonrac', 'black')}} for p in orgs['orgs'] if key(p['en']) in sk]}
    (HD / 'data/snps-2025-orgs.json').write_text(json.dumps(snps_hub, ensure_ascii=False, separators=(',', ':')))
    tbs_hub = {'orgs': [dict(o, en=pk[k]['en']) if k in pk else o for k, o in tk.items()]}
    (HD / 'data/tbs-orgs-2025.json').write_text(json.dumps(tbs_hub, ensure_ascii=False, separators=(',', ':')))

    below = [c for c in combined if c['t'] and c['t']['vm'] is not None and c['t']['wfa'] is not None and c['t']['vm'] < c['t']['wfa']]
    withwfa = [c for c in combined if c['t'] and c['t']['vm'] is not None and c['t']['wfa'] is not None]
    big_below = sorted([c for c in below if c['t']['n'] >= 1000], key=lambda c: c['t']['vm'] - c['t']['wfa'])
    dpub = [c for c in combined if c['p'] and (c['p']['pses'].get('g', {}).get('Q65') or [None])[0] is not None and (c['p']['pses'].get('o', {}).get('Q65') or [None])[0] is not None]
    dworse = [c for c in dpub if c['p']['pses']['g']['Q65'][0] > c['p']['pses']['o']['Q65'][0]]
    q24pub = [c for c in combined if c['p'] and (c['p']['pses'].get('g', {}).get('Q24') or [None])[0] is not None and (c['p']['pses'].get('o', {}).get('Q24') or [None])[0] is not None]
    q24worse = [c for c in q24pub if c['p']['pses']['g']['Q24'][0] < c['p']['pses']['o']['Q24'][0]]
    bigd = sorted([c for c in dpub if (c['p']['pses']['g']['Q65'][1] or 0) >= 300], key=lambda c: -c['p']['pses']['g']['Q65'][0])

    t16 = SN['tables']['t16']['rows']
    t17 = SN['tables']['t17']['rows']
    t18 = SN['tables']['t18']['rows']
    t8 = SN['tables']['t8']['rows']
    # promotion study tables
    ptab = {r[0]: r[1:] for r in PT[2][1:]}
    v_vm = sig(ptab['Members of visible minorities'][-1])
    v_bl = sig(ptab['Black'][-1])
    v_bl0 = sig(ptab['Black'][0])
    exec_paths = {name: {r[0]: r[1:] for r in PT[i][1:]} for name, i in (('within', 8), ('equiv', 9), ('entry', 10))}
    ex_vm_entry = sig(exec_paths['entry']['Members of visible minorities'][-1])
    ex_ch_entry = sig(exec_paths['entry']['Chinese'][-1])
    ex_bl_entry = sig(exec_paths['entry']['Black'][-1])
    hp = {(r['Movement'], r['Fiscal year']): r for r in hps}
    h25, p25, s25 = hp[('Hires', '2024–25')], hp[('Promotions', '2024–25')], hp[('Separations', '2024–25')]
    ex25 = [r for r in exrep if r['year'] == '2025']
    ex_all = [r for r in ex25 if r['level'] == 'Executives'][0]
    ex5 = [r for r in ex25 if r['level'] == 'EX-05'][0]
    sal_vm = {r['Salary range']: float(r['Members of visible minorities (%)']) for r in sal}
    sal_all = {r['Salary range']: float(r['All employees (%)']) for r in sal}
    sal_bl = {r['Salary range']: float(r['Black employees (%)']) for r in sal}
    under75_vm = round(sal_vm['Under $50,000'] + sal_vm['$50,000 to $74,999'], 1)
    under75_all = round(sal_all['Under $50,000'] + sal_all['$50,000 to $74,999'], 1)
    under75_bl = round(sal_bl['Under $50,000'] + sal_bl['$50,000 to $74,999'], 1)
    aud = {r['Group']: r for r in audit}
    r22, ps22 = s22['r'], s22['ps']

    # ---------------------------------------------------- findings
    fe, ff = [], []
    fe.append(f'Members of visible minorities were {pe(vm1, 1)} of the core public administration as of March 31, 2025 ({ne(int(rep[y1]["Members of visible minorities"]))} employees), up from {pe(vm0, 1)} in 2017. Representation is above the current workforce availability estimate of {pe(w1, 1)}. <a href="#representation">See representation</a>.')
    ff.append(f'Les membres des minorités visibles représentaient {pf(vm1, 1)} de l’administration publique centrale au 31 mars 2025 ({nf(int(rep[y1]["Members of visible minorities"]))} employés), comparativement à {pf(vm0, 1)} en 2017. La représentation dépasse l’estimation actuelle de la disponibilité au sein de la population active, qui est de {pf(w1, 1)}. <a href="#representation">Voir la représentation</a>.')
    fe.append(f'Overall representation hides gaps. Representation was below the departmental workforce availability estimate in {len(below)} of the {len(withwfa)} organizations with published figures (count calculated), including ' + ', '.join(esc(c['en']) for c in big_below[:4]) + '. <a href="#departments">See departments</a>.')
    ff.append(f'La représentation globale cache des écarts. La représentation était inférieure à l’estimation ministérielle de la disponibilité dans {len(below)} des {len(withwfa)} organisations dont les chiffres sont publiés (décompte calculé), dont ' + ', '.join(esc(c['fr']) for c in big_below[:4]) + '. <a href="#departments">Voir les ministères</a>.')
    fe.append(f'In the 2024 survey, {pe(vv("Q65"))} of racialized respondents said they had been discriminated against at work in the past 12 months, compared with {pe(vv("Q65", O))} of non-racialized respondents. The figure was {pe(vv("Q65", "black"))} for Black respondents and {pe(vv("Q65", "otherrace"))} for respondents of another racial group. <a href="#experience">See the 2024 results</a>.')
    ff.append(f'Dans le sondage de 2024, {pf(vv("Q65"))} des répondants racisés ont déclaré avoir subi de la discrimination au travail au cours des 12 derniers mois, comparativement à {pf(vv("Q65", O))} des répondants non racisés. Le chiffre était de {pf(vv("Q65", "black"))} pour les répondants noirs et de {pf(vv("Q65", "otherrace"))} pour les répondants d’un autre groupe racial. <a href="#experience">Voir les résultats de 2024</a>.')
    fe.append(f'{pe(vv("Q44c"))} of racialized respondents said discrimination had hurt their career progress in the past 12 months, compared with {pe(vv("Q44c", O))} of non-racialized respondents. Among Black respondents the figure was {pe(vv("Q44c", "black"))}.')
    ff.append(f'{pf(vv("Q44c"))} des répondants racisés ont dit que la discrimination avait nui à la progression de leur carrière au cours des 12 derniers mois, comparativement à {pf(vv("Q44c", O))} des répondants non racisés. Chez les répondants noirs, le chiffre était de {pf(vv("Q44c", "black"))}.')
    fe.append(f'{pe(vv("Q24"))} of racialized respondents would feel safe speaking about racism in their work unit without fear of reprisal, compared with {pe(vv("Q24", O))} of non-racialized respondents and {pe(vv("Q24", "black"))} of Black respondents. {pe(vv("Q51"))} of racialized respondents said racism in their department had harmed their mental health ({pe(vv("Q51", O))} of non-racialized respondents).')
    ff.append(f'{pf(vv("Q24"))} des répondants racisés se sentiraient en sécurité de parler de racisme dans leur unité de travail sans crainte de représailles, comparativement à {pf(vv("Q24", O))} des répondants non racisés et à {pf(vv("Q24", "black"))} des répondants noirs. {pf(vv("Q51"))} des répondants racisés ont dit que le racisme dans leur ministère avait nui à leur santé mentale ({pf(vv("Q51", O))} des répondants non racisés).')
    fe.append(f'On most other measures, racialized respondents gave results as favourable as or more favourable than non-racialized respondents, for example feeling valued at work ({pe(vv("Q12"))} compared with {pe(vv("Q12", O))}). The gaps are concentrated in discrimination, its effect on careers, and the questions about racism in the workplace. <a href="#groups">See each racial group</a>.')
    ff.append(f'Pour la plupart des autres mesures, les répondants racisés ont donné des résultats aussi favorables ou plus favorables que les répondants non racisés, par exemple le sentiment d’être valorisé au travail ({pf(vv("Q12"))} comparativement à {pf(vv("Q12", O))}). Les écarts se concentrent sur la discrimination, ses effets sur la carrière et les questions sur le racisme au travail. <a href="#groups">Voir chaque groupe racial</a>.')
    fe.append(f'Racialized executives reported discrimination at {pe(vv("Q65", "racexec"))}, compared with {pe(vv("Q65", "nonracexec"))} of non-racialized executives, and {pe(vv("Q44c", "racexec"))} said discrimination had hurt their career progress ({pe(vv("Q44c", "nonracexec"))}). Racialized people were {pe(float(ex_all["share"]), 1)} of executives in 2025, compared with {pe(vm1, 1)} of all employees. <a href="#intersections">See intersections</a>.')
    ff.append(f'Les cadres racisés ont déclaré de la discrimination dans une proportion de {pf(vv("Q65", "racexec"))}, comparativement à {pf(vv("Q65", "nonracexec"))} des cadres non racisés, et {pf(vv("Q44c", "racexec"))} ont dit que la discrimination avait nui à la progression de leur carrière ({pf(vv("Q44c", "nonracexec"))}). Les personnes racisées représentaient {pf(float(ex_all["share"]), 1)} des cadres en 2025, comparativement à {pf(vm1, 1)} de l’ensemble des employés. <a href="#intersections">Voir les intersections</a>.')
    fe.append(f'In the 2025 staffing survey, {pe(t16["vm"][0])} of members of visible minorities who took part in an advertised process said biases or barriers had disadvantaged them, compared with {pe(t16["notvm"][0])} of other employees. {pe(t17["vm"][0])} of those who reported biases or barriers named race as the basis, and {pe(t18["vm"][4])} said they met them at the interview stage ({pe(t18["notvm"][4])} of other employees). <a href="#staffing">See staffing</a>.')
    ff.append(f'Dans le sondage de 2025 sur la dotation, {pf(t16["vm"][0])} des membres des minorités visibles ayant participé à un processus annoncé ont dit avoir été désavantagés par des préjugés ou des obstacles, comparativement à {pf(t16["notvm"][0])} des autres employés. {pf(t17["vm"][0])} de ceux qui ont signalé des préjugés ou des obstacles ont nommé la race comme motif, et {pf(t18["vm"][4])} ont dit les avoir rencontrés à l’étape des entrevues ({pf(t18["notvm"][4])} des autres employés). <a href="#staffing">Voir la dotation</a>.')
    fe.append(f'In a PSC audit of external recruitment, members of visible minorities were {pe(float(aud["Members of visible minorities"]["Application (%)"]), 1)} of applicants but {pe(float(aud["Members of visible minorities"]["Appointment (%)"]), 1)} of appointees. For Black candidates, the figures were {pe(float(aud["Black candidates"]["Application (%)"]), 1)} and {pe(float(aud["Black candidates"]["Appointment (%)"]), 1)}.')
    ff.append(f'Dans un audit du recrutement externe mené par la CFP, les membres des minorités visibles représentaient {pf(float(aud["Members of visible minorities"]["Application (%)"]), 1)} des candidats, mais {pf(float(aud["Members of visible minorities"]["Appointment (%)"]), 1)} des personnes nommées. Pour les candidats noirs, les chiffres étaient de {pf(float(aud["Black candidates"]["Application (%)"]), 1)} et de {pf(float(aud["Black candidates"]["Appointment (%)"]), 1)}.')
    fe.append(f'Members of visible minorities were {pe(float(h25["Members of visible minorities (%)"]), 1)} of hires and {pe(float(p25["Members of visible minorities (%)"]), 1)} of promotions in 2024-25, and {pe(float(s25["Members of visible minorities (%)"]), 1)} of separations. In PSC’s promotion study for 2010 to 2023, their promotion rate was {pe(v_vm[0], 1)} higher than that of other employees; for Black employees it moved from {pe(v_bl0[0], 1)} (2005 to 2018) to {pe(v_bl[0], 1)}. <a href="#careers">See careers</a>.')
    ff.append(f'Les membres des minorités visibles ont représenté {pf(float(h25["Members of visible minorities (%)"]), 1)} des embauches et {pf(float(p25["Members of visible minorities (%)"]), 1)} des promotions en 2024-2025, et {pf(float(s25["Members of visible minorities (%)"]), 1)} des départs. Dans l’étude de la CFP sur les promotions de 2010 à 2023, leur taux de promotion était supérieur de {pf(v_vm[0], 1)} à celui des autres employés; pour les employés noirs, il est passé de {pf(v_bl0[0], 1)} (2005 à 2018) à {pf(v_bl[0], 1)}. <a href="#careers">Voir les carrières</a>.')
    fe.append(f'{pe(under75_vm, 1)} of members of visible minorities earned under $75,000, compared with {pe(under75_all, 1)} of all employees and {pe(under75_bl, 1)} of Black employees (March 31, 2025; sum of two published salary ranges). <a href="#pay">See pay</a>.')
    ff.append(f'{pf(under75_vm, 1)} des membres des minorités visibles gagnaient moins de 75 000 $, comparativement à {pf(under75_all, 1)} de l’ensemble des employés et à {pf(under75_bl, 1)} des employés noirs (31 mars 2025; somme de deux échelles salariales publiées). <a href="#pay">Voir la rémunération</a>.')
    fe.append('The Auditor General found in 2023 that six audited organizations had equity action plans but did not measure or report on outcomes for racialized employees, and did not analyze complaint data. <a href="#audit">See the audit</a>.')
    ff.append('En 2023, la vérificatrice générale a constaté que six organisations auditées avaient des plans d’action sur l’équité, mais ne mesuraient pas les résultats pour les employés racisés, n’en rendaient pas compte et n’analysaient pas les données sur les plaintes. <a href="#audit">Voir l’audit</a>.')

    findings = ghp.section('findings', 'Main findings', 'Principaux constats',
                           OL(fe, ff, 'findings') + '<div class="howto"><h3 id="howto">' + S('How to read the numbers', 'Comment lire les chiffres') + '</h3>' + UL(*ghp.HOWTO)
                           + UL(['Workforce figures use the Employment Equity Act term “members of visible minorities”. Survey figures use “racialized”, the term in the survey question. Both are shown as published.'],
                                ['Les données sur l’effectif utilisent l’expression « membres des minorités visibles » de la Loi sur l’équité en matière d’emploi. Les données de sondage utilisent « racisé », le terme de la question du sondage. Les deux sont présentés tels qu’ils ont été publiés.']) + '</div>',
                           lede=('Members of visible minorities are a larger share of the core public administration in 2025 than in any year since 2017. The published data shows that representation alone does not settle whether barriers remain: discrimination, safety to speak about racism and access to leadership still differ.',
                                 'Les membres des minorités visibles représentent en 2025 une part de l’administration publique centrale plus importante que pour toute autre année depuis 2017. Les données publiées montrent que la représentation ne suffit pas à déterminer s’il reste des obstacles : la discrimination, la sécurité de parler de racisme et l’accès à la direction diffèrent encore.'))

    # ---------------------------------------------------- representation
    years = list(range(2017, 2026))
    chart = line_chart('chart-vm', [('s1', 'dot', {y: float(rep[y]['Representation (%)']) for y in years}, 'Representation', 'Représentation'),
                                    ('s2', 'sq', {y: float(rep[y]['Workforce availability (%)']) for y in years}, 'Workforce availability', 'Disponibilité')],
                       years, 10, 26, 2,
                       ('Members of visible minorities: representation and workforce availability, 2017 to 2025', 'Membres des minorités visibles : représentation et disponibilité, 2017 à 2025'),
                       (f'Line chart. Representation rose from {pe(vm0, 1)} in 2017 to {pe(vm1, 1)} in 2025. The workforce availability estimate was 13.0% for 2017 and 2018, 15.3% for 2019 to 2021, 17.2% for 2022, 17.3% for 2023 and 22.7% for 2024 and 2025. The table below has every value.',
                        f'Graphique linéaire. La représentation est passée de {pf(vm0, 1)} en 2017 à {pf(vm1, 1)} en 2025. L’estimation de la disponibilité était de 13,0 % pour 2017 et 2018, de 15,3 % de 2019 à 2021, de 17,2 % pour 2022, de 17,3 % pour 2023 et de 22,7 % pour 2024 et 2025. Le tableau ci-dessous présente toutes les valeurs.'),
                       [('s1', 'dot', 'Representation', 'Représentation'), ('s2', 'sq', 'Workforce availability estimate', 'Estimation de la disponibilité')])
    rows = []
    for y in years:
        r = rep[y]
        d = round(float(r['Representation (%)']) - float(r['Workforce availability (%)']), 1)
        rows.append('<tr>' + th_row(str(y), str(y)) + td_num(int(r['All employees'])) + td_num(int(r['Members of visible minorities'])) + td_pct(float(r['Representation (%)']), 1, 1) + td_pct(float(r['Workforce availability (%)']), 2, 1) + td_pts(d) + '</tr>')
    rep_t = T.table('Members of visible minorities in the core public administration, March 31, 2017 to 2025', 'Membres des minorités visibles dans l’administration publique centrale, 31 mars 2017 à 2025',
                    [('As of March 31', 'Au 31 mars'), ('All employees', 'Tous les employés'), ('Members of visible minorities', 'Membres des minorités visibles'), ('Representation', 'Représentation', 1), ('Workforce availability', 'Disponibilité', 2), ('Difference (points, calculated)', 'Écart (points, calculé)')], rows,
                    note=('Workforce availability is based on the 2011 Census for 2017 and 2018, the 2016 Census for 2019 to 2023, and the 2021 Census for 2024 and 2025. Estimates for 2017 to 2021 count Canadian citizens only; later ones also count permanent residents. A rise in the estimate is not a fall in representation.',
                          'La disponibilité est fondée sur le Recensement de 2011 pour 2017 et 2018, sur celui de 2016 pour 2019 à 2023 et sur celui de 2021 pour 2024 et 2025. Les estimations de 2017 à 2021 ne comptent que les citoyens canadiens; les suivantes comptent aussi les résidents permanents. Une hausse de l’estimation ne correspond pas à une baisse de la représentation.'))
    rep_t += '<p class="dl"><a href="data/csv/visible-minorities-representation-2017-2025.csv" download>' + S('Download this table (CSV)', 'Télécharger ce tableau (CSV)') + '</a></p>'
    subd = {}
    for r in subs:
        subd.setdefault(r['Subgroup'], {})[int(r['As of March 31'])] = r
    rows = []
    order = sorted([k for k in subd if k != 'All members of visible minorities'], key=lambda k: -int(subd[k][2025]['Employees']))
    for k in order + ['All members of visible minorities']:
        a, b = subd[k][2017], subd[k][2025]
        ch = round(float(b['Share of all employees (%)']) - float(a['Share of all employees (%)']), 1)
        grow = round(100 * (int(b['Employees']) - int(a['Employees'])) / int(a['Employees']))
        rows.append(('<tr class="grp">' if k.startswith('All') else '<tr>') + th_row(esc(k), esc(b['Sous-groupe'])) + td_num(int(a['Employees'])) + td_pct(float(a['Share of all employees (%)']), None, 1) + td_num(int(b['Employees'])) + td_pct(float(b['Share of all employees (%)']), None, 1) + td_pts(ch) + '</tr>')
    sub_t = T.table('Members of visible minorities by subgroup, core public administration, March 31, 2017 and 2025', 'Membres des minorités visibles par sous-groupe, administration publique centrale, 31 mars 2017 et 2025',
                    [('Subgroup', 'Sous-groupe'), ('Employees, 2017', 'Employés, 2017'), ('Share of all employees, 2017', 'Part de tous les employés, 2017'), ('Employees, 2025', 'Employés, 2025'), ('Share of all employees, 2025', 'Part de tous les employés, 2025'), ('Change in share (points, calculated)', 'Variation de la part (points, calculé)')], rows, wide=True,
                    note=('Subgroups are based on self-identification and use the TBS subgroup names. Every year from 2017 to 2025 is in the downloadable file. TBS does not publish workforce availability by subgroup in these tables.',
                          'Les sous-groupes reposent sur l’auto-identification et portent les noms utilisés par le SCT. Chaque année de 2017 à 2025 se trouve dans le fichier téléchargeable. Le SCT ne publie pas de disponibilité par sous-groupe dans ces tableaux.'))
    sub_t += '<p class="dl"><a href="data/csv/visible-minority-subgroups-2017-2025.csv" download>' + S('Download every year (CSV)', 'Télécharger toutes les années (CSV)') + '</a> · <a href="data/csv/visible-minority-subgroups-by-department-2025.csv" download>' + S('Subgroups by department, 2025 (CSV)', 'Sous-groupes par ministère, 2025 (CSV)') + '</a></p>'
    representation = ghp.section('representation', 'Representation', 'Représentation',
                                 h3('rep-trend', 'Representation over time', 'Représentation au fil du temps') + chart + rep_t + srcline('src-repseries', 'TBS, representation by designated group and fiscal year, with workforce availability', 'SCT, représentation par groupe désigné et exercice, avec la disponibilité')
                                 + h3('rep-sub', 'Subgroups', 'Sous-groupes') + sub_t
                                 + P(f'Black employees are the largest subgroup ({ne(int(subd["Black"][2025]["Employees"]))} employees, {pe(float(subd["Black"][2025]["Share of all employees (%)"]), 1)} of all employees in 2025). See the <a href="../communities/black/">Black employees page</a> for more on this group.',
                                     f'Les employés noirs forment le plus grand sous-groupe ({nf(int(subd["Black"][2025]["Employees"]))} employés, {pf(float(subd["Black"][2025]["Share of all employees (%)"]), 1)} de l’ensemble des employés en 2025). Consultez la <a href="../communities/black/?lang=fr">page sur les employés noirs</a> pour en savoir plus sur ce groupe.')
                                 + srcline('src-tbssub', 'TBS, distribution of employees by subgroup and department: members of visible minorities', 'SCT, répartition des employés par sous-groupe et ministère : membres des minorités visibles'),
                                 lede=('The Treasury Board of Canada Secretariat (TBS) reports how many employees in the core public administration self-identify as members of visible minorities, and compares this with workforce availability: the share of people in the Canadian workforce who are members of visible minorities and could do the work.',
                                       'Le Secrétariat du Conseil du Trésor du Canada (SCT) indique combien d’employés de l’administration publique centrale s’identifient comme membres des minorités visibles, et compare ce nombre à la disponibilité au sein de la population active, c’est-à-dire la part des personnes de la population active canadienne qui sont membres des minorités visibles et qui pourraient faire le travail.'))

    # ---------------------------------------------------- experience
    rows, csvr, last = [], [], None
    for q in keyq:
        if q['t'] != last:
            th = orgs['themes'][q['t']]
            rows.append('<tr class="grp"><th colspan="5" scope="colgroup">' + S(th['en'], th['fr']) + '</th></tr>')
            last = q['t']
        a, b, c = vv(q['id']), vv(q['id'], O), Q[q['id']]['ps'][0]
        rows.append('<tr>' + th_row(q['en'], q['fr'], dir_note(q['dir']) + f' <span class="qid">{q["id"]}</span>') + td_pct(a, 1) + td_pct(b, 2) + td_pct(c, 3) + '<td>' + compare(a, b, q['dir']) + '</td></tr>')
        csvr.append([q['id'], q['en'], q['fr'], q['dir'], a, b, c])
    exp_t = T.table('Racialized, non-racialized and all respondents, public service, 2024 survey', 'Répondants racisés, non racisés et ensemble des répondants, fonction publique, sondage de 2024',
                    [('Measure', 'Mesure'), ('Racialized', 'Racisés', 1), ('Non-racialized', 'Non racisés', 2), ('All respondents', 'Ensemble des répondants', 3), ('Racialized compared with non-racialized', 'Racisés comparativement aux non racisés', None, 'cmp')], rows, wide=True,
                    note=('Row labels are short summaries written for this site. The full wording is in the question explorer below.', 'Les libellés des lignes sont de courts résumés rédigés pour ce site. Le libellé complet se trouve dans l’explorateur de questions ci-dessous.'),
                    csv_name='pses2024-racialized-key-measures.csv', csv_header=['Question', 'Measure', 'Mesure', 'Better direction', 'Racialized (%)', 'Non-racialized (%)', 'All respondents (%)'], csv_rows=csvr)
    worse = [q for q in keyq if q['dir'] != 'neutral' and vv(q['id']) is not None and vv(q['id'], O) is not None and ((vv(q['id']) < vv(q['id'], O)) if q['dir'] == 'higher' else (vv(q['id']) > vv(q['id'], O)))]
    better = [q for q in keyq if q['dir'] != 'neutral' and vv(q['id']) is not None and vv(q['id'], O) is not None and ((vv(q['id']) > vv(q['id'], O)) if q['dir'] == 'higher' else (vv(q['id']) < vv(q['id'], O)))]
    nd = len([q for q in keyq if q['dir'] != 'neutral'])
    gaps4 = sorted(worse, key=lambda q: -abs(vv(q['id']) - vv(q['id'], O)))[:4]
    experience = ghp.section('experience', 'Workplace experience, 2024 survey', 'Expérience au travail, sondage de 2024',
                             exp_t + P(f'Racialized respondents had less favourable results than non-racialized respondents on {len(worse)} of the {nd} measures in this table and more favourable results on {len(better)} (counts calculated). The largest gaps were on these measures: ' + '; '.join(f'{x["en"][0].lower() + x["en"][1:] if not x["en"].startswith("Call") else x["en"]} ({pe(vv(x["id"]))} compared with {pe(vv(x["id"], O))})' for x in gaps4) + '.',
                                       f'Les répondants racisés ont obtenu des résultats moins favorables que les répondants non racisés pour {len(worse)} des {nd} mesures de ce tableau, et plus favorables pour {len(better)} (décomptes calculés). Les écarts les plus grands touchent ces mesures : ' + '; '.join(f'{x["fr"][0].lower() + x["fr"][1:]} ({pf(vv(x["id"]))} comparativement à {pf(vv(x["id"], O))})' for x in gaps4) + '.')
                             + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'),
                             lede=('The Public Service Employee Survey (PSES) asks about harassment, discrimination, career support, anti-racism and well-being. The 2024 survey ran from October 28 to December 31, 2024. “Non-racialized” means respondents who did not identify as racialized.',
                                   'Le Sondage auprès des fonctionnaires fédéraux (SAFF) porte sur le harcèlement, la discrimination, le soutien à la carrière, la lutte contre le racisme et le bien-être. Le sondage de 2024 s’est déroulé du 28 octobre au 31 décembre 2024. « Non racisés » désigne les répondants qui ne se sont pas identifiés comme racisés.'))

    original_2024_workbook = '<p>' + S(
        '<a data-gce-survey-source="ds-ac3f91d90de9" href="../workbook-browser.html?dataset=ds-ac3f91d90de9&amp;lang=en&amp;sheet=Racialized_Racialis%C3%A9">Open the full 2024 survey table for racialized employees</a>',
        '<a data-gce-survey-source="ds-ac3f91d90de9" href="../workbook-browser.html?dataset=ds-ac3f91d90de9&amp;lang=fr&amp;sheet=Racialized_Racialis%C3%A9">Consulter le tableau complet du SAFF 2024 pour les personnes racisées</a>',
    ) + '</p>'
    experience = experience.replace('</h2>', '</h2>' + original_2024_workbook, 1)

    # ---------------------------------------------------- racial groups
    rg = ['black', 'eastasian', 'seasian', 'southasian', 'arab', 'westasian', 'latin', 'otherrace', 'white']
    gq = ['Q65', 'Q58', 'Q44c', 'Q24', 'Q25', 'Q50', 'Q51', 'Q49', 'Q52', 'Q42', 'Q63', 'Q70', 'Q12', 'Q21', 'Q47', 'Q45', 'Q43', 'Q34', 'Q57_1', 'Q77']
    cols = [('Measure', 'Mesure')] + [(gl[g]['en'], gl[g]['fr']) for g in rg] + [('All racialized', 'Ensemble des racisés')]
    rows, csvr = [], []
    for q in gq:
        k = kq[q]
        rows.append('<tr>' + th_row(k['en'], k['fr'], dir_note(k['dir']) + f' <span class="qid">{q}</span>') + ''.join(td_pct(vv(q, g)) for g in rg) + td_pct(vv(q)) + '</tr>')
        csvr.append([q, k['en'], k['fr'], k['dir']] + [vv(q, g) for g in rg] + [vv(q)])
    rows.append('<tr class="grp">' + th_row('Respondents (Question 1)', 'Répondants (question 1)') + ''.join(td_num(nn('Q01', g)) for g in rg) + td_num(nn('Q01')) + '</tr>')
    grp_t = T.table('Results by racial group, public service, 2024 survey', 'Résultats selon le groupe racial, fonction publique, sondage de 2024', cols, rows, wide=True,
                    note=('Respondents could select more than one racial group, so one person can be in more than one column. “White” is shown for comparison. The survey groups differ from the TBS workforce subgroups.',
                          'Les répondants pouvaient choisir plus d’un groupe racial; une même personne peut donc figurer dans plus d’une colonne. La colonne « Blancs » est présentée à titre de comparaison. Les groupes du sondage diffèrent des sous-groupes de l’effectif du SCT.'),
                    csv_name='pses2024-results-by-racial-group.csv', csv_header=['Question', 'Measure', 'Mesure', 'Better direction'] + [gl[g]['en'] + ' (%)' for g in rg] + ['All racialized (%)'], csv_rows=csvr)
    low24 = min(rg[:-1], key=lambda g: vv('Q24', g))
    groups = ghp.section('groups', 'Results by racial group', 'Résultats selon le groupe racial',
                         grp_t + P(f'Black respondents had the lowest agreement that they could speak about racism without fear of reprisal ({pe(vv("Q24", "black"))}) and the highest share saying discrimination hurt their career ({pe(vv("Q44c", "black"))}). East Asian and Southeast Asian respondents reported discrimination at rates close to those of White respondents ({pe(vv("Q65", "eastasian"))}, {pe(vv("Q65", "seasian"))} and {pe(vv("Q65", "white"))}).',
                                   f'Les répondants noirs étaient les moins nombreux à convenir qu’ils pourraient parler de racisme sans crainte de représailles ({pf(vv("Q24", "black"))}) et les plus nombreux à dire que la discrimination avait nui à leur carrière ({pf(vv("Q44c", "black"))}). Les répondants est-asiatiques et asiatiques du Sud-Est ont déclaré de la discrimination dans des proportions proches de celles des répondants blancs ({pf(vv("Q65", "eastasian"))}, {pf(vv("Q65", "seasian"))} et {pf(vv("Q65", "white"))}).')
                         + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'),
                         lede=('“Racialized” combines groups with different experiences. The 2024 survey publishes results for each racial group a respondent selected.',
                               '« Racisés » regroupe des groupes dont les expériences diffèrent. Le sondage de 2024 publie des résultats pour chaque groupe racial choisi par un répondant.'))
    assert low24 == 'black', low24

    # ---------------------------------------------------- intersections
    iq = ['Q65', 'Q58', 'Q44c', 'Q24', 'Q51', 'Q42', 'Q63', 'Q70', 'Q12', 'Q21', 'Q47', 'Q48', 'Q53', 'Q45', 'Q43', 'Q34', 'Q74', 'Q75', 'Q57_1']
    cols = [('Measure', 'Mesure'), ('Racialized women', 'Femmes racisées', 1), ('Non-racialized women', 'Femmes non racisées', 2), ('Racialized executives', 'Cadres racisés', 1), ('Non-racialized executives', 'Cadres non racisés', 2)]
    rows, csvr = [], []
    for q in iq:
        k = kq[q]
        rows.append('<tr>' + th_row(k['en'], k['fr'], dir_note(k['dir']) + f' <span class="qid">{q}</span>') + td_pct(vv(q, 'racwoman'), 1) + td_pct(vv(q, 'nonracwoman'), 2) + td_pct(vv(q, 'racexec'), 1) + td_pct(vv(q, 'nonracexec'), 2) + '</tr>')
        csvr.append([q, k['en'], k['fr'], k['dir'], vv(q, 'racwoman'), vv(q, 'nonracwoman'), vv(q, 'racexec'), vv(q, 'nonracexec')])
    rows.append('<tr class="grp">' + th_row('Respondents (Question 1)', 'Répondants (question 1)') + td_num(nn('Q01', 'racwoman')) + td_num(nn('Q01', 'nonracwoman')) + td_num(nn('Q01', 'racexec')) + td_num(nn('Q01', 'nonracexec')) + '</tr>')
    int_t = T.table('Racialized women and racialized executives, public service, 2024 survey', 'Femmes racisées et cadres racisés, fonction publique, sondage de 2024', cols, rows, wide=True,
                    note=('These are the only combinations with race that the 2024 file publishes. Executives are respondents in the EX group and equivalent levels.', 'Ce sont les seules combinaisons avec la race que publie le fichier de 2024. Les cadres sont les répondants du groupe EX et des niveaux équivalents.'),
                    csv_name='pses2024-racialized-women-and-executives.csv', csv_header=['Question', 'Measure', 'Mesure', 'Better direction', 'Racialized women (%)', 'Non-racialized women (%)', 'Racialized executives (%)', 'Non-racialized executives (%)'], csv_rows=csvr)
    intersections = ghp.section('intersections', 'Intersections: women and executives', 'Intersections : femmes et cadres',
                                int_t + P(f'The gap between racialized and non-racialized executives was larger than among all respondents on several measures. Racialized executives reported discrimination at {pe(vv("Q65", "racexec"))} ({pe(vv("Q65", "nonracexec"))} for non-racialized executives) and harassment at {pe(vv("Q58", "racexec"))} ({pe(vv("Q58", "nonracexec"))}). {pe(vv("Q24", "racexec"))} would feel safe speaking about racism without fear of reprisal, compared with {pe(vv("Q24", "nonracexec"))}.',
                                          f'L’écart entre les cadres racisés et non racisés était plus grand que chez l’ensemble des répondants pour plusieurs mesures. Les cadres racisés ont déclaré de la discrimination dans une proportion de {pf(vv("Q65", "racexec"))} ({pf(vv("Q65", "nonracexec"))} pour les cadres non racisés) et du harcèlement dans une proportion de {pf(vv("Q58", "racexec"))} ({pf(vv("Q58", "nonracexec"))}). {pf(vv("Q24", "racexec"))} se sentiraient en sécurité de parler de racisme sans crainte de représailles, comparativement à {pf(vv("Q24", "nonracexec"))}.')
                                + P('More on racialized executives, including results by organization, is on the <a href="../racialized-executives/">Racialized Executives Network resource</a>. More on women is on the <a href="../women-femmes/">women’s hub</a>. Results for 2SLGBTQIA+ employees by racial group, and the share of each racial group that is 2SLGBTQIA+, are on the <a href="../pride-fierte/#intersections">Pride hub</a>.',
                                    'Pour en savoir plus sur les cadres racisés, y compris les résultats par organisation, consultez la <a href="../racialized-executives/?lang=fr">ressource du Réseau des cadres racisés</a>. Pour en savoir plus sur les femmes, consultez le <a href="../women-femmes/?lang=fr">carrefour sur les femmes</a>. Les résultats des employés 2ELGBTQIA+ selon le groupe racial, ainsi que la part de chaque groupe racial qui est 2ELGBTQIA+, figurent sur le <a href="../pride-fierte/?lang=fr#intersections">carrefour Fierté</a>.')
                                + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'),
                                lede=('The 2024 survey file combines racialized identity with gender and with executive status.', 'Le fichier du sondage de 2024 combine l’identité racisée avec le genre et avec le statut de cadre.'))
    assert vv('Q65', 'racexec') - vv('Q65', 'nonracexec') > vv('Q65') - vv('Q65', O)

    # ---------------------------------------------------- what happened
    gcols = [(G, 'Racialized', 'Racisés'), (O, 'Non-racialized', 'Non racisés'), ('black', 'Black', 'Noirs'), ('southasian', 'South Asian', 'Sud-Asiatiques'), ('eastasian', 'East Asian', 'Est-Asiatiques'),
             ('arab', 'Arab', 'Arabes'), ('westasian', 'West Asian', 'Asiatiques occidentaux'), ('latin', 'Latin American', 'Latino-Américains')]
    gids = [x[0] for x in gcols]
    cols = [('Answer', 'Réponse')] + [(x[1], x[2], 1 if i == 0 else (2 if i == 1 else None)) for i, x in enumerate(gcols)]
    hdr = ['Question', 'Answer', 'Réponse'] + [x[1] + ' (%)' for x in gcols]

    def qrows(ids):
        body = {lang: [re.sub(r'^Question\s+\S+\.\s*', '', Q[q][f'full_{lang}']) for q in ids] for lang in ('en', 'fr')}
        labs = {}
        for lang, b in body.items():
            pre = b[0]
            for x in b[1:]:
                while not x.startswith(pre):
                    pre = pre[:-1]
            cut = max(pre.rfind('? '), pre.rfind('. '), pre.rfind('… '), pre.rfind('... '))
            stem = pre[:cut + 2] if cut >= 0 else ''
            labs[lang] = [x[len(stem):].strip().rstrip('.') for x in b]
        rows, cr = [], []
        for i, q in enumerate(ids):
            e, f = labs['en'][i], labs['fr'][i]
            e, f = e[0].upper() + e[1:], f[0].upper() + f[1:]
            rows.append('<tr>' + th_row(esc(e), esc(f), f' <span class="qid">{q}</span>') + ''.join(td_pct(vv(q, g), 1 if j == 0 else (2 if j == 1 else None)) for j, g in enumerate(gids)) + '</tr>')
            cr.append([q, e, f] + [vv(q, g) for g in gids])
        return rows, cr
    r67, c67 = qrows([f'Q67{c}' for c in 'abcdefghijklm'])
    t67 = T.table('Type of discrimination experienced, among respondents who experienced discrimination, 2024 survey', 'Type de discrimination subie, parmi les répondants ayant subi de la discrimination, sondage de 2024', cols, r67, wide=True,
                  note=(f'Asked only of respondents who said they experienced discrimination ({ne(nn("Q67a"))} racialized and {ne(nn("Q67a", O))} non-racialized respondents answered). Respondents could select more than one type.',
                        f'Question posée seulement aux répondants qui ont dit avoir subi de la discrimination ({nf(nn("Q67a"))} répondants racisés et {nf(nn("Q67a", O))} répondants non racisés ont répondu). Les répondants pouvaient choisir plus d’un type.'),
                  csv_name='pses2024-discrimination-types-racialized.csv', csv_header=hdr, csv_rows=c67)
    r62, c62 = qrows([f'Q62{c}' for c in 'abcdefghijklmnop'])
    t62 = T.table('Why respondents did not file a grievance or formal complaint about harassment, 2024 survey', 'Raisons pour lesquelles les répondants n’ont pas déposé de grief ou de plainte officielle pour harcèlement, sondage de 2024', cols, r62, wide=True,
                  csv_name='pses2024-harassment-reasons-not-filing-racialized.csv', csv_header=hdr, csv_rows=c62)
    r69, c69 = qrows([f'Q69{c}' for c in 'abcdefghijklmnop'])
    t69 = T.table('Why respondents did not file a grievance or formal complaint about discrimination, 2024 survey', 'Raisons pour lesquelles les répondants n’ont pas déposé de grief ou de plainte officielle pour discrimination, sondage de 2024', cols, r69, wide=True,
                  csv_name='pses2024-discrimination-reasons-not-filing-racialized.csv', csv_header=hdr, csv_rows=c69)
    r66, c66 = qrows([f'Q66{c}' for c in 'abcdefg'])
    t66 = T.table('Who the discrimination came from, 2024 survey', 'Provenance de la discrimination, sondage de 2024', cols, r66, wide=True,
                  csv_name='pses2024-sources-of-discrimination-racialized.csv', csv_header=hdr, csv_rows=c66)
    what = ghp.section('what', 'What respondents reported about discrimination', 'Ce que les répondants ont déclaré sur la discrimination',
                       t67 + P(f'Race was named by {pe(vv("Q67a"))} of racialized respondents who experienced discrimination and by {pe(vv("Q67a", "black"))} of Black respondents. Colour was named by {pe(vv("Q67c", "black"))} of Black and {pe(vv("Q67c", "southasian"))} of South Asian respondents, and religion by {pe(vv("Q67d", "arab"))} of Arab respondents.',
                               f'La race a été nommée par {pf(vv("Q67a"))} des répondants racisés ayant subi de la discrimination et par {pf(vv("Q67a", "black"))} des répondants noirs. La couleur a été nommée par {pf(vv("Q67c", "black"))} des répondants noirs et {pf(vv("Q67c", "southasian"))} des répondants sud-asiatiques, et la religion par {pf(vv("Q67d", "arab"))} des répondants arabes.')
                       + details('Show who the discrimination came from', 'Afficher la provenance de la discrimination', t66)
                       + h3('not-filing', 'Why people did not file a complaint', 'Pourquoi des personnes n’ont pas déposé de plainte') + t69
                       + P(f'Among racialized respondents who did not file a complaint about discrimination, {pe(vv("Q69n"))} did not believe it would make a difference and {pe(vv("Q69l"))} were afraid of reprisal.',
                           f'Parmi les répondants racisés qui n’ont pas déposé de plainte pour discrimination, {pf(vv("Q69n"))} ne croyaient pas que cela changerait quoi que ce soit et {pf(vv("Q69l"))} craignaient des représailles.')
                       + details('Show the same reasons for harassment', 'Afficher les mêmes raisons pour le harcèlement', t62)
                       + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'),
                       lede=('These questions were asked only of respondents who said they had been discriminated against or harassed. Each figure is the share who selected that answer.',
                             'Ces questions ont été posées seulement aux répondants qui ont dit avoir subi de la discrimination ou du harcèlement. Chaque chiffre est la part ayant choisi cette réponse.'))

    # ---------------------------------------------------- trend
    tq = ['Q58', 'Q65', 'Q51', 'Q63', 'Q70', 'Q42', 'Q12', 'Q21', 'Q53', 'Q47', 'Q43', 'Q45', 'Q34', 'Q54', 'Q81', 'Q74', 'Q75', 'Q57_1', 'Q52', 'Q49', 'Q67a', 'Q67c']
    rows, csvr = [], []
    for q in tq:
        a22 = (r22.get(q) or {}).get(G)
        if not a22:
            continue
        lab = kq.get(q) or {}
        if q == 'Q67a':
            lab = {'en': 'Discrimination based on race (of those discriminated against)', 'fr': 'Discrimination fondée sur la race (parmi les personnes discriminées)'}
        if q == 'Q67c':
            lab = {'en': 'Discrimination based on colour (of those discriminated against)', 'fr': 'Discrimination fondée sur la couleur (parmi les personnes discriminées)'}
        d = Q[q]['dir']
        p22, p24 = ps22.get(q, {}).get('2022'), ps22.get(q, {}).get('2024')
        rows.append('<tr>' + th_row(lab['en'], lab['fr'], dir_note(d) + f' <span class="qid">{q}</span>') + td_pct(a22[0], 2) + td_pct(vv(q), 1) + td_pct(p22) + td_pct(p24) + '</tr>')
        csvr.append([q, lab['en'], lab['fr'], d, a22[0], a22[1], vv(q), vv(q, O), p22, p24])
    tr_t = T.table('Racialized respondents in 2022 and 2024, with all respondents for context', 'Répondants racisés en 2022 et en 2024, avec l’ensemble des répondants comme contexte',
                   [('Measure', 'Mesure'), ('Racialized, 2022', 'Racisés, 2022', 2), ('Racialized, 2024', 'Racisés, 2024', 1), ('All respondents, 2022', 'Ensemble des répondants, 2022'), ('All respondents, 2024', 'Ensemble des répondants, 2024')], rows, wide=True,
                   note=('2022 values come from the TBS 2022 PSES results tables (comparator in 2022: non-racialized, White, respondents); 2024 values come from the 2024 open data. Questions were matched by wording. Items whose answer scale changed (questions 19, 44 and 73) are not compared. Results for all respondents dropped on many questions between 2022 and 2024.',
                         'Les valeurs de 2022 proviennent des tableaux de résultats du SAFF 2022 du SCT (groupe de comparaison en 2022 : répondants non racisés, blancs); celles de 2024, des données ouvertes de 2024. Les questions ont été appariées selon leur libellé. Les éléments dont l’échelle de réponse a changé (questions 19, 44 et 73) ne sont pas comparés. Les résultats de l’ensemble des répondants ont baissé pour de nombreuses questions entre 2022 et 2024.'),
                   csv_name='pses2022-2024-racialized-trend.csv', csv_header=['Question (2024 numbering)', 'Measure', 'Mesure', 'Better direction', 'Racialized 2022 (%)', 'Comparator 2022 (%)', 'Racialized 2024 (%)', 'Non-racialized 2024 (%)', 'All respondents 2022 (%)', 'All respondents 2024 (%)'], csv_rows=csvr)
    g22map = [('black', 'black', 'Black', 'Noirs'), ('southasian', 'southasian', 'South Asian', 'Sud-Asiatiques'), ('latin', 'latin', 'Latin American (2022: Latino, Latina or Latinx)', 'Latino-Américains (2022 : Latino, Latina ou Latinx)'), ('white', 'white', 'White', 'Blancs'), ('racwoman', 'racwoman', 'Racialized women', 'Femmes racisées'), ('racexec', 'racexec', 'Racialized executives', 'Cadres racisés')]
    rows, csvr = [], []
    for g22, g24, en, fr in g22map:
        h = (r22.get('Q58') or {}).get(g22); d = (r22.get('Q65') or {}).get(g22)
        rows.append('<tr>' + th_row(en, fr) + td_pct(h[0] if h else None, 2) + td_pct(vv('Q58', g24), 1) + td_pct(d[0] if d else None, 2) + td_pct(vv('Q65', g24), 1) + '</tr>')
        csvr.append([en, fr, h[0] if h else None, vv('Q58', g24), d[0] if d else None, vv('Q65', g24)])
    tr2 = T.table('Harassment and discrimination by group, 2022 and 2024 surveys', 'Harcèlement et discrimination selon le groupe, sondages de 2022 et de 2024',
                  [('Group', 'Groupe'), ('Harassment, 2022', 'Harcèlement, 2022', 2), ('Harassment, 2024', 'Harcèlement, 2024', 1), ('Discrimination, 2022', 'Discrimination, 2022', 2), ('Discrimination, 2024', 'Discrimination, 2024', 1)], rows, wide=True,
                  note=('Lower is better. The 2022 tables grouped East and Southeast Asian respondents together and reported “Middle Eastern” respondents, so those groups are not compared here. They are in the downloadable 2022 file.',
                        'Un résultat plus bas est préférable. Les tableaux de 2022 regroupaient les répondants est-asiatiques et asiatiques du Sud-Est et présentaient les répondants « moyen-orientaux »; ces groupes ne sont donc pas comparés ici. Ils figurent dans le fichier téléchargeable de 2022.'),
                  csv_name='pses2022-2024-harassment-discrimination-by-racial-group.csv', csv_header=['Group', 'Groupe', 'Harassment 2022 (%)', 'Harassment 2024 (%)', 'Discrimination 2022 (%)', 'Discrimination 2024 (%)'], csv_rows=csvr)
    original_2022_workbook = '<p>' + S(
        '<a data-gce-survey-source="ds-6946d84d8d25" href="../workbook-browser.html?dataset=ds-6946d84d8d25&amp;lang=en&amp;sheet=Racialized_Racialis%C3%A9s">Open the original 2022 survey table for racialized respondents</a>',
        '<a data-gce-survey-source="ds-6946d84d8d25" href="../workbook-browser.html?dataset=ds-6946d84d8d25&amp;lang=fr&amp;sheet=Racialized_Racialis%C3%A9s">Consulter le tableau original du SAFF de 2022 pour les répondants racisés</a>',
    ) + '</p>'
    trend = ghp.section('trend', 'Change since 2022', 'Évolution depuis 2022',
                        original_2022_workbook + tr_t + tr2 + '<p class="dl"><a href="data/csv/pses2022-tbs-tables-matched-to-2024.csv" download>' + S('Every matched 2022 result for every group (CSV)', 'Tous les résultats de 2022 appariés pour tous les groupes (CSV)') + '</a></p>'
                        + srcline('src-pses22tables', 'TBS, 2022 PSES results tables by employee group', 'SCT, tableaux des résultats du SAFF 2022 par groupe d’employés'),
                        lede=('This section compares the 2022 and 2024 surveys.', 'Cette section compare les sondages de 2022 et de 2024.'))

    explorer = ghp.section('explorer', 'Explore every survey question', 'Explorer toutes les questions du sondage',
                           ghp.tool_explorer(P(f'Choose a question to compare every racial group, or choose a group to see all {len(s24["q"])} questions of the 2024 survey.',
                                               f'Choisissez une question pour comparer tous les groupes raciaux, ou un groupe pour voir les {len(s24["q"])} questions du sondage de 2024.'))
                           + '<p class="dl"><a href="data/csv/pses2024-all-questions-by-group.csv" download>' + S('Download every question for every group (CSV)', 'Télécharger toutes les questions pour tous les groupes (CSV)') + '</a></p>'
                           + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'))

    # ---------------------------------------------------- staffing
    pk_ = ['all', 'vm', 'notvm', 'women', 'men', 'ind', 'nonind', 'pwd', 'nopwd']
    blocks = {}
    for tid, csvn in (('t16', 'snps2025-biases-barriers-ee-groups.csv'), ('t17', 'snps2025-grounds-of-biases-ee-groups.csv'), ('t18', 'snps2025-stages-of-biases-ee-groups.csv'),
                      ('t5', 'snps2025-merit-ee-groups.csv'), ('t8', 'snps2025-fairness-ee-groups.csv'), ('t10', 'snps2025-transparency-ee-groups.csv')):
        t = SN['tables'][tid]
        cols, rows, header, csvr = ghp.snps_rows(tid, pk_)
        blocks[tid] = T.table(t['title_en'].split(': ', 1)[1], t['title_fr'].split(' : ', 1)[1], cols, rows, wide=True, csv_name=csvn, csv_header=header, csv_rows=csvr)
    prof = SN['profiles']['t39']
    rows, csvr = [], []
    for en, fr, val in prof['rows']:
        rows.append('<tr>' + th_row(en, fr) + td_pct(val, 1) + '</tr>'); csvr.append([en, fr, val])
    t39 = T.table('Respondents to the 2025 staffing survey, by visible minority subgroup', 'Répondants au sondage de 2025 sur la dotation, selon le sous-groupe de minorités visibles', [('Category', 'Catégorie'), ('Share of respondents', 'Part des répondants', 1)], rows,
                  csv_name='snps2025-respondent-profile-visible-minority.csv', csv_header=['Category', 'Catégorie', 'Share of respondents (%)'], csv_rows=csvr)
    rows = []
    for g in ('Members of visible minorities', 'Black candidates'):
        r = aud[g]
        rows.append('<tr>' + th_row(r['Group'], r['Groupe']) + ''.join(td_pct(float(r[c]), None, 1) for c in ('Application (%)', 'Automated screening (%)', 'Organizational screening (%)', 'Assessment (%)', 'Appointment (%)')) + f'<td class="num" data-sort="{r["Appointment divided by application (calculated)"]}">' + S(dec(float(r['Appointment divided by application (calculated)']), 2, 'en'), dec(float(r['Appointment divided by application (calculated)']), 2, 'fr')) + '</td></tr>')
    aud_t = T.table('Representation at each recruitment stage, PSC audit sample of processes closing in 2016-17', 'Représentation à chaque étape du recrutement, échantillon de l’audit de la CFP, processus clos en 2016-2017',
                    [('Group', 'Groupe'), ('Application', 'Demande d’emploi'), ('Automated screening', 'Présélection automatisée'), ('Organizational screening', 'Présélection organisationnelle'), ('Assessment', 'Évaluation'), ('Appointment', 'Nomination'), ('Appointment divided by application (calculated)', 'Nomination divisée par demande (calculé)')], rows, wide=True,
                    note=('The audit followed 15,285 applications to 181 externally advertised processes in 30 organizations. A ratio below 1.00 means the group’s share fell between application and appointment. Other groups are on the women’s hub.',
                          'L’audit a suivi 15 285 candidatures à 181 processus annoncés à l’externe dans 30 organisations. Un ratio inférieur à 1,00 signifie que la part du groupe a diminué entre la demande et la nomination. Les autres groupes figurent sur le carrefour sur les femmes.'))
    rows, csvr = [], []
    for r in ar4a:
        fy = r['FISCAL_YEAR']
        c = ar4c.get(fy)
        a = round(float(r['n']), 1); b = round(float(c['n']), 1) if c else None
        fyl = fy.replace('_', '-')
        rows.append('<tr>' + th_row(fyl, fyl) + td_pct(a, 1, 1) + td_pct(b, 2, 1) + '</tr>'); csvr.append([fyl, a, b])
    psc_t = T.table('Members of visible minorities among applicants to advertised processes and among appointments to the public service, by fiscal year', 'Membres des minorités visibles parmi les candidats aux processus annoncés et parmi les nominations à la fonction publique, par exercice',
                    [('Fiscal year', 'Exercice'), ('Share of applicants', 'Part des candidats', 1), ('Share of appointments to the public service', 'Part des nominations à la fonction publique', 2)], rows,
                    note=('Organizations under the Public Service Employment Act. Appointments to the public service are external hires to indeterminate positions and terms of three months and over. The PSC publishes many decimals; this site rounds to one. The two measures cover different people and are not a success rate.',
                          'Organisations assujetties à la Loi sur l’emploi dans la fonction publique. Les nominations à la fonction publique sont des embauches externes à des postes pour une période indéterminée et à des postes pour une période déterminée de trois mois ou plus. La CFP publie de nombreuses décimales; ce site arrondit à une décimale. Les deux mesures portent sur des personnes différentes et ne constituent pas un taux de réussite.'),
                    csv_name='psc-visible-minorities-applicants-appointments.csv', csv_header=['Fiscal year', 'Applicants (%)', 'Appointments to the public service (%)'], csv_rows=csvr)
    t14 = PT[14]
    hdr14 = t14[0]
    last3 = [i for i, h in enumerate(hdr14) if h.startswith('2022 to 2023')]
    rows, csvr = [], []
    for r in t14[1:]:
        if r[0] in ('Women', 'Indigenous Peoples', 'Persons with disabilities'):
            continue
        vals = [float(r[i].rstrip('%')) for i in last3]
        rows.append(('<tr class="grp">' if r[0].startswith('Members') else '<tr>') + th_row(r[0], GRP_FR.get(r[0], r[0])) + td_pct(vals[0], 3, 1) + td_pct(vals[1], 1, 1) + td_pct(vals[2], 2, 1) + '</tr>')
        csvr.append([r[0], GRP_FR.get(r[0], r[0])] + vals)
    t14_t = T.table('Share of the indeterminate population, of internal applicants and of promotions, 2022-23', 'Part de la population nommée pour une période indéterminée, des candidats internes et des promotions, 2022-2023',
                    [('Group', 'Groupe'), ('Population', 'Population', 3), ('Applicants', 'Candidats', 1), ('Promotions', 'Promotions', 2)], rows, wide=True,
                    note=('Table 14 of the PSC promotion rate study, five-year update. Every year from 2017-18 is in the downloadable file.', 'Tableau 14 de l’étude de la CFP sur les taux de promotion, mise à jour quinquennale. Chaque année depuis 2017-2018 se trouve dans le fichier téléchargeable.'))
    allrows = []
    for r in t14[1:]:
        allrows.append([r[0]] + [float(x.rstrip('%')) for x in r[1:]])
    T.write_csv('psc-population-applicants-promotions-2017-2023.csv', ['Group'] + [h + ' (%)' for h in hdr14[1:]], allrows)
    t14_t += '<p class="dl"><a href="data/csv/psc-population-applicants-promotions-2017-2023.csv" download>' + S('Download every year (CSV)', 'Télécharger toutes les années (CSV)') + '</a></p>'
    staffing = ghp.section('staffing', 'Hiring and staffing', 'Embauche et dotation',
                           h3('staff-bias', 'Biases and barriers in staffing, 2025 survey', 'Préjugés et obstacles dans la dotation, sondage de 2025') + blocks['t16'] + blocks['t17']
                           + P(f'Among members of visible minorities who reported biases or barriers, {pe(t17["vm"][0])} named race, {pe(t17["vm"][1])} national or ethnic origin and {pe(t17["vm"][2])} colour. The interview stage showed the largest gap with other employees ({pe(t18["vm"][4])} compared with {pe(t18["notvm"][4])}).',
                               f'Parmi les membres des minorités visibles qui ont signalé des préjugés ou des obstacles, {pf(t17["vm"][0])} ont nommé la race, {pf(t17["vm"][1])} l’origine nationale ou ethnique et {pf(t17["vm"][2])} la couleur. L’étape des entrevues présentait le plus grand écart avec les autres employés ({pf(t18["vm"][4])} comparativement à {pf(t18["notvm"][4])}).')
                           + blocks['t18']
                           + h3('staff-merit', 'Views on merit, fairness and transparency, 2025 survey', 'Opinions sur le mérite, l’équité et la transparence, sondage de 2025') + blocks['t5'] + blocks['t8'] + blocks['t10']
                           + P(f'{pe(t8["vm"][1])} of members of visible minorities agreed that non-advertised appointments are done fairly, compared with {pe(t8["notvm"][1])} of other employees.',
                               f'{pf(t8["vm"][1])} des membres des minorités visibles convenaient que les nominations non annoncées sont équitables, comparativement à {pf(t8["notvm"][1])} des autres employés.')
                           + details('Show the profile of respondents by visible minority subgroup', 'Afficher le profil des répondants selon le sous-groupe de minorités visibles', t39)
                           + srcline('src-snps25', 'PSC, 2025 Staffing and Non-Partisanship Survey, Tables 5, 8, 10, 16, 17, 18 and 39', 'CFP, Sondage sur la dotation et l’impartialité politique de 2025, tableaux 5, 8, 10, 16, 17, 18 et 39')
                           + h3('staff-audit', 'Representation at each recruitment stage', 'Représentation à chaque étape du recrutement') + aud_t + srcline('src-pscaudit', 'PSC, Audit of Employment Equity Representation in Recruitment (2021), Annex B', 'CFP, Vérification portant sur la représentation des groupes visés par l’équité en matière d’emploi lors du recrutement (2021), annexe B')
                           + h3('staff-apps', 'Applicants and appointments', 'Candidats et nominations') + psc_t + t14_t
                           + srcline('src-pscopen', 'PSC open data on employment equity under the Public Service Employment Act, and the promotion rate study', 'Données ouvertes de la CFP sur l’équité en matière d’emploi en vertu de la Loi sur l’emploi dans la fonction publique, et étude sur les taux de promotion'),
                           lede=('The Public Service Commission (PSC) publishes survey results on staffing, an audit of recruitment and data on applicants and appointments. Its staffing survey uses the Employment Equity Act groups, so these tables show members of visible minorities.',
                                 'La Commission de la fonction publique (CFP) publie des résultats de sondage sur la dotation, un audit du recrutement et des données sur les candidats et les nominations. Son sondage sur la dotation utilise les groupes de la Loi sur l’équité en matière d’emploi; ces tableaux présentent donc les membres des minorités visibles.'))

    # ---------------------------------------------------- careers and leadership
    rows, csvr = [], []
    fys = [r['Fiscal year'] for r in hps if r['Movement'] == 'Hires']
    for fy in fys:
        h, p_, s_ = hp[('Hires', fy)], hp[('Promotions', fy)], hp[('Separations', fy)]
        rows.append('<tr>' + th_row(fy, fy.replace('–', '-')) + td_pct(float(h['Members of visible minorities (%)']), 1, 1) + td_pct(float(p_['Members of visible minorities (%)']), 3, 1) + td_pct(float(s_['Members of visible minorities (%)']), 2, 1)
                    + td_pct(float(h['Black employees (%)']), None, 1) + td_pct(float(p_['Black employees (%)']), None, 1) + td_pct(float(s_['Black employees (%)']), None, 1) + '</tr>')
    mov_t = T.table('Share of hires, promotions and separations, fiscal years 2016-17 to 2024-25', 'Part des embauches, des promotions et des départs, exercices 2016-2017 à 2024-2025',
                    [('Fiscal year', 'Exercice'), ('Hires: members of visible minorities', 'Embauches : membres des minorités visibles', 1), ('Promotions: members of visible minorities', 'Promotions : membres des minorités visibles', 3), ('Separations: members of visible minorities', 'Départs : membres des minorités visibles', 2),
                     ('Hires: Black employees', 'Embauches : employés noirs'), ('Promotions: Black employees', 'Promotions : employés noirs'), ('Separations: Black employees', 'Départs : employés noirs')], rows, wide=True,
                    note=('Core public administration. Counts for each year are in the downloadable file.', 'Administration publique centrale. Les nombres de chaque année se trouvent dans le fichier téléchargeable.'))
    mov_t += '<p class="dl"><a href="data/csv/visible-minorities-hires-promotions-separations-2016-2025.csv" download>' + S('Download this table with counts (CSV)', 'Télécharger ce tableau avec les nombres (CSV)') + '</a></p>'
    # promotion rates by subgroup
    hdr = PT[2][0]
    periods = [re.sub(r'Original study\s*', '', h).strip() for h in hdr[1:]]
    rows, csvr = [], []
    for r in PT[2][1:]:
        if r[0] in ('Women', 'Indigenous Peoples', 'Persons with disabilities'):
            continue
        cells = []
        for x in r[1:]:
            val, sg = sig(x)
            mark = '**' if sg == 2 else ('*' if sg == 1 else '')
            e, f = pts(val, 1)
            cells.append(f'<td class="num" data-sort="{val}">' + S(e + '%' + mark, f + NBS + '%' + mark) + '</td>')
        rows.append(('<tr class="grp">' if r[0].startswith('Members') else '<tr>') + th_row(r[0], GRP_FR.get(r[0], r[0])) + ''.join(cells) + '</tr>')
        csvr.append([r[0], GRP_FR.get(r[0], r[0])] + r[1:])
    pro_t = T.table('Difference in promotion rates compared with employees who are not members of visible minorities, by subgroup and 13-year period', 'Écart des taux de promotion par rapport aux employés qui ne sont pas membres des minorités visibles, par sous-groupe et période de 13 ans',
                    [('Group', 'Groupe')] + [(p_, p_.replace(' to ', ' à ')) for p_ in periods], rows, wide=True,
                    note=('Table 3 of the PSC study. Indeterminate employees in organizations where the PSC has exclusive appointment authority. A positive figure means a higher promotion rate than the comparator. * statistically significant at the 5% level; ** at the 1% level. Results without a star are not statistically different from the comparator.',
                          'Tableau 3 de l’étude de la CFP. Employés nommés pour une période indéterminée dans les organisations où la CFP a le pouvoir exclusif de nomination. Un chiffre positif indique un taux de promotion plus élevé que celui du groupe de comparaison. * statistiquement significatif au seuil de 5 %; ** au seuil de 1 %. Les résultats sans astérisque ne sont pas statistiquement différents de ceux du groupe de comparaison.'),
                    csv_name='psc-promotion-rates-visible-minority-subgroups.csv', csv_header=['Group', 'Groupe'] + periods, csv_rows=csvr)
    # occupational categories and EX paths, last period
    cats = [(3, 'Administrative Support', 'Soutien administratif'), (4, 'Administrative and Foreign Service', 'Administration et service extérieur'), (5, 'Operational', 'Exploitation'),
            (6, 'Scientific and Professional', 'Scientifique et professionnelle'), (7, 'Technical', 'Technique'), (8, 'Promotions within the EX group', 'Promotions au sein du groupe EX'),
            (9, 'EX minus 1 to EX and EX-equivalent', 'EX moins 1 à EX et équivalents'), (10, 'EX minus 1 to EX only', 'EX moins 1 à EX seulement')]
    names = [r[0] for r in PT[3][1:] if r[0] not in ('Women', 'Indigenous Peoples', 'Persons with disabilities')]
    rows, csvr = [], []
    for nm_ in names:
        cells, raw = [], []
        for i, _, _ in cats:
            row = [r for r in PT[i][1:] if r[0].lower() == nm_.lower()]
            if not row:
                cells.append('<td class="np" data-sort="">' + S('Not published', 'Non publié') + '</td>'); raw.append(''); continue
            val, sg = sig(row[0][-1])
            mark = '**' if sg == 2 else ('*' if sg == 1 else '')
            e, f = pts(val, 1)
            cells.append(f'<td class="num" data-sort="{val}">' + S(e + '%' + mark, f + NBS + '%' + mark) + '</td>'); raw.append(row[0][-1])
        rows.append(('<tr class="grp">' if nm_.startswith('Members') else '<tr>') + th_row(nm_, GRP_FR.get(nm_, nm_)) + ''.join(cells) + '</tr>')
        csvr.append([nm_, GRP_FR.get(nm_, nm_)] + raw)
    cat_t = T.table('Difference in promotion rates by occupational category and executive pathway, 2010 to 2023', 'Écart des taux de promotion selon la catégorie professionnelle et le cheminement vers la direction, 2010 à 2023',
                    [('Group', 'Groupe')] + [(e, f) for _, e, f in cats], rows, wide=True,
                    note=('Tables 4 to 11 of the PSC study, last period only. Small subgroups have wide uncertainty, which is why many large figures are not statistically significant. Read only starred results as differences.',
                          'Tableaux 4 à 11 de l’étude de la CFP, dernière période seulement. Les petits sous-groupes présentent une grande incertitude; c’est pourquoi de nombreux chiffres élevés ne sont pas statistiquement significatifs. Seuls les résultats marqués d’un astérisque doivent être interprétés comme des écarts.'),
                    csv_name='psc-promotion-rates-by-category-2010-2023.csv', csv_header=['Group', 'Groupe'] + [e for _, e, _ in cats], csv_rows=csvr)
    # gender x VM (table 12a)
    t12 = PT[11]
    rows = []
    for r in t12[1:]:
        if not (r[0].startswith('Members of Visible') or r[0].startswith('Black vs')):
            continue
        lab_en = r[0].replace(' vs ', ' compared with ').replace('Not a Member of Visible Minorities', 'not members of visible minorities').replace('Not a Visible Minority', 'not members of visible minorities')
        lab_fr = 'Membres des minorités visibles comparativement aux non-membres' if r[0].startswith('Members') else 'Noirs comparativement aux non-membres des minorités visibles'
        cells = []
        for x in r[1:3]:
            val, sg = sig(x)
            mark = '**' if sg == 2 else ('*' if sg == 1 else '')
            e, f = pts(val, 1)
            cells.append(f'<td class="num">' + S(e + '%' + mark, f + NBS + '%' + mark) + '</td>')
        rows.append('<tr>' + th_row(esc(lab_en), lab_fr) + ''.join(cells) + '</tr>')
    g_t = T.table('Promotion rates among men and among women, 2010 to 2023', 'Taux de promotion chez les hommes et chez les femmes, 2010 à 2023',
                  [('Comparison (overall result)', 'Comparaison (résultat global)'), ('Among men', 'Chez les hommes'), ('Among women', 'Chez les femmes')], rows,
                  note=('Table 12a of the PSC study. * 5% level; ** 1% level.', 'Tableau 12a de l’étude de la CFP. * seuil de 5 %; ** seuil de 1 %.'))
    # executives
    lv = ['EX-01', 'EX-02', 'EX-03', 'EX-04', 'EX-05', 'Executives']
    e17 = {r['level']: r for r in exrep if r['year'] == '2017'}
    e25 = {r['level']: r for r in exrep if r['year'] == '2025'}
    rows = []
    for l in lv:
        a, b = e17[l], e25[l]
        rows.append(('<tr class="grp">' if l == 'Executives' else '<tr>') + th_row(l if l != 'Executives' else 'All executives', l if l != 'Executives' else 'Ensemble des cadres') + td_num(int(a['count'])) + td_pct(float(a['share']), None, 1) + td_num(int(b['count'])) + td_pct(float(b['share']), 1, 1) + (td_pct(float(b['wfa']), 2, 1) if b['wfa'] else '<td class="np">' + S('Not published', 'Non publié') + '</td>') + '</tr>')
    ex_t = T.table('Members of visible minorities among executives, by level, March 31, 2017 and 2025', 'Membres des minorités visibles parmi les cadres, par niveau, 31 mars 2017 et 2025',
                   [('Level', 'Niveau'), ('Executives, 2017', 'Cadres, 2017'), ('Share, 2017', 'Part, 2017'), ('Executives, 2025', 'Cadres, 2025'), ('Share, 2025', 'Part, 2025', 1), ('Executive workforce availability, 2025', 'Disponibilité pour les cadres, 2025', 2)], rows, wide=True,
                   note=('Executives include the EX and LC groups. TBS publishes workforce availability for executives as a whole, not by level.', 'Les cadres comprennent les groupes EX et LC. Le SCT publie la disponibilité pour l’ensemble des cadres, et non par niveau.'))
    rows = []
    for r in exsub:
        rows.append(('<tr class="grp">' if r['en'] == 'Total' else '<tr>') + th_row(r['en'], r['fr']) + td_pct(float(r['workforceShare']), 2, 1) + td_num(int(r['count'])) + td_pct(float(r['share']), 1, 1) + '</tr>')
    exs_t = T.table('Visible minority subgroups among all employees and among executives, March 31, 2025', 'Sous-groupes de minorités visibles parmi l’ensemble des employés et parmi les cadres, 31 mars 2025',
                    [('Subgroup', 'Sous-groupe'), ('Share of all employees', 'Part de l’ensemble des employés', 2), ('Executives', 'Cadres'), ('Share of executives', 'Part des cadres', 1)], rows, wide=True)
    rows = []
    for r in exmov:
        rows.append('<tr>' + th_row(r['en'], r['fr']) + td_num(int(r['total'])) + td_num(int(r['count'])) + td_pct(float(r['share']), 1, 1) + td_pct(float(r['blackShare']), None, 1) + '</tr>')
    exm_t = T.table('Executive hires, promotions and separations, 2024-25', 'Embauches, promotions et départs de cadres, 2024-2025',
                    [('Movement', 'Mouvement'), ('All executives', 'Tous les cadres'), ('Members of visible minorities', 'Membres des minorités visibles'), ('Share: members of visible minorities', 'Part : membres des minorités visibles', 1), ('Share: Black employees', 'Part : employés noirs')], rows)
    rows = []
    for r in [x for x in chrc if x['scope'] == 'audit']:
        rows.append('<tr>' + th_row(r['barrier_en'], r['barrier_fr']) + td_num(int(r['employers_reporting'])) + '</tr>')
    chrc_t = T.table('Barriers to management and executive careers for racialized employees identified by audited employers', 'Obstacles aux carrières de gestion et de direction des employés racisés relevés par les employeurs audités',
                     [('Barrier', 'Obstacle'), ('Employers reporting it (of 18 audited)', 'Employeurs l’ayant signalé (sur 18 audités)')], rows,
                     note=('Canadian Human Rights Commission employment equity audits. These are counts of employers, not of employees.', 'Audits d’équité en matière d’emploi de la Commission canadienne des droits de la personne. Il s’agit de nombres d’employeurs, et non d’employés.'))
    careers = ghp.section('careers', 'Careers and leadership', 'Carrière et leadership',
                          h3('car-moves', 'Hires, promotions and separations', 'Embauches, promotions et départs') + mov_t
                          + P(f'Members of visible minorities were {pe(float(hp[("Separations", "2016–17")]["Members of visible minorities (%)"]), 1)} of separations in 2016-17 and {pe(float(s25["Members of visible minorities (%)"]), 1)} in 2024-25. In every year, their share of hires and of promotions was higher than their representation at the end of that fiscal year. A larger share of separations can reflect a larger group, so compare it with representation.',
                              f'Les membres des minorités visibles représentaient {pf(float(hp[("Separations", "2016–17")]["Members of visible minorities (%)"]), 1)} des départs en 2016-2017 et {pf(float(s25["Members of visible minorities (%)"]), 1)} en 2024-2025. Chaque année, leur part des embauches et des promotions était supérieure à leur représentation à la fin de l’exercice. Une part plus grande des départs peut refléter un groupe plus nombreux; il faut donc la comparer à la représentation.')
                          + srcline('src-eereport', 'TBS, Employment Equity in the Public Service of Canada for Fiscal Year 2024 to 2025, Tables 5 to 7', 'SCT, L’équité en matière d’emploi dans la fonction publique du Canada pour l’exercice 2024 à 2025, tableaux 5 à 7')
                          + h3('car-promo', 'Promotion rates', 'Taux de promotion') + pro_t
                          + P(f'Over 2010 to 2023, members of visible minorities as a whole had a promotion rate {pe(v_vm[0], 1)} higher than employees who are not members of visible minorities. For promotions from EX minus 1 into the EX group only, their result was {pe(ex_vm_entry[0], 1)} (not statistically significant), Chinese employees were {pe(abs(ex_ch_entry[0]), 1)} less likely to be promoted, and Black employees were {pe(ex_bl_entry[0], 1)} more likely.',
                              f'De 2010 à 2023, les membres des minorités visibles dans leur ensemble avaient un taux de promotion supérieur de {pf(v_vm[0], 1)} à celui des employés qui ne sont pas membres des minorités visibles. Pour les promotions de EX moins 1 au groupe EX seulement, leur résultat était de {pf(ex_vm_entry[0], 1)} (non statistiquement significatif), les employés chinois étaient {pf(abs(ex_ch_entry[0]), 1)} moins susceptibles d’être promus et les employés noirs, {pf(ex_bl_entry[0], 1)} plus susceptibles.')
                          + cat_t + g_t + srcline('src-promo', 'PSC, Employment Equity Promotion Rate Study: Five-Year Update', 'CFP, Étude sur les taux de promotion des groupes visés par l’équité en matière d’emploi : mise à jour quinquennale')
                          + h3('car-exec', 'Executives', 'Cadres') + ex_t + exs_t + exm_t
                          + P(f'Members of visible minorities were {pe(float(ex_all["share"]), 1)} of executives in 2025, above the executive workforce availability of {pe(float(ex_all["wfa"]), 1)}, and {pe(float(ex5["share"]), 1)} at the EX-05 level. Their share of executives was {dec(abs(float(extr[-1]["executive_minus_workforce_pp"])), 1, "en")} points below their share of all employees in 2025, compared with {dec(abs(float(extr[0]["executive_minus_workforce_pp"])), 1, "en")} points below in 2017 (difference calculated).',
                              f'Les membres des minorités visibles représentaient {pf(float(ex_all["share"]), 1)} des cadres en 2025, au-dessus de la disponibilité de {pf(float(ex_all["wfa"]), 1)} pour les cadres, et {pf(float(ex5["share"]), 1)} au niveau EX-05. Leur part des cadres était inférieure de {dec(abs(float(extr[-1]["executive_minus_workforce_pp"])), 1, "fr")} points à leur part de l’ensemble des employés en 2025, comparativement à {dec(abs(float(extr[0]["executive_minus_workforce_pp"])), 1, "fr")} points en 2017 (écart calculé).')
                          + srcline('src-snapshot', 'TBS, Employment Equity Demographic Snapshot 2024-2025, and executive tables', 'SCT, Aperçu des données démographiques sur l’équité en matière d’emploi 2024-2025, et tableaux sur les cadres')
                          + chrc_t + srcline('src-chrc', 'Canadian Human Rights Commission, employment equity audit findings on racialized employees in management', 'Commission canadienne des droits de la personne, constatations d’audit sur les employés racisés en gestion'),
                          lede=('Workforce movements come from TBS; promotion rates come from the Public Service Commission study, which controls for other factors such as age, region and occupation.',
                                'Les mouvements de l’effectif proviennent du SCT; les taux de promotion proviennent de l’étude de la Commission de la fonction publique, qui tient compte d’autres facteurs comme l’âge, la région et la profession.'))
    assert float(ex_all['share']) > float(ex_all['wfa'])

    # ---------------------------------------------------- pay
    rows = []
    for r in sal:
        rows.append('<tr>' + th_row(esc(r['Salary range']), esc(r['Échelle salariale'])) + td_pct(float(r['All employees (%)']), 3, 1) + td_pct(float(r['Members of visible minorities (%)']), 1, 1) + td_pct(float(r['Black employees (%)']), 2, 1) + '</tr>')
    sal_t = T.table('Salary range distribution, March 31, 2025', 'Répartition selon l’échelle salariale, 31 mars 2025',
                    [('Salary range', 'Échelle salariale'), ('All employees', 'Ensemble des employés', 3), ('Members of visible minorities', 'Membres des minorités visibles', 1), ('Black employees', 'Employés noirs', 2)], rows,
                    note=('Share of each group in each salary range. Columns may not add to 100 because of rounding.', 'Part de chaque groupe dans chaque échelle salariale. La somme des colonnes peut ne pas donner 100 en raison de l’arrondissement.'),
                    csv_name='salary-distribution-visible-minorities-2025.csv', csv_header=['Salary range', 'Échelle salariale', 'All employees (%)', 'Members of visible minorities (%)', 'Black employees (%)'],
                    csv_rows=[[r['Salary range'], r['Échelle salariale'], r['All employees (%)'], r['Members of visible minorities (%)'], r['Black employees (%)']] for r in sal])
    rows = []
    for r in occ:
        rows.append('<tr>' + th_row(esc(r['Occupational group']), esc(r['Occupational group'])) + td_pct(float(r['Members of visible minorities (%)']), 1, 1) + td_pts(float(r['Members of visible minorities: change from 2024 (points)'])) + td_pct(float(r['Black employees (%)']), 2, 1) + '</tr>')
    occ_t = T.table('Members of visible minorities and Black employees in the five largest occupational groups, March 31, 2025', 'Membres des minorités visibles et employés noirs dans les cinq plus grands groupes professionnels, 31 mars 2025',
                    [('Occupational group', 'Groupe professionnel'), ('Members of visible minorities', 'Membres des minorités visibles', 1), ('Change from 2024 (points)', 'Variation depuis 2024 (points)'), ('Black employees', 'Employés noirs', 2)], rows,
                    note=('Group names are as published in English. TBS does not publish workforce availability by occupational group on this table.', 'Les noms des groupes sont présentés tels qu’ils sont publiés en anglais. Le SCT ne publie pas la disponibilité par groupe professionnel dans ce tableau.'))
    pay = ghp.section('pay', 'Pay and occupations', 'Rémunération et professions',
                      sal_t + P(f'{pe(under75_vm, 1)} of members of visible minorities earned under $75,000, compared with {pe(under75_all, 1)} of all employees (sum of the first two ranges, calculated). At the top, {pe(sal_vm["$150,000 and over"], 1)} earned $150,000 or more, compared with {pe(sal_all["$150,000 and over"], 1)} of all employees.',
                                f'{pf(under75_vm, 1)} des membres des minorités visibles gagnaient moins de 75 000 $, comparativement à {pf(under75_all, 1)} de l’ensemble des employés (somme des deux premières échelles, calculé). Au sommet, {pf(sal_vm["$150,000 and over"], 1)} gagnaient 150 000 $ ou plus, comparativement à {pf(sal_all["$150,000 and over"], 1)} de l’ensemble des employés.')
                      + srcline('src-snapshot', 'TBS, Employment Equity Demographic Snapshot 2024-2025', 'SCT, Aperçu des données démographiques sur l’équité en matière d’emploi 2024-2025')
                      + occ_t + srcline('src-eereport', 'TBS, Employment Equity in the Public Service of Canada for Fiscal Year 2024 to 2025, Table 3', 'SCT, L’équité en matière d’emploi dans la fonction publique du Canada pour l’exercice 2024 à 2025, tableau 3'),
                      lede=('Salary ranges show where each group sits in the pay structure. They are not a measure of equal pay for equal work.', 'Les échelles salariales montrent où se situe chaque groupe dans la structure de rémunération. Elles ne mesurent pas l’égalité de rémunération pour un travail égal.'))

    # ---------------------------------------------------- departments
    rows, csvr = [], []
    for c in combined:
        t, p = c['t'], c['p']
        g = (p or {}).get('pses', {}).get('g', {}); o_ = (p or {}).get('pses', {}).get('o', {})
        def gv(d, q):
            x = d.get(q)
            return x[0] if x else None
        vm = t['vm'] if t else None; wfa = t['wfa'] if t else None
        diff = round(vm - wfa, 1) if vm is not None and wfa is not None else None
        d1, d2 = gv(g, 'Q65'), gv(o_, 'Q65')
        worse = d1 is not None and d2 is not None and d1 > d2
        name = (c['en'] + ' ' + c['fr']).lower()
        rows.append(f'<tr data-name="{esc(name)}" data-below="{1 if diff is not None and diff < 0 else 0}" data-worse="{1 if worse else 0}">' + th_row(esc(c['en']), esc(c['fr']), sort=c['en'].lower())
                    + td_num(t['n'] if t else None) + td_pct(vm, 1, 1) + td_pct(wfa, 2, 1) + td_pts(diff, 1, True) + td_pct(t['black'] if t else None, None, 1)
                    + td_pct(d1, 1) + td_pct(d2, 2) + td_pct(gv(g, 'Q44c'), 1) + td_pct(gv(g, 'Q24'), 1) + td_pct(gv(o_, 'Q24'), 2) + '</tr>')
        csvr.append([c['en'], c['fr'], t['n'] if t else None, vm, wfa, diff, t['black'] if t else None, d1, d2, gv(g, 'Q44c'), gv(o_, 'Q44c'), gv(g, 'Q24'), gv(o_, 'Q24')])
    dep_t = T.table('Representation and survey results by organization', 'Représentation et résultats de sondage selon l’organisation',
                    [('Organization', 'Organisation'), ('Employees, 2025', 'Employés, 2025'), ('Members of visible minorities, 2025', 'Membres des minorités visibles, 2025', 1), ('Departmental workforce availability', 'Disponibilité ministérielle', 2), ('Difference (points, calculated)', 'Écart (points, calculé)'), ('Black employees, 2025', 'Employés noirs, 2025'),
                     ('Discrimination: racialized, 2024', 'Discrimination : racisés, 2024', 1), ('Discrimination: non-racialized, 2024', 'Discrimination : non racisés, 2024', 2), ('Discrimination hurt career: racialized', 'La discrimination a nui à la carrière : racisés', 1),
                     ('Safe to speak about racism: racialized', 'En sécurité de parler de racisme : racisés', 1), ('Safe to speak about racism: non-racialized', 'En sécurité de parler de racisme : non racisés', 2)],
                    rows, wide=True, sortable=True, tid='tdept',
                    note=('Workforce columns come from TBS and cover the core public administration as of March 31, 2025. Survey columns come from the 2024 PSES and cover respondents, including separate agencies that are not in the TBS tables. The two kinds of figures describe different populations. RCMP workforce figures cover public service employees only.',
                          'Les colonnes sur l’effectif proviennent du SCT et portent sur l’administration publique centrale au 31 mars 2025. Les colonnes de sondage proviennent du SAFF 2024 et portent sur les répondants, y compris des organismes distincts qui ne figurent pas dans les tableaux du SCT. Les deux types de chiffres décrivent des populations différentes. Les chiffres sur l’effectif de la GRC portent seulement sur les employés de la fonction publique.'),
                    csv_name='racialized-by-organization.csv',
                    csv_header=['Organization', 'Organisation', 'Employees 2025 (TBS)', 'Members of visible minorities 2025 (%)', 'Departmental workforce availability (%)', 'Difference (points, calculated)', 'Black employees 2025 (%)', 'Discrimination racialized 2024 (%)', 'Discrimination non-racialized 2024 (%)', 'Discrimination hurt career racialized (%)', 'Discrimination hurt career non-racialized (%)', 'Safe to speak about racism racialized (%)', 'Safe to speak about racism non-racialized (%)'],
                    csv_rows=csvr)
    departments = ghp.section('departments', 'Departments and agencies', 'Ministères et organismes',
                              h3('dept-table', 'Representation and survey results by organization', 'Représentation et résultats de sondage selon l’organisation')
                              + ghp.filters('tdept', 'deptCount', [('below', 'Show only organizations below workforce availability', 'Afficher seulement les organisations sous la disponibilité'),
                                                                   ('worse', 'Show only organizations where racialized respondents reported more discrimination', 'Afficher seulement les organisations où les répondants racisés ont déclaré plus de discrimination')])
                              + dep_t
                              + P(f'Representation was below the departmental workforce availability estimate in {len(below)} of {len(withwfa)} organizations with both figures. In the 2024 survey, racialized respondents reported more discrimination than non-racialized respondents in {len(dworse)} of the {len(dpub)} organizations with published results for both groups, and were less likely to feel safe speaking about racism in {len(q24worse)} of {len(q24pub)} (counts calculated). Among organizations with at least 300 racialized respondents, the highest discrimination rates were at '
                                  + '; '.join(f'{esc(c["en"])} ({pe(c["p"]["pses"]["g"]["Q65"][0])}, compared with {pe(c["p"]["pses"]["o"]["Q65"][0])})' for c in bigd[:3]) + '.',
                                  f'La représentation était inférieure à l’estimation ministérielle de la disponibilité dans {len(below)} des {len(withwfa)} organisations disposant des deux chiffres. Dans le sondage de 2024, les répondants racisés ont déclaré plus de discrimination que les répondants non racisés dans {len(dworse)} des {len(dpub)} organisations ayant des résultats publiés pour les deux groupes, et étaient moins nombreux à se sentir en sécurité de parler de racisme dans {len(q24worse)} sur {len(q24pub)} (décomptes calculés). Parmi les organisations comptant au moins 300 répondants racisés, les taux de discrimination les plus élevés étaient à '
                                  + '; '.join(f'{esc(c["fr"])} ({pf(c["p"]["pses"]["g"]["Q65"][0])}, comparativement à {pf(c["p"]["pses"]["o"]["Q65"][0])})' for c in bigd[:3]) + '.')
                              + h3('dept-profile', 'One organization: all key measures', 'Une organisation : toutes les mesures clés')
                              + ghp.tool_profile(P(f'Choose an organization to see its workforce figures, its 2024 survey results for racialized and non-racialized respondents on {len(keyq)} measures and by racial group, and its 2025 staffing survey results.',
                                                   f'Choisissez une organisation pour voir ses chiffres sur l’effectif, ses résultats du sondage de 2024 pour les répondants racisés et non racisés sur {len(keyq)} mesures et selon le groupe racial, et ses résultats du sondage de 2025 sur la dotation.'))
                              + srcline('src-tbsdept', 'TBS, representation of members of visible minorities by department with departmental workforce availability', 'SCT, représentation des membres des minorités visibles par ministère avec la disponibilité ministérielle')
                              + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)')
                              + srcline('src-snps25org', 'PSC, 2025 Staffing and Non-Partisanship Survey open data by organization', 'CFP, données ouvertes du Sondage sur la dotation et l’impartialité politique de 2025 par organisation'),
                              lede=('Each organization’s representation is compared with its own workforce availability estimate, which reflects the occupations and regions it employs in. Survey results show how racialized respondents in the same organization describe their workplace.',
                                    'La représentation de chaque organisation est comparée à sa propre estimation de la disponibilité, qui tient compte des professions et des régions où elle emploie du personnel. Les résultats de sondage montrent comment les répondants racisés d’une même organisation décrivent leur milieu de travail.'))

    branches = ghp.section('branches', 'Results by branch', 'Résultats par direction générale',
                           ghp.tool_branches(P(f'The 2024 survey publishes results by branch for racialized respondents and for respondents who are not racialized. {len(bidx["depts"])} organizations have at least one published branch result. Small branches have few respondents, so check the counts.',
                                               f'Le sondage de 2024 publie des résultats par direction générale pour les répondants racisés et pour les répondants qui ne sont pas racisés. {len(bidx["depts"])} organisations ont au moins un résultat publié par direction générale. Les petites directions générales comptent peu de répondants; vérifiez donc les nombres.'),
                                             ['Most rows show the share of positive answers. Rows marked “lower is better” show the share reporting a problem.', 'The count (n) is the number of respondents in the group who answered the question.',
                                              '“Not published” means the survey suppressed the result, usually because too few people answered. It does not mean zero.', 'Branches are listed as named in the survey file.'],
                                             ['La plupart des lignes présentent la part de réponses positives. Les lignes marquées « un résultat plus bas est préférable » présentent la part qui signale un problème.', 'Le nombre (n) est le nombre de répondants du groupe qui ont répondu à la question.',
                                              '« Non publié » signifie que le sondage a supprimé le résultat, en général parce que trop peu de personnes ont répondu. Cela ne veut pas dire zéro.', 'Les directions générales sont nommées comme dans le fichier du sondage.'])
                           + srcline('src-pses24branch', '2024 PSES, employee groups by second organizational level (EELEVEL2ID)', 'SAFF 2024, groupes d’employés par deuxième niveau organisationnel (EELEVEL2ID)'))

    audit_s = ghp.section('audit', 'What the Auditor General found', 'Ce que la vérificatrice générale a constaté',
                          UL(['None of the six organizations had both measured and comprehensively reported on progress against outcomes for racialized employees, so they did not know whether their actions made a difference (paragraph 5.22 and the report summary).',
                              'None examined performance rating distribution or tenure for racialized employees, and only some examined survey, representation, promotion and retention data at disaggregated levels (paragraph 5.35).',
                              'In all six organizations, a higher percentage of visible minority respondents than of other respondents said in the 2018 to 2020 surveys that they had been a victim of discrimination on the job. Racialized employees reported rates of discrimination at least 30% higher than other respondents (paragraph 5.41 and Exhibit 5.2).',
                              'In the 2020 and 2022 surveys, a greater percentage of racialized respondents in the six organizations said they did not feel free to speak about racism without fear of reprisal; among the three largest subgroups, Black respondents gave the most negative results (paragraph 5.57).',
                              'The organizations did not track all complaint data, so they could not monitor trends or examine who brings complaints and against whom (paragraph 5.62). There was no training specific to recognizing and handling complaints of racism (paragraph 5.61).'],
                             ['Aucune des six organisations n’avait à la fois mesuré les progrès réalisés au regard des résultats pour les employés racisés et rendu compte de façon complète de ces progrès; elles ne savaient donc pas si leurs mesures avaient eu un effet (paragraphe 5.22 et sommaire du rapport).',
                              'Aucune n’avait examiné la répartition des cotes de rendement ou la durée d’emploi des employés racisés, et seules certaines avaient examiné les données de sondage, de représentation, de promotion et de maintien en poste de façon désagrégée (paragraphe 5.35).',
                              'Dans les six organisations, un pourcentage plus élevé de répondants membres des minorités visibles que d’autres répondants ont déclaré, dans les sondages de 2018 à 2020, avoir été victimes de discrimination au travail. Les employés racisés ont déclaré des taux de discrimination supérieurs d’au moins 30 % à ceux des autres répondants (paragraphe 5.41 et pièce 5.2).',
                              'Dans les sondages de 2020 et de 2022, un pourcentage plus élevé de répondants racisés des six organisations ont dit ne pas se sentir libres de parler de racisme sans crainte de représailles; parmi les trois plus grands sous-groupes, les répondants noirs ont donné les résultats les plus négatifs (paragraphe 5.57).',
                              'Les organisations ne faisaient pas le suivi de toutes les données sur les plaintes; elles ne pouvaient donc pas surveiller les tendances ni examiner qui dépose des plaintes et contre qui (paragraphe 5.62). Il n’existait aucune formation propre à la reconnaissance et au traitement des plaintes de racisme (paragraphe 5.61).'])
                          + P('These findings are the Auditor General’s, for six organizations, as of the 2023 report. They are summarized here in plain language; read the report for the exact wording and the organizations’ responses.',
                              'Ces constatations sont celles de la vérificatrice générale, pour six organisations, en date du rapport de 2023. Elles sont résumées ici en langage clair; consultez le rapport pour le libellé exact et les réponses des organisations.')
                          + srcline('src-oag', 'Office of the Auditor General of Canada, 2023 Report 5: Inclusion in the Workplace for Racialized Employees', 'Bureau du vérificateur général du Canada, Rapport 5 de 2023 : L’inclusion en milieu de travail pour le personnel racisé'),
                          lede=('In 2023, the Office of the Auditor General audited six organizations responsible for safety, the administration of justice or policing: the Canada Border Services Agency, Correctional Service Canada, the Department of Justice Canada, the Public Prosecution Service of Canada, Public Safety Canada and the Royal Canadian Mounted Police. Together they employ about 21% of the core public administration.',
                                'En 2023, le Bureau du vérificateur général a audité six organisations chargées de la sécurité, de l’administration de la justice ou des services de police : l’Agence des services frontaliers du Canada, Service correctionnel Canada, le ministère de la Justice Canada, le Service des poursuites pénales du Canada, Sécurité publique Canada et la Gendarmerie royale du Canada. Ensemble, elles emploient environ 21 % de l’administration publique centrale.'))

    gaps = ghp.section('gaps', 'What the published data does not show', 'Ce que les données publiées ne montrent pas',
                       UL(['<strong>Subgroups in workforce movements.</strong> TBS publishes hires, promotions and separations for members of visible minorities and Black employees only, not for other subgroups.',
                           '<strong>Subgroup availability.</strong> No workforce availability estimate is published for each subgroup, so subgroup representation cannot be compared with a benchmark.',
                           '<strong>Matching categories.</strong> The survey racial groups (for example East Asian, West Asian) do not match the TBS workforce subgroups (for example Chinese, Non-White West Asian, North African or Arab), so the two cannot be lined up group by group.',
                           '<strong>Intersections.</strong> Published survey results combine race with gender and with executive status. Results for 2SLGBTQIA+ employees by racial group are available for ten anti-racism and career questions of the 2024 survey (see the <a href="../pride-fierte/#int-pses">Pride hub</a>). Race combined with disability, region or occupation is not published on this page.',
                           '<strong>Complaints and outcomes.</strong> No public service-wide data is published on complaints of racism, their outcomes, performance ratings or time in position by racial group. The Auditor General found that the audited organizations did not analyze these either.',
                           '<strong>Pay gaps for equal work.</strong> Salary range shares do not show whether people in the same job are paid differently.'],
                          ['<strong>Sous-groupes dans les mouvements de l’effectif.</strong> Le SCT publie les embauches, les promotions et les départs seulement pour les membres des minorités visibles et les employés noirs, et non pour les autres sous-groupes.',
                           '<strong>Disponibilité par sous-groupe.</strong> Aucune estimation de la disponibilité n’est publiée pour chaque sous-groupe; la représentation des sous-groupes ne peut donc pas être comparée à un point de référence.',
                           '<strong>Correspondance des catégories.</strong> Les groupes raciaux du sondage (par exemple est-asiatique, asiatique occidental) ne correspondent pas aux sous-groupes de l’effectif du SCT (par exemple chinois, Asiatiques occidentaux, Nord-Africains ou Arabes non blancs); il est donc impossible de les apparier groupe par groupe.',
                           '<strong>Intersections.</strong> Les résultats de sondage publiés combinent la race avec le genre et avec le statut de cadre. Les résultats des employés 2ELGBTQIA+ selon le groupe racial sont disponibles pour dix questions du sondage de 2024 sur la lutte contre le racisme et la carrière (voir le <a href="../pride-fierte/?lang=fr#int-pses">carrefour Fierté</a>). La race combinée au handicap, à la région ou à la profession n’est pas présentée sur cette page.',
                           '<strong>Plaintes et résultats.</strong> Aucune donnée à l’échelle de la fonction publique n’est publiée sur les plaintes de racisme, leur issue, les cotes de rendement ou la durée en poste selon le groupe racial. La vérificatrice générale a constaté que les organisations auditées n’analysaient pas non plus ces données.',
                           '<strong>Écarts salariaux à travail égal.</strong> Les parts par échelle salariale ne montrent pas si des personnes occupant le même emploi sont rémunérées différemment.'])
                       + P('Advocates can ask an organization for the data it holds on these questions, within privacy limits.', 'Les défenseurs peuvent demander à une organisation les données qu’elle détient sur ces questions, dans le respect de la protection des renseignements personnels.'))

    law_html = (ghp.law_item('Employment Equity Act', 'Loi sur l’équité en matière d’emploi', ('S.C. 1995, c. 44', 'L.C. 1995, ch. 44'),
                             'https://laws-lois.justice.gc.ca/eng/acts/e-5.401/page-1.html', 'https://laws-lois.justice.gc.ca/fra/lois/e-5.401/page-1.html',
                             'Members of visible minorities are one of the four designated groups. Section 3 defines them as persons, other than Aboriginal peoples, who are non-Caucasian in race or non-white in colour. Section 5 requires employers to identify and remove employment barriers and to work toward representation that reflects the workforce from which they can draw. In December 2023, the government released the report of the Employment Equity Act Review Task Force. The Task Force recommended replacing “members of visible minorities” with “racialized workers” and making Black workers a separate group. The government announced initial commitments to modernize the Act, including two new designated groups: Black people and 2SLGBTQI+ people. Check the <a href="https://www.canada.ca/en/employment-social-development/corporate/portfolio/labour/programs/employment-equity/consultation-act-modernization.html">Labour Program page</a> for the current status.',
                             'Les membres des minorités visibles constituent l’un des quatre groupes désignés. L’article 3 les définit comme les personnes, autres que les autochtones, qui ne sont pas de race blanche ou qui n’ont pas la peau blanche. L’article 5 oblige l’employeur à cerner et à supprimer les obstacles à l’emploi et à viser une représentation qui reflète la population active dans laquelle il peut puiser. En décembre 2023, le gouvernement a publié le rapport du Groupe de travail sur l’examen de la Loi sur l’équité en matière d’emploi. Le Groupe de travail a recommandé de remplacer « membres des minorités visibles » par « travailleurs racisés » et de faire des travailleurs noirs un groupe distinct. Le gouvernement a annoncé des engagements initiaux visant à moderniser la Loi, dont la création de deux nouveaux groupes désignés : les personnes noires et les personnes 2ELGBTQI+. Consultez la <a href="https://www.canada.ca/fr/emploi-developpement-social/ministere/portefeuille/travail/programmes/equite-emploi/consultation-modernisation-loi.html">page du Programme du travail</a> pour connaître l’état d’avancement.')
                + ghp.CHRA + ghp.PSEA + ghp.LABOUR
                + ghp.law_item('Call to Action on Anti-Racism, Equity, and Inclusion in the Federal Public Service', 'Appel à l’action en faveur de la lutte contre le racisme, de l’équité et de l’inclusion dans la fonction publique fédérale', ('Clerk of the Privy Council, January 22, 2021', 'Greffier du Conseil privé, 22 janvier 2021'),
                               'https://www.canada.ca/en/privy-council/corporate/clerk/call-to-action-anti-racism-equity-inclusion-federal-public-service.html', 'https://www.canada.ca/fr/conseil-prive/organisation/greffier/appel-action-faveur-lutte-contre-racisme-equite-inclusion-fonction-publique-federale.html',
                               'The Call to Action asks leaders across the public service to take practical actions against racism and for equity and inclusion. It is a commitment, not a measure of results. The 2024 survey asked whether it has had a positive impact (Question 52).',
                               'L’Appel à l’action demande aux dirigeants de toute la fonction publique de prendre des mesures concrètes contre le racisme et en faveur de l’équité et de l’inclusion. Il s’agit d’un engagement, et non d’une mesure des résultats. Le sondage de 2024 demandait s’il avait eu une incidence positive (question 52).'))
    law = ghp.section('law', 'Laws and commitments', 'Lois et engagements', law_html + srcline('src-laws', 'Justice Laws Website and linked Government of Canada pages', 'Site Web de la législation (Justice) et pages du gouvernement du Canada indiquées'),
                      lede=('These are the main federal laws and commitments that apply. Commitments are not results; the data above shows results.', 'Voici les principales lois et les principaux engagements fédéraux applicables. Les engagements ne sont pas des résultats; les données ci-dessus présentent les résultats.'))
    ask = ghp.related_evidence([
        ('what', 'See the harassment and discrimination results', 'Voir les résultats sur le harcèlement et la discrimination'),
        ('careers', 'See the career progression results', 'Voir les résultats sur la progression de carrière'),
        ('sources', 'Check the original sources and methods', 'Consulter les sources originales et la méthode'),
    ])
    sources = ghp.section('sources', 'Sources and methods', 'Sources et méthode', '<div class="srclist">' + ghp.SOURCES_COMMON() + SRC_RAC + '</div>' + ghp.METHOD_NOTE(HUB),
                          lede=('Each figure on this site comes from one of these sources. Open data from the Government of Canada is used under the Open Government Licence – Canada.',
                                'Chaque chiffre de ce site provient de l’une de ces sources. Les données ouvertes du gouvernement du Canada sont utilisées en vertu de la Licence du gouvernement ouvert – Canada.'))

    reader_hero = '<div class="hero"><p class="eyebrow"><span class="en" lang="en-CA">Federal public service data</span><span class="fr" lang="fr-CA">Données sur la fonction publique fédérale</span></p><h1><span class="en" lang="en-CA">Racialized</span><span class="fr" lang="fr-CA">Personnes racisées</span></h1><p class="en lead" lang="en-CA">Federal public service data on workforce representation, workplace experience and staffing.</p><p class="fr lead" lang="fr-CA">Données fédérales sur la représentation, l’expérience au travail et la dotation.</p><div class="related-community" role="group" aria-labelledby="community-links-label"><p id="community-links-label"><span class="en" lang="en-CA">Explore community data</span><span class="fr" lang="fr-CA">Explorer les données par communauté</span></p><ul><li><a class="en" lang="en-CA" href="asian/">Asian public servants</a><a class="fr" lang="fr-CA" href="asian/fr.html">Fonctionnaires asiatiques</a></li><li><a class="en" lang="en-CA" href="../communities/filipino/?lang=en">Filipino public servants</a><a class="fr" lang="fr-CA" href="../communities/filipino/?lang=fr">Fonctionnaires philippins</a></li></ul></div></div>'
    reader_intro = '<p class="badge"><span class="en" lang="en-CA">Workforce data as of March 31, 2025. Employee survey results from 2022 and 2024. Staffing survey results from 2025. Promotions from 2005 to 2023.</span><span class="fr" lang="fr-CA">Données sur l’effectif au 31 mars 2025. Résultats des sondages auprès des fonctionnaires de 2022 et de 2024. Résultats du sondage sur la dotation de 2025. Promotions de 2005 à 2023.</span></p><div data-gce-chart-explorer-anchor></div>'
    sources = sources.replace('<div class="srclist">', reader_intro + '<div class="srclist">', 1)
    body = (reader_hero + '\n'
            + toc([('findings', 'Main findings', 'Principaux constats'), ('representation', 'Representation', 'Représentation'), ('experience', 'Workplace experience', 'Expérience au travail'),
                   ('groups', 'Results by racial group', 'Résultats selon le groupe racial'), ('intersections', 'Women and executives', 'Femmes et cadres'), ('what', 'Discrimination', 'Discrimination'),
                   ('trend', 'Change since 2022', 'Évolution depuis 2022'), ('explorer', 'Explore every question', 'Explorer toutes les questions'), ('staffing', 'Hiring and staffing', 'Embauche et dotation'),
                   ('careers', 'Careers and leadership', 'Carrière et leadership'), ('pay', 'Pay and occupations', 'Rémunération et professions'), ('departments', 'Departments and agencies', 'Ministères et organismes'),
                   ('branches', 'Results by branch', 'Résultats par direction générale'), ('audit', 'Auditor General findings', 'Constatations de la vérificatrice générale'), ('gaps', 'What the data does not show', 'Ce que les données ne montrent pas'),
                   ('law', 'Laws and commitments', 'Lois et engagements'), ('ask', 'Find related evidence', 'Trouver des données connexes'), ('sources', 'Sources and methods', 'Sources et méthode')])
            + findings + representation + experience + groups + intersections + what + trend + explorer + staffing + careers + pay + departments + branches + audit_s + gaps + law + ask + sources)

    ps_g = {q['id']: R.get(q['id'], {}).get(G) for q in keyq}
    sub = [{'id': g, 'en': gl[g]['en'], 'fr': gl[g]['fr']} for g in ['black', 'eastasian', 'seasian', 'southasian', 'arab', 'westasian', 'latin', 'otherrace', 'white']]
    snq = json.load(open(ROOT / 'data/snps-2025-by-organization.json', encoding='utf-8'))['questions']
    cfg = {'dir': HUB, 'modified': ghp.MODIFIED,
           'title': {'en': 'Racialized | GC Equity', 'fr': 'Personnes racisées | Équité-GC'},
           'mast': {'en': 'Racialized data hub', 'fr': 'Carrefour de données sur les personnes racisées'},
           'description': 'Published Government of Canada data on racialized federal public servants: representation, workplace experience by racial group, staffing, promotions, executives, pay, and results by organization and branch.',
           'js': {'prefix': 'rac-', 'title': {'en': 'Racialized | GC Equity', 'fr': 'Personnes racisées | Équité-GC'},
                  'surveyFile': 'data/survey-2024.json', 'orgFile': 'data/pses-orgs-2024.json', 'branchDir': 'data/branches/', 'tbsFile': 'data/tbs-orgs-2025.json', 'snpsFile': 'data/snps-2025-orgs.json',
                  'groupLabel': {'en': 'Racialized', 'fr': 'Racisés'}, 'otherLabel': {'en': 'Non-racialized', 'fr': 'Non racisés'},
                  'explorerComparator': O, 'explorerDefaultQ': 'Q24', 'ps': ps_g, 'subgroups': sub, 'subgroupQs': ['Q65', 'Q58', 'Q44c', 'Q24', 'Q51', 'Q12', 'Q45'],
                  'snpsGroups': [{'id': 'rac', 'en': 'Members of visible minorities', 'fr': 'Membres des minorités visibles'}, {'id': 'nonrac', 'en': 'Not members of visible minorities', 'fr': 'Non-membres des minorités visibles'}, {'id': 'black', 'en': 'Black employees', 'fr': 'Employés noirs'}, {'id': 'all', 'en': 'All respondents', 'fr': 'Ensemble des répondants'}],
                  'snpsQs': {k: {'en': q['en'], 'fr': q['fr'], 'dir': q['dir']} for k, q in snq.items()},
                  'snpsNote': {'en': 'Weighted results from the PSC open data, as compiled on the GC Equity site. Results the PSC did not publish (fewer than 10 respondents) are shown as “Not published”.', 'fr': 'Résultats pondérés tirés des données ouvertes de la CFP, tels que compilés sur le site Équité GC. Les résultats non publiés par la CFP (moins de 10 répondants) sont présentés comme « Non publié ».'},
                  'aiQuestion': {'en': 'What do published Government of Canada data show about discrimination and career barriers faced by racialized employees in the federal public service?', 'fr': 'Que montrent les données publiées du gouvernement du Canada sur la discrimination et les obstacles à la carrière que rencontrent les employés racisés de la fonction publique fédérale?'},
                  'aiAbout': {'en': 'racialized employees in the federal public service, by racial group', 'fr': 'les employés racisés de la fonction publique fédérale, selon le groupe racial'}}}
    ghp.copy_assets(HUB, 'rac-')
    page = page_shell(cfg, body).replace('<main id="main" tabindex="-1">', '<main id="main" tabindex="-1" data-gce-reader-hub="racialized">', 1)
    page = page.replace('<link rel="stylesheet" href="assets/hub.css">', '<link rel="stylesheet" href="assets/hub.css">\n<link rel="stylesheet" href="reader.css">', 1)
    page = page.replace('<script src="../gc-workspace.js?v=20261224-cta-scope-bfd962b43adf"></script>', '<script src="../gc-workspace.js?v=20261224-cta-scope-bfd962b43adf"></script>\n<script src="reader.js"></script>', 1)
    page = page.replace('gc-shared-shell.js?v=20261127-2', 'gc-shared-shell.js?v=20261205-racialized-reader', 1)
    page = page.replace('data-gce-shared-shell="js"></script>', 'data-gce-shared-shell="js"></script>\n<script src="../assets/data-visuals.js?v=20261205-racialized-reader" defer data-gce-visuals="1"></script>', 1)
    (HD / 'index.html').write_text(page, encoding='utf-8')
    print('racialized built; tables', T.n, 'below', len(below), 'of', len(withwfa), 'dworse', len(dworse), 'of', len(dpub))


NBS = ' '

SRC_RAC = (src('src-repseries', 'Representation in the public service of Canada by designated group and fiscal year with workforce availability estimates', 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/representation-public-service-canada-designated-group-fiscal-year-workforce-availability-estimates.html',
               'Représentation dans la fonction publique du Canada par groupe désigné et exercice, avec les estimations de la disponibilité', 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion.html',
               ('TBS', 'SCT'), ('As of March 31 of each year, 2017 to 2025', 'Au 31 mars de chaque année, de 2017 à 2025'), ('Core public administration', 'Administration publique centrale'),
               ('Representation of members of visible minorities and workforce availability, 2017 to 2025 (held on the GC Equity site as data/october-2026/TBS_EE_representation_with_WFA_2017-2025.csv).', 'Représentation des membres des minorités visibles et disponibilité, 2017 à 2025 (conservées sur le site Équité GC dans data/october-2026/TBS_EE_representation_with_WFA_2017-2025.csv).'))
           + src('src-tbssub', 'Distribution of public service of Canada employees by sub-group and department or agency: members of visible minorities', 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-members-visible-minorities.html',
                 'Répartition des employés de la fonction publique du Canada par sous-groupe et ministère ou organisme : membres des minorités visibles', 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-membres-minorites-visibles.html',
                 ('TBS', 'SCT'), ('As of March 31 of each year, 2017 to 2025', 'Au 31 mars de chaque année, de 2017 à 2025'), ('Core public administration', 'Administration publique centrale'),
                 ('Subgroup counts and shares, for the public service and each department. Page saved on the GC Equity site on November 30, 2026 (data/tbs-source-pages-2026-11-30).', 'Nombres et parts par sous-groupe, pour la fonction publique et chaque ministère. Page enregistrée sur le site Équité GC le 30 novembre 2026 (data/tbs-source-pages-2026-11-30).'))
           + src('src-tbsdept', 'Employment equity public service representation for members of visible minorities by department or agency with departmental workforce availability estimates', 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-members-visible-minority-group-department-agency-departmental-workforce-availability-estimates.html',
                 'Représentation des membres des minorités visibles dans la fonction publique par ministère ou organisme, avec la disponibilité ministérielle', 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-membres-minorites-visibles-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html',
                 ('TBS', 'SCT'), ('As of March 31, 2025', 'Au 31 mars 2025'), ('Core public administration organizations', 'Organisations de l’administration publique centrale'),
                 ('Employees, representation and departmental workforce availability by organization, and Black employees by organization, as compiled on the GC Equity site (data/tbs-departmental-representation-2017-2025.json).', 'Effectif, représentation et disponibilité ministérielle par organisation, et employés noirs par organisation, tels que compilés sur le site Équité GC (data/tbs-departmental-representation-2017-2025.json).'))
           + src('src-eereport', 'Employment Equity in the Public Service of Canada for Fiscal Year 2024 to 2025', 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-annual-reports.html',
                 'L’équité en matière d’emploi dans la fonction publique du Canada pour l’exercice 2024 à 2025', 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion.html',
                 ('TBS', 'SCT'), ('Fiscal years 2016-17 to 2024-25', 'Exercices 2016-2017 à 2024-2025'), ('Core public administration', 'Administration publique centrale'),
                 ('Hires, promotions and separations (Tables 5 to 7) and the five largest occupational groups (Table 3). Report saved on the GC Equity site (data/tbs-ee-annual-reports).', 'Embauches, promotions et départs (tableaux 5 à 7) et les cinq plus grands groupes professionnels (tableau 3). Rapport enregistré sur le site Équité GC (data/tbs-ee-annual-reports).'))
           + src('src-snapshot', 'Employment Equity Demographic Snapshot 2024-2025 and executive tables', 'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-demographic-snapshot-2024-2025.html',
                 'Aperçu des données démographiques sur l’équité en matière d’emploi 2024-2025 et tableaux sur les cadres', 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/apercu-donnees-demographiques-equite-matiere-emploi-2024-2025.html',
                 ('TBS', 'SCT'), ('As of March 31, 2025; executives 2017 to 2025', 'Au 31 mars 2025; cadres de 2017 à 2025'), ('Core public administration', 'Administration publique centrale'),
                 ('Salary ranges, executives by level and subgroup, and executive movements, as compiled on the GC Equity site (women-femmes/data/csv and racialized-executives).', 'Échelles salariales, cadres par niveau et sous-groupe, et mouvements des cadres, tels que compilés sur le site Équité GC (women-femmes/data/csv et racialized-executives).'))
           + src('src-promo', 'Employment Equity Promotion Rate Study: Five-Year Update', 'https://www.canada.ca/en/public-service-commission/services/publications/open-info/employment-equity-promotion-rate-study-five-year-update-2024.html',
                 'Étude sur les taux de promotion des groupes visés par l’équité en matière d’emploi : mise à jour quinquennale', 'https://www.canada.ca/fr/commission-fonction-publique/services/publications/open-info/etude-taux-promotion-groupes-vises-equite-matiere-emploi-mise-a-jour-quinquennale-2024.html',
                 ('Public Service Commission of Canada (PSC)', 'Commission de la fonction publique du Canada (CFP)'), ('Six 13-year periods, from 2005 to 2018 through 2010 to 2023', 'Six périodes de 13 ans, de 2005 à 2018 jusqu’à 2010 à 2023'),
                 ('Indeterminate employees in organizations where the PSC has exclusive appointment authority', 'Employés nommés pour une période indéterminée dans les organisations où la CFP a le pouvoir exclusif de nomination'),
                 ('Tables 3 to 12a and 14, read directly from the study’s Word file held on the GC Equity site (data/ee-reports).', 'Tableaux 3 à 12a et 14, lus directement dans le fichier Word de l’étude conservé sur le site Équité GC (data/ee-reports).'))
           + src('src-pscaudit', 'Audit of Employment Equity Representation in Recruitment', 'https://www.canada.ca/en/public-service-commission/services/publications/audit-of-employment-equity-representation-in-recruitment.html',
                 'Vérification portant sur la représentation des groupes visés par l’équité en matière d’emploi lors du recrutement', 'https://publications.gc.ca/site/fra/9.903116/publication.html',
                 ('PSC', 'CFP'), ('Processes closing in 2016-17; published January 2021', 'Processus clos en 2016-2017; publié en janvier 2021'), ('Audit sample of external advertised processes', 'Échantillon d’audit de processus externes annoncés'),
                 ('Representation at each recruitment stage (Annex B), as compiled on the women’s hub.', 'Représentation à chaque étape du recrutement (annexe B), telle que compilée sur le carrefour sur les femmes.'))
           + src('src-pscopen', 'Employment Equity Designated Groups under the Public Service Employment Act (open data)', 'https://open.canada.ca/data/en/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db',
                 'Groupes désignés aux fins de l’équité en matière d’emploi en vertu de la Loi sur l’emploi dans la fonction publique (données ouvertes)', 'https://ouvert.canada.ca/data/fr/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db',
                 ('PSC', 'CFP'), ('Fiscal years 2012-13 to 2022-23', 'Exercices 2012-2013 à 2022-2023'), ('Organizations under the Public Service Employment Act', 'Organisations assujetties à la Loi sur l’emploi dans la fonction publique'),
                 ('Share of applicants (AR4A) and of appointments to the public service (AR4C) who are members of visible minorities (data/psc).', 'Part des candidats (AR4A) et des nominations à la fonction publique (AR4C) qui sont membres des minorités visibles (data/psc).'))
           + src('src-snps25org', '2025 Staffing and Non-Partisanship Survey open data by organization', 'https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
                 'Données ouvertes du Sondage sur la dotation et l’impartialité politique de 2025 par organisation', 'https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
                 ('PSC', 'CFP'), ('2025 survey', 'Sondage de 2025'), ('Respondents by organization', 'Répondants par organisation'),
                 ('Seven staffing questions by organization for members of visible minorities, other employees and Black employees, as compiled on the GC Equity site (data/snps-2025-by-organization.json).', 'Sept questions sur la dotation par organisation pour les membres des minorités visibles, les autres employés et les employés noirs, telles que compilées sur le site Équité GC (data/snps-2025-by-organization.json).'))
           + src('src-chrc', 'Canadian Human Rights Commission: employment equity audit findings on racialized employees in management and executive positions', 'https://www.chrc-ccdp.gc.ca/node/1028',
                 'Commission canadienne des droits de la personne : constatations d’audit sur les employés racisés dans les postes de gestion et de direction', 'https://www.chrc-ccdp.gc.ca/node/1028',
                 ('Canadian Human Rights Commission', 'Commission canadienne des droits de la personne'), ('2025', '2025'), ('18 audited federal employers', '18 employeurs fédéraux audités'),
                 ('Counts of employers reporting each barrier, as compiled on the Racialized Executives Network resource.', 'Nombres d’employeurs ayant signalé chaque obstacle, tels que compilés sur la ressource du Réseau des cadres racisés.'))
           + src('src-oag', '2023 Reports of the Auditor General of Canada, Report 5: Inclusion in the Workplace for Racialized Employees', 'https://www.oag-bvg.gc.ca/internet/English/parl_oag_202310_05_e_44338.html',
                 'Rapports de 2023 de la vérificatrice générale du Canada, Rapport 5 : L’inclusion en milieu de travail pour le personnel racisé', 'https://www.oag-bvg.gc.ca/internet/Francais/parl_oag_202310_05_f_44338.html',
                 ('Office of the Auditor General of Canada', 'Bureau du vérificateur général du Canada'), ('Tabled October 19, 2023', 'Déposé le 19 octobre 2023'), ('Six audited organizations', 'Six organisations auditées'),
                 ('Audit findings, summarized. PDF copies are held on the GC Equity site (data/ee-reports).', 'Constatations de l’audit, résumées. Des copies PDF sont conservées sur le site Équité GC (data/ee-reports).')))
