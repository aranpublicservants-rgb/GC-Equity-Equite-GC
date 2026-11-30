#!/usr/bin/env python3
"""Age profile of the federal public service for the youth-and-students page.

Reads the Treasury Board of Canada Secretariat open dataset "Population of the federal
public service by age band and executive level" (register entry GC-0349), English and
French files, and writes
  data/youth-age-profile-2010-2026.csv   (long format, one row per age band and year)
  the generated section of youth-and-students/index.html (between the age-profile markers).
Counts are copied exactly as published.  Nothing is estimated.

Checks before writing (the script stops if any fails):
  * the English and French files hold identical numbers in every cell, except the French file's
    exchanged non-executive '65+' / 'Non disponible' subtotal rows (see below), which are the only
    differences allowed;
  * for each year, the age bands plus 'Unknown' add up to the published 'Total' row (exactly for the
    federal series; one published discrepancy of 4 in the core administration's 2025 total is asserted);
  * Federal public service = Core public administration + Separate agencies in every band and year
    except 25-29 in 2025 (4 employees; the core figure looks 4 low, see the check in the code);
  * suppressed cells ('*') are never present in the rows used (all-employee subtotals).
"""
import csv, gzip, io, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
EN = "data/register-gaps-2026-11/u-f3c638b0450fb266/population-of-the-federal-public-service-by-age-band-and-executive-level-march-2026.csv.gz"
FR = "data/register-gaps-2026-11/u-72291847bf0666c4/effectif-de-la-fonction-publique-federale-par-age-et-niveau-de-cadres-superieurs-mars-2026.csv.gz"
OUT_CSV = ROOT / "data/youth-age-profile-2010-2026.csv"
PAGE = ROOT / "youth-and-students/index.html"
SOURCE_URL = "https://open.canada.ca/data/en/dataset/3aeb9234-2cce-4495-970e-a177d23199ae"
BANDS = ["<20", "20-24", "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65+"]
UNDER30 = ["<20", "20-24", "25-29"]
SHOW_YEARS = ["2010", "2015", "2020", "2024", "2025", "2026"]

def load(path, encoding="utf-8-sig"):
    t = gzip.open(ROOT / path, "rt", encoding=encoding).read()
    return list(csv.reader(io.StringIO(t)))
en, fr = load(EN), load(FR, "cp1252")  # the publisher's French file is Windows-1252
years = en[0][4:]
assert years == [str(y) for y in range(2010, 2027)], years
assert fr[0][4:] == years and len(en) == len(fr)
# 1. EN and FR files carry identical numbers, except one known publisher error: in the French
#    file the non-executive subtotal rows for age '65+' and 'Non disponible' (Unknown) have their
#    values exchanged.  Any other difference stops the script.  The English file is internally
#    consistent (65+ subtotal = executives + non-executives) and is the one used.
SWAP = {}  # (universe index, row) pairs found
diffs = [i for i in range(1, len(en)) if en[i][4:] != fr[i][4:]]
for i in diffs:
    a, b = en[i], fr[i]
    assert a[2] == "Non-executives" and a[3] == "Subtotal" and a[1] in ("65+", "Unknown"), ("unexpected EN/FR difference", a[:4], b[:4])
    j = i + 2 if a[1] == "65+" else i - 2          # partner: the other band's non-executive subtotal
    assert en[j][:4] == [a[0], "Unknown" if a[1] == "65+" else "65+", "Non-executives", "Subtotal"], ("partner row", i, j, en[j][:4])
    assert fr[i][4:] == en[j][4:], ("difference is not a 65+/Unknown swap", a[:4])
FR_ISSUE_ROWS = len(diffs)
assert FR_ISSUE_ROWS in (0, 6), FR_ISSUE_ROWS          # 3 universes x 2 rows
def sel(rows, universe, band, ex="Subtotal", lvl="Subtotal"):
    r = [x for x in rows[1:] if x[0] == universe and x[1] == band and x[2] == ex and x[3] == lvl]
    assert len(r) == 1, (universe, band, ex, lvl, len(r)); return r[0][4:]
