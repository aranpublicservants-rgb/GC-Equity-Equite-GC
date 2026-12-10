#!/usr/bin/env python3
"""Wave 4 builder: Verified TBS Executive Statistics, Departmental Representation
cross-placements (Women, Indigenous, Disability, Visible Minorities, Black), and
Departmental & Separate Employer EE datasets (CSE, CSIS, CSPS, VAC, DND, SSC, CAF).

Strictly separates Core Public Administration, Separate Agency, and Military (CAF) scopes.
Usage: python3 scripts/build-wave4-tbs-and-employers.py [--check]
"""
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
    read_csv_dicts,
    read_csv_rows,
    read_xlsx,
    rebuild_dept_index,
    write_checked,
)

OUT_DIR = ROOT / "data/wave4-tbs-employers-2026-12"

# Exact hosted source paths
SRC_EX_WFA_2019 = "data/open-canada-2026-11/tbs-executives-wfa-2019/tbs-executives-distribution-wfa-estimates-2019.xlsx"
SRC_EX_REG = "data/register-gaps-2026-11/u-2b8dbef5892f9f47/population-of-the-federal-public-service-by-region-of-work-and-executive-level-march-2026.csv.gz"
SRC_EX_PROV = "data/register-gaps-2026-11/u-0cadf955ce8225d7/population-of-the-federal-public-service-by-province-and-executive-level-march-2026.csv.gz"
SRC_EX_FOL = "data/register-gaps-2026-11/u-6d4acc3bf65b36ae/effectif-de-la-fonction-publique-federale-par-langue-officiel-et-niveau-de-cadres-superieurs-mar.csv.gz"
SRC_EX_DEPT_EN = "data/public-source-archive-2026-11-24/population-of-the-federal-public-service-by-department-and-executive-level-march-2026-en.csv"
SRC_EX_DEPT_FR = "data/public-source-archive-2026-11-24/population-of-the-federal-public-service-by-department-and-executive-level-march-2026-fr.csv"
SRC_EX_2025_NAT = "data/executive-levels-2025-national.json"
SRC_EX_POP_JSON = "data/executive-population-2010-2026.json"

SRC_WOMEN_2025 = "data/tbs-women-departmental-2025.json"
SRC_ISC_WOMEN = "data/isc-women-representation-2021-2025.json"
SRC_TBS_DEPT_REP = "data/tbs-departmental-representation-2017-2025.json"
SRC_DEPT_EE_SERIES = "data/departmental-ee-series.csv"

# Separate & departmental employer verified sources
SRC_CSE_2425 = "data/employer-equity-sources-2026-11/cse/cse-ee-and-first-official-languages-2024-2025.csv"
SRC_CSE_2223 = "data/employer-equity-sources-2026-11/cse/cse-ee-and-first-official-languages-2022-2023.csv"
SRC_CSE_2022 = "data/employer-equity-sources-2026-11/cse/cse-workforce-representation-2022-06-30-en.csv"
SRC_CSIS_AGE_1718 = "data/register-gaps-2026-11/u-8e3153d0ba4b43bd/distribution-designated-groups_age.csv.gz"
# GC-0391 intentionally kept link-only per Dot ruling (likely 90.00% publisher error)
SRC_CSIS_OCC_1718 = "data/october-source-recovery/representation-designated-groups_occupational-groups.csv"
SRC_CSIS_OCC_1516 = "data/public-source-archive-2026-11-24/csis-occupational-representation-2015-2016.csv"
SRC_CSPS_1718 = "data/public-source-archive-2026-11-24/csps-ee-representation-2017-2018.xlsx"
SRC_VAC_IND = "data/register-gaps-2026-11/u-0e856a955fe1885f/aboriginalpeoplesautochtones_vacacc.csv.gz"
SRC_DND_REP = "data/employer-equity-sources-2026-11/dnd/dnd-civilians-workplace-representation-2019-2022.csv"
SRC_DND_IND = "data/employer-equity-sources-2026-11/dnd/dnd-civilians-self-identify-indigenous-2019-2025.xlsx"
SRC_DND_GEN = "data/employer-equity-sources-2026-11/dnd/dnd-civilian-employee-gender-distribution-2009-2024.xlsx"
SRC_SSC_EE = "data/restored/7a743875-2b16-4464-ae28-524def42e692.csv"
SRC_CAF_2021 = "data/register-gaps-2026-11/u-5fc996c17be36608/od-2020-00005-caf-designated-groups-by-component-and-deu-01-january-2021-5-1.csv.gz"


