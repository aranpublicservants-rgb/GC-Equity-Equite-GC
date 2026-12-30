#!/usr/bin/env python3
"""Build communities/indigenous/fr.html from communities/indigenous/index.html.

The French page runs the same script and data as the English page. Only the
visible prose, labels and the language-aware helpers differ. Survey question
wording comes from the official French text published in the repository
(racialized-racises/data/csv/pses2024-all-questions-by-group.csv); organization
names come from data/department-identity-crosswalk.json. The original French
static tables are kept in scripts/indigenous-fr-static.fragment and are shown in a
collapsible section, so no content that was unique to the old fr.html is lost.
"""
import html, importlib.util, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EN = ROOT / 'communities/indigenous/index.html'
OUT = ROOT / 'communities/indigenous/fr.html'
STATIC = ROOT / 'scripts/indigenous-fr-static.fragment'
BASE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/'

# Generated placement blocks are owned by the shared placement builder, not the
# translation generator. Strip the English block, then regenerate the French
# block using the same register and localized summary metadata.
spec = importlib.util.spec_from_file_location("gce_placements", ROOT / "scripts/apply-view-placements.py")
placements = importlib.util.module_from_spec(spec)
spec.loader.exec_module(placements)
en = placements.BLOCK_RE.sub("", EN.read_text(), count=1)
static = STATIC.read_text()


def once(text, old, new):
    assert text.count(old) == 1, (old[:80], text.count(old))
    return text.replace(old, new)


def section(text, sid, fr):
    """Replace the whole <section class="view" id="view-sid"> element."""
    a = text.index('<section class="view" id="view-%s">' % sid)
    b = text.index('</section>', a) + len('</section>')
    return text[:a] + fr + text[b:]


# ---- data used by the static French pieces -------------------------------
D = json.loads(re.search(r'^const DATA=(\{.*\});$', en, re.M)[1])
maps = json.loads(re.search(r'^const QFR=(\{.*\});$', en, re.M)[1])
orgfr = json.loads(re.search(r'^const ORGFR=(\{.*\});$', en, re.M)[1])
QFR = maps


def pct(v):
    return '%s %%' % v


# The French static survey table, public service, from the original page.
exp_static = re.search(r'<section id="experience">(.*?)</section>', static, re.S)[1]
exp_table_source = re.search(r'<div class="scroll".*?</div>', exp_static, re.S)[0]
exp_table = exp_table_source.replace('class="scroll"', 'class="tblwrap"')
snps_start = static.index('<div id="snps-2025-staffing-barriers"')
snps_end = static.index('Source de la Commission de la fonction publique</a></p></div>') + len('Source de la Commission de la fonction publique</a></p></div>')
snps_card = static[snps_start:snps_end] + '''<script>(()=>{const restore=()=>{if(location.hash==="#snps-2025-staffing-barriers")document.getElementById("snps-2025-staffing-barriers").scrollIntoView({block:"start",behavior:"instant"});};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",restore,{once:true});else restore();window.addEventListener("load",restore,{once:true});})();</script>'''
static_wo_snps = static[:snps_start] + static[snps_end:]
static_wo_snps = static_wo_snps.replace('<main>', '', 1).replace('</main>', '', 1)
static_inner = re.sub(r'^<h1>.*?</h1><p>.*?</p>', '', static_wo_snps, count=1, flags=re.S)
assert not static_inner.startswith('<h1>')
# The same complete national table is rendered in the main evidence section above.
# Keep the legacy #experience target and workbook link, leaving every other static table unchanged.
static_inner = once(static_inner, exp_table_source,
                    '<p><a href="#static-indigenous-data">Voir les 14 résultats de la fonction publique ci-dessus</a>.</p>')
# These links belong to the optional static tables; the interactive tools keep the page menu.
static_inner = re.sub(r'<nav class="toc"([^>]*)>(.*?)</nav>',
                      r'<div class="static-table-links" role="group"\1>\2</div>',
                      static_inner, count=1, flags=re.S)

# default scan (same rule as the page script: service-wide Indigenous baseline, 5+ points)
def neg(q):
    return D['QMETA'][q][0] == 'neg'
ps = D['IND']['Public Service']
scan = []
for o, v in D['IND'].items():
    if o == 'Public Service':
        continue
    for q in D['QORDER']:
        x = v.get(q)
        if x is None or ps.get(q) is None:
            continue
        worse = x > ps[q] if neg(q) else x < ps[q]
        gap = abs(x - ps[q])
        if worse and gap >= 5:
            scan.append((gap, o, q, x, ps[q]))
scan.sort(key=lambda r: -r[0])  # stable, like Array.sort in the page script
scan_rows = ''.join(
    '<tr><th scope="row">%s</th><td>%s (%s)</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
        html.escape(orgfr.get(o, o)), html.escape(QFR[q]), q, pct(x), pct(b), g)
    for g, o, q, x, b in scan[:10])
scan_static = (
    '<details open><summary>Tableau statique des écarts par défaut : les 10 plus grands</summary>'
    '<div class="scroll" role="region" tabindex="0" aria-label="Analyse des obstacles par défaut : les 10 plus grands écarts (SAFF 2024)">'
    '<table><caption>Analyse des obstacles par défaut : les 10 plus grands écarts (SAFF 2024)</caption>'
    '<thead><tr><th scope="col">Organisme</th><th scope="col">Question</th><th scope="col">Autochtones</th>'
    '<th scope="col">Autochtones, ensemble de la fonction publique</th><th scope="col">Écart (points)</th></tr></thead>'
    '<tbody>' + scan_rows + '</tbody></table></div>'
    '<p>Ces écarts sont des indices à examiner. Aucune cellule supprimée n’est reconstituée.</p></details>')

