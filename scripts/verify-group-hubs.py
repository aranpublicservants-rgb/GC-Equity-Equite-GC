#!/usr/bin/env python3
"""Independent check of the Pride and racialized hubs against the raw source files.

This script does not import the builders. It re-reads the 2024 PSES EEINFODV files and the
TBS files, recomputes every published survey value used by the hubs, and checks the
workforce series. Usage:
  python3 scripts/verify-group-hubs.py --pses-cache DIR
DIR holds the EEINFODV parts as ee24/NN-01.csv.gz (from the pses-data branch).
"""
import argparse
import csv
import gzip
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
HUBS = {
    'pride-fierte': {'2083': 'lgbt', '2084': 'notlgbt', '2085': 'lesbian', '2087': 'gay', '2089': 'bisexual', '2091': 'asexual', '2093': 'pansexual',
                     '2097': 'otherorient', '2095': 'hetero', '2099': 'twospirit', '2101': 'trans', '2103': 'queer', '2105': 'questioning', '2107': 'intersex',
                     '2109': 'otherid', '1941': 'anothergender', '1937': 'woman', '1939': 'man'},
    'racialized-racises': {'2001': 'rac', '2002': 'nonrac', '8515': 'black', '8517': 'eastasian', '8519': 'seasian', '8525': 'southasian', '8523': 'arab',
                           '8527': 'westasian', '8521': 'latin', '8531': 'otherrace', '8529': 'white', '2115': 'racwoman', '2116': 'nonracwoman',
                           '2123': 'racexec', '2124': 'nonracexec'},
}
PAIR = {'pride-fierte': ('2083', '2084'), 'racialized-racises': ('2001', '2002')}


def val(row):
    q = row['QUESTION']
    # Question 77 is rated excellent to poor and has no agreement value; the hubs show POSITIVE.
    raw = row['POSITIVE'].strip() if q == 'Q77' else row['AGREE'].strip()
    if not raw or raw == '9999' or not re.fullmatch(r'-?[\d.]+', raw):
        return None
    return int(float(raw))


def qid(q):
    return 'Q57_1' if q == 'D57_1' else q


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pses-cache', required=True)
    a = ap.parse_args()
    cache = pathlib.Path(a.pses_cache)
    codes = {c: (hub, g) for hub, m in HUBS.items() for c, g in m.items()}
    ps = {hub: {} for hub in HUBS}
    org = {hub: {} for hub in HUBS}
    for part in sorted((cache / 'ee24').glob('*.csv.gz')):
        with gzip.open(part, 'rt', encoding='cp1252', newline='') as f:
            for row in csv.DictReader(f):
                c = row['DEMCODE']
                if c not in codes:
                    continue
                hub, g = codes[c]
                q = qid(row['QUESTION'])
                v = val(row)
                n = row['ANSCOUNT'].strip()
                n = int(float(n)) if re.fullmatch(r'[\d.]+', n) else None
                if row['LEVEL1ID'] in ('00', '0') and row['LEVEL2ID'] == '0':
                    ps[hub].setdefault(q, {})[g] = (v, n)
                elif row['LEVEL2ID'] == '0' and c in PAIR[hub]:
                    org[hub].setdefault(str(int(row['LEVEL1ID'])), {}).setdefault(q, {})['g' if c == PAIR[hub][0] else 'o'] = v
    bad = 0
    for hub in HUBS:
        s = json.load(open(ROOT / hub / 'data/survey-2024.json', encoding='utf-8'))
        checked = 0
        for q, groups in s['r'].items():
            for g, pub in groups.items():
                raw = ps[hub].get(q, {}).get(g)
                pv = pub[0] if pub else None
                rv = raw[0] if raw else None
                checked += 1
                if pv != rv:
                    bad += 1
                    if bad < 20:
                        print('MISMATCH', hub, q, g, 'page', pv, 'raw', rv)
        o = json.load(open(ROOT / hub / 'data/pses-orgs-2024.json', encoding='utf-8'))
        oc = 0
        for d in o['orgs']:
            rawd = org[hub].get(str(int(d['id'])), {})
            for side in ('g', 'o'):
                for q, x in d['pses'].get(side, {}).items():
                    oc += 1
                    rv = rawd.get(q, {}).get(side)
                    if (x[0] if x else None) != rv:
                        bad += 1
                        if bad < 20:
                            print('ORG MISMATCH', hub, d['en'], side, q, x, rv)
        print(f'{hub}: {checked} public service values and {oc} organization values checked against EEINFODV')

    # Workforce series against the TBS representation file held on the site.
    rep = list(csv.DictReader(open(ROOT / 'racialized-racises/data/csv/visible-minorities-representation-2017-2025.csv', encoding='utf-8-sig')))
    src = list(csv.DictReader(open(ROOT / 'data/october-2026/TBS_EE_representation_with_WFA_2017-2025.csv', encoding='utf-8-sig')))
    flat = json.dumps(src)
    for r in rep:
        for k in ('Members of visible minorities', 'All employees'):
            if f'"{r[k]}"' not in flat:
                bad += 1
                print('TBS value not found in source file', r['As of March 31'], k, r[k])
    sub = [r for r in csv.DictReader(open(ROOT / 'racialized-racises/data/csv/visible-minority-subgroups-2017-2025.csv', encoding='utf-8-sig'))]
    for y in {r['As of March 31'] for r in sub}:
        parts = sum(int(r['Employees']) for r in sub if r['As of March 31'] == y and not r['Subgroup'].startswith('All'))
        tot = [int(r['Employees']) for r in sub if r['As of March 31'] == y and r['Subgroup'].startswith('All')][0]
        if parts != tot:
            print(f'note: {y} subgroup counts sum to {parts}, published total {tot} (people can report more than one subgroup, or TBS rounds)')

    # Key sentences on the pages use the same values.
    page = (ROOT / 'racialized-racises/index.html').read_text(encoding='utf-8')
    r = json.load(open(ROOT / 'racialized-racises/data/survey-2024.json', encoding='utf-8'))['r']
    for q in ('Q65', 'Q44c', 'Q24', 'Q51'):
        for g in ('rac', 'nonrac', 'black'):
            if f'{r[q][g][0]}%' not in page:
                bad += 1
                print('page missing', q, g, r[q][g][0])
    if bad:
        print('FAILED', bad)
        sys.exit(1)
    print('ALL CHECKS PASSED')


if __name__ == '__main__':
    main()
