"""Build the data files for the Pride (2SLGBTQIA+) and racialized employee hubs.

Usage:
  python scripts/build-group-hubs-data.py --pses-cache DIR

DIR must contain the 2024 PSES parts served from the repository's pses-data branch:
  DIR/ee24/NN-01.csv.gz            pses/pses-2024/EEINFODV/NN-01.csv.gz (all 71 parts)
  DIR/main-principal_0-01.csv.gz   pses/pses-2024/main-principal/0-01.csv.gz
  DIR/EELEVEL2ID_2SLBGTQIA-01.csv.gz, DIR/EELEVEL2ID_Racialized-01.csv.gz
                                   pses/pses-2024/EELEVEL2ID/...
Every other input is read from files already in this repository. Values are copied as
published. Suppressed values (9999 or blank) stay empty and are never reconstructed.
"""
import argparse
import csv
import gzip
import io
import json
import pathlib
import re
import warnings

import openpyxl
import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
warnings.filterwarnings('ignore')

# ---------------------------------------------------------------- question set
THEMES = {
    'car': ('Career and development', 'Carrière et perfectionnement'),
    'inc': ('Inclusion and respect', 'Inclusion et respect'),
    'hd': ('Harassment, discrimination and recourse', 'Harcèlement, discrimination et recours'),
    'ar': ('Anti-racism', 'Lutte contre le racisme'),
    'mh': ('Stress and mental health', 'Stress et santé mentale'),
    'acc': ('Accommodation', 'Mesures d’adaptation'),
    'org': ('Confidence and retention', 'Confiance et maintien en poste'),
}
# Short labels written by this site. Full wording comes from the survey file.
KEY = [
    ('Q43', 'car', 'Department supports career development', 'Le ministère appuie le perfectionnement professionnel'),
    ('Q45', 'car', 'Have opportunities for promotion', 'Ont des possibilités de promotion'),
    ('Q28', 'car', 'Supervisor supports my career goals', 'Le superviseur appuie mes aspirations professionnelles'),
    ('Q09', 'car', 'Receive meaningful recognition', 'Reçoivent une reconnaissance significative'),
    ('Q14', 'car', 'Have input into decisions that affect my work', 'Contribuent aux décisions qui touchent leur travail'),
    ('Q12', 'inc', 'Feel valued at work', 'Se sentent valorisés au travail'),
    ('Q21', 'inc', 'Accepted as an equal member of the team', 'Acceptés comme membres à part entière de l’équipe'),
    ('Q22', 'inc', 'Work unit behaves respectfully', 'L’unité de travail se comporte avec respect'),
    ('Q23', 'inc', 'Coworkers value my ideas and opinions', 'Les collègues valorisent mes idées et opinions'),
    ('Q47', 'inc', 'Department respects individual differences', 'Le ministère respecte les différences individuelles'),
    ('Q48', 'inc', 'Department supports a diverse workforce', 'Le ministère appuie un effectif diversifié'),
    ('Q53', 'inc', 'Department treats me with respect', 'Le ministère me traite avec respect'),
    ('Q58', 'hd', 'Were a victim of harassment (past 12 months)', 'Ont été victimes de harcèlement (12 derniers mois)'),
    ('Q65', 'hd', 'Were a victim of discrimination (past 12 months)', 'Ont été victimes de discrimination (12 derniers mois)'),
    ('Q44c', 'hd', 'Discrimination hurt my career progress', 'La discrimination a nui à ma progression de carrière'),
    ('Q42', 'hd', 'Could start formal recourse without fear of reprisal', 'Pourraient entamer un recours officiel sans crainte de représailles'),
    ('Q63', 'hd', 'Satisfied with how harassment is resolved', 'Satisfaits de la façon dont le harcèlement est réglé'),
    ('Q70', 'hd', 'Satisfied with how discrimination is resolved', 'Satisfaits de la façon dont la discrimination est réglée'),
    ('Q64', 'hd', 'Department works to prevent harassment', 'Le ministère s’efforce de prévenir le harcèlement'),
    ('Q71', 'hd', 'Department works to prevent discrimination', 'Le ministère s’efforce de prévenir la discrimination'),
    ('Q24', 'ar', 'Would feel safe speaking about racism without reprisal', 'Se sentiraient en sécurité de parler de racisme sans représailles'),
    ('Q25', 'ar', 'Could speak about racism without harm to mental health', 'Pourraient parler de racisme sans nuire à leur santé mentale'),
    ('Q50', 'ar', 'Comfortable raising racism with a person in authority', 'À l’aise de signaler le racisme à une personne en autorité'),
    ('Q49', 'ar', 'Department implements anti-racism initiatives', 'Le ministère met en œuvre des initiatives de lutte contre le racisme'),
    ('Q51', 'ar', 'Racism in my department harmed my mental health', 'Le racisme dans mon ministère a nui à ma santé mentale'),
    ('Q52', 'ar', 'Call to Action has had a positive impact', 'L’Appel à l’action a eu une incidence positive'),
    ('Q74', 'mh', 'Work-related stress is high or very high', 'Stress lié au travail élevé ou très élevé'),
    ('Q75', 'mh', 'Feel emotionally drained after work', 'Se sentent épuisés émotionnellement après le travail'),
    ('Q77', 'mh', 'Mental health is excellent or very good', 'Santé mentale excellente ou très bonne'),
    ('Q81', 'mh', 'Workplace is psychologically healthy', 'Milieu de travail sain sur le plan psychologique'),
    ('Q73q', 'mh', 'Harassment or discrimination causes work stress', 'Le harcèlement ou la discrimination causent du stress au travail'),
    ('Q44e', 'acc', 'Accommodation issues hurt my career progress', 'Des problèmes d’adaptation ont nui à ma progression de carrière'),
    ('Q88', 'acc', 'Comfortable requesting accommodation', 'À l’aise de demander des mesures d’adaptation'),
    ('Q34', 'org', 'Confidence in senior management', 'Confiance envers la haute direction'),
    ('Q54', 'org', 'Would recommend department as a great place to work', 'Recommanderaient leur ministère comme excellent milieu de travail'),
    ('Q56', 'org', 'Prefer to stay with department', 'Préfèrent rester dans leur ministère'),
    ('Q57_1', 'org', 'Intend to leave current position within two years', 'Ont l’intention de quitter leur poste d’ici deux ans'),
]
PRIDE_KEY = [k for k in KEY if k[1] != 'ar']
RAC_KEY = KEY

