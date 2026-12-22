#!/usr/bin/env python3
"""Wave 3 builder: Verified PSC staffing flows, AR1/AR2/AR4/AR6, Staffing Dashboard,
Priority Entitlements, DRF indicators, Audits, and PSC Employment Equity Special Studies.

Reads verified repository copies under data/psc/, data/open-canada-2026-11/, and
data/register-gaps-2026-11/. Pure Python stdlib; zero third-party dependencies.
Usage: python3 scripts/build-wave3-psc-staffing.py [--check]
"""
import csv
import gzip
import io
import json
import sys
from collections import defaultdict
from decimal import Decimal, InvalidOperation
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import (
    ROOT,
    clean_text,
    format_csv,
    parse_num,
    read_csv_dicts,
    read_csv_rows,
    read_docx_paragraphs,
    read_docx_tables,
    rebuild_dept_index,
    write_checked,
)

OUT_DIR = ROOT / "data/wave3-psc-staffing-2026-12"

# Exact hosted AR1 source paths (GC-0184 to GC-0218)
AR1_SOURCES = [
    ("GC-0184", "data/psc/ar1a.csv"),
    ("GC-0185", "data/psc/ar1b.csv"),
    ("GC-0186", "data/psc/ar1c.csv"),
    ("GC-0187", "data/psc/CFPPSC_AR1D.csv"),
    ("GC-0188", "data/psc/CFPPSC_AR1E.csv"),
    ("GC-0189", "data/psc/ar1f.csv"),
    ("GC-0190", "data/psc/ar1g.csv"),
    ("GC-0191", "data/psc/ar1h.csv"),
    ("GC-0192", "data/psc/ar1i.csv"),
    ("GC-0193", "data/psc/CFPPSC_AR1J.csv"),
    ("GC-0194", "data/psc/CFPPSC_AR1K.csv"),
    ("GC-0195", "data/psc/ar1l.csv"),
    ("GC-0196", "data/open-canada-2026-11/psc-hiring-staffing-ar1-legacy/psc-ar1m-indeterminate-appointments-by-recruitment-mechanism-to-2018.csv"),
    ("GC-0197", "data/psc/CFPPSC_AR1N.csv"),
    ("GC-0198", "data/psc/CFPPSC_AR1O.csv"),
    ("GC-0199", "data/open-canada-2026-11/psc-hiring-staffing-ar1-legacy/psc-ar1p-staffing-activities-by-type-and-occupational-group-to-2018.csv"),
    ("GC-0200", "data/psc/ar1q.csv"),
    ("GC-0201", "data/psc/CFPPSC_AR1R.csv"),
    ("GC-0202", "data/psc/CFPPSC_AR1S.csv"),
    ("GC-0203", "data/psc/CFPPSC_AR1T.csv"),
    ("GC-0204", "data/psc/CFPPSC_AR1U.csv"),
    ("GC-0205", "data/psc/CFPPSC_AR1V.csv"),
    ("GC-0206", "data/psc/CFPPSC_AR1W.csv"),
    ("GC-0207", "data/psc/CFPPSC_AR1X.csv"),
    ("GC-0208", "data/psc/ar1y.csv"),
    ("GC-0209", "data/psc/ar1aa.csv"),
    ("GC-0210", "data/psc/ar1bb.csv"),
    ("GC-0211", "data/psc/CFPPSC_AR1CC.csv"),
    ("GC-0212", "data/psc/ar1dd.csv"),
    ("GC-0213", "data/psc/CFPPSC_AR1EE.csv"),
    ("GC-0214", "data/psc/ar1ff.csv"),
    ("GC-0215", "data/psc/ar1gg.csv"),
    ("GC-0216", "data/psc/ar1z.csv"),
    ("GC-0217", "data/psc/ar1hh.csv"),
    ("GC-0218", "data/psc/ar1ii.csv"),
]

SRC_AR2B = "data/open-canada-2026-11/psc-population-ar2/psc-ar2b-indeterminate-employees-under-35-share-by-year.csv"
SRC_PSC_EQUITY = "data/psc/psc-equity.json"

DASH_SOURCES = {
    "GC-0228": "data/psc/adv_type.csv",
    "GC-0229": "data/psc/advs.csv",
    "GC-0230": "data/psc/demo_age.csv",
    "GC-0233": "data/psc/demo_group.csv",
    "GC-0234": "data/psc/demo_region.csv",
    "GC-0235": "data/psc/inflow.csv",
    "GC-0236": "data/psc/outflow.csv",
    "GC-0238": "data/psc/reappointments.csv",
    "GC-0239": "data/psc/vha_1.csv",
    "GC-0240": "data/psc/vha_2.csv",
    "GC-0241": "data/psc/vha_3.csv",
    "GC-0242": "data/register-gaps-2026-11/u-febcb0d9da7d25b2/priority.csv.gz",
}

