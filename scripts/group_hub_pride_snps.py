"""Pride hub: staffing survey open data by sexual orientation, identity and 2SLGBTQIA+ identity, and the
intersections with visible minority and Indigenous subgroups. Called from build_pride() in build-group-hubs-pages.py.
Data: pride-fierte/data/snps-sogi.json, built by scripts/build-pride-snps-data.py."""
import json
import re
import unicodedata

from group_hub_lib import (ROOT, S, P, UL, esc, pe, pf, ne, nf, dec, td_pct, td_num, th_row, section, h3, details, srcline, src)

HUB = ROOT / 'pride-fierte'
NB = ' '
ALIAS = {'libraryandarchivesofcanada': 'libraryandarchivescanada', 'veteranaffairscanada': 'veteransaffairscanada',
         'officeofthechiefelectoralofficerelectionscanada': 'officeofthechiefelectoralofficer'}


def key(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = re.sub(r'[^a-z]', '', ''.join(c for c in s if not unicodedata.combining(c)))
    return ALIAS.get(s, s)


def d1(v, lang):
    """One-decimal percentage as published."""
    return (dec(v, 1, 'en') + '%') if lang == 'en' else (dec(v, 1, 'fr') + NB + '%')


def td1(v, n=None):
    if v is None:
        return '<td class="num np" data-sort="">' + S('Not published', 'Non publié') + '</td>'
    return f'<td class="num" data-sort="{v}">' + S(d1(v, 'en'), d1(v, 'fr')) + '</td>'


FR_ADJ = {'Korean': 'coréens', 'Japanese': 'japonais', 'Inuk (Inuit)': 'inuits', 'Southeast Asian': 'asiatiques du Sud-Est', 'West Asian': 'asiatiques occidentaux', 'Filipino': 'philippins'}


def joinl(items, word):
    return items[0] if len(items) == 1 else ', '.join(items[:-1]) + f' {word} ' + items[-1]


def parts(T, pses_orgs, inx_html=''):
    D = json.load(open(HUB / 'data/snps-sogi.json', encoding='utf-8'))
    y25, y23 = D['y2025'], D['y2023']
    ps, gl = y25['ps'], y25['groups']
    TS = y25['twospirit_iid']
    G = {g['id']: g for g in gl}
    sg = [g for g in gl if g['id'] != 'all']
    orient = [g for g in gl if g['kind'] == 'orient']
    ident = [g for g in gl if g['kind'] == 'ident']

    def v(g, q):
        x = ps.get(g, {}).get(q)
        return x[0] if x else None

    def n(g, q):
        x = ps.get(g, {}).get(q)
        return x[1] if x else None

    out = {}

    # ------------------------------------------------ staffing by orientation and identity (open data)
    Q = y25['questions']
    cols = [('Respondent group', 'Groupe de répondants')] + [(Q[q]['en'], Q[q]['fr'], 1) for q in Q]
    rows, last = [], None
    for g in gl:
        if g['kind'] != last:
            lab = {'all': ('All respondents', 'Ensemble des répondants'), 'orient': ('Sexual orientation', 'Orientation sexuelle'), 'ident': ('Identity', 'Identité')}[g['kind']]
            rows.append(f'<tr class="grp"><th colspan="{len(Q) + 1}" scope="colgroup">' + S(*lab) + '</th></tr>')
            last = g['kind']
        rows.append('<tr>' + th_row(g['en'], g['fr']) + ''.join(td_pct(v(g['id'], q), 1 if g['id'] != 'all' else 2, 0, n(g['id'], q)) for q in Q) + '</tr>')
    t_main = T.table('Staffing survey results by sexual orientation and identity, public service, 2025', 'Résultats du sondage sur la dotation selon l’orientation sexuelle et l’identité, fonction publique, 2025',
                     cols, rows, wide=True,
                     note=('Weighted results from the Public Service Commission open data. “Experienced biases or barriers” is lower is better and is asked of respondents who took part in an advertised process; the other columns are higher is better. n is the weighted number of respondents in the base. Respondents could select more than one orientation and identity, so groups overlap. The PSC report shows no result for intersex respondents on biases and barriers; the open data publishes one, based on a small group.',
                           'Résultats pondérés tirés des données ouvertes de la Commission de la fonction publique. « Préjugés ou obstacles » : un résultat plus bas est préférable; la question est posée aux personnes ayant participé à un processus annoncé. Pour les autres colonnes, un résultat plus haut est préférable. n est le nombre pondéré de répondants dans la base. Les répondants pouvaient choisir plus d’une orientation et d’une identité; les groupes se chevauchent donc. Le rapport de la CFP ne présente aucun résultat pour les répondants intersexes sur les préjugés et obstacles; les données ouvertes en publient un, fondé sur un petit groupe.'))
    t_main += '<p class="dl"><a href="data/csv/snps2025-staffing-by-orientation-identity.csv" download>' + S('Download this table (CSV)', 'Télécharger ce tableau (CSV)') + '</a> · <a href="data/csv/snps2025-staffing-by-orientation-identity-by-organization.csv" download>' + S('The same questions by organization (CSV)', 'Les mêmes questions par organisation (CSV)') + '</a></p>'
    GR = y25['grounds']
    rows = []
    for g in gl:
        rows.append('<tr>' + th_row(g['en'], g['fr']) + td_num(n(g['id'], 'STA_14B_7')) + ''.join(td_pct(v(g['id'], q), 1 if q in ('STA_14B_7', 'STA_14B_8') else None) for q in GR) + '</tr>')
    t_grounds = T.table('Grounds of the biases or barriers reported, by sexual orientation and identity, 2025', 'Motifs des préjugés ou obstacles signalés, selon l’orientation sexuelle et l’identité, 2025',
                        [('Respondent group', 'Groupe de répondants'), ('Respondents who reported biases or barriers (weighted)', 'Répondants ayant signalé des préjugés ou obstacles (pondéré)')] + [(GR[q]['en'], GR[q]['fr'], 1 if q in ('STA_14B_7', 'STA_14B_8') else None) for q in GR], rows, wide=True,
                        note=('Share of respondents who reported biases or barriers and selected each ground of the Canadian Human Rights Act. Respondents could select more than one ground. Seven of the thirteen grounds are shown; every ground is in the downloadable file.',
                              'Part des répondants ayant signalé des préjugés ou obstacles qui ont choisi chaque motif de la Loi canadienne sur les droits de la personne. Les répondants pouvaient choisir plus d’un motif. Sept des treize motifs sont présentés; tous les motifs figurent dans le fichier téléchargeable.'))
    ST = y25['stages']
    rows = []
    for g in gl:
        rows.append('<tr>' + th_row(g['en'], g['fr']) + ''.join(td_pct(v(g['id'], q)) for q in ST) + '</tr>')
    t_stages = T.table('Stage of the staffing process where biases or barriers were experienced, by sexual orientation and identity, 2025', 'Étape du processus de dotation où des préjugés ou obstacles ont été vécus, selon l’orientation sexuelle et l’identité, 2025',
                       [('Respondent group', 'Groupe de répondants')] + [(ST[q]['en'], ST[q]['fr']) for q in ST], rows, wide=True,
                       note=('Among respondents who reported biases or barriers. Respondents could select more than one stage.', 'Parmi les répondants ayant signalé des préjugés ou obstacles. Les répondants pouvaient choisir plus d’une étape.'))
    t_stages += '<p class="dl"><a href="data/csv/snps2025-grounds-stages-by-orientation-identity.csv" download>' + S('Download grounds and stages (CSV)', 'Télécharger les motifs et les étapes (CSV)') + '</a></p>'

    # 2023, 2SLGBTQIA+ identity flag
    Q3, p3 = y23['questions'], y23['ps']
    rows = []
    for q, d in Q3.items():
        dn = ' <span class="dir">' + S('(lower is better)', '(un résultat plus bas est préférable)') + '</span>' if d['dir'] == 'neg' else ''
        cell = lambda g, s=None: td_pct((p3.get(g, {}).get(q) or [None])[0], s, 0, (p3.get(g, {}).get(q) or [None, None])[1])
        rows.append('<tr>' + th_row(d['en'], d['fr'], dn) + cell('lgbt', 1) + cell('notlgbt', 2) + cell('pns') + cell('all') + '</tr>')
    t23 = T.table('Staffing survey results by 2SLGBTQIA+ identity, public service, 2023', 'Résultats du sondage sur la dotation selon l’identité 2ELGBTQIA+, fonction publique, 2023',
                  [('Measure', 'Mesure'), ('2SLGBTQIA+', '2ELGBTQIA+', 1), ('Not 2SLGBTQIA+', 'Non 2ELGBTQIA+', 2), ('Prefer not to say', 'Préfèrent ne pas répondre'), ('All respondents', 'Ensemble des répondants')], rows, wide=True,
                  note=('The 2023 survey asked one question, “Do you identify as 2SLGBTQIA+?”, so results are for the whole group. The 2025 survey asked separate questions on sexual orientation and identity, so the two years are not directly comparable. Staffing experiences cover September 16, 2022, to September 15, 2023. The question on biases and barriers was asked of a subset of respondents, shown by the smaller n.',
                        'Le sondage de 2023 posait une seule question, « Vous identifiez-vous comme 2ELGBTQIA+? »; les résultats portent donc sur l’ensemble du groupe. Le sondage de 2025 posait des questions distinctes sur l’orientation sexuelle et l’identité; les deux années ne sont donc pas directement comparables. Les expériences de dotation couvrent la période du 16 septembre 2022 au 15 septembre 2023. La question sur les préjugés et obstacles a été posée à une partie des répondants, comme l’indique le n plus petit.'))
    t23 += '<p class="dl"><a href="data/csv/snps2023-staffing-by-2slgbtqia-identity.csv" download>' + S('Download 2023 results for the public service and each organization (CSV)', 'Télécharger les résultats de 2023 pour la fonction publique et chaque organisation (CSV)') + '</a></p>'

    out['staffing'] = (h3('staff-open', 'Every staffing result by sexual orientation and identity, 2025 open data', 'Tous les résultats sur la dotation selon l’orientation sexuelle et l’identité, données ouvertes de 2025')
                       + P('The PSC open data adds results the report does not show: “another sexual orientation”, “another gender identity”, the grounds named for biases and barriers, and results by organization.',
                           'Les données ouvertes de la CFP ajoutent des résultats que le rapport ne présente pas : « autre orientation sexuelle », « autre identité de genre », les motifs nommés pour les préjugés et obstacles, et les résultats par organisation.')
                       + t_main
                       + P(f'Respondents of another sexual orientation ({pe(v("otherorient", "STA_14A"))}) and Two-Spirit respondents ({pe(v("twospirit", "STA_14A"))}) were the most likely to report biases or barriers, apart from the small intersex group ({pe(v("intersex", "STA_14A"))}). The public service result was {pe(v("all", "STA_14A"))}. Respondents of another sexual orientation also had the lowest agreement that selection in their work unit is fair ({pe(v("otherorient", "STA_01E"))}, compared with {pe(v("all", "STA_01E"))} of all respondents).',
                           f'Les répondants d’une autre orientation sexuelle ({pf(v("otherorient", "STA_14A"))}) et les répondants bispirituels ({pf(v("twospirit", "STA_14A"))}) étaient les plus susceptibles de signaler des préjugés ou obstacles, à part le petit groupe intersexe ({pf(v("intersex", "STA_14A"))}). Le résultat de la fonction publique était de {pf(v("all", "STA_14A"))}. Les répondants d’une autre orientation sexuelle étaient aussi les moins nombreux à convenir que la sélection dans leur unité de travail est équitable ({pf(v("otherorient", "STA_01E"))}, comparativement à {pf(v("all", "STA_01E"))} de l’ensemble des répondants).')
                       + t_grounds
                       + P(f'Among those who reported biases or barriers, sexual orientation was named by {pe(v("gay", "STA_14B_7"))} of gay, {pe(v("lesbian", "STA_14B_7"))} of lesbian and {pe(v("queer", "STA_14B_7"))} of queer respondents, compared with {pe(v("all", "STA_14B_7"))} of all respondents. Gender identity or expression was named by {pe(v("trans", "STA_14B_8"))} of transgender and {pe(v("nonbinary", "STA_14B_8"))} of non-binary respondents. Race was named by {pe(v("otherid", "STA_14B_1"))} of respondents of another gender identity and {pe(v("otherorient", "STA_14B_1"))} of respondents of another sexual orientation, compared with {pe(v("all", "STA_14B_1"))} of all respondents.',
                           f'Parmi les personnes ayant signalé des préjugés ou obstacles, l’orientation sexuelle a été nommée par {pf(v("gay", "STA_14B_7"))} des répondants gais, {pf(v("lesbian", "STA_14B_7"))} des répondantes lesbiennes et {pf(v("queer", "STA_14B_7"))} des répondants queers, comparativement à {pf(v("all", "STA_14B_7"))} de l’ensemble des répondants. L’identité ou l’expression de genre a été nommée par {pf(v("trans", "STA_14B_8"))} des répondants transgenres et {pf(v("nonbinary", "STA_14B_8"))} des répondants non binaires. La race a été nommée par {pf(v("otherid", "STA_14B_1"))} des répondants d’une autre identité de genre et {pf(v("otherorient", "STA_14B_1"))} des répondants d’une autre orientation sexuelle, comparativement à {pf(v("all", "STA_14B_1"))} de l’ensemble des répondants.')
                       + details('Show the stage of the staffing process', 'Afficher l’étape du processus de dotation', t_stages)
                       + srcline('src-snps25open', 'PSC, 2025 Staffing and Non-Partisanship Survey open data, by sexual orientation (CFPPSC_SNPS18) and by identity (CFPPSC_SNPS19)', 'CFP, données ouvertes du Sondage sur la dotation et l’impartialité politique de 2025, selon l’orientation sexuelle (CFPPSC_SNPS18) et selon l’identité (CFPPSC_SNPS19)')
                       + h3('staff-2023', 'The 2023 staffing survey', 'Le sondage de 2023 sur la dotation') + t23
                       + P(f'In 2023, among respondents asked about biases and barriers, {pe(p3["lgbt"]["sta_57"][0])} of 2SLGBTQIA+ respondents said biases or barriers had disadvantaged them, compared with {pe(p3["notlgbt"]["sta_57"][0])} of other respondents. {pe(p3["lgbt"]["sta_66"][0])} agreed that diversity and inclusion initiatives related to staffing in their organization are adequate, compared with {pe(p3["notlgbt"]["sta_66"][0])}.',
                           f'En 2023, parmi les répondants interrogés sur les préjugés et obstacles, {pf(p3["lgbt"]["sta_57"][0])} des répondants 2ELGBTQIA+ ont dit avoir été désavantagés par des préjugés ou obstacles, comparativement à {pf(p3["notlgbt"]["sta_57"][0])} des autres répondants. {pf(p3["lgbt"]["sta_66"][0])} convenaient que les initiatives de diversité et d’inclusion liées à la dotation dans leur organisation sont adéquates, comparativement à {pf(p3["notlgbt"]["sta_66"][0])}.')
                       + srcline('src-snps23open', 'PSC, 2023 Staffing and Non-Partisanship Survey open data, by 2SLGBTQIA+ identity (CFPPSC_SNPS18)', 'CFP, données ouvertes du Sondage sur la dotation et l’impartialité politique de 2023, selon l’identité 2ELGBTQIA+ (CFPPSC_SNPS18)'))
    out['f_staff'] = (f'The PSC open data shows that {pe(v("gay", "STA_14B_7"))} of gay and {pe(v("lesbian", "STA_14B_7"))} of lesbian respondents who met biases or barriers in staffing in 2025 named sexual orientation as the basis, and {pe(v("trans", "STA_14B_8"))} of transgender respondents named gender identity or expression. In 2023, among respondents asked about biases and barriers, {pe(p3["lgbt"]["sta_57"][0])} of 2SLGBTQIA+ respondents reported them, compared with {pe(p3["notlgbt"]["sta_57"][0])} of other respondents. <a href="#staff-open">See the staffing open data</a>.',
                      f'Les données ouvertes de la CFP montrent que {pf(v("gay", "STA_14B_7"))} des répondants gais et {pf(v("lesbian", "STA_14B_7"))} des répondantes lesbiennes qui ont rencontré des préjugés ou obstacles en dotation en 2025 ont nommé l’orientation sexuelle comme motif, et que {pf(v("trans", "STA_14B_8"))} des répondants transgenres ont nommé l’identité ou l’expression de genre. En 2023, parmi les répondants interrogés sur les préjugés et obstacles, {pf(p3["lgbt"]["sta_57"][0])} des répondants 2ELGBTQIA+ en ont signalé, comparativement à {pf(p3["notlgbt"]["sta_57"][0])} des autres répondants. <a href="#staff-open">Voir les données ouvertes sur la dotation</a>.')

    # ------------------------------------------------ intersections
    C = y25['comp']
    rows, csvr = [], []
    for g in gl:
        rows.append('<tr>' + th_row(g['en'], g['fr']) + ''.join(td_pct(v(g['id'], q), 1 if q in ('VISMIN_FL', 'IIDFLAG') else None, 0, n(g['id'], q) if q == 'VISMIN_FL' else None) for q in C) + '</tr>')
        csvr.append([g['en'], g['fr']] + [v(g['id'], q) for q in C])
    t_comp = T.table('Who is in each group: share of respondents who are members of visible minorities, Indigenous, persons with a disability or women, 2025 staffing survey', 'Qui fait partie de chaque groupe : part des répondants qui sont membres des minorités visibles, Autochtones, en situation de handicap ou femmes, sondage de 2025 sur la dotation',
                     [('Respondent group', 'Groupe de répondants')] + [(C[q]['en'], C[q]['fr'], 1 if q in ('VISMIN_FL', 'IIDFLAG') else None) for q in C], rows, wide=True,
                     note=('Weighted shares among respondents in each group who answered each question. n is the weighted number who answered the visible minority question. Respondents could belong to more than one group.',
                           'Parts pondérées parmi les répondants de chaque groupe qui ont répondu à chaque question. n est le nombre pondéré de répondants à la question sur les minorités visibles. Un répondant pouvait faire partie de plus d’un groupe.'),
                     csv_name='snps2025-orientation-identity-composition.csv', csv_header=['Group', 'Groupe'] + [C[q]['en'] + ' (%)' for q in C], csv_rows=csvr)
    I = y25['inter']
    opts = I['options']
    oq = list(opts)
    cols = [('Respondent group', 'Groupe de répondants'), ('Weighted respondents (orientation question)', 'Répondants pondérés (question sur l’orientation)')] + [(opts[q]['en'], opts[q]['fr']) for q in oq]

    def irow(en, fr, r, cls=''):
        return (f'<tr class="{cls}">' if cls else '<tr>') + th_row(en, fr) + td_num((r.get('GDR_11A_1') or [None, None])[1]) + ''.join(td1((r.get(q) or [None])[0]) for q in oq) + '</tr>'
    span = len(oq) + 2
    rows = [irow('All respondents', 'Ensemble des répondants', I['all'], 'grp'),
            f'<tr class="grp"><th colspan="{span}" scope="colgroup">' + S('Members of visible minorities', 'Membres des minorités visibles') + '</th></tr>',
            irow('All members of visible minorities', 'Ensemble des membres des minorités visibles', I['vm']['vm']), irow('Not members of visible minorities', 'Non-membres des minorités visibles', I['vm']['notvm'])]
    rows += [irow(s['en'], s['fr'], s['r']) for s in I['vmsub']]
    rows += [f'<tr class="grp"><th colspan="{span}" scope="colgroup">' + S('Indigenous Peoples', 'Peuples autochtones') + '</th></tr>',
             irow('All Indigenous respondents', 'Ensemble des répondants autochtones', I['ind']['ind']), irow('Non-Indigenous respondents', 'Répondants non autochtones', I['ind']['notind'])]
    rows += [irow(s['en'], s['fr'], s['r']) for s in I['indsub']]
    t_inter = T.table('Sexual orientation and identity of racialized and Indigenous respondents, by subgroup, 2025 staffing survey', 'Orientation sexuelle et identité des répondants racisés et autochtones, selon le sous-groupe, sondage de 2025 sur la dotation',
                      cols, rows, wide=True,
                      note=('Share of respondents in each row who selected each answer, as published by the PSC to one decimal place. Respondents could select more than one answer. The base for identity answers is respondents who answered the identity question, which is smaller than the orientation base. “Other” is the PSC’s other visible minority category.',
                            'Part des répondants de chaque ligne qui ont choisi chaque réponse, telle que publiée par la CFP à une décimale. Les répondants pouvaient choisir plus d’une réponse. La base pour les réponses sur l’identité est formée des répondants à la question sur l’identité, qui est plus petite que celle de la question sur l’orientation. « Autre minorité visible » est la catégorie de la CFP.'))
    t_inter += '<p class="dl"><a href="data/csv/snps2025-orientation-identity-by-racial-and-indigenous-subgroup.csv" download>' + S('Download this table with the base for each answer (CSV)', 'Télécharger ce tableau avec la base de chaque réponse (CSV)') + '</a></p>'
    ind, allr, vm = I['ind']['ind'], I['all'], I['vm']['vm']
    fn = next(s for s in I['indsub'] if s['en'] == 'First Nations')['r']
    me = next(s for s in I['indsub'] if s['en'] == 'Métis')['r']
    small = [s for s in I['vmsub'] + I['indsub'] if (s['r'].get('GDR_11A_1') or [0, 0])[1] < 1500]
    out['inter'] = section('intersections', '2SLGBTQIA+ employees who are racialized or Indigenous', 'Employés 2ELGBTQIA+ racisés ou autochtones',
                           inx_html + h3('int-who', 'Who is in each 2SLGBTQIA+ group, 2025 staffing survey', 'Qui fait partie de chaque groupe 2ELGBTQIA+, sondage de 2025 sur la dotation') + t_comp
                           + P(f'The survey defines the Two-Spirit answer as “an Indigenous person in North America”. Even so, {pe(TS["ind"]["pct"], 1)} of Two-Spirit respondents identified as Indigenous and {pe(TS["notind"]["pct"], 1)} did not (weighted counts of {ne(TS["ind"]["n"])} and {ne(TS["notind"]["n"])} out of {ne(TS["all"]["n"])}). Indigenous identity and Two-Spirit identity are separate questions, and the survey accepts any combination of answers. The open data does not show why the answers differ, so results for Two-Spirit respondents on this page may include some non-Indigenous respondents. The 2024 Public Service Employee Survey also asks these questions separately and does not publish how the answers overlap.',
                               f'Le sondage définit la réponse « Bispirituel » comme une « personne autochtone d’Amérique du Nord ». Pourtant, {pf(TS["ind"]["pct"], 1)} des répondants bispirituels se sont identifiés comme Autochtones et {pf(TS["notind"]["pct"], 1)} ne l’ont pas fait (nombres pondérés de {nf(TS["ind"]["n"])} et de {nf(TS["notind"]["n"])} sur {nf(TS["all"]["n"])}). L’identité autochtone et l’identité bispirituelle font l’objet de questions distinctes, et le sondage accepte toute combinaison de réponses. Les données ouvertes n’indiquent pas pourquoi les réponses diffèrent; les résultats des répondants bispirituels sur cette page peuvent donc inclure des répondants non autochtones. Le Sondage auprès des fonctionnaires fédéraux de 2024 pose aussi ces questions séparément et ne publie pas le chevauchement des réponses.')
                           + P(f'Indigenous respondents were a larger share of intersex ({pe(v("intersex", "IIDFLAG"))}) and transgender ({pe(v("trans", "IIDFLAG"))}) respondents than of all respondents ({pe(v("all", "IIDFLAG"))}). Members of visible minorities were {pe(v("otherorient", "VISMIN_FL"))} of respondents of another sexual orientation and {pe(v("otherid", "VISMIN_FL"))} of respondents of another gender identity, compared with {pe(v("all", "VISMIN_FL"))} of all respondents. Most transgender ({pe(v("trans", "DDIS_FL"))}) and non-binary ({pe(v("nonbinary", "DDIS_FL"))}) respondents reported a disability.',
                               f'Les répondants autochtones représentaient une part plus grande des répondants intersexes ({pf(v("intersex", "IIDFLAG"))}) et transgenres ({pf(v("trans", "IIDFLAG"))}) que de l’ensemble des répondants ({pf(v("all", "IIDFLAG"))}). Les membres des minorités visibles représentaient {pf(v("otherorient", "VISMIN_FL"))} des répondants d’une autre orientation sexuelle et {pf(v("otherid", "VISMIN_FL"))} des répondants d’une autre identité de genre, comparativement à {pf(v("all", "VISMIN_FL"))} de l’ensemble des répondants. La plupart des répondants transgenres ({pf(v("trans", "DDIS_FL"))}) et non binaires ({pf(v("nonbinary", "DDIS_FL"))}) ont déclaré un handicap.')
                           + h3('int-sub', 'Sexual orientation and identity within each racial and Indigenous subgroup, 2025 staffing survey', 'Orientation sexuelle et identité au sein de chaque sous-groupe racial et autochtone, sondage de 2025 sur la dotation') + t_inter
                           + P(f'Bisexual was selected by {d1(ind["GDR_11A_3"][0], "en")} of Indigenous respondents ({d1(fn["GDR_11A_3"][0], "en")} of First Nations and {d1(me["GDR_11A_3"][0], "en")} of Métis respondents), compared with {d1(allr["GDR_11A_3"][0], "en")} of all respondents. Two-Spirit was selected by {d1(ind["GDR_11B_2"][0], "en")} of Indigenous respondents who answered the identity question. Among members of visible minorities, “another gender identity” was selected by {d1(vm["GDR_11B_8"][0], "en")}, compared with {d1(allr["GDR_11B_8"][0], "en")} of all respondents.',
                               f'Bisexuel a été choisi par {d1(ind["GDR_11A_3"][0], "fr")} des répondants autochtones ({d1(fn["GDR_11A_3"][0], "fr")} des répondants des Premières Nations et {d1(me["GDR_11A_3"][0], "fr")} des répondants métis), comparativement à {d1(allr["GDR_11A_3"][0], "fr")} de l’ensemble des répondants. Bispirituel a été choisi par {d1(ind["GDR_11B_2"][0], "fr")} des répondants autochtones ayant répondu à la question sur l’identité. Parmi les membres des minorités visibles, « autre identité de genre » a été choisi par {d1(vm["GDR_11B_8"][0], "fr")}, comparativement à {d1(allr["GDR_11B_8"][0], "fr")} de l’ensemble des répondants.')
                           + P('Read the smallest subgroups with caution. Among ' + joinl([esc(x['en']) for x in small], 'and') + ' respondents, intersex was selected by ' + joinl([d1(x['r']['GDR_11B_6'][0], 'en') for x in small], 'and') + f' respectively, compared with {d1(allr["GDR_11B_6"][0], "en")} of all respondents. Most other answers are also much higher in these groups. This pattern can occur when some respondents select many answers. The open data does not allow this to be checked, so these rows are shown as published.',
                               'Les plus petits sous-groupes doivent être interprétés avec prudence. Chez les répondants ' + joinl([esc(FR_ADJ.get(x['en'], x['fr'])) for x in small], 'et') + ', intersexe a été choisi par ' + joinl([d1(x['r']['GDR_11B_6'][0], 'fr') for x in small], 'et') + f' respectivement, comparativement à {d1(allr["GDR_11B_6"][0], "fr")} de l’ensemble des répondants. La plupart des autres réponses sont aussi beaucoup plus élevées dans ces groupes. Ce profil peut survenir lorsque certains répondants choisissent de nombreuses réponses. Les données ouvertes ne permettent pas de le vérifier; ces lignes sont donc présentées telles qu’elles ont été publiées.')
                           + P('The staffing survey tables describe who belongs to each group. They do not give staffing results for combined groups such as Black 2SLGBTQIA+ employees or Two-Spirit First Nations employees.',
                               'Les tableaux du sondage sur la dotation décrivent la composition de chaque groupe. Ils ne donnent pas de résultats sur la dotation pour des groupes combinés comme les employés noirs 2ELGBTQIA+ ou les employés bispirituels des Premières Nations.')
                           + srcline('src-snps25open', 'PSC, 2025 Staffing and Non-Partisanship Survey open data, by sexual orientation, by identity, by visible minority subgroup (CFPPSC_SNPS22) and by Indigenous subgroup (CFPPSC_SNPS23)', 'CFP, données ouvertes du Sondage sur la dotation et l’impartialité politique de 2025, selon l’orientation sexuelle, l’identité, le sous-groupe de minorités visibles (CFPPSC_SNPS22) et le sous-groupe autochtone (CFPPSC_SNPS23)'),
                           lede=('Two sources show 2SLGBTQIA+ employees who are also racialized or Indigenous. The 2024 employee survey results below give their answers on racism at work and career barriers, by racial and Indigenous group. The 2025 staffing survey shows how many respondents in each racial and Indigenous subgroup are 2SLGBTQIA+.',
                                 'Deux sources présentent les employés 2ELGBTQIA+ qui sont aussi racisés ou autochtones. Les résultats du sondage de 2024 auprès des fonctionnaires, ci-dessous, donnent leurs réponses sur le racisme au travail et les obstacles à la carrière, selon le groupe racial et autochtone. Le sondage de 2025 sur la dotation montre combien de répondants de chaque sous-groupe racial et autochtone sont 2ELGBTQIA+.'))
    out['f_inter'] = (f'In the 2025 staffing survey, {pe(v("intersex", "IIDFLAG"))} of intersex and {pe(v("trans", "IIDFLAG"))} of transgender respondents were Indigenous, compared with {pe(v("all", "IIDFLAG"))} of all respondents. The survey defines Two-Spirit as an Indigenous person, yet {pe(TS["notind"]["pct"], 1)} of Two-Spirit respondents did not identify as Indigenous. Among Indigenous respondents, {d1(ind["GDR_11A_3"][0], "en")} selected bisexual, compared with {d1(allr["GDR_11A_3"][0], "en")} of all respondents. <a href="#intersections">See racialized and Indigenous 2SLGBTQIA+ employees</a>.',
                      f'Dans le sondage de 2025 sur la dotation, {pf(v("intersex", "IIDFLAG"))} des répondants intersexes et {pf(v("trans", "IIDFLAG"))} des répondants transgenres étaient autochtones, comparativement à {pf(v("all", "IIDFLAG"))} de l’ensemble des répondants. Le sondage définit la réponse « Bispirituel » comme une personne autochtone, mais {pf(TS["notind"]["pct"], 1)} des répondants bispirituels ne se sont pas identifiés comme Autochtones. Parmi les répondants autochtones, {d1(ind["GDR_11A_3"][0], "fr")} ont choisi bisexuel, comparativement à {d1(allr["GDR_11A_3"][0], "fr")} de l’ensemble des répondants. <a href="#intersections">Voir les employés 2ELGBTQIA+ racisés et autochtones</a>.')

    # ------------------------------------------------ organizations
    pk = {key(o['en']): o for o in pses_orgs}
    o23, o25 = {}, {}
    for dept, rec in y23['orgs'].items():
        k = key(dept)
        if k in pk:
            o23[pk[k]['en']] = rec['r']
    for dept, rec in y25['orgs'].items():
        k = key(dept)
        if k in pk:
            o25[pk[k]['en']] = rec['r']
    out['unmatched'] = sorted({d for d in list(y23['orgs']) + list(y25['orgs']) if key(d) not in pk})
    out['dept23'] = {en: ((r.get('lgbt') or {}).get('sta_57'), (r.get('notlgbt') or {}).get('sta_57')) for en, r in o23.items()}
    q23map = {'sta_57': 'STA_14A', 'sta_56': 'STA_13', 'sta_10a_e': 'STA_01E', 'sta_10a_a': 'STA_01A', 'sta_38c': 'STA_09C', 'sta_20': 'STA_04', 'sta_66': 'sta_66'}
    orgs_out = []
    for en in sorted(set(o23) | set(o25)):
        sets = {}
        if en in o23:
            sets['y2023'] = o23[en]
        if en in o25:
            sets['y2025'] = o25[en]
        orgs_out.append({'en': en, 'sets': sets})
    (HUB / 'data/snps-orgs.json').write_text(json.dumps({'orgs': orgs_out}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    note = {'en': 'Weighted results from the PSC open data, rounded to whole numbers. Only groups with at least one published result in this organization are shown. Results the PSC did not publish (fewer than 10 respondents) are shown as “Not published”.',
            'fr': 'Résultats pondérés tirés des données ouvertes de la CFP, arrondis à l’unité. Seuls les groupes ayant au moins un résultat publié dans cette organisation sont présentés. Les résultats non publiés par la CFP (moins de 10 répondants) sont présentés comme « Non publié ».'}
    out['snpsSets'] = [
        {'key': 'y2025', 'caption': {'en': '2025 staffing survey in this organization, by sexual orientation and identity', 'fr': 'Sondage de 2025 sur la dotation dans cette organisation, selon l’orientation sexuelle et l’identité'},
         'groups': [{'id': g['id'], 'en': g['en'], 'fr': g['fr']} for g in gl], 'qs': {q: {'en': d['en'], 'fr': d['fr'], 'dir': d['dir']} for q, d in Q.items()}, 'note': note},
        {'key': 'y2023', 'caption': {'en': '2023 staffing survey in this organization, by 2SLGBTQIA+ identity', 'fr': 'Sondage de 2023 sur la dotation dans cette organisation, selon l’identité 2ELGBTQIA+'},
         'groups': [{'id': 'lgbt', 'en': '2SLGBTQIA+', 'fr': '2ELGBTQIA+'}, {'id': 'notlgbt', 'en': 'Not 2SLGBTQIA+', 'fr': 'Non 2ELGBTQIA+'}, {'id': 'all', 'en': 'All respondents', 'fr': 'Ensemble des répondants'}],
         'qs': {q: {'en': d['en'], 'fr': d['fr'], 'dir': d['dir']} for q, d in Q3.items()}, 'note': note}]
    pub23 = [(en, a, b) for en, (a, b) in out['dept23'].items() if a is not None and b is not None]
    out['dept23_counts'] = (len([x for x in pub23 if x[1] > x[2]]), len(pub23))

    out['sources'] = (src('src-snps25open', '2025 Staffing and Non-Partisanship Survey: open data', 'https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
                          'Sondage sur la dotation et l’impartialité politique de 2025 : données ouvertes', 'https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
                          ('Public Service Commission of Canada (PSC)', 'Commission de la fonction publique du Canada (CFP)'), ('Survey June 5 to August 14, 2025', 'Sondage du 5 juin au 14 août 2025'),
                          ('Term and indeterminate employees of organizations under the Public Service Employment Act', 'Employés nommés pour une période déterminée ou indéterminée des organisations assujetties à la Loi sur l’emploi dans la fonction publique'),
                          ('Files by sexual orientation (CFPPSC_SNPS18), by identity (CFPPSC_SNPS19), by visible minority subgroup (CFPPSC_SNPS22) and by Indigenous subgroup (CFPPSC_SNPS23), with all respondents (CFPPSC_SNPS01), held on the GC Equity site in data/register-gaps-2026-11. Results are weighted; the PSC does not publish results with fewer than 10 respondents.',
                           'Fichiers selon l’orientation sexuelle (CFPPSC_SNPS18), l’identité (CFPPSC_SNPS19), le sous-groupe de minorités visibles (CFPPSC_SNPS22) et le sous-groupe autochtone (CFPPSC_SNPS23), avec l’ensemble des répondants (CFPPSC_SNPS01), conservés sur le site Équité GC dans data/register-gaps-2026-11. Les résultats sont pondérés; la CFP ne publie pas les résultats de moins de 10 répondants.'))
                      + src('src-snps23open', '2023 Staffing and Non-Partisanship Survey: open data', 'https://open.canada.ca/data/en/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039',
                            'Sondage sur la dotation et l’impartialité politique de 2023 : données ouvertes', 'https://ouvert.canada.ca/data/fr/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039',
                            ('Public Service Commission of Canada (PSC)', 'Commission de la fonction publique du Canada (CFP)'), ('Staffing experiences from September 16, 2022, to September 15, 2023', 'Expériences de dotation du 16 septembre 2022 au 15 septembre 2023'),
                            ('Employees of organizations under the Public Service Employment Act', 'Employés des organisations assujetties à la Loi sur l’emploi dans la fonction publique'),
                            ('File by 2SLGBTQIA+ identity (CFPPSC_SNPS18), held on the GC Equity site in data/register-gaps-2026-11.', 'Fichier selon l’identité 2ELGBTQIA+ (CFPPSC_SNPS18), conservé sur le site Équité GC dans data/register-gaps-2026-11.')))
    return out
