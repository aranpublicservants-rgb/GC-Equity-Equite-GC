"""Shared HTML helpers for the group data hubs (Pride and racialized employees).

Every visible string is bilingual: English in .en elements and French in .fr elements, like the
women's hub. Numbers are formatted for each language here so the page reads correctly without
JavaScript.
"""
import csv
import html
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
NB = ' '


def esc(s):
    return html.escape(str(s), quote=True)


def S(en, fr, cls=''):
    c = f' {cls}' if cls else ''
    return f'<span class="en{c}" lang="en-CA">{en}</span><span class="fr{c}" lang="fr-CA">{fr}</span>'


def P(en, fr, cls=''):
    c = f' {cls}' if cls else ''
    return f'<p class="en{c}" lang="en-CA">{en}</p><p class="fr{c}" lang="fr-CA">{fr}</p>'


def UL(items_en, items_fr, cls=''):
    c = f' {cls}' if cls else ''
    return (f'<ul class="en{c}" lang="en-CA">' + ''.join(f'<li>{x}</li>' for x in items_en) + '</ul>'
            + f'<ul class="fr{c}" lang="fr-CA">' + ''.join(f'<li>{x}</li>' for x in items_fr) + '</ul>')


def OL(items_en, items_fr, cls=''):
    c = f' {cls}' if cls else ''
    return (f'<ol class="en{c}" lang="en-CA">' + ''.join(f'<li>{x}</li>' for x in items_en) + '</ol>'
            + f'<ol class="fr{c}" lang="fr-CA">' + ''.join(f'<li>{x}</li>' for x in items_fr) + '</ol>')


def dec(v, d, lang):
    s = f'{abs(v):.{d}f}'
    if lang == 'fr':
        s = s.replace('.', ',')
    neg = v < 0 and float(f'{abs(v):.{d}f}') != 0
    return ('−' if neg else '') + s


def pe(v, d=0):
    return dec(v, d, 'en') + '%'


def pf(v, d=0):
    return dec(v, d, 'fr') + NB + '%'


def ne(n):
    return f'{int(round(n)):,}'


def nf(n):
    return f'{int(round(n)):,}'.replace(',', NB)


def pts(v, d=0):
    """Signed difference in points, both languages."""
    sign = '+' if v > 0 else ''
    return sign + dec(v, d, 'en'), sign + dec(v, d, 'fr')


def pct_span(v, d=0):
    if v is None:
        return S('Not published', 'Non publié')
    return S(pe(v, d), pf(v, d))


def num_span(n):
    if n is None:
        return S('Not published', 'Non publié')
    return S(ne(n), nf(n))


def bar(v, s):
    if v is None or not s:
        return ''
    w = max(0, min(100, v))
    return f'<span class="bar" aria-hidden="true"><span class="fill s{s}" style="width:{w:.1f}%"></span></span>'


def td_pct(v, s=None, d=0, n=None):
    if v is None:
        return '<td class="num np" data-sort="">' + S('Not published', 'Non publié') + '</td>'
    extra = (f'<span class="calc"> n={ne(n)}</span>' if n else '')
    if n:
        extra = '<span class="calc">' + S(f' n={ne(n)}', f' n={nf(n)}') + '</span>'
    return f'<td class="num" data-sort="{v}">' + pct_span(v, d) + bar(v, s) + extra + '</td>'


def td_num(n):
    if n is None:
        return '<td class="num np" data-sort="">' + S('Not published', 'Non publié') + '</td>'
    return f'<td class="num" data-sort="{n}">' + num_span(n) + '</td>'


def td_pts(v, d=1, flag_below=False):
    if v is None:
        return '<td class="num np" data-sort="">' + S('Not available', 'Non disponible') + '</td>'
    e, f = pts(v, d)
    fl = (' ' + S('Below', 'Inférieure', 'flag')) if (flag_below and v < 0) else ''
    return f'<td class="num" data-sort="{v}">' + S(e, f) + fl + '</td>'


def td_text(en, fr, sort=None):
    ds = f' data-sort="{esc(sort)}"' if sort is not None else ''
    return f'<td{ds}>' + S(en, fr) + '</td>'


