#!/usr/bin/env python3
"""Wave 14 builder: Treasury Board Secretariat Employment Equity Demographic
Snapshots for 2023-2024 (GC-0356) and 2024-2025 (GC-0355).

The site hosts a copy of each snapshot page but showed none of its tables.
Every data table on both pages is read from the hosted copy: the tables that
give the text version of each figure, the numbered tables, and the statistical
tables of Appendix A. Values are copied as published. A cell the publisher
suppressed ("*") stays unavailable; "n/a" stays unavailable.

Not shown inline, on purpose:
- Appendix A table 1 (designated groups by department or agency). The same
  publisher's department table for 2017 to 2025 (GC-0342) is already on every
  department profile, so a second copy would repeat it.

Only the English edition of each page is hosted, so the French titles and
labels are GC Equity translations, and every table says so. The build stops if
any label has no French translation.

Each table is written to one long CSV per snapshot (table, row, column, value)
so it can be downloaded.

Usage: python3 scripts/build-wave14-ee-snapshots.py [--check]
"""
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, format_csv, parse_num, read_text_file, rebuild_dept_index, write_checked  # noqa: E402

OUT_DIR = ROOT / "data/wave14-ee-snapshots-2026-12"
REGISTER = ROOT / "data/source-register-status.json"
G = "data/register-gaps-2026-11"
SNAPSHOTS = [
    # (register id, hosted page, short key, year label EN, FR)
    ("GC-0355", f"{G}/u-f41f92403c25158d/page-snapshot.html.gz", "2425", "2024-25", "2024-2025"),
    ("GC-0356", f"{G}/u-7ec946b33539dbfa/page-snapshot.html.gz", "2324", "2023-24", "2023-2024"),
]

