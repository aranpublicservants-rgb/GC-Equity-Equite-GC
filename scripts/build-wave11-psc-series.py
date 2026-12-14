#!/usr/bin/env python3
"""Wave 11 builder: PSC staffing open data files that the site hosted but did not show.

Each hosted file becomes one table with filters, copied value for value:
  - national AR1 and AR4 series (hiring, internal staffing, tenure, official
    languages, regions, recruitment programs, appointments by equity group);
  - department-level files (AR1 hiring by organization and region, student
    hiring by organization, and the PSC Staffing Dashboard hiring by age,
    occupational group and region). These set orgCol, so each department's
    rows reach that department's own profile through data/waves-dept-index.json.

Nothing is computed, imputed or reconstructed. Blank and suppressed cells stay
unavailable. Fiscal years written 2013_2014 in a file are shown as 2013-2014;
the downloads keep every published value. The Dashboard files are large, so
their department tables show fiscal years 2024-2025 onward; the full series
stays in the hosted file linked from each table.

Usage: python3 scripts/build-wave11-psc-series.py [--check]
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, format_csv, parse_num, read_csv_rows, rebuild_dept_index, write_checked  # noqa: E402

OUT_REL = "data/wave11-psc-series-2026-12"
OUT_DIR = ROOT / OUT_REL
REGISTER = ROOT / "data/source-register-status.json"
LEGACY = "data/open-canada-2026-11/psc-hiring-staffing-ar1-legacy"

# (register id, hosted file, view id, English title, French title, value kind)
NATIONAL = [
    ("GC-0184", "data/psc/ar1a.csv", "psc_ar1a_hiring_by_tenure",
     "Hiring activities by tenure, public service", "Activités d’embauche selon la durée d’emploi, fonction publique", "num"),
    ("GC-0186", "data/psc/ar1c.csv", "psc_ar1c_indeterminate_appointments",
     "Indeterminate appointments and conversions to indeterminate", "Nominations pour une période indéterminée et conversions", "num"),
    ("GC-0187", "data/psc/CFPPSC_AR1D.csv", "psc_ar1d_staffing_activities",
     "Staffing activities within the public service, to 2017-2018", "Activités de dotation au sein de la fonction publique, jusqu’en 2017-2018", "num"),
    ("GC-0189", "data/psc/ar1f.csv", "psc_ar1f_new_indeterminate",
     "New indeterminate employees, since 1996-1997", "Nouveaux fonctionnaires pour une période indéterminée, depuis 1996-1997", "num"),
    ("GC-0190", "data/psc/ar1g.csv", "psc_ar1g_internal_staffing",
     "Internal staffing by activity: promotions, lateral and downward moves, acting", "Dotation interne selon l’activité : promotions, mutations, nominations intérimaires", "num"),
    ("GC-0191", "data/psc/ar1h.csv", "psc_ar1h_internal_staffing_type",
     "Internal staffing by type of move", "Dotation interne selon le type de mouvement", "num"),
    ("GC-0193", "data/psc/CFPPSC_AR1J.csv", "psc_ar1j_language_requirements",
     "Appointments to bilingual positions by language requirement, to 2016-2017", "Nominations à des postes bilingues selon l’exigence linguistique, jusqu’en 2016-2017", "num"),
    ("GC-0196", f"{LEGACY}/psc-ar1m-indeterminate-appointments-by-recruitment-mechanism-to-2018.csv", "psc_ar1m_recruitment_mechanism",
     "Share of indeterminate appointments by recruitment mechanism, 2013-2014 to 2017-2018", "Part des nominations pour une période indéterminée selon le mécanisme de recrutement, 2013-2014 à 2017-2018", "pct"),
    ("GC-0197", "data/psc/CFPPSC_AR1N.csv", "psc_ar1n_staffing_by_tenure",
     "Hiring and staffing by tenure, to 2017-2018", "Embauche et dotation selon la durée d’emploi, jusqu’en 2017-2018", "num"),
    ("GC-0198", "data/psc/CFPPSC_AR1O.csv", "psc_ar1o_tenure_transition",
     "Staffing by tenure before and after the appointment, to 2017-2018", "Dotation selon la durée d’emploi avant et après la nomination, jusqu’en 2017-2018", "num"),
    ("GC-0201", "data/psc/CFPPSC_AR1R.csv", "psc_ar1r_first_official_language",
     "Staffing activities by first official language, to 2017-2018", "Activités de dotation selon la première langue officielle, jusqu’en 2017-2018", "num"),
    ("GC-0202", "data/psc/CFPPSC_AR1S.csv", "psc_ar1s_appointment_language",
     "Appointments by type and language requirement of the position, to 2016-2017", "Nominations selon le type et l’exigence linguistique du poste, jusqu’en 2016-2017", "num"),
    ("GC-0207", "data/psc/CFPPSC_AR1X.csv", "psc_ar1x_appointment_language_profile",
     "Appointments by type, language requirement and position profile, to 2016-2017", "Nominations selon le type, l’exigence linguistique et le profil du poste, jusqu’en 2016-2017", "num"),
    ("GC-0208", "data/psc/ar1y.csv", "psc_ar1y_language_and_region",
     "Appointments by first official language, inside and outside the National Capital Region", "Nominations selon la première langue officielle, dans la région de la capitale nationale et ailleurs", "num"),
    ("GC-0217", "data/psc/ar1hh.csv", "psc_ar1hh_recruitment_programs",
     "Recruitment program appointments by province or territory", "Nominations par programme de recrutement selon la province ou le territoire", "num"),
    ("GC-0226", "data/psc/ar4d.csv", "psc_ar4d_appointments_group_sex",
     "Share of appointments by employment equity group and sex", "Part des nominations selon le groupe visé par l’équité en matière d’emploi et le sexe", "pct"),
    ("GC-0227", "data/psc/ar4e.csv", "psc_ar4e_appointments_group_region",
     "Share of appointments by employment equity group and province or territory", "Part des nominations selon le groupe visé par l’équité en matière d’emploi et la province ou le territoire", "pct"),
]

# Department-level files: (register id, file, view id, titles, organization column stem, first fiscal year shown)
DEPARTMENTAL = [
    ("GC-0211", "data/psc/CFPPSC_AR1CC.csv", "psc_ar1cc_org_region",
     "Hiring and staffing by organization and province or territory, 2015-2016 to 2017-2018",
     "Embauche et dotation selon l’organisme et la province ou le territoire, 2015-2016 à 2017-2018", "organization", None),
    ("GC-0214", "data/psc/ar1ff.csv", "psc_ar1ff_student_hiring_org",
     "Student hiring by organization, province or territory and program",
     "Embauche d’étudiants selon l’organisme, la province ou le territoire et le programme", "organization", None),
    ("GC-0230", "data/psc/demo_age.csv", "psc_dash_hiring_age_org",
     "Hiring by age group, by organization (PSC Staffing Dashboard)",
     "Embauche selon le groupe d’âge, par organisme (tableau de bord de la dotation de la CFP)", "department", "2024-2025"),
    ("GC-0233", "data/psc/demo_group.csv", "psc_dash_hiring_group_org",
     "Hiring by occupational group, by organization (PSC Staffing Dashboard)",
     "Embauche selon le groupe professionnel, par organisme (tableau de bord de la dotation de la CFP)", "department", "2024-2025"),
    ("GC-0234", "data/psc/demo_region.csv", "psc_dash_hiring_region_org",
     "Hiring by region, by organization (PSC Staffing Dashboard)",
     "Embauche selon la région, par organisme (tableau de bord de la dotation de la CFP)", "department", "2024-2025"),
]
# The Dashboard files also hold rows for the whole public service and for groups of
# organizations by size; they become national tables.
DASH_NATIONAL = {
    "GC-0230": ("psc_dash_hiring_age_ps", "Hiring by age group, public service (PSC Staffing Dashboard)",
                "Embauche selon le groupe d’âge, fonction publique (tableau de bord de la dotation de la CFP)"),
    "GC-0233": ("psc_dash_hiring_group_ps", "Hiring by occupational group, public service (PSC Staffing Dashboard)",
                "Embauche selon le groupe professionnel, fonction publique (tableau de bord de la dotation de la CFP)"),
    "GC-0234": ("psc_dash_hiring_region_ps", "Hiring by region, public service (PSC Staffing Dashboard)",
                "Embauche selon la région, fonction publique (tableau de bord de la dotation de la CFP)"),
}

# Column headings for the file's bilingual columns, by column stem.
STEM_LABELS = {
    "tenure": ("Tenure", "Durée d’emploi"),
    "description": ("Measure", "Mesure"),
    "staffing_activity": ("Staffing activity", "Activité de dotation"),
    "staffing_type": ("Type of move", "Type de mouvement"),
    "position_requirement": ("Position requirement", "Exigence du poste"),
    "language_requirement": ("Language requirement", "Exigence linguistique"),
    "recruitment_mechanism": ("Recruitment mechanism", "Mécanisme de recrutement"),
    "tenure_before_staffing": ("Tenure before", "Durée d’emploi avant"),
    "tenure_after_staffing": ("Tenure after", "Durée d’emploi après"),
    "first_official_language": ("First official language", "Première langue officielle"),
    "staffing_act_appt_type": ("Appointment type", "Type de nomination"),
    "appointment_type": ("Appointment type", "Type de nomination"),
    "region": ("Region", "Région"),
    "geo_region": ("Province or territory", "Province ou territoire"),
    "program": ("Program", "Programme"),
    "emp_equity_designated_group": ("Employment equity group", "Groupe visé par l’équité en matière d’emploi"),
    "sex": ("Sex", "Sexe"),
    "organization": ("Organization", "Organisme"),
    "department": ("Organization", "Organisme"),
    "hire": ("Type of hire", "Type d’embauche"),
    "age_group": ("Age group", "Groupe d’âge"),
    "class": ("Occupational group", "Groupe professionnel"),
}
VALUE_COLS = ("n", "count")
import re  # noqa: E402
NOT_DEPT = re.compile(r"^(Public Service|Large|Medium|Small|Micro) - ")
DASH_KEY = "wave11dash"
DASH_REL = "data/wave11-psc-series-2026-12/wave11dash-summary.json"


def load_file(rel):
    rows = read_csv_rows(ROOT / rel)
    hdr = [clean_text(h) for h in rows[0]]
    lower = [h.lower() for h in hdr]
    fy = lower.index("fiscal_year")
    val = next(i for i, h in enumerate(lower) if h in VALUE_COLS)
    stems = []
    for i, h in enumerate(lower):
        if h.endswith("_e") and h[:-2] + "_f" in lower:
            stems.append((h[:-2], i, lower.index(h[:-2] + "_f")))
    extra = [i for i, h in enumerate(lower) if i not in (fy, val) and not h.endswith(("_e", "_f"))]
    assert not extra, f"{rel}: unexpected columns {[hdr[i] for i in extra]}"
    data = [r for r in rows[1:] if len(r) == len(hdr) and any(c.strip() for c in r)]
    assert data, f"{rel}: no rows"
    return hdr, fy, val, stems, data


def fiscal(s):
    return clean_text(s).replace("_", "-")


def cols_for(stems, kind):
    cols = [{"en": "Fiscal year", "fr": "Exercice", "type": "year"}]
    for stem, _, _ in stems:
        en, fr = STEM_LABELS[stem]
        cols.append({"en": en, "fr": fr, "type": "text"})
    cols.append({"en": "Share (%)", "fr": "Part (%)", "type": "pct"} if kind == "pct" else {"en": "Number", "fr": "Nombre", "type": "num"})
    return cols


def filters(view, stems, offset=1, skip=()):
    """Use the bilingual columns with more than one value as the table's two filters.

    No default is set, so a page's focus terms choose the starting selection."""
    picks = [i for i, (stem, _, _) in enumerate(stems) if i not in skip and len({json.dumps(r[i + offset]) for r in view["rows"]}) > 1]
    if picks:
        c = picks[0] + offset
        view["filterCol"] = c
        view["filterLabelEn"], view["filterLabelFr"] = view["cols"][c]["en"], view["cols"][c]["fr"]
    if len(picks) > 1:
        c = picks[1] + offset
        view["filter2Col"] = c
        view["filter2LabelEn"], view["filter2LabelFr"] = view["cols"][c]["en"], view["cols"][c]["fr"]
        view["filter2AllowAll"] = True


