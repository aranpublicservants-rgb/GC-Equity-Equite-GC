"""Build the Pride (2SLGBTQIA+) and racialized employee hub pages from their data files.

Run scripts/build-group-hubs-data.py first. Every figure written into the pages is read from a
data file; sentences that combine figures are built from the same values. Nothing is typed in by hand
except labels, explanations and the transcription checked by scripts/transcribe-snps-2025-report.py.
"""
import json
import re
import shutil
import sys

sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from group_hub_lib import (ROOT, NB, S, P, UL, OL, esc, pe, pf, ne, nf, dec, pts, Tables, td_pct, td_num, td_pts, td_text, th_row,
                           dir_note, compare, srcline, section, h3, details, line_chart, src, source_article, page_shell, hero, toc,
                           tool_select, related_evidence)

MODIFIED = '2026-11-30'
SNPS = json.load(open(ROOT / 'data/psc/snps-2025-report-tables.json', encoding='utf-8'))


def load(hub, name):
    return json.load(open(ROOT / hub / 'data' / name, encoding='utf-8'))


def copy_assets(hub, prefix):
    a = ROOT / hub / 'assets'
    a.mkdir(parents=True, exist_ok=True)
    for f in ('site.css', 'icon.svg'):
        shutil.copy(ROOT / 'women-femmes/assets' / f, a / f)
    early = (ROOT / 'women-femmes/assets/early.js').read_text().replace("'wph-'", f"'{prefix}'")
    (a / 'early.js').write_text(early)
    if hub != 'pride-fierte':
        shutil.copy(ROOT / 'pride-fierte/assets/hub.js', a / 'hub.js')
    (a / 'hub.css').write_text(HUB_CSS)


HUB_CSS = """/* Additions for the group hubs; the base styles are the women's hub site.css. */
.qmeta{margin:.3rem 0 .6rem;color:var(--muted)}
.tool .row{display:flex;flex-wrap:wrap;gap:.8rem 1.4rem;align-items:flex-end;margin:.4rem 0}
.tool select{max-width:100%}
.callout{border-left:4px solid var(--accent);background:var(--accent-soft);padding:.7rem 1rem;margin:1rem 0;border-radius:.2rem}
.callout p{margin:.3rem 0}
.keyfig{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:.7rem;margin:1rem 0;padding:0;list-style:none}
.keyfig li{border:1px solid var(--line);border-radius:.4rem;padding:.7rem .8rem;background:var(--card)}
.keyfig .big{display:block;font-size:1.6rem;font-weight:700;line-height:1.2}
.keyfig .what{display:block;font-size:.95rem;color:var(--muted)}
td.np{color:var(--muted)}
.hub-result-actions{display:flex;align-items:center;flex-wrap:wrap;gap:.5rem;margin:.9rem 0}
.hub-result-actions button{min-height:44px;white-space:normal;text-align:left}
.hub-result-actions .status{flex-basis:100%;margin:0;overflow-wrap:anywhere}
.hub-result-actions input{max-width:100%;width:100%;font:inherit}
.hub-result-actions button:disabled{opacity:.65;cursor:not-allowed}
.hub-result-actions :focus-visible{outline:3px solid currentColor;outline-offset:3px}
@media print{.hub-result-actions{display:none!important}}
"""

# ---------------------------------------------------------------- shared text
HOWTO = (
    ['A gap between two groups is a reason to look further. It does not prove discrimination or show its cause.',
     '“Not published” means the source suppressed or did not report the figure, usually to protect confidentiality. It never means zero.',
     'Survey figures describe respondents in the organizations that took part. They are not counts of employees.',
     'Most survey rows show the share of positive answers. Rows marked “lower is better” show the share reporting a problem, such as harassment.',
     'Figures marked “calculated” were worked out on this site from published figures. All other figures are copied as published.'],
    ['Un écart entre deux groupes est une raison d’examiner la situation de plus près. Il ne prouve pas qu’il y a discrimination et n’en indique pas la cause.',
     '« Non publié » signifie que la source a supprimé le chiffre ou ne l’a pas communiqué, en général pour protéger la confidentialité. Cela ne veut jamais dire zéro.',
     'Les données de sondage décrivent les répondants des organisations participantes. Ce ne sont pas des nombres d’employés.',
     'La plupart des lignes de sondage présentent la part de réponses positives. Les lignes marquées « un résultat plus bas est préférable » présentent la part qui signale un problème, comme le harcèlement.',
     'Les chiffres marqués « calculé » ont été établis sur ce site à partir de chiffres publiés. Tous les autres chiffres sont repris tels qu’ils ont été publiés.'])


def v(r, q, g):
    x = (r.get(q) or {}).get(g)
    return x[0] if x else None


def n_(r, q, g):
    x = (r.get(q) or {}).get(g)
    return x[1] if x else None


def snps_rows(table, keys, s_unused=None):
    t = SNPS['tables'][table]
    lab = SNPS['labels']
    rows, csvr = [], []
    for k in keys:
        vals = t['rows'].get(k)
        if vals is None:
            continue
        rows.append('<tr>' + th_row(lab[k]['en'], lab[k]['fr']) + ''.join(td_pct(x, 1 if i == 0 else None) for i, x in enumerate(vals)) + '</tr>')
        csvr.append([lab[k]['en'], lab[k]['fr']] + list(vals))
    cols = [('Respondent group', 'Groupe de répondants')] + [(c[0], c[1], 1 if i == 0 else None) for i, c in enumerate(t['cols'])]
    header = ['Respondent group', 'Groupe de répondants'] + [f'{c[0]} (%)' for c in t['cols']]
    return cols, rows, header, csvr


def tool_explorer(intro):
    return (intro + '<div class="tool" id="qxTool"><noscript>' + P('This tool needs JavaScript. The same results are in the CSV file below.', 'Cet outil nécessite JavaScript. Les mêmes résultats se trouvent dans le fichier CSV ci-dessous.') + '</noscript><div class="js-only">'
            + '<fieldset class="row"><legend>' + S('View', 'Affichage') + '</legend>'
            + '<label class="radio"><input type="radio" name="qxView" value="question" checked> ' + S('One question, every group', 'Une question, tous les groupes') + '</label>'
            + '<label class="radio"><input type="radio" name="qxView" value="group"> ' + S('One group, every question', 'Un groupe, toutes les questions') + '</label></fieldset>'
            + '<div class="row"><div id="qxQuestionWrap">' + tool_select('qxQuestion', ('Question', 'Question'), None) + '</div>'
            + '<div id="qxGroupWrap" hidden>' + tool_select('qxGroup', ('Respondent group', 'Groupe de répondants'), None) + ' ' + tool_select('qxTheme', ('Topic', 'Sujet'), None) + '</div></div>'
            + '<p id="qxStatus" class="status" role="status" aria-live="polite"></p><div id="qxOut"></div></div></div>')


def tool_profile(intro):
    return (intro + '<div class="tool" id="profileTool"><noscript>' + P('This tool needs JavaScript. The organization table above and the downloadable files have the same figures.', 'Cet outil nécessite JavaScript. Le tableau des organisations ci-dessus et les fichiers téléchargeables présentent les mêmes chiffres.') + '</noscript><div class="js-only">'
            + tool_select('profileOrg', ('Organization', 'Organisation'), ('Choose an organization', 'Choisissez une organisation'))
            + '<p id="profileStatus" class="status" role="status" aria-live="polite"></p><div id="profileOut"></div></div></div>')


def tool_branches(intro, read_en, read_fr):
    return (intro + '<div class="tool" id="branchTool"><noscript>' + P('This tool needs JavaScript. The branch data files can be downloaded from the Sources and methods section.', 'Cet outil nécessite JavaScript. Les fichiers de données par direction générale peuvent être téléchargés à partir de la section Sources et méthode.') + '</noscript><div class="js-only">'
            + '<div class="row"><div>' + tool_select('brDept', ('Organization', 'Organisation'), ('Choose an organization', 'Choisissez une organisation')) + '</div></div>'
            + '<fieldset class="row" id="brViewSet"><legend>' + S('View', 'Affichage') + '</legend>'
            + '<label class="radio"><input type="radio" name="brView" value="branch" checked> ' + S('One branch, all measures', 'Une direction générale, toutes les mesures') + '</label>'
            + '<label class="radio"><input type="radio" name="brView" value="measure"> ' + S('One measure, all branches', 'Une mesure, toutes les directions générales') + '</label></fieldset>'
            + '<div class="row"><div id="brBranchWrap"><label for="brBranch">' + S('Branch', 'Direction générale') + '</label><select id="brBranch" disabled><option value="" data-en="Choose a branch" data-fr="Choisissez une direction générale">Choose a branch</option></select></div>'
            + '<div id="brMeasureWrap" hidden><label for="brMeasure">' + S('Measure', 'Mesure') + '</label><select id="brMeasure"></select></div></div>'
            + '<p id="brStatus" class="status" role="status" aria-live="polite"></p><div id="brOut"></div></div></div>'
            + h3('br-read', 'How to read the branch results', 'Comment lire les résultats par direction générale') + UL(read_en, read_fr))


def filters(table_id, count_id, checks):
    out = [f'<div class="filters js-only" data-filter-for="{table_id}" data-count="{count_id}">',
           f'<label for="{table_id}-q">' + S('Find an organization', 'Trouver une organisation') + f'</label><input id="{table_id}-q" type="search" autocomplete="off">']
    for flag, en, fr in checks:
        out.append(f'<label class="chk"><input type="checkbox" data-flag="{flag}"> ' + S(en, fr) + '</label>')
    out.append(f'</div><p id="{count_id}" class="status js-only" role="status" aria-live="polite"></p>'
               + P('Select a column heading to sort the table.', 'Sélectionnez un en-tête de colonne pour trier le tableau.', 'hint js-only'))
    return ''.join(out)


PL = {'lesbian': ('lesbian respondents', 'répondantes lesbiennes'), 'gay': ('gay respondents', 'répondants gais'), 'bisexual': ('bisexual respondents', 'répondants bisexuels'),
      'asexual': ('asexual respondents', 'répondants asexuels'), 'pansexual': ('pansexual respondents', 'répondants pansexuels'), 'otherorient': ('respondents of another sexual orientation', 'répondants d’une autre orientation sexuelle'),
      'twospirit': ('Two-Spirit respondents', 'répondants bispirituels'), 'trans': ('transgender respondents', 'répondants transgenres'), 'queer': ('queer respondents', 'répondants queers'),
      'questioning': ('questioning respondents', 'répondants en questionnement'), 'intersex': ('intersex respondents', 'répondants intersexes'), 'otherid': ('respondents of another identity', 'répondants d’une autre identité'),
      'anothergender': ('respondents of another gender', 'répondants d’un autre genre')}

# =====================================================================================
# PRIDE
# =====================================================================================
def associate_pride_workplace_table(markup):
    """Associate the t3 measure/column/topic labels with the existing result cells."""
    pattern = r'(<table id="t3" class="data wide">)(.*?)(</table>)'
    match, = re.finditer(pattern, markup, re.S)
    contents = match[2]
    head, body = contents.split('<tbody>', 1)
    assert body.endswith('</tbody>') and body.count('<tr class="grp">') == 6
    col = re.findall(r'<th scope="col"[^>]*>', head)
    assert len(col) == 5 and len(re.findall(r'<tr>', body)) == 31
    # Enumerate by match occurrence: identical header starts are normal.
    ids = iter(range(1, 6))
    head = re.sub(r'<th scope="col"[^>]*>', lambda m: m[0][:-1]+f' id="t3-col-{next(ids)}">', head)
    groups = re.split(r'(?=<tr class="grp">)', body[:-len('</tbody>')])
    lead, groups = groups[0], groups[1:]
    assert not lead.strip() and len(groups) == 6
    output = []
    row_count = 0
    for i, group in enumerate(groups, 1):
        group_id=f't3-topic-{i}'
        prior='<th colspan="5" scope="colgroup">'
        assert group.count(prior)==1
        group=group.replace(prior,f'<th colspan="5" scope="rowgroup" id="{group_id}">',1)
        def data_row(m):
            nonlocal row_count
            row_count+=1
            row_id=f't3-measure-{row_count}'
            row=m[0]
            assert row.count('<th scope="row">')==1
            row=row.replace('<th scope="row">',f'<th scope="row" id="{row_id}" headers="{group_id}">',1)
            cols=list(re.finditer(r'<td(?: [^>]*)?>',row))
            assert len(cols)==4 and all('headers=' not in c[0] for c in cols)
            ix=iter(range(2,6))
            return re.sub(r'<td(?: [^>]*)?>',lambda c:c[0][:-1]+f' headers="{group_id} {row_id} t3-col-{next(ix)}">',row)
        output.append('<tbody>'+re.sub(r'<tr>.*?</tr>',data_row,group,flags=re.S)+'</tbody>')
    assert row_count==31
    return markup[:match.start(2)]+head+lead+''.join(output)+markup[match.end(2):]


