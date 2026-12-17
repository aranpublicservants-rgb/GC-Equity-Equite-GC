#!/usr/bin/env python3
"""Build data-coverage.html: what evidence each organization page holds and what the
public source register shows about hosting and use.

Inputs (unchanged): assets/department-pages.json, data/department-page-template.json,
data/source-register-status.json. Usage: build-data-coverage.py [--check]
"""
import html, json, sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data-coverage.html'
pages = json.loads((ROOT / 'assets/department-pages.json').read_text(encoding='utf-8'))
template = json.loads((ROOT / 'data/department-page-template.json').read_text(encoding='utf-8'))
status = json.loads((ROOT / 'data/source-register-status.json').read_text(encoding='utf-8'))
register = json.loads((ROOT / status['register']).read_text(encoding='utf-8'))

# Sections every page carries are structural; coverage is reported for evidence sections.
STRUCTURAL = {'at-a-glance', 'data-guide', 'missing', 'data-library', 'publications', 'requests', 'actions', 'sources'}
labels = {s['id']: s for s in template['sections']}
orgs = sorted(pages['organizations'], key=lambda o: o['en'].lower())
total = len(orgs)
counts = Counter(s for o in orgs for s in o['sections'])
evidence = [s['id'] for s in template['sections'] if s['id'] not in STRUCTURAL and counts[s['id']]]
evidence.sort(key=lambda s: -counts[s])
e = html.escape


def label(sid, lang):
    return labels[sid][lang].replace('{dept}', 'the organization' if lang == 'en' else 'l’organisme')


def n(value, lang):
    return f'{value:,}' if lang == 'en' else f'{value:,}'.replace(',', ' ')


FAMILY = {
    'PSES': ('Public Service Employee Survey', 'Sondage auprès des fonctionnaires fédéraux'),
    'PSC-surveys': ('Public Service Commission surveys', 'Sondages de la Commission de la fonction publique'),
    'PSC-staffing': ('Public Service Commission staffing data', 'Données de dotation de la Commission de la fonction publique'),
    'TBS-EE-reports': ('Treasury Board employment equity reports', 'Rapports sur l’équité en matière d’emploi du Conseil du Trésor'),
    'InfoBase': ('GC InfoBase', 'InfoBase du GC'),
    'departmental-EE': ('Departmental employment equity publications', 'Publications ministérielles sur l’équité en matière d’emploi'),
    'pay-equity': ('Pay equity', 'Équité salariale'),
    'official-languages': ('Official languages', 'Langues officielles'),
    'harassment-violence': ('Harassment and violence', 'Harcèlement et violence'),
    'accessibility': ('Accessibility', 'Accessibilité'),
    'StatCan': ('Statistics Canada', 'Statistique Canada'),
    'PBO': ('Parliamentary Budget Officer', 'Directeur parlementaire du budget'),
    'CHRC': ('Canadian Human Rights Commission', 'Commission canadienne des droits de la personne'),
}
by_family = defaultdict(Counter)
for r in status['rows']:
    f = by_family[r['family']]
    f['entries'] += 1
    if r['excluded']:
        f['excluded'] += 1
        continue
    f['included'] += 1
    for k in ('verified', 'hosted', 'downloadable', 'searchable', 'departmental', 'analysis'):
        if r[k]:
            f[k] += 1
    if not any(r[k] for k in ('hosted', 'searchable', 'departmental', 'analysis')):
        f['none'] += 1