# ---- French sections ------------------------------------------------------
S = {}
S['experience'] = '''<section class="view" id="view-experience">
  <h2>Expérience au travail par thème</h2><p><a data-gce-survey-source="ds-ac3f91d90de9" href="../../workbook-browser.html?dataset=ds-ac3f91d90de9&amp;lang=fr&amp;sheet=Indigenous_Autochtone">Consulter le tableau complet du SAFF 2024 pour les employés autochtones</a></p>
  <p id="pses-workbook-scope">Le classeur sommaire du Conseil du Trésor, accessible par le lien ci-dessus, est une publication distincte. Il compare les répondants autochtones à tous les autres répondants. Les tableaux ci-dessous utilisent le fichier de données sur l’équité en matière d’emploi pour les répondants autochtones et le sous-ensemble 1 pour l’ensemble des répondants de la fonction publique, y compris les répondants autochtones. Certains résultats diffèrent d’une publication à l’autre. Pour les répondants autochtones, le classeur présente 72 % pour la Q24 (ligne 80), 14 % pour la Q58 (ligne 101) et 17 % pour la Q65 (ligne 154), contre 75 %, 12 % et 9 % pour tous les autres répondants. Le fichier de données sur l’équité en matière d’emploi utilisé sur cette page donne 69 % (7 325 réponses), 20 % (7 320) et 16 % (7 320). Les lignes du classeur ne donnent pas le nombre de réponses. Consultez les deux publications séparément.</p>
  <p class="lede">Réponses des employés autochtones au sondage de 2024, regroupées selon les cinq thèmes de cette page. Chaque résultat est présenté à côté du résultat de l’ensemble de la fonction publique et de l’écart entre les deux. Il s’agit du portrait le plus complet des points où l’expérience des employés autochtones s’éloigne de la moyenne de l’effectif.</p>
  <div id="pillarBlocks"></div>
  <div class="card">
    <div class="actionbar"><button type="button" id="expCopy">Copier le tableau complet</button><button type="button" id="expCsv">Télécharger le CSV</button></div>
  </div>
  <section id="static-indigenous-data" style="max-width:70rem;margin:1rem auto;padding:1rem"><h2>Données publiées du sondage</h2><p>Vérification SAC : les résultats de 2024 des répondants autochtones pour les Q24 (70 %), Q42 (46 %), Q45 (55 %) et Q65 (14 %) concordent avec le <a href="%(b)sisc/equity-explorer/?lang=fr">profil SAC distinct</a> (970 réponses arrondies pour chaque question). Pour les résultats globaux, les bases des questions sur les mesures d’adaptation et les comparaisons ministérielles, consultez le <a href="%(b)sisc/?lang=fr">profil SAC d’Équité-GC</a>.</p><p>SAFF 2024, répondants autochtones comparés à l’ensemble des répondants de la fonction publique.</p>%(t)s<p><a href="#view-sources">Sources et méthodes</a></p></section>
</section>'''.replace('%(b)s', BASE).replace('%(t)s', exp_table)

S['representation'] = '''<section class="view" id="view-representation">
  <h2>Représentation et disponibilité de la main-d’œuvre</h2>
  <p class="lede">La disponibilité de la main-d’œuvre autochtone, soit la part de la main-d’œuvre disponible pour le gouvernement fédéral qui est autochtone, est de <strong>4,0 %</strong>. Les barres comparent la représentation autochtone de chaque organisme au repère commun de 4,0 % pour l’ensemble de la fonction publique, et non à l’estimation de disponibilité propre à chaque ministère. Pour SAC, l’estimation propre au ministère est de 5,6 %; consultez le <a href="%(b)sisc/?lang=fr">profil de SAC</a>. Le rouge indique un résultat sous la disponibilité.</p>
  <div class="card">
    <div class="controls">
      <div class="ctl"><label for="repTier">Taille de l’organisme</label><select id="repTier"><option value="all">Tous les organismes</option><option value="xl">Très grands (10 000 et plus)</option><option value="l">Grands (5 000 à 9 999)</option><option value="m">Moyens (1 000 à 4 999)</option><option value="s">Petits (moins de 1 000)</option></select></div>
      <div class="ctl"><label for="repSort">Ordre</label><select id="repSort"><option value="gap">Du plus loin sous la disponibilité au plus proche</option><option value="rep">De la représentation la plus élevée à la plus basse</option><option value="name">Organisme (A à Z)</option></select></div>
    </div>
    <details id="repReadoutToggle" hidden><summary>Consulter ou imprimer le tableau</summary>
    <div id="repReadout" data-no-visual class="tblwrap" role="region" tabindex="0" aria-label="Représentation autochtone par organisme" hidden>
      <table><caption>Représentation autochtone par organisme</caption><thead><tr><th scope="col">Organisme</th><th scope="col" class="num">Représentation (%)</th><th scope="col" class="num rep-print-col">Effectif de l’organisme</th><th scope="col" class="num rep-print-col">Écart par rapport à 4,0 % (points)</th></tr></thead><tbody></tbody></table>
    </div>
      <div class="actionbar"><button type="button" id="repPrint">Imprimer ce tableau</button></div>
    </details>
    <details id="repChartExpanded" open hidden><summary>Graphique de la représentation</summary>
      <p id="repChartHint">Le graphique présente jusqu’à 45 organismes. Faites défiler horizontalement pour voir le graphique en entier.</p>
      <div id="repChart" role="region" tabindex="0" aria-label="Graphique de la représentation autochtone par organisme" aria-describedby="repChartHint"></div>
    </details>
    <div id="repSummary" style="font-size:13px;color:var(--ink-soft);margin-top:6px"></div>
    <div class="actionbar" style="margin-top:10px"><button type="button" id="repFilteredCsv">Télécharger les résultats affichés (CSV)</button> <button type="button" id="repCsv">Télécharger tous les organismes (CSV)</button></div>
  </div>
</section>'''.replace('%(b)s', BASE)