def org_fr_lookup():
    dp = json.loads((ROOT / "assets/department-pages.json").read_text(encoding="utf-8"))
    out = {}
    for o in dp.get("organizations", []):
        out[clean_text(o["en"])] = clean_text(o.get("fr") or o["en"])
    out.update({
        "Communications Security Establishment": "Centre de la sécurité des télécommunications",
        "Canadian Security Intelligence Service": "Service canadien du renseignement de sécurité",
        "Canada School of Public Service": "École de la fonction publique du Canada",
        "Veterans Affairs Canada": "Anciens Combattants Canada",
        "National Defence": "Défense nationale",
        "Department of National Defence (Civilian)": "Ministère de la Défense nationale (personnel civil)",
        "Canadian Armed Forces (Military, Regular & Reserve)": "Forces armées canadiennes (militaires, Force régulière et Réserve)",
        "Shared Services Canada": "Services partagés Canada",
        "Indigenous Services Canada": "Services aux Autochtones Canada",
    })
    return out


def build_executives():
    fr_map = org_fr_lookup()
    ex_full = []
    ex_equity_rows = []
    ex_reg_fol_rows = []
    ex_dept_rows = []

    # 1. National EX-01 to EX-05 equity representation (2025)
    nat = json.loads((ROOT / SRC_EX_2025_NAT).read_text(encoding="utf-8"))
    for row in nat.get("rows", []):
        lvl = clean_text(row["level"])
        vals = row["values"]
        ex_full.append(["2025-03-31", "National EX equity", "Équité nationale des cadres", "Core Public Administration", "Administration publique centrale", lvl, vals[0], vals[2], vals[4], vals[6], vals[8], "TBS-EX-2025"])
        ex_equity_rows.append(["2025-03-31", [f"Executive level {lvl}", f"Niveau de direction {lvl}"], vals[0], vals[2], vals[4], vals[6], vals[8], "TBS-EX-2025"])

    # Overall 2025 EX Workforce Availability benchmark row
    wfa25 = nat.get("overallExecutiveAvailability", {})
    if wfa25:
        ex_equity_rows.append([
            "2025-03-31",
            ["Overall EX Workforce Availability benchmark", "Disponibilité de la main-d'œuvre (ensemble EX)"],
            None,
            wfa25.get("women"),
            wfa25.get("indigenous"),
            wfa25.get("disability"),
            wfa25.get("visibleMinorities"),
            "TBS-EX-2025",
        ])

    # 2. 2019 TBS Executive WFA estimates (GC-0344)
    wb344 = read_xlsx(ROOT / SRC_EX_WFA_2019)
    for r in wb344.get("Sheet1", [])[3:]:
        if len(r) < 8:
            continue
        grp = clean_text(r[2])
        if not grp or "Designated" in grp:
            continue
        parts = grp.split("/")
        ge = clean_text(parts[0])
        gf = clean_text(parts[1]) if len(parts) > 1 else ge
        tot = parse_num(r[3])
        rep = parse_num(r[6], scale_100=True)
        wfa = parse_num(r[7], scale_100=True)
        if tot is not None or rep is not None:
            ex_full.append(["2019-03-31", "EX WFA 2019", "DMO des cadres 2019", ge, gf, "All EX", tot, rep, wfa, None, None, "GC-0344"])
            ex_equity_rows.append(["2019-03-31", [f"2019 EX WFA: {ge} (Rep vs WFA)", f"DMO des cadres 2019 : {gf} (Rép. c. DMO)"], tot, rep, wfa, None, None, "GC-0344"])

    # 3. EX by Region (GC-0347) & Province (GC-0348) - 2010, 2020, 2025, 2026 in summary; all in CSV
    for reg_id, dim_en, dim_fr, rel in [
        ("GC-0347", "Region of work", "Région de travail", SRC_EX_REG),
        ("GC-0348", "Province or territory", "Province ou territoire", SRC_EX_PROV),
    ]:
        for r in read_csv_rows(ROOT / rel)[1:]:
            if len(r) < 5:
                continue
            yr, univ, ex_lvl, geo, cnt = clean_text(r[0]), clean_text(r[1]), clean_text(r[2]), clean_text(r[3]), parse_num(r[4])
            if not yr or cnt is None:
                continue
            ex_full.append([yr, dim_en, dim_fr, univ, univ, f"{ex_lvl} | {geo}", cnt, None, None, None, None, reg_id])
            if yr in {"2010", "2020", "2024", "2025", "2026"} and univ == "CPA" and ex_lvl != "Non-EX":
                ex_reg_fol_rows.append([yr, [dim_en, dim_fr], [geo, geo], [ex_lvl, ex_lvl], cnt, reg_id])

    # 4. EX by First Official Language (GC-0351)
    fol_rows = read_csv_rows(ROOT / SRC_EX_FOL)
    if len(fol_rows) > 1:
        hdr = [clean_text(c) for c in fol_rows[0]]
        yr_cols = [(i, h) for i, h in enumerate(hdr) if re.match(r"^20\d\d$", h)]
        for r in fol_rows[1:]:
            if len(r) < 5:
                continue
            univ_f, fol_f, grp_f, lvl_f = clean_text(r[0]), clean_text(r[1]), clean_text(r[2]), clean_text(r[3])
            fol_e = {"Anglais": "English", "Français": "French", "Inconnu": "Unknown", "Total": "Total"}.get(fol_f, fol_f)
            for ci, yr in yr_cols:
                if ci >= len(r):
                    continue
                cnt = parse_num(r[ci])
                if cnt is None:
                    continue
                ex_full.append([yr, "First official language", "Première langue officielle", univ_f, univ_f, f"{fol_e} | {lvl_f}", cnt, None, None, None, None, "GC-0351"])
                if yr in {"2010", "2020", "2025", "2026"} and "centrale" in univ_f.lower() and lvl_f not in {"Sous-total", "Non-EX"}:
                    ex_reg_fol_rows.append([yr, ["First official language (CPA)", "Première langue officielle (APC)"], [fol_e, fol_f], [lvl_f, lvl_f], cnt, "GC-0351"])

    # 5. EX levels by department (GC-0295 EN + GC-0296 FR)
    en_rows = read_csv_rows(ROOT / SRC_EX_DEPT_EN)
    fr_rows = read_csv_rows(ROOT / SRC_EX_DEPT_FR)
    fr_by_row = {}
    for idx, r in enumerate(fr_rows[1:]):
        if len(r) >= 4:
            fr_by_row[idx] = clean_text(r[1])
    for idx, r in enumerate(en_rows[1:]):
        if len(r) < 4:
            continue
        yr, dept_e, lvl, cnt = clean_text(r[0]), clean_text(r[1]), clean_text(r[2]), parse_num(r[3])
        if not yr or not dept_e or cnt is None:
            continue
        dept_f = fr_by_row.get(idx) or fr_map.get(dept_e, dept_e)
        ex_full.append([yr, "Department & EX level", "Ministère et niveau EX", dept_e, dept_f, lvl, cnt, None, None, None, None, "GC-0295/GC-0296"])
        if yr in {"2020", "2024", "2025", "2026"}:
            ex_dept_rows.append([[dept_e, dept_f], yr, [lvl, lvl], cnt, "GC-0295"])

    return ex_full, ex_equity_rows, ex_reg_fol_rows, ex_dept_rows


