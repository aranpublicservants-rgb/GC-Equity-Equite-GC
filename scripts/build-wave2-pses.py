#!/usr/bin/env python3
"""Wave 2 builder: Verified PSES equity, intersectional, executive, HRINFO, and multi-year trend tables.

Reads verified repository copies:
  - data/open-canada-2026-11/pses-2024/pses2024-ee-results-tables.xlsx (GC-0075)
  - data/open-canada-2026-11/pses-2019/pses2019-diversity-inclusion-tables.xlsx (GC-0040)
  - data/open-canada-2026-11/pses-2020/pses2020-diversity-inclusion-tables.xlsx (GC-0051)
  - data/open-canada-2026-11/pses-2024/HRINFO.csv.gz (GC-0080)
  - data/pses-trend-2019-2024.json (cross-placed departmental 2019-2024 trends)

Preserves published suppression (never converts blank/suppressed cells to zero, and
clears Excel gap formulas when the group value is blank/suppressed).
Usage: python3 scripts/build-wave2-pses.py [--check]
"""
import csv
import gzip
import io
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import (
    ROOT,
    clean_text,
    format_csv,
    parse_num,
    read_xlsx,
    rebuild_dept_index,
    write_checked,
)

OUT_DIR = ROOT / "data/wave2-pses-2026-12"

SRC_2024_EE = "data/open-canada-2026-11/pses-2024/pses2024-ee-results-tables.xlsx"
SRC_2019_DI = "data/open-canada-2026-11/pses-2019/pses2019-diversity-inclusion-tables.xlsx"
SRC_2020_DI = "data/open-canada-2026-11/pses-2020/pses2020-diversity-inclusion-tables.xlsx"
SRC_HRINFO = "data/open-canada-2026-11/pses-2024/HRINFO.csv.gz"
SRC_TREND = "data/pses-trend-2019-2024.json"

KEY_Q_2024 = {
    "Q8", "Q12", "Q24", "Q25", "Q42", "Q43", "Q45", "Q47", "Q49", "Q50",
    "Q51", "Q52", "Q53", "Q58", "Q63", "Q65", "Q70", "Q72", "Q77", "Q81",
    "Q84", "Q86", "Q87", "Q88",
}

HRINFO_KEY_Q = {
    "Q08", "Q12", "Q24", "Q42", "Q45", "Q47", "Q49", "Q51", "Q52", "Q53",
    "Q58", "Q63", "Q65", "Q70", "Q72", "Q77", "Q81", "Q84", "Q86", "Q87", "Q88",
}

DI_GROUP_FR = {
    "Women": "Femmes",
    "Gender diverse": "Personnes de diverses identités de genre",
    "Visible minority": "Minorités visibles",
    "Black": "Noirs",
    "Chinese": "Chinois",
    "Filipino": "Philippins",
    "Japanese": "Japonais",
    "Korean": "Coréens",
    "S Asian-E Indian": "Asiatiques du Sud / Indiens de l'Est",
    "SE Asian": "Asiatiques du Sud-Est",
    "Nonwhite W Asian N African Arab": "Asiatiques de l'Ouest, Nord-Africains ou Arabes",
    "Nonwhite Latin American": "Latino-Américains",
    "Person of mixed origin": "Personne d'origine mixte",
    "Indigenous": "Autochtones",
    "N American Indian": "Premières Nations (Indien de l'Amérique du Nord)",
    "Métis": "Métis",
    "Inuit": "Inuit",
    "Person with a disability": "Personne en situation de handicap",
    "Coordination": "Handicap lié à la coordination",
    "Mobility": "Handicap lié à la mobilité",
    "Visual": "Handicap visuel",
    "Hearing": "Handicap auditif",
    "Speech": "Handicap lié à la parole",
    "Other disability": "Autre handicap",
    "Seeing disability": "Incapacité visuelle",
    "Hearing disability": "Incapacité auditive",
    "Mobility disability": "Incapacité liée à la mobilité",
    "Flexibility disability": "Incapacité liée à la flexibilité",
    "Mental health disability": "Incapacité liée à la santé mentale",
    "Sensory disability": "Incapacité sensorielle ou environnementale",
    "Chronic health disability": "Incapacité liée à une maladie chronique",
    "Cognitive disability": "Incapacité cognitive",
    "Intellectual disability": "Incapacité intellectuelle",
    "LGBTQ2": "LGBTQ2",
}


