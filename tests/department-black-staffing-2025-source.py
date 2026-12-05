"""Check the scoped departmental 2025 comparison against the official subgroup file."""
import csv
from decimal import Decimal
import gzip
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = root / 'data/register-gaps-2026-11/u-ef5190c33dd0919e/cfppsc_snps22.csv.gz'
orders = ("Fisheries and Oceans Canada", "Federal Public Service", "Indigenous Services Canada")
groups = {org: {} for org in orders}
with gzip.open(source, 'rt', encoding='utf-8-sig', newline='') as f:
    for row in csv.DictReader(f):
        org = row['dept_e']
        if org not in groups or (row['pg_05_e'], row['question']) != ('Black', 'STA_14A'):
            continue
        value = row['question_value_e']
        assert value not in groups[org]
        groups[org][value] = row
responses = ('Yes', 'No', "Don't know")
for group in groups.values():
    assert set(group) == set(responses) | {'All respondents'}
with (root / 'dfo/data/black-staffing-barriers-2025.csv').open(encoding='utf-8-sig', newline='') as f:
    headers, *shown = csv.reader(f)
assert len(headers) == 8 and len(shown) == 2
for row, org in zip(shown, orders[:2]):
    source_rows = groups[org]
    assert row[:4] == [org, source_rows['Yes']['dept_f'], '2025', 'STA_14A']
    assert row[4:] == [format(Decimal(source_rows[q]['shr_w_resp'])*100, '.1f') for q in responses] + [
        source_rows['All respondents']['total_w_resp']
    ]
with (root / 'isc/racialized-employees/isc-psc-survey-2023-2025.csv').open(encoding='utf-8-sig', newline='') as f:
    isc = {r['response_en']:r for r in csv.DictReader(f) if
           (r['survey_year'], r['group_en'], r['question']) == ('2025','Black','STA_14A')}
assert set(isc) == set(groups[orders[2]])
for label, r in groups[orders[2]].items():
    assert Decimal(isc[label]['weighted_share_0_to_1']) == Decimal(r['shr_w_resp'])
    assert Decimal(isc[label]['weighted_count']) == Decimal(r['total_w_resp'])
print('PASS DFO and federal comparison and existing ISC staffing values match the exact GC-0165 source.')