PRIDE_GROUPS = [
    ('2083', 'lgbt', '2SLGBTQIA+', '2ELGBTQIA+'),
    ('2084', 'notlgbt', 'Not 2SLGBTQIA+', 'Non 2ELGBTQIA+'),
    ('2085', 'lesbian', 'Lesbian', 'Lesbienne'),
    ('2087', 'gay', 'Gay', 'Gai'),
    ('2089', 'bisexual', 'Bisexual', 'Bisexuel'),
    ('2091', 'asexual', 'Asexual', 'Asexuel'),
    ('2093', 'pansexual', 'Pansexual', 'Pansexuel'),
    ('2097', 'otherorient', 'Another sexual orientation', 'Autre orientation sexuelle'),
    ('2095', 'hetero', 'Heterosexual', 'Hétérosexuel'),
    ('2099', 'twospirit', 'Two-Spirit', 'Bispirituel'),
    ('2101', 'trans', 'Transgender', 'Transgenre'),
    ('2103', 'queer', 'Queer', 'Queer'),
    ('2105', 'questioning', 'Questioning', 'En questionnement'),
    ('2107', 'intersex', 'Intersex', 'Intersexe'),
    ('2109', 'otherid', 'Another identity', 'Autre identité'),
    ('1941', 'anothergender', 'Another gender', 'Autre genre'),
    ('1937', 'woman', 'Woman', 'Femme'),
    ('1939', 'man', 'Man', 'Homme'),
]
RAC_GROUPS = [
    ('2001', 'rac', 'Racialized', 'Racisés'),
    ('2002', 'nonrac', 'Non-racialized', 'Non racisés'),
    ('8515', 'black', 'Black', 'Noirs'),
    ('8517', 'eastasian', 'East Asian', 'Est-Asiatiques'),
    ('8519', 'seasian', 'Southeast Asian', 'Asiatiques du Sud-Est'),
    ('8525', 'southasian', 'South Asian', 'Sud-Asiatiques'),
    ('8523', 'arab', 'Arab', 'Arabes'),
    ('8527', 'westasian', 'West Asian', 'Asiatiques occidentaux'),
    ('8521', 'latin', 'Latin American', 'Latino-Américains'),
    ('8531', 'otherrace', 'Another racial group', 'Autre groupe racial'),
    ('8529', 'white', 'White', 'Blancs'),
    ('2115', 'racwoman', 'Racialized women', 'Femmes racisées'),
    ('2116', 'nonracwoman', 'Non-racialized women', 'Femmes non racisées'),
    ('2123', 'racexec', 'Racialized executives', 'Cadres racisés'),
    ('2124', 'nonracexec', 'Non-racialized executives', 'Cadres non racisés'),
]


