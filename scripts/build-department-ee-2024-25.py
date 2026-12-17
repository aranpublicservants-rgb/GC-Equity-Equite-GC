#!/usr/bin/env python3
"""Wave 12: department-published employment equity reports for 2024-2025, shown
inline on each department's own page.

Covers the Canada Energy Regulator (GC-0421), Parks Canada (GC-0419), the
Financial Consumer Agency of Canada and Polar Knowledge Canada. The tables,
captions, notes and source addresses are listed in
data/department-ee-2024-25/manifest.json. Every value is copied as published;
nothing is computed, imputed or reconstructed, and suppressed cells stay
suppressed. Where the English and French reports differ, each language shows its
own report and a note names the difference.

Representation, availability, region and salary tables go in the "who works"
section; hiring, promotion and departure tables go in the hiring section. Each
block sits between department-ee-2024-25 markers, before the section tools.

--check verifies, without writing:
  * the stored originals match the recorded size and SHA-256;
  * each English and French CSV has the same shape;
  * every number in every CSV cell appears in the committed text of that
    language's original report;
  * no em or en dash appears in the rendered visitor text;
  * each page already contains exactly the rendered blocks.

Usage: python3 scripts/build-department-ee-2024-25.py [--check]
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
MANIFEST = ROOT / 'data/department-ee-2024-25/manifest.json'
MARK = 'department-ee-2024-25'
SECTION_IDS = {('who', 'en'): 'who-works', ('who', 'fr'): 'qui-travaille',
               ('hiring', 'en'): 'hiring', ('hiring', 'fr'): 'embauche'}
WORDS = {
    'en': {'source': 'Source', 'page': 'Publisher page', 'orig': 'Stored copy of the original report',
           'csv': 'Download this table', 'csv_en': 'CSV (English)', 'csv_fr': 'CSV (French)',
           'hiring_lead': 'Hiring, promotion and departure tables from the same report. The report’s notes are in the Who works section.',
           'notes': 'Notes from the report'},
    'fr': {'source': 'Source', 'page': 'Page de l’éditeur', 'orig': 'Copie conservée du rapport original',
           'csv': 'Télécharger ce tableau', 'csv_en': 'CSV (anglais)', 'csv_fr': 'CSV (français)',
           'hiring_lead': 'Tableaux sur l’embauche, les promotions et les départs tirés du même rapport. Les notes du rapport figurent dans la section sur l’effectif.',
           'notes': 'Notes du rapport'},
}
NUM = re.compile(r'\d+(?:[.,]\d+)?')
DASHES = re.compile('[\u2013\u2014]')


def e(s):
    return html.escape(s, quote=True)


def read_csv(rel):
    with open(ROOT / rel, encoding='utf-8', newline='') as f:
        return list(csv.reader(f))


def table_html(rows, caption, label, publisher_variance=None):
    head, body = rows[0], rows[1:]
    out = [f'<div class="table-scroll" tabindex="0" role="region" aria-label="{e(label)}"><table><caption>{e(caption)}</caption><thead><tr>']
    out += [f'<th scope="col">{e(h)}</th>' for h in head]
    out.append('</tr></thead><tbody>')
    marked = 0
    for r in body:
        cells = []
        for col, v in enumerate(r[1:], 1):
            if publisher_variance and col == 1 and r[0] == publisher_variance['row']:
                if v != publisher_variance['value']:
                    raise ValueError('Publisher variance value changed; update the source note')
                cells.append(f'<td aria-describedby="{e(publisher_variance["id"])}">{e(v)}<sup>*</sup></td>')
                marked += 1
            else:
                cells.append(f'<td>{e(v)}</td>')
        out.append('<tr><th scope="row">' + e(r[0]) + '</th>' + ''.join(cells) + '</tr>')
    if publisher_variance and marked != 1:
        raise ValueError('Expected exactly one affected publisher variance cell')
    out.append('</tbody></table></div>')
    return ''.join(out)


def render(dept, section, lang):
    w = WORDS[lang]
    tables = [t for t in dept['tables'] if t['section'] == section]
    if not tables:
        return ''
    a = dept['anchor']
    orig = next(o for o in dept['originals'] if o['lang'] == lang)
    out = [f'<!-- {MARK}:{a}-{section}-{lang}:start -->',
           f'<div class="gce-dept-ee-2024-25" id="{a}-ee-2024-25-{section}-{lang}">',
           f'<h3>{e(dept["report"][lang])}</h3>']
    if section == 'who':
        out.append(f'<p>{e(dept["intro"][lang])}</p>')
        out.append(f'<p class="note"><strong>{e(w["notes"])}</strong></p><ul class="note">'
                   + ''.join(f'<li>{e(n[lang])}</li>' for n in dept['notes']) + '</ul>')
    else:
        out.append(f'<p>{e(w["hiring_lead"])}</p>')
    for t in tables:
        rows = read_csv(t['csv'][lang])
        cap = t['caption'][lang]
        src = dept['register'] or dept['slug']
        out.append(f'<section class="gce-organization-source-table" data-source="{e(src)}" '
                   f'style="border-top:2px solid #b23844;margin-top:1.2rem;padding-top:.8rem" id="{a}-ee-2024-25-{t["id"]}-{lang}">')
        out.append(f'<h4>{e(cap)}</h4>')
        variance = None
        if src == 'GC-0421' and t['id'] == 't4-representation-by-eeog':
            variance = {
                'id': f'cer-t4-publisher-variance-{lang}',
                'row': {'en': '04: Semi-Professionals & Technicians', 'fr': '04 : Semi-professionnels et techniciens'}[lang],
                'value': {'en': '39', 'fr': '31'}[lang],
                'original_note': {
                    'en': 'The total for group 04 is 39 in the English report and 31 in the French report. Both are shown as published.',
                    'fr': 'Le total de la catégorie 04 est de 39 dans le rapport anglais et de 31 dans le rapport français. Les deux sont présentés tels que publiés.'
                }[lang],
                'note': {
                    'en': '* Published source difference: the English report gives 39 employees in group 04 and the French report gives 31. Both report a total workforce of 596; the occupational-group counts sum to 596 in English and 588 in French. Both values are retained as published, not averaged or silently corrected.',
                    'fr': '* Divergence entre les sources publiées : le rapport anglais indique 39 employés dans la catégorie 04 et le rapport français en indique 31. Les deux indiquent un effectif total de 596; la somme des effectifs par catégorie professionnelle est de 596 en anglais et de 588 en français. Les deux valeurs sont conservées telles que publiées, sans moyenne ni correction silencieuse.'
                }[lang],
            }
        if t['notes']:
            notes = []
            marked_notes = 0
            for n in t['notes']:
                if variance and n[lang] == variance['original_note']:
                    notes.append(f'<li id="{e(variance["id"])}">{e(variance["note"])}</li>')
                    marked_notes += 1
                else:
                    notes.append(f'<li>{e(n[lang])}</li>')
            if variance and marked_notes != 1:
                raise ValueError('Expected exactly one CER publisher variance note')
            out.append('<ul class="note">' + ''.join(notes) + '</ul>')
        out.append(table_html(rows, cap, cap, variance))
        out.append(f'<p class="source">{e(w["source"])}{" :" if lang == "fr" else ":"} {e(dept["name"][lang])}, {e(dept["report"][lang])}. '
                   f'<a href="{e(dept["sources"][lang])}">{e(w["page"])}</a> · '
                   f'<a href="../{e(orig["path"])}" download>{e(w["orig"])} ({e(orig["format"])})</a> · '
                   f'{e(w["csv"])}{" :" if lang == "fr" else ":"} <a href="../{e(t["csv"]["en"])}" download>{e(w["csv_en"])}</a> · '
                   f'<a href="../{e(t["csv"]["fr"])}" download>{e(w["csv_fr"])}</a></p>')
        out.append('</section>')
    out.append('</div>')
    out.append(f'<!-- {MARK}:{a}-{section}-{lang}:end -->')
    return ''.join(out)


def place(text, dept, section, lang, block):
    start = f'<!-- {MARK}:{dept["anchor"]}-{section}-{lang}:start -->'
    end = f'<!-- {MARK}:{dept["anchor"]}-{section}-{lang}:end -->'
    if start in text:
        i = text.index(start)
        j = text.index(end, i) + len(end)
        return text[:i] + block + text[j:]
    sid = SECTION_IDS[(section, lang)]
    i = text.index(f'<section aria-labelledby="{sid}">')
    nxt = text.find('<section aria-labelledby=', i + 10)
    k = text.index('<div class="section-tools"', i)
    if nxt != -1 and k > nxt:
        raise SystemExit(f'{dept["page"]}: no section tools in {sid}')
    return text[:k] + block + text[k:]


def numbers(s):
    return {n.replace(',', '.') for n in NUM.findall(s)}


def check_data(man):
    problems = []
    for d in man['departments']:
        for o in d['originals']:
            p = ROOT / o['path']
            body = p.read_bytes()
            if p.suffix == '.gz':
                body = gzip.decompress(body)
            if len(body) != o['bytes'] or hashlib.sha256(body).hexdigest() != o['sha256']:
                problems.append(f'{o["path"]}: size or SHA-256 differs from the manifest')
        text = {t['lang']: (ROOT / t['path']).read_text(encoding='utf-8') for t in d['sourceText']}
        nums = {l: numbers(re.sub(r'(?<=\d)[\u00a0\u202f ](?=\d{3}\b)', '', s)) | numbers(s) for l, s in text.items()}
        for t in d['tables']:
            en, fr = read_csv(t['csv']['en']), read_csv(t['csv']['fr'])
            if len(en) != len(fr) or any(len(a) != len(b) for a, b in zip(en, fr)):
                problems.append(f'{t["csv"]["en"]}: English and French shapes differ')
            for lang, rows in (('en', en), ('fr', fr)):
                width = len(rows[0])
                for r in rows[1:]:
                    if len(r) != width:
                        problems.append(f'{t["csv"][lang]}: row width {len(r)} != {width}')
                    for cell in r[1:]:
                        for n in numbers(re.sub(r'(?<=\d)[\u00a0\u202f ](?=\d{3}\b)', '', cell)):
                            if n not in nums[lang]:
                                problems.append(f'{t["csv"][lang]}: {n!r} ({cell!r}) not found in the {lang} report text')
    return problems


def main():
    check = '--check' in sys.argv
    man = json.loads(MANIFEST.read_text(encoding='utf-8'))
    problems = check_data(man)
    for d in man['departments']:
        page = ROOT / d['page']
        text = page.read_text(encoding='utf-8')
        new = text
        for section in ('who', 'hiring'):
            for lang in ('en', 'fr'):
                block = render(d, section, lang)
                if not block:
                    continue
                visible = re.sub(r'<[^>]+>', ' ', block)
                if DASHES.search(html.unescape(visible)):
                    problems.append(f'{d["page"]}: em or en dash in {section}/{lang} text')
                new = place(new, d, section, lang, block)
        if new != text:
            if check:
                problems.append(f'{d["page"]}: out of date; run scripts/build-department-ee-2024-25.py')
            else:
                page.write_text(new, encoding='utf-8')
                print(f'updated {d["page"]}')
    if problems:
        print('\n'.join(problems))
        raise SystemExit(1)
    n = sum(len(d['tables']) for d in man['departments'])
    print(f'department-ee-2024-25: {len(man["departments"])} departments, {n} tables x 2 languages ok')


if __name__ == '__main__':
    main()