S['staffing'] = '''<section class="view" id="view-staffing">
  <h2>Recrutement et dotation</h2><p class="fswep-link"><a lang="fr-CA" href="../../youth-and-students/?lang=fr#fswep-external-appointments">Voir les nominations externes de personnes autochtones dans le cadre du PFETE</a></p>
''' + snps_card + '''

  <p class="lede">La représentation résulte des personnes qui entrent et de celles qui progressent. Voici les étapes de dotation où les candidats autochtones sont le plus souvent perdus, selon les vérifications de la Commission de la fonction publique et son tableau de bord de dotation. Les chiffres ci-dessous valent pour l’ensemble de la fonction publique; ce sont les données de dotation de votre organisme qui permettent de passer du constat à l’action, et la dernière section explique comment les demander.</p>
  <div class="card" style="border-left:5px solid var(--rust)">
    <h3>L’entonnoir du recrutement : où les candidats autochtones sont écartés <span class="conf conf-official">données officielles</span></h3>
    <p class="howto">La vérification du recrutement par la Commission de la fonction publique suit chaque groupe désigné de la candidature à la nomination. Le « ratio de représentation » correspond à la représentation à l’étape de la nomination divisée par la représentation à l’étape de la candidature. Un ratio de 1,00 signifie qu’un groupe termine là où il a commencé; un ratio inférieur à 1,00 signifie que le groupe représente une part plus petite des nominations que des candidatures. Ce n’est pas un taux de sélection individuel.</p>
    <div class="istat-row">
      <div class="istat"><div class="istat-num below">0,83</div><div class="istat-lab">Ratio de représentation des candidats autochtones dans l’entonnoir du recrutement. Sous 1,00 : des candidats autochtones sont perdus entre la candidature et la nomination.</div></div>
      <div class="istat"><div class="istat-num">Entrevues</div><div class="istat-lab">La vérification a constaté que l’étape de l’entrevue explique l’ensemble de la baisse pour les candidats autochtones; la vérification des références n’a aidé que les femmes, et l’étape de la nomination elle-même n’a pas compensé la perte.</div></div>
    </div>
    <p style="font-size:13px;color:var(--ink-soft);margin-top:6px">Source : Commission de la fonction publique, vérification de la représentation de l’équité en matière d’emploi dans le recrutement. Le ratio de représentation compare la part des candidats autochtones à la part des personnes autochtones nommées.</p>
  </div>
  <div class="card">
    <h3>Évaluation du mérite et présélection automatisée</h3>
    <p class="howto">La façon dont les candidats sont présélectionnés avant l’évaluation détermine qui arrive jusqu’à l’entrevue. La vérification de l’évaluation préalable par la Commission a constaté que la présélection automatisée et organisationnelle a réduit la représentation des candidats situés à une intersection de groupes, notamment les personnes autochtones en situation de handicap, et que seulement environ la moitié des organismes avaient des mécanismes de responsabilisation pour le détecter.</p>
    <ul class="tight">
      <li>Les critères de présélection, y compris la façon dont l’expérience et la scolarité ont été jugées et dont le statut de citoyenneté a été traité, ont été relevés comme des points où la représentation a diminué.</li>
      <li>Les pertes s’additionnent pour les personnes qui sont autochtones et qui appartiennent aussi à un autre groupe, ce qu’un décompte à un seul axe peut entièrement manquer.</li>
      <li>La correction est locale : examinez les taux de réussite à la présélection de votre organisme selon l’identité autochtone, ainsi que les personnes qui établissent et examinent les critères.</li>
    </ul>
  </div>
  <div class="card">
    <h3>Nominations intérimaires : le parcours non suivi</h3>
    <p class="howto">Les nominations intérimaires alimentent principalement les promotions, et c’est le seul flux de dotation qui ne figure dans aucun tableau du Conseil du Trésor. Seul le tableau de bord de dotation de la Commission de la fonction publique les présente par groupe, et le comité de l’équité du Conseil national mixte a désigné la représentation de l’équité dans les nominations intérimaires comme un point de consultation pour 2024-2025.</p>
    <p style="margin:0 0 10px">Si la représentation autochtone atteint la disponibilité dans l’ensemble, mais diminue aux niveaux supérieurs, l’obstacle s’est probablement déplacé en amont, vers les personnes qui obtiennent des nominations intérimaires et le niveau de ces nominations. Cela peut être vérifié : obtenez la part des nominations intérimaires selon l’identité autochtone et le sous-groupe pour votre organisme.</p>
    <p style="margin:0"><a href="https://www.canada.ca/fr/commission-fonction-publique/services/outils-ressources-dotation-evaluation/specialistes-ressources-humaines-gestionnaires-embauchants/boite-outils-ressources-humaines/tableaux-bord-dotation.html" target="_blank" rel="noopener">Tableaux de bord de dotation de la Commission de la fonction publique →</a></p>
  </div>
</section>'''

S['leadership'] = '''<section class="view" id="view-leadership">
  <h2>Leadership</h2>
  <p class="lede">La représentation globale et la représentation dans les rangs de la direction sont deux questions distinctes. Les employés autochtones sont à la disponibilité de la main-d’œuvre, ou au-dessus, dans l’ensemble de la fonction publique, ce qui fait du portrait des niveaux supérieurs le point à surveiller : les gains à l’entrée comptent peu s’ils n’atteignent pas les tables où se prennent les décisions.</p>
  <div class="card">
    <div class="istat-row">
      <div class="istat"><div class="istat-num">5,5 %</div><div class="istat-lab">Représentation autochtone dans l’administration publique centrale, supérieure au repère de disponibilité de la main-d’œuvre de 4,0 %.</div></div>
      <div class="istat"><div class="istat-num">4,0 %</div><div class="istat-lab">Disponibilité de la main-d’œuvre autochtone pour l’ensemble de la fonction publique (non propre à un ministère).</div></div>
    </div>
    <p class="howto" style="margin-top:12px">Une représentation globale supérieure à la disponibilité est un résultat réel, qu’il faut énoncer clairement. La question qu’il soulève est celle de la répartition : ces 5,5 % sont-ils répartis également entre les classifications et les niveaux, ou concentrés dans les groupes de niveau subalterne et d’alimentation, alors que le groupe de la direction demeure moins représenté? Les nominations intérimaires (section précédente) sont le mécanisme qui explique habituellement la différence.</p>
    <p style="margin:0"><a href="https://hiring-embauche.psc-cfp.gc.ca/data-donnees/?lang=fr" target="_blank" rel="noopener">Vérifier la représentation des Autochtones dans la direction de votre organisme (données de la CFP) →</a></p>
  </div>
</section>'''