def th_row(en, fr, extra='', sort=None):
    ds = f' data-sort="{esc(sort)}"' if sort is not None else ''
    return f'<th scope="row"{ds}>' + S(en, fr) + extra + '</th>'


def dir_note(d):
    if d == 'lower':
        return ' <span class="dir">' + S('(lower is better)', '(un résultat plus bas est préférable)') + '</span>'
    if d == 'neutral':
        return ' <span class="dir">' + S('(share who selected this answer)', '(part ayant choisi cette réponse)') + '</span>'
    return ''


def compare(a, b, d):
    """Bilingual text comparing a with b, in the direction that is better for the measure."""
    if a is None or b is None:
        return S('Not available', 'Non disponible')
    diff = round(a - b, 1)
    if abs(diff) < 0.05:
        return S('Same', 'Identique')
    dd = 0 if float(diff).is_integer() else 1
    me, mf = dec(abs(diff), dd, 'en'), dec(abs(diff), dd, 'fr')
    unit = 'point' if abs(diff) == 1 else 'points'
    if d == 'neutral':
        return (S(f'{me} {unit} higher', f'Plus élevé de {mf} {unit}') if diff > 0 else S(f'{me} {unit} lower', f'Moins élevé de {mf} {unit}'))
    better = diff > 0 if d == 'higher' else diff < 0
    if better:
        return '<span class="fav">' + S(f'{me} {unit} more favourable', f'Plus favorable de {mf} {unit}') + '</span>'
    return '<span class="unfav">' + S(f'{me} {unit} less favourable', f'Moins favorable de {mf} {unit}') + '</span>'


class Tables:
    """Numbers tables on a page and writes the matching CSV files."""

    def __init__(self, hub_dir):
        self.n = 0
        self.hub_dir = hub_dir

    def table(self, cap_en, cap_fr, cols, rows, wide=False, sortable=False, tid=None, note=None, csv_name=None, csv_rows=None, csv_header=None):
        self.n += 1
        tid = tid or f't{self.n}'
        h = [f'<div class="tblwrap" role="region" tabindex="0" aria-labelledby="{tid}-cap">',
             f'<table id="{tid}" class="data{" wide" if wide else ""}"{" data-sortable=\"true\"" if sortable else ""}>',
             f'<caption id="{tid}-cap">' + S(cap_en, cap_fr) + '</caption><thead><tr>']
        for c in cols:
            en, fr = c[0], c[1]
            sw = c[2] if len(c) > 2 else None
            cls = c[3] if len(c) > 3 else ''
            inner = (f'<span class="sw s{sw}" aria-hidden="true"></span>' if sw else '') + S(en, fr)
            if sortable and cls != 'nosort':
                inner = '<button type="button" class="sortbtn">' + inner + '<span class="sorticon" aria-hidden="true"></span></button>'
            h.append(f'<th scope="col"{" class=\"cmp\"" if cls == "cmp" else ""}>' + inner + '</th>')
        h.append('</tr></thead><tbody>\n' + '\n'.join(rows) + '\n</tbody></table></div>')
        if note:
            h.append(P(note[0], note[1], 'tnote'))
        if csv_name:
            self.write_csv(csv_name, csv_header, csv_rows)
            h.append('<p class="dl"><a href="data/csv/' + csv_name + '" download>' + S('Download this table (CSV)', 'Télécharger ce tableau (CSV)') + '</a></p>')
        return ''.join(h)

    def write_csv(self, name, header, rows):
        p = self.hub_dir / 'data' / 'csv' / name
        p.parent.mkdir(parents=True, exist_ok=True)
        with open(p, 'w', encoding='utf-8-sig', newline='') as f:
            w = csv.writer(f)
            w.writerow(header)
            for r in rows:
                w.writerow(['' if v is None else v for v in r])


def srcline(sid, en, fr):
    return f'<p class="srcline">' + S('Source: ', 'Source : ') + f'<a href="#{sid}">' + S(en, fr) + '</a></p>'


def totop():
    return '<p class="totop"><a href="#top">' + S('Back to top', 'Haut de la page') + '</a></p>'


