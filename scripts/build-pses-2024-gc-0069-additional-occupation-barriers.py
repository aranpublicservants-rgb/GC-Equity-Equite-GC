"""Extend GC-0069 in the existing bilingual Compare Workplace Barriers reader.

Arguments: pinned national aggregate shard, pinned TBS coding XLSX, current
barrier-comparisons/index.html, detached output directory. This script only
reads public aggregates, never respondent records or departmental shards.
"""
import argparse
import csv
import gzip
import hashlib
from html import escape
from pathlib import Path
import re

from openpyxl import load_workbook

SOURCE = '1bbc177540d91cb2a7934c71457be6cbe0d38d54011a8e78e02b42130717255d'
DOCS = '793ed82c2c8b4ee2b2e7bd09bf57b92cc2b78bb632b1f605a503d1679186a3cd'
SOURCE_ID = 'GC-0069'
FILENAME = 'occupation-barriers-additional.csv'
DATA = 'data/pses-2024-gc-0069-occupation'
EXISTING = ('Q58', 'Q65', 'Q24', 'Q42')
ITEMS = {
    'Q28': ('Support for career goals', 'Soutien aux aspirations professionnelles', 'AGREE', 113),
    'Q47': ('Respect for individual differences', 'Respect des différences individuelles', 'AGREE', 113),
    'Q50': ('Comfort sharing racism concerns with someone in authority', 'Aisance à faire part de préoccupations liées au racisme à une personne en situation d’autorité', 'AGREE', 113),
    'Q72': ('Satisfaction with how racism concerns or complaints are resolved', 'Satisfaction quant au règlement des préoccupations ou des plaintes liées au racisme', 'AGREE', 24),
    'Q81': ('Perception of a psychologically healthy workplace', 'Perception d’un milieu de travail sain sur le plan psychologique', 'AGREE', 113),
    'Q86': ('Whether workplace accommodations were implemented', 'Mise en place de mesures d’adaptation en milieu de travail', 'ANSWER1', 76),
    'Q87': ('Satisfaction with implemented workplace accommodations', 'Satisfaction quant aux mesures d’adaptation mises en place', 'AGREE', 74),
    'Q88': ('Comfort requesting workplace accommodations', 'Aisance à demander des mesures d’adaptation en milieu de travail', 'AGREE', 113),
}
MENU = {
    'Q28': ('Career support', 'Soutien professionnel'),
    'Q47': ('Respect for differences', 'Respect des différences'),
    'Q50': ('Sharing racism concerns', 'Parler des problèmes de racisme'),
    'Q72': ('How racism concerns are handled', 'Règlement des situations de racisme'),
    'Q81': ('Psychological health at work', 'Santé psychologique au travail'),
    'Q86': ('Accommodations put in place', 'Mesures d’adaptation mises en place'),
    'Q87': ('Satisfaction with accommodations', 'Satisfaction quant aux mesures d’adaptation'),
    'Q88': ('Asking for accommodations', 'Demander des mesures d’adaptation'),
}
BASES = {
    'Q72': ('This question was for respondents who identified race as a type of discrimination they experienced at work. It measures satisfaction, not how many people filed complaints or how many concerns were resolved.', 'Cette question s’adressait aux personnes qui avaient indiqué la race comme motif de discrimination vécue au travail. Elle mesure la satisfaction, et non le nombre de plaintes déposées ni le nombre de préoccupations réglées.'),
    'Q86': ('These results are for respondents who requested workplace accommodation measures in the past two years. It does not measure whether everyone who needed accommodation received it.', 'Ces résultats concernent les personnes qui ont demandé des mesures d’adaptation au travail au cours des deux dernières années. Le résultat n’indique pas si toutes les personnes qui en avaient besoin en ont bénéficié.'),
    'Q87': ('These results are for respondents who reported that workplace accommodation measures had been implemented. It measures satisfaction with those measures.', 'Ces résultats concernent les personnes qui ont indiqué que des mesures d’adaptation au travail avaient été mises en place. La question mesure la satisfaction à l’égard de ces mesures.'),
}
QUALIFIERS = {
    'Q50': ('This is about how comfortable respondents said they would feel, not whether they actually shared a concern.', 'Il s’agit du degré d’aisance déclaré, et non du fait d’avoir réellement signalé une préoccupation.'),
    'Q81': ('This is respondents’ perception of their workplace, not a diagnosis or a count of incidents.', 'Il s’agit de la perception des personnes répondantes, et non d’un diagnostic ou d’un décompte d’incidents.'),
    'Q88': ('This is about comfort asking, not whether someone requested or received an accommodation.', 'Il s’agit du degré d’aisance à faire une demande, et non du fait d’avoir demandé ou reçu une mesure d’adaptation.'),
}
HEADER = ['source_id', 'survey_year', 'population_en', 'population_fr', 'question_code',
          'question_en', 'question_fr', 'bycond', 'demcode', 'occupation_en', 'occupation_fr',
          'publisher_field', 'published_percent', 'rounded_responses', 'publisher_status']