S['subgroups'] = '''<section class="view" id="view-subgroups">
  <h2>Premières Nations, Métis et Inuit</h2>
  <p class="lede">Le chiffre unique « autochtones » masque de réelles différences entre les trois groupes. Cette section les présente séparément, pour l’ensemble de la fonction publique. Les résultats des Inuit sont publiés pour beaucoup moins d’organismes, car la population est petite; il faut donc lire le chiffre des Inuit avec une prudence particulière.</p>
  <div class="card">
    <div class="ctl" style="margin-bottom:8px"><label for="subQ">Question</label><select id="subQ"></select></div>
    <div id="subChart"></div>
  </div>
  <div class="card">
    <h3>Toutes les questions, par sous-groupe</h3>
    <div class="tblwrap"><table id="subTable"><caption>SAFF 2024 par sous-groupe autochtone, ensemble de la fonction publique. Le tiret signifie que le résultat n’est pas publié (effectif trop petit). Source : fichier de variables dérivées de l’équité en matière d’emploi.</caption><thead></thead><tbody></tbody></table></div>
  </div>
</section>'''

S['compare'] = '''<section class="view" id="view-compare">
  <h2>Comparer les organismes</h2>
  <p class="lede">Choisissez une question pour classer tous les organismes selon le résultat de leurs employés autochtones; le résultat des Autochtones de l’ensemble de la fonction publique est indiqué. Utilisez cet outil pour repérer où l’expérience est la plus difficile et où elle est la meilleure.</p>
  <div class="card">
    <div class="ctl" style="margin-bottom:8px"><label for="cmpQ">Question</label><select id="cmpQ"></select></div>
    <div id="cmpChart"></div>
    <label for="cmpFinding" style="font:600 12px/1 inherit;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-soft);display:block;margin-top:12px">Constat prêt à copier</label>
    <textarea id="cmpFinding" rows="3" style="width:100%;font:13px/1.5 var(--mono);border:1.5px solid var(--line);border-radius:7px;padding:10px;margin-top:6px" readonly></textarea>
    <p class="signal-note">Indice à examiner, non une conclusion. Les échantillons autochtones des petits organismes sont petits; accordez plus de poids à la tendance de l’ensemble de la fonction publique et aux grands organismes.</p>
  </div>
</section>'''

S['organization'] = '''<section class="view" id="view-organization">
  <h2>Explorer un organisme</h2>
  <p class="lede">Tout ce que les données contiennent sur les employés autochtones d’un seul organisme : la représentation par rapport à la disponibilité, les résultats du sondage à côté du chiffre des Autochtones de l’ensemble de la fonction publique et du résultat global de l’organisme, et les sous-groupes lorsque les résultats sont publiés.</p>
  <div class="card">
    <div class="ctl" style="margin-bottom:8px"><label for="orgSel">Organisme</label><select id="orgSel"></select></div>
    <div id="orgCard"></div>
  </div>
</section>'''

S['linkages'] = '''<section class="view" id="view-linkages">
  <h2>Pistes à examiner</h2>
  <p class="lede">Liens entre des ensembles de données qu’aucun tableau unique ne montre, chacun étant une question à vérifier dans votre organisme plutôt qu’une conclusion établie. Le cheminement des données est indiqué pour que vous puissiez le suivre.</p>
  <div class="card">
    <div class="tblwrap"><table><caption>Liens entre ensembles de données concernant les employés autochtones. Chacun est une hypothèse à examiner, avec les données à l’appui.</caption>
    <thead><tr><th scope="col">Lien</th><th scope="col">Cheminement des données</th><th scope="col">Hypothèse sur l’obstacle</th></tr></thead><tbody>
    <tr><td><strong>Le parcours non suivi des nominations intérimaires</strong></td><td>La représentation autochtone s’établit à 5,5 % dans l’ensemble, au-dessus du repère de 4,0 %, mais diminue vers les niveaux supérieurs. Les nominations intérimaires, principale source des promotions, ne figurent dans aucun tableau du Conseil du Trésor; seul le tableau de bord de la CFP les présente, et le Conseil national mixte a désigné l’équité dans les nominations intérimaires comme un point de consultation pour 2024-2025.</td><td>L’obstacle à la promotion s’est probablement déplacé en amont, vers les personnes qui obtiennent des nominations intérimaires et le niveau de celles-ci. Vérification : obtenez la part des nominations intérimaires selon l’identité autochtone et le sous-groupe pour votre organisme.</td></tr>
    <tr><td><strong>Le mur de l’entrevue</strong></td><td>Les candidats autochtones franchissent l’entonnoir du recrutement à un ratio de 0,83, et la vérification de la CFP a constaté que l’étape de l’entrevue explique l’ensemble de la baisse pour les Autochtones, et non le volume de candidatures ou la présélection seuls.</td><td>La perte est concentrée à une étape évaluable. Vérification : examinez la composition des jurys d’entrevue, les questions et les guides de cotation pour y déceler des biais touchant les Autochtones, et comparez les taux de réussite à l’entrevue selon l’identité autochtone.</td></tr>
    <tr><td><strong>Le silence des personnes les plus touchées</strong></td><td>Les employés autochtones signalent plus de discrimination (16 % contre 9 % pour l’ensemble) et de harcèlement (20 % contre 12 %), mais se situent sous la moyenne de la fonction publique quant au sentiment de pouvoir parler du racisme sans représailles et à la satisfaction à l’égard du règlement des plaintes.</td><td>Les personnes qui subissent le plus de préjudices se sentent le moins en sécurité pour le signaler, de sorte que le nombre de plaintes officielles sous-estime ce qui se passe. Vérification : jumelez le volume de plaintes au chiffre selon le groupe sur le sentiment de pouvoir parler librement avant de conclure qu’un faible nombre signifie un faible préjudice.</td></tr>
    <tr><td><strong>Obstacles qui s’additionnent aux intersections</strong></td><td>La vérification de l’évaluation préalable par la CFP a constaté que la présélection automatisée a réduit la représentation des personnes autochtones en situation de handicap en particulier, un groupe que ni un décompte autochtone à un seul axe ni un décompte du handicap à un seul axe ne peuvent saisir.</td><td>Les obstacles s’additionnent à des intersections que les rapports agrégés masquent. Vérification : lorsque les effectifs le permettent, examinez séparément les employés autochtones qui déclarent aussi un handicap, en protégeant la confidentialité des petites cellules.</td></tr>
    </tbody></table></div>
  </div>
</section>'''

