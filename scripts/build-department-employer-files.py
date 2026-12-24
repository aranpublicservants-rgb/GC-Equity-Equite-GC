#!/usr/bin/env python3
"""Put every file published by one department or agency in that organization's profile.

Owner rule (2026-12-01): all datasets for a specific department go in that
department's section under Departments and agencies. This script reads
assets/equity-reports.json, data/department-employer-files.json and the source
register status, and writes a bilingual block into the "All datasets" section
(id="data-library" and id="bibliotheque") of each affected profile. It also
points older links to reports.html anchors at the new profile anchors.

Usage: build-department-employer-files.py [--check]
"""
import argparse
import html
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

R = Path(__file__).resolve().parents[1]
SITE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/'
START, END = '<!-- employer-files:start -->', '<!-- employer-files:end -->'
INLINE_START, INLINE_END = '<!-- inline-employer-evidence:start -->', '<!-- inline-employer-evidence:end -->'
HEAD = ('<link rel="stylesheet" href="../assets/employer-files.css?v=20261201" data-employer-files="css">'
        '<script src="../assets/employer-equity-csv-viewer.js?v=20261201" defer data-employer-files="js"></script>')
E = lambda v: html.escape(str(v), quote=True)

cfg = json.loads((R / 'data/department-employer-files.json').read_text(encoding='utf-8'))
cat = json.loads((R / 'assets/equity-reports.json').read_text(encoding='utf-8'))
orgs = {o['id']: o for o in json.loads((R / 'assets/department-pages.json').read_text(encoding='utf-8'))['organizations']}
rows = json.loads((R / 'data/source-register-status.json').read_text(encoding='utf-8'))['rows']
MOVED = cfg['fromReportsCatalogue']
QUERY = {'CRA': 'cra', 'NRC': 'national-research-council-of-canada', 'Parks': 'parks-canada'}


def size(n, l):
    kb = n / 1000
    text = f'{kb / 1000:,.1f} MB' if kb >= 1000 else f'{max(1, round(kb)):,} KB'
    return text.replace(',', ' ').replace('.', ',').replace('MB', 'Mo').replace('KB', 'ko') if l == 'fr' else text


def fmt(path):
    name = path.rsplit('/', 1)[-1].lower()
    gz = name.endswith('.gz')
    if gz:
        name = name[:-3]
    ext = name.rsplit('.', 1)[-1].upper()
    return ext, gz


def profile_html(pid):
    return (R / orgs[pid]['path'] / 'index.html').read_text(encoding='utf-8')


def strip_block(text):
    return re.sub(re.escape(START) + '.*?' + re.escape(END), '', text, flags=re.S)


def collect():
    recs = defaultdict(list)
    covered = defaultdict(set)
    for r in cat['reports']:
        pid = MOVED.get(r['id'])
        if not pid:
            continue
        files = [dict(path=f['path'], lang=f['lang'], kind='report', provenance=f.get('provenance')) for f in r['files']]
        recs[pid].append(dict(id=r['id'], title=r['title'], period=r['period'], population=r['population'], note=r.get('note'),
                              sources=[(u, lang) for lang, u in r['sources'].items()], files=files))
        covered[pid] |= {f['path'] for f in files}
    for d in cat['datasets']:
        pid = MOVED.get(d['id'])
        if not pid:
            continue
        files = [dict(path=f['path'], lang=f['lang'], kind='dataset') for f in d['links'] if (R / f['path']).is_file()]
        note = None
        if (pid == 'canadian-security-intelligence-service'
                and d['id'] == 'csis-age-2018-2019-original'):
            note = {
                'en': "The published file reports 90.00% in the Indigenous peoples column for employees aged 55 and over. This unusually high value is shown as published. No correction has been confirmed, and this figure alone cannot establish a trend.",
                'fr': "Le fichier publié indique 90,00 % dans la colonne « Autochtones » pour le personnel de 55 ans et plus. Cette valeur inhabituellement élevée est présentée telle qu’elle a été publiée. Aucun correctif n’a été confirmé, et ce chiffre ne permet pas à lui seul d’établir une tendance.",
            }
        recs[pid].append(dict(id=d['id'], title=d['title'], population=d['population'],
                              note=note, sources=[(d['source'], 'record')], files=files))
        covered[pid] |= {f['path'] for f in files}
    for row in rows:
        # Active owner hold: GC-0419 source archive remains preserved, not a public listing.
        if row['id'] == 'GC-0419':
            continue
        pid = cfg['registerPublishers'].get(row['publisher'])
        if not pid or row['family'] not in cfg['registerFamilies'] or row.get('excluded'):
            continue
        page = strip_block(profile_html(pid))
        # Inline evidence has its own download, but must not displace the original archive card.
        page = re.sub(re.escape(INLINE_START) + '.*?' + re.escape(INLINE_END), '', page, flags=re.S)
        left = [h for h in row['hosted'] if (R / h).is_file() and h not in covered[pid] and h not in page]
        if not left:
            continue
        files = [dict(path=h, lang=None, kind='stored') for h in sorted(left)]
        same = [x for x in recs[pid] if any(u == row['source'] for u, _ in x['sources'])]
        if same:
            same[0]['files'] += files
        else:
            meta = cfg['registerRecords'].get(row['id'])
            assert meta, 'Add bilingual title and population for ' + row['id']
            recs[pid].append(dict(id=row['id'].lower(), title=meta['title'], population=meta['population'],
                                  period={'en': row['period'], 'fr': row['period']} if 'unknown' not in row['period'] else None,
                                  sources=[(row['source'], 'record')], files=files, register=row['id']))
        covered[pid] |= set(left)
    for pid in recs:
        assert pid in orgs, pid
    return recs


