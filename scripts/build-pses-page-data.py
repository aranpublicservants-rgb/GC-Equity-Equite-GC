#!/usr/bin/env python3
"""Build the data for public-service-employee-survey/ from published 2024 PSES files.

Usage: build-pses-page-data.py <dir holding the pses-data branch "pses" folder> [--check]

Sources (pses-data branch, byte-for-byte parts of the open.canada.ca files):
  subset 7   all respondents for every published organizational unit
  EEINFODV   public service and organization results by employee group
Question wording and answer labels: pses2024-supporting-documentation.xlsx.
History is read from the checked files in assets/department-survey-trends/ and
assets/department-group-trends/. Values are copied as published. 9999 and blank
stay empty. Nothing is averaged or recalculated.
"""
import csv, gzip, io, json, re, sys
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public-service-employee-survey/data'
SRC = Path(sys.argv[1]) / 'pses/pses-2024'
CHECK = '--check' in sys.argv

# published label, French label, family
GROUPS = [(*x.split('|'), fam) for fam, items in [
 ('women', 'Woman|Femme;Man|Homme;Another gender|Autre genre'),
 ('indigenous', 'Indigenous|Autochtone;Non-Indigenous|Non-Autochtone;First Nation|Premières Nations;Métis|Métis;Inuk (Inuit)|Inuk (Inuit)'),
 ('disability', 'Person with a disability|Personne en situation de handicap;Person without a disability|Personne sans handicap;'
  + ';'.join(f'Person with a {a} disability|Handicap : {b}' for a, b in [('seeing','vision'),('hearing','audition'),('speech or communication','parole ou communication'),('mobility','mobilité'),('flexibility','flexibilité'),('dexterity','dextérité'),('mental health-related','santé mentale'),('sensory or environmental','sensoriel ou environnemental'),('pain-related','douleur'),('cognitive','cognitif'),('learning','apprentissage'),('memory','mémoire'),('developmental','développement')])
  + ';Person with a chronic health condition|Problème de santé chronique;Person with a disability n.i.e.|Autre handicap'),
 ('racialized', 'Racialized|Personne racisée;Non-racialized|Personne non racisée;Black|Noir;East Asian|Asiatique de l’Est;South Asian|Sud-Asiatique;Southeast Asian|Asiatique du Sud-Est;West Asian|Asiatique occidental;Arab|Arabe;Latin American|Latino-Américain;Another racial group|Autre groupe racial;White|Blanc'),
 ('2slgbtqia', '2SLGBTQIA+|2ELGBTQIA+;Not 2SLGBTQIA+|Non 2ELGBTQIA+;Two-Spirit|Bispirituel;Lesbian|Lesbienne;Gay|Gai;Bisexual|Bisexuel;Pansexual|Pansexuel;Queer|Queer;Asexual|Asexuel;Transgender|Transgenre;Intersex|Intersexué;Questioning|En questionnement;Another sexual orientation|Autre orientation sexuelle;Another identity|Autre identité;Heterosexual|Hétérosexuel'),
 ('combined', 'Indigenous, Woman|Femme autochtone;Racialized, Woman|Femme racisée;Person with a disability, Woman|Femme en situation de handicap;Executive combined|Cadres supérieurs;Executives, Woman|Femmes cadres;Indigenous, Executives|Cadres autochtones;Racialized, Executives|Cadres racisés;Person with a disability, Executives|Cadres en situation de handicap;Middle managers|Cadres intermédiaires;Non-Middle managers|Autres que cadres intermédiaires'),
] for x in items.split(';')]

def rows(path):
    with gzip.open(path, 'rt', encoding='windows-1252', newline='') as f:
        yield from csv.DictReader(f)

def num(v):
    v = (v or '').strip()
    if v in ('', '9999'): return None
    if v in ('X', '*'): return 'X'   # suppressed by the publisher
    return int(v)

