#!/usr/bin/env python3
"""Wave 13 part C: accessibility evidence on department pages.

* Office of the Auditor General, Accessibility in the Public Service (2026,
  GC-0461). The audit covered 7 organizations. Each organization's page shows
  only the figures the report gives for that organization (Exhibits 1 to 4 and
  the supervisor survey table in About the Audit), in its workplace
  accommodation section. Figures for all 7 organizations are offered as CSV
  downloads of each exhibit; audit-wide totals are not shown as any one
  organization's result.
* Treasury Board of Canada Secretariat Accessibility Plan 2022 to 2025
  (GC-0462), Appendix B (built environment action plan for 90 Elgin), in the
  TBS page's accessibility plan section.

GC-0463 (Better Accommodation Project) stays held: see
data/source-page-holds.json.

Data, captions and quoted notes are in data/accessibility-evidence/manifest.json.
Every value is copied as published; nothing is computed.

--check verifies, without writing:
  * the stored originals match the recorded size and SHA-256;
  * English and French CSVs have the same shape;
  * every number in every CSV cell appears in that language's source text;
  * every quoted note appears in that language's source text;
  * no em or en dash appears in rendered visitor text;
  * each page already contains exactly the rendered blocks.

Usage: python3 scripts/build-accessibility-evidence.py [--check]
"""
import csv
import gzip
import hashlib
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / 'data/accessibility-evidence/manifest.json'
MARK = 'access-evidence'
SECTIONS = {'oag': {'en': 'accommodation', 'fr': 'mesures-adaptation'},
            'tbs-plan': {'en': 'accessibility-plan', 'fr': 'plan-accessibilite'}}
NUM = re.compile(r'\d+(?:[.,]\d+)?')
DASHES = re.compile('[\u2013\u2014]')
JOIN = re.compile(r'(?<=\d)[\u00a0\u202f ](?=\d{3}\b)')
W = {
    'en': {
        'oag_title': 'Auditor General audit of accessibility in the public service (2026)',
        'oag_intro': lambda org: (f'The Office of the Auditor General of Canada audited accessibility in 7 federal organizations, including {org}. '
                                  'The report looks at the representation and promotion of employees with disabilities, workplace accommodation requests '
                                  f'and a survey of supervisors. The table shows the figures the report gives for {org}.'),
        'oag_caption': lambda org: f'{org}: figures in the audit report',
        'all7': 'Figures for all 7 audited organizations, by exhibit (CSV):',
        'tbs_title': 'Built environment action plan for 90 Elgin',
        'tbs_intro': ('Appendix B of the Secretariat’s Accessibility Plan 2022 to 2025 lists accessibility barriers found in a review of the 90 Elgin building, '
                      'with the action proposed, who is responsible, the term and the timeline for each.'),
        'notes_lead': 'Notes are quoted from the publication; dates it writes with a dash are shown with a hyphen. A note that starts with “GC Equity note” explains how this site shows a value.',
        'site': 'GC Equity note:',
        'source': 'Source', 'page': 'Publisher page', 'orig': 'Stored copy of the original',
        'csv': 'Download this table', 'csv_en': 'CSV (English)', 'csv_fr': 'CSV (French)',
        'en': 'English', 'fr': 'French',
    },
    'fr': {
        'oag_title': 'Audit du Bureau du vérificateur général sur l’accessibilité dans la fonction publique (2026)',
        'oag_intro': lambda org: (f'Le Bureau du vérificateur général du Canada a audité l’accessibilité dans 7 organisations fédérales, dont {org}. '
                                  'Le rapport porte sur la représentation et la promotion des employés en situation de handicap, les demandes de mesures '
                                  f'd’adaptation et une enquête auprès des superviseures et superviseurs. Le tableau présente les données du rapport pour {org}.'),
        'oag_caption': lambda org: f'{org} : données du rapport d’audit',
        'all7': 'Données des 7 organisations auditées, par pièce (CSV) :',
        'tbs_title': 'Plan d’action pour l’environnement bâti au 90, rue Elgin',
        'tbs_intro': ('L’annexe B du Plan sur l’accessibilité du Secrétariat pour 2022 à 2025 énumère les obstacles à l’accessibilité relevés lors de l’examen '
                      'de l’édifice du 90, rue Elgin, avec la mesure proposée, la partie responsable, la durée et l’échéancier de chacun.'),
        'notes_lead': 'Les notes sont citées de la publication; les tirets des dates sont présentés comme des traits d’union. Une note qui commence par « Note d’Équité GC » explique comment ce site présente une valeur.',
        'site': 'Note d’Équité GC :',
        'source': 'Source', 'page': 'Page de l’éditeur', 'orig': 'Copie conservée de l’original',
        'csv': 'Télécharger ce tableau', 'csv_en': 'CSV (anglais)', 'csv_fr': 'CSV (français)',
        'en': 'anglais', 'fr': 'français',
    },
}