ADV_YEAR_SOURCES = [
    ("GC-0243", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2017-2018.csv"),
    ("GC-0244", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2018-2019.csv"),
    ("GC-0245", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2019-2020.csv"),
    ("GC-0246", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2020-2021.csv"),
    ("GC-0247", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2021-2022.csv"),
    ("GC-0248", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2022-2023.csv"),
    ("GC-0249", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2023-2024.csv"),
    ("GC-0250", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2024-2025.csv"),
    ("GC-0251", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2025-2026.csv"),
    ("GC-0252", "data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2026-2027.csv"),
]

SRC_FSWEP = "data/open-canada-2026-11/psc-fswep-referrals/fswep_depts_ads_referrals_opengov-as-of-october-2-2026-single-tab.csv.gz"
SRC_PRIO_TOT = "data/open-canada-2026-11/psc-priority-entitlements/psc-priority-entitlements-public-service-total.csv"
SRC_PRIO_MED = "data/open-canada-2026-11/psc-priority-entitlements/psc-medically-released-and-surplus-priority-entitlements-vs-appointments.csv"
SRC_DRF_I1 = "data/open-canada-2026-11/psc-drf-indicators/psc-drf-indicator-i1-days-to-complete-external-staffing.csv"
SRC_DRF_I9 = "data/open-canada-2026-11/psc-drf-indicators/psc-drf-indicator-i9-new-hires-under-35.csv"
SRC_DRF_I11 = "data/open-canada-2026-11/psc-drf-indicators/psc-drf-indicator-i11-new-hires-outside-ncr.csv"
SRC_AUDIT_TOOL = "data/open-canada-2026-11/psc-staffing-audit-tool/psc-staffing-audit-tool-appointment-records-2013-2016.csv"
SRC_SWSA = "data/open-canada-2026-11/psc-system-wide-staffing-audit/psc-system-wide-staffing-audit-program-2016.csv"
AR6_SOURCES = [
    ("GC-0262", "data/open-canada-2026-11/psc-applicants-ar6/psc-applications-appointments-nationally-advertised-officer-level-ar6a.csv"),
    ("GC-0263", "data/open-canada-2026-11/psc-applicants-ar6/psc-applications-appointments-nationally-advertised-non-officer-level-ar6b.csv"),
    ("GC-0264", "data/open-canada-2026-11/psc-applicants-ar6/psc-applicants-by-recruitment-program-and-region-ar6c.csv"),
    ("GC-0265", "data/open-canada-2026-11/psc-applicants-ar6/psc-applicants-by-recruitment-program-and-region-ontario-ncr-quebec-ar6d.csv"),
    ("GC-0266", "data/open-canada-2026-11/psc-applicants-ar6/psc-applicants-to-external-advertisements-ar6e.csv"),
]

DOCX_STUDIES = {
    "GC-0297": "data/register-gaps-2026-11/u-34e2d91ff058e7c4/d-i-package-spring-2024-ee-separation-trends-dsad7106-fr-1.docx.gz",
    "GC-0298": "data/register-gaps-2026-11/u-3109e12246ea48d3/separation-trends-for-emloyment-equity-designated-groups-psea-organisatiosn-2020-2021-fr.docx.gz",
    "GC-0299": "data/register-gaps-2026-11/u-1fa25bf59c0927e9/ee-promotion-rate-accessible-version-fr.docx.gz",
    "GC-0300": "data/register-gaps-2026-11/u-5ecbdf180b0ce6c3/employment-equity-promotion-rate-study-three-year-update-fr-2022.docx.gz",
    "GC-0301": "data/register-gaps-2026-11/u-18d24b67f4cc2ba1/employment-equity-promotion-rate-study-five-year-update-2024-fr.docx.gz",
    "GC-0302": "data/register-gaps-2026-11/u-786953b8f8e0be82/non-advertised-appointments-by-employment-equity-designated-group-2020-2021_fr.docx.gz",
    "GC-0303": "data/register-gaps-2026-11/u-67bba186c8e0aa20/non-advertised-appointments-by-ee-group-2013-14-to-2022-23_en.docx.gz",
    "GC-0306": "data/register-gaps-2026-11/u-4fd159d573f41aec/ee-representation-in-acting-appointments-en.docx.gz",
    "GC-0307": "data/register-gaps-2026-11/u-714b3285affd6e53/barrier-indigenous-recruitment-consultation-results-recommendations-fra.docx.gz",
    "GC-0308": "data/register-gaps-2026-11/u-1576c4e92dad7541/di-package-citizenship-analysis-2022-2023_en-1.docx.gz",
    "GC-0309": "data/register-gaps-2026-11/u-46eac694d7ee7576/citizenship-of-applicants-and-external-appointments-period-of-2015-16-to-2020-21_en.docx.gz",
    "GC-0318": "data/register-gaps-2026-11/u-060279e95b3d4d1f/staffing-update-report-april-september-2022-fr-opengov.docx.gz",
    "GC-0319": "data/register-gaps-2026-11/u-78e2664a59e1eacb/accessible-22022-staffing-update-report-october-2021-march-2022-en.docx.gz",
}

FR_GROUP_MAP = {
    "Femmes": ("Women", "Femmes"),
    "Autochtones": ("Indigenous peoples", "Autochtones"),
    "Personnes en situation de handicap": ("Persons with disabilities", "Personnes en situation de handicap"),
    "Membres de minorités visibles": ("Members of visible minorities", "Membres de minorités visibles"),
    "Minorités visibles": ("Visible minorities", "Minorités visibles"),
    "Women": ("Women", "Femmes"),
    "Indigenous peoples": ("Indigenous peoples", "Autochtones"),
    "Persons with disabilities": ("Persons with disabilities", "Personnes en situation de handicap"),
    "Members of visible minorities": ("Members of visible minorities", "Membres de minorités visibles"),
    "All employees": ("All employees", "Tous les employés"),
    "Non-advertised": ("Non-advertised appointments", "Nominations non annoncées"),
    "Advertised": ("Advertised appointments", "Nominations annoncées"),
}


def build_ar1_and_youth():
    """Extract normalized AR1 summary across all 35 hosted AR1 CSVs + AR2b + DRF I9."""
    ar1_full = []
    org_activities = []
    youth_rows = []
    sep_ex_rows = []

    for reg_id, rel in AR1_SOURCES:
        rows = read_csv_rows(ROOT / rel)
        if len(rows) < 2:
            continue
        if reg_id == "GC-0199":
            # The publisher gives this identical key twice, with no disjoint group field.
            # Keep both records in the original CSV. Do not construct a total.
            held = ["2015_2016", "EX - Executive", "EX - Direction", "Promotions", "Promotions"]
            held_counts = [r[5] for r in rows[1:] if r[:5] == held]
            if sorted(held_counts) != ["1", "717"]:
                raise ValueError("GC-0199 historical EX promotion source key changed; review before rebuilding")
            rows = [rows[0]] + [r for r in rows[1:] if r[:5] != held]
        hdr = [clean_text(c).lower() for c in rows[0]]
        n_idx = next((i for i, h in enumerate(hdr) if h in {"n", "count", "number"}), len(hdr) - 1)
        fy_idx = next((i for i, h in enumerate(hdr) if "fiscal" in h or "year" in h), 0)
        org_e_idx = next((i for i, h in enumerate(hdr) if h in {"organization_e", "orgnization_e"}), None)
        org_f_idx = next((i for i, h in enumerate(hdr) if h in {"organization_f", "orgnization_f"}), None)
        desc_e_idx = next((i for i, h in enumerate(hdr) if h == "description_e"), None)
        desc_f_idx = next((i for i, h in enumerate(hdr) if h in {"description_f", "descritpion_f"}), None)

        # Aggregate large regional tables cleanly by fiscal year + primary dimension
        table_code = Path(rel).stem.upper()
        agg = defaultdict(float)
        agg_meta = {}
        for r in rows[1:]:
            if len(r) <= max(n_idx, fy_idx):
                continue
            fy = clean_text(r[fy_idx])
            val = parse_num(r[n_idx])
            if val is None or not fy:
                continue
            dim_e_parts, dim_f_parts = [], []
            for idx, col in enumerate(hdr):
                if idx in {fy_idx, n_idx, desc_e_idx, desc_f_idx} or "month" in col:
                    continue
                if col.endswith("_e"):
                    dim_e_parts.append(clean_text(r[idx]))
                    f_col = col[:-2] + "_f"
                    fi = hdr.index(f_col) if f_col in hdr else None
                    dim_f_parts.append(clean_text(r[fi]) if fi is not None and fi < len(r) else clean_text(r[idx]))
            de = " | ".join(p for p in dim_e_parts if p) or (clean_text(r[desc_e_idx]) if desc_e_idx is not None else table_code)
            df = " | ".join(p for p in dim_f_parts if p) or (clean_text(r[desc_f_idx]) if desc_f_idx is not None else de)
            me = clean_text(r[desc_e_idx]) if desc_e_idx is not None and desc_e_idx < len(r) else "Count"
            mf = clean_text(r[desc_f_idx]) if desc_f_idx is not None and desc_f_idx < len(r) else "Nombre"

            # Keep org-level summaries directly for AR1U and AR1GG (aggregated across regions)
            if reg_id in {"GC-0204", "GC-0215"} and org_e_idx is not None:
                oe = clean_text(r[org_e_idx])
                of = clean_text(r[org_f_idx]) if org_f_idx is not None and org_f_idx < len(r) else oe
                act_idx = next((i for i, h in enumerate(hdr) if "staffing_act" in h and h.endswith("_e")), None)
                act_f_idx = next((i for i, h in enumerate(hdr) if "staffing_act" in h and h.endswith("_f")), None)
                ae = clean_text(r[act_idx]) if act_idx is not None else me
                af = clean_text(r[act_f_idx]) if act_f_idx is not None else mf
                k = (fy, oe, ae)
                agg[k] += val
                agg_meta[k] = (of, af, me, mf)
            elif len(rows) <= 300:
                ar1_full.append([reg_id, table_code, fy, de, df, me, mf, val])
            else:
                # Aggregate huge tables (ar1bb, ar1cc, ar1ff, etc.) by fy + first non-geo dimension
                first_e = dim_e_parts[-1] if dim_e_parts else de
                first_f = dim_f_parts[-1] if dim_f_parts else df
                k = (fy, first_e, me)
                agg[k] += val
                agg_meta[k] = (first_f, mf)

        if reg_id in {"GC-0204", "GC-0215"}:
            for (fy, oe, ae), total in sorted(agg.items()):
                of, af, me, mf = agg_meta[(fy, oe, ae)]
                t_val = int(round(total)) if abs(total - round(total)) < 1e-6 else round(total, 2)
                ar1_full.append([reg_id, table_code, fy, f"{oe} | {ae}", f"{of} | {af}", me, mf, t_val])
                # GC-0204 publishes organization totals (2015-2016 to 2017-2018). GC-0215
                # publishes counts by region only, so later totals are calculated by adding
                # the organization's published regional counts and are labelled as such.
                fy_n = fy.replace("_", "-")
                if reg_id == "GC-0204":
                    org_activities.append([[oe, of], fy_n, [ae, af], t_val, reg_id])
                elif fy_n >= "2018-2019":
                    org_activities.append([[oe, of], fy_n, [ae, af], t_val, ["GC-0215 (calculated: sum of published regional counts)", "GC-0215 (calculé\u00a0: somme des nombres régionaux publiés)"]])
        elif agg:
            for (fy, fe, me), total in sorted(agg.items()):
                ff, mf = agg_meta[(fy, fe, me)]
                t_val = int(round(total)) if abs(total - round(total)) < 1e-6 else round(total, 2)
                ar1_full.append([reg_id, table_code, fy, fe, ff, me, mf, t_val])

        # Populate specialized concise views
        if reg_id in {"GC-0194", "GC-0195", "GC-0218"}:
            for r in rows[1:]:
                if len(r) <= max(n_idx, fy_idx):
                    continue
                fy = clean_text(r[fy_idx])
                val = parse_num(r[n_idx])
                if val is None:
                    continue
                prog_e = clean_text(r[1]) if len(r) > 2 and hdr[1].endswith("_e") else clean_text(r[desc_e_idx] if desc_e_idx is not None else table_code)
                prog_f = clean_text(r[2]) if len(r) > 2 and hdr[2].endswith("_f") else clean_text(r[desc_f_idx] if desc_f_idx is not None else prog_e)
                youth_rows.append([fy, [prog_e, prog_f], ["PSC AR1 student / recruitment appointments", "Nominations d'étudiants / recrutement RA1 de la CFP"], val, reg_id])

        if reg_id in {"GC-0188", "GC-0192", "GC-0205", "GC-0206"}:
            for r in rows[1:]:
                if len(r) <= max(n_idx, fy_idx):
                    continue
                fy = clean_text(r[fy_idx])
                val = parse_num(r[n_idx])
                if val is None:
                    continue
                c_e = " | ".join(clean_text(r[i]) for i, h in enumerate(hdr) if h.endswith("_e") and i != desc_e_idx and clean_text(r[i]))
                c_f = " | ".join(clean_text(r[i]) for i, h in enumerate(hdr) if h.endswith("_f") and i != desc_f_idx and clean_text(r[i]))
                me = clean_text(r[desc_e_idx]) if desc_e_idx is not None else table_code
                mf = clean_text(r[desc_f_idx]) if desc_f_idx is not None else me
                sep_ex_rows.append([fy, [c_e or me, c_f or mf], [me, mf], val, reg_id])

    # AR2b: Under-35 indeterminate share (1996-2025)
    ar2b_rows = read_csv_rows(ROOT / SRC_AR2B)
    for r in ar2b_rows[1:]:
        if len(r) < 4:
            continue
        dt = clean_text(r[0])[:4]
        val = parse_num(r[3])
        if val is not None:
            youth_rows.append([dt, ["Indeterminate employees aged under 35 (%)", "Employés nommés pour une période indéterminée âgés de moins de 35 ans (%)"], ["PSC AR2b long-run youth share", "Part des jeunes à long terme RA2b de la CFP"], val, "GC-0220"])
            ar1_full.append(["GC-0220", "AR2B", dt, clean_text(r[1]), clean_text(r[2]), "Percent", "Pourcentage", val])

    # DRF I9: New hires under 35
    for r in read_csv_rows(ROOT / SRC_DRF_I9)[1:]:
        if len(r) >= 4:
            val = parse_num(r[-1])
            if val is not None:
                youth_rows.append([clean_text(r[0]), [clean_text(r[1]), clean_text(r[2])], ["PSC DRF I9 indicator", "Indicateur CMR I9 de la CFP"], val, "GC-0258"])

    return ar1_full, org_activities, youth_rows, sep_ex_rows


def build_ar4_cross_placed():
    pe = json.loads((ROOT / SRC_PSC_EQUITY).read_text(encoding="utf-8"))
    groups = pe["groups"]
    # Use original PSC percentages, not the pre-rounded dashboard JSON.
    raw = {}
    for filename, descriptions in [
        ("ar4a.csv", {"Percentage of applicants": "Applicants to external advertised processes"}),
        ("ar4b.csv", {"Percentage of Student Applicants": "Student applicants", "Percentage of Student Hires": "Student hires"}),
        ("ar4c.csv", {"Percentage of appointments to the public service": "Appointments (indeterminate or terms of 3 months or more)"}),
    ]:
        with (ROOT / "data/psc" / filename).open(encoding="utf-8-sig", newline="") as stream:
            for row in csv.DictReader(stream):
                fy = (row.get("fiscal_year") or row["FISCAL_YEAR"]).replace("_", "-")
                key = (fy, descriptions[row["description_e"]], row["emp_equity_designated_group_e"])
                if key in raw:
                    raise ValueError(f"Duplicate AR4 source row: {key}")
                value = row["n"].strip()
                raw[key] = float(Decimal(value).quantize(Decimal("0.1"))) if value else None
    full, compact = [], []
    for stage_data, stage_en, stage_fr, register_id in [
        (pe["applicants"], "Applicants to external advertised processes", "Candidatures aux processus externes annoncés", "GC-0223"),
        (pe["appointments"], "Appointments (indeterminate or terms of 3 months or more)", "Nominations (durée indéterminée ou déterminée d’au moins 3 mois)", "GC-0225"),
        (pe["students"]["applicants"], "Student applicants", "Candidatures étudiantes", "GC-0224"),
        (pe["students"]["hires"], "Student hires", "Embauches étudiantes", "GC-0224"),
    ]:
        for fy, gvals in sorted(stage_data.items()):
            for group, val in gvals.items():
                if group not in groups:
                    continue
                en, fr = map(clean_text, groups[group])
                value = raw.pop((fy, stage_en, en))
                full.append([fy, stage_en, stage_fr, en, fr, value, register_id])
                compact.append([fy, [stage_en, stage_fr], [en, fr], value])
    if raw:
        raise ValueError(f"Unmapped AR4 source rows: {len(raw)}")
    return full, compact


def build_dashboard_and_priority():
    full_dash = []
    org_flows = []
    prio_vha_drf = []

    # Inflow & Outflow annual org totals (latest 5 fiscal years in compact, all in CSV)
    for reg_id, flow_en, flow_fr, rel, cat_e_col, cat_f_col in [
        ("GC-0235", "Inflow (hiring)", "Entrées (embauche)", DASH_SOURCES["GC-0235"], "hire_e", "hire_f"),
        ("GC-0236", "Outflow (separations)", "Sorties (cessations d'emploi)", DASH_SOURCES["GC-0236"], "sep_reason_e", "sep_reason_f"),
    ]:
        agg = defaultdict(float)
        fr_names = {}
        for r in read_csv_dicts(ROOT / rel):
            oe = clean_text(r.get("department_e"))
            of = clean_text(r.get("department_f")) or oe
            fy = clean_text(r.get("fiscal_year"))
            ce = clean_text(r.get(cat_e_col))
            cf = clean_text(r.get(cat_f_col)) or ce
            v = parse_num(r.get("qtr_count"))
            if v is None:
                v = parse_num(r.get("count"))
            if oe and fy and v is not None:
                agg[(oe, fy, ce)] += v
                fr_names[(oe, fy, ce)] = (of, cf)
        for (oe, fy, ce), tot in sorted(agg.items()):
            of, cf = fr_names[(oe, fy, ce)]
            t = int(round(tot))
            full_dash.append([reg_id, flow_en, flow_fr, oe, of, fy, ce, cf, t])
            if fy >= "2020-2021":
                org_flows.append([[oe, of], fy, [f"{flow_en}: {ce}", f"{flow_fr} : {cf}"], t, reg_id])

    # Reappointments & Adv_type
    for r in read_csv_dicts(ROOT / DASH_SOURCES["GC-0238"]):
        oe = clean_text(r.get("department_e"))
        of = clean_text(r.get("department_f")) or oe
        fy = clean_text(r.get("Fiscal_Year"))
        v = parse_num(r.get("count"))
        pv = parse_num(r.get("priority_count"))
        if oe and fy and v is not None:
            full_dash.append(["GC-0238", "Reappointments", "Reconductions", oe, of, fy, "Total reappointments", "Total des reconductions", v])
            if pv is not None:
                full_dash.append(["GC-0238", "Reappointments (priority)", "Reconductions (priorité)", oe, of, fy, "Priority reappointments", "Reconductions prioritaires", pv])
            if fy >= "2020-2021":
                org_flows.append([[oe, of], fy, ["Reappointments (total)", "Reconductions (total)"], v, "GC-0238"])

    for r in read_csv_dicts(ROOT / DASH_SOURCES["GC-0228"]):
        oe = clean_text(r.get("department_e"))
        of = clean_text(r.get("department_f")) or oe
        fy = clean_text(r.get("fiscal_year"))
        ae = clean_text(r.get("adv_e"))
        af = clean_text(r.get("adv_f")) or ae
        v = parse_num(r.get("count"))
        if oe and fy and v is not None:
            full_dash.append(["GC-0228", "Process type", "Type de processus", oe, of, fy, ae, af, v])
            if fy >= "2020-2021":
                org_flows.append([[oe, of], fy, [f"Process: {ae}", f"Processus : {af}"], v, "GC-0228"])

    # Aggregate demo_age, demo_group, demo_region, advs into CSV (FPS & latest org summaries)
    for reg_id, label_en, label_fr, rel, dim_e, dim_f in [
        ("GC-0230", "Hiring by age group", "Embauche par groupe d'âge", DASH_SOURCES["GC-0230"], "age_group_e", "age_group_f"),
        ("GC-0233", "Hiring by occupational group", "Embauche par groupe professionnel", DASH_SOURCES["GC-0233"], "class_e", "class_f"),
        ("GC-0234", "Hiring by region", "Embauche par région", DASH_SOURCES["GC-0234"], "region_e", "region_f"),
        ("GC-0229", "Advertisements by program", "Annonces par programme", DASH_SOURCES["GC-0229"], "program_e", "program_f"),
    ]:
        agg = defaultdict(float)
        fr_m = {}
        for r in read_csv_dicts(ROOT / rel):
            if reg_id == "GC-0229" and clean_text(r.get("days_cat_e")) != "Total":
                continue
            oe = clean_text(r.get("department_e"))
            of = clean_text(r.get("department_f")) or oe
            fy = clean_text(r.get("fiscal_year"))
            de = clean_text(r.get(dim_e))
            df = clean_text(r.get(dim_f)) or de
            v = parse_num(r.get("count") or r.get("adv_count") or r.get("n") or 1)
            if oe and fy and de and v is not None and ("Public Service" in oe or fy >= "2022-2023"):
                agg[(oe, fy, de)] += v
                fr_m[(oe, fy, de)] = (of, df)
        for (oe, fy, de), tot in sorted(agg.items()):
            of, df = fr_m[(oe, fy, de)]
            full_dash.append([reg_id, label_en, label_fr, oe, of, fy, de, df, int(round(tot))])

    # A5: preserve the eight documented advertisement analysis holds.
    # Unheld archive counts are calculated file records, not PSC-published totals.
    held_advertisements = {f"GC-{n:04d}" for n in range(244, 252)}
    for reg_id, rel in ADV_YEAR_SOURCES:
        if reg_id in held_advertisements:
            continue
        rows = read_csv_rows(ROOT / rel)
        fy = clean_text(rows[1][0]) if len(rows) > 1 else Path(rel).stem[-9:]
        cnt = max(0, len(rows) - 1)
        full_dash.append([reg_id, "Job advertisements archive", "Archives des annonces d'emploi", "Public Service - Total", "Fonction publique - Total", fy, "Advertisement file records (calculated)", "Enregistrements du fichier d’annonces (calculé)", cnt])
        prio_vha_drf.append([fy, ["External & internal job advertisements archive", "Archives des annonces d'emploi externes et internes"], ["Advertisement file records (calculated)", "Enregistrements du fichier d’annonces (calculé)"], cnt, reg_id])

    # FSWEP referrals by org (GC-0253)
    fswep_rows = read_csv_rows(ROOT / SRC_FSWEP)
    if len(fswep_rows) > 1:
        fh = [clean_text(c).lower() for c in fswep_rows[0]]
        full_dash.append(["GC-0253", "FSWEP referrals", "Présentation PFETE", "Public Service - Total", "Fonction publique - Total", "2025-2026", "Published FSWEP referral records", "Dossiers de présentation PFETE publiés", len(fswep_rows) - 1])

    # These publisher tables have separate count columns and units.
    for reg_id, count_index in (("GC-0239", 5), ("GC-0240", 6), ("GC-0241", 3)):
        rows = read_csv_rows(ROOT / DASH_SOURCES[reg_id])
        for r in rows[1:]:
            if len(r) <= count_index:
                continue
            fy = clean_text(r[0])
            val = parse_num(r[count_index])
            if not fy or val is None:
                continue
            if reg_id == "GC-0239":
                ce = " | ".join(clean_text(r[i]) for i in (1, 3) if clean_text(r[i]))
                cf = " | ".join(clean_text(r[i]) for i in (2, 4) if clean_text(r[i]))
                measure = ["Published count", "Nombre publié"]
            else:
                ce, cf = clean_text(r[1]), clean_text(r[2])
                measure = [clean_text(r[3]), clean_text(r[4])] if reg_id == "GC-0240" else ["Eligible people", "Personnes admissibles"]
            prio_vha_drf.append([fy, [f"Veterans Hiring Act: {ce}", f"Loi sur l'embauche des anciens combattants : {cf}"], measure, val, reg_id])

    # Priority inventory (GC-0242) + Priority Entitlements (GC-0255, GC-0256)
    p_inv = defaultdict(int)
    p_inv_fr = {}
    for r in read_csv_dicts(ROOT / DASH_SOURCES["GC-0242"]):
        pe_k = clean_text(r.get("province_e"))
        pf_k = clean_text(r.get("province_f")) or pe_k
        v = parse_num(r.get("N"))
        if pe_k and v is not None:
            p_inv[pe_k] += int(v)
            p_inv_fr[pe_k] = pf_k
    for pe_k, tot in sorted(p_inv.items()):
        prio_vha_drf.append(["2026-07", [f"Active priority inventory: {pe_k}", f"Inventaire actif des priorités : {p_inv_fr[pe_k]}"], ["Active priority persons", "Personnes bénéficiaires actives"], tot, "GC-0242"])

    # G06-01: seven publisher appointment cells are held, not corrected.
    # Retain the original CSV, all other measures, and the independent GC-0256 series.
    # The exact raw labels avoid suppressing a different priority type or year.
    held_appointments = {
        ("2020-2021", "Surplus (sec.5)"),
        ("2020-2021", "Disabled employee (sec. 7)"),
        ("2020-2021", "Relocation of spouse (sec. 9)"),
        ("2020-2021", "Reinstatement to higher level (sec. 10)"),
        ("2020-2021", "Medically released CAF not attributable to service (sec 8)"),
        ("2020-2021", "RCMP medically discharged (sec. 7.1)"),
        ("2022-2023", "Surplus (sec.5)"),
    }
    for reg_id, rel in [("GC-0255", SRC_PRIO_TOT), ("GC-0256", SRC_PRIO_MED)]:
        for r in read_csv_dicts(ROOT / rel):
            fy = clean_text(r.get("fiscal_year"))
            te = clean_text(r.get("priority_type_e"))
            tf = clean_text(r.get("priority_type_f")) or te
            de = clean_text(r.get("description_e") or r.get("priority_activity_e"))
            df = clean_text(r.get("description_f") or r.get("priority_activity_f")) or de
            v = parse_num(r.get("n"))
            if reg_id == "GC-0255" and de == "Appointed" and (fy, te) in held_appointments:
                continue
            if fy and v is not None and (reg_id == "GC-0256" or fy >= "2020-2021"):
                prio_vha_drf.append([fy, [te, tf], [de, df], v, reg_id])

    # DRF I1 (Time to Staff median days) & I11 (Outside NCR)
    for r in read_csv_dicts(ROOT / SRC_DRF_I1):
        fy = f"{clean_text(r.get('fiscal_year'))} {clean_text(r.get('quarter'))}".strip()
        med = parse_num(r.get("median"))
        if fy and med is not None:
            prio_vha_drf.append([fy, ["External time to staff (median days)", "Durée d'embauche externe (médiane en jours)"], ["DRF I1 median calendar days", "Médiane CMR I1 en jours civils"], med, "GC-0257"])

    for r in read_csv_rows(ROOT / SRC_DRF_I11)[1:]:
        if len(r) >= 4:
            v = parse_num(r[-1])
            if v is not None:
                prio_vha_drf.append([clean_text(r[0]), [clean_text(r[1]), clean_text(r[2])], ["DRF I11 indicator (%)", "Indicateur CMR I11 (%)"], v, "GC-0259"])

    return full_dash, org_flows, prio_vha_drf


def build_ar6_and_audits():
    full_rows = []
    compact_rows = []
    for reg_id, rel in AR6_SOURCES:
        rows = read_csv_rows(ROOT / rel)
        hdr = [clean_text(c).lower() for c in rows[0]]
        for r in rows[1:]:
            if len(r) < 4:
                continue
            fy = clean_text(r[0])
            if reg_id == "GC-0266":
                # The source already uses percentages; keep its precision.
                try:
                    published = Decimal(str(r[-1]).strip())
                except InvalidOperation as exc:
                    raise ValueError(f"GC-0266 invalid percentage for {fy}: {r[-1]!r}") from exc
                if not published.is_finite() or not 0 <= published <= 100:
                    raise ValueError(f"GC-0266 percentage outside 0 to 100 for {fy}: {r[-1]!r}")
                val = float(published)
            else:
                val = parse_num(r[-1])
            if val is None or not fy:
                continue
            ce = " | ".join(clean_text(r[i]) for i, h in enumerate(hdr) if h.endswith("_e") and i < len(r) and clean_text(r[i]))
            cf = " | ".join(clean_text(r[i]) for i, h in enumerate(hdr) if h.endswith("_f") and i < len(r) and clean_text(r[i]))
            full_rows.append([reg_id, fy, ce, cf, val])
            if fy >= "2018-2019" or reg_id in {"GC-0262", "GC-0263", "GC-0266"}:
                compact_rows.append([fy, [ce, cf or ce], val, reg_id])

    # Staffing Audit Tool (GC-0260): aggregate by audit_year x ad_nonad x int_ext
    sat_agg = defaultdict(int)
    sat_fr = {}
    for r in read_csv_dicts(ROOT / SRC_AUDIT_TOOL):
        yr = clean_text(r.get("audit_year"))
        ce = f"Audit Tool: {clean_text(r.get('int_ext_e'))} / {clean_text(r.get('ad_nonad_e'))}"
        cf = f"Outil de vérification : {clean_text(r.get('int_ext_f'))} / {clean_text(r.get('ad_nonad_f'))}"
        if yr:
            sat_agg[(yr, ce)] += 1
            sat_fr[(yr, ce)] = cf
    for (yr, ce), cnt in sorted(sat_agg.items()):
        full_rows.append(["GC-0260", yr, ce, sat_fr[(yr, ce)], cnt])
        compact_rows.append([yr, [ce, sat_fr[(yr, ce)]], cnt, "GC-0260"])

    # SWSA 2016 (GC-0261): aggregate by type_of_appointment x aos1_conclusion
    swsa_agg = defaultdict(int)
    swsa_fr = {}
    for r in read_csv_dicts(ROOT / SRC_SWSA):
        ce = f"SWSA 2016: {clean_text(r.get('type_of_appointment_e'))} ({clean_text(r.get('position_language_e'))})"
        cf = f"VDP 2016 : {clean_text(r.get('type_of_appointment_f'))} ({clean_text(r.get('position_language_f'))})"
        swsa_agg[ce] += 1
        swsa_fr[ce] = cf
    for ce, cnt in sorted(swsa_agg.items(), key=lambda x: -x[1]):
        full_rows.append(["GC-0261", "2016", ce, swsa_fr[ce], cnt])
        compact_rows.append(["2016", [ce, swsa_fr[ce]], cnt, "GC-0261"])

    return full_rows, compact_rows


def build_special_studies():
    """Extract verified published tables directly from hosted PSC .docx.gz studies."""
    full_rows = []
    compact_rows = []

    study_meta = [
        ("GC-0297", "EE Separation Trends (Spring 2024)", "Tendances des cessations d'emploi des groupes d'EE (printemps 2024)", 0),
        ("GC-0298", "EE Separation Trends (2020-2021)", "Tendances des cessations d'emploi des groupes d'EE (2020-2021)", 0),
        ("GC-0299", "EE Promotion Rate Study (Baseline)", "Étude sur le taux de promotion des groupes d'EE (référence)", 0),
        ("GC-0300", "EE Promotion Rate Study (3-Year Update 2022)", "Étude sur le taux de promotion des groupes d'EE (mise à jour 3 ans, 2022)", 0),
        ("GC-0301", "EE Promotion Rate Study (5-Year Update 2024)", "Étude sur le taux de promotion des groupes d'EE (mise à jour 5 ans, 2024)", 0),
        ("GC-0302", "Non-Advertised Appointments by EE Group (2020-2021)", "Nominations non annoncées par groupe d'EE (2020-2021)", 0),
        ("GC-0303", "Non-Advertised Appointments by EE Group (2013-14 to 2022-23)", "Nominations non annoncées par groupe d'EE (2013-2014 à 2022-2023)", 0),
        ("GC-0306", "EE Representation in Acting Appointments", "Représentation des groupes d'EE dans les nominations intérimaires", 0),
        ("GC-0308", "Citizenship Analysis of Applicants & Appointments (2022-2023)", "Analyse de la citoyenneté des postulants et nominations (2022-2023)", 0),
        ("GC-0309", "Citizenship of Applicants & External Appointments (2015-16 to 2020-21)", "Citoyenneté des postulants et nominations externes (2015-2016 à 2020-2021)", 0),
        ("GC-0318", "Staffing Update Report (Apr-Sep 2022)", "Rapport de mise à jour sur la dotation (avr.-sept. 2022)", 0),
        ("GC-0319", "Staffing Update Report (Oct 2021-Mar 2022)", "Rapport de mise à jour sur la dotation (oct. 2021-mars 2022)", 0),
    ]

    for reg_id, title_en, title_fr, _ in study_meta:
        tbls = read_docx_tables(ROOT / DOCX_STUDIES[reg_id])
        # Extract first 3 tables cleanly into full CSV, and primary summary table into compact view
        for ti, tbl in enumerate(tbls[:3]):
            if len(tbl) < 2:
                continue
            headers = tbl[0]
            for row in tbl[1:]:
                if not row or not row[0]:
                    continue
                lbl = clean_text(row[0])
                lbl_en, lbl_fr = FR_GROUP_MAP.get(lbl, (lbl, lbl))
                # Pull first and last metric columns cleanly
                m1_hdr = clean_text(headers[1]) if len(headers) > 1 else "Metric 1"
                m1_val = clean_text(row[1]) if len(row) > 1 else ""
                m_last_hdr = clean_text(headers[-1]) if len(headers) > 2 else ""
                m_last_val = clean_text(row[-1]) if len(row) > 2 else ""
                full_rows.append([
                    reg_id, title_en, title_fr, f"Table {ti+1}", lbl_en, lbl_fr,
                    m1_hdr, m1_val, m_last_hdr, m_last_val,
                ])
                if ti == 0 and len(compact_rows) < 160:
                    # Parse primary numeric value for optional bar display when percentage
                    pct_val = parse_num(m1_val.replace(",", ".")) if "%" in m1_val else parse_num(m_last_val.replace(",", ".")) if "%" in m_last_val else None
                    compact_rows.append([
                        [title_en, title_fr],
                        [lbl_en, lbl_fr],
                        f"{m1_hdr}: {m1_val}" if m1_val else "",
                        f"{m_last_hdr}: {m_last_val}" if m_last_val else "",
                        pct_val,
                        reg_id,
                    ])

    # GC-0307: Barriers to Indigenous Recruitment Consultation (narrative recommendations)
    paras = read_docx_paragraphs(ROOT / DOCX_STUDIES["GC-0307"])
    rec_lines = [p for p in paras if any(k in p.lower() for k in ("recommandation", "obstacle", "autochtone", "recrutement")) and 35 < len(p) < 260][:8]
    for i, rec in enumerate(rec_lines, 1):
        full_rows.append([
            "GC-0307",
            "Barriers to Indigenous Recruitment Consultation",
            "Consultation sur les obstacles au recrutement des Autochtones",
            f"Finding {i}",
            rec, rec, "Published PSC consultation finding", "Constat publié de consultation de la CFP", "", "",
        ])
        compact_rows.append([
            ["Barriers to Indigenous Recruitment Consultation (PSC)", "Consultation sur les obstacles au recrutement des Autochtones (CFP)"],
            [f"Consultation finding {i}", f"Constat de consultation {i}"],
            rec[:160],
            "GC-0307",
            None,
            "GC-0307",
        ])

    return full_rows, compact_rows


def main():
    check_only = "--check" in sys.argv
    ar1_full, org_activities, youth_rows, sep_ex_rows = build_ar1_and_youth()
    ar4_full, ar4_compact = build_ar4_cross_placed()
    dash_full, org_flows, prio_vha_drf = build_dashboard_and_priority()
    ar6_full, ar6_compact = build_ar6_and_audits()
    studies_full, studies_compact = build_special_studies()

    csv_specs = [
        (
            "psc-ar1-staffing-activities-and-org-flows.csv",
            ["register_id", "table_code", "fiscal_year", "dimension_en", "dimension_fr", "measure_en", "measure_fr", "value"],
            ar1_full,
        ),
        (
            "psc-ar4-equity-funnel-cross-placed.csv",
            ["fiscal_year", "stage_en", "stage_fr", "group_en", "group_fr", "share_pct", "register_ids"],
            ar4_full,
        ),
        (
            "psc-dashboard-inflow-outflow-reappointments-ads.csv",
            ["register_id", "dataset_en", "dataset_fr", "organization_en", "organization_fr", "fiscal_year", "category_en", "category_fr", "count"],
            dash_full,
        ),
        (
            "psc-priority-vha-drf.csv",
            ["period", "category_en", "category_fr", "measure_en", "measure_fr", "published_value", "register_id"],
            [
                [period, *category, *measure, int(value) if value == int(value) else value, source_id]
                for period, category, measure, value, source_id in prio_vha_drf
            ],
        ),
        (
            "psc-ar6-applicants-and-staffing-audits.csv",
            ["register_id", "period", "category_en", "category_fr", "value"],
            ar6_full,
        ),
        (
            "psc-special-studies-ee-separations-acting-nonadv-citizenship.csv",
            ["register_id", "study_en", "study_fr", "source_table", "group_or_row_en", "group_or_row_fr", "metric_1_label", "metric_1_value", "metric_last_label", "metric_last_value"],
            studies_full,
        ),
    ]

    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    summary = {
        "wave": "wave3",
        "generated": "2026-12-07",
        "views": {
            "psc_ar1_org_activities": {
                "titleEn": "PSC AR1: Staffing activities by organization (promotions, acting, external appointments, deployments)",
                "titleFr": "RA1 de la CFP : activités de dotation par organisme (promotions, intérims, embauches externes, mutations)",
                "subtitleEn": "Public Service Commission staffing activity counts by organization, 2015-2016 to 2024-2025.",
                "subtitleFr": "Nombre d'activités de dotation de la Commission de la fonction publique par organisme, 2015-2016 à 2024-2025.",
                "sourceIds": ["GC-0204", "GC-0215"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db",
                "sourceLabelEn": "PSC Open Data: Hiring and Staffing Activities (AR1)",
                "sourceLabelFr": "Données ouvertes de la CFP : Activités d'embauche et de dotation (RA1)",
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-ar1-staffing-activities-and-org-flows.csv",
                "noteEn": "Covers organizations subject to the Public Service Employment Act (PSEA). Separate agencies outside the PSEA are not included. 2015-2016 to 2017-2018 are published organization totals (GC-0204). From 2018-2019, the source (GC-0215) publishes counts by region only, so each count is calculated by adding the organization's published regional counts. No regional count is suppressed in that source.",
                "noteFr": "Couvre les organismes assujettis à la Loi sur l'emploi dans la fonction publique (LEFP). Les organismes distincts non assujettis à la LEFP ne sont pas inclus. De 2015-2016 à 2017-2018, il s'agit des totaux publiés par organisme (GC-0204). À partir de 2018-2019, la source (GC-0215) ne publie que des nombres par région; chaque nombre est donc calculé en additionnant les nombres régionaux publiés de l'organisme. Aucun nombre régional n'est supprimé dans cette source.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filter2Col": 1,
                "filter2LabelEn": "Fiscal year",
                "filter2LabelFr": "Exercice financier",
                "labelCol": 2,
                "barCol": 3,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Fiscal year", "fr": "Exercice", "type": "year"},
                    {"en": "Staffing activity", "fr": "Activité de dotation", "type": "text"},
                    {"en": "Count", "fr": "Nombre", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": org_activities,
            },
            "psc_ar1_students_youth": {
                "titleEn": "PSC Youth & Student Pipelines: Under-35 indeterminate share (1996 to 2025) and student recruitment",
                "titleFr": "Relève et étudiants (CFP) : part des employés permanents de moins de 35 ans (1996 à 2025) et recrutement étudiant",
                "subtitleEn": "Combines AR2b 30-year indeterminate under-35 share, AR1 student programs (FSWEP, CO-OP, RAP) and DRF I9 new hires under 35.",
                "subtitleFr": "Regroupe la série sur 30 ans RA2b (moins de 35 ans), les programmes étudiants RA1 (PFETE, COOP, PAR) et l'indicateur CMR I9.",
                "sourceIds": ["GC-0194", "GC-0195", "GC-0218", "GC-0220", "GC-0258"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db",
                "sourceLabelEn": "PSC Open Data: AR1, AR2b and Departmental Results Framework",
                "sourceLabelFr": "Données ouvertes de la CFP : RA1, RA2b et Cadre ministériel des résultats",
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-ar1-staffing-activities-and-org-flows.csv",
                "noteEn": "AR2b and DRF I9 values are percentages; AR1 student recruitment values are appointment counts.",
                "noteFr": "Les valeurs RA2b et CMR I9 sont des pourcentages; les valeurs RA1 sont des nombres de nominations.",
                "filterCol": 2,
                "filterLabelEn": "Series",
                "filterLabelFr": "Série",
                "labelCol": 0,
                "barCol": 3,
                "cols": [
                    {"en": "Year / Fiscal year", "fr": "Année / Exercice", "type": "year"},
                    {"en": "Program / Indicator", "fr": "Programme / Indicateur", "type": "text"},
                    {"en": "Series", "fr": "Série", "type": "text"},
                    {"en": "Value", "fr": "Valeur", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": youth_rows,
            },
            "psc_ar1_separations_and_ex_lang": {
                "titleEn": "PSC AR1: Separations, advertised vs non-advertised processes, and executive language requirements",
                "titleFr": "RA1 de la CFP : cessations d'emploi, processus annoncés contre non annoncés et exigences linguistiques des cadres",
                "subtitleEn": "Published PSEA separation counts, advertised vs non-advertised splits, and bilingualism requirements for executive appointments.",
                "subtitleFr": "Nombres publiés de cessations d'emploi (LEFP), part des processus non annoncés et exigences de bilinguisme des cadres supérieurs.",
                "sourceIds": ["GC-0188", "GC-0192", "GC-0205", "GC-0206"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db",
                "sourceLabelEn": "PSC Open Data: AR1e, AR1i, AR1v, AR1w",
                "sourceLabelFr": "Données ouvertes de la CFP : RA1e, RA1i, RA1v, RA1w",
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-ar1-staffing-activities-and-org-flows.csv",
                "noteEn": "Values reflect published PSC counts under the PSEA.",
                "noteFr": "Les valeurs reflètent les nombres publiés par la CFP en vertu de la LEFP.",
                "filterCol": 4,
                "filterLabelEn": "Source table",
                "filterLabelFr": "Tableau source",
                "labelCol": 1,
                "barCol": 3,
                "cols": [
                    {"en": "Fiscal year", "fr": "Exercice", "type": "year"},
                    {"en": "Category", "fr": "Catégorie", "type": "text"},
                    {"en": "Measure", "fr": "Indicateur", "type": "text"},
                    {"en": "Count", "fr": "Nombre", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": sep_ex_rows,
            },
            "psc_ar4_equity_funnel": {
                "titleEn": "PSC AR4: Applicants, appointments and student hiring by employment equity group",
                "titleFr": "RA4 de la CFP : candidatures, nominations et embauches étudiantes par groupe d’équité",
                "subtitleEn": "National percentages for four designated groups, 2012–13 to 2022–23. Years vary by measure.",
                "subtitleFr": "Pourcentages nationaux pour quatre groupes désignés, de 2012–2013 à 2022–2023. Les années varient selon la mesure.",
                "sourceIds": ["GC-0223", "GC-0224", "GC-0225"],
                "sourceUrl": "https://www.canada.ca/en/public-service-commission/services/publications/employment-equity-designated-groups-public-service-employment-act.html",
                "sourceLabelEn": "Public Service Commission",
                "sourceLabelFr": "Commission de la fonction publique",
                "sourceLinks": [{"urlEn": "https://www.canada.ca/en/public-service-commission/services/publications/employment-equity-designated-groups-public-service-employment-act.html", "urlFr": "https://www.canada.ca/fr/commission-fonction-publique/services/publications/groupes-vises-equite-matiere-emploi-vertu-loi-emploi.html", "labelEn": "PSC methods and scope", "labelFr": "Méthodes et portée de la CFP"}, {"urlEn": "data/psc/ar4a.csv", "urlFr": "data/psc/ar4a.csv", "labelEn": "AR4A applicants (CSV)", "labelFr": "RA4A, candidatures (CSV)"}, {"urlEn": "data/psc/ar4b.csv", "urlFr": "data/psc/ar4b.csv", "labelEn": "AR4B student applicants and hires (CSV)", "labelFr": "RA4B, candidatures et embauches étudiantes (CSV)"}, {"urlEn": "data/psc/ar4c.csv", "urlFr": "data/psc/ar4c.csv", "labelEn": "AR4C appointments (CSV)", "labelFr": "RA4C, nominations (CSV)"}],
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-ar4-equity-funnel-cross-placed.csv",
                "noteEn": "These are shares within separate measures, not a hiring or conversion rate. Appointments include advertised and non-advertised external processes. The student series is not a FSWEP-only measure. Missing percentages are not zero.",
                "noteFr": "Il s’agit de parts calculées pour des mesures distinctes, et non de taux d’embauche ou de conversion. Les nominations comprennent les processus externes annoncés et non annoncés. La série sur les étudiants ne porte pas uniquement sur le PFETE. Une donnée manquante n’est pas un zéro.",
                "filterCol": 1,
                "filterLabelEn": "Staffing stage",
                "filterLabelFr": "Étape de dotation",
                "filter2Col": 2,
                "filter2LabelEn": "Equity group",
                "filter2LabelFr": "Groupe d'équité",
                "labelCol": 0,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Fiscal year", "fr": "Exercice", "type": "year"},
                    {"en": "Staffing stage", "fr": "Étape de dotation", "type": "text"},
                    {"en": "Equity group", "fr": "Groupe d'équité", "type": "text"},
                    {"en": "Share (%)", "fr": "Part (%)", "type": "pct"},
                ],
                "rows": ar4_compact,
            },
            "psc_dashboard_org_flows": {
                "titleEn": "PSC Staffing Dashboard: Organization-level inflow, outflow, reappointments and advertised vs non-advertised processes",
                "titleFr": "Tableau de bord de la dotation (CFP) : entrées, sorties, reconductions et processus annoncés ou non par organisme",
                "subtitleEn": "Quarterly-aggregated annual hiring, separation reasons, reappointments and process types across federal organizations (2020-21 to 2024-25).",
                "subtitleFr": "Totaux annuels des embauches, motifs de cessation, reconductions et types de processus pour chaque organisme fédéral (2020-2021 à 2024-2025).",
                "sourceIds": ["GC-0228", "GC-0235", "GC-0236", "GC-0238"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/26ffad36-ca9b-431c-8f6d-a6df02665e2c",
                "sourceLabelEn": "PSC Open Data: Staffing Dashboard",
                "sourceLabelFr": "Données ouvertes de la CFP : Tableau de bord de la dotation",
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-dashboard-inflow-outflow-reappointments-ads.csv",
                "noteEn": "Full multi-year history from 2011-12 is included in the downloadable CSV.",
                "noteFr": "L'historique complet depuis 2011-2012 figure dans le fichier CSV téléchargeable.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filter2Col": 1,
                "filter2LabelEn": "Fiscal year",
                "filter2LabelFr": "Exercice",
                "labelCol": 2,
                "barCol": 3,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Fiscal year", "fr": "Exercice", "type": "year"},
                    {"en": "Flow / Process category", "fr": "Flux / Type de processus", "type": "text"},
                    {"en": "Count", "fr": "Nombre", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": org_flows,
            },
            "psc_priority_vha_drf": {
                "titleEn": "PSC Priority Entitlements, Veterans Hiring Act, Time to Staff & Job Advertisements Archive",
                "titleFr": "Droits de priorité (CFP), Loi sur l'embauche des anciens combattants, délais d'embauche et archives des annonces",
                "subtitleEn": "Published priority inventories, medically released & surplus appointments, Veterans Hiring Act counts, median external time to staff, and calculated record counts for the two unheld advertisement files.",
                "subtitleFr": "Inventaires prioritaires, nominations pour raisons médicales ou excédentaires, anciens combattants, délai médian d'embauche externe et nombres calculés d’enregistrements des deux fichiers d’annonces non retenus.",
                "sourceIds": ["GC-0239", "GC-0240", "GC-0241", "GC-0242", "GC-0243", "GC-0252", "GC-0255", "GC-0256", "GC-0257", "GC-0259"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/26ffad36-ca9b-431c-8f6d-a6df02665e2c",
                "sourceLabelEn": "PSC Open Data: Priority Entitlements, VHA & DRF Indicators",
                "sourceLabelFr": "Données ouvertes de la CFP : Droits de priorité, LEAC et indicateurs CMR",
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-priority-vha-drf.csv",
                "noteEn": "External time to staff (GC-0257) is reported in median calendar days; outside-NCR hires (GC-0259) are percentages; other rows are counts. Six appointment cells for 2020-2021 and the surplus appointment cell for 2022-2023 in GC-0255 are held because the published appointment values equal carry-over plus new cases rather than the reconciled appointment flows. These cells are omitted from the analytical table, chart and derived CSV; remaining appointment rows are incomplete and must not be summed as annual totals. The original publisher CSV remains unchanged. No replacement values are inferred. Eight advertisement files (GC-0244 to GC-0251) remain download-only under their existing holds. Counts for GC-0243 and GC-0252 describe archive records, not published staffing totals.",
                "noteFr": "Le délai d'embauche externe (GC-0257) est en jours civils médians; les embauches hors RCN (GC-0259) sont en pourcentage; les autres lignes sont des nombres. Six cellules de nominations de 2020-2021 et la cellule de nominations de fonctionnaires excédentaires de 2022-2023 dans GC-0255 sont retenues, car les valeurs publiées correspondent à la somme des reports et des nouveaux dossiers plutôt qu'aux flux de nominations rapprochés. Ces cellules sont omises du tableau analytique, du graphique et du CSV dérivé; les lignes de nominations restantes sont incomplètes et ne doivent pas être additionnées comme totaux annuels. Le CSV original du producteur demeure inchangé. Aucune valeur de remplacement n'est estimée. Huit fichiers d’annonces (GC-0244 à GC-0251) restent réservés au téléchargement selon les restrictions existantes. Les nombres de GC-0243 et GC-0252 décrivent les enregistrements des archives, et non des totaux de dotation publiés.",
                "filterCol": 4,
                "filterLabelEn": "Source register ID",
                "filterLabelFr": "Identifiant registre",
                "labelCol": 1,
                "barCol": 3,
                "cols": [
                    {"en": "Period", "fr": "Période", "type": "year"},
                    {"en": "Category / Program", "fr": "Catégorie / Programme", "type": "text"},
                    {"en": "Measure", "fr": "Indicateur", "type": "text"},
                    {"en": "Published value", "fr": "Valeur publiée", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": prio_vha_drf,
            },
            "psc_ar6_applicants_and_audits": {
                "titleEn": "PSC data on applications, appointments and staffing audits",
                "titleFr": "Données de la CFP sur les demandes d’emploi, les nominations et les vérifications de la dotation",
                "subtitleEn": "Choose a source to see the years and measures it covers. The years differ across sources. The full CSV includes earlier years not shown in this table.",
                "subtitleFr": "Choisissez une source pour voir les années et les mesures qu’elle couvre. Les années varient selon la source. Le fichier CSV complet comprend des années antérieures qui ne figurent pas dans ce tableau.",
                "sourceIds": ["GC-0260", "GC-0261", "GC-0262", "GC-0263", "GC-0264", "GC-0265", "GC-0266"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db",
                "sourceLabelEn": "PSC Open Data: AR6 Applicants & Staffing Audit Datasets",
                "sourceLabelFr": "Données ouvertes de la CFP : Postulants RA6 et vérifications de la dotation",
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-ar6-applicants-and-staffing-audits.csv",
                "noteEn": "GC-0262 and GC-0263 show counts of advertisements, applications and appointments, plus percentages from other geographic regions. GC-0266 shows each region’s share of applicants to external advertisements, not its appointment rate. The other rows show counts. Do not use these separate totals to calculate an applicant’s chances of appointment.",
                "noteFr": "Les sources GC-0262 et GC-0263 indiquent le nombre d’annonces, de demandes d’emploi et de nominations, ainsi que les pourcentages de demandes ou de nominations provenant d’autres régions. La source GC-0266 indique la part de chaque région parmi les postulants à des annonces externes, et non un taux de nomination. Les autres lignes indiquent des nombres. N’utilisez pas ces totaux distincts pour calculer les chances de nomination d’une personne.",
                "filterCol": 3,
                "filterLabelEn": "Source register ID",
                "filterLabelFr": "Identifiant registre",
                "labelCol": 1,
                "noVisual": True,
                "cols": [
                    {"en": "Period", "fr": "Période", "type": "year"},
                    {"en": "Category / Region", "fr": "Catégorie / Région", "type": "text"},
                    {"en": "Value", "fr": "Valeur", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": ar6_compact,
            },
            "psc_special_studies_ee": {
                "titleEn": "PSC Employment Equity Special Studies: Separations, Promotions, Acting, Non-Advertised, Citizenship & Indigenous Recruitment",
                "titleFr": "Études spéciales d'équité de la CFP : cessations, promotions, intérims, nominations non annoncées, citoyenneté et recrutement autochtone",
                "subtitleEn": "Verified published summary tables extracted directly from 13 hosted Public Service Commission research reports and consultation findings.",
                "subtitleFr": "Tableaux sommaires publiés et vérifiés extraits directement de 13 études et consultations hébergées de la Commission de la fonction publique.",
                "sourceIds": ["GC-0297", "GC-0298", "GC-0299", "GC-0300", "GC-0301", "GC-0302", "GC-0303", "GC-0306", "GC-0307", "GC-0308", "GC-0309", "GC-0318", "GC-0319"],
                "sourceUrl": "https://www.canada.ca/en/public-service-commission/services/publications.html",
                "sourceLabelEn": "Public Service Commission of Canada: Research and Statistical Studies",
                "sourceLabelFr": "Commission de la fonction publique du Canada : Études statistiques et recherches",
                "csvPath": "data/wave3-psc-staffing-2026-12/psc-special-studies-ee-separations-acting-nonadv-citizenship.csv",
                "noteEn": "Extracted verbatim from official hosted PSC Word documents; complete multi-table extracts are in the CSV download.",
                "noteFr": "Extraits textuellement des documents Word officiels hébergés de la CFP; les tableaux complets figurent dans le fichier CSV.",
                "filterCol": 0,
                "filterLabelEn": "PSC study",
                "filterLabelFr": "Étude de la CFP",
                "labelCol": 1,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Study", "fr": "Étude", "type": "text"},
                    {"en": "Group / Row", "fr": "Groupe / Ligne", "type": "text"},
                    {"en": "First published column", "fr": "Première colonne publiée", "type": "text"},
                    {"en": "Latest / comparison column", "fr": "Dernière colonne / comparaison", "type": "text"},
                    {"en": "Headline (%)", "fr": "Indicateur (%)", "type": "pct"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": studies_compact,
            },
        },
    }

    write_checked(
        OUT_DIR / "wave3-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(
        f"Wave 3 OK: ar1={len(ar1_full)}, ar4={len(ar4_full)}, dash={len(dash_full)}, "
        f"ar6_audits={len(ar6_full)}, studies={len(studies_full)}"
    )


if __name__ == "__main__":
    main()