def file_label(f, l):
    ext, gz = fmt(f['path'])
    n = (R / f['path']).stat().st_size
    T = lambda en, fr: fr if l == 'fr' else en
    kind = ext + (T(', gzip', ', gzip') if gz else '') + ', ' + size(n, l)
    if f['kind'] == 'report':
        who = {'en': T('Hosted copy in English', 'Copie hébergée en anglais'), 'fr': T('Hosted copy in French', 'Copie hébergée en français')}[f['lang']]
        return f'{who} ({kind})'
    if f['kind'] == 'stored':
        what = T('Stored copy of the publisher file', 'Copie conservée du fichier de l’éditeur')
        if ext == 'HTML':
            what = T('Stored copy of the publisher page', 'Copie conservée de la page de l’éditeur')
        return f'{what} ({kind}){T(": ", " : ")}{f["path"].rsplit("/", 1)[-1]}'
    lang = {'en': T('English', 'anglais'), 'fr': T('French', 'français'), 'both': T('English and French', 'anglais et français')}[f['lang']]
    return f'{lang[0].upper() + lang[1:]} ({kind}){T(": ", " : ")}{f["path"].rsplit("/", 1)[-1]}'


def card(rec, l, taken):
    T = lambda en, fr: fr if l == 'fr' else en
    rid = rec['id'] + ('-fr' if l == 'fr' else '')
    if rid in taken:  # e.g. the DND page already has a section with id="caf"; old links land there
        rid = rec['id'] + '-files' + ('-fr' if l == 'fr' else '')
    csis_age = rec['id'] == 'csis-age-2018-2019-original'
    marker = ' data-csis-age-preview="2018-2019"' if csis_age else ''
    out = f'<article class="dataset-card" id="{E(rid)}"{marker}><h4>{E(rec["title"][l])}</h4>'
    if rec.get('period'):
        out += f'<p class="employer-files-period">{E(rec["period"][l])}</p>'
    out += f'<p>{E(rec["population"][l])}</p>'
    if rec.get('note'):
        if csis_age:
            label = T('Source note:', 'Note sur la source :')
            out += (f'<p id="{E(rid)}-note" role="note" style="border-inline-start:3px solid #b23844;padding-inline-start:.75rem">'
                    f'<strong>{E(label)}</strong> {E(rec["note"][l])}</p>')
        else:
            out += f'<p>{E(rec["note"][l])}</p>'
    out += '<ul class="report-links">'
    for url, kind in rec['sources']:
        if kind == 'record':
            label = T('Publisher’s record', 'Fiche de l’éditeur')
            out += f'<li><a href="{E(url)}">{E(label)}</a></li>'
        else:
            label = {'en': T('Publisher’s English version', 'Version anglaise de l’éditeur'), 'fr': T('Publisher’s French version', 'Version française de l’éditeur')}[kind]
            out += f'<li><a href="{E(url)}" hreflang="{kind}">{E(label)}</a></li>'
    for f in rec['files']:
        ext, gz = fmt(f['path'])
        attr = '' if ext == 'CSV' and not gz else ' download'
        out += f'<li><a href="../{E(f["path"])}"{attr}>{E(file_label(f, l))}</a></li>'
    out += '</ul>'
    for f in rec['files']:
        if f.get('provenance'):
            out += f'<p class="employer-files-provenance">{E(f["provenance"][l])}</p>'
    return out + '</article>'