def build_departmental_rep_cross_placed():
    fr_map = org_fr_lookup()
    full = []
    women_compact = []
    ee_compact = []

    # Women 2025 across 72 organizations
    w25 = json.loads((ROOT / SRC_WOMEN_2025).read_text(encoding="utf-8"))
    for oe, rec in sorted(w25.get("orgs", {}).items()):
        oe_c = clean_text(oe)
        of_c = fr_map.get(oe_c, oe_c)
        pop = parse_num(rec.get("population"))
        cnt = parse_num(rec.get("count"))
        rep = parse_num(rec.get("representation"))
        wfa = parse_num(rec.get("wfa"))
        gap_pp = round(rep - wfa, 1) if (rep is not None and wfa is not None) else None
        full.append(["2025", oe_c, of_c, "Women", "Femmes", pop, cnt, rep, wfa, gap_pp, "TBS-Women-2025"])
        women_compact.append([[oe_c, of_c], "2025", pop, cnt, rep, wfa, gap_pp])

    # ISC Women 2021-2025 series
    iscw = json.loads((ROOT / SRC_ISC_WOMEN).read_text(encoding="utf-8"))
    for yr, rec in sorted(iscw.get("years", {}).items()):
        pop = parse_num(rec.get("population"))
        cnt = parse_num(rec.get("count"))
        rep = parse_num(rec.get("representation"))
        wfa = parse_num(rec.get("wfa"))
        gap_pp = round(rep - wfa, 1) if (rep is not None and wfa is not None) else None
        full.append([yr, "Indigenous Services Canada", "Services aux Autochtones Canada", "Women", "Femmes", pop, cnt, rep, wfa, gap_pp, "TBS-ISC-Women"])
        if yr != "2025":
            women_compact.append([["Indigenous Services Canada", "Services aux Autochtones Canada"], yr, pop, cnt, rep, wfa, gap_pp])

    # Departmental representation 2017-2025 (Indigenous, PwD, Visible Minorities, Black)
    drep = json.loads((ROOT / SRC_TBS_DEPT_REP).read_text(encoding="utf-8"))
    gmeta = {
        "i": ("Indigenous peoples", "Autochtones"),
        "d": ("Persons with disabilities", "Personnes en situation de handicap"),
        "v": ("Members of visible minorities", "Membres de minorités visibles"),
        "b": ("Black employees", "Employés noirs"),
    }
    for oe, gdict in sorted(drep.get("orgs", {}).items()):
        oe_c = clean_text(oe)
        of_c = fr_map.get(oe_c, oe_c)
        for gk, ydict in gdict.items():
            if gk not in gmeta:
                continue
            ge, gf = gmeta[gk]
            for yr, vals in sorted(ydict.items()):
                pop = parse_num(vals[0]) if len(vals) > 0 else None
                cnt = parse_num(vals[1]) if len(vals) > 1 else None
                rep = parse_num(vals[2]) if len(vals) > 2 else None
                wfa = parse_num(vals[3]) if len(vals) > 3 else None
                gap_pp = round(rep - wfa, 1) if (rep is not None and wfa is not None) else None
                full.append([yr, oe_c, of_c, ge, gf, pop, cnt, rep, wfa, gap_pp, "TBS-EE-2017-2025"])
                if yr in {"2020", "2023", "2024", "2025"}:
                    ee_compact.append([[oe_c, of_c], yr, [ge, gf], pop, cnt, rep, wfa, gap_pp])

    return full, women_compact, ee_compact


