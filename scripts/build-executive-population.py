#!/usr/bin/env python3
"""Build data/executive-population-2010-2026.json for the explorer's
"Executive and non-executive population, 2010 to 2026" view.

Reads the eight Treasury Board files "Population of the federal public service
... March 2026" that are stored unchanged (gzip) in data/register-gaps-2026-11/
and listed in data/register-gaps-manifest.json. Values are copied as published.
Files published with one column per year are listed with a Year column instead,
so every table can be filtered by year; no value is changed, added up or
estimated. A suppressed cell ("*") stays "*".

Usage: build-executive-population.py [--check]
"""
import csv, gzip, hashlib, io, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/executive-population-2010-2026.json'
DATASET = {
    'en': 'https://open.canada.ca/data/en/dataset/3aeb9234-2cce-4495-970e-a177d23199ae',
    'fr': 'https://ouvert.canada.ca/data/fr/dataset/3aeb9234-2cce-4495-970e-a177d23199ae',
}
# (file stem, English title, French title), in display order.
TABLES = [
    ('population-of-the-federal-public-service-by-executive-level-march-2026', 'By executive level', 'Selon le niveau de direction'),
    ('population-of-the-federal-public-service-executives-non-executives-by-department-march-2026', 'Executives and non-executives, by department or agency', 'Cadres et non-cadres, selon le ministère ou l’organisme'),
    ('population-of-the-federal-public-service-by-department-and-executive-level-march-2026', 'By department or agency and executive level', 'Selon le ministère ou l’organisme et le niveau de direction'),
    ('population-of-the-federal-public-service-by-region-of-work-and-executive-level-march-2026', 'By region of work and executive level', 'Selon la région de travail et le niveau de direction'),
    ('population-of-the-federal-public-service-by-province-and-executive-level-march-2026', 'By province or territory of work and executive level', 'Selon la province ou le territoire de travail et le niveau de direction'),
    ('population-of-the-federal-public-service-by-sex-and-executive-level-march-2026', 'By sex and executive level', 'Selon le sexe et le niveau de direction'),
    ('population-of-the-federal-public-service-by-fol-and-executive-level-march-2026', 'By first official language and executive level', 'Selon la première langue officielle et le niveau de direction'),
    ('population-of-the-federal-public-service-by-age-band-and-executive-level-march-2026', 'By age band and executive level', 'Selon la tranche d’âge et le niveau de direction'),
]


def manifest_files():
    man = json.loads((ROOT / 'data/register-gaps-manifest.json').read_text(encoding='utf-8'))
    out = {}
    for item in man['entries']:
        for f in item['files']:
            p = f.get('path', '')
            if f.get('stored') and p.endswith('.csv.gz'):
                out.setdefault(Path(p).name[:-len('.csv.gz')], f)
    return out


def build():
    files = manifest_files()
    tables = []
    for stem, en, fr in TABLES:
        f = files.get(stem)
        if not f:
            sys.exit(f'Not in data/register-gaps-manifest.json: {stem}')
        raw = gzip.decompress((ROOT / f['path']).read_bytes())
        if hashlib.sha256(raw).hexdigest() != f['sha256']:
            sys.exit(f'SHA-256 differs from the manifest: {f["path"]}')
        rows = list(csv.reader(io.StringIO(raw.decode('utf-8-sig'))))
        head = [h.strip() for h in rows[0]]
        body = [r for r in rows[1:] if any(c.strip() for c in r)]
        years = [i for i, h in enumerate(head) if h.isdigit()]
        if years:  # one column per year: list each year on its own row
            keep = [i for i in range(len(head)) if i not in years]
            columns = ['Year'] + [head[i] for i in keep] + ['Number of employees']
            out = [[head[y]] + [r[i] for i in keep] + [r[y]] for y in years for r in body]
        else:
            columns, out = head, body
        tables.append({'id': stem.replace('population-of-the-federal-public-service-', ''), 'en': en, 'fr': fr,
                       'file': f['path'], 'url': f['url'], 'sha256': f['sha256'], 'retrieved': f['retrieved'][:10],
                       'columns': columns, 'rows': out})
    return {'note': 'Treasury Board of Canada Secretariat, Population of the federal public service, March 31, 2010 to 2026. '
                    'Values as published; "*" is a suppressed value. Built by scripts/build-executive-population.py.',
            'dataset': DATASET, 'tables': tables}


def main():
    text = json.dumps(build(), ensure_ascii=False, separators=(',', ':')) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            sys.exit(f'{OUT.relative_to(ROOT)} is out of date: run scripts/build-executive-population.py')
        print('executive population: up to date')
        return
    OUT.write_text(text, encoding='utf-8')
    print(f'wrote {OUT.relative_to(ROOT)} ({len(text):,} bytes)')


if __name__ == '__main__':
    main()