SCRIPT_PARENT = '<script defer src="../assets/gc-0069-occupation-barriers.js?v=20261211"></script>'

def checkhash(path, sha):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == sha, path

def read_rows(src, docs):
    checkhash(src, SOURCE)
    checkhash(docs, DOCS)
    wb = load_workbook(docs, read_only=True, data_only=True)
    demo = {r[1]: (str(r[0]), str(r[2]).strip(), str(r[3]).strip())
            for r in wb['DEMCODE'].values if str(r[1]).startswith(('Q101A = ', 'Q101 = '))}
    for key, old, spec in (('Q101A = 033', 'Q101 = 033', ('1225', 'EF', 'EF')),
                           ('Q101A = 035', 'Q101 = 035', ('1227', 'EG', 'EG'))):
        assert key not in demo and demo[old] == spec
        demo[key] = spec
    metric = {r[0]: r for r in wb['POSITIVE_NEUTRAL_NEGATIVE_AGREE'].values if r[0] in ITEMS}
    opts = {r[0]: r for r in wb['RESPONSE OPTIONS DE RÉPONSES'].values if r[0] in ITEMS}
    for q, item in ITEMS.items():
        if item[2] == 'AGREE':
            assert str(metric[q][3]) == str(metric[q][6]) == '1,2', q
        else:
            assert q == 'Q86' and opts[q][1] == 'Yes' and opts[q][11] == 'Oui' and str(metric[q][6]) == '1'
    wb.close()
    rows = {q: [] for q in ITEMS}
    titles = {}
    with gzip.open(src, 'rt', encoding='cp1252', newline='') as f:
        for i, r in enumerate(csv.DictReader(f), 1):
            q, cond = r['QUESTION'], r['BYCOND']
            if q not in rows or not re.fullmatch(r'Q101A = [0-9]{3}', cond):
                continue
            assert r['SURVEYR'] == '2024' and r['LEVEL1ID'] == '00'
            assert all(r[f'LEVEL{j}ID'] == '0' for j in range(2, 6))
            assert (r['DEPT_E'], r['DEPT_F']) == ('Public Service', 'Fonction publique')
            dem, en, fr = demo[cond]
            assert (dem, en, fr) == (r['DEMCODE'], r['DESCRIP_E'].strip(), r['DESCRIP_F'].strip())
            title = (r['TITLE_E'].strip(), r['TITLE_F'].strip())
            assert titles.setdefault(q, title) == title
            col = ITEMS[q][2]
            if col == 'AGREE':
                assert r['AGREE'] == r['POSITIVE'], (q, cond)
            v, n = r[col], r['ANSCOUNT']
            assert (v == 'X' and not n) or (v.isdigit() and 0 <= int(v) <= 100 and n.isdigit() and int(n) > 0), (q, cond)
            rows[q].append((cond, dem, en, fr, v, n))
    assert i == 154008
    groups = {r[0] for r in rows['Q28']}
    assert len(groups) == 121
    assert sum(r[4] == '0' for arr in rows.values() for r in arr) == 3
    for q, arr in rows.items():
        assert len(arr) == 121 and {x[0] for x in arr} == groups
        assert sum(x[4] != 'X' for x in arr) == ITEMS[q][3]
        arr.sort()
    return rows, titles