T = {
 'en': dict(
  title='Data coverage and limitations', lang='Français', langhref='?lang=fr', hl='fr',
  intro=f'This page shows which kinds of evidence each of the {n(total,"en")} organization pages contains, and what this site holds for each entry in the public source register. It is generated from the site’s own data files.',
  h_org='Evidence sections on organization pages',
  org_note='This is an inventory of sections on this site, not a complete audit of what publishers make available. An absent section may reflect survey coverage, suppression, different reporting obligations or evidence that has not yet been connected to the page. Check the organization’s Evidence gaps and the original source. Figures from one organization are never used for another.',
  th_section='Section', th_pages='Organization pages with the section', th_share='Share of pages',
  h_each='Sections present for each organization', each_sum=f'Show all {n(total,"en")} organizations', th_org='Organization', th_has='Evidence sections present', th_lacks='Evidence sections not present', none='None',
  h_reg='Public source register', reg_note=f'The register lists {n(status["entries"],"en")} publications and datasets recorded on {register["asOf"]}. Each entry was checked against this repository on {status["asOf"]}.',
  defs=[('Verified','The copy on this site matches the original by SHA-256 checksum, by the checksum recorded when it was downloaded, by the partition manifest for very large survey files split into parts, by independent matching to an original Drive staging copy (bytes or decoded text), or by exact byte count when only one file on this site has the size recorded in the register. The status file names the method for each entry. A size match is not proof of identical bytes.'),
        ('Hosted','At least one corresponding copy is stored in this repository. This does not establish complete coverage of every edition, format or language.'),
        ('Downloadable','A hosted copy is linked from a page or data catalogue on this site.'),
        ('Searchable','The source is listed in the data assistant catalogue.'),
        ('On organization pages','The source or its copy is cited on at least one organization page.'),
        ('Used in analysis','The source or its copy is read by a comparison or analysis on this site.'),
        ('Excluded','Not approved for this site, outside the federal public service scope, not found at the publisher, or blocked.'),
        ('No evidence found','Included in scope, but no copy, citation or use was found in this repository. This does not mean the source does not exist.')],
  th_family='Source family', th_entries='Entries', th_excl='Excluded', th_incl='In scope', th_ver='Verified', th_host='Hosted', th_dl='Downloadable', th_search='Searchable', th_dept='On organization pages', th_an='Used in analysis', th_none='No evidence found', total='Total',
  h_lim='Limitations',
  lims=['Survey results describe respondents to each question, not the whole workforce.',
        'Treasury Board employment equity counts for the core public administration and for separate agencies cover different populations. They are shown separately.',
        'Suppressed values stay suppressed. This site does not reconstruct suppressed counts or derive headcounts from rounded percentages.',
        'A commitment in a plan or report is shown as a commitment, not as a result.',
        'Matching between the register and this repository uses publisher addresses, resource identifiers, file names and checksums. A match confirms that a copy exists here. It does not confirm that every row has been analysed.',
        'Only evidence specific to the Canadian federal public service is included. General labour market benchmarks are excluded.'],
  files='Data files used for this page', dl='Download the full register status (JSON)', copies='Copies of register entries downloaded for this site'),
 'fr': dict(
  title='Couverture des données et limites', lang='English', langhref='?lang=en', hl='en',
  intro=f'Cette page indique les types de données que contient chacune des {n(total,"fr")} pages d’organisme et ce que ce site conserve pour chaque entrée du registre public des sources. Elle est produite à partir des fichiers de données du site.',
  h_org='Sections de données des pages d’organisme',
  org_note='Il s’agit d’un inventaire des sections de ce site, et non d’un examen complet de ce que les éditeurs publient. L’absence d’une section peut tenir à la couverture d’un sondage, à la suppression de résultats, à des obligations de déclaration différentes ou à des données qui ne sont pas encore reliées à la page. Consultez les lacunes de l’organisme et la source originale. Les chiffres d’un organisme ne sont jamais utilisés pour un autre.',
  th_section='Section', th_pages='Pages d’organisme comportant la section', th_share='Proportion des pages',
  h_each='Sections présentes pour chaque organisme', each_sum=f'Afficher les {n(total,"fr")} organismes', th_org='Organisme', th_has='Sections de données présentes', th_lacks='Sections de données absentes', none='Aucune',
  h_reg='Registre public des sources', reg_note=f'Le registre compte {n(status["entries"],"fr")} publications et jeux de données consignés le {register["asOf"]}. Chaque entrée a été vérifiée dans ce dépôt le {status["asOf"]}.',
  defs=[('Vérifiée','La copie sur ce site correspond à l’original selon la somme de contrôle SHA-256, la somme consignée au téléchargement, le manifeste des très gros fichiers de sondage divisés en parties, la comparaison indépendante à une copie originale dans Drive (octets ou texte décodé), ou le nombre exact d’octets lorsqu’un seul fichier du site a la taille consignée au registre. Le fichier d’état précise la méthode pour chaque entrée. Une concordance de taille ne prouve pas l’identité des octets.'),
        ('Hébergée','Au moins une copie correspondante est conservée dans ce dépôt. Cela ne garantit pas la couverture de toutes les éditions, de tous les formats ou des deux langues.'),
        ('Téléchargeable','Une copie hébergée est liée à partir d’une page ou d’un catalogue de données du site.'),
        ('Consultable','La source figure dans le catalogue de l’assistant de données.'),
        ('Sur les pages d’organisme','La source ou sa copie est citée sur au moins une page d’organisme.'),
        ('Utilisée dans les analyses','La source ou sa copie est lue par une comparaison ou une analyse du site.'),
        ('Exclue','Non approuvée pour ce site, hors du champ de la fonction publique fédérale, introuvable chez l’éditeur ou bloquée.'),
        ('Aucune trace','Dans le champ, mais aucune copie, citation ou utilisation n’a été trouvée dans ce dépôt. Cela ne signifie pas que la source n’existe pas.')],
  th_family='Famille de sources', th_entries='Entrées', th_excl='Exclues', th_incl='Dans le champ', th_ver='Vérifiées', th_host='Hébergées', th_dl='Téléchargeables', th_search='Consultables', th_dept='Sur les pages d’organisme', th_an='Utilisées dans les analyses', th_none='Aucune trace', total='Total',
  h_lim='Limites',
  lims=['Les résultats de sondage décrivent les répondants à chaque question, et non l’ensemble de l’effectif.',
        'Les nombres du Conseil du Trésor sur l’équité en matière d’emploi pour l’administration publique centrale et pour les organismes distincts visent des populations différentes. Ils sont présentés séparément.',
        'Les valeurs supprimées restent supprimées. Ce site ne reconstitue pas les nombres supprimés et ne calcule pas d’effectifs à partir de pourcentages arrondis.',
        'Un engagement figurant dans un plan ou un rapport est présenté comme un engagement, et non comme un résultat.',
        'Le rapprochement entre le registre et ce dépôt repose sur les adresses des éditeurs, les identifiants de ressources, les noms de fichiers et les sommes de contrôle. Une correspondance confirme qu’une copie existe ici. Elle ne confirme pas que chaque ligne a été analysée.',
        'Seules les données propres à la fonction publique fédérale du Canada sont incluses. Les repères généraux du marché du travail sont exclus.'],
  files='Fichiers de données utilisés pour cette page', dl='Télécharger l’état complet du registre (JSON)', copies='Copies des entrées du registre téléchargées pour ce site'),
}