def build_employers_and_separate_agencies():
    fr_map = org_fr_lookup()
    full = []
    compact = []

    def add_row(org_e, org_f, scope_e, scope_f, period, grp_e, grp_f, rep_pct, wfa_pct, reg_id):
        gap = round(rep_pct - wfa_pct, 1) if (rep_pct is not None and wfa_pct is not None) else None
        full.append([org_e, org_f, scope_e, scope_f, period, grp_e, grp_f, rep_pct, wfa_pct, gap, reg_id])
        compact.append([[org_e, org_f], [scope_e, scope_f], period, [grp_e, grp_f], rep_pct, wfa_pct, gap, reg_id])

    # 1. Existing zero-page data/departmental-ee-series.csv
    for r in read_csv_dicts(ROOT / SRC_DEPT_EE_SERIES):
        oe = clean_text(r.get("organization"))
        of = fr_map.get(oe, oe)
        reg_id = clean_text(r.get("register_id"))
        as_of = clean_text(r.get("as_of"))
        ge = clean_text(r.get("group") or r.get("published_group_label"))
        gf = {
            "Women": "Femmes",
            "Indigenous peoples": "Autochtones",
            "Persons with disabilities": "Personnes en situation de handicap",
            "Visible minorities": "Minorités visibles",
        }.get(ge, ge)
        rep = parse_num(r.get("representation_pct"))
        is_sep = any(k in oe for k in ("Communications Security", "Canadian Security", "Revenue Agency", "Food Inspection", "National Research", "Parks Canada", "Statistical"))
        sc_e = "Separate Agency" if is_sep else "Departmental EE report"
        sc_f = "Organisme distinct" if is_sep else "Rapport ministériel d'EE"
        if oe and rep is not None:
            add_row(oe, of, sc_e, sc_f, as_of, ge, gf, rep, None, reg_id)

    # 2. CSE (GC-0381, GC-0382, GC-0383)
    for reg_id, period, rel in [
        ("GC-0381", "2024-2025", SRC_CSE_2425),
        ("GC-0382", "2022-2023", SRC_CSE_2223),
        ("GC-0383", "2022-06-30", SRC_CSE_2022),
    ]:
        for r in read_csv_rows(ROOT / rel)[1:]:
            if len(r) < 2:
                continue
            lbl = clean_text(r[0])
            val = parse_num(r[1])
            if not lbl or val is None or "Équité" in lbl:
                continue
            parts = lbl.split("/")
            ge = clean_text(parts[0])
            gf = clean_text(parts[1]) if len(parts) > 1 else ge
            add_row("Communications Security Establishment", "Centre de la sécurité des télécommunications", "Separate Agency", "Organisme distinct", period, ge, gf, val, None, reg_id)

    # 3. CSIS (GC-0390, GC-0392, GC-0393; GC-0391 intentionally kept link-only per Dot ruling due to likely 90.00% publisher error)
    for reg_id, period, rel in [
        ("GC-0390", "2017-2018", SRC_CSIS_AGE_1718),
        ("GC-0392", "2017-2018", SRC_CSIS_OCC_1718),
        ("GC-0393", "2015-2016", SRC_CSIS_OCC_1516),
    ]:
        rows = read_csv_rows(ROOT / rel)
        hdr_row = next((r for r in rows if any("Women" in c or "Femmes" in c or "Aboriginal" in c for c in r)), None)
        if not hdr_row:
            continue
        hi = rows.index(hdr_row)
        for r in rows[hi + 1:]:
            if not r or not clean_text(r[0]):
                continue
            cat = clean_text(r[0])
            for ci in range(1, min(len(hdr_row), len(r))):
                val = parse_num(r[ci])
                if val is not None:
                    grp = clean_text(hdr_row[ci])
                    add_row("Canadian Security Intelligence Service", "Service canadien du renseignement de sécurité", "Separate Agency", "Organisme distinct", period, f"{cat} | {grp}", f"{cat} | {grp}", val, None, reg_id)

    # 4. CSPS 2017-2018 (GC-0406)
    wb_csps = read_xlsx(ROOT / SRC_CSPS_1718)
    for r in wb_csps.get("Employment Equity", [])[3:]:
        if len(r) >= 2:
            ge = clean_text(r[0])
            val = parse_num(r[1], scale_100=True)
            if ge and val is not None:
                add_row("Canada School of Public Service", "École de la fonction publique du Canada", "Core Public Administration", "Administration publique centrale", "2017-2018", ge, ge, val, None, "GC-0406")

    # 5. VAC Indigenous (GC-0407)
    for r in read_csv_rows(ROOT / SRC_VAC_IND)[1:]:
        if len(r) >= 4:
            cat = clean_text(r[0])
            rep = parse_num(r[2])
            wfa = parse_num(r[3])
            if cat and rep is not None:
                parts = cat.split("/")
                ge = f"Indigenous peoples ({clean_text(parts[0])})"
                gf = f"Autochtones ({clean_text(parts[1]) if len(parts) > 1 else clean_text(parts[0])})"
                add_row("Veterans Affairs Canada", "Anciens Combattants Canada", "Core Public Administration", "Administration publique centrale", "VAC published snapshot", ge, gf, rep, wfa, "GC-0407")

    # 6. DND Civilian (GC-0409, GC-0410, GC-0411)
    for r in read_csv_rows(ROOT / SRC_DND_REP)[1:]:
        if len(r) >= 7:
            ind = clean_text(r[2])
            for yr, ci in [("2019-20", 4), ("2020-21", 5), ("2021-22", 6)]:
                val = parse_num(r[ci])
                if val is not None:
                    add_row("Department of National Defence (Civilian)", "Ministère de la Défense nationale (personnel civil)", "Core Public Administration (Civilian)", "Administration publique centrale (civils)", yr, ind[:85], ind[:85], val, None, "GC-0409")

    wb_dnd_i = read_xlsx(ROOT / SRC_DND_IND)
    for r in wb_dnd_i.get("Sheet1", [])[2:]:
        if len(r) >= 5:
            fy = clean_text(r[0])
            rep = parse_num(r[4], scale_100=True)
            if fy and rep is not None and fy.startswith("20"):
                add_row("Department of National Defence (Civilian)", "Ministère de la Défense nationale (personnel civil)", "Core Public Administration (Civilian)", "Administration publique centrale (civils)", fy, "Indigenous peoples (self-identified civilian)", "Autochtones (employés civils auto-identifiés)", rep, None, "GC-0410")

    wb_dnd_g = read_xlsx(ROOT / SRC_DND_GEN)
    for r in wb_dnd_g.get("Gender Distribution", [])[1:]:
        if len(r) >= 5:
            yr = clean_text(r[0])
            fem = parse_num(r[1])
            tot = parse_num(r[4])
            if yr.isdigit() and fem is not None and tot:
                pct = round((fem / tot) * 100.0, 1)
                add_row("Department of National Defence (Civilian)", "Ministère de la Défense nationale (personnel civil)", "Core Public Administration (Civilian)", "Administration publique centrale (civils)", yr, "Women (civilian share)", "Femmes (part civile)", pct, None, "GC-0411")

    # 7. Shared Services Canada (GC-0416)
    for r in read_csv_rows(ROOT / SRC_SSC_EE)[1:]:
        if len(r) >= 4:
            fy, grp_f = clean_text(r[0]), clean_text(r[1])
            rep = parse_num(r[2])
            wfa = parse_num(r[3])
            grp_e = {
                "Femmes": "Women",
                "Autochtones": "Indigenous peoples",
                "Personnes en situation de handicap": "Persons with disabilities",
                "Personnes handicapées": "Persons with disabilities",
                "Minorités visibles": "Visible minorities",
            }.get(grp_f, grp_f)
            if fy and rep is not None:
                add_row("Shared Services Canada", "Services partagés Canada", "Core Public Administration", "Administration publique centrale", fy, grp_e, grp_f, rep, wfa, "GC-0416")

    # 8. Canadian Armed Forces (GC-0417) - EXPLICITLY LABELLED MILITARY (NON-CPA)
    caf_rows = read_csv_rows(ROOT / SRC_CAF_2021)
    hdr_caf = ["Women", "Indigenous peoples (Aboriginal Peoples)", "Visible minorities", "Persons with disabilities"]
    hdr_caf_fr = ["Femmes", "Autochtones", "Minorités visibles", "Personnes en situation de handicap"]
    for r in caf_rows[1:25]:
        if len(r) >= 5 and clean_text(r[0]):
            lbl = clean_text(r[0])
            if any(k in lbl.lower() for k in ("goal", "regular", "reserve", "total", "army", "navy", "air")):
                for idx in range(4):
                    v = parse_num(r[idx + 1])
                    if v is not None:
                        add_row(
                            "Canadian Armed Forces (Military, Regular & Reserve)",
                            "Forces armées canadiennes (militaires, Force régulière et Réserve)",
                            "Military (distinct from civilian public service)",
                            "Militaire (distinct de la fonction publique civile)",
                            "2021-01-01",
                            f"{lbl} | {hdr_caf[idx]}",
                            f"{lbl} | {hdr_caf_fr[idx]}",
                            v,
                            None,
                            "GC-0417",
                        )

    return full, compact