wb = openpyxl.load_workbook(ROOT/'data/open-canada-2026-11/pses-2024/pses2024-supporting-documentation.xlsx', read_only=True)
text = {r[0]: (r[1], r[2]) for r in wb['QUESTIONS'].iter_rows(values_only=True) if r[0]}
options, scaled = {}, set()
for r in wb['RESPONSE OPTIONS DE RÉPONSES'].iter_rows(min_row=2, values_only=True):
    if r[0]:
        en = [x for x in r[1:8] if x]; fr = [x for x in r[11:18] if x]
        assert len(en) == len(fr), r[0]
        options[r[0]] = (en, fr)
        # Only questions whose published labels include positive and negative totals.
        if r[8] and r[9]: scaled.add(r[0])

def qkey(q):
    m = re.match(r'[QD](\d+)(.*)', q)
    return (int(m[1]), m[2])

codes = set()
units, allcells, groupcells, orgs = {}, {}, {}, {}
for path in sorted((SRC/'subset-7-sous-ensemble-7').glob('*.csv.gz')):
    for x in rows(path):
        if x['SURVEYR'] != '2024' or x['QUESTION'] not in options: continue
        o = x['LEVEL1ID']; codes.add(x['QUESTION'])
        levels = [x[f'LEVEL{i}ID'] for i in range(2, 6)]
        key = '.'.join(v for v in levels if v != '0')
        # The organization name is the one on its whole-organization rows. In code 95 the
        # unit rows carry the name of each micro-organization instead.
        if not key: orgs[o] = (x['DESCRIP_E'], x['DESCRIP_F']) if o in ('00', '95') else (x['DEPT_E'], x['DEPT_F'])
        if key: units.setdefault(o, {})[key] = (x['DESCRIP_E'], x['DESCRIP_F'])
        cell = [num(x[f'ANSWER{i}']) for i in range(1, 8)] + [num(x['POSITIVE']), num(x['NEGATIVE']), num(x['ANSCOUNT'])]
        slot = allcells.setdefault(o, {}).setdefault(key, {})
        assert slot.get(x['QUESTION'], cell) == cell, (path.name, o, key, x['QUESTION'])
        slot[x['QUESTION']] = cell
wanted = {g[0] for g in GROUPS}
seen = set()
for path in sorted((SRC/'EEINFODV').glob('*.csv.gz')):
    for x in rows(path):
        g = x['DESCRIP_E']
        if x['SURVEYR'] != '2024' or g not in wanted or x['QUESTION'] not in options: continue
        if any(x[f'LEVEL{i}ID'] != '0' for i in range(2, 6)): continue
        o = x['LEVEL1ID']; codes.add(x['QUESTION']); seen.add(g)
        orgs.setdefault(o, (x['DEPT_E'], x['DEPT_F']))
        cell = [num(x[f'ANSWER{i}']) for i in range(1, 8)] + [num(x['POSITIVE']), num(x['NEGATIVE']), num(x['ANSCOUNT'])]
        slot = groupcells.setdefault(o, {}).setdefault(g, {})
        assert slot.get(x['QUESTION'], cell) == cell, (path.name, o, g, x['QUESTION'])
        slot[x['QUESTION']] = cell
assert not wanted - seen, wanted - seen
order = sorted(codes, key=qkey)

outputs = {}
def emit(name, obj):
    raw = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()
    outputs[name] = gzip.compress(raw, 9, mtime=0) if name.endswith('.gz') else raw

for o in sorted(orgs):
    pick = lambda d: [d.get(q) for q in order]
    us = units.get(o, {})
    emit(f'org-{o}.json.gz', {
        'units': [[k, us[k][0], us[k][1]] for k in sorted(us)],
        'all': {k: pick(v) for k, v in sorted(allcells.get(o, {}).items())},
        'groups': {g[0]: pick(groupcells[o][g[0]]) for g in GROUPS if g[0] in groupcells.get(o, {})},
    })