# Table title (after "Table N:" or "Figure N:", years as YYYY) -> (French title, theme, short id)
TITLES = {
    "Employment equity representation in the core public administration for all employees and executives - with WFA and LMA":
        ("Représentation des groupes visés par l’équité en matière d’emploi dans l’administration publique centrale, pour l’ensemble des employés et les cadres, avec la disponibilité au sein de la population active (DPA) et la disponibilité sur le marché du travail (DMT)", "overview", "rep_wfa_lma"),
    "Employment equity representation in the core public administration for all employees and executives - with workforce availability (WFA) and labour market availability (LMA)":
        ("Représentation des groupes visés par l’équité en matière d’emploi dans l’administration publique centrale, pour l’ensemble des employés et les cadres, avec la disponibilité au sein de la population active (DPA) et la disponibilité sur le marché du travail (DMT)", "overview", "rep_wfa_lma"),
    "Employment equity representation in the core public administration - YYYY versus YYYY":
        ("Représentation des groupes visés par l’équité en matière d’emploi dans l’administration publique centrale, YYYY par rapport à YYYY", "overview", "rep_2010_vs"),
    "Salary range distribution by group":
        ("Répartition par échelle salariale selon le groupe", "overview", "salary_groups"),
    "Representation of executives by group and executive level":
        ("Représentation des cadres selon le groupe et le niveau de direction", "overview", "exec_levels"),
    "Representation trends for women - percentage":
        ("Tendances de la représentation des femmes, pourcentage", "women", "women_trend_pct"),
    "Representation trends for women - number":
        ("Tendances de la représentation des femmes, nombre", "women", "women_trend_num"),
    "Salary range distribution for the core public administration and women":
        ("Répartition par échelle salariale pour l’administration publique centrale et les femmes", "women", "women_salary"),
    "Representation of Indigenous Peoples by subgroup - overall and executives":
        ("Représentation des Autochtones par sous-groupe, ensemble des employés et cadres", "indigenous", "ind_sub_rep"),
    "Distribution of Indigenous Peoples by subgroup - overall and executives":
        ("Répartition des Autochtones par sous-groupe, ensemble des employés et cadres", "indigenous", "ind_sub_dist"),
    "Salary range distribution of Indigenous Peoples by group":
        ("Répartition des Autochtones par échelle salariale selon le groupe", "indigenous", "ind_salary"),
    "Distribution of Indigenous Peoples between 20 and 29 years and between 50 and 64 years by group":
        ("Proportion des Autochtones âgés de 20 à 29 ans et de 50 à 64 ans selon le groupe", "indigenous", "ind_age"),
    "Representation trends for Indigenous Peoples":
        ("Tendances de la représentation des Autochtones", "indigenous", "ind_trend_pct"),
    "Representation trends for Indigenous Peoples by subgroup - number":
        ("Tendances de la représentation des Autochtones par sous-groupe, nombre", "indigenous", "ind_sub_trend_num"),
    "Representation trends for Indigenous Peoples by subgroup - percentage":
        ("Tendances de la représentation des Autochtones par sous-groupe, pourcentage", "indigenous", "ind_sub_trend_pct"),
    "Representation of persons with disabilities by subgroup - overall and executives":
        ("Représentation des personnes en situation de handicap par sous-groupe, ensemble des employés et cadres", "disability", "dis_sub_rep"),
    "Distribution of persons with disabilities by subgroup - overall and executives":
        ("Répartition des personnes en situation de handicap par sous-groupe, ensemble des employés et cadres", "disability", "dis_sub_dist"),
    "Distribution of persons with disabilities - single or multiple disabilities":
        ("Répartition des personnes en situation de handicap, un seul ou plusieurs handicaps", "disability", "dis_multi"),
    "Salary range distribution of persons with disabilities by group":
        ("Répartition des personnes en situation de handicap par échelle salariale selon le groupe", "disability", "dis_salary"),
    "Distribution of persons with disabilities between 20 and 29 years and between 50 and 64 years by group":
        ("Proportion des personnes en situation de handicap âgées de 20 à 29 ans et de 50 à 64 ans selon le groupe", "disability", "dis_age"),
    "Representation trends for persons with disabilities":
        ("Tendances de la représentation des personnes en situation de handicap", "disability", "dis_trend_pct"),
    "Representation trends for persons with disabilities by subgroup - number":
        ("Tendances de la représentation des personnes en situation de handicap par sous-groupe, nombre", "disability", "dis_sub_trend_num"),
    "Representation trends for persons with disabilities by subgroup - percentage":
        ("Tendances de la représentation des personnes en situation de handicap par sous-groupe, pourcentage", "disability", "dis_sub_trend_pct"),
    "Representation of members of visible minorities by subgroup - overall and executives":
        ("Représentation des membres des minorités visibles par sous-groupe, ensemble des employés et cadres", "vm", "vm_sub_rep"),
    "Distribution of members of visible minorities by subgroup - overall and executives":
        ("Répartition des membres des minorités visibles par sous-groupe, ensemble des employés et cadres", "vm", "vm_sub_dist"),
    "Salary range distribution of members of visible minorities by group":
        ("Répartition des membres des minorités visibles par échelle salariale selon le groupe", "vm", "vm_salary"),
    "Distribution of members of visible minorities between 20 and 29 years and between 50 and 64 years by group":
        ("Proportion des membres des minorités visibles âgés de 20 à 29 ans et de 50 à 64 ans selon le groupe", "vm", "vm_age"),
    "Representation trends for members of visible minorities":
        ("Tendances de la représentation des membres des minorités visibles", "vm", "vm_trend_pct"),
    "Representation trends for members of visible minorities by subgroup - number":
        ("Tendances de la représentation des membres des minorités visibles par sous-groupe, nombre", "vm", "vm_sub_trend_num"),
    "Representation trends for members of visible minorities by subgroup - percentage":
        ("Tendances de la représentation des membres des minorités visibles par sous-groupe, pourcentage", "vm", "vm_sub_trend_pct"),
    "Representation trends for Black employees - percentage":
        ("Tendances de la représentation des employés noirs, pourcentage", "black", "black_trend_pct"),
    "Representation trends for Black employees - number":
        ("Tendances de la représentation des employés noirs, nombre", "black", "black_trend_num"),
    "Salary range distribution for the core public administration and Black employees":
        ("Répartition par échelle salariale pour l’administration publique centrale et les employés noirs", "black", "black_salary"),
    "Distribution of employees by group and first official language":
        ("Répartition des employés selon le groupe et la première langue officielle", "workforce", "fol"),
    "Distribution of employees who are in bilingual positions by group and linguistic status":
        ("Répartition des employés occupant un poste bilingue selon le groupe et le statut linguistique", "workforce", "bilingual"),
    "Hires, promotions and separations by group - number and share":
        ("Embauches, promotions et départs selon le groupe, nombre et part", "staffing", "actions_num"),
    "Hires, promotions and separations by group - rates":
        ("Embauches, promotions et départs selon le groupe, taux", "staffing", "actions_rate"),
    "Hires, promotions and separations of executives by group - number and share":
        ("Embauches, promotions et départs des cadres selon le groupe, nombre et part", "staffing", "exec_actions_num"),
    "Hires, promotions and separations of executives by group - rates":
        ("Embauches, promotions et départs des cadres selon le groupe, taux", "staffing", "exec_actions_rate"),
    "Distribution of public service of Canada employees by designated group according to department or agency":
        ("Répartition des employés de la fonction publique du Canada selon le groupe désigné et le ministère ou l’organisme", None, None),
    "Distribution of public service of Canada employees by designated group and region of work":
        ("Répartition des employés de la fonction publique du Canada selon le groupe désigné et la région de travail", "workforce", "app_region"),
    "Distribution of public service of Canada employees by designated group and occupational groups in force":
        ("Répartition des employés de la fonction publique du Canada selon le groupe désigné et le groupe professionnel en vigueur", "workforce", "app_occ_groups"),
    "Distribution of public service of Canada employees by designated group and (outdated) occupational category":
        ("Répartition des employés de la fonction publique du Canada selon le groupe désigné et la catégorie professionnelle (désuète)", "workforce", "app_occ_category"),
    "Distribution of public service of Canada employees by designated group and salary range":
        ("Répartition des employés de la fonction publique du Canada selon le groupe désigné et l’échelle salariale", "workforce", "app_salary"),
    "Hires into, promotions within and separations from the public service of Canada by designated group":
        ("Embauches dans la fonction publique du Canada, promotions et départs selon le groupe désigné", "staffing", "app_actions"),
    "Distribution of public service of Canada employees by designated group and age range":
        ("Répartition des employés de la fonction publique du Canada selon le groupe désigné et la tranche d’âge", "workforce", "app_age"),
    "Representation in the public service of Canada by designated group and year":
        ("Représentation dans la fonction publique du Canada selon le groupe désigné et l’année", "overview", "app_by_year"),
    "Representation in the public service of Canada by designated group and fiscal year":
        ("Représentation dans la fonction publique du Canada selon le groupe désigné et l’année", "overview", "app_by_year"),
    "Workforce availability estimates by designated group":
        ("Estimations de la disponibilité au sein de la population active selon le groupe désigné", "overview", "app_wfa"),
}

