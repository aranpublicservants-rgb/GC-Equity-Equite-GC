#!/usr/bin/env python3
"""Compare the summary and both rendered languages with the retained EEINFODV extracts."""
import csv
from html.parser import HTMLParser
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
QUESTIONS = ['Q84', 'Q85', 'Q86', 'Q87', 'Q88', 'Q44e', 'Q73p']
GROUPS = ['Racialized', 'Non-racialized', 'Black', 'Not Black', 'Racialized, Woman', 'Non-racialized, Woman']


class Tables(HTMLParser):
    def __init__(self):
        super().__init__(); self.active = False; self.depth = 0; self.tables = []; self.table = None; self.row = None; self.cell = None
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id') == 'dta-pses2024-group-summary':
            self.active = True; self.depth = 0
        if not self.active:
            return
        if tag == 'div': self.depth += 1
        if tag == 'table': self.table = []
        if tag == 'tr': self.row = []
        if tag in ('th', 'td'): self.cell = []
    def handle_data(self, data):
        if self.active and self.cell is not None: self.cell.append(data)
    def handle_endtag(self, tag):
        if not self.active:
            return
        if tag in ('th', 'td') and self.cell is not None:
            self.row.append(''.join(self.cell)); self.cell = None
        if tag == 'tr' and self.row is not None:
            self.table.append(self.row); self.row = None
        if tag == 'table' and self.table is not None:
            self.tables.append(self.table); self.table = None
        if tag == 'div':
            self.depth -= 1
            if self.depth == 0: self.active = False


def rows(name):
    with (ROOT / 'duty-to-accommodate' / name).open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def check():
    source = {}
    for name in ['dta-racialized-black-by-department.csv', 'dta-racialized-women-by-department.csv']:
        for row in rows(name):
            if row['department'] == 'Public Service' and row['level1id'] == '00': source[row['group']] = row
    summary = rows('dta-pses2024-group-summary.csv')
    assert len(summary) == len(GROUPS) == 6
    for group, row in zip(GROUPS, summary):
        for question in QUESTIONS:
            assert row[question.lower() + '_pct'] == source[group][question], (group, question, 'percentage')
            assert row[question.lower() + '_n'] == source[group][question + '_n'], (group, question, 'responses')
    page = (ROOT / 'duty-to-accommodate/index.html').read_text(encoding='utf-8')
    parser = Tables(); parser.feed(page)
    assert len(parser.tables) == 2
    for lang, table in zip(['en', 'fr'], parser.tables):
        assert len(table) == 7
        for row, displayed in zip(summary, table[1:]):
            assert displayed[0] == row['group_' + lang]
            for q, cell in zip(QUESTIONS, displayed[1:]):
                match = re.fullmatch(r'\s*(\d+)\s*%\s*\(([\d,\s\xa0]+)\)\s*', cell)
                assert match, (lang, q, cell)
                assert match[1] == row[q.lower() + '_pct']
                assert re.sub(r'[,\s\xa0]', '', match[2]) == row[q.lower() + '_n']
    assert 'dta-pses2024-group-summary.csv' in page and 'download' in page
    print('PASS: 84 source values and response counts match; both rendered language tables preserve all 168 displayed values.')


if __name__ == '__main__':
    check()