def build_pride():
    hub = 'pride-fierte'
    HD = ROOT / hub
    T = Tables(HD)
    s24 = load(hub, 'survey-2024.json')
    s22 = load(hub, 'survey-2022.json')
    orgs = load(hub, 'pses-orgs-2024.json')
    bidx = load(hub, 'branches/index.json')
    R = s24['r']
    Q = {q['id']: q for q in s24['q']}
    keyq = orgs['q']
    G, O = 'lgbt', 'notlgbt'
    gl = {g['id']: g for g in s24['groups']}

    def vv(q, g=G):
        return v(R, q, g)

    n_lgbt, n_not = n_(R, 'Q01', G), n_(R, 'Q01', O)
    share = round(100 * n_lgbt / (n_lgbt + n_not), 1)
    idents = ['lesbian', 'gay', 'bisexual', 'asexual', 'pansexual', 'otherorient', 'twospirit', 'trans', 'queer', 'questioning', 'intersex', 'otherid', 'anothergender']

    # organization comparisons
    org_rows = []
    for o in orgs['orgs']:
        g, oo = o['pses'].get('g', {}), o['pses'].get('o', {})
        def gv(q, d=g):
            x = d.get(q)
            return (x[0], x[1]) if x else (None, None)
        org_rows.append({'o': o, 'h': gv('Q58'), 'ho': gv('Q58', oo), 'd': gv('Q65'), 'do': gv('Q65', oo), 'c': gv('Q44c'), 'co': gv('Q44c', oo), 'r': gv('Q42'), 'ro': gv('Q42', oo), 'm': gv('Q63'), 'mo': gv('Q63', oo)})
    dpub = [x for x in org_rows if x['d'][0] is not None and x['do'][0] is not None]
    dworse = [x for x in dpub if x['d'][0] > x['do'][0]]
    dsame = [x for x in dpub if x['d'][0] == x['do'][0]]
    hpub = [x for x in org_rows if x['h'][0] is not None and x['ho'][0] is not None]
    hworse = [x for x in hpub if x['h'][0] > x['ho'][0]]
    big = [x for x in dpub if (x['d'][1] or 0) >= 100]
    big.sort(key=lambda x: -x['d'][0])
    top = big[0]
    bigh = sorted([x for x in hpub if (x['h'][1] or 0) >= 100], key=lambda x: -x['h'][0])
    for o in orgs['orgs']:
        o['branch'] = any(d['id'] == o['id'] for d in bidx['depts'])
    (HD / 'data' / 'pses-orgs-2024.json').write_text(json.dumps(orgs, ensure_ascii=False, separators=(',', ':')))

    t16 = SNPS['tables']['t16']['rows']
    t5 = SNPS['tables']['t5']['rows']
    import group_hub_pride_snps
    T2 = Tables(HD)
    T2.n = 100
    import group_hub_inx
    INX = group_hub_inx.parts(T2)
    SP = group_hub_pride_snps.parts(T2, orgs['orgs'], INX['html'])
    print('SNPS organizations not matched to the 2024 survey list:', SP['unmatched'])
    t8 = SNPS['tables']['t8']['rows']

    r22 = s22['r']
    ps22 = s22['ps']

    # ----------------------------------------------------------- findings
    f_en, f_fr = [], []
    f_en.append(f'In the 2024 Public Service Employee Survey, {ne(n_lgbt)} respondents identified as 2SLGBTQIA+ (Two-Spirit, lesbian, gay, bisexual, transgender, queer, intersex, asexual or another identity). That is {pe(share, 1)} of respondents who answered the identity question and the first survey question (calculated). <a href="#who">See who responded</a>.')
    f_fr.append(f'Dans le Sondage auprès des fonctionnaires fédéraux de 2024, {nf(n_lgbt)} répondants se sont identifiés comme 2ELGBTQIA+ (bispirituels, lesbiennes, gais, bisexuels, transgenres, queers, intersexes, asexuels ou d’une autre identité). Cela représente {pf(share, 1)} des répondants ayant répondu à la question sur l’identité et à la première question du sondage (calculé). <a href="#who">Voir qui a répondu</a>.')
    f_en.append(f'{pe(vv("Q58"))} of 2SLGBTQIA+ respondents said they had been harassed at work in the past 12 months, compared with {pe(vv("Q58", O))} of other respondents. For discrimination, the figures were {pe(vv("Q65"))} and {pe(vv("Q65", O))}. <a href="#experience">See the 2024 results</a>.')
    f_fr.append(f'{pf(vv("Q58"))} des répondants 2ELGBTQIA+ ont déclaré avoir subi du harcèlement au travail au cours des 12 derniers mois, comparativement à {pf(vv("Q58", O))} des autres répondants. Pour la discrimination, les chiffres étaient de {pf(vv("Q65"))} et de {pf(vv("Q65", O))}. <a href="#experience">Voir les résultats de 2024</a>.')
    f_en.append(f'Results differ within the community. Discrimination was reported by {pe(vv("Q65", "twospirit"))} of Two-Spirit respondents, {pe(vv("Q65", "trans"))} of transgender respondents and {pe(vv("Q65", "anothergender"))} of respondents of another gender, compared with {pe(vv("Q65", "gay"))} of gay and {pe(vv("Q65", "bisexual"))} of bisexual respondents. <a href="#identities">See each identity</a>.')
    f_fr.append(f'Les résultats varient au sein de la communauté. La discrimination a été déclarée par {pf(vv("Q65", "twospirit"))} des répondants bispirituels, {pf(vv("Q65", "trans"))} des répondants transgenres et {pf(vv("Q65", "anothergender"))} des répondants d’un autre genre, comparativement à {pf(vv("Q65", "gay"))} des répondants gais et à {pf(vv("Q65", "bisexual"))} des répondants bisexuels. <a href="#identities">Voir chaque identité</a>.')
    f_en.append(f'{pe(vv("Q44c"))} of 2SLGBTQIA+ respondents said discrimination had hurt their career progress in the past 12 months, compared with {pe(vv("Q44c", O))} of other respondents. The figure was {pe(vv("Q44c", "twospirit"))} for Two-Spirit and {pe(vv("Q44c", "trans"))} for transgender respondents.')
    f_fr.append(f'{pf(vv("Q44c"))} des répondants 2ELGBTQIA+ ont dit que la discrimination avait nui à la progression de leur carrière au cours des 12 derniers mois, comparativement à {pf(vv("Q44c", O))} des autres répondants. Le chiffre était de {pf(vv("Q44c", "twospirit"))} pour les répondants bispirituels et de {pf(vv("Q44c", "trans"))} pour les répondants transgenres.')
    f_en.append(f'Among 2SLGBTQIA+ respondents who experienced discrimination, {pe(vv("Q67g"))} said it was based on sexual orientation and {pe(vv("Q67h"))} on gender identity or expression. Among transgender respondents who experienced discrimination, {pe(vv("Q67h", "trans"))} named gender identity or expression. <a href="#what">See what respondents reported</a>.')
    f_fr.append(f'Parmi les répondants 2ELGBTQIA+ qui ont subi de la discrimination, {pf(vv("Q67g"))} ont dit qu’elle était fondée sur l’orientation sexuelle et {pf(vv("Q67h"))} sur l’identité ou l’expression de genre. Parmi les répondants transgenres qui ont subi de la discrimination, {pf(vv("Q67h", "trans"))} ont nommé l’identité ou l’expression de genre. <a href="#what">Voir ce que les répondants ont déclaré</a>.')
    f_en.append(f'{pe(vv("Q63"))} of 2SLGBTQIA+ respondents were satisfied with how harassment is resolved in their department, compared with {pe(vv("Q63", O))} of other respondents. {pe(vv("Q42"))} felt they could start a formal recourse process without fear of reprisal ({pe(vv("Q42", O))} of other respondents).')
    f_fr.append(f'{pf(vv("Q63"))} des répondants 2ELGBTQIA+ étaient satisfaits de la façon dont le harcèlement est réglé dans leur ministère, comparativement à {pf(vv("Q63", O))} des autres répondants. {pf(vv("Q42"))} estimaient pouvoir entamer un recours officiel sans crainte de représailles ({pf(vv("Q42", O))} des autres répondants).')
    f_en.append(f'{pe(vv("Q77"))} of 2SLGBTQIA+ respondents described their mental health as excellent or very good, compared with {pe(vv("Q77", O))} of other respondents. The figure was {pe(vv("Q77", "trans"))} for transgender respondents and {pe(vv("Q77", "anothergender"))} for respondents of another gender.')
    f_fr.append(f'{pf(vv("Q77"))} des répondants 2ELGBTQIA+ ont qualifié leur santé mentale d’excellente ou de très bonne, comparativement à {pf(vv("Q77", O))} des autres répondants. Le chiffre était de {pf(vv("Q77", "trans"))} pour les répondants transgenres et de {pf(vv("Q77", "anothergender"))} pour les répondants d’un autre genre.')
    f_en.append(f'Harassment reported by 2SLGBTQIA+ respondents rose from {pe(r22["Q58"][G][0])} in 2022 to {pe(vv("Q58"))} in 2024, and discrimination from {pe(r22["Q65"][G][0])} to {pe(vv("Q65"))}. For all respondents, the figures moved from {pe(ps22["Q58"]["2022"])} to {pe(ps22["Q58"]["2024"])} and from {pe(ps22["Q65"]["2022"])} to {pe(ps22["Q65"]["2024"])}. <a href="#trend">See the change since 2022</a>.')
    f_fr.append(f'Le harcèlement déclaré par les répondants 2ELGBTQIA+ est passé de {pf(r22["Q58"][G][0])} en 2022 à {pf(vv("Q58"))} en 2024, et la discrimination, de {pf(r22["Q65"][G][0])} à {pf(vv("Q65"))}. Pour l’ensemble des répondants, les chiffres sont passés de {pf(ps22["Q58"]["2022"])} à {pf(ps22["Q58"]["2024"])} et de {pf(ps22["Q65"]["2022"])} à {pf(ps22["Q65"]["2024"])}. <a href="#trend">Voir l’évolution depuis 2022</a>.')
    f_en.append(f'In the 2025 staffing survey, {pe(t16["twospirit"][0])} of Two-Spirit employees who took part in an advertised process said biases or barriers had disadvantaged them, as did {pe(t16["trans"][0])} of transgender and {pe(t16["nonbinary"][0])} of gender non-binary employees, compared with {pe(t16["hetero"][0])} of heterosexual employees and {pe(t16["all"][0])} of all employees. <a href="#staffing">See staffing</a>.')
    f_fr.append(f'Dans le sondage de 2025 sur la dotation, {pf(t16["twospirit"][0])} des employés bispirituels ayant participé à un processus annoncé ont dit avoir été désavantagés par des préjugés ou des obstacles, tout comme {pf(t16["trans"][0])} des employés transgenres et {pf(t16["nonbinary"][0])} des employés de genre non binaire, comparativement à {pf(t16["hetero"][0])} des employés hétérosexuels et à {pf(t16["all"][0])} de l’ensemble des employés. <a href="#staffing">Voir la dotation</a>.')
    f_en.append(f'In {len(dworse)} of the {len(dpub)} organizations with published results for both groups, 2SLGBTQIA+ respondents reported discrimination more often than other respondents in the same organization (count calculated). Among organizations with at least 100 2SLGBTQIA+ respondents, the highest rate was at {esc(top["o"]["en"])}: {pe(top["d"][0])}, compared with {pe(top["do"][0])} of other respondents there. <a href="#departments">See departments</a>.')
    f_fr.append(f'Dans {len(dworse)} des {len(dpub)} organisations où les résultats des deux groupes sont publiés, les répondants 2ELGBTQIA+ ont déclaré de la discrimination plus souvent que les autres répondants de la même organisation (décompte calculé). Parmi les organisations comptant au moins 100 répondants 2ELGBTQIA+, le taux le plus élevé était à {esc(top["o"]["fr"])} : {pf(top["d"][0])}, comparativement à {pf(top["do"][0])} des autres répondants de cette organisation. <a href="#departments">Voir les ministères</a>.')
    f_en.append(INX['finding'][0])
    f_fr.append(INX['finding'][1])
    f_en.append(SP['f_inter'][0])
    f_fr.append(SP['f_inter'][1])
    f_en.append(SP['f_staff'][0])
    f_fr.append(SP['f_staff'][1])
    f_en.append('The Treasury Board of Canada Secretariat does not report 2SLGBTQIA+ employees in its workforce statistics, because they are not a designated group under the Employment Equity Act. No published source shows their representation, hiring, promotion, pay or separation. <a href="#gaps">See what the data does not show</a>.')
    f_fr.append('Le Secrétariat du Conseil du Trésor du Canada ne présente pas les employés 2ELGBTQIA+ dans ses statistiques sur l’effectif, parce qu’ils ne constituent pas un groupe désigné en vertu de la Loi sur l’équité en matière d’emploi. Aucune source publiée ne présente leur représentation, leur embauche, leur promotion, leur rémunération ou leurs départs. <a href="#gaps">Voir ce que les données ne montrent pas</a>.')

    findings = section('findings', 'Main findings', 'Principaux constats',
                       OL(f_en, f_fr, 'findings') + '<div class="howto"><h3 id="howto">' + S('How to read the numbers', 'Comment lire les chiffres') + '</h3>' + UL(*HOWTO) + '</div>',
                       lede=('These findings come from published Government of Canada survey data. 2SLGBTQIA+ public servants are an equity-seeking group, but they are not a designated group under the Employment Equity Act, so the main evidence about them comes from employee surveys.',
                             'Ces constats proviennent de données de sondage publiées par le gouvernement du Canada. Les fonctionnaires 2ELGBTQIA+ forment un groupe en quête d’équité, mais ils ne constituent pas un groupe désigné en vertu de la Loi sur l’équité en matière d’emploi; les principales données à leur sujet proviennent donc des sondages auprès des employés.'))

    # ----------------------------------------------------------- who responded
    rows, csvr = [], []
    for gid in [G] + idents:
        gg = gl[gid]
        rows.append('<tr>' + th_row(gg['en'], gg['fr']) + td_num(n_(R, 'Q01', gid)) + '</tr>')
        csvr.append([gg['en'], gg['fr'], n_(R, 'Q01', gid)])
    rows.append('<tr>' + th_row('Not 2SLGBTQIA+', 'Non 2ELGBTQIA+') + td_num(n_not) + '</tr>')
    csvr.append(['Not 2SLGBTQIA+', 'Non 2ELGBTQIA+', n_not])
    who_t = T.table('Respondents who answered Question 1, by 2SLGBTQIA+ identity, 2024 survey', 'Répondants ayant répondu à la question 1, selon l’identité 2ELGBTQIA+, sondage de 2024',
                    [('Respondent group', 'Groupe de répondants'), ('Respondents', 'Répondants')], rows,
                    note=('Respondents could select more than one identity, so the identity rows add to more than the 2SLGBTQIA+ total. “Another gender” comes from the gender question, not the 2SLGBTQIA+ question. Counts are rounded in the source and vary slightly from question to question.',
                          'Les répondants pouvaient choisir plus d’une identité; les lignes par identité totalisent donc plus que le total 2ELGBTQIA+. « Autre genre » provient de la question sur le genre et non de la question 2ELGBTQIA+. Les nombres sont arrondis dans la source et varient légèrement d’une question à l’autre.'),
                    csv_name='pses2024-respondents-by-identity.csv', csv_header=['Respondent group', 'Groupe de répondants', 'Respondents (Question 1)'], csv_rows=csvr)
    prof = SNPS['profiles']
    rows, csvr = [], []
    for tid in ('t32', 't33'):
        for en, fr, val in prof[tid]['rows']:
            kind = ('Sexual orientation', 'Orientation sexuelle') if tid == 't32' else ('Identity', 'Identité')
            rows.append('<tr>' + td_text(*kind) + th_row(en, fr) + td_pct(val, 1) + '</tr>')
            csvr.append([kind[0], en, fr, val])
    prof_t = T.table('Respondents to the 2025 Staffing and Non-Partisanship Survey, by sexual orientation and identity', 'Répondants au Sondage sur la dotation et l’impartialité politique de 2025, selon l’orientation sexuelle et l’identité',
                     [('Question', 'Question'), ('Answer', 'Réponse'), ('Share of respondents', 'Part des répondants', 1)], rows,
                     note=('Tables 32 and 33 of the PSC report. The PSC rounds to the nearest whole number and shows groups under 0.5% as 0%.', 'Tableaux 32 et 33 du rapport de la CFP. La CFP arrondit à l’unité et présente les groupes de moins de 0,5 % comme 0 %.'),
                     csv_name='snps2025-respondent-profile-orientation-identity.csv', csv_header=['Question', 'Answer', 'Réponse', 'Share of respondents (%)'], csv_rows=csvr)
    who = section('who', 'Who responded', 'Qui a répondu',
                  P(f'The 2024 survey asked every respondent whether they identify as 2SLGBTQIA+, and which identities apply. {ne(n_lgbt)} respondents said yes and {ne(n_not)} said no. The 2SLGBTQIA+ share among them is {pe(share, 1)} (calculated). This is a share of survey respondents, not of all public servants.',
                    f'Le sondage de 2024 demandait à chaque répondant s’il s’identifie comme 2ELGBTQIA+ et quelles identités s’appliquent. {nf(n_lgbt)} répondants ont répondu oui et {nf(n_not)}, non. La part 2ELGBTQIA+ parmi eux est de {pf(share, 1)} (calculé). Il s’agit d’une part des répondants au sondage, et non de l’ensemble des fonctionnaires.')
                  + who_t + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)')
                  + P('The Public Service Commission also publishes the profile of respondents to its 2025 staffing survey. About one respondent in five preferred not to answer each of these questions.',
                      'La Commission de la fonction publique publie aussi le profil des répondants à son sondage de 2025 sur la dotation. Environ un répondant sur cinq a préféré ne pas répondre à chacune de ces questions.')
                  + prof_t + srcline('src-snps25', 'PSC, 2025 Staffing and Non-Partisanship Survey, Tables 32 and 33', 'CFP, Sondage sur la dotation et l’impartialité politique de 2025, tableaux 32 et 33'),
                  lede=('There is no count of 2SLGBTQIA+ federal employees. The survey figures below describe people who chose to answer.',
                        'Il n’existe aucun dénombrement des employés fédéraux 2ELGBTQIA+. Les chiffres de sondage ci-dessous décrivent les personnes qui ont choisi de répondre.'))

    # ----------------------------------------------------------- experience 2024
    rows, csvr, last = [], [], None
    for q in keyq:
        if q['t'] != last:
            th = orgs['themes'][q['t']]
            rows.append(f'<tr class="grp"><th colspan="5" scope="colgroup">' + S(th['en'], th['fr']) + '</th></tr>')
            last = q['t']
        a, b, c = vv(q['id']), vv(q['id'], O), Q[q['id']]['ps'][0]
        rows.append('<tr>' + th_row(q['en'], q['fr'], dir_note(q['dir']) + f' <span class="qid">{q["id"]}</span>') + td_pct(a, 1) + td_pct(b, 2) + td_pct(c, 3) + '<td>' + compare(a, b, q['dir']) + '</td></tr>')
        csvr.append([q['id'], q['en'], q['fr'], q['dir'], a, b, c])
    exp_t = T.table('2SLGBTQIA+ respondents, other respondents and all respondents, public service, 2024 survey', 'Répondants 2ELGBTQIA+, autres répondants et ensemble des répondants, fonction publique, sondage de 2024',
                    [('Measure', 'Mesure'), ('2SLGBTQIA+', '2ELGBTQIA+', 1), ('Not 2SLGBTQIA+', 'Non 2ELGBTQIA+', 2), ('All respondents', 'Ensemble des répondants', 3), ('2SLGBTQIA+ compared with not 2SLGBTQIA+', '2ELGBTQIA+ comparativement aux non 2ELGBTQIA+', None, 'cmp')],
                    rows, wide=True,
                    note=('Row labels are short summaries written for this site. The full wording of every question is in the question explorer below. “Not 2SLGBTQIA+” means respondents who answered no to the 2SLGBTQIA+ question.',
                          'Les libellés des lignes sont de courts résumés rédigés pour ce site. Le libellé complet de chaque question se trouve dans l’explorateur de questions ci-dessous. « Non 2ELGBTQIA+ » désigne les répondants qui ont répondu non à la question 2ELGBTQIA+.'),
                    csv_name='pses2024-2slgbtqia-key-measures.csv', csv_header=['Question', 'Measure', 'Mesure', 'Better direction', '2SLGBTQIA+ (%)', 'Not 2SLGBTQIA+ (%)', 'All respondents (%)'], csv_rows=csvr)
    exp_t = associate_pride_workplace_table(exp_t)
    worse = [q for q in keyq if q['dir'] != 'neutral' and vv(q['id']) is not None and vv(q['id'], O) is not None and ((vv(q['id']) < vv(q['id'], O)) if q['dir'] == 'higher' else (vv(q['id']) > vv(q['id'], O)))]
    better = [q for q in keyq if q['dir'] != 'neutral' and vv(q['id']) is not None and vv(q['id'], O) is not None and ((vv(q['id']) > vv(q['id'], O)) if q['dir'] == 'higher' else (vv(q['id']) < vv(q['id'], O)))]
    nd = len([q for q in keyq if q['dir'] != 'neutral'])
    gaps4 = sorted(worse, key=lambda q: -abs(vv(q['id']) - vv(q['id'], O)))[:4]
    survey_paths = '<ul id="survey-paths"><li><a href="#explorer"><span class="en" lang="en-CA">Explore a survey question</span><span class="fr" lang="fr-CA">Explorer une question du sondage</span></a></li><li><a href="#identities"><span class="en" lang="en-CA">Compare results by identity</span><span class="fr" lang="fr-CA">Comparer les résultats selon l’identité</span></a></li><li><a href="#what"><span class="en" lang="en-CA">See results on harassment and discrimination</span><span class="fr" lang="fr-CA">Consulter les résultats sur le harcèlement et la discrimination</span></a></li><li><a href="#branches"><span class="en" lang="en-CA">Find results by branch</span><span class="fr" lang="fr-CA">Trouver des résultats par direction générale</span></a></li></ul><p id="survey-data-notes" class="tnote"><span class="en" lang="en-CA">The <a href="https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/EEINFODV.csv">employment equity CSV</a> supplies the first two result columns. “Not 2SLGBTQIA+” means respondents who answered no to the identity question. The all-respondent column comes from <a href="https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-1-sous-ensemble-1.csv">Subset 1</a>. The separate workbook compares with all other respondents and can show different values.</span><span class="fr" lang="fr-CA">Le <a href="https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/EEINFODV.csv">fichier CSV sur l’équité en matière d’emploi</a> fournit les deux premières colonnes de résultats. « Non 2ELGBTQIA+ » désigne les personnes qui ont répondu non à la question sur l’identité. La colonne « Ensemble des répondants » provient du <a href="https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-1-sous-ensemble-1.csv">sous-ensemble 1</a>. Le classeur distinct utilise les autres répondants comme groupe de comparaison et peut présenter des valeurs différentes.</span></p>'
    experience = section('experience', 'Workplace experience, 2024 survey', 'Expérience au travail, sondage de 2024',
                         survey_paths + exp_t + P(f'2SLGBTQIA+ respondents had less favourable results than other respondents on {len(worse)} of the {nd} measures in this table, and more favourable results on {len(better)} (counts calculated). The largest gaps were on these measures: ' + '; '.join(f'{x["en"].lower() if not x["en"].startswith("Call") else x["en"]} ({pe(vv(x["id"]))} compared with {pe(vv(x["id"], O))})' for x in gaps4) + '.',
                                   f'Les répondants 2ELGBTQIA+ ont obtenu des résultats moins favorables que les autres répondants pour {len(worse)} des {nd} mesures de ce tableau, et plus favorables pour {len(better)} (décomptes calculés). Les écarts les plus grands touchent ces mesures : ' + '; '.join(f'{x["fr"][0].lower() + x["fr"][1:]} ({pf(vv(x["id"]))} comparativement à {pf(vv(x["id"], O))})' for x in gaps4) + '.')
                         + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'),
                         lede=('The Public Service Employee Survey (PSES) asks about harassment, discrimination, career support, mental health and confidence in leadership. The 2024 survey ran from October 28 to December 31, 2024. These are public service results for all participating organizations.',
                               'Le Sondage auprès des fonctionnaires fédéraux (SAFF) porte sur le harcèlement, la discrimination, le soutien à la carrière, la santé mentale et la confiance envers la direction. Le sondage de 2024 s’est déroulé du 28 octobre au 31 décembre 2024. Ces résultats portent sur l’ensemble des organisations participantes.'))
    # NOTE: mental health / accommodation / resolution claim checked below in verify_claims()

    # ----------------------------------------------------------- identities
    idq = ['Q58', 'Q65', 'Q44c', 'Q42', 'Q63', 'Q70', 'Q12', 'Q21', 'Q47', 'Q48', 'Q53', 'Q45', 'Q77', 'Q75', 'Q44e', 'Q57_1']
    cols = [('Measure', 'Mesure')] + [(gl[g]['en'], gl[g]['fr']) for g in idents] + [('Not 2SLGBTQIA+', 'Non 2ELGBTQIA+')]
    rows, csvr = [], []
    kq = {q['id']: q for q in keyq}
    for q in idq:
        k = kq[q]
        rows.append('<tr>' + th_row(k['en'], k['fr'], dir_note(k['dir']) + f' <span class="qid">{q}</span>') + ''.join(td_pct(vv(q, g)) for g in idents) + td_pct(vv(q, O)) + '</tr>')
        csvr.append([q, k['en'], k['fr'], k['dir']] + [vv(q, g) for g in idents] + [vv(q, O)])
    rows.append('<tr class="grp">' + th_row('Respondents (Question 1)', 'Répondants (question 1)') + ''.join(td_num(n_(R, 'Q01', g)) for g in idents) + td_num(n_not) + '</tr>')
    id_t = T.table('Results by 2SLGBTQIA+ identity, public service, 2024 survey', 'Résultats selon l’identité 2ELGBTQIA+, fonction publique, sondage de 2024', cols, rows, wide=True,
                   note=('Each identity is reported on its own, and one person can be in more than one column. Intersex respondents can be of any sexual orientation or gender. Small groups have wider margins of error, so read differences of a few points with care.',
                         'Chaque identité est présentée séparément, et une même personne peut figurer dans plus d’une colonne. Les répondants intersexes peuvent être de toute orientation sexuelle ou de tout genre. Les petits groupes ont des marges d’erreur plus larges; il faut donc interpréter avec prudence les écarts de quelques points.'),
                   csv_name='pses2024-results-by-2slgbtqia-identity.csv', csv_header=['Question', 'Measure', 'Mesure', 'Better direction'] + [gl[g]['en'] + ' (%)' for g in idents] + ['Not 2SLGBTQIA+ (%)'], csv_rows=csvr)
    worst_h = max(idents, key=lambda g: vv('Q58', g) or -1)
    worst_mh = min(idents, key=lambda g: vv('Q77', g) if vv('Q77', g) is not None else 999)
    identities = section('identities', 'Results by identity', 'Résultats selon l’identité',
                         id_t + P(f'{PL[worst_h][0][0].upper() + PL[worst_h][0][1:]} reported the most harassment ({pe(vv("Q58", worst_h))}), and {PL[worst_mh][0]} reported the lowest share with excellent or very good mental health ({pe(vv("Q77", worst_mh))}). Two-Spirit, transgender and gender-diverse respondents had less favourable results than the 2SLGBTQIA+ total on most measures in this table.',
                                  f'Les {PL[worst_h][1]} ont déclaré le plus de harcèlement ({pf(vv("Q58", worst_h))}), et les {PL[worst_mh][1]}, la plus faible part ayant une santé mentale excellente ou très bonne ({pf(vv("Q77", worst_mh))}). Les répondants bispirituels, transgenres et de diverses identités de genre ont obtenu des résultats moins favorables que l’ensemble des répondants 2ELGBTQIA+ pour la plupart des mesures de ce tableau.')
                         + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'),
                         lede=('The 2SLGBTQIA+ total combines people with very different experiences. The survey publishes results for each identity a respondent selected.',
                               'Le total 2ELGBTQIA+ regroupe des personnes dont les expériences sont très différentes. Le sondage publie les résultats pour chaque identité choisie par un répondant.'))

    # ----------------------------------------------------------- what happened
    def qrows(ids, groups, labels_from_title=True):
        rows, csvr = [], []
        def items(lang):
            body = [re.sub(r'^Question\s+\S+\.\s*', '', Q[q][f'full_{lang}']) for q in ids]
            # The stem is everything up to the last sentence end shared by all items in the group.
            pre = body[0]
            for b in body[1:]:
                while not b.startswith(pre):
                    pre = pre[:-1]
            cut = max(pre.rfind('? '), pre.rfind('. '), pre.rfind('… '), pre.rfind('... '))
            stem = pre[:cut + 2] if cut >= 0 else ''
            return [b[len(stem):].strip().rstrip('.') for b in body]
        lab_en, lab_fr = items('en'), items('fr')
        for i, q in enumerate(ids):
            short_en, short_fr = lab_en[i], lab_fr[i]
            short_en = short_en[0].upper() + short_en[1:]
            short_fr = short_fr[0].upper() + short_fr[1:]
            rows.append('<tr>' + th_row(esc(short_en), esc(short_fr), f' <span class="qid">{q}</span>') + ''.join(td_pct(vv(q, g), 1 if i2 == 0 else (2 if i2 == 1 else None)) for i2, g in enumerate(groups)) + '</tr>')
            csvr.append([q, short_en, short_fr] + [vv(q, g) for g in groups])
        return rows, csvr
    grp_cols = [(G, '2SLGBTQIA+', '2ELGBTQIA+'), (O, 'Not 2SLGBTQIA+', 'Non 2ELGBTQIA+'), ('trans', 'Transgender', 'Transgenres'), ('twospirit', 'Two-Spirit', 'Bispirituels'), ('gay', 'Gay', 'Gais'), ('lesbian', 'Lesbian', 'Lesbiennes'), ('bisexual', 'Bisexual', 'Bisexuels')]
    gids = [x[0] for x in grp_cols]
    cols = [('Answer', 'Réponse')] + [(x[1], x[2], 1 if i == 0 else (2 if i == 1 else None)) for i, x in enumerate(grp_cols)]
    hdr = ['Question', 'Answer', 'Réponse'] + [x[1] + ' (%)' for x in grp_cols]
    r67, c67 = qrows([f'Q67{c}' for c in 'abcdefghijklm'], gids)
    t67 = T.table('Type of discrimination experienced, among respondents who experienced discrimination, 2024 survey', 'Type de discrimination subie, parmi les répondants ayant subi de la discrimination, sondage de 2024', cols, r67, wide=True,
                  note=(f'Asked only of respondents who said they experienced discrimination ({ne(n_(R, "Q67g", G))} 2SLGBTQIA+ respondents and {ne(n_(R, "Q67g", O))} other respondents answered). Respondents could select more than one type.',
                        f'Question posée seulement aux répondants qui ont dit avoir subi de la discrimination ({nf(n_(R, "Q67g", G))} répondants 2ELGBTQIA+ et {nf(n_(R, "Q67g", O))} autres répondants ont répondu). Les répondants pouvaient choisir plus d’un type.'),
                  csv_name='pses2024-discrimination-types-2slgbtqia.csv', csv_header=hdr, csv_rows=c67)
    r60, c60 = qrows([f'Q60{c}' for c in 'abcdefghijklm'], gids)
    t60 = T.table('Nature of the harassment experienced, among respondents who experienced harassment, 2024 survey', 'Nature du harcèlement subi, parmi les répondants ayant subi du harcèlement, sondage de 2024', cols, r60, wide=True,
                  csv_name='pses2024-harassment-nature-2slgbtqia.csv', csv_header=hdr, csv_rows=c60)
    r62, c62 = qrows([f'Q62{c}' for c in 'abcdefghijklmnop'], gids)
    t62 = T.table('Why respondents did not file a grievance or formal complaint about harassment, 2024 survey', 'Raisons pour lesquelles les répondants n’ont pas déposé de grief ou de plainte officielle pour harcèlement, sondage de 2024', cols, r62, wide=True,
                  csv_name='pses2024-harassment-reasons-not-filing-2slgbtqia.csv', csv_header=hdr, csv_rows=c62)
    r69, c69 = qrows([f'Q69{c}' for c in 'abcdefghijklmnop'], gids)
    t69 = T.table('Why respondents did not file a grievance or formal complaint about discrimination, 2024 survey', 'Raisons pour lesquelles les répondants n’ont pas déposé de grief ou de plainte officielle pour discrimination, sondage de 2024', cols, r69, wide=True,
                  csv_name='pses2024-discrimination-reasons-not-filing-2slgbtqia.csv', csv_header=hdr, csv_rows=c69)
    r66a, c66a = qrows([f'Q66{c}' for c in 'abcdefg'], gids)
    r66b, c66b = qrows([f'Q59{c}' for c in 'abcdefg'], gids)
    r66 = ['<tr class="grp"><th colspan="8" scope="colgroup">' + S('Discrimination (Question 66)', 'Discrimination (question 66)') + '</th></tr>'] + r66a + ['<tr class="grp"><th colspan="8" scope="colgroup">' + S('Harassment (Question 59)', 'Harcèlement (question 59)') + '</th></tr>'] + r66b
    c66 = c66a + c66b
    t66 = T.table('Who the discrimination (Question 66) and harassment (Question 59) came from, 2024 survey', 'Provenance de la discrimination (question 66) et du harcèlement (question 59), sondage de 2024', cols, r66, wide=True,
                  csv_name='pses2024-sources-of-harassment-discrimination-2slgbtqia.csv', csv_header=hdr, csv_rows=c66)
    what = section('what', 'What respondents reported about harassment and discrimination', 'Ce que les répondants ont déclaré sur le harcèlement et la discrimination',
                   t67 + P(f'Sexual orientation was named by {pe(vv("Q67g", "gay"))} of gay and {pe(vv("Q67g", "lesbian"))} of lesbian respondents who experienced discrimination. Gender identity or expression was named by {pe(vv("Q67h", "trans"))} of transgender respondents. Disability was named by {pe(vv("Q67l"))} of 2SLGBTQIA+ respondents, compared with {pe(vv("Q67l", O))} of other respondents.',
                           f'L’orientation sexuelle a été nommée par {pf(vv("Q67g", "gay"))} des répondants gais et {pf(vv("Q67g", "lesbian"))} des répondantes lesbiennes ayant subi de la discrimination. L’identité ou l’expression de genre a été nommée par {pf(vv("Q67h", "trans"))} des répondants transgenres. La déficience a été nommée par {pf(vv("Q67l"))} des répondants 2ELGBTQIA+, comparativement à {pf(vv("Q67l", O))} des autres répondants.')
                   + details('Show the nature of the harassment', 'Afficher la nature du harcèlement', t60)
                   + details('Show who the harassment and discrimination came from', 'Afficher la provenance du harcèlement et de la discrimination', t66)
                   + h3('not-filing', 'Why people did not file a complaint', 'Pourquoi des personnes n’ont pas déposé de plainte') + t62
                   + P(f'The most common reasons were that it would not make a difference ({pe(vv("Q62n"))} of 2SLGBTQIA+ respondents) and fear of reprisal ({pe(vv("Q62l"))}, compared with {pe(vv("Q62l", O))} of other respondents).',
                       f'Les raisons les plus fréquentes étaient que cela ne changerait rien ({pf(vv("Q62n"))} des répondants 2ELGBTQIA+) et la crainte de représailles ({pf(vv("Q62l"))}, comparativement à {pf(vv("Q62l", O))} des autres répondants).')
                   + details('Show the same reasons for discrimination', 'Afficher les mêmes raisons pour la discrimination', t69)
                   + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'),
                   lede=('These questions were asked only of respondents who said they had been harassed or discriminated against. Each figure is the share who selected that answer.',
                         'Ces questions ont été posées seulement aux répondants qui ont dit avoir subi du harcèlement ou de la discrimination. Chaque chiffre est la part ayant choisi cette réponse.'))

    # ----------------------------------------------------------- trend 2022 -> 2024
    tq = ['Q58', 'Q65', 'Q63', 'Q70', 'Q42', 'Q12', 'Q21', 'Q53', 'Q47', 'Q43', 'Q45', 'Q34', 'Q54', 'Q81', 'Q74', 'Q75', 'Q57_1', 'Q67g', 'Q67h']
    rows, csvr = [], []
    for q in tq:
        a22 = (r22.get(q) or {}).get(G)
        if not a22:
            continue
        lab = kq.get(q) or {'en': Q[q]['full_en'].split('. ', 1)[-1], 'fr': Q[q]['full_fr'].split('. ', 1)[-1]}
        if q == 'Q67g':
            lab = {'en': 'Discrimination based on sexual orientation (of those discriminated against)', 'fr': 'Discrimination fondée sur l’orientation sexuelle (parmi les personnes discriminées)'}
        if q == 'Q67h':
            lab = {'en': 'Discrimination based on gender identity or expression (of those discriminated against)', 'fr': 'Discrimination fondée sur l’identité ou l’expression de genre (parmi les personnes discriminées)'}
        d = Q[q]['dir']
        p22, p24 = ps22.get(q, {}).get('2022'), ps22.get(q, {}).get('2024')
        rows.append('<tr>' + th_row(lab['en'], lab['fr'], dir_note(d) + f' <span class="qid">{q}</span>') + td_pct(a22[0], 2) + td_pct(vv(q), 1) + td_pct(p22) + td_pct(p24) + '</tr>')
        csvr.append([q, lab['en'], lab['fr'], d, a22[0], a22[1], vv(q), vv(q, O), p22, p24])
    tr_t = T.table('2SLGBTQIA+ respondents in 2022 and 2024, with all respondents for context', 'Répondants 2ELGBTQIA+ en 2022 et en 2024, avec l’ensemble des répondants comme contexte',
                   [('Measure', 'Mesure'), ('2SLGBTQIA+, 2022', '2ELGBTQIA+, 2022', 2), ('2SLGBTQIA+, 2024', '2ELGBTQIA+, 2024', 1), ('All respondents, 2022', 'Ensemble des répondants, 2022'), ('All respondents, 2024', 'Ensemble des répondants, 2024')], rows, wide=True,
                   note=('2022 values come from the TBS 2022 PSES results tables; 2024 values come from the 2024 open data. Questions were matched by wording, and question numbers changed between surveys. Items whose answer scale changed (questions 19, 44 and 73) are not compared. Results for all respondents dropped on many questions between 2022 and 2024, so compare each group with that context.',
                         'Les valeurs de 2022 proviennent des tableaux de résultats du SAFF 2022 du SCT; celles de 2024, des données ouvertes de 2024. Les questions ont été appariées selon leur libellé, et leur numéro a changé d’un sondage à l’autre. Les éléments dont l’échelle de réponse a changé (questions 19, 44 et 73) ne sont pas comparés. Les résultats de l’ensemble des répondants ont baissé pour de nombreuses questions entre 2022 et 2024; il faut donc comparer chaque groupe à ce contexte.'),
                   csv_name='pses2022-2024-2slgbtqia-trend.csv', csv_header=['Question (2024 numbering)', 'Measure', 'Mesure', 'Better direction', '2SLGBTQIA+ 2022 (%)', 'All other respondents 2022 (%)', '2SLGBTQIA+ 2024 (%)', 'Not 2SLGBTQIA+ 2024 (%)', 'All respondents 2022 (%)', 'All respondents 2024 (%)'], csv_rows=csvr)
    sub22 = [g for g in s22['groups'] if g['id'] != G]
    rows, csvr = [], []
    for g in sub22:
        h22 = (r22.get('Q58') or {}).get(g['id']); d22 = (r22.get('Q65') or {}).get(g['id'])
        rows.append('<tr>' + th_row(g['en'], g['fr']) + td_pct(h22[0] if h22 else None, 2) + td_pct(vv('Q58', g['id']), 1) + td_pct(d22[0] if d22 else None, 2) + td_pct(vv('Q65', g['id']), 1) + '</tr>')
        csvr.append([g['en'], g['fr'], h22[0] if h22 else None, vv('Q58', g['id']), d22[0] if d22 else None, vv('Q65', g['id'])])
    tr2 = T.table('Harassment and discrimination by identity, 2022 and 2024 surveys', 'Harcèlement et discrimination selon l’identité, sondages de 2022 et de 2024',
                  [('Identity', 'Identité'), ('Harassment, 2022', 'Harcèlement, 2022', 2), ('Harassment, 2024', 'Harcèlement, 2024', 1), ('Discrimination, 2022', 'Discrimination, 2022', 2), ('Discrimination, 2024', 'Discrimination, 2024', 1)], rows, wide=True,
                  note=('Lower is better. Pansexual and “another sexual orientation” were not reported separately in the 2022 tables.', 'Un résultat plus bas est préférable. Les catégories « pansexuel » et « autre orientation sexuelle » n’étaient pas présentées séparément dans les tableaux de 2022.'),
                  csv_name='pses2022-2024-harassment-discrimination-by-identity.csv', csv_header=['Identity', 'Identité', 'Harassment 2022 (%)', 'Harassment 2024 (%)', 'Discrimination 2022 (%)', 'Discrimination 2024 (%)'], csv_rows=csvr)
    original_2022_workbook = '<p>' + S(
        '<a data-gce-survey-source="ds-6946d84d8d25" href="../workbook-browser.html?dataset=ds-6946d84d8d25&amp;lang=en&amp;sheet=2SLGBTQIA%2B%20vs%20Non-2SLGBTQIA%2B">Open the original 2022 survey table for 2SLGBTQIA+ respondents</a>',
        '<a data-gce-survey-source="ds-6946d84d8d25" href="../workbook-browser.html?dataset=ds-6946d84d8d25&amp;lang=fr&amp;sheet=2SLGBTQIA%2B%20vs%20Non-2SLGBTQIA%2B">Consulter le tableau original du SAFF de 2022 pour les répondants 2ELGBTQIA+</a>',
    ) + '</p>'
    trend = section('trend', 'Change since 2022', 'Évolution depuis 2022',
                    original_2022_workbook + tr_t + tr2 + srcline('src-pses22tables', 'TBS, 2022 PSES results tables by employee group', 'SCT, tableaux des résultats du SAFF 2022 par groupe d’employés'),
                    lede=('The 2022 survey was the first to publish results for 2SLGBTQIA+ respondents as a group. This section compares 2022 with 2024.',
                          'Le sondage de 2022 a été le premier à publier des résultats pour les répondants 2ELGBTQIA+ en tant que groupe. Cette section compare 2022 et 2024.'))

    # ----------------------------------------------------------- explorer
    explorer = section('explorer', 'Explore every survey question', 'Explorer toutes les questions du sondage',
                       tool_explorer(P(f'Choose a question to compare every identity group, or choose a group to see all {len(s24["q"])} questions of the 2024 survey. In the question view, each group is compared with all respondents. In the group view, the difference is calculated against respondents who answered no to the 2SLGBTQIA+ question; all respondents are shown for context.',
                                       f'Choisissez une question pour comparer tous les groupes d’identité, ou un groupe pour voir les {len(s24["q"])} questions du sondage de 2024. Dans la vue par question, chaque groupe est comparé à l’ensemble des répondants. Dans la vue par groupe, l’écart est calculé par rapport aux personnes qui ont répondu non à la question 2ELGBTQIA+; l’ensemble des répondants est présenté à titre de contexte.'))
                       + '<p class="dl"><a href="data/csv/pses2024-all-questions-by-group.csv" download>' + S('Download every question for every group (CSV)', 'Télécharger toutes les questions pour tous les groupes (CSV)') + '</a></p>'
                       + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)'))

    # ----------------------------------------------------------- staffing (SNPS 2025)
    pk = ['all', 'hetero', 'cis', 'lesbian', 'gay', 'bisexual', 'asexual', 'pansexual', 'twospirit', 'trans', 'queer', 'questioning', 'intersex', 'nonbinary', 'anothergender', 'women', 'men']
    blocks = []
    for tid, csvn in (('t16', 'snps2025-biases-barriers-2slgbtqia.csv'), ('t5', 'snps2025-merit-2slgbtqia.csv'), ('t8', 'snps2025-fairness-2slgbtqia.csv'), ('t10', 'snps2025-transparency-2slgbtqia.csv')):
        t = SNPS['tables'][tid]
        cols, rows, header, csvr = snps_rows(tid, pk)
        note = None
        if tid == 't16':
            note = ('Among employees who took part in an advertised staffing process between April 1, 2024, and March 31, 2025. The PSC shows “n/a” for intersex respondents in this table. Rows may not add to 100 because of rounding.',
                    'Parmi les employés ayant participé à un processus de dotation annoncé entre le 1er avril 2024 et le 31 mars 2025. La CFP indique « s.o. » pour les répondants intersexes dans ce tableau. La somme des lignes peut ne pas donner 100 en raison de l’arrondissement.')
        blocks.append(T.table(t['title_en'].split(': ', 1)[1], t['title_fr'].split(' : ', 1)[1], cols, rows, wide=True, note=note, csv_name=csvn, csv_header=header, csv_rows=csvr))
    staffing = section('staffing', 'Hiring and staffing', 'Embauche et dotation',
                       h3('staff-bias', 'Biases and barriers in staffing, 2025 survey', 'Préjugés et obstacles dans la dotation, sondage de 2025') + blocks[0]
                       + P(f'Two-Spirit employees had the highest share reporting biases or barriers ({pe(t16["twospirit"][0])}). Lesbian ({pe(t16["lesbian"][0])}) and gay ({pe(t16["gay"][0])}) employees were more likely to report them than heterosexual employees ({pe(t16["hetero"][0])}). The report does not give results for 2SLGBTQIA+ employees as a single group.',
                           f'Les employés bispirituels affichent la plus forte proportion à signaler des préjugés ou des obstacles ({pf(t16["twospirit"][0])}). Les employées lesbiennes ({pf(t16["lesbian"][0])}) et les employés gais ({pf(t16["gay"][0])}) étaient plus susceptibles de les signaler que les employés hétérosexuels ({pf(t16["hetero"][0])}). Le rapport ne présente pas de résultats pour les employés 2ELGBTQIA+ en tant que groupe unique.')
                       + h3('staff-merit', 'Views on merit, fairness and transparency, 2025 survey', 'Opinions sur le mérite, l’équité et la transparence, sondage de 2025') + blocks[1] + blocks[2] + blocks[3]
                       + P(f'Intersex employees had the lowest agreement that advertised job requirements reflect the position ({pe(t5["intersex"][1])}) and, with Two-Spirit employees, the lowest agreement that non-advertised appointments are done fairly ({pe(t8["intersex"][1])} and {pe(t8["twospirit"][1])}, compared with {pe(t8["cis"][1])} of cisgender employees).',
                           f'Les employés intersexes étaient les moins nombreux à convenir que les exigences annoncées correspondent au poste ({pf(t5["intersex"][1])}) et, avec les employés bispirituels, à convenir que les nominations non annoncées sont équitables ({pf(t8["intersex"][1])} et {pf(t8["twospirit"][1])}, comparativement à {pf(t8["cis"][1])} des employés cisgenres).')
                       + srcline('src-snps25', 'PSC, 2025 Staffing and Non-Partisanship Survey, Tables 5, 8, 10 and 16', 'CFP, Sondage sur la dotation et l’impartialité politique de 2025, tableaux 5, 8, 10 et 16')
                       + SP['staffing'],
                       lede=('The Public Service Commission (PSC) asks employees about merit, fairness and biases in staffing. Its 2025 report shows results by sexual orientation and identity. Each group is shown on its own, so the rows overlap.',
                             'La Commission de la fonction publique (CFP) interroge les employés sur le mérite, l’équité et les préjugés dans la dotation. Son rapport de 2025 présente les résultats selon l’orientation sexuelle et l’identité. Chaque groupe est présenté séparément; les lignes se chevauchent donc.'))

    # ----------------------------------------------------------- departments
    rows, csvr = [], []
    for x in sorted(org_rows, key=lambda x: x['o']['en']):
        o = x['o']
        worse_d = x['d'][0] is not None and x['do'][0] is not None and x['d'][0] > x['do'][0]
        name = (o['en'] + ' ' + o['fr']).lower()
        rows.append(f'<tr data-name="{esc(name)}" data-worse="{1 if worse_d else 0}" data-pub="{1 if x["d"][0] is not None else 0}">' + th_row(esc(o['en']), esc(o['fr']), sort=o['en'].lower())
                    + td_num(x['d'][1]) + td_pct(x['h'][0], 1) + td_pct(x['ho'][0], 2) + td_pct(x['d'][0], 1) + td_pct(x['do'][0], 2) + td_pct(x['c'][0], 1) + td_pct(x['r'][0], 1) + td_pct(x['m'][0], 1)
                    + td_pct(SP['dept23'].get(o['en'], (None, None))[0], 1) + td_pct(SP['dept23'].get(o['en'], (None, None))[1], 2) + '</tr>')
        csvr.append([o['en'], o['fr'], x['d'][1], x['h'][0], x['ho'][0], x['d'][0], x['do'][0], x['c'][0], x['co'][0], x['r'][0], x['ro'][0], x['m'][0], x['mo'][0]] + list(SP['dept23'].get(o['en'], (None, None))))
    dep_t = T.table('2SLGBTQIA+ and other respondents by organization, 2024 survey', 'Répondants 2ELGBTQIA+ et autres répondants selon l’organisation, sondage de 2024',
                    [('Organization', 'Organisation'), ('2SLGBTQIA+ respondents (discrimination question)', 'Répondants 2ELGBTQIA+ (question sur la discrimination)'), ('Harassment: 2SLGBTQIA+', 'Harcèlement : 2ELGBTQIA+', 1), ('Harassment: not 2SLGBTQIA+', 'Harcèlement : non 2ELGBTQIA+', 2),
                     ('Discrimination: 2SLGBTQIA+', 'Discrimination : 2ELGBTQIA+', 1), ('Discrimination: not 2SLGBTQIA+', 'Discrimination : non 2ELGBTQIA+', 2), ('Discrimination hurt career: 2SLGBTQIA+', 'La discrimination a nui à la carrière : 2ELGBTQIA+', 1),
                     ('Could start recourse without fear: 2SLGBTQIA+', 'Recours sans crainte : 2ELGBTQIA+', 1), ('Satisfied with how harassment is resolved: 2SLGBTQIA+', 'Satisfaits du règlement du harcèlement : 2ELGBTQIA+', 1),
                     ('Biases or barriers in staffing, 2023: 2SLGBTQIA+', 'Préjugés ou obstacles en dotation, 2023 : 2ELGBTQIA+', 1), ('Biases or barriers in staffing, 2023: not 2SLGBTQIA+', 'Préjugés ou obstacles en dotation, 2023 : non 2ELGBTQIA+', 2)],
                    rows, wide=True, sortable=True, tid='tdept',
                    note=('Harassment, discrimination, “discrimination hurt career” and biases or barriers in staffing are shares who said yes, so lower is better. The other columns are shares of positive answers. The last two columns come from the PSC 2023 staffing survey, which covers organizations under the Public Service Employment Act and asks about advertised processes between September 2022 and September 2023. Small organizations often have suppressed results.',
                          'Le harcèlement, la discrimination, « la discrimination a nui à la carrière » et les préjugés ou obstacles en dotation sont des parts ayant répondu oui; un résultat plus bas est donc préférable. Les autres colonnes sont des parts de réponses positives. Les deux dernières colonnes proviennent du sondage de 2023 de la CFP sur la dotation, qui porte sur les organisations assujetties à la Loi sur l’emploi dans la fonction publique et sur les processus annoncés entre septembre 2022 et septembre 2023. Les résultats des petites organisations sont souvent supprimés.'),
                    csv_name='pses2024-2slgbtqia-by-organization.csv',
                    csv_header=['Organization', 'Organisation', '2SLGBTQIA+ respondents (Q65)', 'Harassment 2SLGBTQIA+ (%)', 'Harassment not 2SLGBTQIA+ (%)', 'Discrimination 2SLGBTQIA+ (%)', 'Discrimination not 2SLGBTQIA+ (%)', 'Discrimination hurt career 2SLGBTQIA+ (%)', 'Discrimination hurt career not 2SLGBTQIA+ (%)', 'Recourse without fear 2SLGBTQIA+ (%)', 'Recourse without fear not 2SLGBTQIA+ (%)', 'Satisfied harassment resolution 2SLGBTQIA+ (%)', 'Satisfied harassment resolution not 2SLGBTQIA+ (%)', 'SNPS 2023 biases or barriers 2SLGBTQIA+ (%)', 'SNPS 2023 biases or barriers not 2SLGBTQIA+ (%)'],
                    csv_rows=csvr)
    top3 = big[:3]
    departments = section('departments', 'Departments and agencies', 'Ministères et organismes',
                          h3('dept-table', 'Harassment, discrimination and recourse by organization', 'Harcèlement, discrimination et recours selon l’organisation')
                          + filters('tdept', 'deptCount', [('worse', 'Show only organizations where 2SLGBTQIA+ respondents reported more discrimination', 'Afficher seulement les organisations où les répondants 2ELGBTQIA+ ont déclaré plus de discrimination'), ('pub', 'Show only organizations with a published result', 'Afficher seulement les organisations ayant un résultat publié')])
                          + dep_t
                          + P(f'Discrimination results for both groups are published for {len(dpub)} organizations. 2SLGBTQIA+ respondents reported more discrimination than other respondents in {len(dworse)} of them, the same in {len(dsame)} and less in {len(dpub) - len(dworse) - len(dsame)}. For harassment, they reported more in {len(hworse)} of {len(hpub)} (counts calculated). Among organizations with at least 100 2SLGBTQIA+ respondents, the highest discrimination rates were at '
                              + '; '.join(f'{esc(x["o"]["en"])} ({pe(x["d"][0])}, compared with {pe(x["do"][0])})' for x in top3) + '.',
                              f'Les résultats sur la discrimination des deux groupes sont publiés pour {len(dpub)} organisations. Les répondants 2ELGBTQIA+ ont déclaré plus de discrimination que les autres répondants dans {len(dworse)} d’entre elles, autant dans {len(dsame)} et moins dans {len(dpub) - len(dworse) - len(dsame)}. Pour le harcèlement, ils en ont déclaré plus dans {len(hworse)} sur {len(hpub)} (décomptes calculés). Parmi les organisations comptant au moins 100 répondants 2ELGBTQIA+, les taux de discrimination les plus élevés étaient à '
                              + '; '.join(f'{esc(x["o"]["fr"])} ({pf(x["d"][0])}, comparativement à {pf(x["do"][0])})' for x in top3) + '.')
                          + h3('dept-profile', 'One organization: all key measures', 'Une organisation : toutes les mesures clés')
                          + P(f'In the 2023 staffing survey, 2SLGBTQIA+ respondents reported biases or barriers more often than other respondents in {SP["dept23_counts"][0]} of the {SP["dept23_counts"][1]} organizations with published results for both groups (count calculated).',
                              f'Dans le sondage de 2023 sur la dotation, les répondants 2ELGBTQIA+ ont signalé des préjugés ou obstacles plus souvent que les autres répondants dans {SP["dept23_counts"][0]} des {SP["dept23_counts"][1]} organisations ayant des résultats publiés pour les deux groupes (décompte calculé).')
                          + tool_profile(P(f'Choose an organization to see its 2024 results for 2SLGBTQIA+ and other respondents on {len(keyq)} measures, with the public service result for 2SLGBTQIA+ respondents, and its staffing survey results for 2023 and 2025.',
                                           f'Choisissez une organisation pour voir ses résultats de 2024 pour les répondants 2ELGBTQIA+ et les autres répondants sur {len(keyq)} mesures, avec le résultat de la fonction publique pour les répondants 2ELGBTQIA+, ainsi que ses résultats aux sondages sur la dotation de 2023 et de 2025.'))
                          + srcline('src-pses24ee', '2024 PSES, results by employment equity group (EEINFODV)', 'SAFF 2024, résultats par groupe visé par l’équité (EEINFODV)')
                          + srcline('src-snps23open', 'PSC, 2023 and 2025 Staffing and Non-Partisanship Survey open data by organization', 'CFP, données ouvertes des sondages sur la dotation et l’impartialité politique de 2023 et de 2025 par organisation'),
                          lede=('The 2024 survey publishes results for 2SLGBTQIA+ respondents in each participating organization. There are no workforce figures by organization for this group.',
                                'Le sondage de 2024 publie des résultats pour les répondants 2ELGBTQIA+ de chaque organisation participante. Il n’existe aucun chiffre sur l’effectif par organisation pour ce groupe.'))

    branches = section('branches', 'Results by branch', 'Résultats par direction générale',
                       tool_branches(P(f'The 2024 survey publishes results by branch (the second organizational level) for 2SLGBTQIA+ respondents and for respondents who are not 2SLGBTQIA+. {len(bidx["depts"])} organizations have at least one published branch result for this group. Small branches have few respondents, so check the counts.',
                                       f'Le sondage de 2024 publie des résultats par direction générale (deuxième niveau organisationnel) pour les répondants 2ELGBTQIA+ et pour les répondants qui ne sont pas 2ELGBTQIA+. {len(bidx["depts"])} organisations ont au moins un résultat publié par direction générale pour ce groupe. Les petites directions générales comptent peu de répondants; vérifiez donc les nombres.'),
                                     ['Most rows show the share of positive answers. Rows marked “lower is better” show the share reporting a problem.', 'The count (n) is the number of respondents in the group who answered the question.',
                                      '“Not published” means the survey suppressed the result, usually because too few people answered. It does not mean zero.', 'Branches are listed as named in the survey file. Organization structures change, so a branch name may not match the current structure.'],
                                     ['La plupart des lignes présentent la part de réponses positives. Les lignes marquées « un résultat plus bas est préférable » présentent la part qui signale un problème.', 'Le nombre (n) est le nombre de répondants du groupe qui ont répondu à la question.',
                                      '« Non publié » signifie que le sondage a supprimé le résultat, en général parce que trop peu de personnes ont répondu. Cela ne veut pas dire zéro.', 'Les directions générales sont nommées comme dans le fichier du sondage. Les structures changent; le nom d’une direction générale peut donc ne pas correspondre à la structure actuelle.'])
                       + srcline('src-pses24branch', '2024 PSES, employee groups by second organizational level (EELEVEL2ID)', 'SAFF 2024, groupes d’employés par deuxième niveau organisationnel (EELEVEL2ID)'))

    gaps = section('gaps', 'What the published data does not show', 'Ce que les données publiées ne montrent pas',
                   UL(['<strong>Representation.</strong> The Treasury Board of Canada Secretariat publishes workforce counts only for the four designated groups and for Black employees. No published source gives the number or share of 2SLGBTQIA+ federal employees, by organization, occupation, level or region.',
                       '<strong>Hiring, promotion, separation and pay.</strong> None of these are published for 2SLGBTQIA+ employees. The PSC promotion rate study and the TBS employment equity reports cover designated groups only.',
                       '<strong>Executives.</strong> The 2024 survey file used here does not combine 2SLGBTQIA+ identity with executive status, so the experience of 2SLGBTQIA+ executives cannot be read from it.',
                       '<strong>Intersections.</strong> Results for 2SLGBTQIA+ employees by racial and Indigenous group are available for ten anti-racism and career questions of the 2024 survey only (see the intersections section). They are not available for harassment, discrimination, general mental health or the other survey questions, for staffing, or by organization.',
                       '<strong>Staffing by organization.</strong> The PSC open data gives staffing results by organization for 2SLGBTQIA+ respondents in 2023 and by sexual orientation and identity in 2025, but many results in small organizations are not published. The 2023 and 2025 groups are defined differently and cannot be compared directly.',
                       '<strong>Earlier years.</strong> Surveys before 2022 did not ask the current 2SLGBTQIA+ question, so longer trends are not available.'],
                      ['<strong>Représentation.</strong> Le Secrétariat du Conseil du Trésor du Canada publie des chiffres sur l’effectif seulement pour les quatre groupes désignés et pour les employés noirs. Aucune source publiée ne donne le nombre ou la part des employés fédéraux 2ELGBTQIA+, par organisation, profession, niveau ou région.',
                       '<strong>Embauche, promotion, départs et rémunération.</strong> Aucune de ces données n’est publiée pour les employés 2ELGBTQIA+. L’étude de la CFP sur les taux de promotion et les rapports du SCT sur l’équité en matière d’emploi portent seulement sur les groupes désignés.',
                       '<strong>Cadres.</strong> Le fichier du sondage de 2024 utilisé ici ne combine pas l’identité 2ELGBTQIA+ et le statut de cadre; l’expérience des cadres 2ELGBTQIA+ ne peut donc pas en être tirée.',
                       '<strong>Intersections.</strong> Les résultats des employés 2ELGBTQIA+ selon le groupe racial et autochtone sont disponibles seulement pour dix questions du sondage de 2024 sur la lutte contre le racisme et la carrière (voir la section sur les intersections). Ils ne sont pas disponibles pour le harcèlement, la discrimination, la santé mentale en général ou les autres questions du sondage, ni pour la dotation ou par organisation.',
                       '<strong>Dotation par organisation.</strong> Les données ouvertes de la CFP donnent des résultats sur la dotation par organisation pour les répondants 2ELGBTQIA+ en 2023 et selon l’orientation sexuelle et l’identité en 2025, mais de nombreux résultats des petites organisations ne sont pas publiés. Les groupes de 2023 et de 2025 sont définis différemment et ne peuvent pas être comparés directement.',
                       '<strong>Années antérieures.</strong> Les sondages antérieurs à 2022 ne posaient pas la question 2ELGBTQIA+ actuelle; des tendances plus longues ne sont donc pas disponibles.'])
                   + P('These gaps are themselves a finding. Advocates can ask an organization for the data it holds, such as its own survey breakdowns, complaint records and exit interviews, within privacy limits.',
                       'Ces lacunes constituent en soi un constat. Les défenseurs peuvent demander à une organisation les données qu’elle détient, comme ses propres ventilations de sondage, ses registres de plaintes et ses entrevues de départ, dans le respect de la protection des renseignements personnels.'))

    law = section('law', 'Laws and commitments', 'Lois et engagements', LAW_PRIDE + srcline('src-laws', 'Justice Laws Website and linked Government of Canada pages', 'Site Web de la législation (Justice) et pages du gouvernement du Canada indiquées'),
                  lede=('These are the main federal laws and commitments that apply. Commitments are not results; the data above shows results.',
                        'Voici les principales lois et les principaux engagements fédéraux applicables. Les engagements ne sont pas des résultats; les données ci-dessus présentent les résultats.'))
    ask = related_evidence([
        ('what', 'See the harassment and discrimination results', 'Voir les résultats sur le harcèlement et la discrimination'),
        ('explorer', 'Compare survey answers', 'Comparer les réponses au sondage'),
        ('sources', 'Check the original sources and methods', 'Consulter les sources originales et la méthode'),
    ])
    sources = section('sources', 'Sources and methods', 'Sources et méthode', '<div class="srclist">' + SOURCES_COMMON() + SRC_PRIDE + SP['sources'] + INX['source'] + '</div>' + METHOD_NOTE('pride-fierte'),
                      lede=('Each figure on this site comes from one of these sources. Open data from the Government of Canada is used under the Open Government Licence – Canada.',
                            'Chaque chiffre de ce site provient de l’une de ces sources. Les données ouvertes du gouvernement du Canada sont utilisées en vertu de la Licence du gouvernement ouvert – Canada.'))

    body = (hero(('Federal public service data', 'Données sur la fonction publique fédérale'),
                 ('2SLGBTQIA+ employees in the federal public service', 'Employés 2ELGBTQIA+ dans la fonction publique fédérale'),
                 ('2SLGBTQIA+ public servants answer the same employee surveys as everyone else, but they are not counted in federal workforce statistics. This site brings together every published Government of Canada result on their experience at work: harassment and discrimination, careers, mental health, staffing, and results by organization and branch. It also shows where the published data stops.',
                  'Les fonctionnaires 2ELGBTQIA+ répondent aux mêmes sondages que tous les autres employés, mais ils ne sont pas dénombrés dans les statistiques fédérales sur l’effectif. Ce site rassemble tous les résultats publiés par le gouvernement du Canada sur leur expérience au travail : harcèlement et discrimination, carrière, santé mentale, dotation, et résultats par organisation et par direction générale. Il montre aussi où s’arrêtent les données publiées.'),
                 ('Employee survey results from 2022 and 2024. Staffing survey results from 2023 and 2025.', 'Résultats des sondages auprès des fonctionnaires de 2022 et de 2024. Résultats des sondages sur la dotation de 2023 et de 2025.'),
                 ('Read the main findings', 'Lire les principaux constats'))
            + toc([('findings', 'Main findings', 'Principaux constats'), ('who', 'Who responded', 'Qui a répondu'), ('experience', 'Workplace experience', 'Expérience au travail'),
                   ('identities', 'Results by identity', 'Résultats selon l’identité'), ('intersections', 'Racialized and Indigenous 2SLGBTQIA+ employees', 'Employés 2ELGBTQIA+ racisés et autochtones'), ('what', 'Harassment and discrimination', 'Harcèlement et discrimination'), ('trend', 'Change since 2022', 'Évolution depuis 2022'),
                   ('explorer', 'Explore every question', 'Explorer toutes les questions'), ('staffing', 'Hiring and staffing', 'Embauche et dotation'), ('departments', 'Departments and agencies', 'Ministères et organismes'),
                   ('branches', 'Results by branch', 'Résultats par direction générale'), ('gaps', 'What the data does not show', 'Ce que les données ne montrent pas'), ('law', 'Laws and commitments', 'Lois et engagements'),
                   ('ask', 'Find related evidence', 'Trouver des données connexes'), ('sources', 'Sources and methods', 'Sources et méthode')])
            + findings + who + experience + identities + SP['inter'] + what + trend + explorer + staffing + departments + branches + gaps + law + ask + sources)

    ps_g = {q['id']: R.get(q['id'], {}).get(G) for q in keyq}
    cfg = {'dir': hub, 'modified': MODIFIED,
           'title': {'en': '2SLGBTQIA+ employees in the federal public service | GC Equity', 'fr': 'Employés 2ELGBTQIA+ dans la fonction publique fédérale | Équité GC'},
           'mast': {'en': '2SLGBTQIA+ employee data', 'fr': 'Données sur les employés 2ELGBTQIA+'},
           'description': 'Published Government of Canada survey data on 2SLGBTQIA+ federal public servants: harassment, discrimination, careers, mental health, staffing, and results by organization and branch.',
           'js': {'prefix': 'pride-', 'title': {'en': '2SLGBTQIA+ employees in the federal public service | GC Equity', 'fr': 'Employés 2ELGBTQIA+ dans la fonction publique fédérale | Équité GC'},
                  'surveyFile': 'data/survey-2024.json', 'orgFile': 'data/pses-orgs-2024.json', 'branchDir': 'data/branches/',
                  'snpsFile': 'data/snps-orgs.json', 'snpsSets': SP['snpsSets'],
                  'groupLabel': {'en': '2SLGBTQIA+', 'fr': '2ELGBTQIA+'}, 'otherLabel': {'en': 'Not 2SLGBTQIA+', 'fr': 'Non 2ELGBTQIA+'},
                  'explorerComparator': O, 'explorerDefaultQ': 'Q65', 'ps': ps_g,
                  'aiQuestion': {'en': 'What do published Government of Canada data show about harassment and discrimination experienced by 2SLGBTQIA+ employees in the federal public service?', 'fr': 'Que montrent les données publiées du gouvernement du Canada sur le harcèlement et la discrimination subis par les employés 2ELGBTQIA+ de la fonction publique fédérale?'},
                  'aiAbout': {'en': '2SLGBTQIA+ employees in the federal public service', 'fr': 'les employés 2ELGBTQIA+ de la fonction publique fédérale'}}}
    copy_assets(hub, 'pride-')
    (HD / 'index.html').write_text(page_shell(cfg, body), encoding='utf-8')
    claims = {'worse': len(worse), 'better': len(better), 'nd': nd}
    print('pride built', claims, 'tables', T.n)
    return claims


