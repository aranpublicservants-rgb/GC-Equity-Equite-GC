#!/usr/bin/env python3
"""Build the ISC Indigenous employees page from published, ISC-specific extracts.

Inputs are the ISC department profile data already in this repository:
- data/tbs-departmental-representation-2017-2025.json (TBS representation, ISC rows)
- isc/data/survey-summary.json (2024 PSES results for the Indigenous group at ISC)
- data/snps-2025-by-organization.json (2025 staffing survey, ISC)
No other employer's figures are used. Suppressed or unpublished values are shown
as not published, never as zero.
Outputs: isc/indigenous-employees/index.html, fr.html and three CSV extracts.
"""
import csv
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'isc' / 'indigenous-employees'
ORG = 'Indigenous Services Canada'
BASE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/indigenous-employees/'
E = lambda s: html.escape(str(s), quote=True)

rep = json.loads((ROOT / 'data/tbs-departmental-representation-2017-2025.json').read_text())
rep_rows = rep['orgs'][ORG]['i']
rep_fields = rep['fields']['i']
survey = json.loads((ROOT / 'isc/data/survey-summary.json').read_text())
grp = survey['groups']['Indigenous']
defs = survey['definitions']
snps = json.loads((ROOT / 'data/snps-2025-by-organization.json').read_text())
snps_q = snps['questions']
snps_ind = snps['orgs'][ORG]['ind']
snps_all = snps['orgs'][ORG]['all']

TBS = 'https://www.canada.ca/en/government/publicservice/wellness-inclusion-diversity-public-service/diversity-inclusion-public-service/employment-equity-annual-reports/employment-equity-public-service-canada-2024-2025.html'
PSES = survey['source']
SNPS = snps['dataset']
BRANCH = json.loads((ROOT / 'isc/data/indigenous-branches-pses-2024.json').read_text())
ISC_PROFILE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/'
HUB = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/indigenous/'

