#!/usr/bin/env python3
"""Build/check small per-organization JSON shards from the approved aggregate CSV."""
import argparse
import base64
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACK = Path('data/pses-2022-23-equity-2026-12')
CSV = PACK / 'pses-2022-23-ee-subgroups-by-department.csv'
OUT = PACK / 'reader-orgs'
PIN = '33326c319e153f4460514703750348641b0029e548858e5d396573fced167012'
SOURCES = Counter({'GC-0061': 17019, 'GC-0062': 11958})
QUESTIONS = {'Q23','Q44','Q46','Q48','Q50','Q51','Q57','Q64','Q71','Q76','Q82','Q83','Q84','Q85','Q86','Q87'}

def build(csv_path):
    data = csv_path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == PIN, 'Unreviewed aggregate change'
    questions, organizations, groups, shards, sources, keys = {}, {}, {}, {}, Counter(), set()
    with csv_path.open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            oid, group, q, reg = (row[k] for k in ('level1_id','demcode','question','register_id'))
            assert re.fullmatch(r'[1-9][0-9]?', oid) and re.fullmatch(r'(?:[0-9]{4}|NA)',group)
            assert row['survey_cycle'] == '2022-23' and q in QUESTIONS and reg in SOURCES
            key = (oid,group,q)
            assert key not in keys, key
            keys.add(key)
            sources[reg] += 1
            value, base = (int(row[k]) for k in ('result_pct','responses'))
            assert 0 <= value <= 100 and base > 0
            labels = [row['organization_en'],row['organization_fr']]
            qlabel = [row[k] for k in ('question_en','question_fr','measure_en','measure_fr')]
            glabel = [row['group_en'],row['group_fr']]
            assert all(labels + qlabel + glabel)
            assert organizations.setdefault(oid,(labels,reg)) == (labels,reg)
            assert questions.setdefault(q,qlabel) == qlabel
            assert groups.setdefault(oid,{}).setdefault(group,glabel) == glabel
            shards.setdefault(oid,[]).append([group,q,value,base])
    assert len(organizations) == len({org[0][0] for org in organizations.values()}) == 68
    assert len(keys) == 28977 and sources == SOURCES and questions.keys() == QUESTIONS
    def encode(content):
        return (json.dumps(content,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    out = {}
    directory = []
    for oid, (labels, reg) in organizations.items():
        rows = shards[oid]
        contents = encode(dict(organization=oid,groups=groups[oid],rows=rows))
        integrity = 'sha256-' + base64.b64encode(hashlib.sha256(contents).digest()).decode('ascii')
        directory.append([oid,*labels,reg,len(rows),integrity])
        out[oid+'.json'] = contents
    out['index.json'] = encode(dict(version=1,rows=len(keys),questions=questions,organizations=directory))
    return out

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--root',type=Path,default=ROOT)
    parser.add_argument('--check',action='store_true')
    args = parser.parse_args()
    files = build(args.root / CSV)
    dest = args.root / OUT
    if args.check:
        assert set(files) == {x.name for x in dest.glob('*.json')}, 'Unexpected/missing shard'
        for name,content in files.items():
            assert (dest/name).read_bytes()==content, name
        print('28,977 exact published rows, 68 organization shards, 16 questions')
    else:
        dest.mkdir(parents=True,exist_ok=True)
        for name,content in files.items(): (dest/name).write_bytes(content)

if __name__=='__main__':
    main()
