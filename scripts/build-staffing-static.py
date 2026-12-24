"""Write the static (no-script) tables on staffing.html from data/psc/psc-equity.json.

Visitors and search engines that do not run scripts saw only a loading message on staffing.html.
This script writes the published figures between the markers
<!-- static-staffing:start --> and <!-- static-staffing:end -->. staffing.js hides this block once the
interactive tables load and moves the applicant table back into its own section.

Values are copied from psc-equity.json as published, with two decimals for shares, like the existing
static applicant table. A value the file does not contain is shown as a dash; a count the Commission
suppressed ("x") is shown as suppressed. Nothing is inferred.

Usage: python scripts/build-staffing-static.py [--check]
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / 'staffing.html'
DATA = ROOT / 'data' / 'psc' / 'psc-equity.json'
START, END = '<!-- static-staffing:start -->', '<!-- static-staffing:end -->'
ORDER = ['w', 'v', 'i', 'd']
DASH = '–'


def esc(s):
    return html.escape(str(s), quote=True)


def bi(tag, en, fr, attrs=''):
    return f'<{tag}{attrs} data-en="{esc(en)}" data-fr="{esc(fr)}">{esc(en)}</{tag}>'


def has(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def pct(v):
    return f'{v:.2f}%' if has(v) else DASH


def table(label_en, label_fr, caption_en, caption_fr, head, rows):
    out = [f'<div class="cta-scroll table-scroll" role="region" tabindex="0" aria-label="{esc(label_en)} / {esc(label_fr)}"><table>',
           bi('caption', caption_en, caption_fr), '<thead><tr>']
    out += [bi('th', en, fr, ' scope="col"') for en, fr in head]
    out.append('</tr></thead><tbody>')
    for row in rows:
        cells = []
        for i, cell in enumerate(row):
            tag = 'th' if i == 0 else 'td'
            attrs = ' scope="row"' if i == 0 else ''
            if isinstance(cell, tuple):
                cells.append(bi(tag, cell[0], cell[1], attrs))
            else:
                cells.append(f'<{tag}{attrs}>{esc(cell)}</{tag}>')
        out.append('<tr>' + ''.join(cells) + '</tr>')
    out.append('</tbody></table></div>')
    return ''.join(out)


def build(D, applicant_details):
    G = D['groups']
    years = lambda *t: sorted({y for x in t for y in x})
    parts = [f'<div id="st-static">',
             bi('h2', 'Published figures (static tables)', 'Données publiées (tableaux statiques)', ' id="st-static-title"'),
             bi('p', 'These tables show the Public Service Commission figures without the interactive controls. '
                     'Shares are copied as published. A dash means the file has no figure. Suppressed counts are not zero.',
                'Ces tableaux présentent les données de la Commission de la fonction publique sans les commandes interactives. '
                'Les parts sont reprises telles que publiées. Un tiret indique que le fichier ne contient pas de donnée. '
                'Un nombre supprimé n’est pas un zéro.'),
             applicant_details]

    # Appointments by sex: share of each group's appointments reported for women and for men.
    head = [('Fiscal year', 'Exercice')]
    for k in ['v', 'i', 'd']:
        head += [(f'{G[k][0]}: women', f'{G[k][1]} : femmes'), (f'{G[k][0]}: men', f'{G[k][1]} : hommes')]
    rows = []
    for y in years(D['by_sex']):
        r = [y]
        for k in ['v', 'i', 'd']:
            v = D['by_sex'][y].get(k, {})
            r += [pct(v.get('women')), pct(v.get('men'))]
        rows.append(r)
    parts.append(table('Appointments by group and sex', 'Nominations selon le groupe et le sexe',
                       'How each group’s appointments were divided between women and men, by fiscal year. The two shares do not always sum to 100%; the source does not identify the remainder.',
                       'Répartition des nominations de chaque groupe entre les femmes et les hommes, selon l’exercice. Les deux parts ne totalisent pas toujours 100 %; la source ne précise pas le reste.',
                       head, rows))

    # Region: latest fiscal year.
    y = years(D['by_region'])[-1]
    last = ['Outside Canada', 'Unknown']
    regs = sorted(D['regions'], key=lambda r: (last.index(r) if r in last else -1, r))
    head = [('Region', 'Région')] + [(G[k][0], G[k][1]) for k in ORDER]
    rows = [[(r, D['regions'][r])] + [pct(D['by_region'][y].get(r, {}).get(k)) for k in ORDER] for r in regs]
    parts.append(table('Appointments by region', 'Nominations selon la région',
                       f'Each group’s share of appointments to the public service, by region, {y}',
                       f'Part de chaque groupe dans les nominations à la fonction publique, selon la région, {y}',
                       head, rows))

    # Students.
    S = D['students']
    head = [('Fiscal year', 'Exercice')]
    for k in ORDER:
        head += [(f'{G[k][0]}: student applicants', f'{G[k][1]} : étudiants postulants'),
                 (f'{G[k][0]}: students hired', f'{G[k][1]} : étudiants embauchés')]
    rows = []
    for yy in years(S['applicants'], S['hires']):
        r = [yy]
        for k in ORDER:
            r += [pct(S['applicants'].get(yy, {}).get(k)), pct(S['hires'].get(yy, {}).get(k))]
        rows.append(r)
    parts.append(table('Student applicants and hires', 'Étudiants postulants et embauchés',
                       'Each group’s share of student applicants and of students hired, by fiscal year',
                       'Part de chaque groupe parmi les étudiants postulants et les étudiants embauchés, selon l’exercice',
                       head, rows))

    # Public service total by self-identification (counts as published).
    tot = D['hiring']['Public Service - Total']['years']
    def count(v):
        if v == 'x':
            return ('Suppressed', 'Supprimé')
        return f'{v:,}' if has(v) else DASH
    head = [('Fiscal year', 'Exercice'),
            ('Self-identified as a member of an employment equity group', 'Auto-identifiés comme membres d’un groupe visé'),
            ('Did not self-identify', 'Non auto-identifiés'), ('Status', 'Statut')]
    rows = [[yy, '', '', ('Under source review', 'Source en cours de vérification')] if yy > '2022-2023' else [yy, count(tot[yy][0]), count(tot[yy][1]), ''] for yy in sorted(tot)]
    parts.append(table('Appointments by self-identification', 'Nominations selon l’auto-identification',
                       'Appointments in the public service, by employment equity self-identification (counts as published). Organization tables are in the interactive view and the source files. PSC supporting documentation states that employment equity data are unavailable after 2022-2023. Later file values conflict with that guidance and are not displayed or used in calculations.',
                       'Nominations dans la fonction publique, selon l’auto-identification aux fins de l’équité en matière d’emploi (nombres publiés). Les tableaux par organisation se trouvent dans la vue interactive et les fichiers sources. La documentation de la CFP indique que les données d’équité en emploi ne sont pas disponibles après 2022-2023. Les valeurs ultérieures du fichier contredisent cette indication et ne sont ni affichées ni utilisées dans les calculs.',
                       head, rows))
    parts.append(bi('p', f'Source: Public Service Commission of Canada, open data, files retrieved {D["retrieved"]}. Files: data/psc/psc-equity.json.',
                    f'Source : Commission de la fonction publique du Canada, données ouvertes, fichiers téléchargés le {D["retrieved"]}. Fichier : data/psc/psc-equity.json.',
                    ' class="note"'))
    parts.append('</div>')
    return '\n'.join(parts)


def main():
    check = '--check' in sys.argv
    text = PAGE.read_text(encoding='utf-8')
    D = json.loads(DATA.read_text(encoding='utf-8'))
    det_re = re.compile(r'<details id="static-staffing-table"(?: open)?>.*?</details>', re.S)
    m = det_re.search(text)
    if not m:
        sys.exit('staffing.html: static applicant table not found')
    details = m.group(0)
    if START in text:
        block = text[text.index(START):text.index(END) + len(END)]
        new = START + '\n' + build(D, details) + '\n' + END
        out = text.replace(block, new)
    else:
        out = text.replace(details, '', 1)
        anchor = re.search(r'<noscript>.*?</noscript>\n', out, re.S)
        if not anchor:
            sys.exit('staffing.html: noscript anchor not found')
        new = START + '\n' + build(D, details) + '\n' + END + '\n'
        out = out[:anchor.end()] + new + out[anchor.end():]
    if check:
        if out != text:
            sys.exit('staffing.html static tables are out of date: run python scripts/build-staffing-static.py')
        print('staffing.html static tables are current')
        return
    PAGE.write_text(out, encoding='utf-8')
    print('staffing.html static tables written')


if __name__ == '__main__':
    main()