# ---------------------------------------------------------------- laws text
def law_item(name_en, name_fr, cite, url_en, url_fr, text_en, text_fr):
    return ('<div class="law"><h3>' + S(f'<a href="{url_en}">{name_en}</a>', f'<a href="{url_fr}">{name_fr}</a>') + '</h3><p class="cite">' + S(*cite) + '</p>' + P(text_en, text_fr) + '</div>')


CHRA = law_item('Canadian Human Rights Act', 'Loi canadienne sur les droits de la personne', ('R.S.C., 1985, c. H-6', 'L.R.C. (1985), ch. H-6'),
                'https://laws-lois.justice.gc.ca/eng/acts/h-6/page-1.html', 'https://laws-lois.justice.gc.ca/fra/lois/h-6/page-1.html',
                'Subsection 3(1) lists the prohibited grounds of discrimination. They include race, national or ethnic origin, colour, religion, sex, sexual orientation, and gender identity or expression. Section 3.1 states that discrimination can be based on one ground or on the effect of a combination of grounds. The Act applies to federal departments and agencies as employers.',
                'Le paragraphe 3(1) énumère les motifs de distinction illicite. Ils comprennent la race, l’origine nationale ou ethnique, la couleur, la religion, le sexe, l’orientation sexuelle et l’identité ou l’expression de genre. L’article 3.1 précise que la discrimination peut être fondée sur un seul motif ou sur l’effet combiné de plusieurs motifs. La Loi s’applique aux ministères et organismes fédéraux en tant qu’employeurs.')