T = {
 'en': dict(lang='en-CA', title='Indigenous employees at Indigenous Services Canada | GC Equity',
  h1='Indigenous employees at ISC', eyebrow='ISC employee group',
  to_fr='Français', to_fr_href='fr.html', back='Equity at ISC',
  back_href='../', toc_label='On this page',
  rights_title='Indigenous Peoples are rights holders',
  rights=['First Nations, Inuit and Métis Peoples hold rights that Canada recognizes and affirms in section 35 of the Constitution Act, 1982. Those rights are not limited to the employment equity framework, and this page does not treat Indigenous employees only as an equity-deserving group.',
          'Canada’s obligation to dismantle systemic barriers faced by Indigenous people is legal, moral and historical. It exists beyond employment equity and includes the obligation to correct the treatment of the First Peoples of Canada. Employment equity data is used here as one source of evidence about where barriers may exist at ISC.'],
  ov_rep='of ISC employees counted for employment equity identified as Indigenous, March 31, 2025.',
  ov_disc='of Indigenous respondents at ISC reported discrimination at work in the past 12 months in the 2024 Public Service Employee Survey (Q65).',
  ov_staff='of Indigenous respondents at ISC reported being disadvantaged by bias or barriers in a staffing process in the 2025 Staffing and Non-Partisanship Survey (STA_14A).',
  sec_rep='Workforce representation', rep_intro='Representation is the share of employees who self-identified as Indigenous in the core public administration. The source publishes workforce availability for this group, which is shown as published, not as a target.',
  rep_cap='Indigenous representation at ISC, March 31, 2021 to 2025',
  rep_cols=['Year', 'Indigenous employees', 'Representation (%)', 'Workforce availability (%), as published'],
  rep_src='Source: Treasury Board of Canada Secretariat, Employment equity annual reports, representation by department (March 31, 2017 to 2025).',
  sec_exp='Employee experience, 2024 survey', exp_intro='These results describe Indigenous survey respondents at ISC, not all Indigenous employees. Each row shows the rounded response base. A question asked only of people who gave a particular answer has a smaller base. For context, the department profile shows overall ISC results, which include Indigenous respondents.',
  exp_cols=['Question', 'Indigenous respondents at ISC (%)', 'Rounded base'],
  exp_src='Source: 2024 Public Service Employee Survey open data, as used on the ISC department profile.',
  sec_staff='Staffing survey, 2025', staff_intro='Results from the 2025 Staffing and Non-Partisanship Survey. The published percentages are weighted. “All respondents at ISC” includes Indigenous respondents; the columns are not separate groups. The extract does not provide a response base for each result. These are survey responses, not administrative counts of hires or promotions.',
  staff_cols=['Question', 'Indigenous respondents at ISC (%)', 'All respondents at ISC (%)'],
  staff_src='Source: Public Service Commission of Canada, 2025 Staffing and Non-Partisanship Survey open data (seven staffing questions by organization and group).',
  sec_gaps='Evidence gaps', gaps=['The ISC extract used here does not include a hiring or promotion breakdown for Indigenous employees, so this page makes no claim about appointments.',
   'Q72 (satisfaction with how complaints of racism are resolved) is not published for Indigenous respondents at ISC and is not shown. A missing result is not zero.',
   'The branch table on this page shows results for second-level units. The number of respondents shown applies only to the question about discrimination (Q65). Missing or suppressed results are not zero.',
   'Questions with small response bases (for example, accommodation questions Q85 to Q87) are unstable and should be read with the base shown.'],
  sec_src='Sources and downloads', src_intro='Download the extracts used on this page. Each CSV keeps the English and French labels and the source.',
  dl=['Representation (CSV)', 'Employee experience (CSV)', 'Staffing survey (CSV)'],
  links=[('Indigenous public servants across the federal public service', HUB)],
  nav=[('representation','Workforce representation'),('experience','Employee experience'),('branches','Results by branch'),('staffing','Staffing survey'),('gaps','Evidence gaps'),('sources','Sources and downloads')],
  sec_branch='Results by branch', branch_intro='These are second-level organizational units as named in the 2024 survey. Results are for Indigenous respondents in each unit. A missing result is not zero, and small response bases (under 30) are unstable, so do not rank units on them.', branch_cols=['Unit', 'Q65 discrimination (%)', 'Q58 harassment (%)', 'Q42 recourse without fear (%)', 'Q12 feel valued (%)', 'Base (Q65)'], branch_src='Source: 2024 Public Service Employee Survey, ISC branch results (Indigenous respondents), as retained in the ISC equity explorer.', branch_dl='Download branch results (CSV)',
  pct_fmt=lambda v: f'{v}%', pub_na='Not published', na_note='Not published (not zero).',
  stat_n='Indigenous employees, March 31, 2025', stat_s='Indigenous respondents reporting discrimination (Q65)', stat_t='Indigenous respondents reporting barriers in staffing (STA_14A)'),
 'fr': dict(lang='fr-CA', title='Employés autochtones à Services aux Autochtones Canada | Équité-GC',
  h1='Employés autochtones à SAC', eyebrow='Groupe d’employés de SAC',
  to_fr='English', to_fr_href='index.html', back='L’équité à SAC',
  back_href='../?lang=fr', toc_label='Sur cette page',
  rights_title='Les peuples autochtones sont titulaires de droits',
  rights=['Les peuples des Premières Nations, inuit et métis détiennent des droits que le Canada reconnaît et confirme à l’article 35 de la Loi constitutionnelle de 1982. Ces droits ne se limitent pas au cadre de l’équité en matière d’emploi, et cette page ne traite pas les employés autochtones seulement comme un groupe visé par l’équité.',
          'L’obligation du Canada de démanteler les obstacles systémiques auxquels font face les peuples autochtones est juridique, morale et historique. Elle dépasse l’équité en matière d’emploi et comprend l’obligation de corriger le traitement réservé aux Premiers Peuples du Canada. Les données d’équité servent ici de source de preuves sur les endroits où des obstacles peuvent exister à SAC.'],
  ov_rep='des employés de SAC comptés aux fins de l’équité en matière d’emploi se sont déclarés autochtones, au 31 mars 2025.',
  ov_disc='des répondants autochtones à SAC ont signalé de la discrimination au travail au cours des 12 derniers mois dans le Sondage auprès des fonctionnaires fédéraux de 2024 (Q65).',
  ov_staff='des répondants autochtones à SAC ont dit que des préjugés ou des obstacles les avaient désavantagés dans un processus de dotation, selon le Sondage sur la dotation et l’impartialité politique de 2025 (STA_14A).',
  sec_rep='Représentation dans l’effectif', rep_intro='La représentation correspond à la part des employés qui se sont déclarés autochtones dans l’administration publique centrale. La source publie une disponibilité de la main-d’œuvre pour ce groupe; elle est présentée telle que publiée, et non comme une cible.',
  rep_cap='Représentation autochtone à SAC, du 31 mars 2021 au 31 mars 2025',
  rep_cols=['Année', 'Employés autochtones', 'Représentation (%)', 'Disponibilité de la main-d’œuvre (%), telle que publiée'],
  rep_src='Source : Secrétariat du Conseil du Trésor du Canada, Rapports annuels sur l’équité en matière d’emploi, représentation par ministère (31 mars 2017 à 2025).',
  sec_exp='Expérience des employés, sondage de 2024', exp_intro='Ces résultats décrivent les répondants autochtones à SAC, et non l’ensemble des employés autochtones. Chaque ligne indique la base de réponses arrondie. Une question posée seulement aux personnes ayant donné une réponse précise a une base plus petite. Le profil ministériel présente les résultats d’ensemble de SAC, qui incluent les réponses des personnes autochtones.',
  exp_cols=['Question', 'Répondants autochtones de SAC (%)', 'Base arrondie'],
  exp_src='Source : Données ouvertes du Sondage auprès des fonctionnaires fédéraux de 2024, telles qu’utilisées dans le profil de SAC.',
  sec_staff='Sondage sur la dotation, 2025', staff_intro='Résultats du Sondage sur la dotation et l’impartialité politique de 2025. Les pourcentages publiés sont pondérés. La colonne « Ensemble des répondants à SAC » comprend les répondants autochtones; les deux colonnes ne représentent pas des groupes distincts. L’extrait ne donne pas la base de réponses de chaque résultat. Il s’agit de réponses au sondage, et non de données administratives sur les embauches ou les promotions.',
  staff_cols=['Question', 'Répondants autochtones de SAC (%)', 'Ensemble des répondants de SAC (%)'],
  staff_src='Source : Commission de la fonction publique du Canada, données ouvertes du Sondage sur la dotation et l’impartialité politique de 2025 (sept questions sur la dotation par organisation et groupe).',
  sec_gaps='Lacunes dans les données', gaps=['Le fichier de SAC utilisé ici ne comprend pas de ventilation de l’embauche ou de l’avancement pour les employés autochtones; cette page ne fait donc aucune affirmation sur les nominations.',
   'Le résultat de la Q72 (satisfaction à l’égard du traitement des plaintes de racisme) n’est pas publié pour les répondants autochtones de SAC et n’est pas présenté. Un résultat manquant ne vaut pas zéro.',
   'Le tableau par direction présente les résultats des unités de deuxième niveau. Le nombre de répondants indiqué se rapporte uniquement à la question sur la discrimination (Q65). Un résultat manquant ou non publié ne signifie pas zéro.',
   'Les questions dont la base de réponses est petite (par exemple les questions sur les mesures d’adaptation Q85 à Q87) sont instables et doivent être lues avec la base indiquée.'],
  sec_src='Sources et téléchargements', src_intro='Téléchargez les extraits utilisés sur cette page. Chaque fichier CSV conserve les libellés en anglais et en français ainsi que la source.',
  dl=['Représentation (CSV)', 'Expérience des employés (CSV)', 'Sondage sur la dotation (CSV)'],
  links=[('Employés autochtones dans l’ensemble de la fonction publique fédérale', HUB + '?lang=fr')],
  nav=[('representation','Représentation dans l’effectif'),('experience','Expérience des employés'),('branches','Résultats par direction'),('staffing','Sondage sur la dotation'),('gaps','Lacunes dans les données'),('sources','Sources et téléchargements')],
  sec_branch='Résultats par direction', branch_intro='Il s’agit des unités organisationnelles de deuxième niveau telles qu’elles figurent dans le sondage de 2024. Les résultats portent sur les répondants autochtones de chaque unité. Un résultat manquant ne vaut pas zéro, et les petites bases (moins de 30) sont instables; ne classez pas les unités à partir de celles-ci.', branch_cols=['Unité', 'Q65 discrimination (%)', 'Q58 harcèlement (%)', 'Q42 recours sans crainte (%)', 'Q12 se sentent valorisés (%)', 'Base (Q65)'], branch_src='Source : Sondage auprès des fonctionnaires fédéraux de 2024, résultats par direction de SAC (répondants autochtones), tels que conservés dans l’explorateur d’équité de SAC.', branch_dl='Télécharger les résultats par direction (CSV)',
  pct_fmt=lambda v: f'{v}'.replace('.', ',') + ' %', pub_na='Non publié', na_note='Non publié (ne vaut pas zéro).',
  stat_n='employés autochtones, 31 mars 2025', stat_s='répondants autochtones signalant de la discrimination (Q65)', stat_t='répondants autochtones signalant des obstacles en dotation (STA_14A)'),
}

