#!/usr/bin/env python3
"""Wave 13: public-service-wide staffing evidence published by the Public
Service Commission of Canada, shown on the Commission's department page.

Covers four Commission publications: the Annual Report 2025 to 2026, the Audit
on Access in the Pre-Assessment Process, the Employment Equity Promotion Rate
Study five-year update (2024) and the Audit of Employment Equity Representation
in Recruitment (GC-0305). Tables, captions, notes and source addresses are
listed in data/psc-evidence/manifest.json. Every value is copied as published;
nothing is computed, imputed or reconstructed.

The tables describe staffing across the public service, not the Commission's
own employees. They are grouped by theme (recruitment, assessment,
appointments, promotion, representation) in the page's hiring section, between
psc-evidence markers, before the section tools. Annex 1 regional hires and the
Annex 5 promotion and lateral-movement tables of the annual report are not
repeated here because staffing.html already shows them; the block links there.

--check verifies, without writing:
  * the stored originals match the recorded size and SHA-256;
  * each English and French CSV has the same shape;
  * every number in every CSV cell appears in the committed text of that
    language's original publication;
  * every note quoted from a publication appears in that publication's text;
  * no em or en dash appears in the rendered visitor text;
  * the page already contains exactly the rendered blocks.

Usage: python3 scripts/build-psc-evidence.py [--check]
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
MANIFEST = ROOT / 'data/psc-evidence/manifest.json'
MARK = 'psc-evidence'
SECTION_IDS = {'en': 'hiring', 'fr': 'embauche'}
WORDS = {
    'en': {
        'title': 'Staffing evidence for the whole public service',
        'intro': 'The Public Service Commission oversees appointments under the Public Service Employment Act. The tables below come from four of its publications and describe staffing across the federal public service, not the Commission’s own employees. They are grouped by stage: recruitment, assessment, appointments, promotion and representation. Open a publication to see its tables.',
        'elsewhere': 'Hires by region and promotions and lateral movements from the same annual report are on the staffing page:',
        'regional': 'hires and population by region',
        'mobility': 'promotions and lateral movements',
        'notes_lead': 'Notes under each table are quoted from the publication. A note that starts with “GC Equity note” explains how this site shows a value.',
        'site': 'GC Equity note:',
        'tables': lambda n: f'{n} table' + ('' if n == 1 else 's'),
        'source': 'Source', 'page': 'Publisher page', 'orig': 'Stored copy of the original',
        'csv': 'Download this table', 'csv_en': 'CSV (English)', 'csv_fr': 'CSV (French)',
        'pub_notes': 'Notes from the publication',
        'publisher': 'Public Service Commission of Canada',
    },
    'fr': {
        'title': 'Données sur la dotation dans l’ensemble de la fonction publique',
        'intro': 'La Commission de la fonction publique surveille les nominations faites en vertu de la Loi sur l’emploi dans la fonction publique. Les tableaux ci-dessous proviennent de quatre de ses publications et décrivent la dotation dans l’ensemble de la fonction publique fédérale, et non le personnel de la Commission. Ils sont regroupés par étape : recrutement, évaluation, nominations, promotion et représentation. Ouvrez une publication pour voir ses tableaux.',
        'elsewhere': 'Les embauches par région ainsi que les promotions et mouvements latéraux du même rapport annuel figurent à la page sur la dotation :',
        'regional': 'embauches et effectif par région',
        'mobility': 'promotions et mouvements latéraux',
        'notes_lead': 'Les notes sous chaque tableau sont citées de la publication. Une note qui commence par « Note d’Équité GC » explique comment ce site présente une valeur.',
        'site': 'Note d’Équité GC :',
        'tables': lambda n: f'{n} tableau' + ('' if n == 1 else 'x'),
        'source': 'Source', 'page': 'Page de l’éditeur', 'orig': 'Copie conservée de l’original',
        'csv': 'Télécharger ce tableau', 'csv_en': 'CSV (anglais)', 'csv_fr': 'CSV (français)',
        'pub_notes': 'Notes de la publication',
        'publisher': 'Commission de la fonction publique du Canada',
    },
}
NUM = re.compile(r'\d+(?:[.,]\d+)?')
DASHES = re.compile('[\u2013\u2014]')
JOIN = re.compile(r'(?<=\d)[\u00a0\u202f ](?=\d{3}\b)')


def e(s):
    return html.escape(s, quote=True)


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


def note_html(note, lang):
    s = f'<li>{e(note[lang])}'
    if note.get('items'):
        s += '<ul>' + ''.join(f'<li>{e(i)}</li>' for i in note['items'][lang]) + '</ul>'
    return s + '</li>'


def render(man, lang):
    w = WORDS[lang]
    srcs = {s['id']: s for s in man['sources']}
    out = [f'<!-- {MARK}:hiring-{lang}:start -->',
           f'<div class="gce-psc-evidence" id="psc-evidence-{lang}">',
           f'<h3>{e(w["title"])}</h3>',
           f'<p>{e(w["intro"])}</p>',
           f'<p>{e(w["elsewhere"])} <a href="../staffing.html?lang={lang}#psc-annual-regional-hiring-workforce">{e(w["regional"])}</a>; '
           f'<a href="../staffing.html?lang={lang}#psc-annual-internal-mobility">{e(w["mobility"])}</a>.</p>',
           f'<p class="note">{e(w["notes_lead"])}</p>']
    for theme in man['themes']:
        tables = [t for t in man['tables'] if t['theme'] == theme['id']]
        if not tables:
            continue
        out.append(f'<h4 id="psc-evidence-{theme["id"]}-{lang}">{e(theme["title"][lang])}</h4>')
        order = []
        for t in tables:
            if t['source'] not in order:
                order.append(t['source'])
        for sid in order:
            s = srcs[sid]
            group = [t for t in tables if t['source'] == sid]
            orig = next(o for o in s['originals'] if o['lang'] == lang)
            out.append(f'<details class="gce-psc-evidence-group" id="psc-evidence-{theme["id"]}-{sid}-{lang}">'
                       f'<summary>{e(s["title"][lang])} ({e(w["tables"](len(group)))})</summary>')
            out.append(f'<p>{e(s["about"][lang])}</p>')
            if s['notes']:
                out.append(f'<p class="note"><strong>{e(w["pub_notes"])}</strong></p><ul class="note">'
                           + ''.join(note_html(n, lang) for n in s['notes']) + '</ul>')
            for t in group:
                cap = t['caption'][lang]
                rows = read_csv(t['csv'][lang])
                out.append(f'<section class="gce-organization-source-table" data-source="{e(MARK)}-{e(sid)}" '
                           f'style="border-top:2px solid #b23844;margin-top:1.2rem;padding-top:.8rem" id="psc-evidence-{t["id"]}-{lang}">')
                out.append(f'<h5>{e(cap)}</h5>')
                notes = [note_html(n, lang) for n in t['notes']]
                notes += [f'<li>{e(w["site"])} {e(n[lang])}</li>' for n in t['siteNotes']]
                if notes:
                    out.append('<ul class="note">' + ''.join(notes) + '</ul>')
                out.append(table_html(rows, cap))
                out.append(f'<p class="source">{e(w["source"])}{colon(lang)} {e(w["publisher"])}, {e(s["title"][lang])}. '
                           f'<a href="{e(s["sources"][lang])}">{e(w["page"])}</a> · '
                           f'<a href="../{e(orig["path"])}" download>{e(w["orig"])} ({e(orig["format"])})</a> · '
                           f'{e(w["csv"])}{colon(lang)} <a href="../{e(t["csv"]["en"])}" download>{e(w["csv_en"])}</a> · '
                           f'<a href="../{e(t["csv"]["fr"])}" download>{e(w["csv_fr"])}</a></p>')
                out.append('</section>')
            out.append('</details>')
    out.append('</div>')
    out.append(f'<!-- {MARK}:hiring-{lang}:end -->')
    return ''.join(out)


def place(text, lang, block):
    start = f'<!-- {MARK}:hiring-{lang}:start -->'
    end = f'<!-- {MARK}:hiring-{lang}:end -->'
    if start in text:
        i = text.index(start)
        j = text.index(end, i) + len(end)
        return text[:i] + block + text[j:]
    sid = SECTION_IDS[lang]
    i = text.index(f'<section aria-labelledby="{sid}">')
    nxt = text.find('<section aria-labelledby=', i + 10)
    k = text.index('<div class="section-tools"', i)
    if nxt != -1 and k > nxt:
        raise SystemExit(f'no section tools in {sid}')
    return text[:k] + block + text[k:]


def numbers(s):
    return {n.replace(',', '.') for n in NUM.findall(s)}


def flat(s):
    # Drop editorial numerals added after number words ("cinq [5]") so quotes match the source text.
    s = re.sub(r' \[\d+\]', '', s)
    s = s.replace('\u2019', "'").replace('\u00a0', ' ').replace('\u202f', ' ')
    s = re.sub(r'\s+', ' ', s).strip()
    return re.sub(r'(?<=[a-z])- (?=[a-z])', '-', s)


def check_data(man):
    problems = []
    texts = {}
    for s in man['sources']:
        for o in s['originals']:
            p = ROOT / o['path']
            body = p.read_bytes()
            if p.suffix == '.gz':
                body = gzip.decompress(body)
            if len(body) != o['bytes'] or hashlib.sha256(body).hexdigest() != o['sha256']:
                problems.append(f'{o["path"]}: size or SHA-256 differs from the manifest')
        texts[s['id']] = {t['lang']: (ROOT / t['path']).read_text(encoding='utf-8') for t in s['sourceText']}
    nums = {sid: {l: numbers(JOIN.sub('', s)) | numbers(s) for l, s in d.items()} for sid, d in texts.items()}
    flats = {sid: {l: flat(s) for l, s in d.items()} for sid, d in texts.items()}

    def check_note(sid, note, where):
        for lang in ('en', 'fr'):
            parts = [note[lang]] + (note.get('items', {}).get(lang, []))
            for part in parts:
                if flat(part).rstrip('.') not in flats[sid][lang]:
                    problems.append(f'{where}: {lang} note not found in the publication text: {part[:60]!r}')

    for s in man['sources']:
        for n in s['notes']:
            check_note(s['id'], n, s['id'])
    for t in man['tables']:
        for n in t['notes']:
            check_note(t['source'], n, t['id'])
        en, fr = read_csv(t['csv']['en']), read_csv(t['csv']['fr'])
        if len(en) != len(fr) or any(len(a) != len(b) for a, b in zip(en, fr)):
            problems.append(f'{t["csv"]["en"]}: English and French shapes differ')
        for lang, rows in (('en', en), ('fr', fr)):
            width = len(rows[0])
            for r in rows[1:]:
                if len(r) != width:
                    problems.append(f'{t["csv"][lang]}: row width {len(r)} != {width}')
                for cell in r[1:]:
                    for n in numbers(JOIN.sub('', cell)):
                        if n not in nums[t['source']][lang]:
                            problems.append(f'{t["csv"][lang]}: {n!r} ({cell!r}) not found in the {lang} publication text')
    return problems


def main():
    check = '--check' in sys.argv
    man = json.loads(MANIFEST.read_text(encoding='utf-8'))
    problems = check_data(man)
    page = ROOT / man['page']
    text = page.read_text(encoding='utf-8')
    new = text
    for lang in ('en', 'fr'):
        block = render(man, lang)
        visible = re.sub(r'<[^>]+>', ' ', block)
        if DASHES.search(html.unescape(visible)):
            problems.append(f'{man["page"]}: em or en dash in {lang} text')
        new = place(new, lang, block)
    if new != text:
        if check:
            problems.append(f'{man["page"]}: out of date; run scripts/build-psc-evidence.py')
        else:
            page.write_text(new, encoding='utf-8')
            print(f'updated {man["page"]}')
    if problems:
        print('\n'.join(problems))
        raise SystemExit(1)
    print(f'psc-evidence: {len(man["sources"])} publications, {len(man["tables"])} tables x 2 languages ok')


if __name__ == '__main__':
    main()
