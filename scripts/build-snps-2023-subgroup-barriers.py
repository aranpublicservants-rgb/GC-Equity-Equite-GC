"""Create a detached compact 2023 advertised staffing barriers witness."""
import argparse
import csv
import gzip
import hashlib
import json
import re
from decimal import Decimal
from collections import defaultdict
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--snps21', required=True, type=Path, help='Verified gzip archive of CFPPSC_SNPS21')
parser.add_argument('--snps23', required=True, type=Path, help='Verified gzip archive of CFPPSC_SNPS23')
parser.add_argument('--snps07', required=True, type=Path, help='Verified gzip archive of CFPPSC_SNPS07')
parser.add_argument('--snps20', required=True, type=Path, help='Verified gzip archive of CFPPSC_SNPS20')
parser.add_argument('--output', default=Path(__file__).resolve().parent.parent / 'data/snps-2023-subgroup-barriers.json', type=Path)
args = parser.parse_args()
raw_inputs = {21: args.snps21, 23: args.snps23, 7: args.snps07, 20: args.snps20}
if not __debug__:
    raise RuntimeError("Do not disable source verification")

specs = {
    'racialized': ('GC-0140', 21, 'pg_05', 451308, '1629080d8cd47f081d555d671640adc82b7515cabcb4e3358d6590676e55ca2d', 11, 202),
    'disability': ('GC-0142', 23, 'dis_01', 533364, '5a3b7442cbc7cb26506ff9169c3d48e331f659dbf88aed6808672f01bd7696ae', 13, 289),
    'region': ('GC-0127', 7, 'region1', 328224, '4582fdd68c2c411d3d987094acad36c148d5f77ad318cca0113e87959029fad5', 8, 428),
    'religion': ('GC-0139', 20, 'pg_08', 492336, 'aaae1f4a03254e280a614ca57174340a264cd3a8d8513f5fa934dfceec3812e0', 12, 464),
}
answer_labels = (
    ('Yes', 'Oui'),
    ('No', 'Non'),
    ("Don't know", 'Je ne sais pas'),
    ('All respondents', 'Tous les répondants'),
)
orgs, result = {}, {}
for family, (source, number, dim, count, digest, group_count, publication_count) in specs.items():
    with gzip.open(raw_inputs[number], 'rb') as binary:
        assert hashlib.file_digest(binary, 'sha256').hexdigest() == digest
    seen = defaultdict(dict)
    groups = {}
    with gzip.open(raw_inputs[number], 'rt', encoding='utf-8-sig', newline='') as stream:
        reader = csv.DictReader(stream)
        assert reader.fieldnames == ['dept_f', 'dept_e', f'{dim}_f', f'{dim}_e', 'question', 'question_value_f', 'question_value_e', 'shr_w_resp','total_w_resp']
        for n, row in enumerate(reader, 1):
            if row['question'] != 'sta_57':
                continue
            org, fr_org = row['dept_e'], row['dept_f']
            group, fr_group = row[f'{dim}_e'], row[f'{dim}_f']
            assert orgs.setdefault(org, fr_org) == fr_org and groups.setdefault(group, fr_group) == fr_group
            label = (row['question_value_e'], row['question_value_f'])
            assert label in answer_labels
            index = answer_labels.index(label)
            cells = seen[org, group]
            assert index not in cells
            p, w = row['shr_w_resp'].strip(), row['total_w_resp'].strip()
            if p or w:
                assert re.fullmatch(r'(?:0(?:\.\d{1,3})?|1(?:\.0{1,3})?)', p)
                assert re.fullmatch(r'(?:0|[1-9]\d*)', w)
                cells[index] = [int(Decimal(p) * 1000), int(w)]
            else:
                cells[index] = None
        assert n == count
    assert len(groups) == group_count and len(seen) == 78 * group_count
    assert set(seen) == {(org, group) for org in orgs for group in groups}
    assert all(set(c) == {0, 1, 2, 3} for c in seen.values())
    assert all(all(x is None for x in v.values()) or all(x is not None for x in v.values()) for v in seen.values())
    assert sum(v[0] is not None for v in seen.values()) == publication_count
    payload = []
    for i, o in enumerate(sorted(orgs)):
        for j, g in enumerate(sorted(groups)):
            values = seen[o,g]
            if values[0] is None:
                payload.append(None)
                continue
            if values[3][1] == 0:
                assert family in ('region', 'religion') and all(v == [0, 0] for v in values.values())
                # Published literal zero weights, but a percentage has no base.
                payload.append([0] * 7)
                continue
            assert values[3][0]==1000 and values[3][1] > 0
            assert 998<=sum(values[a][0] for a in (0,1,2))<=1002
            assert all(values[a][1]<=values[3][1] for a in (0,1,2))
            payload.append([*(values[a][0] for a in (0,1,2)), values[3][1], *(values[a][1] for a in (0,1,2))])
    result[family] = {'source':source, 'groups':sorted(groups.items()), 'rows':payload}
output = {'version':1, 'question':'sta_57', 'period_start':'2022-09-16', 'period_end':'2023-09-15', 'scale':1000, 'organizations':sorted(orgs.items()), 'answer_labels':answer_labels, 'families':result}
args.output.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
for heading,o in result.items():
    entries = [x for x in o['rows'] if x is not None]
    print(heading,o['source'],'published-share',3*len(entries),'weighted bases',len(entries),'suppressed pairs',o['rows'].count(None), 'literal zeros',sum(x[:3].count(0) for x in entries))