def save_csv(dst, rows, titles, qs):
    with dst.open('w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(HEADER)
        for q in qs:
            for cond, dem, en, fr, v, n in rows[q]:
                w.writerow([SOURCE_ID, 2024, 'Public Service', 'Fonction publique', q,
                            *titles[q], cond, dem, en, fr, ITEMS[q][2],
                            '' if v == 'X' else v, n, 'suppressed' if v == 'X' else 'published'])

def generate_html(body, rows, titles):
    assert body.count(SCRIPT_PARENT) == 1 and 'data-occ-extension' not in body
    for i, lang in enumerate(('en', 'fr')):
        t = lambda en, fr: (en, fr)[i]
        ident = f'{lang}-occupational-barriers'
        a = body.index(f'<section id="{ident}"')
        b = body.index(f'<h2 id="{lang}-rep">', a)
        original = body[a:b]
        assert original.endswith('</section>\n') and original.count('</select>') == 1
        assert tuple(re.findall(r'data-occ-question="(Q\d+)"', original)) == EXISTING
        opt = '<optgroup label="' + escape(t('More workplace questions', 'Autres questions sur le milieu de travail')) + '">'
        opt += ''.join(f'<option value="{q}">{escape(MENU[q][i])}</option>' for q in ITEMS)
        code_note = '<p>' + escape(t(
            'The tables use the occupational group codes published in the survey data. These codes identify groups, not ranks.',
            'Les tableaux utilisent les codes de groupes professionnels publiés dans les données du sondage. Ces codes identifient des groupes, et non des rangs.')) + '</p>'
        opening = original.index('>', original.index('<h2'))
        close = original.index('</h2>', opening)+len('</h2>')
        with_select = original[:close] + code_note + original[close:]
        with_select = with_select.replace('<select id=',  '<select style="max-width:100%" id=', 1)
        with_select = with_select.replace('</select>', opt + '</optgroup></select>', 1)
        # Place the new per-question sections after the four intact question sections.
        add = []
        for q, item in ITEMS.items():
            short = item[i]
            tid = f'{ident}-{q.lower()}'
            n = item[3]
            measure = t('Agreed', 'D’accord') if item[2] == 'AGREE' else t('Answered yes', 'Ont répondu oui')
            count = t(f'{n} groups with published percentages; {121-n} suppressed.', f'{n} groupes avec pourcentages publiés; {121-n} résultats supprimés.')
            sup = t('Suppressed', 'Supprimé')
            extras = BASES.get(q) or QUALIFIERS.get(q)
            about = f'<p>{escape(extras[i])}</p>' if extras else ''
            tr = []
            for cond, dem, en, fr, v, n in sorted(rows[q], key=lambda r: r[2+i].casefold()):
                lab = (en, fr)[i]
                pct = sup if v == 'X' else v + t('%', '\u00a0%')
                cnt = (f'{int(n):,}'.replace(',', t(',', '\u00a0'))) if n else sup
                tr.append(f'<tr><th scope="row">{escape(lab)}</th><td>{pct}</td><td>{cnt}</td></tr>')
            dl = t('Download this question (CSV, bilingual)', 'Télécharger cette question (CSV bilingue)')
            dl_all_text = t('Download the eight additional questions (CSV, bilingual)', 'Télécharger les huit questions supplémentaires (CSV bilingue)')
            dl_all = f' · <a href="../{DATA}/{FILENAME}" download>{dl_all_text}</a>'
            survey = t('2024 federal public service employee survey', 'sondage auprès des fonctionnaires fédéraux de 2024')
            group = t('Occupational group code', 'Code du groupe professionnel')
            responses = t('Rounded response count', 'Nombre de réponses arrondi')
            add.append(
                f'<section data-occ-question="{q}" data-occ-extension aria-labelledby="{tid}">'
                f'<h3 id="{tid}">{escape(short)}</h3><p>{escape(titles[q][i])}</p>{about}<p>{count}</p>'
                f'<p><a href="../{DATA}/{q.lower()}.csv" download>{dl}</a>{dl_all}</p>'
                f'<div class="scroll" tabindex="0" role="region" aria-labelledby="{tid}-caption" data-no-visual style="max-height:27rem;overflow:auto">'
                f'<table data-no-visual data-gce-local="opt-out"><caption id="{tid}-caption">{escape(short)} ({q}), {survey}</caption>'
                f'<thead><tr><th scope="col">{group}</th><th scope="col">{measure}</th><th scope="col">{responses}</th></tr></thead>'
                '<tbody>' + ''.join(tr) + '</tbody></table></div></section>\n')
        ext = with_select[:-len('</section>\n')] + ''.join(add) + '</section>\n'
        assert all(ext.count(f'data-occ-question="{q}"') == 1 for q in (*EXISTING, *ITEMS))
        body = body[:a] + ext + body[b:]
    return body

def main():
    p = argparse.ArgumentParser(description=__doc__)
    for field in ('source', 'docs', 'base', 'output'):
        p.add_argument(field, type=Path)
    a = p.parse_args()
    rows, titles = read_rows(a.source, a.docs)
    dest = a.output / DATA
    dest.mkdir(parents=True, exist_ok=True)
    save_csv(dest / FILENAME, rows, titles, ITEMS)
    for q in ITEMS:
        save_csv(dest / (q.lower() + '.csv'), rows, titles, (q,))
    html = a.output / 'barrier-comparisons/index.html'
    html.parent.mkdir(parents=True, exist_ok=True)
    html.write_text(generate_html(a.base.read_bytes().decode('utf-8'), rows, titles), encoding='utf-8', newline='')
    for path in sorted([html, *dest.glob('*.csv')]):
        a_bytes = path.read_bytes()
        g = hashlib.sha1(f'blob {len(a_bytes)}\0'.encode() + a_bytes).hexdigest()
        print(g, hashlib.sha256(a_bytes).hexdigest(), path.relative_to(a.output))

if __name__ == '__main__':
    main()