def fmt_num(n, lang):
    return f'{n:,}'.replace(',', ' ') if lang == 'fr' else f'{n:,}'

def q_label(code, lang):
    d = defs.get(code)
    if d:
        return d[lang] if lang in d else d['en']
    return code

def pct(v, lang):
    if v in (None, '', 'X'):
        return T[lang]['pub_na']
    return T[lang]['pct_fmt'](v) if lang == 'fr' else f'{v}%'

def table(caption, cols, rows, lang):
    head = ''.join(f'<th scope="col">{E(c)}</th>' for c in cols)
    body = ''.join('<tr>' + ''.join((f'<th scope="row">{E(c)}</th>' if i == 0 else f'<td>{E(c)}</td>') for i, c in enumerate(r)) + '</tr>' for r in rows)
    return (f'<div class="table-scroll" role="region" tabindex="0" aria-label="{E(caption)}"><table>'
            f'<caption>{E(caption)}</caption><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>')

def front_door(lang):
    is_fr = lang == 'fr'
    labels = (
        ('Besoin d’aide au travail?', 'Assistant de recours', 'Mesures d’adaptation', 'Syndicat ou convention collective') if is_fr else
        ('Need help at work?', 'Recourse Assistant', 'Workplace accommodation', 'Union or collective agreement')
    )
    routes = (f'../../recourse/?lang={lang}#guided-support', f'../../duty-to-accommodate/?lang={lang}#employees',
              f'../../recourse/?lang={lang}#union')
    links = ' · '.join(f'<a href="{E(url)}">{E(label)}</a>' for label, url in zip(labels[1:], routes))
    return f'<p class="isc-help-first"><strong>{E(labels[0])}</strong> {links}</p>'