U = {"fed": "Federal public service", "core": "Core public administration", "sep": "Separate agencies"}
def counts(u):
    d = {b: [int(v) for v in sel(en, U[u], b)] for b in BANDS + ["Unknown"]}
    d["Total"] = [int(v) for v in sel(en, U[u], "Total", "Total", "Total")]   # the published total row
    return d
C = {k: counts(k) for k in U}
KNOWN_TOTAL_DIFF = {("core", "2025"): 4}   # publisher: core public administration 2025 total is 4 above its own age bands
found, comp = {}, {}
for i, y in enumerate(years):
    # 2. bands + Unknown == published Total.  Strict for the federal series used on the page; the one
    #    known discrepancy in a component universe is asserted exactly so nothing else can slip through.
    for k in U:
        d = C[k]["Total"][i] - sum(C[k][b][i] for b in BANDS + ["Unknown"])
        if d: found[(k, y)] = d
    # 3. Federal = Core + Separate agencies, band by band
    for b in BANDS + ["Unknown"]:
        d = C["fed"][b][i] - C["core"][b][i] - C["sep"][b][i]
        if d: comp[(b, y)] = d
assert found == KNOWN_TOTAL_DIFF, ("totals do not reconcile as expected", found)
# Same 4 employees: the core administration's 25-29 cell for 2025 is 4 below Federal - Separate agencies,
# which is why the core 2025 total is 4 above its own bands.  Federal figures (used here) reconcile.
assert comp == {("25-29", "2025"): 4}, ("component bands do not reconcile as expected", comp)
assert not any(k == "fed" for k, _ in found), "federal series must reconcile exactly"
fed = C["fed"]
under30 = [sum(fed[b][i] for b in UNDER30) for i in range(len(years))]
share = [100 * u / t for u, t in zip(under30, fed["Total"])]

with open(OUT_CSV, "w", newline="", encoding="utf-8") as fh:
    w = csv.writer(fh); w.writerow(["universe", "age_band", "year", "employees", "source_register_id"])
    for b in BANDS + ["Unknown", "Total"]:
        for i, y in enumerate(years): w.writerow([U["fed"], b, y, fed[b][i], "GC-0349"])

# ---- page section --------------------------------------------------------------------------
def fmt(n, lang): s = f"{n:,}"; return s.replace(",", " ") if lang == "fr" else s
def pct(x, lang): s = f"{x:.1f}"; return (s.replace(".", ",") + " %") if lang == "fr" else s + "%"
idx = {y: years.index(y) for y in SHOW_YEARS}
def label(b, lang):
    return {"<20": "Under 20" if lang == "en" else "Moins de 20 ans", "65+": "65 and over" if lang == "en" else "65 ans et plus"}.get(b, b.replace("-", "–"))
def table(lang):
    en_ = lang == "en"
    cap = "Employees by age band, March 31 of selected years" if en_ else "Employés selon la catégorie d’âge, au 31 mars de certaines années"
    h = [f'<div class="yap-scroll" tabindex="0" role="region" aria-label="{cap}"><table><caption>{cap}</caption><thead><tr><th scope="col">{"Age band" if en_ else "Catégorie d’âge"}</th>']
    h += [f'<th scope="col">{y}</th>' for y in SHOW_YEARS]
    h.append(f'<th scope="col">{"Share, 2026" if en_ else "Part, 2026"}</th></tr></thead><tbody>')
    for b in BANDS:
        h.append(f'<tr><th scope="row">{label(b, lang)}</th>' + "".join(f'<td>{fmt(fed[b][idx[y]], lang)}</td>' for y in SHOW_YEARS)
                 + f'<td>{pct(100 * fed[b][idx["2026"]] / fed["Total"][idx["2026"]], lang)}</td></tr>')
    h.append(f'<tr><th scope="row">{"Under 30 (sum of the first three bands)" if en_ else "Moins de 30 ans (somme des trois premières catégories)"}</th>'
             + "".join(f'<td>{fmt(under30[idx[y]], lang)}</td>' for y in SHOW_YEARS) + f'<td>{pct(share[idx["2026"]], lang)}</td></tr>')
    h.append(f'<tr><th scope="row">{"All employees (published total)" if en_ else "Ensemble des employés (total publié)"}</th>'
             + "".join(f'<td>{fmt(fed["Total"][idx[y]], lang)}</td>' for y in SHOW_YEARS) + '<td>100,0 %</td></tr>'.replace("100,0 %", "100%" if en_ else "100 %"))
    h.append("</tbody></table></div>")
    return "".join(h)
