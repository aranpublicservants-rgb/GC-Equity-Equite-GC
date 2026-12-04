"""Write the source inventory rows into sources.html so the list is readable without scripts.

Reads data/october-2026/public-source-inventory.csv (the same file the page script reads) and writes one
table row per entry inside <tbody id="rows">. The page script replaces these rows when it runs, so the
interactive search and type filter are unchanged. Curated files link to their hosted copy, as in the
script; other names are plain text here (the script adds official-source links where they exist).

Usage: python scripts/build-sources-static.py [--check]
"""
import csv
import json
import html
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / 'sources.html'
CSV = ROOT / 'data' / 'october-2026' / 'public-source-inventory.csv'
def curated(text):
    # The same list the page script uses, read from sources.html so the two cannot drift.
    m = re.search(r"const CURATED=new Set\((\[.*?\])\);", text, re.S)
    return set(json.loads(m.group(1).replace("'", '"'))) if m else set()


def esc(s):
    return html.escape(s or '', quote=True)


def bi(en, fr):
    return f'<td data-en="{esc(en)}" data-fr="{esc(fr)}">{esc(en)}</td>'


def rows(cur):
    with CSV.open(encoding='utf-8-sig', newline='') as f:
        data = list(csv.DictReader(f))
    out = []
    for a in data:
        name = a['File']
        first = (f'<td><a href="data/october-2026/{quote(name)}">{esc(name)}</a></td>' if name in cur
                 else f'<td>{esc(name)}</td>')
        out.append('<tr>' + first + f'<td>{esc(a["Title"])}</td>' + bi(a['Topic'], a['Topic (French)'])
                   + bi(a['Type'], a['Type (French)']) + '</tr>')
    return out


def main():
    text = PAGE.read_text(encoding='utf-8')
    m = re.search(r'(<tbody id="rows">)(.*?)(</tbody>)', text, re.S)
    if not m:
        sys.exit('sources.html: <tbody id="rows"> not found')
    out = text[:m.start(2)] + '\n' + '\n'.join(rows(curated(text))) + '\n' + text[m.end(2):]
    if '--check' in sys.argv:
        if out != text:
            sys.exit('sources.html static inventory is out of date: run python scripts/build-sources-static.py')
        print('sources.html static inventory is current')
        return
    PAGE.write_text(out, encoding='utf-8')
    print('sources.html static rows written')


if __name__ == '__main__':
    main()
