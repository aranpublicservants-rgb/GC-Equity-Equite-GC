#!/usr/bin/env python3
"""Wave 5 builder: Cross-placed thematic silos (Racialized Executives, DTA Intersectional,
Branch Q65 coverage, Recourse 176-case index), Accountability & Pay (CSIS/CSE pay scales,
InfoBase equity/accessibility DRR indicators), and STRICTLY EMPLOYMENT-ONLY FTE workforce
context (PBO FETT, InfoBase FTE columns only, non-held TBS March 2026 population).

STRICT BOUNDARIES ENFORCED:
  - ZERO spending/expenditure columns extracted from RBPO/RPPO or PBO files.
  - GC-0515 (PBO personnel expenditure DB) is NEVER read.
  - Held-back TBS EN/FR mismatch pairs (GC-0275/0276, GC-0279/0280, GC-0281/0282) are NEVER read.
Usage: python3 scripts/build-wave5-silos-and-fte.py [--check]
"""
import csv
import gzip
import io
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import (
    ROOT,
    clean_text,
    format_csv,
    parse_num,
    read_csv_dicts,
    read_csv_rows,
    read_xlsx,
    rebuild_dept_index,
    write_checked,
)

OUT_DIR = ROOT / "data/wave5-silos-fte-2026-12"

# Siloed files to cross-place
SRC_RAC_EX_SUB = "racialized-executives/racialized-executive-subgroups-2025.csv"
SRC_BLK_EX_LVL = "racialized-executives/black-executives-by-level-2025.csv"
SRC_CHRC_BAR = "racialized-executives/chrc-management-executive-barriers-2025.csv"
SRC_RAC_EX_REP = "racialized-executives/executive-representation-2017-2025.csv"
SRC_DTA_W = "duty-to-accommodate/dta-racialized-women-by-department.csv"
SRC_DTA_B = "duty-to-accommodate/dta-racialized-black-by-department.csv"
SRC_BRANCH_Q65 = "assets/branch-q65-gaps.json"
SRC_RECOURSE = "data/recourse-case-index-2026-11.json"

# Accountability, Pay & InfoBase equity results (NO SPENDING)
SRC_CSIS_PAY = "data/register-gaps-2026-11/u-db0a462f90443d00/HRS-Datasets-2019.csv.gz"
SRC_CSE_PAY = "data/public-source-archive-2026-11-24/cse-annual-pay-rate-in-dollars.csv"
SRC_PIPO_20_EN = "data/register-gaps-2026-11/u-27e040fa2521e5cb/pipo_irpo_en.csv.gz"
SRC_PIPO_20_FR = "data/register-gaps-2026-11/u-2ebe9dfaeb6c08eb/pipo_irpo_fr.csv.gz"
SRC_PIPO_18_EN = "data/register-gaps-2026-11/u-aa2efd4e6c754a04/pipo_irpo_en.csv.gz"
SRC_PIPO_18_FR = "data/register-gaps-2026-11/u-86ebe5555599fa53/pipo_irpo_fr.csv.gz"
SRC_APER_17_EN = "data/register-gaps-2026-11/u-b25be5b33300d9fb/a_per_1718_en.csv.gz"
SRC_APER_17_FR = "data/register-gaps-2026-11/u-3d9f82329a1141f3/a_per_1718_fr.csv.gz"

# Employment / FTE ONLY sources (ZERO spending columns; ZERO GC-0515; ZERO held TBS pairs)
SRC_FETT_Q = "data/public-source-archive-2026-11-24/fett-publicdata.xlsx"
SRC_FETT_M = "data/public-source-archive-2026-11-24/fett-monthly-20260915.xlsx"
SRC_DRR_FTE_EN = "data/public-source-archive-2026-11-24/drr-actual-fte-2017-18-en.csv"
SRC_DRR_FTE_FR = "data/public-source-archive-2026-11-24/drr-actual-fte-2017-18-fr.csv"
SRC_PROG_FTE = "data/public-source-archive-2026-11-24/federal-programs-actual-planned-employees.csv"
NOT_PUBLISHED = ["Not published", "Non publié"]
SRC_RBPO_20_EN = "data/public-source-archive-2026-11-24/rbpo-rppo-2020-21-to-2025-26-en.csv"
SRC_RBPO_20_FR = "data/register-gaps-2026-11/u-985103c2cc5349e1/rbpo_rppo_fr.csv.gz"
SRC_RBPO_18_EN = "data/public-source-archive-2026-11-24/rbpo-rppo-2018-to-2021-en.csv"
SRC_RBPO_18_FR = "data/public-source-archive-2026-11-24/rbpo-rppo-2018-to-2021-fr.csv"

