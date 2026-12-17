"""Regenerate the neutral-response asset from the pinned public extract.

Run from the repository root:
  python scripts/build-executive-neutral-2024.py --source racialized-executives/pses-executives.csv \
    --workbook data/open-canada-2026-11/pses-2024/pses2024-supporting-documentation.xlsx \
    --meta public-service-employee-survey/data/meta.json > /tmp/executive-neutral-2024.json
"""
import argparse
from collections import Counter
import csv
import hashlib
import io
import json
from pathlib import Path

import openpyxl

SOURCE_SHA = '15e225735889417fd3a1d45eca0c2813e3c5a64b6600bda736b304f16c1f3467'
DOC_SHA = '793ed82c2c8b4ee2b2e7bd09bf57b92cc2b78bb632b1f605a503d1679186a3cd'
G = ('EEDV_95 = 1', 'EEDV_95 = 2')
LINK = '7f625e97-9d02-4c12-a756-1ddebb50e69f'

def read_pinned(path, expected_hash):
    b = path.read_bytes()
    if hashlib.sha256(b).hexdigest() != expected_hash:
        raise ValueError(f'Unexpected source version: {path}')
    return b

def build(current_meta, publisher_formatted_csv, supporting_workbook):
    meta = json.loads(current_meta)
    orgs = {(o['en'], o['fr']): o['id'] for o in meta['orgs']}
    questions = {q['id'] for q in meta['questions']}
    book = openpyxl.load_workbook(io.BytesIO(supporting_workbook), read_only=True, data_only=True)
    code = {r[1]: (r[0], r[2], r[3]) for r in book['DEMCODE'].values if r[1] in G}
    assert code == {G[0]:(2123,'Racialized, Executives','Racialisé, cadres'),
                    G[1]:(2124,'Non-racialized, Executives','Non-racialisé, cadres')}
    valid = {r[0] for r in book['POSITIVE_NEUTRAL_NEGATIVE_AGREE'].values if r[4]==3}
    book.close()
    rows = csv.DictReader(io.StringIO(publisher_formatted_csv.decode('utf-8-sig'), newline=''))
    payload, rendered_codes, counts, seen = {}, set(), Counter(), set()
    for row in rows:
        g, q, v = row['group_code'], row['question'], row['neutral']
        if g not in G:
            continue
        assert row['source_file'] == 'EEINFODV.csv' and row['year']=='2024'
        assert (row['group_en'], row['group_fr']) == code[g][1:]
        org = orgs[row['department_en'], row['department_fr']]
        key = (org, q, g)
        assert key not in seen
        seen.add(key)
        if v == '9999':
            counts[g, 'unavailable'] += 1
            continue
        assert q in valid and q in questions
        rendered_codes.add(q)
        slot = payload.setdefault(org, {}).setdefault(q,[None,None])
        if v == 'X':
            assert not row['anscount']
            slot[G.index(g)] = ['X', None]
            counts[g, 'suppressed'] += 1
        else:
            assert v.isdecimal() and 0 <= int(v) <= 100 and row['anscount'].isdecimal()
            slot[G.index(g)] = [int(v),int(row['anscount'])]
            counts[g, 'published'] += 1
    assert len(rendered_codes)==79
    assert counts == {(G[0],'published'):2144,(G[1],'published'):4550,
                      (G[0],'suppressed'):2833,(G[1],'suppressed'):901,
                      (G[0],'unavailable'):8064,(G[1],'unavailable'):8832}, counts
    assert payload['00']['Q24']==[[10,805],[6,4275]]
    assert payload['00']['Q72']==[['X',None],[27,65]]
    assert payload['02']['Q72']==[[11,10],['X',None]]
    assert 'Q58' not in payload['00'] and 'Q65' not in payload['00']
    return dict(rows=payload, questions=sorted(rendered_codes))

def run(args):
    source = read_pinned(args.source, SOURCE_SHA)
    documentation = read_pinned(args.workbook, DOC_SHA)
    payload = build(args.meta.read_bytes(), source, documentation)
    print(json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(',', ':')))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    for flag in ('source', 'workbook', 'meta'):
        cli.add_argument('--' + flag, type=Path, required=True)
    run(cli.parse_args())