def split_sheet_label(name):
    if "_" in name:
        en, fr = name.split("_", 1)
        return clean_text(en), clean_text(fr)
    t = clean_text(name)
    return t, DI_GROUP_FR.get(t, t)


def build_gc0075():
    wb = read_xlsx(ROOT / SRC_2024_EE)
    skip_sheets = {"Employee Grps_Gpes d'employés", "EX Table_Tableaux EX", "Orig&Relig_Relig&Origines"}
    full_rows = []
    compact_rows = []

    for sname, rows in wb.items():
        if sname in skip_sheets:
            continue
        grp_en, grp_fr = split_sheet_label(sname)
        # Extract full group label from column D header if present
        for r in rows[:5]:
            if len(r) >= 4 and ("Result for " in r[3] or "Résultats pour " in r[3]):
                parts = r[3].split("/")
                if len(parts) == 2:
                    e_lbl = clean_text(re.sub(r"^Result for\s+", "", parts[0], flags=re.I))
                    f_lbl = clean_text(re.sub(r"^Résultats pour\s+", "", parts[1], flags=re.I))
                    if e_lbl:
                        grp_en = e_lbl
                    if f_lbl:
                        grp_fr = f_lbl
                break
        theme_en = ""
        theme_fr = ""
        for r in rows:
            if not r:
                continue
            c0 = clean_text(r[0]) if len(r) > 0 else ""
            c1 = clean_text(r[1]) if len(r) > 1 else ""
            c2 = clean_text(r[2]) if len(r) > 2 else ""
            if re.match(r"^Q\d+[a-z]?$", c0):
                grp_val = parse_num(r[3] if len(r) > 3 else None)
                oth_val = parse_num(r[4] if len(r) > 4 else None)
                # QA-08: retain the archival GC-0075 literal; its Black Q87
                # respondent count is unavailable. Do not use it in this presentation.
                if sname == "Black_Noir" and grp_en == "Black" and c0 == "Q87":
                    grp_val = None
                # Guard against Excel formula bug evaluating blank - other = -other
                gap_val = round(grp_val - oth_val, 1) if (grp_val is not None and oth_val is not None) else None
                if gap_val is not None and gap_val == int(gap_val):
                    gap_val = int(gap_val)
                full_rows.append([
                    "2024", grp_en, grp_fr, theme_en, theme_fr, c0, c1, c2,
                    grp_val, oth_val, gap_val, "GC-0075",
                ])
                if c0 in KEY_Q_2024:
                    q_en = f"{c0}: {c1}"
                    q_fr = f"{c0} : {c2 or c1}"
                    compact_rows.append([
                        [grp_en, grp_fr],
                        [q_en, q_fr],
                        grp_val,
                        oth_val,
                        gap_val,
                    ])
            elif c0 and not c1 and len(r) <= 4 and c0.isupper():
                theme_en = c0.title()
                theme_fr = c2.title() if c2 else theme_en

    # EX Table sheet (EX-01 to EX-05)
    ex_full = []
    ex_compact = []
    ex_rows = wb.get("EX Table_Tableaux EX", [])
    for r in ex_rows[2:]:
        if len(r) < 12:
            continue
        ind_en = clean_text(r[0])
        ind_fr = clean_text(r[1])
        qcode = clean_text(r[4])
        if not qcode.startswith("Q"):
            continue
        t_en = clean_text(r[5])
        t_fr = clean_text(r[6])
        vals = [parse_num(r[i]) for i in range(7, 12)]
        ex_full.append(["2024", ind_en, ind_fr, qcode, t_en, t_fr] + vals + ["GC-0075"])
        qnorm = re.sub(r"^Q0(\d)$", r"Q\1", qcode)
        if qnorm in KEY_Q_2024 or qcode in {"Q89", "Q90"}:
            ex_compact.append([
                [ind_en, ind_fr],
                [f"{qcode}: {t_en}", f"{qcode} : {t_fr}"],
                vals[0], vals[1], vals[2], vals[3], vals[4],
            ])

    return full_rows, compact_rows, ex_full, ex_compact