def num(v, count=False):
    if v is None:
        return None
    v = str(v).strip()
    if v in ('', 'NA', '.', 'n/a'):
        return None
    try:
        f = float(v)
    except ValueError:
        return None
    if f == 9999 and not count:
        return None
    return int(f) if f == int(f) else f


def qnorm(q):
    return 'Q57_1' if q in ('D57_1', 'Q57_1') else ('Q57_2' if q in ('D57_2', 'Q57_2') else q)


def strip_q(t):
    return re.sub(r'^(Question\s+[0-9A-Za-z_]+\.\s*)', '', t or '').strip()


def read_ee_part(path):
    with gzip.open(path, 'rt', encoding='cp1252', newline='') as f:
        yield from csv.DictReader(f)


def result_value(row):
    """The share TBS reports as the result (AGREE). Q77 has no AGREE value, so its
    POSITIVE value (excellent or very good) is used."""
    a = num(row.get('AGREE'))
    if a is None and qnorm(row['QUESTION']) == 'Q77':
        a = num(row.get('POSITIVE'))
    return a


def build_question_meta(cache):
    meta = {}
    for row in read_ee_part(cache / 'ee24' / '00-01.csv.gz'):
        q = qnorm(row['QUESTION'])
        if q in meta:
            continue
        meta[q] = {
            'id': q, 'full_en': row['TITLE_E'].strip(), 'full_fr': row['TITLE_F'].strip(),
            'ind_en': row['INDICATORENG'], 'ind_fr': row['INDICATORFRA'],
            'sub_en': row['SUBINDICATORENG'], 'sub_fr': row['SUBINDICATORFRA'],
        }
    order = list(meta)
    ps = {}
    for row in read_ee_part(cache / 'main-principal_0-01.csv.gz'):
        if row['DEMCODE'] == '' and row['SURVEYR'] == '2024':
            ps[qnorm(row['QUESTION'])] = row
    for q, m in meta.items():
        r = ps.get(q)
        pos, neg, agr = (num(r['POSITIVE']), num(r['NEGATIVE']), num(r['AGREE'])) if r else (None, None, None)
        if q == 'Q77':
            d = 'higher'
        elif agr is None or pos is None:
            d = 'neutral'
        elif agr == pos and agr != neg:
            d = 'higher'
        elif agr == neg and agr != pos:
            d = 'lower'
        else:
            d = 'neutral'
        m['dir'] = d
        m['ps'] = (result_value(r), num(r['ANSCOUNT'], True)) if r else (None, None)
    return [meta[q] for q in order]


def build_ps(cache, groups):
    codes = {g[0]: g[1] for g in groups}
    out = {}
    for row in read_ee_part(cache / 'ee24' / '00-01.csv.gz'):
        g = codes.get(row['DEMCODE'])
        if g:
            out.setdefault(qnorm(row['QUESTION']), {})[g] = [result_value(row), num(row['ANSCOUNT'], True)]
    return out


def build_orgs(cache, pair_codes, extra_codes, keyq):
    """Organization-level results for the group pair (and optional subgroups) on key questions."""
    keys = {k[0] for k in keyq}
    codes = dict(pair_codes)
    codes.update(extra_codes)
    orgs = {}
    for part in sorted((cache / 'ee24').glob('*-01.csv.gz')):
        for row in read_ee_part(part):
            lid = str(int(row['LEVEL1ID']))
            if lid == '0':
                continue
            g = codes.get(row['DEMCODE'])
            q = qnorm(row['QUESTION'])
            if not g or q not in keys:
                continue
            o = orgs.setdefault(lid, {'id': lid, 'en': row['DEPT_E'].strip(), 'fr': row['DEPT_F'].strip(), 'pses': {}})
            v = result_value(row)
            n = num(row['ANSCOUNT'], True)
            o['pses'].setdefault(g, {})[q] = [v, n]
    return orgs