def e(s):
    return html.escape(s, quote=True)


def shown(s):
    """Visitor text: dashes and non-breaking hyphens as plain hyphens."""
    return re.sub('[\u2011\u2013\u2014]', '-', s)


def colon(lang):
    return ' :' if lang == 'fr' else ':'


def read_csv(rel):
    with open(ROOT / rel, encoding='utf-8', newline='') as f:
        return list(csv.reader(f))


def table_html(rows, caption):
    head, body = rows[0], rows[1:]
    out = [f'<div class="table-scroll" tabindex="0" role="region" aria-label="{e(caption)}"><table><caption>{e(caption)}</caption><thead><tr>']
    out += [f'<th scope="col">{e(h)}</th>' for h in head]
    out.append('</tr></thead><tbody>')
    for r in body:
        out.append('<tr><th scope="row">' + e(r[0]) + '</th>' + ''.join(f'<td>{e(v)}</td>' for v in r[1:]) + '</tr>')
    out.append('</tbody></table></div>')
    return ''.join(out)


def source_line(src, t_csv, lang):
    w = W[lang]
    orig = next(o for o in src['originals'] if o['lang'] == lang)
    return (f'<p class="source">{e(w["source"])}{colon(lang)} {e(src["publisher"][lang])}, {e(src["title"][lang])}. '
            f'<a href="{e(src["sources"][lang])}">{e(w["page"])}</a> · '
            f'<a href="../{e(orig["path"])}" download>{e(w["orig"])} ({e(orig["format"])})</a> · '
            f'{e(w["csv"])}{colon(lang)} <a href="../{e(t_csv["en"])}" download>{e(w["csv_en"])}</a> · '
            f'<a href="../{e(t_csv["fr"])}" download>{e(w["csv_fr"])}</a></p>')


def notes_html(t, lang):
    w = W[lang]
    items = [f'<li>{e(n["label"][lang])}{colon(lang)} {e(shown(n[lang]))}</li>' for n in t.get('notes', [])]
    items += [f'<li>{e(w["site"])} {e(n[lang])}</li>' for n in t.get('siteNotes', [])]
    return '<ul class="note">' + ''.join(items) + '</ul>' if items else ''


def render_oag(man, t, lang):
    w = W[lang]
    src = next(s for s in man['sources'] if s['id'] == t['source'])
    org = t['org'][lang]
    cap = w['oag_caption'](org)
    links = ' · '.join(f'{e(x["label"][lang])} <a href="../{e(x["csv"]["en"])}" download>{e(w["en"])}</a>, '
                       f'<a href="../{e(x["csv"]["fr"])}" download>{e(w["fr"])}</a>' for x in src['exhibits'])
    return ''.join([
        f'<!-- {MARK}:oag-{lang}:start -->',
        f'<div class="gce-access-evidence" id="{MARK}-oag-{lang}">',
        f'<h3>{e(w["oag_title"])}</h3>',
        f'<p>{e(w["oag_intro"](org))}</p>',
        f'<p class="note">{e(w["notes_lead"])}</p>',
        f'<section class="gce-organization-source-table" data-source="{MARK}-{e(src["register"])}" '
        f'style="border-top:2px solid #b23844;margin-top:1.2rem;padding-top:.8rem" id="{MARK}-{e(t["id"])}-{lang}">',
        f'<h4>{e(cap)}</h4>',
        notes_html(t, lang),
        table_html(read_csv(t['csv'][lang]), cap),
        source_line(src, t['csv'], lang),
        f'<p class="source">{e(w["all7"])} {links}</p>',
        '</section></div>',
        f'<!-- {MARK}:oag-{lang}:end -->',
    ])


def render_tbs(man, t, lang):
    w = W[lang]
    src = next(s for s in man['sources'] if s['id'] == t['source'])
    cap = shown(t['caption'][lang])
    return ''.join([
        f'<!-- {MARK}:tbs-plan-{lang}:start -->',
        f'<div class="gce-access-evidence" id="{MARK}-tbs-plan-{lang}">',
        f'<h3>{e(w["tbs_title"])}</h3>',
        f'<p>{e(w["tbs_intro"])}</p>',
        f'<section class="gce-organization-source-table" data-source="{MARK}-{e(src["register"])}" '
        f'style="border-top:2px solid #b23844;margin-top:1.2rem;padding-top:.8rem" id="{MARK}-{e(t["id"])}-{lang}">',
        f'<h4>{e(cap)}</h4>',
        notes_html(t, lang),
        table_html(read_csv(t['csv'][lang]), cap),
        source_line(src, t['csv'], lang),
        '</section></div>',
        f'<!-- {MARK}:tbs-plan-{lang}:end -->',
    ])