def build_di_2019_2020():
    full_rows = []
    compact_rows = []
    for year, rel in [("2019", SRC_2019_DI), ("2020", SRC_2020_DI)]:
        reg_id = "GC-0040" if year == "2019" else "GC-0051"
        wb = read_xlsx(ROOT / rel)
        for sname, rows in wb.items():
            if sname.strip().lower() == "notes":
                continue
            grp_en = clean_text(sname)
            grp_fr = DI_GROUP_FR.get(grp_en, grp_en)
            theme_en, theme_fr = "", ""
            for r in rows:
                if not r:
                    continue
                c0 = clean_text(r[0]) if len(r) > 0 else ""
                c1 = clean_text(r[1]) if len(r) > 1 else ""
                if c0.startswith("Question "):
                    # 2019 layout: C=Group, D=Gap vs other? Let's inspect cols carefully:
                    # 2020 layout: C=2020 group, D=2019 group, E=YoY gap, G=2020 group, H=2020 other, I=gap
                    if year == "2020" and len(r) >= 9:
                        gval = parse_num(r[6], scale_100=True)
                        oval = parse_num(r[7], scale_100=True)
                    else:
                        gval = parse_num(r[2] if len(r) > 2 else None, scale_100=True)
                        # In 2019 sheet, col D is gap (group - other) if col H absent
                        raw_gap = parse_num(r[3] if len(r) > 3 else None, scale_100=True)
                        oval = round(gval - raw_gap, 1) if (gval is not None and raw_gap is not None) else None
                    if gval is not None and gval == int(gval):
                        gval = int(gval)
                    if oval is not None and oval == int(oval):
                        oval = int(oval)
                    gap = round(gval - oval, 1) if (gval is not None and oval is not None) else None
                    if gap is not None and gap == int(gap):
                        gap = int(gap)
                    full_rows.append([
                        year, grp_en, grp_fr, theme_en, theme_fr, c0, c1,
                        gval, oval, gap, reg_id,
                    ])
                    q_lo = c0.lower()
                    if any(w in q_lo for w in ("harass", "discrim", "respect", "promot", "valued", "satisfaction", "stress", "mental", "accommod", "career", "diversity", "senior management", "recommend")):
                        compact_rows.append([
                            year,
                            [grp_en, grp_fr],
                            [c0[:110], (c1 or c0)[:110]],
                            gval,
                            oval,
                            gap,
                        ])
                elif c0 and c1 and not c0.startswith("20") and c0 != "Question":
                    theme_en, theme_fr = c0, c1
    return full_rows, compact_rows


def build_hrinfo():
    full_rows = []
    fps_rows = []
    org_rows = []
    # Keep concise executive vs middle manager vs non-executive codes for org-level table
    org_codes = {"2155", "2156", "2157"}
    org_q_compact = {"Q12", "Q45", "Q51", "Q58", "Q65", "Q86", "Q87"}

    raw = gzip.open(ROOT / SRC_HRINFO, "rb").read().decode("cp1252")
    reader = csv.DictReader(io.StringIO(raw))
    for r in reader:
        if r.get("LEVEL2ID") != "0" or r.get("SURVEYR") != "2024":
            continue
        q = clean_text(r.get("QUESTION"))
        if q not in HRINFO_KEY_Q:
            continue
        lvl1 = clean_text(r.get("LEVEL1ID"))
        dept_en = clean_text(r.get("DEPT_E"))
        dept_fr = clean_text(r.get("DEPT_F"))
        if lvl1 == "00":
            dept_en = "Federal Public Service"
            dept_fr = "Fonction publique fédérale"
        dcode = clean_text(r.get("DEMCODE"))
        desc_en = clean_text(r.get("DESCRIP_E"))
        desc_fr = clean_text(r.get("DESCRIP_F"))
        # Shorten overly verbose executive list in label while preserving clarity
        if desc_en.startswith("Executives (Broad)"):
            desc_en = "Executives (broad group)"
            desc_fr = "Cadres supérieurs (groupe large)"
        elif desc_en.startswith("Executives = (DE"):
            desc_en = "Executives (EX and equivalent)"
            desc_fr = "Cadres supérieurs (EX et équivalents)"
        elif desc_en.startswith("Executives  = EX") or desc_en.startswith("Executives = EX"):
            desc_en = "Executives (EX only)"
            desc_fr = "Cadres supérieurs (EX seulement)"
        elif desc_en.startswith("Non-Executive ="):
            desc_en = "Non-executives"
            desc_fr = "Non-cadres supérieurs"

        t_en = clean_text(r.get("TITLE_E"))
        t_fr = clean_text(r.get("TITLE_F"))
        # Use POSITIVE for positive-framed items, AGREE/ANSWER1 for harassment/discrimination/accommodation Yes
        pos = parse_num(r.get("POSITIVE"))
        neg = parse_num(r.get("NEGATIVE"))
        ans1 = parse_num(r.get("ANSWER1"))
        ansc = parse_num(r.get("ANSCOUNT"))
        val = ans1 if q in {"Q58", "Q65", "Q84", "Q86"} else (pos if pos is not None else ans1)

        full_rows.append([
            "2024", lvl1, dept_en, dept_fr, dcode, desc_en, desc_fr, q, t_en, t_fr,
            val, neg, ansc, "GC-0080",
        ])
        if lvl1 == "00":
            fps_rows.append([
                [desc_en, desc_fr],
                [f"{q}: {t_en}", f"{q} : {t_fr}"],
                val,
                ansc,
            ])
        elif dcode in org_codes and q in org_q_compact:
            org_rows.append([
                [dept_en, dept_fr],
                [desc_en, desc_fr],
                [f"{q}: {t_en}", f"{q} : {t_fr}"],
                val,
                ansc,
            ])

    return full_rows, fps_rows, org_rows