def build_branches(path, keyq, outdir, gl):
    keys = {k[0] for k in keyq}
    depts = {}
    data = {}
    with gzip.open(path, 'rt', encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            q = qnorm(row['QUESTION'])
            if q not in keys:
                continue
            d = str(int(float(row['LEVEL1ID'])))
            b = str(int(float(row['LEVEL2ID'])))
            meta = depts.setdefault(d, {'id': d, 'en': row['DEPT_E'].strip(), 'fr': row['DEPT_F'].strip(), 'branches': {}})
            meta['branches'].setdefault(b, {'id': b, 'en': row['UNIT_E'].strip(), 'fr': row['UNIT_F'].strip()})
            grp = row['BYCOND'].strip().endswith('= 1')
            cell = data.setdefault(d, {}).setdefault(b, {}).setdefault(q, [None, None, None, None])
            v = result_value({'AGREE': row['AGREE'], 'POSITIVE': row['MOSTPOS'], 'QUESTION': q})
            n = num(row['ANSCOUNT'], True)
            if grp:
                cell[0], cell[1] = v, n
            else:
                cell[2], cell[3] = v, n
    outdir.mkdir(parents=True, exist_ok=True)
    for old in outdir.glob('*.json'):
        old.unlink()
    idx = []
    for d, meta in sorted(depts.items(), key=lambda x: x[1]['en']):
        rows = data.get(d, {})
        if not any(c[0] is not None for b in rows.values() for c in b.values()):
            continue
        (outdir / f'{d}.json').write_text(json.dumps({'rows': rows}, ensure_ascii=False, separators=(',', ':')))
        idx.append({'id': d, 'en': meta['en'], 'fr': meta['fr'], 'branches': sorted(meta['branches'].values(), key=lambda x: x['en'])})
    return idx


# ---------------------------------------------------------------- 2022 TBS tables
def read_2022_sheet(sheet):
    wb = openpyxl.load_workbook(ROOT / 'data/open-canada-2026-11/pses-2022-2023/pses2022-23-results-tables.xlsx', read_only=True)
    out = []
    parent = None
    for r in wb[sheet].iter_rows(values_only=True):
        if not r or r[0] is None or len(r) < 5:
            continue
        lab = str(r[0]).strip()
        if isinstance(r[0], (int, float)) or re.fullmatch(r'Q?\d+(_\d+)?', lab):
            parent = lab.lstrip('Q')
            key = parent
        elif re.fullmatch(r'[a-z]\.?', lab) and parent:
            key = parent + lab.rstrip('.')
        else:
            continue
        a, b = r[3], r[4]
        if not isinstance(a, (int, float)) and not isinstance(b, (int, float)):
            continue
        out.append({'key22': key, 'en': str(r[1] or '').strip(), 'fr': str(r[2] or '').strip(),
                    'g': a if isinstance(a, (int, float)) else None, 'o': b if isinstance(b, (int, float)) else None})
    return out


def norm_text(t):
    t = strip_q(t).lower()
    t = t.replace('’', "'").replace('…', '...')
    t = re.sub(r'\(.*?\)', '', t)
    t = re.sub(r'[^a-z0-9 ]+', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()


def match_2022(rows22, qmeta):
    """Match 2022 rows to 2024 questions by wording. Only exact normalized matches count."""
    by_text = {}
    for m in qmeta:
        full = m['full_en']
        by_text.setdefault(norm_text(full), m['id'])
        tail = full.split('?')[-1] if '?' in full else None
        if tail and tail.strip():
            by_text.setdefault('TAIL|' + norm_text(full.split('...')[-1] if '...' in full else tail), m['id'])
    out = {}
    parent_text = {}
    for r in rows22:
        if not re.search(r'[a-z]$', r['key22']):
            parent_text[r['key22']] = r['en']
    for r in rows22:
        k = norm_text(r['en'])
        qid = by_text.get(k)
        if not qid and re.search(r'[a-z]$', r['key22']):
            qid = by_text.get('TAIL|' + k)
        if not qid:
            qid = MANUAL_2022.get(r['key22'])
        if qid and qid not in out and not EXCLUDE_2022.match(qid):
            out[qid] = r
    return out


# 2022 rows whose wording changed slightly but whose meaning and response scale did not.
MANUAL_2022 = {'57': 'Q58', '64': 'Q65', '56a': 'Q57_1', '82': 'Q83', '84': 'Q85', '85': 'Q86', '86': 'Q87',
               '89': 'Q90', '90': 'Q91', '91': 'Q92', '92': 'Q93'}
MANUAL_2022.update({f'59{c}': f'Q60{c}' for c in 'abcdefghijklm'})
MANUAL_2022.update({f'65{c}': f'Q66{c}' for c in 'abcdefg'})
MANUAL_2022.update({f'66{c}': f'Q67{c}' for c in 'abcdefghijklm'})
MANUAL_2022.update({f'67{c}': f'Q68{c}' for c in 'acdefghi'})
MANUAL_2022.update({f'68{c}': f'Q69{c}' for c in 'abcdefghijklmnop'})
# In 2022, TBS counted only "to a large extent" and "to a very large extent" for these items; in 2024
# the affirmative share also includes moderate and small extents. They are not comparable.
EXCLUDE_2022 = re.compile(r'^Q(19|44|73)[a-z]$')


# ---------------------------------------------------------------- TBS workforce tables
def tbs_sub_b():
    s = gzip.open(ROOT / 'data/tbs-source-pages-2026-11-30/sub-b-en.html.gz', 'rt').read()
    heads = re.findall(r'Members of visible minorities \(as of\s*([A-Za-z]+ \d+, \d{4})', re.sub(r'<[^>]+>|\s+', ' ', s))
    tables = pd.read_html(io.StringIO(s))
    years = [int(h[-4:]) for h in heads]
    out = {}
    for y, t in zip(years, tables):
        t.columns = [' | '.join(dict.fromkeys(str(x).replace('Asian. North', 'Asian, North') for x in c)) for c in t.columns]
        out[y] = t
    return out


def clean_int(v):
    s = str(v).replace(',', '').replace(' ', '').strip()
    return int(float(s)) if re.fullmatch(r'-?\d+(\.\d+)?', s) else None


def clean_float(v):
    s = str(v).replace(',', '.').replace('%', '').strip()
    return float(s) if re.fullmatch(r'-?\d+(\.\d+)?', s) else None


SUB_COLS = [
    ('Black', 'Black', 'Noirs'), ('Chinese', 'Chinese', 'Chinois'), ('South Asian/ East Indian', 'South Asian or East Indian', 'Sud-Asiatiques ou Indiens de l’Est'),
    ('Non-White West Asian, North African or Arab', 'Non-White West Asian, North African or Arab', 'Asiatiques occidentaux, Nord-Africains ou Arabes non blancs'),
    ('Person of Mixed Origin', 'Person of mixed origin', 'Personnes d’origine mixte'), ('Filipino', 'Filipino', 'Philippins'),
    ('Non-White Latin American', 'Non-White Latin American', 'Latino-Américains non blancs'), ('Southeast Asian', 'Southeast Asian', 'Asiatiques du Sud-Est'),
    ('Korean', 'Korean', 'Coréens'), ('Japanese', 'Japanese', 'Japonais'), ('Other Visible Minority Group', 'Other visible minority group', 'Autre groupe de minorités visibles'),
]


def name_clean(s):
    s = re.sub(r'(Table \d+ )?Footnote\s*[\w*]+', '', str(s))
    return re.sub(r'\s+', ' ', s).strip()


def write_csv(path, header, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(header)
        for r in rows:
            w.writerow(['' if v is None else v for v in r])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pses-cache', required=True)
    args = ap.parse_args()
    cache = pathlib.Path(args.pses_cache)
    qmeta = build_question_meta(cache)
    qids = [m['id'] for m in qmeta]
    themes_of = {k[0]: k[1] for k in KEY}

    def question_list(keyq):
        lab = {k[0]: k for k in keyq}
        out = []
        for m in qmeta:
            if m['id'] in lab:
                k = lab[m['id']]
                out.append({'id': m['id'], 't': k[1], 'dir': m['dir'], 'en': k[2], 'fr': k[3], 'full_en': m['full_en'], 'full_fr': m['full_fr']})
        out.sort(key=lambda x: [k[0] for k in keyq].index(x['id']))
        return out

    all_q = [{'id': m['id'], 'dir': m['dir'], 'full_en': m['full_en'], 'full_fr': m['full_fr'],
              'ind_en': m['ind_en'], 'ind_fr': m['ind_fr'], 'sub_en': m['sub_en'], 'sub_fr': m['sub_fr'],
              'ps': m['ps']} for m in qmeta]

    for hub, groups, pair, extra, keyq, l2file in (
        ('pride-fierte', PRIDE_GROUPS, {'2083': 'g', '2084': 'o'}, {}, PRIDE_KEY, 'EELEVEL2ID_2SLBGTQIA-01.csv.gz'),
        ('racialized-racises', RAC_GROUPS, {'2001': 'g', '2002': 'o'}, {c: k for c, k, _, _ in RAC_GROUPS[2:11]}, RAC_KEY, 'EELEVEL2ID_Racialized-01.csv.gz'),
    ):
        base = ROOT / hub / 'data'
        base.mkdir(parents=True, exist_ok=True)
        ps = build_ps(cache, groups)
        survey = {'groups': [{'id': k, 'code': c, 'en': e, 'fr': f} for c, k, e, f in groups],
                  'themes': {k: {'en': v[0], 'fr': v[1]} for k, v in THEMES.items()},
                  'key': [k[0] for k in keyq], 'q': all_q, 'r': ps}
        (base / 'survey-2024.json').write_text(json.dumps(survey, ensure_ascii=False, separators=(',', ':')))
        # CSV of every question for every group
        hdr = ['Question', 'Question (FR)', 'Better direction'] + [f'{e} (%)' for _, _, e, _ in groups] + [f'{e} (respondents)' for _, _, e, _ in groups] + ['All respondents (%)']
        rows = []
        for m in all_q:
            r = ps.get(m['id'], {})
            rows.append([m['full_en'], m['full_fr'], m['dir']] + [(r.get(k) or [None, None])[0] for _, k, _, _ in groups] + [(r.get(k) or [None, None])[1] for _, k, _, _ in groups] + [m['ps'][0]])
        write_csv(base / 'csv' / 'pses2024-all-questions-by-group.csv', hdr, rows)
        orgs = build_orgs(cache, pair, extra, keyq)
        (base / 'pses-orgs-2024.json').write_text(json.dumps({'q': question_list(keyq), 'themes': survey['themes'], 'orgs': sorted(orgs.values(), key=lambda o: o['en'])}, ensure_ascii=False, separators=(',', ':')))
        idx = build_branches(cache / l2file, keyq, base / 'branches', None)
        (base / 'branches' / 'index.json').write_text(json.dumps({'depts': idx, 'q': question_list(keyq), 'themes': survey['themes']}, ensure_ascii=False, separators=(',', ':')))
        print(hub, 'orgs', len(orgs), 'branch depts', len(idx))

    # ------------------------------------------------ 2022 to 2024 comparisons
    ps_years = {}
    for row in read_ee_part(cache / 'main-principal_0-01.csv.gz'):
        if row['DEMCODE'] == '' and row['SURVEYR'] in ('2022', '2024'):
            ps_years.setdefault(qnorm(row['QUESTION']), {})[row['SURVEYR']] = num(row['AGREE'])
    for hub, sheets in (
        ('pride-fierte', [('2SLGBTQIA+ vs Non-2SLGBTQIA+', 'lgbt', '2SLGBTQIA+', '2ELGBTQIA+'), ('Two-spirit_Deux Esprits', 'twospirit', 'Two-Spirit', 'Bispirituel'),
                          ('Lesbian_Lesbienne', 'lesbian', 'Lesbian', 'Lesbienne'), ('Gay_Gai', 'gay', 'Gay', 'Gai'), ('Bisexual_Bisexuelle', 'bisexual', 'Bisexual', 'Bisexuel'),
                          ('Transgender_Transgenre', 'trans', 'Transgender', 'Transgenre'), ('Queer_Queer', 'queer', 'Queer', 'Queer'),
                          ('Questioning_En Questionnement', 'questioning', 'Questioning', 'En questionnement'), ('Intersex_Intersexuée', 'intersex', 'Intersex', 'Intersexe'),
                          ('Asexual_Asexuelle', 'asexual', 'Asexual', 'Asexuel'), ('Another Identity_Autre Identité', 'otherid', 'Another identity', 'Autre identité'),
                          ('Another Gender_Autre Genre', 'anothergender', 'Another gender', 'Autre genre')]),
        ('racialized-racises', [('Racialized_Racialisés', 'rac', 'Racialized', 'Racisés'), ('Black_Noir', 'black', 'Black', 'Noirs'),
                                ('East-SE Asian_Est-Asiatique SE', 'eseasian', 'East or Southeast Asian', 'Est-Asiatiques ou Asiatiques du Sud-Est'),
                                ('Latino-Latina-Latinx ', 'latin', 'Latino, Latina or Latinx', 'Latino, Latina ou Latinx'),
                                ('Middle Eastern_Moyen Oriental', 'mideast', 'Middle Eastern', 'Moyen-Orientaux'), ('South Asian_Sud Asiatique', 'southasian', 'South Asian', 'Sud-Asiatiques'),
                                ('White_Blanc', 'white', 'White', 'Blancs'), ('Racialized-Non_Racialisé-Non', 'racwoman', 'Racialized women', 'Femmes racisées'),
                                ('EX Racialized_Cadres Racialisés', 'racexec', 'Racialized executives', 'Cadres racisés')]),
    ):
        res = {'groups': [], 'r': {}, 'ps': ps_years}
        for sheet, gid, en, fr in sheets:
            rows22 = read_2022_sheet(sheet)
            matched = match_2022(rows22, qmeta)
            res['groups'].append({'id': gid, 'en': en, 'fr': fr, 'sheet': sheet, 'matched': len(matched)})
            for qid, r in matched.items():
                res['r'].setdefault(qid, {})[gid] = [r['g'], r['o']]
        (ROOT / hub / 'data' / 'survey-2022.json').write_text(json.dumps(res, ensure_ascii=False, separators=(',', ':')))
        hdr = ['2024 question', 'Question 2024 (FR)'] + [x for _, gid, en, _ in sheets for x in (f'{en}, 2022 (%)', f'Comparator in TBS table, 2022 (%)')]
        rows = []
        for m in qmeta:
            if m['id'] in res['r']:
                rows.append([m['full_en'], m['full_fr']] + [x for _, gid, _, _ in sheets for x in (res['r'][m['id']].get(gid) or [None, None])])
        write_csv(ROOT / hub / 'data' / 'csv' / 'pses2022-tbs-tables-matched-to-2024.csv', hdr, rows)
        print(hub, '2022 matched', [(g['id'], g['matched']) for g in res['groups']])

    # ------------------------------------------------ racialized: TBS workforce
    rac = ROOT / 'racialized-racises' / 'data'
    rep = list(csv.DictReader(open(ROOT / 'data/october-2026/TBS_EE_representation_with_WFA_2017-2025.csv', encoding='utf-8')))
    wfa_by_year = {2025: 22.7, 2024: 22.7, 2023: 17.3, 2022: 17.2, 2021: 15.3, 2020: 15.3, 2019: 15.3, 2018: 13.0, 2017: 13.0}
    # The WFA mapping above is the one printed in the TBS sub-group page headings (checked below).
    sub = tbs_sub_b()
    s_txt = re.sub(r'<[^>]+>|\s+', ' ', gzip.open(ROOT / 'data/tbs-source-pages-2026-11-30/sub-b-en.html.gz', 'rt').read())
    for y, w in wfa_by_year.items():
        m = re.search(r'as of\s*March 31, %d\s*\).{0,40}?Workforce Availability[^:]*:\s*([\d.]+)%%' % y, s_txt)
        assert m and float(m.group(1)) == w, (y, m.group(1) if m else None)
    rows = []
    for r in rep:
        if r['row_type'] != 'representation':
            continue
        y = int(r['period_or_benchmark'][-4:])
        rows.append([y, int(r['all_employees_number']), int(r['members_of_visible_minorities_number']), float(r['members_of_visible_minorities_pct']), wfa_by_year[y]])
    rows.sort()
    write_csv(rac / 'csv' / 'visible-minorities-representation-2017-2025.csv',
              ['As of March 31', 'All employees', 'Members of visible minorities', 'Representation (%)', 'Workforce availability (%)'], rows)
    # subgroups: total row of each year
    sub_rows = []
    org_sub = {}
    for y, t in sorted(sub.items()):
        name_col = t.columns[0]
        tot = None
        for _, rr in t.iterrows():
            nm = name_clean(rr[name_col])
            if nm.lower().startswith('all departments') or nm.lower() in ('total', 'all departments and agencies', 'public service'):
                tot = rr
            elif y == 2025 and nm:
                org_sub[nm] = rr
        if tot is None:
            tot = t.iloc[-1]
        all_n = clean_int(tot[[c for c in t.columns if c.startswith('All employees')][0]])
        for key, en, fr in SUB_COLS:
            ncol = [c for c in t.columns if c.startswith(key + ' |') and c.endswith('Number')][0]
            pcol = [c for c in t.columns if c.startswith(key + ' |') and c.endswith('%')][0]
            sub_rows.append([y, en, fr, clean_int(tot[ncol]), clean_float(tot[pcol]), all_n])
        vcols = [c for c in t.columns if c.startswith('Members of visible minorities |')]
        sub_rows.append([y, 'All members of visible minorities', 'Ensemble des membres des minorités visibles', clean_int(tot[vcols[0]]), clean_float(tot[vcols[1]]), all_n])
    write_csv(rac / 'csv' / 'visible-minority-subgroups-2017-2025.csv',
              ['As of March 31', 'Subgroup', 'Sous-groupe', 'Employees', 'Share of all employees (%)', 'All employees'], sub_rows)
    print('sub-b total row check', [r for r in sub_rows if r[0] == 2025][-1])
    # departmental representation + WFA (TBS) and subgroup counts 2025
    dep = json.load(open(ROOT / 'data/tbs-departmental-representation-2017-2025.json'))
    dep_rows = []
    for nm, d in dep['orgs'].items():
        v = d.get('v', {}).get('2025')
        b = d.get('b', {}).get('2025')
        if not v:
            continue
        dep_rows.append({'en': nm, 'fr': d.get('fr') or nm, 'n': v[0], 'vm_n': v[1], 'vm': v[2], 'wfa': v[3],
                         'black_n': b[1] if b else None, 'black': b[2] if b else None,
                         'trend': {y: d['v'][y][2] for y in sorted(d['v'])}})
    json.dump({'source': dep['pages']['v'], 'orgs': sorted(dep_rows, key=lambda x: x['en'])}, open(rac / 'tbs-departments-2025.json', 'w'), ensure_ascii=False)
    write_csv(rac / 'csv' / 'visible-minorities-by-department-2025.csv',
              ['Department or agency', 'All employees', 'Members of visible minorities', 'Representation (%)', 'Departmental workforce availability (%)', 'Black employees', 'Black employees (%)'],
              [[d['en'], d['n'], d['vm_n'], d['vm'], d['wfa'], d['black_n'], d['black']] for d in sorted(dep_rows, key=lambda x: x['en'])])
    # subgroup distribution by department 2025
    srows = []
    t = sub[2025]
    for _, rr in t.iterrows():
        nm = name_clean(rr[t.columns[0]])
        if not nm or nm == 'nan' or clean_int(rr[[c for c in t.columns if c.startswith('All employees')][0]]) is None:
            continue
        line = [nm, clean_int(rr[[c for c in t.columns if c.startswith('All employees')][0]])]
        for key, en, fr in SUB_COLS:
            pcol = [c for c in t.columns if c.startswith(key + ' |') and c.endswith('%')][0]
            line.append(clean_float(rr[pcol]))
        vcols = [c for c in t.columns if c.startswith('Members of visible minorities |')]
        line.append(clean_float(rr[vcols[1]]))
        srows.append(line)
    write_csv(rac / 'csv' / 'visible-minority-subgroups-by-department-2025.csv',
              ['Department or agency', 'All employees'] + [f'{en} (%)' for _, en, _ in SUB_COLS] + ['Members of visible minorities (%)'], srows)
    # EE annual report 2024-25: hires, promotions, separations, occupational groups, executives
    s = gzip.open(ROOT / 'data/tbs-ee-annual-reports/2024-2025-en.html.gz', 'rt').read()
    ts = pd.read_html(io.StringIO(s))
    hps = []
    for kind, t in (('Hires', ts[5]), ('Promotions', ts[6]), ('Separations', ts[7])):
        for _, rr in t.iterrows():
            vals = list(rr.values)
            hps.append([kind, vals[0], clean_int(vals[1]), clean_int(vals[8]), clean_float(vals[9]), clean_int(vals[10]), clean_float(vals[11])])
    write_csv(rac / 'csv' / 'visible-minorities-hires-promotions-separations-2016-2025.csv',
              ['Movement', 'Fiscal year', 'All employees', 'Members of visible minorities', 'Members of visible minorities (%)', 'Black employees', 'Black employees (%)'], hps)
    occ = []
    for _, rr in ts[3].iterrows():
        vals = list(rr.values)
        vm = re.match(r'([\d.]+)%\s*\[([-\d.]+)\]', str(vals[4]))
        bl = re.match(r'([\d.]+)%\s*\[([-\d.]+)\]', str(vals[5]))
        occ.append([vals[0], float(vm.group(1)), float(vm.group(2)), float(bl.group(1)), float(bl.group(2))])
    write_csv(rac / 'csv' / 'visible-minorities-largest-occupational-groups-2025.csv',
              ['Occupational group', 'Members of visible minorities (%)', 'Members of visible minorities: change from 2024 (points)', 'Black employees (%)', 'Black employees: change from 2024 (points)'], occ)
    print('rac workforce done', len(hps), len(occ), len(srows))


if __name__ == '__main__':
    main()