def overall_pses_href(lang):
    return '../?lang=fr#experience-fr' if lang == 'fr' else '../?lang=en#experience'


def representation_chart(lang, values):
    title = ('Part des employés de SAC qui se sont déclarés autochtones, de 2021 à 2025' if lang == 'fr'
             else 'Share of ISC employees who self-identified as Indigenous, 2021 to 2025')
    scale = ('Échelle : 0 à 100 %.' if lang == 'fr' else 'Scale: 0 to 100%.')
    lines = []
    for idx, (year, row) in enumerate(sorted(values.items())):
        val = row[2]
        if val is None:
            continue
        y = 10 + 27 * idx
        lines.append(f'<text x="0" y="{y + 14}">{E(year)}</text>'
                     f'<rect x="47" y="{y}" width="212" height="17" rx="2" fill="currentColor" opacity=".16"/>'
                     f'<rect x="47" y="{y}" width="{212 * val / 100:.2f}" height="17" rx="2" fill="currentColor"/>'
                     f'<text x="275" y="{y + 14}">{E(pct(val, lang))}</text>')
    return (f'<figure style="margin:1rem 0"><figcaption><strong>{E(title)}</strong> {E(scale)}</figcaption>'
            f'<svg aria-hidden="true" width="100%" viewBox="0 0 340 145" '
            f'style="display:block;max-width:25rem;height:auto" fill="currentColor" font-size="14">{"".join(lines)}</svg></figure>')


