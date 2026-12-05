"""Check the public Black staffing comparison and its CSV against GC-0165."""
import csv
from decimal import Decimal
import gzip
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
source = root / 'data/register-gaps-2026-11/u-ef5190c33dd0919e/cfppsc_snps22.csv.gz'
responses = {}
with gzip.open(source, 'rt', encoding='utf-8-sig', newline='') as stream:
    for row in csv.DictReader(stream):
        if (row['question'], row['pg_05_e']) != ('STA_14A', 'Black'):
            continue
        key = (row['dept_e'], row['dept_f'])
        item = responses.setdefault(key, {})
        response = row['question_value_e']
        assert response not in item, (key, response)
        item[response] = row
assert len(responses) == 31
exact = {}
for (en, fr), group in responses.items():
    assert set(group) == {'Yes', 'No', "Don't know", 'All respondents'}
    exact[(en, fr)] = [
        format(Decimal(group[label]['shr_w_resp']) * 100, '.1f')
        for label in ('Yes', 'No', "Don't know")
    ] + [group['All respondents']['total_w_resp']]
assert len({en for en, _ in exact}) == 31
assert {en for (en, _), row in exact.items() if row[0] == '0.0'} == {
    'Privy Council Office', 'Public Service Commission of Canada'
}
with (root / 'assets/black-staffing-2025-organizations.csv').open(encoding='utf-8-sig', newline='') as stream:
    header, *csv_rows = csv.reader(stream)
assert len(csv_rows) == 31 and len(header) == 8
assert all(row[2:4] == ['2025', 'STA_14A'] for row in csv_rows)
assert csv_rows[0][0] == 'Federal Public Service'
assert {tuple(row[:2]): row[4:] for row in csv_rows} == exact
html = (root / 'communities/black/index.html').read_text(encoding='utf-8')
inline = json.loads(re.search(r'^var blackStaff2025Rows=(.+);$', html, re.M)[1])
assert inline == [row[:2] + row[4:] for row in csv_rows]
print('GC-0165: 124 published cells verified across 31 scopes; CSV and chart/table data match.')