def section(sid, h_en, h_fr, body, lede=None):
    out = f'<section id="{sid}" aria-labelledby="{sid}-h"><h2 id="{sid}-h">' + S(h_en, h_fr) + '</h2>'
    if lede:
        out += P(lede[0], lede[1], 'lede')
    return out + body + totop() + '</section>\n'


def h3(hid, en, fr):
    return f'<h3 id="{hid}">' + S(en, fr) + '</h3>'


def details(sum_en, sum_fr, body):
    return '<details class="more"><summary>' + S(sum_en, sum_fr) + '</summary>' + body + '</details>'


def line_chart(cid, series, years, ymin, ymax, step, title, desc, legend):
    """Accessible SVG line chart. series: list of (cls, kind, {year: value}, label_en, label_fr)."""
    def svg(lang):
        W, H, x0, x1, y0, y1 = 640, 320, 56, 520, 24, 276
        def X(i): return x0 + (x1 - x0) * i / (len(years) - 1)
        def Y(v): return y1 - (y1 - y0) * (v - ymin) / (ymax - ymin)
        t = title[0] if lang == 'en' else title[1]
        dsc = desc[0] if lang == 'en' else desc[1]
        out = [f'<svg class="chart" viewBox="0 0 {W} {H}" role="img" aria-labelledby="{cid}-{lang}-t {cid}-{lang}-d" focusable="false"><title id="{cid}-{lang}-t">{esc(t)}</title><desc id="{cid}-{lang}-d">{esc(dsc)}</desc>']
        v = ymin
        while v <= ymax + 1e-9:
            lab = (pe(v) if lang == 'en' else pf(v))
            out.append(f'<line class="grid" x1="{x0}" x2="{x1}" y1="{Y(v):.1f}" y2="{Y(v):.1f}"/><text class="tick" x="48" y="{Y(v) + 4:.1f}" text-anchor="end">{esc(lab)}</text>')
            v += step
        for i, y in enumerate(years):
            out.append(f'<text class="tick" x="{X(i):.1f}" y="296" text-anchor="middle">{y}</text>')
        for cls, kind, data, len_, lfr in series:
            pts_ = [(i, data[y]) for i, y in enumerate(years) if data.get(y) is not None]
            out.append(f'<polyline class="ln {cls}" points="' + ' '.join(f'{X(i):.1f},{Y(v):.1f}' for i, v in pts_) + '"/>')
            lab = len_ if lang == 'en' else lfr
            for i, v in pts_:
                val = pe(v, 1) if lang == 'en' else pf(v, 1)
                if kind == 'dot':
                    out.append(f'<circle class="mk {cls}" cx="{X(i):.1f}" cy="{Y(v):.1f}" r="4.5"><title>{esc(lab)} {years[i]}: {esc(val)}</title></circle>')
                else:
                    out.append(f'<rect class="mk {cls}" x="{X(i) - 4.5:.1f}" y="{Y(v) - 4.5:.1f}" width="9" height="9"><title>{esc(lab)} {years[i]}: {esc(val)}</title></rect>')
        out.append('</svg>')
        return ''.join(out)
    leg = lambda lang: '<ul class="legend" aria-hidden="true">' + ''.join(f'<li><span class="key {c} {k}"></span>{esc(e if lang == "en" else f)}</li>' for c, k, e, f in legend) + '</ul>'
    return f'<figure class="chartfig"><div class="en" lang="en-CA">{leg("en")}{svg("en")}</div><div class="fr" lang="fr-CA">{leg("fr")}{svg("fr")}</div></figure>'


def source_article(sid, title_en, url_en, title_fr, url_fr, rows):
    """rows: list of (label_en, label_fr, value_en, value_fr)."""
    out = [f'<article class="src" id="{sid}"><h3>' + S(f'<a href="{esc(url_en)}">{title_en}</a>', f'<a href="{esc(url_fr)}">{title_fr}</a>') + '</h3><dl>']
    for le, lf, ve, vf in rows:
        out.append('<dt>' + S(le, lf) + '</dt><dd>' + S(ve, vf) + '</dd>')
    out.append('</dl></article>')
    return ''.join(out)