def base_view(reg, rid, rel, title_en, title_fr, kind, extra_note_en="", extra_note_fr=""):
    r = reg[rid]
    note_en = ("Every value is copied from the Public Service Commission’s open data file. "
               "Blank or suppressed cells are unavailable, not zero. ")
    note_fr = ("Chaque valeur provient du fichier de données ouvertes de la Commission de la fonction publique. "
               "Les cellules vides ou supprimées ne sont pas disponibles et ne correspondent pas à zéro. ")
    if kind == "pct":
        note_en += "The file gives shares with many decimals. The table rounds them to one decimal, and the download keeps the published values. "
        note_fr += "Le fichier donne les parts avec de nombreuses décimales. Le tableau les arrondit à une décimale et le fichier téléchargeable conserve les valeurs publiées. "
    return {
        "titleEn": title_en,
        "titleFr": title_fr,
        "sourceIds": [rid],
        "sourceUrl": r["source"],
        "sourceLabelEn": f"Public Service Commission of Canada, open data: {r['name']}",
        "sourceLabelFr": f"Commission de la fonction publique du Canada, données ouvertes : {r['name']}",
        "csvPath": rel,
        "noteEn": (note_en + extra_note_en).strip(),
        "noteFr": (note_fr + extra_note_fr).strip(),
        "labelCol": 0,
    }


