"""Build data/barrier-finder/journey-2024-25.{json,csv} from the hosted copies of
Treasury Board's Employment Equity in the Public Service of Canada 2024-2025 report.

Every value is copied from the published HTML tables (Tables 1, 2, 5, 6 and 7) and the
report's text for Black employees' representation. The English and French tables are
both parsed and must agree. Run: python scripts/build-barrier-finder-data.py
"""
import csv, gzip, hashlib, html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'data' / 'tbs-ee-annual-reports'
OUT = ROOT / 'data' / 'barrier-finder'
FILES = {'en': SRC / '2024-2025-en.html.gz', 'fr': SRC / '2024-2025-fr.html.gz'}
URLS = {
    'en': 'https://www.canada.ca/en/government/publicservice/wellness-inclusion-diversity-public-service/diversity-inclusion-public-service/employment-equity-annual-reports/employment-equity-public-service-canada-2024-2025.html',
    'fr': 'https://www.canada.ca/fr/gouvernement/fonctionpublique/mieux-etre-inclusion-diversite-fonction-publique/diversite-equite-matiere-emploi/equite-emploi-rapports-annuel/equite-emploi-fonction-publique-canada-2024-2025.html',
}
GROUPS = [('women', 'Women', 'Femmes'), ('indigenous', 'Indigenous Peoples', 'Autochtones'),
          ('disability', 'Persons with disabilities', 'Personnes en situation de handicap'),
          ('visible', 'Members of visible minorities', 'Membres des minorités visibles'),
          ('black', 'Black employees', 'Employés noirs')]


def clean(s):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html.unescape(s))).strip()


def tables(lang):
    text = gzip.open(FILES[lang], 'rt', encoding='utf-8').read()
    out = []
    for tb in re.findall(r'<table.*?</table>', text, re.S):
        cap = re.search(r'<caption[^>]*>(.*?)</caption>', tb, re.S)
        rows = [[clean(c) for c in re.findall(r'<t[hd][^>]*>(.*?)</t[hd]>', tr, re.S)]
                for tr in re.findall(r'<tr.*?</tr>', tb, re.S)]
        out.append((clean(cap.group(1)) if cap else '', rows))
    return text, out


def num(s):
    s = s.replace(' ', ' ').replace('%', '').replace(' ', '').replace(',', '.') if re.search(r'\d,\d$', s.replace('%', '').strip()) else s.replace('%', '').replace(',', '').replace(' ', '').replace(' ', '')
    return float(s)


def find(tbls, prefix):
    hits = [rows for cap, rows in tbls if cap.startswith(prefix)]
    if len(hits) != 1:
        sys.exit(f'Expected one table starting {prefix!r}, found {len(hits)}')
    return hits[0]


def rep_table(rows):
    # rows[0] header; then 4 groups in fixed order: rep 2025, WFA 2025, rep 2024, WFA 2024
    vals = {}
    for (key, _, _), row in zip(GROUPS[:4], rows[1:5]):
        vals[key] = [num(x) for x in row[1:5]]
    return vals


def flow_table(rows):
    out = {}
    for row in rows[2:]:
        year = row[0].replace('–', '-')
        if not re.match(r'20\d\d-', year):
            continue
        year = year[:5] + year[-2:] if len(year) == 9 else year  # 2024-2025 -> 2024-25
        cells = row[1:]
        rec = {'all': int(num(cells[0]))}
        for i, (key, _, _) in enumerate(GROUPS):
            rec[key] = [int(num(cells[1 + 2 * i])), num(cells[2 + 2 * i])]
        out[year] = rec
    return out


def build():
    parsed = {}
    for lang in ('en', 'fr'):
        text, tbls = tables(lang)
        t1, t2, t5, t6, t7 = (('Table 1', 'Table 2', 'Table 5', 'Table 6', 'Table 7') if lang == 'en'
                              else ('Tableau 1', 'Tableau 2', 'Tableau 5', 'Tableau 6', 'Tableau 7'))
        flat = clean(text)
        black = re.search(r'Black employees represent (\d+\.\d)% of the CPA' if lang == 'en'
                          else r'(?:employés noirs|Les employés noirs)[^.]{0,80}?(\d+,\d)\s?%', flat)
        parsed[lang] = {'rep': rep_table(find(tbls, t1)), 'exec': rep_table(find(tbls, t2)),
                        'hires': flow_table(find(tbls, t5)), 'promotions': flow_table(find(tbls, t6)),
                        'separations': flow_table(find(tbls, t7)),
                        'black_rep_2025': num(black.group(1)) if black else None}
    en, fr = parsed['en'], parsed['fr']
    for k in en:
        if en[k] != fr[k]:
            sys.exit(f'English and French tables differ for {k}: {en[k]!r} vs {fr[k]!r}')
    if en['black_rep_2025'] is None:
        sys.exit('Could not find the published representation of Black employees')
    return en