def block(pid, recs, l, taken):
    org = orgs[pid]['fr' if l == 'fr' else 'en']
    T = lambda en, fr: fr if l == 'fr' else en
    ordered = sorted(recs, key=lambda r: 0 if r['id'] in cat_report_ids else 2 if r.get('register') else 1)
    body = (f'<div class="employer-files" lang="{l}" id="{T("employer-files", "fichiers-employeur")}">'
            f'<h3>{E(T("Reports and original files: ", "Rapports et fichiers originaux : ") + org)}</h3>'
            f'<p>{E(T("The organization published these files and reports itself. Each one keeps its own population and reporting period, which can differ from the Treasury Board and survey tables elsewhere on this page. Values appear as published, and suppressed cells stay suppressed.", "Ces fichiers et rapports sont publiés par l’organisme lui-même. Chacun conserve sa population et sa période de référence, qui peuvent différer des tableaux du Conseil du Trésor et des sondages présentés ailleurs dans cette page. Les valeurs sont présentées telles que publiées et les cellules supprimées le restent."))}</p>'
            + ''.join(card(r, l, taken) for r in ordered) + '</div>')
    # Use the official French editions of these five CSIS publisher records.
    # Keep the shared catalog, English records and original CSV routes unchanged.
    if pid == 'canadian-security-intelligence-service' and l == 'fr':
        for dataset_id in (
            'd77a24fe-eb38-4d02-8e00-32148a708b11',
            'f3b563cc-e1cb-4889-88a1-30e93d38cd68',
            '479112da-a42a-4bf7-91bc-f40f810050a9',
            '09337323-a186-4884-b758-f21fedd71727',
            '633ea9e6-1d4c-4372-8627-36f02c1969ad',
        ):
            body = body.replace(
                f'href="https://open.canada.ca/data/en/dataset/{dataset_id}"',
                f'href="https://ouvert.canada.ca/data/fr/dataset/{dataset_id}"',
            )
    return START + body + END


cat_report_ids = {r['id'] for r in cat['reports']}


def place(text, pid, recs):
    text = strip_block(text)
    taken = set(re.findall(r'\sid="([^"]+)"', text))
    for l, hid in (('en', 'data-library'), ('fr', 'bibliotheque')):
        i = text.find(f'<h2 id="{hid}"')
        assert i > 0, (pid, hid)
        end = text.find('</section>', i)
        tools = text.rfind('<div class="section-tools">', i, end)
        at = tools if tools > 0 else end
        text = text[:at] + block(pid, recs, l, taken) + text[at:]
    if 'data-employer-files="css"' not in text:
        text = re.sub(r'</head\s*>', lambda m: HEAD + m.group(0), text, count=1, flags=re.I)
    if pid == 'canadian-security-intelligence-service':
        text = text.replace('employer-equity-csv-viewer.js?v=20261201', 'employer-equity-csv-viewer.js?v=csis-age-flag-20261209', 1)
    return text


def rewrite(text, here, absolute=False):
    """Point old reports.html anchors for moved records at the organization profile."""
    def repl(m):
        base, fr, rid = m.group(1), m.group(2), m.group(3)
        pid = MOVED.get(rid)
        if not pid:
            return m.group(0)
        anchor = rid + ('-fr' if fr else '')
        if here == pid:
            return '#' + anchor
        prefix = SITE if base.startswith('http') else base
        return f'{prefix}{orgs[pid]["path"]}{"?lang=fr" if fr else "?lang=en"}#{anchor}'
    text = re.sub(r'(\.\./|' + re.escape(SITE) + r'|(?<![\w/.]))reports\.html(\?lang=fr)?#([a-z0-9-]+)', repl, text)

    def query(m):
        base, q = m.group(1), m.group(2)
        pid = QUERY.get(q)
        if not pid:
            return m.group(0)
        if here == pid:
            return '#data-library'
        prefix = SITE if base.startswith('http') else base
        return f'{prefix}{orgs[pid]["path"]}#data-library'
    return re.sub(r'(\.\./|' + re.escape(SITE) + r'|(?<![\w/.]))reports\.html\?q=([A-Za-z]+)', query, text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    recs = collect()
    changes = {}
    for pid, items in recs.items():
        path = R / orgs[pid]['path'] / 'index.html'
        old = path.read_text(encoding='utf-8')
        new = rewrite(place(old, pid, items), pid)
        added = new[new.find(START):new.rfind(END)]
        assert '\u2014' not in added, pid
        if new != old:
            changes[path] = new
    for rel in ['sources.html', 'official-employer-publications/index.html', 'assets/department-publication-links.json', 'assets/semantic-vectors.json']:
        path = R / rel
        old = path.read_text(encoding='utf-8')
        new = rewrite(old, None)
        if new != old:
            changes[path] = new
    total = sum(len(v) for v in recs.values())
    for pid, items in recs.items():
        for r in items:
            for l in ('en', 'fr'):
                assert '\u2014' not in r['title'][l] + r['population'][l], r['id']
    if args.check:
        if changes:
            print('Out of date: ' + ', '.join(str(p.relative_to(R)) for p in changes))
            sys.exit(1)
        print(f'Department employer files current: {total} records in {len(recs)} profiles')
        return
    for path, text in changes.items():
        path.write_text(text, encoding='utf-8')
    print(f'Placed {total} records in {len(recs)} profiles; updated {len(changes)} files')


if __name__ == '__main__':
    main()