def build_pses_trends():
    data = json.loads((ROOT / SRC_TREND).read_text(encoding="utf-8"))
    qs = data["questions"]
    # Build FR org name lookup from department-pages.json
    dp = json.loads((ROOT / "assets/department-pages.json").read_text(encoding="utf-8"))
    fr_map = {clean_text(o["en"]): clean_text(o.get("fr") or o["en"]) for o in dp.get("organizations", [])}
    fr_map["Public Service"] = "Fonction publique"
    fr_map["Federal Public Service"] = "Fonction publique fédérale"

    full_rows = []
    compact_rows = []
    compact_qs = {"Q12", "Q24", "Q45", "Q47", "Q51", "Q52", "Q58", "Q65", "Q77", "Q81", "Q86", "Q87"}

    for org_en, qmap in sorted(data["organizations"].items()):
        org_en_c = clean_text(org_en)
        org_fr_c = fr_map.get(org_en_c, org_en_c)
        for qcode, ymap in sorted(qmap.items()):
            q_en = clean_text(qs[qcode]["en"])
            q_fr = clean_text(qs[qcode]["fr"])
            v19 = ymap.get("2019", [None, None])[0]
            v20 = ymap.get("2020", [None, None])[0]
            v22 = ymap.get("2022", [None, None])[0]
            v24 = ymap.get("2024", [None, None])[0]
            n24 = ymap.get("2024", [None, None])[1]
            chg = round(v24 - v19, 1) if (v24 is not None and v19 is not None) else None
            if chg is not None and chg == int(chg):
                chg = int(chg)
            full_rows.append([
                org_en_c, org_fr_c, qcode, q_en, q_fr, v19, v20, v22, v24, chg, n24,
            ])
            if qcode in compact_qs:
                compact_rows.append([
                    [org_en_c, org_fr_c],
                    [f"{qcode}: {q_en}", f"{qcode} : {q_fr}"],
                    v19, v20, v22, v24, chg, n24,
                ])
    return full_rows, compact_rows