def place(text, kind, lang, block):
    start = f'<!-- {MARK}:{kind}-{lang}:start -->'
    end = f'<!-- {MARK}:{kind}-{lang}:end -->'
    if start in text:
        i = text.index(start)
        j = text.index(end, i) + len(end)
        return text[:i] + block + text[j:]
    sid = SECTIONS[kind][lang]
    i = text.index(f'<section aria-labelledby="{sid}">')
    nxt = text.find('<section aria-labelledby=', i + 10)
    k = text.index('<div class="section-tools"', i)
    if nxt != -1 and k > nxt:
        raise SystemExit(f'no section tools in {sid}')
    return text[:k] + block + text[k:]


def numbers(s):
    return {n.replace(',', '.') for n in NUM.findall(s)}


def flat(s):
    s = re.sub('[\u2011\u2013\u2014]', '-', s)
    s = s.replace('\u2019', "'").replace('\u00a0', ' ').replace('\u202f', ' ')
    s = re.sub(r'\s+', ' ', s).strip()
    return re.sub(r'(?<=[a-z])- (?=[a-z])', '-', s)


def check_data(man):
    problems = []
    texts = {}
    for s in man['sources']:
        for o in s['originals']:
            body = (ROOT / o['path']).read_bytes()
            if o['path'].endswith('.gz'):
                body = gzip.decompress(body)
            if len(body) != o['bytes'] or hashlib.sha256(body).hexdigest() != o['sha256']:
                problems.append(f'{o["path"]}: size or SHA-256 differs from the manifest')
        texts[s['id']] = {t['lang']: (ROOT / t['path']).read_text(encoding='utf-8') for t in s['sourceText']}
    nums = {sid: {l: numbers(JOIN.sub('', s)) | numbers(s) for l, s in d.items()} for sid, d in texts.items()}
    flats = {sid: {l: flat(s) for l, s in d.items()} for sid, d in texts.items()}
    csvs = [(t['source'], t['csv']) for t in man['oag']] + [(man['tbs']['source'], man['tbs']['csv'])]
    for s in man['sources']:
        csvs += [(s['id'], x['csv']) for x in s.get('exhibits', [])]
    for t in man['oag']:
        for n in t['notes']:
            for lang in ('en', 'fr'):
                if flat(n[lang]) not in flats[t['source']][lang]:
                    problems.append(f'{t["id"]}: {lang} note not found in the report text: {n[lang][:60]!r}')
    for sid, paths in csvs:
        en, fr = read_csv(paths['en']), read_csv(paths['fr'])
        if len(en) != len(fr) or any(len(a) != len(b) for a, b in zip(en, fr)):
            problems.append(f'{paths["en"]}: English and French shapes differ')
        for lang, rows in (('en', en), ('fr', fr)):
            for r in rows[1:]:
                if len(r) != len(rows[0]):
                    problems.append(f'{paths[lang]}: row width differs from the header')
                for cell in r[1:]:
                    for n in numbers(JOIN.sub('', cell)):
                        if n not in nums[sid][lang]:
                            problems.append(f'{paths[lang]}: {n!r} ({cell!r}) not found in the {lang} source text')
    return problems


def main():
    check = '--check' in sys.argv
    man = json.loads(MANIFEST.read_text(encoding='utf-8'))
    problems = check_data(man)
    jobs = [(t['page'], 'oag', t, render_oag) for t in man['oag']] + [(man['tbs']['page'], 'tbs-plan', man['tbs'], render_tbs)]
    pages = {}
    for page, kind, t, fn in jobs:
        text = pages.get(page) or (ROOT / page).read_text(encoding='utf-8')
        for lang in ('en', 'fr'):
            block = fn(man, t, lang)
            if DASHES.search(html.unescape(re.sub(r'<[^>]+>', ' ', block))):
                problems.append(f'{page}: em or en dash in {lang} text')
            text = place(text, kind, lang, block)
        pages[page] = text
    for page, new in pages.items():
        p = ROOT / page
        if new != p.read_text(encoding='utf-8'):
            if check:
                problems.append(f'{page}: out of date; run scripts/build-accessibility-evidence.py')
            else:
                p.write_text(new, encoding='utf-8')
                print(f'updated {page}')
    if problems:
        print('\n'.join(problems))
        raise SystemExit(1)
    print(f'access-evidence: {len(man["oag"])} organization tables and 1 TBS table x 2 languages on {len(pages)} pages ok')


if __name__ == '__main__':
    main()