def src(sid, title_en, url_en, title_fr, url_fr, publisher, period, population, used):
    return source_article(sid, title_en, url_en, title_fr, url_fr, [
        ('Publisher', 'Éditeur', publisher[0], publisher[1]),
        ('Period', 'Période', period[0], period[1]),
        ('Population', 'Population', population[0], population[1]),
        ('Used for', 'Utilisation', used[0], used[1]),
    ])


def page_shell(cfg, main_html):
    """Head, header and footer shared by both hubs."""
    t_en, t_fr = cfg['title']['en'], cfg['title']['fr']
    hub = cfg['dir']
    canon = f'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/{hub}/'
    head = f'''<!DOCTYPE html>
<html lang="en-CA" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>{esc(t_en)}</title>
<meta name="description" content="{esc(cfg['description'])}">
<link rel="canonical" href="{canon}">
<link rel="alternate" hreflang="en-CA" href="{canon}">
<link rel="alternate" hreflang="fr-CA" href="{canon}?lang=fr">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/site.css">
<link rel="stylesheet" href="assets/hub.css">
<script src="assets/early.js"></script>
<link rel="stylesheet" href="../gc-workspace.css?v=20261116-2">
<link rel="stylesheet" href="../gc-shared-shell.css?v=20261130-recourse-2" data-gce-shared-shell="css"><script src="../gc-shared-shell.js?v=20261127-2" defer data-gce-shared-shell="js"></script>
<script type="application/json" id="hub-config">{json.dumps(cfg['js'], ensure_ascii=False)}</script>
</head>
<body id="top">
<a class="skip" href="#main">{S('Skip to main content', 'Passer au contenu principal')}</a>
<p id="live" class="sr-only" aria-live="polite"></p>
<header>
<div class="mast"><div class="mast-in">
<p class="name">{S(cfg['mast']['en'], cfg['mast']['fr'])}</p>
<p class="status">{S('Independent resource using published federal data', 'Ressource indépendante utilisant des données fédérales publiées')}</p>
</div></div>
<div class="bar-ctrl"><div class="ctrlgrp" role="group" aria-labelledby="lbl-lang"><span class="lbl" id="lbl-lang"><span lang="en-CA">Language</span> / <span lang="fr-CA">Langue</span></span><button type="button" class="btn" data-lang-btn="en" aria-pressed="true" lang="en-CA">English</button><button type="button" class="btn" data-lang-btn="fr" aria-pressed="false" lang="fr-CA">Français</button></div></div>
<details class="settings js-only"><summary>{S('Display options', 'Options d’affichage')}</summary>
<div class="ctrlwrap"><div class="ctrlgrp" role="group" aria-labelledby="lbl-theme"><span class="lbl" id="lbl-theme">{S('Colours', 'Couleurs')}</span><button type="button" class="btn" data-theme-btn="light" aria-pressed="true">{S('Light', 'Clair')}</button><button type="button" class="btn" data-theme-btn="dark" aria-pressed="false">{S('Dark', 'Sombre')}</button><button type="button" class="btn" data-theme-btn="contrast" aria-pressed="false">{S('High contrast', 'Contraste élevé')}</button></div><div class="ctrlgrp" role="group" aria-labelledby="lbl-size"><span class="lbl" id="lbl-size">{S('Text size', 'Taille du texte')}</span><button type="button" class="btn" data-size-btn="0" aria-pressed="true">{S('Default', 'Par défaut')}</button><button type="button" class="btn" data-size-btn="1" aria-pressed="false">{S('Larger', 'Plus grand')}</button><button type="button" class="btn" data-size-btn="2" aria-pressed="false">{S('Large', 'Grand')}</button><button type="button" class="btn" data-size-btn="3" aria-pressed="false">{S('Largest', 'Très grand')}</button></div><div class="ctrlgrp" role="group" aria-labelledby="lbl-read"><span class="lbl" id="lbl-read">{S('Reading', 'Lecture')}</span><button type="button" class="btn" data-toggle="easy" aria-pressed="false">{S('More spacing', 'Plus d’espacement')}</button><button type="button" class="btn" data-toggle="altfont" aria-pressed="false">{S('Wider letters', 'Lettres plus larges')}</button></div></div>
</details>
</header>
<noscript><p class="nojs">{S('JavaScript is off. Both language versions are shown, and the interactive tools are not available. Every table can still be read and downloaded.', 'JavaScript est désactivé. Les deux versions linguistiques sont affichées et les outils interactifs ne sont pas offerts. Tous les tableaux peuvent tout de même être consultés et téléchargés.')}</p></noscript>
<main id="main" tabindex="-1">
'''
    foot = f'''</main>
<footer><div class="in">
{P('<strong>Independent resource.</strong> This site uses published Government of Canada data. It is not an official Government of Canada website, dashboard, finding or determination.', '<strong>Ressource indépendante.</strong> Ce site utilise des données publiées du gouvernement du Canada. Ce n’est pas un site Web, un tableau de bord, une conclusion ni une décision officiels du gouvernement du Canada.')}
{P('An independent research resource created by <a href="https://aranpublicservants-rgb.github.io/aran-raar/">ARAN</a>. This is not an official Government of Canada website.', 'Une ressource de recherche indépendante créée par le <a href="https://aranpublicservants-rgb.github.io/aran-raar/">RAAR</a>. Il ne s’agit pas d’un site officiel du gouvernement du Canada.')}
{P('Government of Canada data are used under the <a href="https://open.canada.ca/en/open-government-licence-canada">Open Government Licence – Canada</a>. This page is part of <a href="https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/">GC Equity</a>, which has data for every department and equity group.', 'Les données du gouvernement du Canada sont utilisées en vertu de la <a href="https://ouvert.canada.ca/fr/licence-du-gouvernement-ouvert-canada">Licence du gouvernement ouvert – Canada</a>. Cette page fait partie d’<a href="https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/?lang=fr">Équité GC</a>, qui présente des données pour chaque ministère et chaque groupe visé par l’équité.')}
{P(f'Date modified: {cfg["modified"]}. <a href="https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/tree/main/{hub}">Source files on GitHub</a>.', f'Date de modification : {cfg["modified"]}. <a href="https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/tree/main/{hub}">Fichiers sources sur GitHub</a>.')}
{totop()}
</div></footer>
<script src="assets/gc-ai.js"></script>
<script src="assets/hub.js"></script>
<script src="../gc-workspace.js?v=20261130-2"></script>
</body>
</html>
'''
    # Keep the evidence-to-action section in both generated hubs.
    action_html = "<section id=\"evidence-actions\" aria-labelledby=\"evidence-actions-h\"><h2 id=\"evidence-actions-h\"><span class=\"en\" lang=\"en-CA\">Turn evidence into action</span><span class=\"fr\" lang=\"fr-CA\">Passer des données à l’action</span></h2><ul class=\"en\" lang=\"en-CA\"><li><strong>Review workplace experiences.</strong> Use the published survey results to identify questions about harassment, discrimination, psychological safety and reporting. Compare the same question and respondent population. <a href=\"../barrier-comparisons/?lang=en\">Compare workplace barriers</a>.</li><li><strong>Review staffing barriers.</strong> Examine how job requirements, screening, assessments and access to acting opportunities may affect outcomes. A survey result is not an individual finding. <a href=\"../systemic-change/hr-process-toolkit/?lang=en#stages\">Review hiring stages</a>.</li><li><strong>Review commitments and results.</strong> Compare published commitments with reported actions and outcomes. Ask who is responsible, when follow-up is due and what will measure progress. <a href=\"../systemic-change/commitments-tracker/?lang=en\">Open the accountability tracker</a>.</li><li><strong>Find workplace support.</strong> For an individual concern, use the separate recourse guide. Do not enter personal case details into a public data or analysis tool. <a href=\"../recourse/?lang=en\">Explore recourse options</a>.</li><li><strong>Request missing evidence.</strong> Use published data gaps to identify a specific aggregate table to request, with period, definitions, population and suppression rules. Do not request identifying information. <a href=\"#gaps\">See data gaps</a>.</li></ul><ul class=\"fr\" lang=\"fr-CA\"><li><strong>Examiner l’expérience au travail.</strong> Utilisez les résultats publiés des sondages pour repérer les questions de harcèlement, de discrimination, de sécurité psychologique et de signalement. Comparez la même question et la même population de répondants. <a href=\"../barrier-comparisons/?lang=fr\">Comparer les obstacles au travail</a>.</li><li><strong>Examiner les obstacles à la dotation.</strong> Examinez comment les exigences des postes, la présélection, les évaluations et l’accès aux affectations intérimaires peuvent influer sur les résultats. Un résultat de sondage ne constitue pas une conclusion individuelle. <a href=\"../systemic-change/hr-process-toolkit/?lang=fr#stages\">Examiner les étapes d’embauche</a>.</li><li><strong>Examiner les engagements et les résultats.</strong> Comparez les engagements publiés avec les mesures et les résultats déclarés. Demandez qui est responsable, quand le suivi est prévu et comment les progrès seront mesurés. <a href=\"../systemic-change/commitments-tracker/?lang=fr\">Ouvrir le suivi de la responsabilisation</a>.</li><li><strong>Trouver du soutien au travail.</strong> Pour un problème individuel, consultez le guide distinct sur les recours. Ne saisissez pas de renseignements personnels concernant un dossier dans un outil public de données ou d’analyse. <a href=\"../recourse/fr/?lang=fr\">Explorer les options de recours</a>.</li><li><strong>Demander les données manquantes.</strong> Utilisez les lacunes dans les données publiées pour définir un tableau agrégé précis à demander, avec la période, les définitions, la population et les règles de suppression. Ne demandez pas de renseignements permettant d’identifier une personne. <a href=\"#gaps\">Voir les lacunes dans les données</a>.</li></ul></section>\n"
    action_nav = "<li><a href=\"#evidence-actions\"><span class=\"en\" lang=\"en-CA\">Turn evidence into action</span><span class=\"fr\" lang=\"fr-CA\">Passer des données à l’action</span></a></li>"
    main_html = main_html.replace('<section id="gaps" aria-labelledby="gaps-h">', action_html + '<section id="gaps" aria-labelledby="gaps-h">', 1)
    main_html = main_html.replace('<li><a href="#gaps">', action_nav + '<li><a href="#gaps">', 1)
    return head + main_html + foot