S['scan'] = '''<section class="view" id="view-scan">''' + scan_static + '''
  <h2>Repérer les obstacles possibles</h2>
  <p class="lede">Cette analyse examine en une seule fois tous les organismes et toutes les questions concernant les employés autochtones, puis classe les plus grands écarts : les cas où les employés autochtones s’en tirent moins bien que les employés autochtones de l’ensemble de la fonction publique, ou moins bien que le résultat global de leur organisme. C’est le moyen le plus rapide d’obtenir une liste restreinte d’endroits à examiner.</p>
  <div class="card" style="border-left:5px solid var(--rust)">
    <div class="controls">
      <div class="ctl"><label for="scanRef">Comparé à</label><select id="scanRef"><option value="ps">Autochtones, ensemble de la fonction publique</option><option value="dept">Résultat global de l’organisme</option></select></div>
      <div class="ctl"><label for="scanMin">Écart minimal</label><select id="scanMin"><option value="10">10 et plus</option><option value="7">7 et plus</option><option value="5" selected>5 et plus</option><option value="3">3 et plus</option></select></div>
    </div>
    <div id="scanSummary" style="font-size:13.5px;margin:8px 0"></div>
    <div class="tblwrap" style="max-height:460px;overflow:auto" tabindex="0" role="region" aria-label="Tableau des écarts du sondage de 2024 pour les employés autochtones"><table id="scanTable"><caption>Plus grands écarts pour les employés autochtones dans le SAFF 2024, en ordre de grandeur. Source : fichier de variables dérivées de l’équité en matière d’emploi.</caption><thead></thead><tbody></tbody></table></div>
    <div class="actionbar" style="margin-top:10px"><span class="muted" id="scanCount"></span><button type="button" id="scanCopy">Copier ces lignes</button><button type="button" id="scanCsv">Télécharger le CSV</button></div>
  </div>
</section>'''

S['request'] = '''<section class="view" id="view-request">
  <h2>Demander des données</h2>
  <p class="lede">Les chiffres propres aux Autochtones les plus importants ne figurent sur aucun portail public : nominations intérimaires selon l’identité autochtone, taux de réussite aux entrevues et à la présélection, résultats des mesures d’adaptation, raisons de départ. Votre organisme les détient. Cochez ce dont vous avez besoin et l’outil rédige une demande interne officielle, qui cite les instruments obligeant l’organisme à repérer et à éliminer les obstacles et qui nomme les systèmes où se trouvent les données.</p>
  <p>Demandez des tableaux agrégés par identité autochtone et sous-groupe, lorsque la confidentialité le permet. Exigez la période de référence, la population admissible, les définitions et les règles de suppression. Ne demandez pas de renseignements nominatifs. Respectez les règles de protection de la vie privée de l’organisme.</p>
  <div class="card">
    <div class="controls" style="margin-bottom:6px">
      <div class="ctl"><label for="reqOrg">Organisme</label><input type="text" id="reqOrg" placeholder="p. ex. votre ministère" style="min-width:220px"></div>
      <div class="ctl"><label for="reqRole">Votre rôle ou votre table</label><input type="text" id="reqRole" placeholder="p. ex. coprésidence d’un réseau d’employés autochtones" style="min-width:220px"></div>
    </div>
    <div style="margin:6px 0"><strong style="font-size:12.5px">Données à demander</strong> <span style="font-size:12px;color:var(--ink-soft)">(cochez tout ce qui s’applique)</span></div>
    <div id="reqItems" style="display:flex;flex-wrap:wrap;gap:6px 18px;margin-bottom:10px"></div>
    <label for="reqText" style="font:600 12px/1 inherit;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-soft);display:block">Demande rédigée</label>
    <textarea id="reqText" rows="16" style="width:100%;font:13px/1.55 var(--mono);border:1.5px solid var(--line);border-radius:7px;padding:12px;margin-top:6px"></textarea>
    <div class="actionbar" style="margin-top:10px"><button type="button" id="reqCopy">Copier la demande</button></div>
    <p class="signal-note">Ce modèle est à vous : modifiez-le librement et respectez toujours les règles d’accès aux données et de protection de la vie privée de votre organisme. Demandez des chiffres avec suppression des petites cellules pour qu’aucune personne ne puisse être identifiée.</p>
  </div>
</section>'''