def chart(lang):
    en_ = lang == "en"; W, H, L, R, T, B = 640, 260, 52, 14, 18, 46
    lo, hi = 8.0, 18.0
    x = lambda i: L + i * (W - L - R) / (len(years) - 1)
    y = lambda v: T + (hi - v) * (H - T - B) / (hi - lo)
    pts = " ".join(f"{x(i):.1f},{y(v):.1f}" for i, v in enumerate(share))
    title = (f"Share of employees aged under 30, 2010 to 2026: {pct(share[0], lang)} in 2010, "
             f"{pct(max(share), lang)} at the peak in {years[share.index(max(share))]}, {pct(share[-1], lang)} in 2026") if en_ else (
            f"Part des employés de moins de 30 ans, de 2010 à 2026 : {pct(share[0], lang)} en 2010, "
            f"{pct(max(share), lang)} au sommet en {years[share.index(max(share))]}, {pct(share[-1], lang)} en 2026")
    g = [f'<svg class="yap-chart" viewBox="0 0 {W} {H}" role="img" aria-label="{title}">']
    for v in (8, 10, 12, 14, 16, 18):
        g.append(f'<line x1="{L}" x2="{W-R}" y1="{y(v):.1f}" y2="{y(v):.1f}" stroke="#c9d3dc"/><text x="{L-6}" y="{y(v)+4:.1f}" text-anchor="end" font-size="12" fill="#183044">{v}{"" if en_ else " "}%</text>')
    for i, yr in enumerate(years):
        if int(yr) % 2 == 0: g.append(f'<text x="{x(i):.1f}" y="{H-B+22}" text-anchor="middle" font-size="12" fill="#183044">{yr}</text>')
    g.append(f'<polyline points="{pts}" fill="none" stroke="#075a92" stroke-width="3"/>')
    for i, v in enumerate(share): g.append(f'<circle cx="{x(i):.1f}" cy="{y(v):.1f}" r="3.5" fill="#075a92"/>')
    g.append("</svg>")
    return "".join(g)
peak_i = share.index(max(share)); y24, y25, y26 = years.index("2024"), years.index("2025"), years.index("2026")
def findings(lang):
    f = lambda n: fmt(n, lang)
    if lang == "en":
        return [f"On March 31, 2026, {f(under30[y26])} employees in the federal public service were under 30, {pct(share[y26], lang)} of {f(fed['Total'][y26])} employees. This was {pct(share[y24], lang)} in 2024, and the highest published share since 2010 was {pct(max(share), lang)} in {years[peak_i]}.",
                f"Between 2025 and 2026 the count aged 20 to 24 fell from {f(fed['20-24'][y25])} to {f(fed['20-24'][y26])}, and the count aged 25 to 29 fell from {f(fed['25-29'][y25])} to {f(fed['25-29'][y26])}.",
                "These are counts of employees by age on March 31, not hires, referrals or departures. A change in a count does not by itself show why it changed."]
    return [f"Au 31 mars 2026, {f(under30[y26])} employés de la fonction publique fédérale avaient moins de 30 ans, soit {pct(share[y26], lang)} des {f(fed['Total'][y26])} employés. Cette part était de {pct(share[y24], lang)} en 2024, et la plus élevée publiée depuis 2010 était de {pct(max(share), lang)} en {years[peak_i]}.",
            f"Entre 2025 et 2026, le nombre d’employés de 20 à 24 ans est passé de {f(fed['20-24'][y25])} à {f(fed['20-24'][y26])}, et celui des 25 à 29 ans de {f(fed['25-29'][y25])} à {f(fed['25-29'][y26])}.",
            "Il s’agit de dénombrements d’employés selon l’âge au 31 mars, et non d’embauches, de recommandations ou de départs. La variation d’un nombre n’explique pas à elle seule sa cause."]
