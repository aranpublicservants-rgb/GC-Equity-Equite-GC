"""2024 PSES results for 2SLGBTQIA+ employees by racial group and by Indigenous group.

The figures are read at build time from the "Intersectional results (PSES 2024)" view of the GC Equity data
explorer (explorer.html, object INX), so the hub pages and the explorer always show the same numbers. The explorer
attributes them to the 2024 Public Service Employee Survey results published by the Treasury Board of Canada
Secretariat. They are favourable-response shares, framed so that a higher value is more favourable, with
approximate respondent counts.
"""
import json
import re

from group_hub_lib import ROOT, S, P, esc, pe, pf, ne, nf, td_pct, th_row, section, h3, srcline, src

QORDER = ['Q24', 'Q25', 'Q50', 'Q49', 'Q52', 'Q72', 'Q51', 'Q44c', 'Q44d', 'Q44e']


def load():
    s = (ROOT / 'explorer.html').read_text(encoding='utf-8')
    i = s.index('var INX = ') + len('var INX = ')
    inx, _ = json.JSONDecoder().raw_decode(s[i:])
    labels = {}
    for q in QORDER:
        m = re.search(r'\n ' + q + r':\{en:"([^"]+)",fr:"([^"]+)"\}', s)
        labels[q] = (m.group(1), json.loads('"' + m.group(2) + '"'))
    return inx, labels


def table(T, inx, labels, key, cap, note, csv_name):
    st = inx['sets'][key]
    cols = st['cols']
    head = [('Question (favourable answer)', 'Question (réponse favorable)')]
    for c in cols:
        head.append((f'{c["en"]} (n≈{ne(c["n"])})', f'{c["fr"]} (n≈{nf(c["n"])})', 2 if c['k'] == 'White' else None))
    rows, csvr = [], []
    for q in QORDER:
        vals = st['q'].get(q)
        if not vals:
            continue
        en, fr = labels[q]
        rows.append('<tr>' + th_row(en, fr, f' <span class="qid">{q}</span>') + ''.join(td_pct(v, 2 if cols[i]['k'] == 'White' else None) for i, v in enumerate(vals)) + '</tr>')
        csvr.append([q, en, fr] + vals)
    return T.table(cap[0], cap[1], head, rows, wide=True, note=note, csv_name=csv_name,
                   csv_header=['Question', 'Favourable answer', 'Réponse favorable'] + [f'{c["en"]} 2SLGBTQIA+ (%), n≈{c["n"]}' for c in cols], csv_rows=csvr)