LABOUR = law_item('Canada Labour Code, Part II, and the Work Place Harassment and Violence Prevention Regulations', 'Code canadien du travail, partie II, et Règlement sur la prévention du harcèlement et de la violence dans le lieu de travail', ('SOR/2020-130', 'DORS/2020-130'),
                  'https://laws-lois.justice.gc.ca/eng/regulations/SOR-2020-130/', 'https://laws-lois.justice.gc.ca/fra/reglements/DORS-2020-130/',
                  'These set out employer obligations to prevent and respond to harassment and violence in the work place, including a workplace assessment, a prevention policy and a resolution process.',
                  'Ces textes établissent les obligations de l’employeur en matière de prévention du harcèlement et de la violence dans le lieu de travail et d’intervention, notamment une évaluation du lieu de travail, une politique de prévention et un processus de règlement.')
PSEA = law_item('Public Service Employment Act', 'Loi sur l’emploi dans la fonction publique', ('S.C. 2003, c. 22, ss. 12, 13', 'L.C. 2003, ch. 22, art. 12 et 13'),
                'https://laws-lois.justice.gc.ca/eng/acts/P-33.01/', 'https://laws-lois.justice.gc.ca/fra/lois/P-33.01/',
                'Amendments that came into force in 2021 and 2023 require that assessment methods be evaluated for biases and barriers that disadvantage persons belonging to any equity-seeking group, and that reasonable efforts be made to remove them (subsection 36(2)). The Public Service Commission and deputy heads can investigate errors, omissions or improper conduct that result from such biases or barriers.',
                'Des modifications entrées en vigueur en 2021 et en 2023 exigent que les méthodes d’évaluation soient évaluées pour déceler les préjugés et les obstacles qui désavantagent les membres de tout groupe en quête d’équité, et que des efforts raisonnables soient faits pour les éliminer (paragraphe 36(2)). La Commission de la fonction publique et les administrateurs généraux peuvent enquêter sur les erreurs, omissions ou conduites irrégulières qui découlent de tels préjugés ou obstacles.')