GROUPS = {
    "Women": "Femmes", "Men": "Hommes", "Indigenous Peoples": "Autochtones",
    "Persons with disabilities": "Personnes en situation de handicap",
    "Members of visible minorities": "Membres des minorités visibles",
    "Black employees": "Employés noirs", "All employees": "Ensemble des employés",
    "Executives": "Cadres", "Overall": "Ensemble", "Overall population": "Ensemble de la population",
    "Core public administration": "Administration publique centrale",
}
SUBS = {
    "number": "nombre", "Number": "Nombre", "percentage": "pourcentage", "Percentage": "Pourcentage",
    "%": "%", "representation": "représentation", "WFA": "DPA", "national LMA": "DMT nationale",
    "% of all employees": "% de l’ensemble des employés", "% of salary range": "% de l’échelle salariale",
    "% of EE group": "% du groupe désigné", "% of age range": "% de la tranche d’âge",
}
LABELS = {
    "Employment equity designated group": "Groupe désigné aux fins de l’équité en matière d’emploi",
    "Salary range": "Échelle salariale", "Salary range ($)": "Échelle salariale ($)",
    "Group": "Groupe", "Year": "Année", "Percentage": "Pourcentage", "Number": "Nombre", "Subgroup": "Sous-groupe", "Action type": "Type de mesure",
    "Region of work": "Région de travail", "Occupational group in force": "Groupe professionnel en vigueur",
    "Occupational category (outdated)": "Catégorie professionnelle (désuète)", "Age range (years)": "Tranche d’âge (années)",
    "Public service representation": "Représentation dans la fonction publique",
    "Workforce availability": "Disponibilité au sein de la population active",
    "Single or multiple disabilities": "Un seul ou plusieurs handicaps",
    "Total executives": "Ensemble des cadres", "Total": "Total",
    "English": "Anglais", "French": "Français", "Unknown": "Inconnu",
    "Meets": "Satisfait aux exigences", "Exempt": "Exempté", "Must meet": "Doit satisfaire aux exigences", "Incomplete": "Incomplet",
    "Hires": "Embauches", "Promotions": "Promotions", "Separations": "Départs",
    "20 to 29 years": "20 à 29 ans", "50 to 64 years": "50 à 64 ans",
    "Inuit": "Inuit", "Métis": "Métis", "First Nations": "Premières Nations", "Other": "Autre",
    "Coordination and dexterity": "Coordination et dextérité", "Mobility": "Mobilité",
    "Blind or visual impairment": "Cécité ou déficience visuelle", "Deaf or hard of hearing": "Surdité ou déficience auditive",
    "Speech impairment": "Trouble de la parole", "Other disability": "Autre handicap",
    "Multiple disabilities": "Plusieurs handicaps", "Single disability": "Un seul handicap",
    "Black": "Noir", "Chinese": "Chinois", "Filipino": "Philippin", "Japanese": "Japonais", "Korean": "Coréen",
    "Non-White Latin American": "Latino-Américain non blanc",
    "Non-White West Asian, North African or Arab": "Asiatique occidental, Nord-Africain ou Arabe non blanc",
    "Person of mixed origin": "Personne d’origine mixte", "South Asian / East Indian": "Sud-Asiatique ou Indien de l’Est",
    "Southeast Asian": "Asiatique du Sud-Est", "Other visible minority groups": "Autres groupes de minorités visibles",
    "Newfoundland and Labrador": "Terre-Neuve-et-Labrador", "Prince Edward Island": "Île-du-Prince-Édouard",
    "Nova Scotia": "Nouvelle-Écosse", "New Brunswick": "Nouveau-Brunswick", "Quebec (without the NCR)": "Québec (sans la RCN)",
    "NCR": "RCN", "NCR (Quebec)": "RCN (Québec)", "NCR (Ontario)": "RCN (Ontario)", "Ontario (without the NCR)": "Ontario (sans la RCN)",
    "Manitoba": "Manitoba", "Saskatchewan": "Saskatchewan", "Alberta": "Alberta", "British Columbia": "Colombie-Britannique",
    "Yukon": "Yukon", "Northwest Territories": "Territoires du Nord-Ouest", "Nunavut": "Nunavut",
    "Outside Canada": "À l’extérieur du Canada", "Not available": "Non disponible", "Undetermined": "Indéterminé",
    "Administrative Support": "Soutien administratif", "Administrative and Foreign Service": "Administration et service extérieur",
    "Operational": "Exploitation", "Scientific and Professional": "Scientifique et professionnelle", "Technical": "Technique",
    "EX (Executive)": "EX (Direction)", "LC (Law Management)": "LC (Gestion du droit)",
    "Under 20": "Moins de 20", "65 to 69": "65 à 69", "70 and over": "70 et plus",
    "Under $50,000": "Moins de 50 000 $", "$50,000 to $74,999": "50 000 $ à 74 999 $", "$75,000 to $99,999": "75 000 $ à 99 999 $",
    "$100,000 to $124,999": "100 000 $ à 124 999 $", "$125,000 to $149,999": "125 000 $ à 149 999 $",
    "$100,000 and over": "100 000 $ et plus", "$150,000 and over": "150 000 $ et plus",
    "Under 50,000": "Moins de 50 000", "150,000 and over": "150 000 et plus",
    "As of March 31, 1999 (Revenue Canada included)": "Au 31 mars 1999 (Revenu Canada inclus)",
    "As of March 31, 2000 (Revenue Canada excluded)": "Au 31 mars 2000 (Revenu Canada exclu)",
    "1991 Census and HALS": "Recensement de 1991 et ELNA",
    "1996 Census and 1991 Health and Activity Limitation Survey (HALS)": "Recensement de 1996 et Enquête sur la santé et les limitations d’activités de 1991 (ESLA)",
    "2001 Census and PALS": "Recensement de 2001 et EPLA",
    "2006 Census and Participation and Activity Limitation Survey (PALS)": "Recensement de 2006 et Enquête sur la participation et les limitations d’activités (EPLA)",
    "2011 National Household Survey and 2012 Canadian Survey on Disability": "Enquête nationale auprès des ménages de 2011 et Enquête canadienne sur l’incapacité de 2012",
    "2016 Census and 2017 Canadian Survey on Disability (based on Canadian citizens only)": "Recensement de 2016 et Enquête canadienne sur l’incapacité de 2017 (citoyens canadiens seulement)",
}
OCC = {
    "AI": "Contrôle de la circulation aérienne", "AO": "Navigation aérienne", "AV": "Commerce et achat",
    "CT": "Gestion financière", "CX": "Services correctionnels", "EB": "Enseignement et bibliothéconomie",
    "EC": "Économique et services de sciences sociales", "EL": "Électronique", "EX": "Direction",
    "FB": "Services frontaliers", "FS": "Service extérieur", "HM": "Gestion des ressources humaines",
    "IT": "Technologie de l’information", "LC": "Gestion du droit", "LP": "Praticiens du droit",
    "NR": "Architecture, génie et arpentage", "PA": "Services des programmes et de l’administration",
    "PM-MCO": "Agent de négociation, de médiation et de conciliation", "PO": "Soutien des opérations policières",
    "PR": "Services d’impression (non surveillants)", "RE": "Recherche", "RO": "Radiotélégraphie",
    "SH": "Services de santé", "SO": "Officiers de navire", "SP": "Sciences appliquées et examen des brevets",
    "SR(C)": "Chefs d’équipe et surveillants de production de la réparation des navires, Est",
    "SR(E)": "Réparation des navires, Est", "SR(W)": "Réparation des navires, Ouest",
    "SV": "Services de l’exploitation", "TC": "Services techniques", "TR": "Traduction", "UT": "Enseignement universitaire",
}