def build(lang):
    t = T[lang]
    # Representation rows
    years = sorted(rep_rows.keys())
    rep_table_rows = []
    for y in years:
        all_n, ind_n, rate, wfa = rep_rows[y]
        rep_table_rows.append([y, fmt_num(ind_n, lang), pct(rate, lang), pct(wfa, lang)])
    # Experience rows (Indigenous, ISC)
    exp_rows = []
    for code, rec in grp['questions'].items():
        if code in ('Q72',):
            continue
        val, n = rec['value'], rec['n']
        exp_rows.append([f'{code} · {q_label(code, lang)}', pct(int(val), lang) if val.isdigit() else pct(None, lang), n or ''])
    # Staffing rows
    staff_rows = []
    for code in ['STA_14A','STA_13','STA_01E','STA_01F','STA_01A','STA_09C','STA_04']:
        if code not in snps_q:
            continue
        q = snps_q[code]
        label = q['fr'] if lang == 'fr' else q['en']
        staff_rows.append([f'{code} · {label}', pct(snps_ind.get(code), lang), pct(snps_all.get(code), lang)])
    def bval(rec, q):
        v = rec.get('results', {}).get(q, {})
        val, n = v.get('value'), v.get('n')
        if val is None or not n:
            return pct(None, lang), ''
        return pct(val, lang), (fmt_num(n, lang))
    branch_rows = []
    for br in BRANCH['branches']:
        name = br['fr'] if lang == 'fr' else br['en']
        q65, n65 = bval(br, 'Q65')
        branch_rows.append([name, q65, bval(br, 'Q58')[0], bval(br, 'Q42')[0], bval(br, 'Q12')[0], n65])
    cap_rep, cap_exp, cap_staff = t['rep_cap'], (t['sec_exp']), t['sec_staff']
    latest = rep_rows['2025']
    stat_rep = pct(round(latest[2], 1), lang)
    stat_rep = stat_rep
    rep_disp = f"{latest[2]}".replace('.', ',') + ' %' if lang == 'fr' else f"{latest[2]}%"
    disc = pct(int(grp['questions']['Q65']['value']), lang)
    staffv = pct(snps_ind['STA_14A'], lang)
    nav = ''.join(f'<li><a href="#{a}">{E(b)}</a></li>' for a, b in t['nav'])
    branch_section = f'''<section id="branches" aria-labelledby="branches-title">
<h2 id="branches-title">{E(t['sec_branch'])}</h2>
<p>{E(t['branch_intro'])}</p>
{table(t['sec_branch'], t['branch_cols'], branch_rows, lang)}
<p class="source">{E(t['branch_src'])} <a href="{BRANCH['source'][lang if lang in ('en','fr') else 'en']}">{'Données source' if lang == 'fr' else 'Source data'}</a> · <a href="branches-isc-indigenous.csv">{E(t['branch_dl'])}</a></p>
</section>'''
    links = ''.join(f'<li><a href="{E(u)}">{E(lbl)}</a></li>' for lbl, u in t['links'])
    rights = ''.join(f'<p>{E(p)}</p>' for p in t['rights'])
    gaps = ''.join(f'<li>{E(g)}</li>' for g in t['gaps'])
    csv_links = ''.join(f'<li><a href="{f}">{E(lbl)}</a></li>' for f, lbl in zip(
        ['representation-isc.csv', 'pses-2024-isc-indigenous.csv', 'staffing-survey-2025-isc.csv'], t['dl']))
    lang_attr = t['lang']
    return f'''<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
(() => {{
  const url = new URL(location.href), lang = url.searchParams.get('lang');
  if (!['en','fr'].includes(lang) || lang === document.documentElement.lang.slice(0,2)) return;
  const target = new URL(lang === 'fr' ? 'fr.html' : './', url);
  target.search = url.search; target.hash = url.hash; location.replace(target.href);
}})();
</script>
<title>{E(t['title'])}</title>
<link rel="canonical" href="{BASE}{'' if lang == 'en' else 'fr.html'}">
<link rel="alternate" hreflang="en-CA" href="{BASE}">
<link rel="alternate" hreflang="fr-CA" href="{BASE}fr.html">
<link rel="stylesheet" href="page.css?v=0740fd6fc6f3">
<link rel="stylesheet" href="../site.css">
<link rel="stylesheet" href="../extra.css">
<link rel="stylesheet" href="../../gc-shared-shell.css?v=20261130-recourse-2" data-gce-shared-shell="css">
<script src="../../gc-shared-shell.js?v=20261127-2" defer data-gce-shared-shell="js"></script>
</head>
<body class="isc-indigenous-evidence">
<a class="skip-link" href="#main">{'Aller au contenu principal' if lang == 'fr' else 'Skip to main content'}</a>
<main id="main">
<div class="page-heading">
<p><a href="{t['back_href']}">{E(t['back'])}</a> · <a hreflang="{'en' if lang == 'fr' else 'fr'}" lang="{'en' if lang == 'fr' else 'fr'}" data-language-sibling href="{t['to_fr_href']}">{E(t['to_fr'])}</a></p>
<p class="eyebrow">{E(t['eyebrow'])}</p>
<h1>{E(t['h1'])}</h1>
{front_door(lang)}
<p class="isc-overview-stat"><strong>{E(rep_disp)}</strong> {E(t['ov_rep'])}</p>
<p class="isc-overview-stat"><strong>{E(disc)}</strong> {E(t['ov_disc'])}</p>
<p class="isc-overview-stat"><strong>{E(staffv)}</strong> {E(t['ov_staff'])}</p>
</div>
<section id="rights" aria-labelledby="rights-title">
<h2 id="rights-title">{E(t['rights_title'])}</h2>
{rights}
</section>
<nav class="toc" aria-label="{E(t['toc_label'])}"><ul>{nav}</ul></nav>
<section id="representation" aria-labelledby="representation-title">
<h2 id="representation-title">{E(t['sec_rep'])}</h2>
<p>{E(t['rep_intro'])}</p>
{representation_chart(lang, rep_rows)}
{table(cap_rep, t['rep_cols'], rep_table_rows, lang)}
<p class="source">{E(t['rep_src'])} <a href="{TBS}">{'Rapport source' if lang == 'fr' else 'Published source and definitions'}</a> · <a href="representation-isc.csv">{'Télécharger (CSV)' if lang == 'fr' else 'Download (CSV)'}</a></p>
</section>
<section id="experience" aria-labelledby="experience-title">
<h2 id="experience-title">{E(t['sec_exp'])}</h2>
<p>{E(t['exp_intro'])} <a href="{overall_pses_href(lang)}">{'Consulter les résultats d’ensemble de SAC' if lang == 'fr' else 'See overall ISC survey results'}</a>.</p>
{table(t['sec_exp'], t['exp_cols'], exp_rows, lang)}
<p class="source">{E(t['exp_src'])} <a href="{PSES}">{'Données source' if lang == 'fr' else 'Source data'}</a> · <a href="pses-2024-isc-indigenous.csv">{'Télécharger (CSV)' if lang == 'fr' else 'Download (CSV)'}</a></p>
</section>
{branch_section}
<section id="staffing" aria-labelledby="staffing-title">
<h2 id="staffing-title">{E(t['sec_staff'])}</h2>
<p>{E(t['staff_intro'])}</p>
{table(t['sec_staff'], t['staff_cols'], staff_rows, lang)}
<p class="source">{E(t['staff_src'])} <a href="{SNPS}">{'Données ouvertes' if lang == 'fr' else 'Open data'}</a> · <a href="staffing-survey-2025-isc.csv">{'Télécharger (CSV)' if lang == 'fr' else 'Download (CSV)'}</a></p>
</section>
<section id="gaps" aria-labelledby="gaps-title">
<h2 id="gaps-title">{E(t['sec_gaps'])}</h2>
<ul>{gaps}</ul>
</section>
<section id="sources" aria-labelledby="sources-title">
<h2 id="sources-title">{E(t['sec_src'])}</h2>
<p>{E(t['src_intro'])}</p>
<ul>{csv_links}</ul>
<ul>{links}</ul>
</section>
</main>
</body>
</html>
'''