LAW_PRIDE = (CHRA + LABOUR + PSEA
             + law_item('Employment Equity Act', 'Loi sur l’équité en matière d’emploi', ('S.C. 1995, c. 44', 'L.C. 1995, ch. 44'),
                        'https://laws-lois.justice.gc.ca/eng/acts/e-5.401/page-1.html', 'https://laws-lois.justice.gc.ca/fra/lois/e-5.401/page-1.html',
                        'The Act names four designated groups: women, Aboriginal peoples, persons with disabilities and members of visible minorities. 2SLGBTQIA+ people are not a designated group, which is why no workforce statistics are published for them. In December 2023, the Employment Equity Act Review Task Force recommended creating two new designated groups, Black people and 2SLGBTQI+ people, and the Minister of Labour announced a commitment to do so. Check the <a href="https://www.canada.ca/en/employment-social-development/corporate/portfolio/labour/programs/employment-equity/consultation-act-modernization.html">Labour Program page</a> for the current status.',
                        'La Loi désigne quatre groupes : les femmes, les autochtones, les personnes handicapées et les membres des minorités visibles. Les personnes 2ELGBTQIA+ ne forment pas un groupe désigné; c’est pourquoi aucune statistique sur l’effectif n’est publiée à leur sujet. En décembre 2023, le Groupe de travail sur l’examen de la Loi sur l’équité en matière d’emploi a recommandé de créer deux nouveaux groupes désignés, les personnes noires et les personnes 2ELGBTQI+, et le ministre du Travail a annoncé un engagement en ce sens. Consultez la <a href="https://www.canada.ca/fr/emploi-developpement-social/ministere/portefeuille/travail/programmes/equite-emploi/consultation-modernisation-loi.html">page du Programme du travail</a> pour connaître l’état d’avancement.')
             + law_item('Apology to LGBTQ2 communities and the LGBT Purge', 'Excuses aux communautés LGBTQ2 et purge LGBT', ('November 28, 2017', '28 novembre 2017'),
                        'https://www.canada.ca/en/women-gender-equality/free-to-be-me/apology-discrimination-individuals-families-communities.html', 'https://www.canada.ca/fr/femmes-egalite-genres/sois-toi-meme/excuses-discrimination-communautes-individus-familles.html',
                        'The Prime Minister delivered a formal apology in the House of Commons, including for the unjust treatment of LGBTQ2 federal public servants, members of the Canadian Armed Forces and the Royal Canadian Mounted Police during what is known as the LGBT Purge.',
                        'Le premier ministre a présenté des excuses officielles à la Chambre des communes, notamment pour le traitement injuste des fonctionnaires fédéraux, des membres des Forces armées canadiennes et de la Gendarmerie royale du Canada LGBTQ2 pendant ce qu’on appelle la purge LGBT.')
             + law_item('Federal 2SLGBTQI+ Action Plan', 'Plan d’action fédéral 2ELGBTQI+', ('Launched August 28, 2022', 'Lancé le 28 août 2022'),
                        'https://www.canada.ca/en/women-gender-equality/free-to-be-me/federal-2slgbtqi-plus-action-plan.html', 'https://publications.gc.ca/collections/collection_2022/fegc-wage/SW21-188-2022-fra.pdf',
                        'Women and Gender Equality Canada leads this whole-of-government plan to advance rights and equality for 2SLGBTQI+ people. It is a commitment, not a measure of workplace results.',
                        'Femmes et Égalité des genres Canada dirige ce plan pangouvernemental visant à faire progresser les droits et l’égalité des personnes 2ELGBTQI+. Il s’agit d’un engagement, et non d’une mesure des résultats en milieu de travail.'))