MISSING = set()


def fr_number_range(s):
    m = re.fullmatch(r"(\d+(?:,\d{3})?) to (\d+(?:,\d{3})?)", s)
    if m:
        return f"{m.group(1).replace(',', ' ')} à {m.group(2).replace(',', ' ')}"
    return None


def translate(s):
    """French for a table label; raises if none is known."""
    s = clean_text(s)
    if s in LABELS:
        return LABELS[s]
    if s in GROUPS:
        return GROUPS[s]
    if re.fullmatch(r"(EX-0\d|\d{4}|[+-]?[\d.]+%?|\d+-\d+|\d+\+)", s):
        return s
    r = fr_number_range(s)
    if r:
        return r
    m = re.fullmatch(r"As of March 31, (\d{4})", s)
    if m:
        return f"Au 31 mars {m.group(1)}"
    m = re.fullmatch(r"(Representation|WFA)(?: -)? (\d{4})", s)
    if m:
        return f"{'Représentation' if m.group(1) == 'Representation' else 'DPA'} {m.group(2)}"
    m = re.fullmatch(r"Representation(?: -)? change between (\d{4}) and (\d{4})", s)
    if m:
        return f"Variation de la représentation entre {m.group(1)} et {m.group(2)}"
    m = re.fullmatch(r"Change between (\d{4}) and (\d{4})", s)
    if m:
        return f"Variation entre {m.group(1)} et {m.group(2)}"
    m = re.fullmatch(r"(.+?)\s*(?::| -) (.+)", s)
    if m and (m.group(1) in GROUPS or m.group(1) in ("Overall", "Executives")) and m.group(2) in SUBS:
        return f"{translate(m.group(1))} : {SUBS[m.group(2)]}"
    m = re.fullmatch(r"(Women|Indigenous Peoples|Persons with disabilities|Members of visible minorities) \(overall WFA: ([\d.]+)%\)", s)
    if m:
        return f"{GROUPS[m.group(1)]} (DPA globale : {m.group(2).replace('.', ',')} %)"
    m = re.fullmatch(r"([A-Z]{2}(?:-MCO)?(?:\([CEW]\))?): (.+)", s)
    if m and m.group(1) in OCC:
        return f"{m.group(1)} : {OCC[m.group(1)]}"
    m = re.fullmatch(r"(\d{4}) Census and (\d{4}) Canadian Survey on Disability \(based on Canadian citizens and permanent residents\) - based on population data as of March 31, (\d{4})", s)
    if m:
        return (f"Recensement de {m.group(1)} et Enquête canadienne sur l’incapacité de {m.group(2)} "
                f"(citoyens canadiens et résidents permanents), selon les données sur la population au 31 mars {m.group(3)}")
    MISSING.add(s)
    return s