def hero(eyebrow, h1, lead, badge, first_link):
    return ('<div class="hero"><p class="eyebrow">' + S(*eyebrow) + '</p><h1>' + S(*h1) + '</h1>'
            + P(lead[0], lead[1], 'lead') + '<p class="badge">' + S(*badge) + '</p>'
            + '<div class="independent"><p><strong>' + S('Independent resource', 'Ressource indépendante') + '</strong></p>'
            + P('This site uses published Government of Canada data. It is not an official Government of Canada website. Use the linked sources as the official record. A difference between groups shows where to look further; it does not prove discrimination or show its cause.',
                'Ce site utilise des données publiées du gouvernement du Canada. Ce n’est pas un site Web officiel du gouvernement du Canada. Les sources indiquées en lien constituent le document officiel. Un écart entre des groupes indique où regarder de plus près; il ne prouve pas qu’il y a discrimination et n’en indique pas la cause.')
            + '</div><div class="actions"><a class="primary" href="#findings">' + S(*first_link) + '</a></div></div>\n')


def toc(items):
    return ('<nav class="toc" aria-labelledby="toc-h"><h2 id="toc-h">' + S('On this page', 'Sur cette page') + '</h2><ol>'
            + ''.join(f'<li><a href="#{a}">' + S(e, f) + '</a></li>' for a, e, f in items) + '</ol></nav>\n')


def tool_select(sid, label, placeholder):
    return (f'<label for="{sid}">' + S(*label) + f'</label><select id="{sid}">'
            + (f'<option value="" data-en="{esc(placeholder[0])}" data-fr="{esc(placeholder[1])}">{esc(placeholder[0])}</option>' if placeholder else '') + '</select>')