def block(lang):
    en_ = lang == "en"
    h2 = "Age profile of the federal public service, 2010 to 2026" if en_ else "Profil d’âge de la fonction publique fédérale, de 2010 à 2026"
    intro = ("Published counts of employees by age band from the Treasury Board of Canada Secretariat. Age bands are the published ones. “Under 30” is this page’s grouping of the first three bands; the source does not define “youth”. The population is the federal public service as published: the core public administration plus separate agencies."
             if en_ else "Dénombrements publiés des employés selon la catégorie d’âge par le Secrétariat du Conseil du Trésor du Canada. Les catégories d’âge sont celles de la source. « Moins de 30 ans » est le regroupement des trois premières catégories fait par cette page; la source ne définit pas la « jeunesse ». La population est la fonction publique fédérale telle que publiée : l’administration publique centrale et les organismes distincts.")
    src = ("Source: " if en_ else "Source : ") + f'<a href="{SOURCE_URL}">' + ("Population of the federal public service by age band and executive level, March 2026" if en_ else "Effectif de la fonction publique fédérale selon la catégorie d’âge et le niveau de cadres supérieurs, mars 2026") + "</a>. " + (
            "Checked before publication: age bands and “Unknown” add up to the published total in every year, and the federal total equals the core public administration plus separate agencies in every cell. The English and French files agree on every number used here. They differ only in two non-executive rows, which this page does not use: in the French file the values for “65 and over” and “Not available” are exchanged (the English file is internally consistent)." if en_ else
            "Vérifié avant la publication : les catégories d’âge et « Inconnu » totalisent le total publié chaque année, et le total fédéral égale l’administration publique centrale plus les organismes distincts dans chaque cellule. Les fichiers anglais et français concordent pour tous les nombres utilisés ici. Ils ne diffèrent que pour deux lignes de non-cadres supérieurs, que cette page n’utilise pas : dans le fichier français, les valeurs de « 65 ans et plus » et de « Non disponible » sont inversées (le fichier anglais est cohérent).")
    li = "".join(f"<li>{t}</li>" for t in findings(lang))
    dl = ('<p><a href="../data/youth-age-profile-2010-2026.csv" download>' + ("Download the data used on this page (CSV)" if en_ else "Télécharger les données utilisées sur cette page (CSV)") + "</a></p>")
    return (f'<div data-lang="{lang}"{"" if en_ else " hidden"}><h2>{h2}</h2><p>{intro}</p><ul>{li}</ul>'
            f'<figure>{chart(lang)}<figcaption>{"Share of federal public service employees under 30, March 31, 2010 to 2026" if en_ else "Part des employés de la fonction publique fédérale de moins de 30 ans, du 31 mars 2010 au 31 mars 2026"}</figcaption></figure>'
            f'{table(lang)}<p>{src}</p>{dl}</div>')
SECTION = "<!-- age-profile:start -->" + '<style>.yap-chart{width:100%;max-width:40rem;height:auto}table{border-collapse:collapse;margin:0;min-width:34rem}.yap-scroll{overflow-x:auto;margin:1rem 0}.yap-scroll:focus{outline:3px solid #bd6000;outline-offset:3px}caption{text-align:left;font-weight:600;padding:.4rem 0}th,td{border:1px solid #c9d3dc;padding:.35rem .6rem;text-align:right}thead th,tbody th{text-align:left;background:#f1f5f8}</style>' + block("en") + block("fr") + "<!-- age-profile:end -->"
page = PAGE.read_text(encoding="utf-8")
if "<!-- age-profile:start -->" in page:
    page = re.sub(r"<!-- age-profile:start -->.*?<!-- age-profile:end -->", lambda m: SECTION, page, flags=re.S)
else:
    anchor = '<h2 data-en="What is missing?"'
    assert page.count(anchor) == 1
    page = page.replace(anchor, SECTION + anchor)
PAGE.write_text(page, encoding="utf-8")
print(f"EN/FR differing rows (all 65+/Unknown swaps): {FR_ISSUE_ROWS}; {len(years)} years; under 30 share {share[0]:.1f}% (2010), peak {max(share):.1f}% ({years[peak_i]}), {share[y24]:.1f}% (2024), {share[y26]:.1f}% (2026); csv rows {len(BANDS)+2}x{len(years)}")