# ---------- reading the hosted page ----------

def _txt(s, keep_notes=False):
    if not keep_notes:
        s = re.sub(r'<span class="wb-inv">.*?</span>', "", s, flags=re.S)
        s = re.sub(r"<sup.*?</sup>", "", s, flags=re.S)
    return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s))).strip()


def read_tables(rel):
    page = read_text_file(ROOT / rel)
    out = []
    for m in re.finditer(r"<table.*?</table>", page, flags=re.S):
        tb = m.group(0)
        cap = re.search(r"<caption.*?>(.*?)</caption>", tb, re.S)
        cap = _txt(cap.group(1)) if cap else ""
        pre = page[max(0, m.start() - 4000):m.start()]
        prev = [_txt(h[1]) for h in re.findall(r"<(h[2-6]|figcaption|summary|strong|p)[^>]*>(.*?)</\1>", pre, re.S)]
        rows = []
        body = re.sub(r"<tfoot.*?</tfoot>", "", tb, flags=re.S)
        for r in re.findall(r"<tr.*?</tr>", body, re.S):
            cells = []
            for tag, attrs, inner in re.findall(r"<(t[hd])([^>]*)>(.*?)</t[hd]>", r, re.S):
                text = _txt(inner)
                if not text and "*" in _txt(inner, keep_notes=True):
                    text = "*"
                cs = re.search(r'colspan="(\d+)"', attrs)
                rs = re.search(r'rowspan="(\d+)"', attrs)
                cells.append((tag, text, int(cs.group(1)) if cs else 1, int(rs.group(1)) if rs else 1))
            rows.append(cells)
        out.append({"caption": cap, "prev": prev, "rows": rows})
    return out