# History
pages = json.loads((ROOT/'assets/department-pages.json').read_text())
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower().replace('é', 'e'))
history = {}
for f in sorted((ROOT/'assets/department-survey-trends').glob('*.json')):
    d = json.loads(f.read_text())
    if 'rows' in d: history[d['organization']] = d
ps, psg, qinfo = {}, {}, {}
def merge(store, key, vals):
    for year, v in vals.items():
        old = store.setdefault(key, {}).get(year)
        assert old is None or old[:2] == v[:2], ('public service values differ', key, year, old, v)
        store[key][year] = v
for d in history.values():
    for r in d['rows']:
        qinfo[r['q']] = {'field': r['field'], 'en': r['en'], 'fr': r['fr']}
        merge(ps, r['q'], r.get('ps', {}))
glabels = {}
for f in sorted((ROOT/'assets/department-group-trends').glob('*.json')):
    d = json.loads(f.read_text())
    for g in d.get('groups', []):
        glabels.setdefault(g['group'], {'fr': g['fr'], 'published': {}})['published'].update(g['published'])
        for r in g['rows']:
            merge(psg, g['group'] + '|' + r['q'], r.get('ps', {}))
emit('history-public-service.json', {'questions': qinfo, 'all': ps, 'groups': psg, 'groupLabels': glabels})

names = {}
def pagename(pid):
    html = (ROOT/pid/'index.html').read_text()
    return pid
for o, (en, fr) in orgs.items():
    names[norm(en)] = o
slug = {}
cross = {'cirnac': 'crownindigenousrelationsandnorthernaffairscanada',
         'women-and-gender-equality-canada': 'womenandgenderequalitycanada'}
for pid in history:
    words = norm(pid.replace('-', ' '))
    hit = names.get(words) or names.get(cross.get(pid, ''))
    if not hit:
        bag = lambda s: sorted(t for t in re.split(r'[^a-z]+', s.lower()) if t not in ('', 'of', 'the', 'and', 'canada', 'for', 'office', 's'))
        m = [o for o, (en, fr) in orgs.items() if bag(en) == bag(pid)]
        hit = m[0] if len(m) == 1 else None
    if hit: slug[hit] = pid

for o, pid in {'01': 'cra', '02': 'esdc', '03': 'dnd', '05': 'dfo', '16': 'rcmp', '17': 'isc',
               '40': 'elections-canada', '44': 'registrar-of-the-supreme-court-of-canada'}.items():
    assert pid in history and o in orgs
    slug[o] = pid
assert len(set(slug.values())) == len(slug)
branch = json.loads(re.search(r'<script type="application/json" id="eq-branch-meta">(.*?)</script>', (ROOT/'explorer.html').read_text(), re.S)[1])
emit('meta.json', {
    'questions': [{'id': q, 'en': text[q][0], 'fr': text[q][1], 'a': options[q][0], 'af': options[q][1], 'scale': q in scaled} for q in order],
    'orgs': [{'id': o, 'en': orgs[o][0], 'fr': orgs[o][1], 'history': slug.get(o),
              'units': len(units.get(o, {}))} for o in sorted(orgs)],
    'groups': [{'id': a, 'fr': b, 'family': c} for a, b, c in GROUPS],
    'branchGroups': branch['demographics'],
    'branchQuestions': [q['id'] for q in branch['questions']],
    'branchOrgs': [{'id': d['id'], 'branches': [[b['id'], b['en'], b['fr']] for b in d['branches']]} for d in branch['departments']],
})
print('organizations', len(orgs), 'questions', len(order), 'history matched', len(slug), 'of', len(history),
      'unmatched', sorted(set(history) - set(slug.values())))
if CHECK:
    bad = [n for n, b in outputs.items() if not (OUT/n).exists() or (OUT/n).read_bytes() != b]
    assert not bad, bad
    print('data files are current')
else:
    OUT.mkdir(parents=True, exist_ok=True)
    for n, b in outputs.items(): (OUT/n).write_bytes(b)
    print('wrote', len(outputs), 'files', sum(map(len, outputs.values())))