GAP_TEXT = {
  "en": {
    "title": "What is missing, and why?",
    "intro": "A gap on this site is a reason to check, not proof that data do not exist or that employees face no barriers.",
    "terms": [
      [
        "Totals only",
        "A total is published, but a breakdown by the group or topic is not."
      ],
      [
        "Suppressed",
        "The publisher withheld a value. Do not treat it as zero or try to reconstruct it."
      ],
      [
        "Outside scope",
        "The source does not cover the organization or population you selected."
      ],
      [
        "Not yet confirmed",
        "The site has not established whether a matching published result exists. Check the source before drawing a conclusion."
      ]
    ],
    "action": "Need a missing breakdown?",
    "request": "Ask for aggregate data for the organization, group, measure and exact period. Ask for the population, denominator, source definitions and any suppression rules. Do not request individual records or include personal details.",
    "cat": "Find the original dataset",
    "org": "Find an organization and its evidence gaps",
    "filter": "Show organizations missing a section on this site",
    "all": "All organizations",
    "notice": "This filter identifies missing page sections, not unpublished publisher data.",
    "shown": "Organizations shown: "
  },
  "fr": {
    "title": "Quelles sont les lacunes et pourquoi?",
    "intro": "Une lacune sur ce site indique un point à vérifier. Elle ne prouve pas que les données n’existent pas ni que les employés ne rencontrent aucun obstacle.",
    "terms": [
      [
        "Totaux seulement",
        "Un total est publié, mais aucune ventilation selon le groupe ou le sujet n’est publiée."
      ],
      [
        "Valeur supprimée",
        "L’éditeur a retiré une valeur. Ne la traitez pas comme un zéro et ne tentez pas de la reconstituer."
      ],
      [
        "Hors du champ",
        "La source ne couvre pas l’organisme ou la population sélectionnée."
      ],
      [
        "Non confirmé",
        "Le site n’a pas établi si un résultat publié correspondant existe. Vérifiez la source avant de tirer une conclusion."
      ]
    ],
    "action": "Besoin d’une ventilation manquante?",
    "request": "Demandez des données agrégées pour l’organisme, le groupe, la mesure et la période exacte. Demandez la population, le dénominateur, les définitions de la source et les règles de suppression. Ne demandez pas de dossiers individuels et n’incluez pas de renseignements personnels.",
    "cat": "Trouver le jeu de données original",
    "org": "Trouver un organisme et ses lacunes",
    "filter": "Afficher les organismes dont une section est absente du site",
    "all": "Tous les organismes",
    "notice": "Ce filtre repère les sections absentes des pages, et non les données non publiées par les éditeurs.",
    "shown": "Organismes affichés : "
  }
}