S['intro'] = '''<section class="view" id="view-intro"><p>Pour les fonctionnaires autochtones, les réseaux, les gestionnaires et les chercheurs. Ressource indépendante du RAAR. <a href="%(b)srecourse/?lang=fr">Recours et délais</a>.</p>
  <h2>Comment lire les résultats</h2>
  <p class="lede">Les peuples autochtones apportent des connaissances, des compétences et des points de vue qui renforcent la fonction publique fédérale. Cet outil examine honnêtement dans quelle mesure la fonction publique respecte son engagement d’accueillir, de respecter, de soutenir et d’inclure pleinement les employés des Premières Nations, métis et inuits : leur représentation, ce qu’ils ont déclaré dans le Sondage auprès des fonctionnaires fédéraux de 2024, et les points où l’expérience demeure en deçà de cet engagement. Chaque chiffre provient de données publiées du gouvernement du Canada; rien n’est estimé.</p>
  <p style="font-size:14px;max-width:920px">Cette page regroupe les questions du sondage en cinq thèmes sur l’expérience au travail. Cette ressource a choisi ces regroupements pour examiner des enjeux liés à <a href="https://www.canada.ca/fr/gouvernement/fonctionpublique/mieux-etre-inclusion-diversite-fonction-publique/diversite-equite-matiere-emploi/cercle-savoir/unis-diversite.html">Unis dans la diversité : une voie vers la réconciliation</a>, la stratégie fédérale d’inclusion des Autochtones. Ce travail s’inscrit dans un esprit de réconciliation et dans le respect des Premières Nations, des Métis et des Inuit en tant que peuples distincts, et non comme un groupe unique.</p>
  <div class="card" style="border-left:5px solid var(--teal)">
    <h3>Cinq thèmes sur l’expérience au travail</h3>
    <p class="howto">Unis dans la diversité est issu de plus de 2 100 réponses d’employés autochtones recueillies par les Cercles interministériels sur la représentation autochtone, et la stratégie est dirigée par le sous-ministre champion des fonctionnaires fédéraux autochtones. Cette page utilise les thèmes suivants :</p>
    <ul class="tight">
      <li><strong>Créer un espace sûr.</strong> Sécurité psychologique, absence de discrimination et de harcèlement, confiance qu’il est possible de soulever des préoccupations.</li>
      <li><strong>Compétence culturelle.</strong> Lutte contre le racisme, respect de la différence, milieu de travail qui comprend les réalités autochtones.</li>
      <li><strong>Formation et perfectionnement.</strong> Accès à l’apprentissage et au soutien pour progresser.</li>
      <li><strong>Gestion des talents.</strong> Reconnaissance, avancement et véritable cheminement vers le leadership et au sein de celui-ci.</li>
      <li><strong>Recrutement et maintien en poste.</strong> Accueillir les gens et leur donner des raisons de rester.</li>
    </ul>
  </div>
  <div>
    <div class="card">
      <h3>Comment lire les résultats</h3>
      <ul class="tight">
        <li><strong>Barres d’écart et repères.</strong> Une ligne pointillée est un repère (disponibilité de la main-d’œuvre ou résultat de la fonction publique). Une barre rouge se situe du côté défavorable du repère.</li>
        <li><strong>Direction.</strong> Pour les questions sur la discrimination, le harcèlement, le stress ou l’effet du racisme sur la santé mentale, un pourcentage plus bas est préférable. Pour toutes les autres questions, un pourcentage plus élevé est préférable. Les couleurs en tiennent compte.</li>
        <li><strong>Distinctions.</strong> Lorsque les chiffres le permettent, les Premières Nations, les Métis et les Inuit sont présentés séparément. Les résultats des Inuit sont publiés pour beaucoup moins d’organismes, car la population est petite, et la page l’indique chaque fois que c’est le cas.</li>
        <li><strong>Niveau de confiance.</strong> <span class="conf conf-official">données officielles</span> signifie que les chiffres sont transcrits directement d’une source du gouvernement du Canada. <span class="conf conf-interp">interprétation</span> signale une lecture ajoutée aux données.</li>
      </ul>
    </div>
  </div>
  <div class="card" style="border-left:5px solid var(--rust)">
    <h3>Lire ces chiffres avec prudence</h3>
    <p style="margin:0">Ces chiffres sont des indices à examiner, non des conclusions. Un écart montre où regarder et poser des questions; il n’explique pas à lui seul pourquoi. Les chiffres décrivent un effectif et ne peuvent rendre toute la richesse du vécu de chaque personne; ils ne remplacent pas l’écoute directe des employés autochtones, dans les cercles de partage, les réseaux et leurs propres mots. Lorsque l’effectif d’un groupe était trop petit pour être publié, le chiffre est omis plutôt qu’estimé; ce silence reflète de petits nombres, non l’absence de problème, et les plus petites communautés sont souvent les moins visibles dans les données.</p>
  </div>
</section>'''.replace('%(b)s', BASE)

S['sources'] = '''<section class="view" id="view-sources">
  <h2 id="sources-fr">Sources et limites</h2>
  <div class="card">
    <h3>D’où viennent les chiffres</h3>
    <ul class="tight">
      <li><strong>Expérience au travail et sous-groupes.</strong> Sondage auprès des fonctionnaires fédéraux de 2024, ensemble de données des variables dérivées de l’équité en matière d’emploi (Secrétariat du Conseil du Trésor du Canada et Statistique Canada), diffusé par le Gouvernement ouvert. L’identité autochtone et les ventilations Premières Nations, Métis et Inuit reposent sur l’autodéclaration des répondants. <a href="https://open.canada.ca/data/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f">SAFF 2024 : résultats ministériels et variables dérivées de l’équité en matière d’emploi</a></li>
      <li><strong>Référence pour l’ensemble de la fonction publique.</strong> SAFF 2024, résultats au niveau des organismes (sous-ensemble 1).</li>
      <li><strong>Dotation, impartialité et obstacles à l’embauche (SDIP).</strong> Le Sondage sur la dotation et l’impartialité politique de 2023 et de 2025 de la Commission de la fonction publique est distinct du Sondage auprès des fonctionnaires fédéraux (SAFF). Voir les <a href="#gce-placed-indigenous-snps2023">résultats du SDIP de 2023</a> et les <a href="#snps-2025-staffing-barriers">obstacles à la dotation par sous-groupe autochtone en 2025</a>.</li>
      <li><strong>Représentation et disponibilité de la main-d’œuvre.</strong> Données sur l’équité en matière d’emploi du Secrétariat du Conseil du Trésor du Canada; la disponibilité de la main-d’œuvre autochtone de 4,0 % est le repère utilisé dans les rapports fédéraux sur l’équité en matière d’emploi. <a href="https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion.html">Statistiques de diversité et d’inclusion du Conseil du Trésor</a></li>
      <li><strong>Libellé des questions.</strong> Texte français officiel des questions du SAFF 2024, tel que publié dans les fichiers de sondage du gouvernement du Canada et repris dans les données de ce site.</li>
      <li><a href="%(b)sbarrier-comparisons/?lang=fr">Comparaisons et sources supplémentaires</a></li>
    </ul>
  </div>
  <div class="card">
    <h3>Comment lire les résultats, et leurs limites</h3>
    <ul class="tight">
      <li>Pour les deux questions sur le vécu (discrimination et harcèlement), un pourcentage plus bas est préférable; pour les autres, un pourcentage plus élevé est préférable. Les couleurs en tiennent compte.</li>
      <li>Les comparaisons entre organismes reposent sur de petits échantillons autochtones dans les plus petits organismes; un chiffre peut varier sur quelques réponses.</li>
      <li>Les résultats des Inuit ne sont publiés que pour une poignée d’organismes; la page le signale lorsque les données des Inuit sont minces.</li>
      <li>Les cellules supprimées sont une absence de données publiées, non une absence de problème.</li>
      <li>Les représentations statistiques et les réponses au sondage mesurent des choses différentes.</li>
      <li>Ce sont des indices à examiner, non des constats ni des allégations de causalité.</li>
    </ul>
  </div>
  <p style="font-size:12.5px;color:var(--ink-soft);max-width:920px">Outil d’analyse indépendant. Ce n’est pas une publication du gouvernement du Canada, et il n’est ni affilié à un organisme fédéral ni approuvé par un tel organisme. Il est construit à partir de données ouvertes publiques pour que chacun puisse examiner les mêmes chiffres.</p>
</section>'''.replace('%(b)s', BASE)