def build_national(reg, rid, rel, vid, title_en, title_fr, kind):
    hdr, fy, val, stems, data = load_file(rel)
    view = base_view(reg, rid, rel, title_en, title_fr, kind)
    view["cols"] = cols_for(stems, kind)
    view["rows"] = [[fiscal(r[fy])] + [[clean_text(r[e]), clean_text(r[f])] for _, e, f in stems] + [parse_num(r[val])] for r in data]
    view["barCol"] = len(view["cols"]) - 1
    filters(view, stems)
    return vid, view


def build_departmental(reg, rid, rel, vid, title_en, title_fr, org_stem, first_year):
    hdr, fy, val, stems, data = load_file(rel)
    org = next(s for s in stems if s[0] == org_stem)
    others = [s for s in stems if s[0] != org_stem]
    ps = [r for r in data if NOT_DEPT.match(clean_text(r[org[1]]))]
    dept = [r for r in data if not NOT_DEPT.match(clean_text(r[org[1]]))]
    shown = [r for r in dept if first_year is None or fiscal(r[fy]) >= first_year]
    extra_en = extra_fr = ""
    if first_year:
        extra_en = f"This table shows fiscal years {first_year} onward. The hosted file linked above holds every year since {min(fiscal(r[fy]) for r in dept)}. "
        extra_fr = f"Ce tableau présente les exercices depuis {first_year}. Le fichier hébergé, en lien ci-dessus, contient toutes les années depuis {min(fiscal(r[fy]) for r in dept)}. "
    view = base_view(reg, rid, rel, title_en, title_fr, "num", extra_en, extra_fr)
    view["cols"] = [{"en": "Organization", "fr": "Organisme", "type": "text"}] + cols_for(others, "num")
    view["rows"] = [[[clean_text(r[org[1]]), clean_text(r[org[2]])], fiscal(r[fy])] + [[clean_text(r[e]), clean_text(r[f])] for _, e, f in others] + [parse_num(r[val])] for r in shown]
    view["orgCol"] = 0
    view["labelCol"] = 1
    view["barCol"] = len(view["cols"]) - 1
    filters(view, others, offset=2)
    out = [(DASH_KEY if rid in DASH_NATIONAL else "wave11", vid, view)]
    if rid in DASH_NATIONAL and ps:
        nvid, nen, nfr = DASH_NATIONAL[rid]
        nview = base_view(reg, rid, rel, nen, nfr, "num",
                          "These are the file’s rows for the whole public service and for groups of organizations by size, such as “Public Service - Total” or “Small - Average”. Each label is shown as published. ",
                          "Ce sont les lignes du fichier portant sur l’ensemble de la fonction publique et sur les groupes d’organismes selon leur taille, comme « Fonction Publique - Total » ou « Petite - Moyenne ». Chaque libellé est présenté tel qu’il est publié. ")
        nview["cols"] = [{"en": "Public service or size group", "fr": "Fonction publique ou groupe de taille", "type": "text"}] + cols_for(others, "num")
        nview["rows"] = [[[clean_text(r[org[1]]), clean_text(r[org[2]])], fiscal(r[fy])] + [[clean_text(r[e]), clean_text(r[f])] for _, e, f in others] + [parse_num(r[val])] for r in ps]
        nview["labelCol"] = 1
        nview["barCol"] = len(nview["cols"]) - 1
        filters(nview, others, offset=2)
        nview["filterCol"], nview["filterLabelEn"], nview["filterLabelFr"] = 0, "Public service or size group", "Fonction publique ou groupe de taille"
        out.append(("wave11", nvid, nview))
    return out