def gap_intro(lang):
    g = GAP_TEXT[lang]
    return f'<h2 id="gap-help-{lang}">{e(g["title"])}</h2><p>{e(g["intro"])}</p><dl>' + ''.join(f'<dt>{e(a)}</dt><dd>{e(b)}</dd>' for a,b in g["terms"]) + f'</dl><h3>{e(g["action"])}</h3><p>{e(g["request"])}</p><p><a href="data-catalogue.html?lang={lang}">{e(g["cat"])}</a> · <a href="organizations.html?lang={lang}">{e(g["org"])}</a></p>'


def gap_filter(lang):
    g = GAP_TEXT[lang]
    options = ''.join(f'<option value="{e(sid)}">{e(label(sid, lang))}</option>' for sid in evidence)
    return f'<p><label for="cov-gap-{lang}">{e(g["filter"])}</label> <select id="cov-gap-{lang}" data-cov-filter><option value="">{e(g["all"])}</option>{options}</select></p><p>{e(g["notice"])}</p><p data-cov-count role="status" aria-live="polite"></p>'


def block(lang):
    t = T[lang]
    o = [f'<div lang="{lang}" data-cov-lang="{lang}"{" hidden" if lang == "fr" else ""}>',
         f'<h1>{e(t["title"])}</h1><p>{e(t["intro"])}</p>',
         gap_intro(lang),
         f'<h2 id="org-{lang}">{e(t["h_org"])}</h2><p>{e(t["org_note"])}</p>',
         f'<div class="cov-table" role="region" tabindex="0" aria-labelledby="org-{lang}"><table><thead><tr><th scope="col">{e(t["th_section"])}</th><th scope="col">{e(t["th_pages"])}</th><th scope="col">{e(t["th_share"])}</th></tr></thead><tbody>']
    for sid in evidence:
        pct = round(100 * counts[sid] / total)
        o.append(f'<tr><th scope="row">{e(label(sid, lang))}</th><td>{n(counts[sid], lang)} / {n(total, lang)}</td><td>{pct}{" %" if lang == "fr" else "%"}</td></tr>')
    o.append('</tbody></table></div>')
    o.append(f'<p class="cov-source">{e(t["files"])}: <a href="assets/department-pages.json">assets/department-pages.json</a>, <a href="data/department-page-template.json">data/department-page-template.json</a></p>')
    o.append(f'<h3 id="each-{lang}">{e(t["h_each"])}</h3>')
    o.append(gap_filter(lang))
    o.append(f'<details data-cov-details><summary>{e(t["each_sum"])}</summary><div class="cov-table" role="region" tabindex="0" aria-labelledby="each-{lang}"><table><thead><tr><th scope="col">{e(t["th_org"])}</th><th scope="col">{e(t["th_has"])}</th><th scope="col">{e(t["th_lacks"])}</th></tr></thead><tbody>')
    for org in sorted(orgs, key=lambda x: x[lang].lower()):
        has = [label(s, lang) for s in evidence if s in org['sections']]
        lacks = [label(s, lang) for s in evidence if s not in org['sections']]
        gap_ids = ' '.join(s for s in evidence if s not in org['sections'])
        o.append(f'<tr data-cov-gaps="{e(gap_ids)}"><th scope="row"><a href="{e(org["path"])}?lang={lang}">{e(org[lang])}</a></th><td>{e("; ".join(has) or t["none"])}</td><td>{e("; ".join(lacks) or t["none"])}</td></tr>')
    o.append('</tbody></table></div></details>')
    o.append(f'<h2 id="reg-{lang}">{e(t["h_reg"])}</h2><p>{e(t["reg_note"])}</p><dl>')
    for term, d in t['defs']:
        o.append(f'<dt>{e(term)}</dt><dd>{e(d)}</dd>')
    o.append('</dl>')
    cols = [('entries', 'th_entries'), ('excluded', 'th_excl'), ('included', 'th_incl'), ('verified', 'th_ver'), ('hosted', 'th_host'),
            ('downloadable', 'th_dl'), ('searchable', 'th_search'), ('departmental', 'th_dept'), ('analysis', 'th_an'), ('none', 'th_none')]
    o.append(f'<div class="cov-table" role="region" tabindex="0" aria-labelledby="reg-{lang}"><table><thead><tr><th scope="col">{e(t["th_family"])}</th>' + ''.join(f'<th scope="col">{e(t[h])}</th>' for _, h in cols) + '</tr></thead><tbody>')
    tot = Counter()
    for fam in sorted(by_family, key=lambda f: -by_family[f]['entries']):
        c = by_family[fam]
        tot.update(c)
        name = FAMILY.get(fam, (fam, fam))[0 if lang == 'en' else 1]
        o.append(f'<tr><th scope="row">{e(name)}</th>' + ''.join(f'<td>{n(c[k], lang)}</td>' for k, _ in cols) + '</tr>')
    o.append(f'</tbody><tfoot><tr><th scope="row">{e(t["total"])}</th>' + ''.join(f'<td>{n(tot[k], lang)}</td>' for k, _ in cols) + '</tr></tfoot></table></div>')
    o.append(f'<p class="cov-source"><a href="data/source-register-status.json" download>{e(t["dl"])}</a> · <a href="register-copies.html">{e(t["copies"])}</a> · <a href="{e(status["register"])}">{e(status["register"])}</a></p>')
    multi = [r for r in status['rows'] if r.get('snapshotCoverage')]
    if multi:
        heading = 'Report collections: verified archive copies' if lang == 'en' else 'Collections de rapports : copies d’archive vérifiées'
        o.append(f'<h3>{e(heading)}</h3><ul>')
        for r in multi:
            c = r['snapshotCoverage']
            label_text = f'{c["verifiedCopies"]} / {c["expected"]}' + (' copies verified' if lang == 'en' else ' copies vérifiées')
            sep = ': ' if lang == 'en' else ' : '
            o.append(f'<li>{e(r["id"])}{sep}{e(label_text)}. <a href="{e(r["source"])}">' + ('Publisher source' if lang == 'en' else 'Source de l’éditeur') + '</a></li>')
        o.append('</ul>')
    o.append(f'<h2 id="limits-{lang}">{e(t["h_lim"])}</h2><ul>' + ''.join(f'<li>{e(x)}</li>' for x in t['lims']) + '</ul></div>')
    return '\n'.join(o)