# ---- assemble ---------------------------------------------------------------
out = en
for sid, fr in S.items():
    out = section(out, sid, fr)

out = re.sub(r"<script>if\(new URLSearchParams\(location\.search\)\.get\('lang'\)==='fr'\).*?</script>", '', out, count=1)
assert "get('lang')==='fr'" not in out
out = once(out, '<html lang="en">', '<html lang="fr">')
out = once(out, '<meta charset="utf-8">', '<meta charset="utf-8"><script>(function(){var q=new URLSearchParams(location.search);if(q.get(\'lang\')===\'en\'){var u=new URL(\'./\',location.href);u.search=location.search;u.hash=location.hash;location.replace(u);}})();</script>')
out = once(out, '<title>Indigenous Federal Public Servants: Representation and Workplace Experience</title>', '<title>Fonctionnaires autochtones : données et obstacles</title>')
out = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="Outil de données indépendant sur la représentation et l’expérience au travail (Sondage auprès des fonctionnaires fédéraux de 2024) des employés autochtones de la fonction publique fédérale du Canada, avec les ventilations Premières Nations, Métis et Inuit par organisme.">', out, count=1)
out = once(out, '<meta property="og:title" content="Indigenous Federal Public Servants: Representation and Workplace Experience">', '<meta property="og:title" content="Fonctionnaires autochtones : données et obstacles">')
out = re.sub(r'<meta property="og:description" content="[^"]*">', '<meta property="og:description" content="Représentation par rapport à la disponibilité de la main-d’œuvre et résultats du SAFF 2024 pour les employés autochtones, par organisme, avec le détail des Premières Nations, des Métis et des Inuit.">', out, count=1)
out = once(out, 'communities/indigenous/">', 'communities/indigenous/fr.html">')
out = once(out, '<a href="#main" class="skip">Skip to content</a>', '<a href="#main" class="skip">Passer au contenu</a>')
out = once(out, '<h1>Indigenous Federal Public Servants</h1>', '<h1>Les fonctionnaires autochtones : représentation, expérience et obstacles</h1>')
out = once(out, '<p class="tag">Representation and workplace experience, by organization. An independent reading of public Government of Canada data.</p>', '<p class="tag">Représentation et expérience au travail, par organisme. Lecture indépendante de données publiques du gouvernement du Canada.</p>')
out = once(out, '<nav class="tabs" aria-label="On this page">', '<nav class="tabs" aria-label="Sur cette page">')
out = once(out, '<p><a href="fr.html" hreflang="fr" lang="fr">Français : données, tableaux et analyse des obstacles</a></p>',
           '<p><a href="./?lang=en" hreflang="en" lang="en">English (interactive tools)</a> · <a href="%s?lang=fr">Équité-GC</a> · <a href="%srecourse/?lang=fr">Recours et délais</a></p>' % (BASE, BASE)
           + '<p>Ressource indépendante du Réseau des ambassadeurs de l’antiracisme, destinée aux fonctionnaires autochtones, aux réseaux, aux gestionnaires et aux personnes qui étudient les données. Les résultats du sondage décrivent les réponses des participants, non l’ensemble de l’effectif. Les écarts constituent des pistes d’examen, non des conclusions de discrimination.</p>')
# the English-only French guide on the English page is not needed here
out = re.sub(r'<details class="first-visit".*?</details>', '', out, count=1, flags=re.S)
# The rights-holder statement is written in French here, not carried over from the English page.
RIGHTS_FR = '<section class="rights-statement" id="rights-holders" aria-labelledby="rights-holders-title" style="max-width:70rem;margin:1rem auto;padding:1rem">\n  <h2 id="rights-holders-title">Les peuples autochtones sont titulaires de droits</h2>\n  <p>Les peuples des Premières Nations, inuit et métis détiennent des droits que le Canada reconnaît et confirme à l’article 35 de la <em>Loi constitutionnelle de 1982</em>. Ces droits ne se limitent pas au cadre de l’équité en matière d’emploi, et cette page ne traite pas les employés autochtones seulement comme un groupe visé par l’équité.</p>\n  <p>L’obligation du Canada de démanteler les obstacles systémiques auxquels font face les peuples autochtones est juridique, morale et historique. Elle dépasse l’équité en matière d’emploi et comprend l’obligation de corriger le traitement réservé aux Premiers Peuples du Canada. Les données d’équité en matière d’emploi servent ici de source de preuves parmi d’autres sur les endroits où des obstacles peuvent exister dans la fonction publique fédérale.</p>\n</section>\n'
out = re.sub(r'<section class="rights-statement" id="rights-holders".*?</section>\n', lambda m: RIGHTS_FR, out, count=1, flags=re.S)
out = once(out, '</main>', '''<section id="tableaux-statiques" class="static-fr"><details><summary>Tableaux statiques complets (sans JavaScript, tous les organismes)</summary>
<p>Ces tableaux reprennent les mêmes données que les outils interactifs ci-dessus, pour consultation sans JavaScript.</p>
''' + static_inner + '''
</details></section>
</main>''')
out = once(out, '<footer class="site-foot"><div class="wrap"><p>Independent tool built from public Government of Canada data. 2024 Public Service Employee Survey and Treasury Board employment-equity data. Figures transcribed, not estimated.</p></div></footer>',
           '<footer class="site-foot"><div class="wrap"><p>Outil indépendant construit à partir de données publiques du gouvernement du Canada. Sondage auprès des fonctionnaires fédéraux de 2024 et données du Conseil du Trésor sur l’équité en matière d’emploi. Chiffres transcrits, non estimés.</p></div></footer>')