def write_csvs():
    rep_out = OUT / 'representation-isc.csv'
    with rep_out.open('w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['Year / Année', 'All employees / Effectif total', 'Indigenous employees / Employés autochtones',
                    'Representation (%) / Représentation (%)', 'Workforce availability (%) / Disponibilité (%)'])
        for y in sorted(rep_rows):
            a, i, r, wf = rep_rows[y]
            w.writerow([y, a, i, r, wf if wf is not None else ''])
    with (OUT / 'pses-2024-isc-indigenous.csv').open('w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['Question', 'Question (FR)', 'Published result (%) / Résultat publié (%)', 'Rounded base / Base arrondie', 'Source'])
        for code, rec in grp['questions'].items():
            w.writerow([code, q_label(code, 'fr'), rec['value'], rec['n'], PSES])
    with (OUT / 'staffing-survey-2025-isc.csv').open('w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['Question', 'Label (EN)', 'Label (FR)', 'Indigenous (%)', 'All respondents (%)', 'Source'])
        for code, q in snps_q.items():
            if code in snps_ind or code in snps_all:
                w.writerow([code, q['en'], q['fr'], snps_ind.get(code, ''), snps_all.get(code, ''), SNPS])

def write_branch_csv():
    with (OUT / 'branches-isc-indigenous.csv').open('w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['Unit (EN)', 'Unit (FR)', 'Question', 'Question (EN)', 'Question (FR)', 'Published result (%)', 'Published base (n)', 'Source'])
        for br in BRANCH['branches']:
            for q in sorted(br['results'], key=lambda x: (len(x), x)):
                v = br['results'][q]
                qe = BRANCH['questions'].get(q, {'en': q, 'fr': q})
                w.writerow([br['en'], br['fr'], q, qe['en'], qe['fr'], v.get('value') if v.get('n') else '', v.get('n') or '', BRANCH['source']['en']])

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'index.html').write_text(build('en'), encoding='utf-8')
    (OUT / 'fr.html').write_text(build('fr'), encoding='utf-8')
    write_csvs()
    write_branch_csv()
    print('wrote', OUT)

if __name__ == '__main__':
    main()