def main():
    check_only = "--check" in sys.argv
    ex_full, ex_equity, ex_reg_fol, ex_dept = build_executives()
    drep_full, women_compact, ee_compact = build_departmental_rep_cross_placed()
    emp_full, emp_compact = build_employers_and_separate_agencies()

    csv_specs = [
        (
            "tbs-executives-levels-region-fol-wfa.csv",
            ["period", "dimension_en", "dimension_fr", "category_en", "category_fr", "level_or_cut", "headcount", "metric_1_pct", "metric_2_pct", "metric_3_pct", "metric_4_pct", "register_id"],
            ex_full,
        ),
        (
            "tbs-departmental-representation-women-indigenous-pwd-vm-black.csv",
            ["year", "organization_en", "organization_fr", "group_en", "group_fr", "population", "group_count", "representation_pct", "wfa_pct", "gap_pp", "source_series"],
            drep_full,
        ),
        (
            "separate-and-departmental-employers-ee.csv",
            ["organization_en", "organization_fr", "employer_scope_en", "employer_scope_fr", "period", "group_or_category_en", "group_or_category_fr", "representation_pct", "wfa_pct", "gap_pp", "register_id"],
            emp_full,
        ),
    ]
    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    summary = {
        "wave": "wave4",
        "generated": "2026-12-07",
        "views": {
            "tbs_ex_2025_equity_levels": {
                "titleEn": "TBS Executives: 2025 equity representation by EX level (EX-01 to EX-05) & 2019 WFA estimates",
                "titleFr": "Cadres supérieurs du SCT : représentation d'équité 2025 par niveau EX (EX-01 à EX-05) et DMO 2019",
                "subtitleEn": "Cross-placed national Core Public Administration executive equity shares by EX level plus 2019 Treasury Board Workforce Availability estimates.",
                "subtitleFr": "Parts nationales d'équité des cadres de l'APC par niveau EX et estimations 2019 de la disponibilité de la main-d'œuvre du SCT.",
                "sourceIds": ["GC-0344"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics.html",
                "sourceLabelEn": "Treasury Board of Canada Secretariat: Executive Diversity Statistics",
                "sourceLabelFr": "Secrétariat du Conseil du Trésor du Canada : Statistiques sur la diversité des cadres",
                "csvPath": "data/wave4-tbs-employers-2026-12/tbs-executives-levels-region-fol-wfa.csv",
                "noteEn": "2025 rows cover EX plus LC in the Core Public Administration. 2019 rows show published Representation in column 4 and WFA in column 5.",
                "noteFr": "Les lignes 2025 couvrent les groupes EX et LC dans l'APC. Les lignes 2019 affichent la représentation et la DMO publiées.",
                "labelCol": 1,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "As of", "fr": "Date", "type": "year"},
                    {"en": "Executive level / series", "fr": "Niveau EX / série", "type": "text"},
                    {"en": "Total EX", "fr": "Total EX", "type": "num"},
                    {"en": "Women / Rep (%)", "fr": "Femmes / Rép. (%)", "type": "pct"},
                    {"en": "Indigenous / WFA (%)", "fr": "Autochtones / DMO (%)", "type": "pct"},
                    {"en": "Disability (%)", "fr": "Handicap (%)", "type": "pct"},
                    {"en": "Visible minorities (%)", "fr": "Minorités visibles (%)", "type": "pct"},
                    {"en": "Source", "fr": "Source", "type": "text"},
                ],
                "rows": ex_equity,
            },
            "tbs_ex_region_province_fol": {
                "titleEn": "TBS Executives (2010 to 2026): Distribution by region, province and first official language",
                "titleFr": "Cadres supérieurs du SCT (2010 à 2026) : répartition par région, province et première langue officielle",
                "subtitleEn": "Published March 2026 Treasury Board executive headcounts across regions, provinces and official languages.",
                "subtitleFr": "Effectifs publiés en mars 2026 par le SCT pour les cadres supérieurs selon la région, la province et la langue officielle.",
                "sourceIds": ["GC-0347", "GC-0348", "GC-0351"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/c5823d28-66a3-485a-b7c1-f0789e18954c",
                "sourceLabelEn": "TBS Open Data: Population of the Federal Public Service by Executive Level",
                "sourceLabelFr": "Données ouvertes du SCT : Effectif de la fonction publique fédérale par niveau de cadre",
                "csvPath": "data/wave4-tbs-employers-2026-12/tbs-executives-levels-region-fol-wfa.csv",
                "noteEn": "Full 2010 to 2026 annual series including Non-EX counts is in the CSV download.",
                "noteFr": "La série annuelle complète de 2010 à 2026 incluant les non-cadres figure dans le fichier CSV.",
                "filterCol": 1,
                "filterLabelEn": "Breakdown dimension",
                "filterLabelFr": "Dimension",
                "filter2Col": 0,
                "filter2LabelEn": "Year",
                "filter2LabelFr": "Année",
                "filter2Default": "2026",
                "labelCol": 2,
                "barCol": 4,
                "cols": [
                    {"en": "Year", "fr": "Année", "type": "year"},
                    {"en": "Dimension", "fr": "Dimension", "type": "text"},
                    {"en": "Region / Province / FOL", "fr": "Région / Province / PLO", "type": "text"},
                    {"en": "Executive level", "fr": "Niveau EX", "type": "text"},
                    {"en": "Employees", "fr": "Employés", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": ex_reg_fol,
            },
            "tbs_ex_by_department": {
                "titleEn": "TBS March 2026: Executive and Non-Executive headcounts by department (2020 to 2026)",
                "titleFr": "SCT mars 2026 : effectifs des cadres supérieurs et non-cadres par ministère (2020 à 2026)",
                "subtitleEn": "Departmental headcounts by EX-01 to EX-05 and Non-EX levels across federal organizations.",
                "subtitleFr": "Effectifs ministériels par niveau EX-01 à EX-05 et non-cadres dans les organismes fédéraux.",
                "sourceIds": ["GC-0295", "GC-0296"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/c5823d28-66a3-485a-b7c1-f0789e18954c",
                "sourceLabelEn": "TBS Open Data: Population by Department and Executive Level (March 2026)",
                "sourceLabelFr": "Données ouvertes du SCT : Effectif par ministère et niveau de cadre (mars 2026)",
                "csvPath": "data/wave4-tbs-employers-2026-12/tbs-executives-levels-region-fol-wfa.csv",
                "noteEn": "Full 2010 to 2026 annual series is in the CSV download.",
                "noteFr": "La série complète de 2010 à 2026 est disponible dans le fichier CSV.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filter2Col": 1,
                "filter2LabelEn": "Year",
                "filter2LabelFr": "Année",
                "filter2Default": "2026",
                "labelCol": 2,
                "barCol": 3,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Year", "fr": "Année", "type": "year"},
                    {"en": "Executive level", "fr": "Niveau EX", "type": "text"},
                    {"en": "Employees", "fr": "Employés", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": ex_dept,
            },
            "tbs_dept_women_2025": {
                "titleEn": "TBS Departmental Representation (2025): Women vs Workforce Availability across 72 organizations",
                "titleFr": "Représentation ministérielle du SCT (2025) : femmes par rapport à la disponibilité de la main-d'œuvre (72 organismes)",
                "subtitleEn": "Cross-placed March 31, 2025 departmental representation, population and workforce availability benchmarks for women, plus ISC 2021 to 2025 trend.",
                "subtitleFr": "Représentation ministérielle au 31 mars 2025, effectifs et disponibilité de la main-d'œuvre pour les femmes, plus la tendance SAC 2021 à 2025.",
                "sourceIds": ["GC-0341"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics.html",
                "sourceLabelEn": "TBS Diversity and Inclusion Statistics (March 31, 2025)",
                "sourceLabelFr": "Statistiques sur la diversité et l'inclusion du SCT (31 mars 2025)",
                "csvPath": "data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv",
                "noteEn": "Core Public Administration organizations only. Positive gap indicates representation above WFA; negative indicates below WFA.",
                "noteFr": "Organismes de l'administration publique centrale seulement.",
                "orgCol": 0,
                "filterCol": 1,
                "filterLabelEn": "Year",
                "filterLabelFr": "Année",
                "filterDefault": "2025",
                "labelCol": 0,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Year", "fr": "Année", "type": "year"},
                    {"en": "Total employees", "fr": "Total employés", "type": "num"},
                    {"en": "Women count", "fr": "Effectif femmes", "type": "num"},
                    {"en": "Representation (%)", "fr": "Représentation (%)", "type": "pct"},
                    {"en": "WFA (%)", "fr": "DMO (%)", "type": "pct"},
                    {"en": "Gap vs WFA (pp)", "fr": "Écart c. DMO (pt)", "type": "pp"},
                ],
                "rows": women_compact,
            },
            "tbs_dept_ee_2017_2025": {
                "titleEn": "Representation by department or agency, selected years",
                "titleFr": "Représentation par ministère ou organisme, certaines années",
                "subtitleEn": "Core public administration employee counts and representation, with departmental workforce availability where published. This view shows March 31 snapshots for 2020, 2023, 2024 and 2025.",
                "subtitleFr": "Effectifs et représentation dans l’administration publique centrale, avec la disponibilité de la main-d’œuvre par organisme lorsqu’elle est publiée. Cette vue présente les données au 31 mars pour 2020, 2023, 2024 et 2025.",
                "sourceIds": ["GC-0342"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics.html",
                "sourceLabelEn": "Treasury Board: departmental employment equity tables",
                "sourceLabelFr": "Conseil du Trésor : tableaux ministériels d’équité en matière d’emploi",
                "sourceLinks": [
                    {
                        "labelEn": "Indigenous Peoples",
                        "labelFr": "Autochtones",
                        "urlEn": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-indigenous-peoples-department-agency-departmental-workforce-availability-estimates.html",
                        "urlFr": "https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-autochtones-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html",
                    },
                    {
                        "labelEn": "Persons with disabilities",
                        "labelFr": "Personnes en situation de handicap",
                        "urlEn": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-persons-disabilities-department-agency-departmental-workforce-availability-estimates.html",
                        "urlFr": "https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-personnes-handicapees-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html",
                    },
                    {
                        "labelEn": "Members of visible minorities",
                        "labelFr": "Membres des minorités visibles",
                        "urlEn": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-public-service-representation-members-visible-minority-group-department-agency-departmental-workforce-availability-estimates.html",
                        "urlFr": "https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-membres-minorites-visibles-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html",
                    },
                    {
                        "labelEn": "Black employees (representation only)",
                        "labelFr": "Personnel noir (représentation seulement)",
                        "urlEn": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-members-visible-minorities.html",
                        "urlFr": "https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-membres-minorites-visibles.html",
                    },
                ],
                "csvPath": "data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv",
                "noteEn": "Representation figures reflect voluntary self-identification. Missing or suppressed values are unavailable, not zero. The basis for workforce availability can change across years. No separate availability figure is published for Black employees.",
                "noteFr": "Les chiffres de représentation reposent sur l’autodéclaration volontaire. Les valeurs manquantes ou supprimées ne sont pas des zéros. La base utilisée pour estimer la disponibilité peut changer d’une année à l’autre. Aucun chiffre de disponibilité distinct n’est publié pour le personnel noir.",
                "orgCol": 0,
                "filterCol": 2,
                "filterLabelEn": "Equity group",
                "filterLabelFr": "Groupe d'équité",
                "filter2Col": 1,
                "filter2LabelEn": "Year",
                "filter2LabelFr": "Année",
                "filter2Default": "2025",
                "labelCol": 0,
                "barCol": 5,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Year", "fr": "Année", "type": "year"},
                    {"en": "Equity group", "fr": "Groupe d'équité", "type": "text"},
                    {"en": "Total employees", "fr": "Total employés", "type": "num"},
                    {"en": "Group count", "fr": "Effectif groupe", "type": "num"},
                    {"en": "Representation (%)", "fr": "Représentation (%)", "type": "pct"},
                    {"en": "WFA (%)", "fr": "DMO (%)", "type": "pct"},
                    {"en": "Gap (pp)", "fr": "Écart (pt)", "type": "pp"},
                ],
                "rows": ee_compact,
            },
            "employers_separate_and_dept_ee": {
                "titleEn": "Separate Agencies, Departmental EE Reports & Canadian Armed Forces (distinct military scope)",
                "titleFr": "Organismes distincts, rapports ministériels d'EE et Forces armées canadiennes (portée militaire distincte)",
                "subtitleEn": "Verified employer-published EE series for CSE, CSIS, CSPS, VAC, DND (civilian), SSC, CRA/CFIA/NRC/Parks (from departmental-ee-series.csv) and CAF (military).",
                "subtitleFr": "Séries vérifiées publiées par les employeurs : CST, SCRS, EFPC, ACC, MDN (civils), SPC, organismes distincts et FAC (militaires).",
                "sourceIds": ["GC-0381", "GC-0382", "GC-0383", "GC-0390", "GC-0392", "GC-0393", "GC-0406", "GC-0407", "GC-0409", "GC-0410", "GC-0411", "GC-0416", "GC-0417"],
                "sourceUrl": "https://open.canada.ca/",
                "sourceLabelEn": "Employer-published Employment Equity Open Data (CSE, CSIS, CSPS, VAC, DND, SSC, CAF)",
                "sourceLabelFr": "Données ouvertes d'équité publiées par les employeurs (CST, SCRS, EFPC, ACC, MDN, SPC, FAC)",
                "csvPath": "data/wave4-tbs-employers-2026-12/separate-and-departmental-employers-ee.csv",
                "noteEn": "Employer scope is explicitly labelled on every row. Canadian Armed Forces (GC-0417) covers military personnel and is kept separate from civilian DND and the Core Public Administration.",
                "noteFr": "La portée de chaque employeur est indiquée sur chaque ligne. Les Forces armées canadiennes (GC-0417) couvrent le personnel militaire et demeurent distinctes du personnel civil du MDN et de l'APC.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Employer / Organization",
                "filterLabelFr": "Employeur / Organisme",
                "labelCol": 3,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Employer scope", "fr": "Portée de l'employeur", "type": "text"},
                    {"en": "Period", "fr": "Période", "type": "year"},
                    {"en": "Group / Category", "fr": "Groupe / Catégorie", "type": "text"},
                    {"en": "Representation (%)", "fr": "Représentation (%)", "type": "pct"},
                    {"en": "WFA (%)", "fr": "DMO (%)", "type": "pct"},
                    {"en": "Gap (pp)", "fr": "Écart (pt)", "type": "pp"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": emp_compact,
            },
        },
    }

    write_checked(
        OUT_DIR / "wave4-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(
        f"Wave 4 OK: ex={len(ex_full)}, dept_rep={len(drep_full)}, employers={len(emp_full)}"
    )


if __name__ == "__main__":
    main()