# Wave 1 and Wave 2 evidence blocks (December 2026), in French.
WAVE1_FR = '  <div id="snps-wave1-indigenous-fr" data-gce-w1-views="ind_trend,indsub" data-gce-w1-lang="fr" data-gce-w1-heading="h3"><p><a href="../../data/snps-wave1-2026-12/snps-2023-2025-indigenous.csv" download>Télécharger les perceptions de la dotation 2023 contre 2025 des Autochtones et sous-groupes (SDIP, CSV, GC-0125, GC-0141, GC-0147, GC-0166)</a></p></div>\n'
out = once(out, 'Tableaux de bord de dotation de la Commission de la fonction publique →</a></p>\n  </div>\n', 'Tableaux de bord de dotation de la Commission de la fonction publique →</a></p>\n  </div>\n' + WAVE1_FR)
WAVE2_FR = '<section id="wave2-pses" class="gce-wave-mount" data-gce-wave="wave2" data-gce-views="pses2024_ee_intersectional,pses_2019_2020_di" data-gce-focus="Autochtone,Première Nation,Métis,Inuk" data-gce-lang="fr">\n  <p><a href="../../data/wave2-pses-2026-12/pses-2024-ee-intersectional-and-subgroups.csv">Télécharger le fichier CSV vérifié du SAFF</a></p>\n</section>'
out = re.sub(r'<section id="wave2-pses".*?</section>', lambda m: WAVE2_FR, out, count=1, flags=re.S)
PSES22_FR = '<section id="pses-2022-23-equity" class="gce-wave-mount" data-gce-wave="pses2022ee" data-gce-views="pses2022_ee_fps" data-gce-focus="Autochtone,Premières Nations,inuits,métis" data-gce-lang="fr">\n  <p><a href="../../data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-fps.csv">Télécharger le fichier CSV vérifié du SAFF 2022-2023 sur l’équité</a></p>\n</section>'
out = re.sub(r'<section id="pses-2022-23-equity".*?</section>', lambda m: PSES22_FR, out, count=1, flags=re.S)
out = once(out, '<p id="pses-2022-23-organization-link"><a href="../../public-service-employee-survey/index.html?lang=en#pses-2022-23-equity">Explore the 2022-23 employee survey by organization</a>. In the results by organization, choose an organization, then a group such as “First Nation Employees” or “Indigenous person, Women.” Available groups and results vary by organization.</p>', '<p id="pses-2022-23-organization-link"><a href="../../public-service-employee-survey/index.html?lang=fr#pses-2022-23-equity">Explorer le sondage auprès des fonctionnaires de 2022-2023 par organisme</a>. Dans les résultats par organisme, choisissez un organisme, puis un groupe comme « Fonctionnaires des Premières Nations » ou « Autochtone, femmes ». Les groupes et les résultats disponibles varient selon l’organisme.</p>')
WAVE3_FR = '<section id="wave3-psc" class="gce-wave-mount" data-gce-wave="wave3" data-gce-views="psc_ar4_equity_funnel,psc_special_studies_ee" data-gce-focus="Autochtone,Indigenous" data-gce-lang="fr">\n  <p><a href="../../data/wave3-psc-staffing-2026-12/psc-special-studies-ee-separations-acting-nonadv-citizenship.csv">Télécharger le fichier CSV vérifié de dotation de la CFP</a></p>\n</section>'
out = re.sub(r'<section id="wave3-psc".*?</section>', lambda m: WAVE3_FR, out, count=1, flags=re.S)
# GC-0227 uses the same reader and source on both pages. Localize just its fallback markup.
ar4_region = re.findall(r'<section id="gc-0227-regional-shares"[^>]*>.*?</section>', out, flags=re.S)
assert len(ar4_region) == 1, ('GC-0227 regional section', len(ar4_region))
ar4_region_en = ar4_region[0]
ar4_region_fr = once(ar4_region_en, 'data-gce-ar4-region-lang="en"', 'data-gce-ar4-region-lang="fr"')
ar4_region_fr = once(ar4_region_fr, '>Share of appointments by region</h3>', '>Part des nominations par région</h3>')
ar4_region_fr = once(
    ar4_region_fr,
    '<a href="../../staffing.html?lang=en#detail">Compare all four groups on Staffing</a>',
    '<a href="../../staffing.html?lang=fr#detail">Comparer les quatre groupes dans la page Dotation</a>',
)
out = once(out, ar4_region_en, ar4_region_fr)
FR_WAVE4_TBS = '<section id="wave4-tbs" class="gce-wave-mount" data-gce-wave="wave4" data-gce-views="tbs_dept_ee_2017_2025,tbs_ex_2025_equity_levels,employers_separate_and_dept_ee" data-gce-focus="Autochtone" data-gce-lang="fr">\n  <p><a href="../../data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv">Télécharger le fichier CSV vérifié du SCT et des employeurs</a></p>\n</section>'
out = re.sub(r'<section id="wave4-tbs".*?</section>', lambda m: FR_WAVE4_TBS, out, count=1, flags=re.S)
# Keep the remaining legacy French tables readable at narrow widths.
out = once(out, '</head>', '<style>#tableaux-statiques .scroll{max-width:100%;overflow-x:auto}</style>\n</head>')
entries, anchors = placements.load_placements()
out, _, _ = placements.page_placements(out, OUT.relative_to(ROOT).as_posix(), entries, anchors, placements.load_summaries())
if '--check' in sys.argv:
    sys.exit(0 if OUT.read_text() == out else 1)
OUT.write_text(out)
print('wrote', OUT, len(out))
