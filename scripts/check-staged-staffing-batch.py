#!/usr/bin/env python3
"""Compare the first staged Drive batch with the retained publisher workbooks.

This is a source-cell check. It does not publish tables or certify page wiring.
"""
import argparse
import csv
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import io
import json
from pathlib import Path
import re

import openpyxl
import xlrd

ROOT = Path(__file__).resolve().parent.parent
BATCH = ROOT / 'docs/staged-data/staffing-representation/batch-01'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def number(value):
    return Decimal(str(value).replace('\xa0', '').replace(' ', '').replace(',', '.'))


def tenth(value):
    return value.quantize(Decimal('.1'), rounding=ROUND_HALF_UP)


def label(value):
    return ' '.join(str(value).replace('’', "'").split())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    manifest = json.loads((BATCH / 'manifest.json').read_text())
    assert manifest['publication_status'] == 'draft'
    sources = {item['key']: item for item in manifest['source_files']}
    for item in sources.values():
        path = ROOT / item['path']
        assert path.is_file(), item['path']
        assert digest(path) == item['sha256'], f'Source bytes changed: {path}'

    sheets = {}
    for table in (5, 7):
        for lang in ('en', 'fr'):
            key = f'table{table}_{lang}'
            sheets[key] = xlrd.open_workbook(ROOT / sources[key]['path']).sheet_by_index(0)
    source_cells = 0
    for table, rows in ((5, (6, 7, 8)), (7, (7, 25))):
        en, fr = sheets[f'table{table}_en'], sheets[f'table{table}_fr']
        for row in rows:
            for col in range(1, 10):
                a, b = en.cell_value(row, col), fr.cell_value(row, col)
                if a == '*':
                    assert b == '*', (table, row, col, a, b)
                else:
                    assert number(a) == number(b), (table, row, col, a, b)
                source_cells += 1
    # Both source headers state the population. Do not borrow the denominator
    # of an all-tenure or separate-agency series.
    assert 'Schedules I and IV' in sheets['table5_en'].cell_value(3, 0)
    assert 'Three Months or More' in sheets['table7_en'].cell_value(3, 0)
    assert 'annexes' in sheets['table5_fr'].cell_value(3, 0)

    values = rows_checked = 0
    source5, source7 = sheets['table5_en'], sheets['table7_en']
    measures = [('Representation', 'Représentation'), ('Hirings', 'Embauches'),
                ('Promotions', 'Promotions'), ('Separations', "Cessations d'emploi")]
    expected = openpyxl.load_workbook(ROOT / sources['executives']['path'], data_only=True).active
    for table in manifest['tables']:
        path = BATCH / table['file']
        assert digest(path) == table['sha256'], f'Staged output bytes changed: {path}'
        cells = list(csv.reader(io.StringIO(path.read_text(), newline='')))
        cells_hash = hashlib.sha256(json.dumps(cells, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
        assert cells_hash == table['csv_cells_sha256'], f'CSV cells differ from Drive input: {path}'
        assert len(table['drive_sha256']) == 64 and table['normalization']
        with path.open(encoding='utf-8-sig', newline='') as stream:
            records = list(csv.DictReader(stream))
        assert len(records) == table['rows'] == 4, path
        assert '—' not in path.read_text(encoding='utf-8-sig'), path
        for locale in ('en', 'fr'):
            for field in ('title', 'population', 'period', 'units', 'source_note'):
                assert table[field][locale].strip(), (path, field, locale)
        for target in table['proposed_targets']:
            page, _, anchor = target.partition('#')
            html = (ROOT / page).read_text()
            assert anchor and re.search(r'\bid=["\']' + re.escape(anchor) + r'["\']', html), target

        if table['kind'] == 'group':
            col = table['source_column']
            # The racialized CSV uses Table 5's English category and Table 7's
            # French category; preserve those historical labels as supplied.
            expected_en = label(source5.cell_value(4, col))
            expected_fr = label(sheets['table7_fr'].cell_value(4, col))
            for index, row in enumerate(records):
                assert row['group_en'] == expected_en, (path, row['group_en'], expected_en)
                assert row['group_fr'] == expected_fr, (path, row['group_fr'], expected_fr)
                assert (label(row['measure_en']), label(row['measure_fr'])) == tuple(map(label, measures[index]))
                if index == 0:
                    assert row['period'] == 'March 31, 2014'
                    assert row['source'] == 'GC-0330 Table 7'
                    count, share, wfa = (number(source7.cell_value(7, col)),
                                         number(source7.cell_value(7, col + 1)),
                                         number(source7.cell_value(25, col + 1)))
                    assert number(row['count']) == count
                    assert number(row['percent']) == share
                    assert number(row['workforce_availability_percent']) == wfa
                    assert number(row['gap_vs_availability_pp_calculated']) == tenth(share - wfa)
                    values += 4
                else:
                    assert row['period'] == 'April 1, 2013 to March 31, 2014'
                    assert row['source'] == 'GC-0330 Table 5'
                    assert number(row['count']) == number(source5.cell_value(5 + index, col))
                    assert number(row['percent']) == number(source5.cell_value(5 + index, col + 1))
                    assert row['workforce_availability_percent'] == 'Not applicable'
                    assert row['gap_vs_availability_pp_calculated'] == 'Not applicable'
                    values += 2
                rows_checked += 1
        else:
            assert table['kind'] == 'executives'
            assert table['population_code'] == 'CPA-executives'
            for index, row in enumerate(records, start=7):
                group, total, members, expected_count, share, wfa = [expected.cell(index, col).value for col in range(3, 9)]
                en, fr = group.split(' / ')
                assert row['Designated group (English)'] == en
                assert row['Designated group (French)'] == fr
                assert number(row['Total executives']) == number(total)
                assert number(row['Members']) == number(members)
                assert abs(number(row['Expected number']) - number(expected_count)) < Decimal('.00000001')
                assert number(row['Representation (%)']) == tenth(number(share) * 100)
                assert number(row['Workforce availability estimate (%)']) == tenth(number(wfa) * 100)
                assert number(row['Gap, representation minus workforce availability (percentage points, calculated)']) == tenth((number(share) - number(wfa)) * 100)
                values += 6
                rows_checked += 1

    result = {'status': 'pass', 'tables': len(manifest['tables']), 'rows': rows_checked,
              'numeric_values_checked': values, 'bilingual_source_cells_checked': source_cells,
              'source_files_sha256_checked': len(sources),
              'draft_output_sha256_checked': len(manifest['tables']),
              'drive_csv_cell_hashes_checked': len(manifest['tables']),
              'publication_status': 'draft', 'page_wiring': 'pending',
              'scope': 'Retained workbooks and the five staged CSVs; no live-page or fresh publisher-byte certification.'}
    if args.output:
        args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