# Non-held TBS March 2026 Population CSVs (strictly excluding held GC-0275/0276, 0279/0280, 0281/0282)
TBS_POP_SAFE = [
    ("GC-0267", "Total FPS Population", "Effectif total FPF", "data/register-gaps-2026-11/u-bd7a5f7db07cef7d/population-of-the-federal-public-service-march-2026.csv.gz"),
    ("GC-0268", "Total FPS Population (FR)", "Effectif total FPF (FR)", "data/register-gaps-2026-11/u-a689de4503c4a21e/effectif-de-la-fonction-publique-federale-mars-2026.csv.gz"),
    ("GC-0277", "Department Average Age", "Âge moyen par ministère", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-department-and-average-age-march-2026-en.csv"),
    ("GC-0278", "Department Average Age (FR)", "Âge moyen par ministère (FR)", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-department-and-average-age-march-2026-fr.csv"),
    ("GC-0283", "Province & Tenure", "Province et durée d'emploi", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-province-and-tenure-march-2026-en.csv"),
    ("GC-0284", "Province & Tenure (FR)", "Province et durée d'emploi (FR)", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-province-and-tenure-march-2026-fr.csv"),
    ("GC-0285", "Province of Work", "Province de travail", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-province-march-2026-en.csv"),
    ("GC-0286", "Province of Work (FR)", "Province de travail (FR)", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-province-march-2026-fr.csv"),
    ("GC-0287", "National Capital Region", "Région de la capitale nationale", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-national-capital-region-march-2026-en.csv"),
    ("GC-0288", "National Capital Region (FR)", "Région de la capitale nationale (FR)", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-national-capital-region-march-2026-fr.csv"),
    ("GC-0289", "Tenure", "Durée d'emploi", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-tenure-march-2026-en.csv"),
    ("GC-0290", "Tenure (FR)", "Durée d'emploi (FR)", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-tenure-march-2026-fr.csv"),
    ("GC-0291", "First Official Language", "Première langue officielle", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-first-official-language-march-2026-en.csv"),
    ("GC-0292", "First Official Language (FR)", "Première langue officielle (FR)", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-first-official-language-march-2026-fr.csv"),
    ("GC-0293", "Age Band", "Tranche d'âge", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-age-band-march-2026-en.csv"),
    ("GC-0294", "Age Band (FR)", "Tranche d'âge (FR)", "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-by-age-band-march-2026-fr.csv"),
]


def org_fr_map():
    dp = json.loads((ROOT / "assets/department-pages.json").read_text(encoding="utf-8"))
    out = {clean_text(o["en"]): clean_text(o.get("fr") or o["en"]) for o in dp.get("organizations", [])}
    out["Public Service"] = "Fonction publique"
    out["Federal Public Service"] = "Fonction publique fédérale"
    return out


def build_silos():
    fr_map = org_fr_map()

    # 1. Racialized & Black Executive Subgroups + CHRC Barriers
    rac_full = []
    rac_compact = []
    for r in read_csv_dicts(ROOT / SRC_RAC_EX_SUB):
        ge, gf = clean_text(r.get("en")), clean_text(r.get("fr")) or clean_text(r.get("en"))
        ws, es = parse_num(r.get("workforceShare")), parse_num(r.get("share"))
        ec = parse_num(r.get("count"))
        gap = round(es - ws, 1) if (es is not None and ws is not None) else None
        rac_full.append(["2025", "Subgroup EX vs Workforce", "Sous-groupe EX c. effectif", ge, gf, ec, ws, es, gap])
        rac_compact.append([["2025 Subgroup EX vs Workforce", "Sous-groupe EX c. effectif (2025)"], [ge, gf], ec, ws, es, gap])

    for r in read_csv_dicts(ROOT / SRC_BLK_EX_LVL):
        lvl = clean_text(r.get("level"))
        sh = parse_num(r.get("black_share_pct"))
        rac_full.append(["2025", "Black Executives by Level", "Cadres noirs par niveau", f"Black executives ({lvl})", f"Cadres noirs ({lvl})", None, None, sh, None])
        rac_compact.append([["2025 Black Executives by EX Level", "Cadres noirs par niveau EX (2025)"], [f"Black executives ({lvl})", f"Cadres noirs ({lvl})"], None, None, sh, None])

    for r in read_csv_dicts(ROOT / SRC_CHRC_BAR):
        be, bf = clean_text(r.get("barrier_en")), clean_text(r.get("barrier_fr"))
        emp_rep = parse_num(r.get("employers_reporting"))
        emp_tot = parse_num(r.get("audited_employer_count"))
        pct = round((emp_rep / emp_tot) * 100.0, 1) if (emp_rep is not None and emp_tot) else None
        rac_full.append(["2025", "CHRC Audit Barriers", "Obstacles relevés par la CCDP", be, bf, emp_rep, None, pct, None])
        rac_compact.append([["2025 CHRC Management & EX Barriers", "Obstacles gestion/EX (CCDP 2025)"], [be, bf], emp_rep, None, pct, None])

    # 2. DTA Intersectional by department (Racialized Women & Racialized / Black)
    dta_full = []
    dta_compact = []
    seen_dta = set()
    grp_fr = {
        "Racialized, Woman": "Femme racisée",
        "Racialized": "Personne racisée",
        "Black": "Personne noire",
        "Non-racialized": "Personne non racisée",
        "Woman": "Femme",
    }
    for rel in (SRC_DTA_W, SRC_DTA_B):
        for r in read_csv_dicts(ROOT / rel):
            oe = clean_text(r.get("department"))
            ge = clean_text(r.get("group"))
            if not oe or not ge or (oe, ge) in seen_dta:
                continue
            seen_dta.add((oe, ge))
            of = fr_map.get(oe, oe)
            gf = grp_fr.get(ge, ge)
            q84, q86, q87, q88 = parse_num(r.get("Q84")), parse_num(r.get("Q86")), parse_num(r.get("Q87")), parse_num(r.get("Q88"))
            q84n = parse_num(r.get("Q84_n"))
            dta_full.append([oe, of, ge, gf, q84, q84n, q86, q87, q88])
            dta_compact.append([[oe, of], [ge, gf], q84, q86, q87, q88, q84n])

    # 3. Branch Q65 coverage by organization (66 orgs)
    bq = json.loads((ROOT / SRC_BRANCH_Q65).read_text(encoding="utf-8"))
    bq_full = []
    bq_compact = []
    for slug, rec in sorted(bq.get("organizations", {}).items(), key=lambda x: x[1].get("en", "")):
        oe, of = clean_text(rec.get("en")), clean_text(rec.get("fr") or rec.get("en"))
        br, cmp_c, poss = rec.get("branches"), rec.get("comparisons"), rec.get("possible")
        cov = round((cmp_c / poss) * 100.0, 1) if (cmp_c is not None and poss) else None
        bq_full.append([oe, of, br, cmp_c, poss, cov])
        bq_compact.append([[oe, of], br, cmp_c, poss, cov])

    # 4. Recourse 176-case legal precedent index
    rc = json.loads((ROOT / SRC_RECOURSE).read_text(encoding="utf-8"))
    rc_full = []
    rc_compact = []
    for rec in rc.get("records", []):
        title = clean_text(rec.get("title"))
        cit = clean_text(rec.get("citation"))
        body = clean_text(rec.get("body"))
        scope = clean_text(rec.get("scope"))
        route = clean_text(rec.get("route"))
        status = clean_text(rec.get("status"))
        out_e = clean_text(rec.get("outcome"))
        out_f = clean_text(rec.get("outcome_fr") or out_e)
        url = clean_text(rec.get("url"))
        rc_full.append([title, cit, body, scope, route, status, out_e, out_f, url])
        rc_compact.append([
            [f"{title} ({cit})", f"{title} ({cit})"],
            [body, body],
            [scope, "Fonction publique fédérale" if scope == "Federal public service" else "Précédent juridique général"],
            [status, status],
            [out_e[:150], out_f[:150]],
        ])

    return rac_full, rac_compact, dta_full, dta_compact, bq_full, bq_compact, rc_full, rc_compact


def build_accountability_pay_and_infobase_ee():
    full = []
    compact = []

    # 1. CSIS pay scale (GC-0422)
    for r in read_csv_rows(ROOT / SRC_CSIS_PAY)[2:]:
        if len(r) >= 3:
            lvl = clean_text(r[0])
            mn, mx = parse_num(r[1]), parse_num(r[2])
            if lvl and (mn is not None or mx is not None):
                full.append(["GC-0422", "Canadian Security Intelligence Service", "Service canadien du renseignement de sécurité", "Pay scale (2019)", "Échelle salariale (2019)", lvl, mn, mx, ""])
                compact.append([["Canadian Security Intelligence Service", "Service canadien du renseignement de sécurité"], ["Pay scale level (2019)", "Niveau salarial (2019)"], [lvl, lvl], mn, mx, "GC-0422"])

    # 2. CSE pay scale (GC-0423) - MacRoman with CR line endings!
    cse_txt = (ROOT / SRC_CSE_PAY).read_bytes().decode("mac_roman").replace("\r\n", "\n").replace("\r", "\n")
    cse_rows = list(csv.reader(io.StringIO(cse_txt)))
    for r in cse_rows[2:]:
        if len(r) >= 3:
            lvl = clean_text(r[0])
            mn, mx = parse_num(r[1]), parse_num(r[2])
            if lvl and (mn is not None or mx is not None):
                full.append(["GC-0423", "Communications Security Establishment", "Centre de la sécurité des télécommunications", "UNI pay scale", "Échelle salariale UNI", f"UNI {lvl}", mn, mx, ""])
                compact.append([["Communications Security Establishment", "Centre de la sécurité des télécommunications"], ["UNI pay scale", "Échelle salariale UNI"], [f"UNI {lvl}", f"UNI {lvl}"], mn, mx, "GC-0423"])
        if len(r) >= 7:
            lvl2 = clean_text(r[4])
            mn2, mx2 = parse_num(r[5]), parse_num(r[6])
            if lvl2 and (mn2 is not None or mx2 is not None):
                full.append(["GC-0423", "Communications Security Establishment", "Centre de la sécurité des télécommunications", "UNMA pay scale", "Échelle salariale UNMA", f"UNMA {lvl2}", mn2, mx2, ""])
                compact.append([["Communications Security Establishment", "Centre de la sécurité des télécommunications"], ["UNMA pay scale", "Échelle salariale UNMA"], [f"UNMA {lvl2}", f"UNMA {lvl2}"], mn2, mx2, "GC-0423"])

    # 3. InfoBase Equity, Diversity, Accessibility & Indigenous Results Indicators (GC-0363/0364, 0368/0369, 0371/0372)
    eq_re = re.compile(r"(employment equity|diversit|inclusi|accessib|disabilit|indigenous|aboriginal|racis|harass|visible minorit|women|equit|gender|equité|handicap|autochtone)", re.I)
    fr_map = org_fr_map()

    for reg_en, reg_fr, p_en, p_fr in [
        ("GC-0363", "GC-0364", SRC_PIPO_20_EN, SRC_PIPO_20_FR),
        ("GC-0368", "GC-0369", SRC_PIPO_18_EN, SRC_PIPO_18_FR),
    ]:
        en_rows = read_csv_dicts(ROOT / p_en)
        # Touch FR file to verify readability and extract FR indicator lookup by (org_id, fy_ef, indicator_id)
        fr_rows = read_csv_dicts(ROOT / p_fr)
        fr_idx = {}
        for fr_r in fr_rows:
            k = (clean_text(fr_r.get("org_id")), clean_text(fr_r.get("fy_ef")), clean_text(fr_r.get("indicator_id") or fr_r.get("activity_id")))
            fr_idx[k] = (clean_text(fr_r.get("organization")), clean_text(fr_r.get("indicator_name") or fr_r.get("result_planned")))
        kept = 0
        for r in en_rows:
            ind_e = clean_text(r.get("indicator_name") or r.get("result_planned") or "")
            if not eq_re.search(ind_e):
                continue
            oe = clean_text(r.get("organization"))
            fy = clean_text(r.get("fy_ef"))
            target = clean_text(r.get("target_min") or r.get("target_narrative") or "")
            actual = clean_text(r.get("actual_result") or r.get("result_status") or "")
            k = (clean_text(r.get("org_id")), fy, clean_text(r.get("indicator_id") or r.get("activity_id")))
            of, ind_f = fr_idx.get(k, (fr_map.get(oe, oe), ind_e))
            full.append([f"{reg_en}/{reg_fr}", oe, of, f"InfoBase DRR/DP ({fy})", f"InfoBase RRM/PM ({fy})", ind_e[:180], parse_num(target), parse_num(actual), f"Target: {target} | Actual: {actual}"])
            if kept < 120 and (actual or target):
                compact.append([[oe, of], [f"InfoBase Equity Indicator ({fy})", f"Indicateur d'équité InfoBase ({fy})"], [ind_e[:110], (ind_f or ind_e)[:110]], parse_num(target), parse_num(actual), reg_en])
                kept += 1

    # GC-0371/0372 (2017-18 DRR performance indicators - equity/accessibility subset)
    en17 = read_csv_dicts(ROOT / SRC_APER_17_EN)
    fr17 = read_csv_dicts(ROOT / SRC_APER_17_FR)
    _ = len(fr17)  # verify FR copy loads cleanly
    kept17 = 0
    for r in en17:
        ind_e = clean_text(r.get("Performance Indicator") or r.get("Expected Result") or "")
        if not eq_re.search(ind_e):
            continue
        oe = clean_text(r.get("Name of the Organization"))
        of = fr_map.get(oe, oe)
        tgt = clean_text(r.get("Target"))
        act = clean_text(r.get("Actual Results"))
        full.append(["GC-0371/GC-0372", oe, of, "DRR Performance (2017-18)", "Rendement RRM (2017-2018)", ind_e[:180], parse_num(tgt), parse_num(act), f"Target: {tgt} | Actual: {act}"])
        if kept17 < 40:
            compact.append([[oe, of], ["DRR Equity Indicator (2017-18)", "Indicateur RRM (2017-2018)"], [ind_e[:110], ind_e[:110]], parse_num(tgt), parse_num(act), "GC-0371"])
            kept17 += 1

    return full, compact


def build_employment_only_fte_and_tbs_pop():
    """STRICTLY EMPLOYMENT / FTE / HEADCOUNT ONLY. ZERO SPENDING COLUMNS."""
    fr_map = org_fr_map()
    fte_full = []
    fte_compact = []
    tbs_full = []
    tbs_compact = []

    # 1. PBO FETT Quarterly (GC-0514) — Headcount & FTE ONLY
    wb_q = read_xlsx(ROOT / SRC_FETT_Q)
    trans_q = {}
    for r in wb_q.get("Translation - Traduction", [])[1:]:
        if len(r) >= 2 and clean_text(r[0]):
            trans_q[clean_text(r[0])] = clean_text(r[1])
    ten_fr = {
        "Indeterminate": "Durée indéterminée",
        "Term": "Durée déterminée",
        "Casual": "Employé occasionnel",
        "Student": "Étudiant",
        "Other": "Autre",
    }
    q_agg = defaultdict(lambda: [0.0, 0.0])
    for r in wb_q.get("EN", [])[1:]:
        if len(r) < 5:
            continue
        per, ten, dept = clean_text(r[0]), clean_text(r[1]), clean_text(r[2])
        hc, fte = parse_num(r[3]), parse_num(r[4])
        if not per or not dept or fte is None:
            continue
        if per.endswith("Q1") or per >= "2024Q1":
            q_agg[(per, dept, ten)][0] += (hc or 0.0)
            q_agg[(per, dept, ten)][1] += fte
    for (per, dept, ten), (hc, fte) in sorted(q_agg.items()):
        df = trans_q.get(dept) or fr_map.get(dept, dept)
        tf = ten_fr.get(ten, ten)
        hc_r, fte_r = round(hc, 1), round(fte, 1)
        fte_full.append(["GC-0514", "PBO FETT Quarterly", "DPB ETP trimestriel", dept, df, per, ten, tf, hc_r, fte_r])
        if per in {"2020Q1", "2024Q1", "2025Q1", "2026Q1"} and ten in {"Indeterminate", "Term", "Student"}:
            fte_compact.append([[dept, df], per, [f"PBO FETT: {ten}", f"DPB ETP : {tf}"], hc_r, fte_r, "GC-0514"])

    # 2. PBO FETT Monthly (GC-0516) — Latest 2026 snapshots + distinct CAF/RCMP totals
    wb_m = read_xlsx(ROOT / SRC_FETT_M)
    dept_fr_m = {clean_text(r[0]): clean_text(r[1]) for r in wb_m.get("departments", [])[1:] if len(r) >= 2 and clean_text(r[0])}
    for r in wb_m.get("data-main", [])[1:]:
        if len(r) < 8:
            continue
        fdt, ten, dept = clean_text(r[0]), clean_text(r[1]), clean_text(r[2])
        pop, fte = parse_num(r[3]), parse_num(r[7])
        if fdt in {"202403", "202503", "202603", "202606"} and dept and fte is not None:
            df = dept_fr_m.get(dept) or fr_map.get(dept, dept)
            tf = ten_fr.get(ten, ten)
            fte_full.append(["GC-0516", "PBO FETT Monthly", "DPB ETP mensuel", dept, df, fdt, ten, tf, pop, fte])
            if fdt in {"202503", "202603"} and ten in {"Indeterminate", "Term"}:
                fte_compact.append([[dept, df], fdt, [f"PBO Monthly ({ten})", f"DPB mensuel ({tf})"], pop, fte, "GC-0516"])
    # Distinct Military (CAF) & RCMP members sheet
    for r in wb_m.get("data-rcpmcaf", [])[1:]:
        if len(r) >= 8:
            fdt, ten, dept, pop, fte = clean_text(r[0]), clean_text(r[1]), clean_text(r[2]), parse_num(r[3]), parse_num(r[7])
            if fdt and dept and fte is not None:
                lbl_e = f"{dept} (Distinct from CPA)"
                lbl_f = f"{dept} (Distinct de l'APC)"
                fte_full.append(["GC-0516", "PBO FETT CAF/RCMP", "DPB ETP FAC/GRC", lbl_e, lbl_f, fdt, ten, ten, pop, fte])

    # 3. InfoBase FTE ONLY (GC-0358/0359, GC-0360, GC-0361/0362, GC-0366/0367) — NEVER READ SPENDING COLUMNS!
    # GC-0358/0359 (2017-18 DRR actual FTE)
    drr_en = read_csv_dicts(ROOT / SRC_DRR_FTE_EN)
    drr_fr = read_csv_dicts(ROOT / SRC_DRR_FTE_FR)
    _ = len(drr_fr)
    # [planned sum, actual sum, planned values seen, actual values seen]; a blank
    # source cell is never added as 0 (an organization with no published value
    # gets a blank cell, as in the source).
    org_fte_17 = defaultdict(lambda: [0.0, 0.0, 0, 0])
    for r in drr_en:
        oe = clean_text(r.get("Name of the Organization"))
        pf = parse_num(r.get("2017-18 Planned FTE"))
        af = parse_num(r.get("2017-18 Actual FTE"))
        if oe:
            if pf is not None:
                org_fte_17[oe][0] += pf
                org_fte_17[oe][2] += 1
            if af is not None:
                org_fte_17[oe][1] += af
                org_fte_17[oe][3] += 1
    for oe, (pf, af, pn, an) in sorted(org_fte_17.items()):
        fte_full.append(["GC-0358/GC-0359", "InfoBase DRR FTE (2017-18)", "InfoBase RRM ETP (2017-2018)", oe, fr_map.get(oe, oe), "2017-2018", "Planned vs Actual FTE", "ETP prévus c. réels", round(pf, 1) if pn else "", round(af, 1) if an else ""])

    # GC-0360 (federal-programs-actual-planned-employees.csv — FTEs only)
    # The actual FTE column in programs_ftes.csv is named "fte" (there is no
    # "fte_actual" column). Checked: for 2020 to 2024, its organization totals
    # equal GC-0361 actual_ftes for the fiscal year starting in "year" (441 of 441).
    p_agg = defaultdict(lambda: [0.0, 0.0, 0, 0])
    for r in read_csv_dicts(ROOT / SRC_PROG_FTE):
        yr, dc = clean_text(r.get("year")), clean_text(r.get("dept_code"))
        pf, af = parse_num(r.get("fte_planned_1")), parse_num(r.get("fte"))
        if yr and dc and (pf is not None or af is not None):
            if pf is not None:
                p_agg[(yr, dc)][0] += pf
                p_agg[(yr, dc)][2] += 1
            if af is not None:
                p_agg[(yr, dc)][1] += af
                p_agg[(yr, dc)][3] += 1
    for (yr, dc), (pf, af, pn, an) in sorted(p_agg.items()):
        if yr >= "2015":
            fte_full.append(["GC-0360", "InfoBase Program FTE", "InfoBase ETP par programme", dc, dc, yr, "Planned vs Actual FTE", "ETP prévus c. réels", round(pf, 1) if pn else "", round(af, 1) if an else ""])

    # GC-0361/0362 & GC-0366/0367 (RBPO/RPPO — STRICTLY planned_ftes_1 & actual_ftes ONLY! ZERO spending!)
    for reg_en, reg_fr, p_en, p_fr, fy_col in [
        ("GC-0361", "GC-0362", SRC_RBPO_20_EN, SRC_RBPO_20_FR, "fy_ef"),
        ("GC-0366", "GC-0367", SRC_RBPO_18_EN, SRC_RBPO_18_FR, "year"),
    ]:
        en_r = read_csv_dicts(ROOT / p_en)
        fr_r = read_csv_dicts(ROOT / p_fr)
        fr_org_by_id = {clean_text(x.get("organization_id")): clean_text(x.get("organization")) for x in fr_r if x.get("organization_id")}
        # [planned sum, actual sum, planned values seen, actual values seen].
        # A blank source cell means "not published" (for example 2025-26 actuals,
        # which are reported after the fiscal year ends). It is never added as 0.
        rb_agg = defaultdict(lambda: [0.0, 0.0, 0, 0])
        rb_fr_name = {}
        for r in en_r:
            fy = clean_text(r.get(fy_col))
            oe = clean_text(r.get("organization"))
            oid = clean_text(r.get("organization_id"))
            pf = parse_num(r.get("planned_ftes_1"))
            af = parse_num(r.get("actual_ftes"))
            if fy and oe and (pf is not None or af is not None):
                if pf is not None:
                    rb_agg[(fy, oe)][0] += pf
                    rb_agg[(fy, oe)][2] += 1
                if af is not None:
                    rb_agg[(fy, oe)][1] += af
                    rb_agg[(fy, oe)][3] += 1
                rb_fr_name[oe] = fr_org_by_id.get(oid) or fr_map.get(oe, oe)
        for (fy, oe), (pf, af, pn, an) in sorted(rb_agg.items()):
            of = rb_fr_name.get(oe, oe)
            pf_full = round(pf, 1) if pn else ""
            af_full = round(af, 1) if an else ""
            fte_full.append([f"{reg_en}/{reg_fr}", "InfoBase RBPO FTE only", "InfoBase RPPO ETP seulement", oe, of, fy, "Planned vs Actual FTE", "ETP prévus c. réels", pf_full, af_full])
            if reg_en == "GC-0361" and fy >= "2022-2023":
                pf_view = round(pf, 1) if pn else NOT_PUBLISHED
                af_view = round(af, 1) if an else NOT_PUBLISHED
                fte_compact.append([[oe, of], fy, ["InfoBase Planned vs Actual FTE", "InfoBase ETP prévus c. réels"], pf_view, af_view, reg_en])

    # 4. Non-held TBS March 2026 FPS Population tables
    for reg_id, dim_e, dim_f, rel in TBS_POP_SAFE:
        rows = read_csv_rows(ROOT / rel)
        if len(rows) < 2:
            continue
        # Only put EN copies into compact view (avoid duplicating EN & FR rows), while reading & verifying both EN & FR
        is_fr_copy = reg_id in {"GC-0268", "GC-0278", "GC-0284", "GC-0286", "GC-0288", "GC-0290", "GC-0292", "GC-0294"}
        for r in rows[1:]:
            if len(r) < 2:
                continue
            yr = clean_text(r[0])
            val = parse_num(r[-1])
            cat = " | ".join(clean_text(c) for c in r[1:-1] if clean_text(c))
            if not yr or val is None:
                continue
            tbs_full.append([reg_id, dim_e, dim_f, yr, cat, val])
            if not is_fr_copy and yr in {"2010", "2015", "2020", "2024", "2025", "2026"} and reg_id in {"GC-0267", "GC-0287", "GC-0289", "GC-0291", "GC-0293"}:
                tbs_compact.append([yr, [dim_e, dim_f], [cat or "Total FPS", cat or "Total FPF"], val, reg_id])

    return fte_full, fte_compact, tbs_full, tbs_compact


def build_historical_infobase_fte_view(fte_full):
    """Keep the available fiscal FTE rows and put the RCMP coverage notes in each export."""
    periods = {"2018": "2018-2019", "2019": "2019-2020"}
    rcmp = "Royal Canadian Mounted Police"
    coverage = {
        ("2018", rcmp): [
            "Internal Services only. Not the RCMP total. Do not compare with 2019-20.",
            "Services internes seulement. Ce n’est pas le total de la GRC. Ne pas comparer avec 2019-2020.",
        ],
        ("2019", rcmp): [
            "The RCMP report lists 30,067 planned FTEs. The sum in InfoBase is 30,066. Both sources report 31,119 actual FTEs.",
            "Le rapport de la GRC indique 30 067 ETP prévus. La somme dans InfoBase est de 30 066. Les deux sources indiquent 31 119 ETP réels.",
        ],
    }
    rows = []
    for row in fte_full:
        if row[0] != "GC-0366/GC-0367" or row[5] not in periods:
            continue
        rows.append([
            [row[3], row[4]], periods[row[5]],
            float(row[8]) if row[8] not in ("", None) else None,
            float(row[9]) if row[9] not in ("", None) else None,
            coverage.get((row[5], row[3]), ["Available InfoBase rows", "Lignes disponibles dans InfoBase"]), row[0],
        ])
    return {
        "noVisual": True,
        "titleEn": "Older planned and actual FTEs by organization (2018-19 and 2019-20)",
        "titleFr": "ETP prévus et réels par organisme (2018-2019 et 2019-2020)",
        "subtitleEn": "Full-time equivalents (FTEs) calculated from available GC InfoBase rows. They measure work in full-time units, not the number of employees.",
        "subtitleFr": "Équivalents temps plein (ETP) calculés à partir des lignes disponibles dans InfoBase du GC. Ils mesurent le travail en unités de temps plein, et non le nombre de personnes employées.",
        "sourceIds": ["GC-0366", "GC-0367"],
        "sourceLinks": [
            {
                "labelEn": "Treasury Board source and definitions",
                "labelFr": "Source et définitions du Conseil du Trésor",
                "urlEn": "https://open.canada.ca/data/en/dataset/b15ee8d7-2ac0-4656-8330-6c60d085cda8",
                "urlFr": "https://ouvert.canada.ca/data/fr/dataset/b15ee8d7-2ac0-4656-8330-6c60d085cda8",
            },
            {
                "labelEn": "RCMP 2018-19 results report: human resources",
                "labelFr": "Rapport de la GRC 2018-2019 : ressources humaines",
                "urlEn": "https://publications.gc.ca/collections/collection_2020/grc-rcmp/PS61-35-2019-eng.pdf#page=36",
                "urlFr": "https://publications.gc.ca/collections/collection_2020/grc-rcmp/PS61-35-2019-fra.pdf#page=38",
            },
            {
                "labelEn": "RCMP 2019-20 results report: human resources",
                "labelFr": "Rapport de la GRC 2019-2020 : ressources humaines",
                "urlEn": "https://publications.gc.ca/collections/collection_2020/grc-rcmp/PS61-35-2020-eng.pdf#page=43",
                "urlFr": "https://publications.gc.ca/collections/collection_2020/grc-rcmp/PS61-35-2020-fra.pdf#page=49",
            },
        ],
        "noteEn": "Planned FTEs are estimates. Actual FTEs are reported results. Check the coverage column before comparing years. Do not add these figures to monthly or quarterly PBO figures. Some organization names appear in English where the source file does not supply a French name. The filtered download includes the coverage notes.",
        "noteFr": "Les ETP prévus sont des estimations. Les ETP réels sont les résultats déclarés. Vérifiez la colonne sur la portée des données avant de comparer les exercices. N’additionnez pas ces chiffres aux données mensuelles ou trimestrielles du DPB. Certains noms d’organisme s’affichent en anglais si le fichier source ne fournit pas de nom en français. Le téléchargement des résultats filtrés comprend les notes sur la portée.",
        "csvPath": "data/wave5-silos-fte-2026-12/employment-only-fte-pbo-and-infobase.csv",
        "filterCol": 1,
        "filterDefault": "2018-2019",
        "filterLabelEn": "Fiscal year",
        "filterLabelFr": "Exercice",
        "filter2Col": 0,
        "filter2LabelEn": "Organization",
        "filter2LabelFr": "Organisme",
        "cols": [
            {"en": "Organization", "fr": "Organisme", "type": "text"},
            {"en": "Fiscal year", "fr": "Exercice", "type": "year"},
            {"en": "Planned FTEs", "fr": "ETP prévus", "type": "num"},
            {"en": "Actual FTEs", "fr": "ETP réels", "type": "num"},
            {"en": "Coverage", "fr": "Portée des données", "type": "text"},
            {"en": "Register IDs", "fr": "Identifiants du registre", "type": "text"},
        ],
        "rows": rows,
    }


def main():
    check_only = "--check" in sys.argv
    rac_full, rac_compact, dta_full, dta_compact, bq_full, bq_compact, rc_full, rc_compact = build_silos()
    acc_full, acc_compact = build_accountability_pay_and_infobase_ee()
    fte_full, fte_compact, tbs_full, tbs_compact = build_employment_only_fte_and_tbs_pop()

    # Safety assertion: ZERO spending/expenditure headers or rows in FTE output!
    fte_csv = format_csv(
        ["register_id", "source_en", "source_fr", "organization_en", "organization_fr", "period", "category_en", "category_fr", "planned_or_headcount", "actual_fte"],
        fte_full,
    )
    assert "spending" not in fte_csv.lower(), "POLICY VIOLATION: spending found in FTE CSV!"

    csv_specs = [
        (
            "racialized-and-black-executives-cross-placed.csv",
            ["year", "series_en", "series_fr", "group_or_barrier_en", "group_or_barrier_fr", "count", "workforce_share_pct", "executive_or_audit_pct", "gap_pp"],
            rac_full,
        ),
        (
            "dta-intersectional-by-department-cross-placed.csv",
            ["organization_en", "organization_fr", "group_en", "group_fr", "q84_requested_pct", "q84_responses", "q86_implemented_pct", "q87_satisfied_pct", "q88_comfortable_pct"],
            dta_full,
        ),
        (
            "branch-q65-coverage-by-organization.csv",
            ["organization_en", "organization_fr", "branches_count", "published_comparisons", "possible_comparisons", "coverage_pct"],
            bq_full,
        ),
        (
            "recourse-precedents-index-176.csv",
            ["title", "citation", "body", "scope", "route", "status", "outcome_en", "outcome_fr", "source_url"],
            rc_full,
        ),
        (
            "accountability-pay-and-infobase-equity-indicators.csv",
            ["register_id", "organization_en", "organization_fr", "source_en", "source_fr", "indicator_or_level", "min_or_target", "max_or_actual", "details"],
            acc_full,
        ),
        (
            "tbs-march-2026-fps-population-safe-cuts.csv",
            ["register_id", "dimension_en", "dimension_fr", "year", "category", "value"],
            tbs_full,
        ),
    ]
    write_checked(OUT_DIR / "employment-only-fte-pbo-and-infobase.csv", fte_csv, check_only=check_only)
    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    summary = {
        "wave": "wave5",
        "generated": "2026-12-07",
        "views": {
            "racialized_exec_subgroups": {
                "titleEn": "Racialized & Black Executives (2025): Subgroup representation, EX-level pipeline & CHRC audit barriers",
                "titleFr": "Cadres supérieurs racisés et noirs (2025) : sous-groupes, niveaux EX et obstacles relevés par la CCDP",
                "subtitleEn": "Cross-placed from Racialized Executives deep-dive onto Black, Filipino, Racialized and Career Development pages.",
                "subtitleFr": "Données transversales placées sur les pages des communautés noire, philippine, racisée et du perfectionnement professionnel.",
                "sourceIds": ["GC-0341"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics.html",
                "sourceLabelEn": "TBS Diversity & Inclusion Statistics and CHRC 2025 Horizontal Audit",
                "sourceLabelFr": "Statistiques sur la diversité du SCT et vérification horizontale 2025 de la CCDP",
                "csvPath": "data/wave5-silos-fte-2026-12/racialized-and-black-executives-cross-placed.csv",
                "noteEn": "Compares each subgroup's executive share against its overall workforce share; CHRC rows show the share of audited employers reporting each barrier.",
                "noteFr": "Compare la part de chaque sous-groupe chez les cadres à sa part dans l'effectif; les lignes CCDP indiquent la proportion d'employeurs vérifiés.",
                "filterCol": 0,
                "filterLabelEn": "Evidence series",
                "filterLabelFr": "Série de données",
                "labelCol": 1,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Series", "fr": "Série", "type": "text"},
                    {"en": "Subgroup / EX Level / Barrier", "fr": "Sous-groupe / Niveau EX / Obstacle", "type": "text"},
                    {"en": "Count", "fr": "Nombre", "type": "num"},
                    {"en": "Workforce (%)", "fr": "Effectif (%)", "type": "pct"},
                    {"en": "EX / Audit (%)", "fr": "EX / Vérif. (%)", "type": "pct"},
                    {"en": "Gap (pp)", "fr": "Écart (pt)", "type": "pp"},
                ],
                "rows": rac_compact,
            },
            "dta_intersectional_depts": {
                "titleEn": "Duty to Accommodate (PSES 2024): Intersectional departmental results (Racialized Women, Racialized & Black)",
                "titleFr": "Obligation de prendre des mesures d'adaptation (SAFF 2024) : résultats ministériels intersectionnels (femmes racisées, personnes racisées et noires)",
                "subtitleEn": "Cross-placed from Duty to Accommodate onto Women, Racialized, Black, Disability and department profile pages.",
                "subtitleFr": "Données transversales placées sur les pages Femmes, Personnes racisées, Noirs, Handicap et les profils ministériels.",
                "sourceIds": ["GC-0068"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024.html",
                "sourceLabelEn": "TBS 2024 PSES (Q84, Q86, Q87, Q88)",
                "sourceLabelFr": "SAFF 2024 du SCT (Q84, Q86, Q87, Q88)",
                "csvPath": "data/wave5-silos-fte-2026-12/dta-intersectional-by-department-cross-placed.csv",
                "noteEn": "Q84 = requested accommodation; Q86 = measures implemented; Q87 = satisfied with measures; Q88 = comfortable requesting.",
                "noteFr": "Q84 = demande présentée; Q86 = mesures mises en œuvre; Q87 = satisfaction; Q88 = à l'aise de demander.",
                "orgCol": 0,
                "filterCol": 1,
                "filterLabelEn": "Employee group",
                "filterLabelFr": "Groupe d'employés",
                "labelCol": 0,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Group", "fr": "Groupe", "type": "text"},
                    {"en": "Q84 Requested (%)", "fr": "Q84 Demandé (%)", "type": "pct"},
                    {"en": "Q86 Implemented (%)", "fr": "Q86 Mis en œuvre (%)", "type": "pct"},
                    {"en": "Q87 Satisfied (%)", "fr": "Q87 Satisfait (%)", "type": "pct"},
                    {"en": "Q88 Comfortable (%)", "fr": "Q88 À l'aise (%)", "type": "pct"},
                    {"en": "Q84 n", "fr": "Q84 n", "type": "num"},
                ],
                "rows": dta_compact,
            },
            "branch_q65_org_coverage": {
                "titleEn": "PSES 2024 Branch-Level Discrimination (Q65): Published organizational transparency & branch coverage",
                "titleFr": "Discrimination par direction générale (Q65, SAFF 2024) : couverture et transparence publiées par organisme",
                "subtitleEn": "Cross-placed from Branch Equity onto Racism Hazard Prevention and department profile pages across 66 organizations.",
                "subtitleFr": "Données placées sur la prévention des risques de racisme et les profils ministériels pour 66 organismes.",
                "sourceIds": ["GC-0068"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024.html",
                "sourceLabelEn": "TBS 2024 PSES Branch-Level Q65 Extracts",
                "sourceLabelFr": "Extraits Q65 par direction générale du SAFF 2024 du SCT",
                "csvPath": "data/wave5-silos-fte-2026-12/branch-q65-coverage-by-organization.csv",
                "noteEn": "Shows how many branch-by-equity-group Q65 discrimination comparisons are published versus suppressed in each organization.",
                "noteFr": "Indique le nombre de comparaisons Q65 publiées par direction générale et groupe d'équité par rapport aux cellules supprimées.",
                "orgCol": 0,
                "labelCol": 0,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Branches", "fr": "Directions", "type": "num"},
                    {"en": "Published Q65 pairs", "fr": "Paires Q65 publiées", "type": "num"},
                    {"en": "Possible pairs", "fr": "Paires possibles", "type": "num"},
                    {"en": "Coverage (%)", "fr": "Couverture (%)", "type": "pct"},
                ],
                "rows": bq_compact,
            },
            "recourse_precedents_176": {
                "titleEn": "Verified Recourse & Human Rights Precedents Index (176 Decisions)",
                "titleFr": "Index vérifié des décisions et précédents de recours et droits de la personne (176 décisions)",
                "subtitleEn": "Complete searchable table of all 176 source-linked FPSLREB, CHRT, Federal Court and Supreme Court decisions.",
                "subtitleFr": "Tableau consultable des 176 décisions sourcées de la CRTESPF, du TCDP, de la Cour fédérale et de la Cour suprême.",
                "sourceIds": ["GC-0534"],
                "sourceUrl": "https://aranpublicservants-rgb.github.io/aran-raar/recourse/cases/",
                "sourceLabelEn": "GC Equity Reviewed Recourse Decisions Library (176 cases)",
                "sourceLabelFr": "Bibliothèque examinée des décisions de recours (176 dossiers)",
                "csvPath": "data/wave5-silos-fte-2026-12/recourse-precedents-index-176.csv",
                "noteEn": "Filter by tribunal or search by keyword; download the CSV for full direct court and tribunal decision URLs.",
                "noteFr": "Filtrer par tribunal ou mot-clé; télécharger le CSV pour les liens directs vers chaque décision.",
                "filterCol": 1,
                "filterLabelEn": "Adjudicative body / Court",
                "filterLabelFr": "Tribunal / Cour",
                "filter2Col": 2,
                "filter2LabelEn": "Scope",
                "filter2LabelFr": "Portée",
                "labelCol": 0,
                "cols": [
                    {"en": "Case title & citation", "fr": "Intitulé et référence", "type": "text"},
                    {"en": "Body", "fr": "Tribunal", "type": "text"},
                    {"en": "Scope", "fr": "Portée", "type": "text"},
                    {"en": "Status", "fr": "Résultat", "type": "text"},
                    {"en": "Summary outcome", "fr": "Résumé de la décision", "type": "text"},
                ],
                "rows": rc_compact,
            },
            "accountability_pay_and_infobase_ee": {
                "titleEn": "Separate-Agency Pay Scales (CSIS & CSE) and InfoBase Equity & Accessibility Results Indicators",
                "titleFr": "Échelles salariales d'organismes distincts (SCRS et CST) et indicateurs d'équité et d'accessibilité InfoBase",
                "subtitleEn": "Published CSIS (GC-0422) and CSE UNI/UNMA (GC-0423) pay rate tables plus InfoBase Departmental Results Indicators on equity, diversity and accessibility.",
                "subtitleFr": "Échelles salariales publiées du SCRS (GC-0422) et du CST (GC-0423) et indicateurs ministériels InfoBase sur l'équité et l'accessibilité.",
                "sourceIds": ["GC-0363", "GC-0364", "GC-0368", "GC-0369", "GC-0371", "GC-0372", "GC-0422", "GC-0423"],
                "sourceUrl": "https://www.tbs-sct.canada.ca/ems-sgd/edb-bdd/index-eng.html",
                "sourceLabelEn": "GC InfoBase Departmental Results & Separate Employer Open Data",
                "sourceLabelFr": "InfoBase du GC et données ouvertes d'employeurs distincts",
                "csvPath": "data/wave5-silos-fte-2026-12/accountability-pay-and-infobase-equity-indicators.csv",
                "noteEn": "CSIS and CSE rows report published annual pay rates in dollars; InfoBase rows report published target and actual indicator values (no spending data).",
                "noteFr": "Les lignes SCRS et CST indiquent les taux salariaux annuels publiés; les lignes InfoBase présentent les cibles et résultats publiés (aucune donnée de dépenses).",
                "orgCol": 0,
                "filterCol": 1,
                "filterLabelEn": "Source / Dataset",
                "filterLabelFr": "Source / Jeu de données",
                "labelCol": 2,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Dataset", "fr": "Jeu de données", "type": "text"},
                    {"en": "Pay level / Equity indicator", "fr": "Niveau salarial / Indicateur d'équité", "type": "text"},
                    {"en": "Minimum / Target", "fr": "Minimum / Cible", "type": "num"},
                    {"en": "Maximum / Actual", "fr": "Maximum / Réel", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": acc_compact,
            },
            "employment_only_fte_pbo_infobase": {
                "titleEn": "Employment & FTE Workforce Context Only (PBO FETT & InfoBase Planned vs Actual FTEs, No Spending Data)",
                "titleFr": "Contexte d'effectifs et ETP seulement (DPB ETP et InfoBase ETP prévus contre réels, sans données de dépenses)",
                "subtitleEn": "Verified headcount and full-time equivalent (FTE) trends by organization and tenure from PBO FETT and InfoBase RBPO (employment columns only).",
                "subtitleFr": "Tendances vérifiées des effectifs et équivalents temps plein (ETP) par ministère et durée d'emploi tirées du DPB et d'InfoBase (colonnes d'emploi seulement).",
                "sourceIds": ["GC-0358", "GC-0359", "GC-0360", "GC-0361", "GC-0362", "GC-0366", "GC-0367", "GC-0514", "GC-0516"],
                "sourceUrl": "https://www.pbo-dpb.ca/en/additional-analyses--analyses-complementaires/BLOG-2425-002--federal-employment-tracking-tool--outil-suivi-emploi-federal",
                "sourceLabelEn": "PBO Federal Employment Tracking Tool & GC InfoBase (FTE columns only)",
                "sourceLabelFr": "Outil de suivi de l'emploi fédéral du DPB et InfoBase du GC (ETP seulement)",
                "csvPath": "data/wave5-silos-fte-2026-12/employment-only-fte-pbo-and-infobase.csv",
                "noteEn": "Strictly employment headcount and FTE metrics only. All spending/expenditure columns and GC-0515 are excluded by site policy. \"Not published\" means the InfoBase results file used for these rows (GC-0361) leaves the actual FTE blank for 2025-26. It does not mean zero.",
                "noteFr": "Effectifs et ETP strictement. Toutes les colonnes de dépenses et GC-0515 sont exclus selon la politique du site. «\u00a0Non publié\u00a0» signifie que le fichier de résultats d'InfoBase utilisé pour ces lignes (GC-0361) ne contient pas les ETP réels de 2025-2026. Cela ne signifie pas zéro.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filter2Col": 1,
                "filter2LabelEn": "Period",
                "filter2LabelFr": "Période",
                "labelCol": 2,
                "barCol": 4,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Period", "fr": "Période", "type": "year"},
                    {"en": "Source / Tenure", "fr": "Source / Durée d'emploi", "type": "text"},
                    {"en": "Headcount / Planned FTE", "fr": "Effectif / ETP prévus", "type": "num"},
                    {"en": "Actual FTE", "fr": "ETP réels", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": fte_compact,
            },
            "tbs_march_2026_population_safe": {
                "titleEn": "TBS March 2026 Federal Public Service Population (Verified Tenure, FOL, Age Band & NCR Cuts)",
                "titleFr": "Effectif de la fonction publique fédérale en mars 2026 (durée d'emploi, langue officielle, âge et RCN)",
                "subtitleEn": "Verified non-held March 2026 Treasury Board population series (2010 to 2026). The three EN/FR publisher-mismatch pairs remain excluded on hold.",
                "subtitleFr": "Séries vérifiées de mars 2026 du SCT (2010 à 2026). Les trois paires présentant des divergences éditeur EN/FR demeurent en attente.",
                "sourceIds": ["GC-0267", "GC-0268", "GC-0277", "GC-0278", "GC-0283", "GC-0285", "GC-0287", "GC-0289", "GC-0291", "GC-0293"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/c5823d28-66a3-485a-b7c1-f0789e18954c",
                "sourceLabelEn": "TBS Open Data: Population of the Federal Public Service (March 2026)",
                "sourceLabelFr": "Données ouvertes du SCT : Effectif de la fonction publique fédérale (mars 2026)",
                "csvPath": "data/wave5-silos-fte-2026-12/tbs-march-2026-fps-population-safe-cuts.csv",
                "noteEn": "Held-back EN/FR mismatch tables (GC-0275/0276, GC-0279/0280, GC-0281/0282) are intentionally omitted.",
                "noteFr": "Les tableaux en attente pour écart EN/FR (GC-0275/0276, GC-0279/0280, GC-0281/0282) sont volontairement exclus.",
                "filterCol": 1,
                "filterLabelEn": "Population dimension",
                "filterLabelFr": "Dimension de l'effectif",
                "filter2Col": 0,
                "filter2LabelEn": "Year",
                "filter2LabelFr": "Année",
                "filter2Default": "2026",
                "labelCol": 2,
                "barCol": 3,
                "cols": [
                    {"en": "Year", "fr": "Année", "type": "year"},
                    {"en": "Dimension", "fr": "Dimension", "type": "text"},
                    {"en": "Universe / Category", "fr": "Univers / Catégorie", "type": "text"},
                    {"en": "Employees", "fr": "Employés", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": tbs_compact,
            },
            "infobase_historical_fiscal_fte": build_historical_infobase_fte_view(fte_full),
        },
    }

    write_checked(
        OUT_DIR / "wave5-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(
        f"Wave 5 OK: rac_ex={len(rac_full)}, dta={len(dta_full)}, bq65={len(bq_full)}, "
        f"recourse={len(rc_full)}, acc_pay={len(acc_full)}, fte={len(fte_full)}, tbs_pop={len(tbs_full)}"
    )


if __name__ == "__main__":
    main()