def parts(T):
    inx, labels = load()
    rac, ind = inx['sets']['lgb_rac'], inx['sets']['lgb_ind']
    rc = {c['k']: i for i, c in enumerate(rac['cols'])}
    ic = {c['k']: i for i, c in enumerate(ind['cols'])}

    def rv(q, k):
        return rac['q'][q][rc[k]]

    def iv(q, k):
        return ind['q'][q][ic[k]]
    racial = [k for k in rc if k != 'White']
    # The finding below holds only if every racialized group is below White 2SLGBTQIA+ respondents on these four questions.
    for q in ('Q24', 'Q25', 'Q50', 'Q51'):
        assert all(rv(q, k) < rv(q, 'White') for k in racial), q
    low24 = min(racial, key=lambda k: rv('Q24', k))
    low51 = min(racial, key=lambda k: rv('Q51', k))
    note = ('Share giving the most favourable answer, so a higher value is better for every row. For questions about harm, such as racism and mental health, the favourable answer is the one saying no harm occurred. Results for satisfaction with how racism complaints are resolved are low for every group; the source does not say whether people who made no complaint are in the base. Counts (n) are approximate. Small groups are less reliable; “Not published” marks a suppressed result. These figures come from the GC Equity data explorer, which attributes them to the 2024 Public Service Employee Survey results of the Treasury Board of Canada Secretariat. They are not in the open data files used elsewhere on this page, so they use a different measure and cannot be compared with the other tables here.',
            'Part des répondants ayant donné la réponse la plus favorable; un résultat plus élevé est donc préférable pour chaque ligne. Pour les questions sur un préjudice, comme le racisme et la santé mentale, la réponse favorable est celle qui indique l’absence de préjudice. Les résultats sur la satisfaction quant au règlement des plaintes de racisme sont faibles pour tous les groupes; la source ne précise pas si les personnes n’ayant pas déposé de plainte sont incluses dans la base. Les nombres (n) sont approximatifs. Les petits groupes sont moins fiables; « Non publié » indique un résultat supprimé. Ces chiffres proviennent de l’explorateur de données Équité GC, qui les attribue aux résultats du Sondage auprès des fonctionnaires fédéraux de 2024 du Secrétariat du Conseil du Trésor du Canada. Ils ne figurent pas dans les fichiers de données ouvertes utilisés ailleurs sur cette page; ils reposent donc sur une autre mesure et ne peuvent pas être comparés aux autres tableaux.')
    t_rac = table(T, inx, labels, 'lgb_rac', ('2SLGBTQIA+ employees by racial group: anti-racism and career questions, 2024 survey', 'Employés 2ELGBTQIA+ selon le groupe racial : questions sur la lutte contre le racisme et la carrière, sondage de 2024'), note, 'pses2024-2slgbtqia-by-racial-group.csv')
    t_ind = table(T, inx, labels, 'lgb_ind', ('2SLGBTQIA+ employees by Indigenous group: anti-racism and career questions, 2024 survey', 'Employés 2ELGBTQIA+ selon le groupe autochtone : questions sur la lutte contre le racisme et la carrière, sondage de 2024'),
                  (note[0] + ' The Inuit group is very small (about 30 respondents).', note[1] + ' Le groupe inuit est très petit (environ 30 répondants).'), 'pses2024-2slgbtqia-by-indigenous-group.csv')
    REN = {'Black': ('Black', 'noirs'), 'East Asian': ('East Asian', 'est-asiatiques'), 'South Asian': ('South Asian', 'sud-asiatiques'), 'Southeast Asian': ('Southeast Asian', 'asiatiques du Sud-Est'),
           'West Asian': ('West Asian', 'asiatiques occidentaux'), 'Arab': ('Arab', 'arabes'), 'Latin American': ('Latin American', 'latino-américains')}
    body = (P(f'Among 2SLGBTQIA+ employees, {pe(rv("Q24", low24))} of {REN[low24][0]} respondents would feel safe speaking about racism in their work unit without fear of reprisal, compared with {pe(rv("Q24", "White"))} of White 2SLGBTQIA+ respondents. {pe(rv("Q51", low51))} of {REN[low51][0]} 2SLGBTQIA+ respondents said racism had not harmed their mental health, compared with {pe(rv("Q51", "White"))} of White 2SLGBTQIA+ respondents. {pe(rv("Q44c", "Black"))} of Black 2SLGBTQIA+ respondents said discrimination had not held back their career ({pe(rv("Q44c", "White"))} for White 2SLGBTQIA+ respondents).',
              f'Parmi les employés 2ELGBTQIA+, {pf(rv("Q24", low24))} des répondants {REN[low24][1]} se sentiraient en sécurité de parler de racisme dans leur unité de travail sans crainte de représailles, comparativement à {pf(rv("Q24", "White"))} des répondants 2ELGBTQIA+ blancs. {pf(rv("Q51", low51))} des répondants 2ELGBTQIA+ {REN[low51][1]} ont dit que le racisme n’avait pas nui à leur santé mentale, comparativement à {pf(rv("Q51", "White"))} des répondants 2ELGBTQIA+ blancs. {pf(rv("Q44c", "Black"))} des répondants 2ELGBTQIA+ noirs ont dit que la discrimination n’avait pas freiné leur carrière ({pf(rv("Q44c", "White"))} pour les répondants 2ELGBTQIA+ blancs).')
            + t_rac
            + P(f'Among Indigenous 2SLGBTQIA+ employees, {pe(iv("Q24", "First Nations"))} of First Nations and {pe(iv("Q24", "Métis"))} of Métis respondents would feel safe speaking about racism without fear of reprisal. The Inuit result was {pe(iv("Q24", "Inuk (Inuit)"))}, from about 30 respondents, so it is less reliable. {pe(iv("Q51", "First Nations"))} of First Nations 2SLGBTQIA+ respondents said racism had not harmed their mental health, compared with {pe(rv("Q51", "White"))} of White 2SLGBTQIA+ respondents.',
                f'Parmi les employés 2ELGBTQIA+ autochtones, {pf(iv("Q24", "First Nations"))} des répondants des Premières Nations et {pf(iv("Q24", "Métis"))} des répondants métis se sentiraient en sécurité de parler de racisme sans crainte de représailles. Le résultat des répondants inuits était de {pf(iv("Q24", "Inuk (Inuit)"))}, à partir d’environ 30 répondants; il est donc moins fiable. {pf(iv("Q51", "First Nations"))} des répondants 2ELGBTQIA+ des Premières Nations ont dit que le racisme n’avait pas nui à leur santé mentale, comparativement à {pf(rv("Q51", "White"))} des répondants 2ELGBTQIA+ blancs.')
            + t_ind
            + P('The same tables are in the <a href="../explorer.html#intersect">data explorer</a>, with the full wording of each question.',
                'Les mêmes tableaux se trouvent dans l’<a href="../explorer.html#intersect">explorateur de données</a>, avec le libellé complet de chaque question.')
            + srcline('src-inx24', 'GC Equity data explorer, Intersectional results (PSES 2024), attributed there to the 2024 Public Service Employee Survey results (Treasury Board of Canada Secretariat)', 'Explorateur de données Équité GC, Résultats intersectionnels (SAFF 2024), attribués aux résultats du Sondage auprès des fonctionnaires fédéraux de 2024 (Secrétariat du Conseil du Trésor du Canada)'))
    out = {'html': h3('int-pses', 'Workplace experience of racialized and Indigenous 2SLGBTQIA+ employees, 2024 survey', 'Expérience au travail des employés 2ELGBTQIA+ racisés et autochtones, sondage de 2024') + body,
           'finding': (f'Every racialized 2SLGBTQIA+ group gave less favourable answers than White 2SLGBTQIA+ employees on feeling safe to speak about racism and on the effect of racism on their mental health. {pe(rv("Q24", low24))} of {REN[low24][0]} 2SLGBTQIA+ respondents would feel safe speaking about racism without fear of reprisal, compared with {pe(rv("Q24", "White"))} of White 2SLGBTQIA+ respondents, and {pe(rv("Q51", low51))} said racism had not harmed their mental health ({pe(rv("Q51", "White"))}). <a href="#int-pses">See racialized and Indigenous 2SLGBTQIA+ employees</a>.',
                       f'Chaque groupe 2ELGBTQIA+ racisé a donné des réponses moins favorables que les employés 2ELGBTQIA+ blancs sur le sentiment de sécurité pour parler de racisme et sur l’effet du racisme sur leur santé mentale. {pf(rv("Q24", low24))} des répondants 2ELGBTQIA+ {REN[low24][1]} se sentiraient en sécurité de parler de racisme sans crainte de représailles, comparativement à {pf(rv("Q24", "White"))} des répondants 2ELGBTQIA+ blancs, et {pf(rv("Q51", low51))} ont dit que le racisme n’avait pas nui à leur santé mentale ({pf(rv("Q51", "White"))}). <a href="#int-pses">Voir les employés 2ELGBTQIA+ racisés et autochtones</a>.'),
           'rac_table': t_rac, 'low24': low24,
           'source': src('src-inx24', 'GC Equity data explorer: Intersectional results (PSES 2024)', 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/explorer.html#intersect',
                         'Explorateur de données Équité GC : Résultats intersectionnels (SAFF 2024)', 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/explorer.html?lang=fr#intersect',
                         ('Compiled on the GC Equity site; attributed there to the Treasury Board of Canada Secretariat', 'Compilé sur le site Équité GC; attribué à cet endroit au Secrétariat du Conseil du Trésor du Canada'),
                         ('2024 Public Service Employee Survey', 'Sondage auprès des fonctionnaires fédéraux de 2024'), ('Public service-wide respondents', 'Répondants de l’ensemble de la fonction publique'),
                         ('Favourable-response shares for ten anti-racism and career questions, for 2SLGBTQIA+ respondents by racial group and by Indigenous group, with approximate counts. The specific published table behind these figures is not among the open data files held on this site.',
                          'Parts de réponses favorables pour dix questions sur la lutte contre le racisme et la carrière, pour les répondants 2ELGBTQIA+ selon le groupe racial et le groupe autochtone, avec des nombres approximatifs. Le tableau publié précis d’où proviennent ces chiffres ne figure pas parmi les fichiers de données ouvertes conservés sur ce site.'))}
    return out