# Tables whose first filter should be a later column than the file's column order gives.
FILTER_FIRST = {"psc_ar4e_appointments_group_region": 2}


def reorder_filters(vid, view):
    want = FILTER_FIRST.get(vid)
    if want is None or view.get("filter2Col") != want:
        return
    for a, b in (("filterCol", "filter2Col"), ("filterLabelEn", "filter2LabelEn"), ("filterLabelFr", "filter2LabelFr")):
        view[a], view[b] = view[b], view[a]


def main():
    check_only = "--check" in sys.argv
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    out = {"wave11": {}, DASH_KEY: {}}
    for rid, rel, vid, en, fr, kind in NATIONAL:
        assert rid in reg and not reg[rid].get("excluded"), rid
        k, v = build_national(reg, rid, rel, vid, en, fr, kind)
        reorder_filters(k, v)
        out["wave11"][k] = v
    for rid, rel, vid, en, fr, stem, first in DEPARTMENTAL:
        assert rid in reg and not reg[rid].get("excluded"), rid
        for key, k, v in build_departmental(reg, rid, rel, vid, en, fr, stem, first):
            out[key][k] = v
    for key, fname in (("wave11", "wave11-summary.json"), (DASH_KEY, "wave11dash-summary.json")):
        summary = {"wave": key, "generated": "2026-12-12", "views": out[key]}
        text = json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n"
        write_checked(OUT_DIR / fname, text, check_only=check_only)
        if not check_only:
            print(f"{key}: {len(out[key])} views, {sum(len(v['rows']) for v in out[key].values())} rows, {len(text) // 1024} KB")
    rebuild_dept_index(check_only=check_only)


if __name__ == "__main__":
    main()
