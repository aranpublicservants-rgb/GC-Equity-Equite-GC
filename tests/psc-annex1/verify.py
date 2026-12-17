#!/usr/bin/env python3
"""Verify the scoped PSC 2025 to 2026 Annex 1 extract and Staffing placement."""
import csv
import hashlib
import re
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NAME = 'psc-annual-regional-hiring-workforce'
FILE = 'data/psc-annual-report-2025-26/psc-annex1-regional-hiring-workforce.csv'
SHA = 'ec6907105f58d9f5e678e1110973c56472378d56feb70cee9e6f7a6120a3d322'
EN = 'https://www.canada.ca/en/public-service-commission/services/publications/annual-reports/annual-report-2025-2026.html#annex1'
FR = 'https://www.canada.ca/fr/commission-fonction-publique/services/publications/rapports-annuels/rapport-annuel-2025-2026.html#annex1'
GROUPS = ['NCR', 'outside-NCR', 'unknown']

class Annex(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.active = False
        self.table = None
        self.row = None
        self.cell = None
        self.locale = None
        self.tables = {}
        self.links = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'section' and a.get('id') == NAME:
            assert not self.active
            self.active = True
        if not self.active:
            return
        if tag == 'a':
            self.links.append(a)
        if tag == 'table':
            self.table = a['data-psc-annex1-table']
            assert self.table not in self.tables
            self.tables[self.table] = []
        if tag == 'tr':
            self.row = (a.get('data-region') or a.get('data-fiscal-year'),[])
        if tag == 'td':
            self.cell = {}
        if tag == 'span':
            self.locale = a.get('lang')

    def handle_endtag(self, tag):
        if not self.active:
            return
        if tag == 'span':
            self.locale = None
        if tag == 'td':
            assert set(self.cell) == {'en','fr'}
            self.row[1].append(self.cell)
            self.cell = None
        if tag == 'tr':
            if self.row[1]:
                self.tables[self.table].append(self.row)
            self.row = None
        if tag == 'table':
            self.table = None
        if tag == 'section':
            self.active = False

    def handle_data(self, txt):
        if self.active and self.cell is not None and self.locale:
            self.cell[self.locale] = self.cell.get(self.locale, '') + txt

def cell(raw, unit):
    raw = re.sub(r'\s+', '', raw)
    return int(raw.replace(',', '')) if unit == 'count' else raw.rstrip('%').replace(',', '.')

def verify(root=ROOT):
    body = (root / 'staffing.html').read_text(encoding='utf-8')
    assert body.count(f'id="{NAME}"') == body.count(f'href="#{NAME}"') == 1
    assert (body.index('id="regional-hiring-and-workforce"') < body.index(f'id="{NAME}"') <
            body.index('id="staffing-first-official-language-region"'))
    raw = (root / FILE).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == SHA
    with (root / FILE).open(encoding='utf-8', newline='') as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == 47
    by = {(x['measure_id'], x['fiscal_year'], x['geography_id']):x for x in rows}
    assert len(by) == 47
    assert Counter(x['measure_id'] for x in rows) == {
        'external_hiring_count': 16, 'psea_workforce_count': 16, 'psea_workforce_share': 15}
    for x in rows:
        assert (x['source_en'], x['source_fr']) == (EN, FR)
        if x['unit']=='count':
            assert x['fiscal_year']=='2025-2026' and x['end_or_snapshot_date']=='2026-03-31'
            assert x['start_date']==('2025-04-01' if x['measure_id']=='external_hiring_count' else '')
        else:
            assert x['unit']=='percent' and x['start_date']==''
            assert x['end_or_snapshot_date']==x['fiscal_year'][5:]+'-03-31'
    p = Annex()
    p.feed(body)
    assert {a['href'] for a in p.links if a.get('lang')} == {EN,FR}
    assert [a['href'] for a in p.links if 'download' in a] == [FILE]
    assert list(p.tables) == ['counts','shares']
    assert [len(p.tables[t]) for t in ['counts','shares']] == [16,5]
    for lang in ('en','fr'):
        for geo, vals in p.tables['counts']:
            for j, family in enumerate(('external_hiring_count','psea_workforce_count')):
                assert cell(vals[j][lang], 'count') == int(by[family,'2025-2026',geo]['value'])
        for y, vals in p.tables['shares']:
            for j, geo in enumerate(GROUPS):
                assert cell(vals[j][lang], 'percent') == by['psea_workforce_share',y,geo]['value']
    assert sum(int(x['value']) for x in rows if x['measure_id']=='external_hiring_count') == 33201
    assert sum(int(x['value']) for x in rows if x['measure_id']=='psea_workforce_count') == 270801
    print('PSC Annex 1 PASS: both locales, 47 exact cells, unique placement, dates, and canonical native CSV.')

if __name__ == '__main__':
    verify()
