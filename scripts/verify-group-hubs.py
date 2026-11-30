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


def check_snps():
    """Recompute the Pride hub's staffing survey figures from the raw PSC files."""
    from decimal import Decimal, ROUND_HALF_UP
    rg = ROOT / 'data/register-gaps-2026-11'
    d = json.load(open(ROOT / 'pride-fierte/data/snps-sogi.json', encoding='utf-8'))
    bad = checked = 0

    def load(rel):
        return list(csv.DictReader(gzip.open(rg / rel, 'rt', encoding='utf-8-sig')))

    def pct(rows, dept, col, grp, q, answers, one_decimal=False):
        sel = [r for r in rows if r['dept_e'] == dept and (col is None or r[col] == grp) and r['question'] == q]
        tot = [r for r in sel if r['question_value_e'] == 'All respondents']
        if not tot or not tot[0]['total_w_resp'].strip():
            return None
        share = sum(Decimal(r['shr_w_resp']) for r in sel if r['question_value_e'] in answers)
        count = sum(int(r['total_w_resp']) for r in sel if r['question_value_e'] in answers)
        total = int(tot[0]['total_w_resp'])
        if one_decimal:
            return float((100 * share).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP))
        val = Decimal(100 * count) / total if total >= 2000 else 100 * share
        return int(val.quantize(Decimal(1), rounding=ROUND_HALF_UP))
    y = d['y2025']
    agree = ['To a moderate extent', 'To a great extent']
    ans = {'STA_14A': ['Yes'], 'STA_13': ['Yes'], 'STA_01E': agree, 'STA_01F': agree, 'STA_01A': agree, 'STA_09C': ['Yes'], 'STA_04': ['Yes']}
    files = {'orient': ('u-1f6059cc279a04b5/cfppsc_snps18.csv.gz', 'gdr_11A_e'), 'ident': ('u-969fabf4c089fd6c/cfppsc_snps19.csv.gz', 'gdr_11B_e')}
    cache = {k: load(f) for k, (f, _) in files.items()}
    for g in y['groups']:
        if g['kind'] == 'all':
            continue
        col = files[g['kind']][1]
        for q, a in ans.items():
            mine = pct(cache[g['kind']], 'Federal Public Service', col, g['en'], q, a)
            pub = (y['ps'].get(g['id'], {}).get(q) or [None])[0]
            checked += 1
            if mine != pub:
                bad += 1
                print('SNPS MISMATCH', g['en'], q, pub, mine)
    for key, rel, col in (('vmsub', 'u-ef5190c33dd0919e/cfppsc_snps22.csv.gz', 'pg_05_e'), ('indsub', 'u-041b1683aef966ce/cfppsc_snps23.csv.gz', 'abm_01_e')):
        rows = load(rel)
        for s in y['inter'][key]:
            for q in y['inter']['options']:
                mine = pct(rows, 'Federal Public Service', col, s['en'], q, ['Selected'], True)
                pub = (s['r'].get(q) or [None])[0]
                checked += 1
                if mine != pub:
                    bad += 1
                    print('SUBGROUP MISMATCH', s['en'], q, pub, mine)
    rows = list(csv.DictReader(gzip.open(rg / 'u-8a4016ff8d2c3856/cfppsc_snps18.csv.gz', 'rt', encoding='utf-8-sig')))
    ans23 = {'sta_57': ['Yes'], 'sta_56': ['Yes'], 'sta_10a_e': agree, 'sta_10a_a': agree, 'sta_38c': ['Yes'], 'sta_20': ['Yes'], 'sta_66': agree}
    for g, lab in (('lgbt', 'Identifies as 2SLGBTQIA+'), ('notlgbt', 'Does not identify as 2SLGBTQIA+'), ('all', 'All respondents')):
        for q, a in ans23.items():
            mine = pct(rows, 'Federal public service', 'gdrplus_fl_e', lab, q, a)
            pub = (d['y2023']['ps'].get(g, {}).get(q) or [None])[0]
            checked += 1
            if mine != pub:
                bad += 1
                print('2023 MISMATCH', g, q, pub, mine)
    # The 2025 open data must agree with Table 16 of the PSC report, which was transcribed separately.
    t16 = json.load(open(ROOT / 'data/psc/snps-2025-report-tables.json', encoding='utf-8'))['tables']['t16']['rows']
    for g, row in t16.items():
        if g in y['ps'] and row[0] is not None:
            checked += 1
            if y['ps'][g]['STA_14A'][0] != row[0]:
                bad += 1
                print('REPORT MISMATCH', g, row[0], y['ps'][g]['STA_14A'][0])
    print(f'staffing survey: {checked} Pride hub values recomputed from the PSC files and the report')
    return bad


def check_inx():
    """The Pride hub's 2SLGBTQIA+ by racial and Indigenous group tables must match the data explorer exactly."""
    src = (ROOT / 'explorer.html').read_text(encoding='utf-8')
    i = src.index('var INX = ') + len('var INX = ')
    inx, _ = json.JSONDecoder().raw_decode(src[i:])
    bad = checked = 0
    for key, name in (('lgb_rac', 'pses2024-2slgbtqia-by-racial-group.csv'), ('lgb_ind', 'pses2024-2slgbtqia-by-indigenous-group.csv')):
        rows = list(csv.reader(open(ROOT / 'pride-fierte/data/csv' / name, encoding='utf-8-sig')))
        st = inx['sets'][key]
        for r in rows[1:]:
            want = st['q'][r[0]]
            got = [None if x == '' else int(x) for x in r[3:]]
            checked += len(want)
            if got != want:
                bad += 1
                print('EXPLORER MISMATCH', key, r[0], got, want)
    print(f'explorer intersections: {checked} Pride hub values match the data explorer')
    return bad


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
    bad += check_snps()
    bad += check_inx()
    if bad:
        print('FAILED', bad)
        sys.exit(1)
    print('ALL CHECKS PASSED')


if __name__ == '__main__':
    main()