def main():
    d = build()
    sha = {lang: hashlib.sha256(p.read_bytes()).hexdigest() for lang, p in FILES.items()}
    stages = []
    def add(code, en_label, fr_label, en_basis, fr_basis, period_en, period_fr, values, kind):
        stages.append({'code': code, 'en': en_label, 'fr': fr_label, 'basis_en': en_basis, 'basis_fr': fr_basis,
                       'period_en': period_en, 'period_fr': period_fr, 'kind': kind, 'values': values})
    g4 = [g[0] for g in GROUPS[:4]]
    add('wfa', 'Workforce availability, core public administration', 'Disponibilité au sein de la population active, administration publique centrale',
        'Table 1, WFA 2025', 'Tableau 1, DPA 2025', 'March 31, 2025', '31 mars 2025',
        {**{k: d['rep'][k][1] for k in g4}, 'black': None}, 'benchmark')
    add('representation', 'Representation, core public administration', 'Représentation, administration publique centrale',
        'Table 1, Representation 2025; Black employees from the report text', 'Tableau 1, Représentation 2025; employés noirs selon le texte du rapport',
        'March 31, 2025', '31 mars 2025', {**{k: d['rep'][k][0] for k in g4}, 'black': d['black_rep_2025']}, 'stock')
    for code, en_l, fr_l, tbl_en, tbl_fr in [('hires', 'Share of all hires', 'Part de toutes les embauches', 'Table 5', 'Tableau 5'),
                                             ('promotions', 'Share of all promotions', 'Part de toutes les promotions', 'Table 6', 'Tableau 6'),
                                             ('separations', 'Share of all separations (departures)', 'Part de tous les départs', 'Table 7', 'Tableau 7')]:
        rec = d[code]['2024-25']
        add(code, en_l, fr_l, tbl_en + ', % of group, 2024-25', tbl_fr + ', % du groupe, 2024-2025', 'Fiscal year 2024-25', 'Exercice 2024-2025',
            {k: rec[k][1] for k, _, _ in GROUPS}, 'flow')
    add('executive_representation', 'Representation among executives', 'Représentation parmi les cadres supérieurs',
        'Table 2, Representation 2025', 'Tableau 2, Représentation 2025', 'March 31, 2025', '31 mars 2025',
        {**{k: d['exec'][k][0] for k in g4}, 'black': None}, 'stock')
    add('executive_wfa', 'Workforce availability for executives', 'Disponibilité au sein de la population active pour les cadres supérieurs',
        'Table 2, WFA 2025', 'Tableau 2, DPA 2025', 'March 31, 2025', '31 mars 2025',
        {**{k: d['exec'][k][1] for k in g4}, 'black': None}, 'benchmark')
    trends = {code: {y: {'all': r['all'], **{k: r[k] for k, _, _ in GROUPS}} for y, r in d[code].items()}
              for code in ('hires', 'promotions', 'separations')}
    out = {
        'title': 'Employee journey by employment equity group, core public administration, 2024-25',
        'title_fr': 'Parcours des employés selon le groupe visé par l’équité en matière d’emploi, administration publique centrale, 2024-2025',
        'publisher': 'Treasury Board of Canada Secretariat', 'publisher_fr': 'Secrétariat du Conseil du Trésor du Canada',
        'report': 'Employment Equity in the Public Service of Canada 2024-2025',
        'report_fr': 'L’équité en matière d’emploi dans la fonction publique du Canada 2024-2025',
        'urls': URLS, 'hosted_copies': {k: str(v.relative_to(ROOT)) for k, v in FILES.items()}, 'sha256': sha,
        'groups': [{'key': k, 'en': e, 'fr': f} for k, e, f in GROUPS],
        'notes': [
            {'en': 'All values are percentages copied from the published report. Hires, promotions and separations are each group’s share of all hires, promotions or separations in the core public administration in the fiscal year.',
             'fr': 'Toutes les valeurs sont des pourcentages copiés du rapport publié. Les embauches, les promotions et les départs représentent la part de chaque groupe dans l’ensemble des embauches, des promotions ou des départs de l’administration publique centrale au cours de l’exercice.'},
            {'en': 'Treasury Board publishes no workforce availability for Black employees because they are not a designated group under the Employment Equity Act. Executive results for Black employees are not in these tables.',
             'fr': 'Le Conseil du Trésor ne publie aucune disponibilité au sein de la population active pour les employés noirs, car ils ne sont pas un groupe désigné en vertu de la Loi sur l’équité en matière d’emploi. Les résultats des cadres supérieurs pour les employés noirs ne figurent pas dans ces tableaux.'},
            {'en': 'Workforce availability for executives is a separate benchmark from availability for the whole core public administration.',
             'fr': 'La disponibilité au sein de la population active pour les cadres supérieurs est un repère distinct de celle de l’ensemble de l’administration publique centrale.'},
        ],
        'stages': stages, 'trends': trends,
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'journey-2024-25.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    with open(OUT / 'journey-2024-25.csv', 'w', newline='', encoding='utf-8-sig') as fh:
        w = csv.writer(fh)
        w.writerow(['measure_en', 'measure_fr', 'period_en', 'period_fr', 'group_en', 'group_fr', 'percent', 'status', 'table_en', 'source_url_en', 'source_url_fr'])
        for s in stages:
            for k, e, f in GROUPS:
                v = s['values'][k]
                w.writerow([s['en'], s['fr'], s['period_en'], s['period_fr'], e, f, '' if v is None else v,
                            'published' if v is not None else 'not published', s['basis_en'], URLS['en'], URLS['fr']])
        for code, label_en, label_fr in [('hires', 'Hires', 'Embauches'), ('promotions', 'Promotions', 'Promotions'), ('separations', 'Separations', 'Départs')]:
            for y, r in trends[code].items():
                for k, e, f in GROUPS:
                    w.writerow([f'{label_en}: share of all (% of group)', f'{label_fr} : part du total (% du groupe)', y, y[:5] + '20' + y[5:] if len(y) == 7 else y,
                                e, f, r[k][1], 'published', {'hires': 'Table 5', 'promotions': 'Table 6', 'separations': 'Table 7'}[code] + f'; number {r[k][0]} of {r["all"]}', URLS['en'], URLS['fr']])
    print('wrote', OUT / 'journey-2024-25.json')


if __name__ == '__main__':
    main()