def SOURCES_COMMON():
    return (src('src-pses24ee', '2024 Public Service Employee Survey open datasets: employment equity derived variables (EEINFODV) and main dataset', 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
                'Ensembles de données ouvertes du Sondage auprès des fonctionnaires fédéraux de 2024 : variables dérivées sur l’équité en matière d’emploi (EEINFODV) et ensemble principal', 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
                ('Treasury Board of Canada Secretariat (TBS) and Statistics Canada', 'Secrétariat du Conseil du Trésor du Canada (SCT) et Statistique Canada'),
                ('2024 survey, October 28 to December 31, 2024', 'Sondage de 2024, du 28 octobre au 31 décembre 2024'),
                ('Survey respondents in participating federal organizations', 'Répondants au sondage des organisations fédérales participantes'),
                ('Every 2024 result by group, for the public service and for each organization. The value shown is the affirmative share published by TBS (AGREE); for Question 77 it is the share answering excellent or very good. All respondents come from the main dataset. Files are held on the GC Equity site in byte-for-byte parts.',
                 'Tous les résultats de 2024 par groupe, pour la fonction publique et pour chaque organisation. La valeur présentée est la part affirmative publiée par le SCT (AGREE); pour la question 77, il s’agit de la part ayant répondu excellente ou très bonne. Les résultats de l’ensemble des répondants proviennent de l’ensemble principal. Les fichiers sont conservés sur le site Équité GC en parties identiques à l’original.'))
            + src('src-pses24branch', '2024 Public Service Employee Survey: Employee Groups by Second Organizational Level (EELEVEL2ID)', 'https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
                  'Sondage auprès des fonctionnaires fédéraux de 2024 : groupes d’employés par deuxième niveau organisationnel (EELEVEL2ID)', 'https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f',
                  ('TBS and Statistics Canada', 'SCT et Statistique Canada'), ('2024 survey', 'Sondage de 2024'), ('Survey respondents in organizations and their branches', 'Répondants des organisations et de leurs directions générales'),
                  ('Branch results for the group and for respondents not in the group.', 'Résultats par direction générale pour le groupe et pour les répondants qui n’en font pas partie.'))
            + src('src-pses22tables', '2022/2023 PSES results tables by employee group (Excel)', 'https://open.canada.ca/data/en/dataset/9f9501f3-8188-4386-87ba-50730a979044',
                  'Tableaux des résultats du SAFF 2022-2023 par groupe d’employés (Excel)', 'https://ouvert.canada.ca/data/fr/dataset/9f9501f3-8188-4386-87ba-50730a979044',
                  ('TBS', 'SCT'), ('2022 survey, November 21, 2022, to February 5, 2023', 'Sondage de 2022, du 21 novembre 2022 au 5 février 2023'),
                  ('Survey respondents in participating federal organizations', 'Répondants au sondage des organisations fédérales participantes'),
                  ('2022 results for each group and the comparator named in each table. The values match the 2022 employment equity derived-variable open data where both exist.',
                   'Résultats de 2022 pour chaque groupe et pour le groupe de comparaison indiqué dans chaque tableau. Les valeurs correspondent aux données ouvertes des variables dérivées sur l’équité de 2022 lorsque les deux existent.'))
            + src('src-snps25', '2025 Staffing and Non-Partisanship Survey', SNPS['url_en'], 'Sondage sur la dotation et l’impartialité politique de 2025', SNPS['pdf_fr'],
                  ('Public Service Commission of Canada (PSC)', 'Commission de la fonction publique du Canada (CFP)'),
                  ('Surveyed June 5 to August 14, 2025; staffing experiences from April 1, 2024, to March 31, 2025; report dated March 9, 2026', 'Sondage du 5 juin au 14 août 2025; expériences de dotation du 1er avril 2024 au 31 mars 2025; rapport daté du 9 mars 2026'),
                  ('Employees of organizations under the Public Service Employment Act', 'Employés des organisations assujetties à la Loi sur l’emploi dans la fonction publique'),
                  ('Report tables transcribed into data/psc/snps-2025-report-tables.json and checked against the PDF by a script.', 'Tableaux du rapport transcrits dans data/psc/snps-2025-report-tables.json et vérifiés par un script par rapport au PDF.'))
            + src('src-laws', 'Justice Laws Website', 'https://laws-lois.justice.gc.ca/eng/', 'Site Web de la législation (Justice)', 'https://laws-lois.justice.gc.ca/fra/',
                  ('Department of Justice Canada', 'Ministère de la Justice Canada'), ('Consolidated Acts and regulations', 'Lois et règlements codifiés'), ('Federal laws', 'Lois fédérales'),
                  ('Summaries of the laws that apply. Read the Act for the exact wording.', 'Résumés des lois applicables. Consultez la Loi pour le libellé exact.'))
            + src('src-gcequity', 'GC Equity / Équité GC', 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/', 'Équité GC', 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/?lang=fr',
                  ('Anti-Racism Ambassadors Network (ARAN) public servants', 'Fonctionnaires du Réseau des ambassadeurs de la lutte contre le racisme (RAAR)'), ('Data files as of November 2026', 'Fichiers de données en date de novembre 2026'),
                  ('See each dataset', 'Voir chaque ensemble de données'), ('Where the source files used here are held, with checksums and source registers.', 'Où sont conservés les fichiers sources utilisés ici, avec les sommes de contrôle et les registres des sources.')))