def table_title(t, last_title):
    for cand in [t["caption"]] + list(reversed(t["prev"])):
        c = clean_text(cand)
        m = re.match(r"(Table|Figure)\s*([\d.]+)\s*:\s*(.+)", c)
        if m:
            return f"{m.group(1)} {m.group(2)}", m.group(3)
    if last_title and last_title[1].startswith("Representation in the public service of Canada by designated group"):
        return last_title[0], "Workforce availability estimates by designated group"
    raise SystemExit(f"No title for table after {t['prev'][-2:]!r}")


def flatten(rows):
    """Header labels and body rows; a second header row splits a spanned column."""
    first = rows[0]
    two = any(c[3] == 2 for c in first)
    if not two:
        return [c[1] for c in first], rows[1:]
    subs = [c[1] for c in rows[1]]
    hdr, k = [], 0
    for c in first:
        if c[3] == 2:
            hdr.append(c[1])
            continue
        for _ in range(c[2]):
            hdr.append(f"{c[1]}: {subs[k]}")
            k += 1
    return hdr, rows[2:]


def is_note_row(cells, width):
    return len(cells) == 1 and (cells[0][2] >= width or width > 1)


def build():
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    views, csv_files, counts = {}, {}, {}
    for rid, rel, key, yen, yfr in SNAPSHOTS:
        assert rid in reg and not reg[rid].get("excluded"), rid
        csv_rel = f"data/wave14-ee-snapshots-2026-12/ee-demographic-snapshot-{yfr}-tables.csv"
        long_rows = []
        last = None
        shown = 0
        for t in read_tables(rel):
            num, title = table_title(t, last)
            last = (num, title)
            key_title = re.sub(r"\d{4}", "YYYY", title)
            if key_title not in TITLES:
                raise SystemExit(f"Unknown table title: {title!r}")
            fr_title, theme, short = TITLES[key_title]
            years = re.findall(r"\d{4}", title)
            for y in years:
                fr_title = fr_title.replace("YYYY", y, 1)
            hdr, body = flatten(t["rows"])
            width = len(hdr)
            data = []
            for cells in body:
                if is_note_row(cells, width):
                    continue
                vals = [c[1] for c in cells]
                if len(vals) != width:
                    raise SystemExit(f"{title}: row width {len(vals)} != {width}: {vals[:3]}")
                data.append(vals)
            for r in data:
                for h, v in zip(hdr[1:], r[1:]):
                    long_rows.append([f"{num}: {title}", r[0], h, v])
            if theme is None:
                continue
            pct_cols = set()
            for j in range(1, width):
                h = hdr[j]
                colvals = [r[j] for r in data]
                if any(v.endswith("%") for v in colvals) or re.search(r"(%|percentage|Percentage|WFA|LMA|representation|Representation|Change|change)", h):
                    pct_cols.add(j)
            year_label = clean_text(hdr[0]) == "Year"
            cols = [{"en": clean_text(hdr[0]), "fr": translate(hdr[0]), "type": "year" if year_label else "text"}]
            for j in range(1, width):
                h = clean_text(hdr[j])
                en = h + (" (%)" if j in pct_cols and "%" not in h and not re.search(r"percentage|Percentage", h) else "")
                fr = translate(h) + (" (%)" if j in pct_cols and "%" not in h and not re.search(r"percentage|Percentage", h) else "")
                cols.append({"en": en, "fr": fr, "type": "pct" if j in pct_cols else "num"})
            rows_out = []
            for r in data:
                lab = clean_text(r[0])
                first = lab if year_label else [lab, translate(lab)]
                rows_out.append([first] + [parse_num(v.replace("+", "")) for v in r[1:]])
            suppressed = sum(1 for r in data for v in r[1:] if v == "*")
            note_en = (f"Copied as published in the Employment Equity Demographic Snapshot {yfr} ({num}). "
                       "Core public administration employees, as of March 31 unless the title says otherwise. ")
            note_fr = (f"Données reproduites telles que publiées dans l’Instantané démographique sur l’équité en matière d’emploi {yfr} ({num.replace('Table', 'tableau').replace('Figure', 'figure')}). "
                       "Employés de l’administration publique centrale, au 31 mars sauf indication contraire dans le titre. ")
            if suppressed:
                note_en += f"{suppressed} values were suppressed by the publisher to protect small counts and stay unavailable. "
                note_fr += f"{suppressed} valeurs ont été supprimées par l’éditeur pour protéger les petits nombres et restent non disponibles. "
            if any(g in title for g in ("subgroup",)) or any(g in " ".join(hdr) for g in ("All employees",)):
                note_en += "Groups do not add up to the total because employees may self-identify in more than one group. "
                note_fr += "La somme des groupes ne correspond pas au total, car un employé peut s’auto-identifier dans plus d’un groupe. "
            note_en += "Only the English page is hosted; French titles and labels are GC Equity translations."
            note_fr += "Seule la page anglaise est hébergée; les titres et libellés en français sont des traductions de GC Équité."
            bar = min(pct_cols) if pct_cols else 1
            view = {
                "titleEn": f"{yen} snapshot: {title}",
                "titleFr": f"Instantané {yfr} : {fr_title}",
                "sourceIds": [rid],
                "sourceUrl": reg[rid]["source"],
                "sourceLabelEn": f"Treasury Board of Canada Secretariat: {reg[rid]['name']}",
                "sourceLabelFr": f"Secrétariat du Conseil du Trésor du Canada : Instantané démographique sur l’équité en matière d’emploi {yfr}",
                "csvPath": csv_rel,
                "noteEn": note_en.strip(),
                "noteFr": note_fr.strip(),
                "cols": cols,
                "rows": rows_out,
                "labelCol": 0,
                "barCol": bar,
            }
            if bar in pct_cols:
                view["barMax"] = 100
            vid = f"ee{key}_{short}"
            assert vid not in views, vid
            views[vid] = view
            shown += 1
        csv_files[csv_rel] = format_csv(["table", "row", "column", "value as published"], long_rows)
        counts[rid] = shown
    return views, csv_files, counts


def main():
    check_only = "--check" in sys.argv
    views, csv_files, counts = build()
    if MISSING:
        raise SystemExit("No French label for: " + " | ".join(sorted(MISSING)))
    for rel, text in csv_files.items():
        write_checked(ROOT / rel, text, check_only=check_only)
    text = json.dumps({"wave": "wave14", "generated": "2026-12-12", "views": views}, ensure_ascii=False, separators=(",", ":")) + "\n"
    write_checked(OUT_DIR / "wave14-summary.json", text, check_only=check_only)
    rebuild_dept_index(check_only=check_only)
    if not check_only:
        print(f"wave14: {len(views)} views ({counts}), {len(text) // 1024} KB")


if __name__ == "__main__":
    main()
