#!/usr/bin/env python3
"""Build the exact staffing-barrier rows shown beside the relevant group evidence."""
from pathlib import Path
import csv
import gzip
import json

ROOT = Path(__file__).resolve().parents[1]
QUESTIONS = ('STA_14A', 'STA_13', 'STA_01E', 'STA_01F', 'STA_12A', 'STA_12B', 'STA_12D', 'STA_12E')
SOURCES = {
    'indigenous': ('abm_01', 'data/register-gaps-2026-11/u-041b1683aef966ce/cfppsc_snps23.csv.gz'),
    'disability': ('dis_01', 'data/register-gaps-2026-11/u-1f2f11c08dc5336e/cfppsc_snps24.csv.gz'),
}
QUESTION_FILE = 'data/restored/5878befe-05bd-42f0-b8cc-1b081a5d5ea7.csv'

def make(source_paths=None, question_path=None):
    questions = {}
    with (question_path or ROOT / QUESTION_FILE).open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            code = row['question']
            if code in QUESTIONS:
                pair = [row['question_e'], row['question_f']]
                if code in questions and questions[code] != pair:
                    raise ValueError(f'Conflicting survey question {code}')
                questions[code] = pair
    if set(questions) != set(QUESTIONS):
        raise ValueError('Missing official survey question')
    cuts = {}
    groups = {}
    responses = {}
    for name, (field, source) in SOURCES.items():
        published = {}
        with gzip.open(source_paths[name] if source_paths else ROOT / source, 'rt', encoding='utf-8-sig', newline='') as f:
            reader = csv.DictReader(f)
            fields = ['dept_e', 'dept_f', field + '_e', field + '_f', 'question',
                      'question_value_e', 'question_value_f', 'shr_w_resp', 'total_w_resp']
            if set(fields) != set(reader.fieldnames or []):
                raise ValueError(f'Unexpected source schema: {source}')
            for row in reader:
                if None in row or any(row[k] is None for k in fields):
                    raise ValueError(f'Record width mismatch: {source}, line {reader.line_num}')
                if row['question'] not in QUESTIONS:
                    continue
                org = published.setdefault(row['dept_e'], {'fr': row['dept_f'], 'questions': {}})
                if org['fr'] != row['dept_f']:
                    raise ValueError(f'Conflicting organization labels: {row["dept_e"]}')
                rows = org['questions'].setdefault(row['question'], [])
                group = groups.setdefault(tuple(row[k] for k in fields[2:4]), len(groups))
                response = responses.setdefault(tuple(row[k] for k in fields[5:7]), len(responses))
                rows.append([group, response, row['shr_w_resp'], row['total_w_resp']])
        cuts[name] = {'source': source, 'organizations': published}
    return {'questions': {code: questions[code] for code in QUESTIONS}, 'cuts': cuts, 'groups': list(groups), 'responses': list(responses)}

if __name__ == '__main__':
    out = ROOT / 'assets/snps-2025-context-cuts.json'
    out.write_text(json.dumps(make(), ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
