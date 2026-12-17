#!/usr/bin/env python3
"""Group tables that share a structure behind one selector, without changing any table.

Reads data/table-switches.json. For each group, the tables' wrappers (div.tblwrap, or div.wrap or div.table-scroll labelled by a caption id) and the
notes, download links and source lines that belong to each table are wrapped in
div.gce-switch-item, and the whole group in div.gce-switch. Nothing inside is edited, so
every value, suppression mark, note, source and download stays exactly as it was.
assets/gce-table-switch.js then shows one table at a time; without JavaScript, or when
printing, all tables show.

Usage: python3 scripts/apply-table-switches.py [--check]
"""
import html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / 'data' / 'table-switches.json'
JS = 'gce-table-switch.js?v=20261212-1'
CSS = 'gce-table-switch.css?v=20261211-1'
# What belongs to a table after it: its notes and download link (any table), and for a
# table that is not the last of its group, its source line and plain paragraphs about it.
NOTES = re.compile(r'\s*<p class="(?:(?:en|fr) )?(?:tnote|dl)(?: (?:en|fr))?"[^>]*>.*?</p>|\s*<p class="source">.*?</p>', re.S)
MORE = re.compile(r'\s*<p class="(?:(?:en|fr) )?srcline"[^>]*>.*?</p>|\s*<p class="(?:en|fr)" lang="(?:en|fr)-CA">.*?</p>', re.S)
END_DIV = re.compile(r'</table>\s*</div>', re.S)
# What leads into a table: its own subheading and the sorting hint.
LEAD = re.compile(r'<h[34] id="[^"]+">(?:(?!</h[34]>).)*</h[34]>(?:<p class="(?:en|fr) hint js-only" lang="(?:en|fr)-CA">[^<]*</p>)*\s*$', re.S)


def wrap_start(s, tid):
    # A table is named by its own id, or, where it has none, by its caption id: the one
    # its scrolling wrapper (div.wrap or div.table-scroll) is labelled by, or the one it holds.
    t = re.escape(tid)
    m = (re.search(r'<div class="(?:tblwrap|wrap)"[^>]*>\s*<table id="%s"' % t, s)
         or re.search(r'<div class="(?:wrap|table-scroll)"[^>]*aria-labelledby="%s"[^>]*>\s*<table\b' % t, s)
         or re.search(r'<div class="table-scroll"[^>]*>\s*<table[^>]*>\s*<caption id="%s"' % t, s))
    if not m:
        raise SystemExit(f'table {tid}: no div.tblwrap, div.wrap or div.table-scroll wrapper found')
    return m.start()


def item_end(s, start, last):
    m = END_DIV.search(s, start)
    pos = m.end()
    pats = [NOTES] if last else [NOTES, MORE]
    while True:
        t = next((x for x in (p.match(s, pos) for p in pats) if x), None)
        if not t:
            return pos
        pos = t.end()


def lead_start(s, start):
    m = LEAD.search(s[max(0, start - 3000):start])
    return start - (len(s[max(0, start - 3000):start]) - m.start()) if m else start


def rel(page, asset):
    depth = page.count('/')
    return '../' * depth + 'assets/' + asset


def apply(page, groups, check):
    path = ROOT / page
    s = path.read_text(encoding='utf-8')
    before_tables = s.count('<table')
    changed = False
    for g in groups:
        if f'data-gce-switch="{g["id"]}"' in s:
            ids = re.findall(r'class="gce-switch-item" data-table="([^"]+)"', s[s.index(f'data-gce-switch="{g["id"]}"'):])
            want = [t[0] for t in g['tables']]
            if ids[:len(want)] != want:
                raise SystemExit(f'{page} {g["id"]}: tables in the group do not match the config')
            continue
        if check:
            raise SystemExit(f'{page}: group {g["id"]} is not applied; run scripts/apply-table-switches.py')
        wraps = [wrap_start(s, t[0]) for t in g['tables']]
        starts = [lead_start(s, w) for w in wraps]
        # A subheading before the first table belongs to the group unless every
        # table has its own subheading; then each option carries its own.
        if any(st == w for st, w in zip(starts, wraps)):
            starts[0] = wraps[0]
        if starts != sorted(starts):
            raise SystemExit(f'{page} {g["id"]}: tables are not in page order')
        ends = []
        for i, st in enumerate(starts):
            e = item_end(s, st, i + 1 == len(starts))
            if i + 1 < len(starts) and s[e:starts[i + 1]].strip():
                raise SystemExit(f'{page} {g["id"]}: something other than headings, notes, downloads, sources or plain paragraphs sits between {g["tables"][i][0]} and {g["tables"][i+1][0]}')
            ends.append(e)
        parts = [s[:starts[0]]]
        a = lambda v: html.escape(v, quote=True)
        parts.append(f'<div class="gce-switch" data-gce-switch="{g["id"]}" data-legend-en="{a(g["legendEn"])}" data-legend-fr="{a(g["legendFr"])}">\n')
        for (tid, en, fr), st, e in zip(g['tables'], starts, ends):
            parts.append(f'<div class="gce-switch-item" data-table="{tid}" data-label-en="{a(en)}" data-label-fr="{a(fr)}">')
            parts.append(s[st:e])
            parts.append('</div>\n')
        parts.append('</div>')
        parts.append(s[ends[-1]:])
        s = ''.join(parts)
        changed = True
    if '<link rel="stylesheet" href="%s"' % rel(page, CSS) not in s:
        if check:
            raise SystemExit(f'{page}: switch stylesheet missing')
        s = re.sub(r'<link rel="stylesheet" href="[./]*assets/gce-table-switch\.css[^"]*">\n?', '', s)
        s = s.replace('</head>', f'<link rel="stylesheet" href="{rel(page, CSS)}">\n</head>', 1)
        changed = True
    if '<script defer src="%s"></script>' % rel(page, JS) not in s:
        if check:
            raise SystemExit(f'{page}: switch script missing')
        s = re.sub(r'<script defer src="[./]*assets/gce-table-switch\.js[^"]*"></script>\n?', '', s)
        s = s.replace('</head>', f'<script defer src="{rel(page, JS)}"></script>\n</head>', 1)
        changed = True
    if s.count('<table') != before_tables:
        raise SystemExit(f'{page}: table count changed')
    if changed:
        path.write_text(s, encoding='utf-8')
    return sum(len(g['tables']) for g in groups), len(groups)


def main():
    check = '--check' in sys.argv
    cfg = json.loads(CONFIG.read_text(encoding='utf-8'))
    tt = tg = 0
    for page, groups in cfg['pages'].items():
        t, g = apply(page, groups, check)
        tt += t; tg += g
    print(f'table switches ok: {tt} tables in {tg} groups on {len(cfg["pages"])} pages')


if __name__ == '__main__':
    main()