def main():
    check_only = "--check" in sys.argv
    ee_full, ee_compact, ex_full, ex_compact = build_gc0075()
    di_full, di_compact = build_di_2019_2020()
    hr_full, hr_fps, hr_orgs = build_hrinfo()
    tr_full, tr_compact = build_pses_trends()

    csv_specs = [
        (
            "pses-2024-ee-intersectional-and-subgroups.csv",
            ["survey_year", "group_en", "group_fr", "theme_en", "theme_fr", "question", "question_en", "question_fr", "group_pct", "all_other_pct", "gap_pp", "register_id"],
            ee_full,
        ),
        (
            "pses-2024-executive-levels-ex01-to-ex05.csv",
            ["survey_year", "indicator_en", "indicator_fr", "question", "question_en", "question_fr", "ex01_pct", "ex02_pct", "ex03_pct", "ex04_pct", "ex05_pct", "register_id"],
            ex_full,
        ),
        (
            "pses-2019-2020-diversity-inclusion-subgroups.csv",
            ["survey_year", "group_en", "group_fr", "theme_en", "theme_fr", "question_en", "question_fr", "group_pct", "other_employees_pct", "gap_pp", "register_id"],
            di_full,
        ),
        (
            "pses-2024-hrinfo-org-size-mandate-exec.csv",
            ["survey_year", "level1_id", "organization_en", "organization_fr", "demcode", "category_en", "category_fr", "question", "question_en", "question_fr", "result_pct", "negative_pct", "response_count", "register_id"],
            hr_full,
        ),
        (
            "pses-2019-2024-departmental-trends.csv",
            ["organization_en", "organization_fr", "question", "question_en", "question_fr", "y2019_pct", "y2020_pct", "y2022_pct", "y2024_pct", "change_2019_2024_pp", "y2024_responses"],
            tr_full,
        ),
    ]

    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    summary = {
        "wave": "wave2",
        "generated": "2026-12-07",
        "views": {
            "pses2024_ee_intersectional": {
                "titleEn": "PSES 2024: Intersectional, equity-subgroup, religion, disability-type and 2SLGBTQIA+ results",
                "titleFr": "SAFF 2024 : résultats intersectionnels et par sous-groupe d'équité, religion, handicap et 2ELGBTQIA+",
                "subtitleEn": "68 Treasury Board employment equity and intersectional tables comparing each group against all other federal respondents.",
                "subtitleFr": "68 tableaux du SCT sur l'équité en emploi et l'intersectionnalité comparant chaque groupe aux autres répondants fédéraux.",
                "sourceIds": ["GC-0075"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024.html",
                "sourceLabelEn": "Treasury Board of Canada Secretariat: 2024 PSES Employment Equity Results Tables",
                "sourceLabelFr": "Secrétariat du Conseil du Trésor du Canada : Tableaux des résultats d'équité en emploi du SAFF 2024",
                "csvPath": "data/wave2-pses-2026-12/pses-2024-ee-intersectional-and-subgroups.csv",
                "noteEn": "Published affirmative percentages. Suppressed cells remain blank and gap formulas are cleared whenever a group cell is suppressed. For Black respondents on Q87, the workbook does not give a respondent count. This view does not show the Black result or the difference. It keeps the workbook’s 76% for all other employees. The employment equity data extract reports a separate comparison.",
                "noteFr": "Pourcentages affirmatifs publiés. Les cellules supprimées restent vides et les écarts ne sont jamais calculés à partir de cellules supprimées. À la Q87, le classeur ne donne pas le nombre de répondants noirs. Ce tableau ne présente ni leur résultat ni l’écart. Il conserve le résultat de 76 % publié pour tous les autres employés. L’extrait de données sur l’équité en emploi présente une comparaison distincte.",
                "readerHold": {'group': 'Black', 'question': 'Q87', 'columns': [2, 4], 'en': 'Result not shown', 'fr': 'Résultat non affiché'},
                "filterCol": 1,
                "filterLabelEn": "PSES 2024 question",
                "filterLabelFr": "Question du SAFF 2024",
                "filterAllowAll": False,
                "labelCol": 0,
                "barCol": 2,
                "barMax": 100,
                "cols": [
                    {"en": "Employee group", "fr": "Groupe d'employés", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "Group (%)", "fr": "Groupe (%)", "type": "pct"},
                    {"en": "All others (%)", "fr": "Autres (%)", "type": "pct"},
                    {"en": "Gap (pp)", "fr": "Écart (pt)", "type": "pp"},
                ],
                "rows": ee_compact,
            },
            "pses2024_ex_levels": {
                "titleEn": "PSES 2024: Workplace experience across executive levels (EX-01 to EX-05)",
                "titleFr": "SAFF 2024 : expérience en milieu de travail selon le niveau de cadre supérieur (EX-01 à EX-05)",
                "subtitleEn": "Published federal-wide executive survey scores by EX level across engagement, anti-racism, harassment, discrimination and pay issues.",
                "subtitleFr": "Résultats fédéraux publiés par niveau EX sur la mobilisation, la lutte contre le racisme, le harcèlement, la discrimination et la paye.",
                "sourceIds": ["GC-0075"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024.html",
                "sourceLabelEn": "TBS 2024 PSES Executive Level Table",
                "sourceLabelFr": "Tableau par niveau EX du SAFF 2024 du SCT",
                "csvPath": "data/wave2-pses-2026-12/pses-2024-executive-levels-ex01-to-ex05.csv",
                "noteEn": "Cells marked X in the TBS workbook are preserved as suppressed / unpublished.",
                "noteFr": "Les cellules marquées X dans le classeur du SCT sont conservées comme supprimées / non publiées.",
                "filterCol": 0,
                "filterLabelEn": "Theme / indicator",
                "filterLabelFr": "Thème / indicateur",
                "labelCol": 1,
                "barCol": 2,
                "barMax": 100,
                "cols": [
                    {"en": "Indicator", "fr": "Indicateur", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "EX-01", "fr": "EX-01", "type": "pct"},
                    {"en": "EX-02", "fr": "EX-02", "type": "pct"},
                    {"en": "EX-03", "fr": "EX-03", "type": "pct"},
                    {"en": "EX-04", "fr": "EX-04", "type": "pct"},
                    {"en": "EX-05", "fr": "EX-05", "type": "pct"},
                ],
                "rows": ex_compact,
            },
            "pses_2019_2020_di": {
                "titleEn": "PSES 2019 and 2020: Diversity and inclusion subgroup baselines (including Filipino, Black and disability types)",
                "titleFr": "SAFF 2019 et 2020 : repères par sous-groupe de diversité et d'inclusion (incluant Philippins, Noirs et types de handicap)",
                "subtitleEn": "Published 2019 and 2020 TBS diversity tables including standalone Filipino, Chinese, South Asian, Black, First Nations, Métis, Inuit and LGBTQ2 cuts.",
                "subtitleFr": "Tableaux publiés de 2019 et 2020 du SCT incluant des ventilations distinctes pour les Philippins, Chinois, Asiatiques du Sud, Noirs, Premières Nations, Métis, Inuit et LGBTQ2.",
                "sourceIds": ["GC-0040", "GC-0051"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2020.html",
                "sourceLabelEn": "TBS 2019 and 2020 PSES Diversity and Inclusion Tables",
                "sourceLabelFr": "Tableaux sur la diversité et l'inclusion des SAFF 2019 et 2020 du SCT",
                "csvPath": "data/wave2-pses-2026-12/pses-2019-2020-diversity-inclusion-subgroups.csv",
                "noteEn": "Percentages reflect published affirmative responses; 2019 and 2020 question numbering differs from 2024.",
                "noteFr": "Les pourcentages reflètent les réponses affirmatives publiées; la numérotation des questions de 2019 et 2020 diffère de 2024.",
                "filterCol": 0,
                "filterLabelEn": "Survey year",
                "filterLabelFr": "Année du sondage",
                "filterDefault": "2020",
                "filter2Col": 1,
                "filter2LabelEn": "Subgroup",
                "filter2LabelFr": "Sous-groupe",
                "labelCol": 2,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Year", "fr": "Année", "type": "year"},
                    {"en": "Subgroup", "fr": "Sous-groupe", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "Group (%)", "fr": "Groupe (%)", "type": "pct"},
                    {"en": "Other employees (%)", "fr": "Autres employés (%)", "type": "pct"},
                    {"en": "Gap (pp)", "fr": "Écart (pt)", "type": "pp"},
                ],
                "rows": di_compact,
            },
            "pses2024_hrinfo_fps": {
                "titleEn": "PSES 2024: Workplace results by executive status, organization size, mandate and core vs separate agency",
                "titleFr": "SAFF 2024 : résultats selon le statut de cadre, la taille de l'organisme, le mandat et l'administration centrale ou distincte",
                "subtitleEn": "Federal Public Service HRINFO structural cuts comparing executives, middle managers, non-executives, small vs large organizations, and separate agencies.",
                "subtitleFr": "Ventilations structurelles HRINFO comparant cadres supérieurs, gestionnaires intermédiaires, employés, taille d'organisme et organismes distincts.",
                "sourceIds": ["GC-0080"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/a534300a-61e0-44f2-a309-d7441c137345",
                "sourceLabelEn": "TBS Open Data: 2024 PSES HRINFO dataset",
                "sourceLabelFr": "Données ouvertes du SCT : jeu de données HRINFO du SAFF 2024",
                "csvPath": "data/wave2-pses-2026-12/pses-2024-hrinfo-org-size-mandate-exec.csv",
                "noteEn": "For Q58 (harassment), Q65 (discrimination), Q84 (accommodation requested) and Q86 (measures implemented), values show the published Yes percentage.",
                "noteFr": "Pour Q58 (harcèlement), Q65 (discrimination), Q84 (demande d'adaptation) et Q86 (mesures mises en œuvre), les valeurs indiquent le pourcentage Oui publié.",
                "filterCol": 1,
                "filterLabelEn": "PSES 2024 question",
                "filterLabelFr": "Question du SAFF 2024",
                "filterAllowAll": False,
                "labelCol": 0,
                "barCol": 2,
                "barMax": 100,
                "cols": [
                    {"en": "Structural category", "fr": "Catégorie structurelle", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "Result (%)", "fr": "Résultat (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                ],
                "rows": hr_fps,
            },
            "pses2024_hrinfo_orgs": {
                "titleEn": "PSES 2024: Organization-level results for executives, middle managers and non-executives",
                "titleFr": "SAFF 2024 : résultats ministériels pour les cadres supérieurs, gestionnaires intermédiaires et non-cadres",
                "subtitleEn": "Departmental HRINFO breakdowns across 70 organizations showing how executives, middle managers and employees experience workplace equity and inclusion.",
                "subtitleFr": "Ventilations ministérielles HRINFO pour 70 organismes comparant cadres supérieurs, gestionnaires intermédiaires et employés.",
                "sourceIds": ["GC-0080"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/a534300a-61e0-44f2-a309-d7441c137345",
                "sourceLabelEn": "TBS Open Data: 2024 PSES HRINFO dataset",
                "sourceLabelFr": "Données ouvertes du SCT : jeu de données HRINFO du SAFF 2024",
                "csvPath": "data/wave2-pses-2026-12/pses-2024-hrinfo-org-size-mandate-exec.csv",
                "noteEn": "Suppressed executive cells in smaller organizations remain blank rather than estimated.",
                "noteFr": "Les cellules supprimées pour les cadres dans les petits organismes restent vides sans estimation.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filter2Col": 2,
                "filter2LabelEn": "PSES 2024 question",
                "filter2LabelFr": "Question du SAFF 2024",
                "labelCol": 1,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Role group", "fr": "Catégorie de poste", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "Result (%)", "fr": "Résultat (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                ],
                "rows": hr_orgs,
            },
            "pses_2019_2024_trends": {
                "titleEn": "PSES 2019 to 2024: Departmental four-cycle trends across key equity and workplace questions",
                "titleFr": "SAFF 2019 à 2024 : tendances ministérielles sur quatre cycles pour les questions clés d'équité et de milieu de travail",
                "subtitleEn": "Published 2019, 2020, 2022 and 2024 results across 70 federal organizations (cross-placed from departmental evidence trends).",
                "subtitleFr": "Résultats publiés de 2019, 2020, 2022 et 2024 pour 70 organismes fédéraux (placés sur les pages transversales et ministérielles).",
                "sourceIds": ["GC-0064"],
                "sourceUrl": "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-1-sous-ensemble-1.csv",
                "sourceLabelEn": "TBS 2024 PSES Subset 1 (2019 to 2024 historical series)",
                "sourceLabelFr": "Sous-ensemble 1 du SAFF 2024 du SCT (série historique 2019 à 2024)",
                "csvPath": "data/wave2-pses-2026-12/pses-2019-2024-departmental-trends.csv",
                "noteEn": "Questions added in 2022 or 2024 show blank cells for earlier cycles where the question was not asked.",
                "noteFr": "Les questions ajoutées en 2022 ou 2024 affichent des cellules vides pour les cycles antérieurs.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filterDefault": "Public Service",
                "labelCol": 1,
                "barCol": 5,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "2019 (%)", "fr": "2019 (%)", "type": "pct"},
                    {"en": "2020 (%)", "fr": "2020 (%)", "type": "pct"},
                    {"en": "2022 (%)", "fr": "2022 (%)", "type": "pct"},
                    {"en": "2024 (%)", "fr": "2024 (%)", "type": "pct"},
                    {"en": "2019-2024 (pp)", "fr": "2019-2024 (pt)", "type": "pp"},
                    {"en": "2024 n", "fr": "n 2024", "type": "num"},
                ],
                "rows": tr_compact,
            },
        },
    }

    write_checked(
        OUT_DIR / "wave2-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(
        f"Wave 2 OK: ee={len(ee_full)} rows, ex={len(ex_full)}, di19-20={len(di_full)}, "
        f"hrinfo={len(hr_full)}, trends={len(tr_full)}"
    )


if __name__ == "__main__":
    main()