SRC_PRIDE = ''


def METHOD_NOTE(hub):
    return (h3('method', 'Method', 'Méthode')
            + UL(['Figures are copied from the files listed above. Counts and differences marked “calculated” were worked out by this site, and the scripts that do it are in the repository (scripts/build-group-hubs-data.py and scripts/build-group-hubs-pages.py).',
                  'Suppressed survey cells are shown as “Not published”. They are never estimated or filled in from other results.',
                  'Survey results and workforce statistics describe different populations and are never combined.',
                  'The TBS 2024 employment equity results workbook (PSES_Employment Equity Results Tables 2024) is also held on the GC Equity site. Its values differ from the 2024 open data for the same groups, so this site uses the open data and does not use that workbook.'],
                 ['Les chiffres sont repris des fichiers énumérés ci-dessus. Les nombres et les écarts marqués « calculé » ont été établis par ce site, et les scripts utilisés se trouvent dans le dépôt (scripts/build-group-hubs-data.py et scripts/build-group-hubs-pages.py).',
                  'Les cellules de sondage supprimées sont présentées comme « Non publié ». Elles ne sont jamais estimées ni remplies à partir d’autres résultats.',
                  'Les résultats de sondage et les statistiques sur l’effectif décrivent des populations différentes et ne sont jamais combinés.',
                  'Le classeur du SCT sur les résultats de 2024 relatifs à l’équité en matière d’emploi (PSES_Employment Equity Results Tables 2024) est aussi conservé sur le site Équité GC. Ses valeurs diffèrent de celles des données ouvertes de 2024 pour les mêmes groupes; ce site utilise donc les données ouvertes et n’utilise pas ce classeur.'])
            + '<p class="dl"><a href="https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/tree/main/' + hub + '/data">' + S('Every data file used on this page, on GitHub', 'Tous les fichiers de données utilisés sur cette page, sur GitHub') + '</a></p>')


if __name__ == '__main__':
    build_pride()
    if len(sys.argv) < 2 or sys.argv[1] != 'pride':
        import group_hub_racialized
        group_hub_racialized.build_racialized()