# The evidence quality review (formerly evidence-review.html) is kept as an editable fragment and placed after the coverage tables.
EVIDENCE = (ROOT / 'assets/evidence-review-section.inc').read_text(encoding='utf-8')

page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Data coverage and limitations | GC Equity</title>
<meta name="description" content="Which evidence each organization page contains and what this site holds for each source in the public source register.">
<style>body{{margin:0;font:1rem/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;color:#173848;background:#fff}}main{{max-width:72rem;margin:auto;padding:1rem}}.cov-table{{overflow:auto;max-width:100%;border:1px solid #c2d0d5;margin:.5rem 0}}table{{border-collapse:collapse;min-width:100%}}th,td{{padding:.45rem .6rem;border:1px solid #c2d0d5;text-align:start;vertical-align:top}}thead th{{background:#eef4f5}}tfoot th,tfoot td{{font-weight:700;background:#f6f9f9}}td{{font-variant-numeric:tabular-nums}}dt{{font-weight:700;margin-top:.5rem}}dd{{margin:0 0 .25rem 0}}.cov-source{{font-size:.92rem}}a{{color:#0b5c8c}}a:focus-visible,summary:focus-visible,.cov-table:focus-visible{{outline:3px solid #ba7900;outline-offset:2px}}summary{{cursor:pointer;padding:.4rem 0}}@media print{{details{{display:block}}.cov-table{{overflow:visible}}}}.cov-table tr[hidden]{{display:none!important}}select[data-cov-filter]{{font:inherit;max-width:100%;min-height:44px;color:inherit;background:var(--gw-card,Canvas);border:1px solid currentColor;padding:.3rem;box-sizing:border-box}}select[data-cov-filter]:focus-visible{{outline:3px solid currentColor;outline-offset:2px}}</style>
<link rel="stylesheet" href="./gc-shared-shell.css?v=20261130-recourse-2" data-gce-shared-shell="css"><script src="./gc-shared-shell.js?v=20261127-2" defer data-gce-shared-shell="js"></script><link rel="stylesheet" href="assets/aran-shell.css?v=20261216-polish1" data-gce-aran="aran-shell.css">
<link rel="stylesheet" href="assets/aran-design.css?v=20261216-brand1" data-gce-aran="aran-design.css">
<link rel="stylesheet" href="assets/aran-pages.css?v=20261216-polish2" data-gce-aran="aran-pages.css">
<link rel="stylesheet" href="gc-aran-reference-readers.css?v=20261216-1">
<script src="assets/aran-shell.js?v=20261216-brand1" defer data-gce-aran-shell="js"></script>
<style id="coverage-return-target">#main>.gce-return-to-start>a{{display:inline-flex;align-items:center;min-block-size:44px;padding-inline:.25rem}}</style>
<link rel="stylesheet" href="assets/evidence-review.css?v=ed7d860ee">
<script src="assets/evidence-review.js?v=20261213-fold" defer></script>
</head>
<body class="gce-aran gce-aran-pages gce-aran-reference-reader gce-aran-coverage"><main id="main">
<p><a id="lang-switch" href="?lang=fr" hreflang="fr" lang="fr">Français</a> · <a href="#evidence-review" data-en="Evidence quality review: 50 checks" data-fr="Examen de la qualité des données : 50 vérifications">Evidence quality review: 50 checks</a></p>
{block("en")}
{block("fr")}
{EVIDENCE}</main>
<script>
(function(){{var fr=new URLSearchParams(location.search).get('lang')==='fr'||(!new URLSearchParams(location.search).get('lang')&&(function(){{try{{return localStorage.getItem('gcEquityLang')==='fr'}}catch(e){{return false}}}})());
var s=document.getElementById('lang-switch');
function applyLang(){{document.documentElement.lang=fr?'fr':'en';document.title=fr?'Couverture des données et limites | Équité-GC':'Data coverage and limitations | GC Equity';
document.querySelectorAll('[data-cov-lang]').forEach(function(b){{b.hidden=b.getAttribute('data-cov-lang')!==(fr?'fr':'en')}});
s.textContent=fr?'English':'Français';s.href=fr?'?lang=en':'?lang=fr';s.hreflang=fr?'en':'fr';s.lang=fr?'en':'fr';}}
applyLang();
var selected=new URLSearchParams(location.search).get('gap')||'';
function applyGap(value,open){{var valid=[...document.querySelectorAll('[data-cov-filter] option')].some(function(o){{return o.value===value;}});selected=valid?value:'';
document.querySelectorAll('[data-cov-lang]').forEach(function(b){{var pick=b.querySelector('[data-cov-filter]'),rows=[...b.querySelectorAll('[data-cov-gaps]')],count=0;pick.value=selected;
rows.forEach(function(row){{row.hidden=!!selected&&!row.dataset.covGaps.split(' ').includes(selected);if(!row.hidden)count++;}});
b.querySelector('[data-cov-count]').textContent=(b.lang==='fr'?'Organismes affichés : ':'Organizations shown: ')+count;
if(open||selected)b.querySelector('[data-cov-details]').open=true;}});
var u=new URL(location.href);if(selected)u.searchParams.set('gap',selected);else u.searchParams.delete('gap');history.replaceState(history.state,'',u.href);
var other=new URL(u);other.searchParams.set('lang',fr?'en':'fr');s.href=other.href;
}}
document.querySelectorAll('[data-cov-filter]').forEach(function(pick){{pick.addEventListener('change',function(){{applyGap(pick.value,true);}});}});applyGap(selected,false);
// Switch in place so the evidence quality review keeps its selections and notes.
s.addEventListener('click',function(ev){{ev.preventDefault();fr=!fr;try{{localStorage.setItem('gcEquityLang',fr?'fr':'en')}}catch(e){{}}var cur=new URL(location.href);if(fr)cur.searchParams.set('lang','fr');else cur.searchParams.set('lang','en');history.replaceState(history.state,'',cur.href);applyLang();applyGap(selected,false);}});}})();
</script></body></html>
'''

if '--check' in sys.argv:
    if OUT.read_text(encoding='utf-8') != page:
        sys.exit('data-coverage.html is out of date: run scripts/build-data-coverage.py')
    print('DATA COVERAGE PAGE: current')
else:
    OUT.write_text(page, encoding='utf-8')
    print('DATA COVERAGE PAGE:', total, 'organizations,', len(evidence), 'evidence sections,', status['entries'], 'register entries')
