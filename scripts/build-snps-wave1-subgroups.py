#!/usr/bin/env python3
"""Build verified bilingual Wave 1 SNPS 2023 and 2025 subgroup and multi-cycle datasets.

Inputs (all hash-verified official PSC open data hosted in data/register-gaps-2026-11):
  SNPS 2025:
    GC-0143 cfppsc_snps01-1.csv.gz  (All respondents by department)
    GC-0146 cfppsc_snps04-1.csv.gz  (Visible minorities by department)
    GC-0147 cfppsc_snps05-1.csv.gz  (Indigenous Peoples by department)
    GC-0161 cfppsc_snps18.csv.gz    (Sexual orientation by department)
    GC-0162 cfppsc_snps19.csv.gz    (Gender identity by department)
    GC-0165 cfppsc_snps22.csv.gz    (Visible minority subgroup by department)
    GC-0166 cfppsc_snps23.csv.gz    (Indigenous subgroup by department)
    GC-0167 cfppsc_snps24.csv.gz    (Type of disability by department)
  SNPS 2023:
    GC-0121 cfppsc_snps01.csv.gz    (All respondents by department)
    GC-0124 cfppsc_snps04.csv.gz    (Visible minorities by department)
    GC-0125 cfppsc_snps05.csv.gz    (Indigenous Peoples by department)
    GC-0141 cfppsc_snps22.csv.gz    (Indigenous subgroup by department, cp1252)

Method (exact match to data/snps-2025-by-organization.json and pride-fierte/data/snps-sogi.json):
  - Weighted percentages rounded half-up to whole percent.
  - For 2025 all-respondent STA_14A, use the published weighted Yes share at every base.
  - Otherwise, when weighted base >= 2000, compute 100 * count / total; for smaller bases sum published weighted shares * 100.
  - "Don't know" remains in the denominator.
  - Missing or suppressed cells remain empty/null and are never set to zero.
  - Run with --check to verify generated outputs are up to date and exact.
"""
import argparse
import csv
import gzip
import io
import json
import pathlib
import sys
from decimal import Decimal, ROUND_HALF_UP

ROOT = pathlib.Path(__file__).resolve().parent.parent
RG = ROOT
OUT = ROOT / "data/snps-wave1-2026-12"

SNPS25_URL = "https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22"
SNPS25_URL_FR = "https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22"
SNPS23_URL = "https://open.canada.ca/data/en/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039"
SNPS23_URL_FR = "https://ouvert.canada.ca/data/fr/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039"

FILES = {
    "s25_all": ("GC-0143", "data/register-gaps-2026-11/u-19392a36dfbfdff8/cfppsc_snps01-1.csv.gz"),
    "s25_vm": ("GC-0146", "data/register-gaps-2026-11/u-def38a8a1ff025f7/cfppsc_snps04-1.csv.gz"),
    "s25_ind": ("GC-0147", "data/register-gaps-2026-11/u-6737bbc4706467bd/cfppsc_snps05-1.csv.gz"),
    "s25_orient": ("GC-0161", "data/register-gaps-2026-11/u-1f6059cc279a04b5/cfppsc_snps18.csv.gz"),
    "s25_ident": ("GC-0162", "data/register-gaps-2026-11/u-969fabf4c089fd6c/cfppsc_snps19.csv.gz"),
    "s25_vmsub": ("GC-0165", "data/register-gaps-2026-11/u-ef5190c33dd0919e/cfppsc_snps22.csv.gz"),
    "s25_indsub": ("GC-0166", "data/register-gaps-2026-11/u-041b1683aef966ce/cfppsc_snps23.csv.gz"),
    "s25_dis": ("GC-0167", "data/register-gaps-2026-11/u-1f2f11c08dc5336e/cfppsc_snps24.csv.gz"),
    "s23_all": ("GC-0121", "data/register-gaps-2026-11/u-0d1714fcf66e9f7e/cfppsc_snps01.csv.gz"),
    "s23_vm": ("GC-0124", "data/register-gaps-2026-11/u-9c0b3b0ec64c027c/cfppsc_snps04.csv.gz"),
    "s23_ind": ("GC-0125", "data/register-gaps-2026-11/u-b516add77198baf7/cfppsc_snps05.csv.gz"),
    "s23_indsub": ("GC-0141", "data/register-gaps-2026-11/u-bedc88b4193d6239/cfppsc_snps22.csv.gz"),
}

PS25 = "Federal Public Service"
PS23 = "Federal public service"
PS_FR = "Fonction publique fédérale"
LARGE = 2000
AGREE = ["To a moderate extent", "To a great extent"]

ORG_CANON = {
    "Federal public service": PS25,
    "Office of the Chief Electoral Officer (Elections Canada)": "Office of the Chief Electoral Officer",
}

Q25_ORDER = ["STA_14A", "STA_13", "STA_01E", "STA_01F", "STA_01A", "STA_09C", "STA_04"]
Q25_DEFS = {
    "STA_14A": (
        ["Yes"], "neg",
        "Experienced staffing biases or barriers",
        "Préjugés ou obstacles vécus dans un processus de dotation",
        "Respondents who took part in an advertised staffing process",
        "Personnes ayant participé à un processus de dotation annoncé",
    ),
    "STA_13": (
        ["Yes"], "pos",
        "Staffing processes reduce or eliminate biases and barriers",
        "Les processus de dotation réduisent ou éliminent les préjugés et obstacles",
        "All respondents",
        "Tous les répondants",
    ),
    "STA_01E": (
        AGREE, "pos",
        "Selection for a position in work unit is done fairly",
        "La sélection dans l'unité de travail est équitable",
        "All respondents who answered",
        "Répondants qui ont répondu",
    ),
    "STA_01F": (
        AGREE, "pos",
        "Non-advertised appointments in work unit are done fairly",
        "Les nominations non annoncées dans l'unité de travail sont équitables",
        "All respondents who answered",
        "Répondants qui ont répondu",
    ),
    "STA_01A": (
        AGREE, "pos",
        "Staffing in work unit is carried out transparently",
        "La dotation dans l'unité de travail est menée de manière transparente",
        "All respondents who answered",
        "Répondants qui ont répondu",
    ),
    "STA_09C": (
        ["Yes"], "pos",
        "Received an offer of appointment",
        "Ont reçu une offre de nomination",
        "Respondents who took part in a staffing activity",
        "Personnes ayant participé à une activité de dotation",
    ),
    "STA_04": (
        ["Yes"], "pos",
        "Acted in a position for 4 months or longer",
        "Intérim d'au moins 4 mois",
        "All respondents",
        "Tous les répondants",
    ),
}

# Exact SNPS 2023 -> SNPS 2025 crosswalk (6 directly comparable questions)
Q23_TO_25 = {
    "sta_57": "STA_14A",
    "sta_56": "STA_13",
    "sta_10a_e": "STA_01E",
    "sta_10a_a": "STA_01A",
    "sta_38c": "STA_09C",
    "sta_20": "STA_04",
}
Q23_ORDER = ["STA_14A", "STA_13", "STA_01E", "STA_01A", "STA_09C", "STA_04"]
Q23_ANS = {q23: Q25_DEFS[q25][0] for q23, q25 in Q23_TO_25.items()}

IND_SUB_NORM = {
    "First Nations (North American Indian)": "First Nations",
    "First Nations": "First Nations",
    "Inuk (Inuit)": "Inuk (Inuit)",
    "Métis": "Métis",
    "Yes, but prefer not to specify": "Yes, but prefer not to specify",
    "Prefer not to say": "Prefer not to say",
}
IND_SUB_FR = {
    "First Nations": "Premières Nations",
    "Inuk (Inuit)": "Inuk (Inuit)",
    "Métis": "Métis",
    "Yes, but prefer not to specify": "Oui, mais préfère ne pas préciser",
    "Prefer not to say": "Préfère ne pas répondre",
}


def read_gz_rows(rel_path):
    raw = gzip.open(RG / rel_path, "rb").read()
    try:
        txt = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        txt = raw.decode("cp1252")
    assert "\ufffd" not in txt, f"Encoding replacement char found in {rel_path}"
    return list(csv.DictReader(io.StringIO(txt)))


def num(val):
    s = (val or "").strip()
    if not s or s.upper() in ("X", "*", "NA", "N/A", "-"):
        return None
    try:
        return Decimal(s)
    except Exception:
        return None


def share_of(share_sum, count_sum, total):
    if total is None or total <= 0:
        return None
    p = (Decimal(100 * count_sum) / Decimal(total)) if total >= LARGE else (Decimal(100) * share_sum)
    return int(p.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def canon_org(name_en):
    s = (name_en or "").strip()
    return ORG_CANON.get(s, s)


def extract_dataset(rel_path, group_col_e, group_col_f, q_ans_map, q_rename=None, group_norm=None, group_fr_override=None, published_share_questions=()):
    """Return (data, org_fr, group_fr) where data[org_en][group_en][q] = (pct_or_None, total_or_None)."""
    rows = read_gz_rows(rel_path)
    acc = {}
    org_fr = {}
    group_fr = {}

    for r in rows:
        raw_q = (r.get("question") or "").strip()
        q_key = raw_q if raw_q in q_ans_map else raw_q.lower()
        if q_key not in q_ans_map:
            continue
        q_out = q_rename[q_key] if q_rename else q_key

        dept_e = canon_org(r.get("dept_e"))
        dept_f = (r.get("dept_f") or "").strip()
        if dept_e == PS25:
            dept_f = PS_FR
        if dept_e and dept_f:
            org_fr.setdefault(dept_e, dept_f)

        if group_col_e is None:
            g_e, g_f = "All respondents", "Tous les répondants"
        else:
            raw_ge = (r.get(group_col_e) or "").strip()
            raw_gf = (r.get(group_col_f) or "").strip()
            if not raw_ge:
                continue
            g_e = group_norm.get(raw_ge, raw_ge) if group_norm else raw_ge
            g_f = (group_fr_override.get(g_e) if group_fr_override and g_e in group_fr_override else raw_gf)
        group_fr.setdefault(g_e, g_f)

        s = num(r.get("shr_w_resp"))
        n = num(r.get("total_w_resp"))
        if s is None or n is None:
            continue

        cell = acc.setdefault(dept_e, {}).setdefault(g_e, {}).setdefault(q_out, [Decimal(0), 0, None, False])
        qv = (r.get("question_value_e") or "").strip()
        if qv == "All respondents":
            cell[2] = int(n)
        elif qv in q_ans_map[q_key]:
            cell[0] += s
            cell[1] += int(n)
            cell[3] = True

    out = {}
    for dept_e, gmap in acc.items():
        for g_e, qmap in gmap.items():
            for q_out, (sh, cnt, tot, saw_ans) in qmap.items():
                if tot is not None and tot > 0 and saw_ans:
                    pct = (int((100 * sh).quantize(Decimal(1), rounding=ROUND_HALF_UP))
                           if q_out in published_share_questions else share_of(sh, cnt, tot))
                    out.setdefault(dept_e, {}).setdefault(g_e, {})[q_out] = (pct, tot)
    return out, org_fr, group_fr


def write_csv_string(headers, rows):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(headers)
    for row in rows:
        w.writerow(["" if v is None else v for v in row])
    text = buf.getvalue()
    assert "\u2014" not in text, "Em dash found in CSV output"
    assert "\ufffd" not in text, "Replacement character found in CSV output"
    return text


def build_all():
    q25_ans = {q: Q25_DEFS[q][0] for q in Q25_ORDER}

    # Extract all datasets
    all25, fr_a25, _ = extract_dataset(
        FILES["s25_all"][1], None, None, q25_ans, published_share_questions=("STA_14A",)
    )
    vm25, fr_vm25, gfr_vm25 = extract_dataset(FILES["s25_vm"][1], "vismin_fl_e", "vismin_fl_f", q25_ans)
    ind25, fr_ind25, gfr_ind25 = extract_dataset(FILES["s25_ind"][1], "iidflag_e", "iidflag_f", q25_ans)
    orient25, fr_or25, gfr_or25 = extract_dataset(FILES["s25_orient"][1], "gdr_11A_e", "gdr_11A_f", q25_ans)
    ident25, fr_id25, gfr_id25 = extract_dataset(FILES["s25_ident"][1], "gdr_11B_e", "gdr_11B_f", q25_ans)
    vmsub25, fr_vms25, gfr_vms25 = extract_dataset(FILES["s25_vmsub"][1], "pg_05_e", "pg_05_f", q25_ans)
    indsub25, fr_ins25, gfr_ins25 = extract_dataset(
        FILES["s25_indsub"][1], "abm_01_e", "abm_01_f", q25_ans,
        group_norm=IND_SUB_NORM, group_fr_override=IND_SUB_FR
    )
    dis25, fr_dis25, gfr_dis25 = extract_dataset(FILES["s25_dis"][1], "dis_01_e", "dis_01_f", q25_ans)

    all23, fr_a23, _ = extract_dataset(FILES["s23_all"][1], None, None, Q23_ANS, Q23_TO_25)
    vm23, fr_vm23, gfr_vm23 = extract_dataset(FILES["s23_vm"][1], "vismin_fl_e", "vismin_fl_f", Q23_ANS, Q23_TO_25)
    ind23, fr_ind23, gfr_ind23 = extract_dataset(FILES["s23_ind"][1], "iidflag_e", "iidflag_f", Q23_ANS, Q23_TO_25)
    indsub23, fr_ins23, gfr_ins23 = extract_dataset(
        FILES["s23_indsub"][1], "abm_01_e", "abm_01_f", Q23_ANS, Q23_TO_25,
        group_norm=IND_SUB_NORM, group_fr_override=IND_SUB_FR
    )

    # Merge canonical French organization names
    org_fr = {}
    for d in (fr_a25, fr_vm25, fr_ind25, fr_or25, fr_id25, fr_vms25, fr_ins25, fr_dis25, fr_a23, fr_vm23, fr_ind23, fr_ins23):
        for k, v in d.items():
            if k not in org_fr and v:
                org_fr[k] = v
    org_fr[PS25] = PS_FR

    # Independent cross-check against existing data/snps-2025-by-organization.json
    existing_snps = json.loads((ROOT / "data/snps-2025-by-organization.json").read_text())
    fps_existing = existing_snps["orgs"][PS25]
    for q in Q25_ORDER:
        assert all25[PS25]["All respondents"][q][0] == fps_existing["all"][q], f"FPS all mismatch {q}"
        assert vm25[PS25]["Members of Visible Minorities"][q][0] == fps_existing["rac"][q], f"FPS rac mismatch {q}"
        assert ind25[PS25]["Indigenous"][q][0] == fps_existing["ind"][q], f"FPS ind mismatch {q}"
        assert vmsub25[PS25]["Black"][q][0] == fps_existing["black"][q], f"FPS black mismatch {q}"

    outputs = {}

    def build_2025_subgroup_csv(dataset, gfr_map, reg_id, dim_en, dim_fr):
        headers = [
            "register_id", "survey_year", "dimension_en", "dimension_fr",
            "organization_en", "organization_fr", "subgroup_en", "subgroup_fr",
            "question_code", "measure_en", "measure_fr",
            "subgroup_pct", "subgroup_n", "org_all_pct", "org_all_n", "diff_pp",
            "source_url_en", "source_url_fr",
        ]
        rows = []
        orgs = sorted(dataset.keys(), key=lambda x: (0 if x == PS25 else 1, x.lower()))
        for org_e in orgs:
            org_f = org_fr.get(org_e, org_e)
            for grp_e in sorted(dataset[org_e].keys()):
                grp_f = gfr_map.get(grp_e, grp_e)
                for q in Q25_ORDER:
                    if q not in dataset[org_e][grp_e]:
                        continue
                    pct, n = dataset[org_e][grp_e][q]
                    base = all25.get(org_e, {}).get("All respondents", {}).get(q)
                    bpct, bn = (base[0], base[1]) if base else (None, None)
                    diff = (pct - bpct) if (pct is not None and bpct is not None) else None
                    rows.append([
                        reg_id, "2025", dim_en, dim_fr,
                        org_e, org_f, grp_e, grp_f,
                        q, Q25_DEFS[q][2], Q25_DEFS[q][3],
                        pct, n, bpct, bn, diff,
                        SNPS25_URL, SNPS25_URL_FR,
                    ])
        return write_csv_string(headers, rows), len(rows)

    csv_vmsub, n_vmsub = build_2025_subgroup_csv(
        vmsub25, gfr_vms25, "GC-0165", "Visible minority subgroup", "Sous-groupe de minorité visible"
    )
    csv_indsub, n_indsub = build_2025_subgroup_csv(
        indsub25, gfr_ins25, "GC-0166", "Indigenous subgroup", "Sous-groupe autochtone"
    )
    csv_dis, n_dis = build_2025_subgroup_csv(
        dis25, gfr_dis25, "GC-0167", "Type of disability", "Type d'incapacité"
    )
    csv_orient, n_orient = build_2025_subgroup_csv(
        orient25, gfr_or25, "GC-0161", "Sexual orientation", "Orientation sexuelle"
    )
    csv_ident, n_ident = build_2025_subgroup_csv(
        ident25, gfr_id25, "GC-0162", "Gender identity", "Identité de genre"
    )

    outputs["snps-2025-visible-minority-subgroups.csv"] = csv_vmsub
    outputs["snps-2025-indigenous-subgroups.csv"] = csv_indsub
    outputs["snps-2025-disability-types.csv"] = csv_dis
    outputs["snps-2025-sexual-orientation.csv"] = csv_orient
    outputs["snps-2025-gender-identity.csv"] = csv_ident

    # Build 2023 vs 2025 Visible Minorities comparison CSV
    def build_trend_csv(series_specs, reg_ids):
        headers = [
            "register_ids", "organization_en", "organization_fr",
            "group_en", "group_fr", "question_code_2025", "measure_en", "measure_fr",
            "pct_2023", "n_2023", "pct_2025", "n_2025", "change_pp_2023_to_2025",
            "source_2023_en", "source_2025_en",
        ]
        rows = []
        all_orgs = set()
        for _, _, _, d23, _, d25, _ in series_specs:
            all_orgs |= set(d23.keys()) | set(d25.keys())
        orgs = sorted(all_orgs, key=lambda x: (0 if x == PS25 else 1, x.lower()))
        for org_e in orgs:
            org_f = org_fr.get(org_e, org_e)
            for grp_id, grp_en, grp_fr, d23, k23, d25, k25 in series_specs:
                for q in Q23_ORDER:
                    c23 = d23.get(org_e, {}).get(k23, {}).get(q)
                    c25 = d25.get(org_e, {}).get(k25, {}).get(q)
                    if not c23 and not c25:
                        continue
                    p23, n23 = c23 if c23 else (None, None)
                    p25, n25 = c25 if c25 else (None, None)
                    chg = (p25 - p23) if (p23 is not None and p25 is not None) else None
                    rows.append([
                        reg_ids, org_e, org_f,
                        grp_en, grp_fr, q, Q25_DEFS[q][2], Q25_DEFS[q][3],
                        p23, n23, p25, n25, chg,
                        SNPS23_URL, SNPS25_URL,
                    ])
        return write_csv_string(headers, rows), len(rows)

    vm_specs = [
        ("vm", "Racialized (Visible minority)", "Personnes racisées (minorités visibles)", vm23, "Visible minority", vm25, "Members of Visible Minorities"),
        ("nonvm", "Non-racialized (Not a visible minority)", "Personnes non racisées (pas une minorité visible)", vm23, "Not a visible minority", vm25, "Not members of visible minorities"),
        ("all", "All respondents", "Tous les répondants", all23, "All respondents", all25, "All respondents"),
    ]
    csv_vm_trend, n_vm_trend = build_trend_csv(vm_specs, "GC-0124;GC-0146;GC-0121;GC-0143")
    outputs["snps-2023-2025-visible-minorities.csv"] = csv_vm_trend

    ind_specs = [
        ("ind", "Indigenous Peoples", "Peuples autochtones", ind23, "Indigenous identity", ind25, "Indigenous"),
        ("nonind", "Non-Indigenous", "Non-Autochtones", ind23, "Non-Indigenous identity", ind25, "Non-Indigenous"),
        ("fn", "First Nations", "Premières Nations", indsub23, "First Nations", indsub25, "First Nations"),
        ("metis", "Métis", "Métis", indsub23, "Métis", indsub25, "Métis"),
        ("inuit", "Inuk (Inuit)", "Inuk (Inuit)", indsub23, "Inuk (Inuit)", indsub25, "Inuk (Inuit)"),
        ("all", "All respondents", "Tous les répondants", all23, "All respondents", all25, "All respondents"),
    ]
    csv_ind_trend, n_ind_trend = build_trend_csv(ind_specs, "GC-0125;GC-0141;GC-0147;GC-0166;GC-0121;GC-0143")
    outputs["snps-2023-2025-indigenous.csv"] = csv_ind_trend

    # Build compact bilingual runtime JSON for web widgets + department-depth.js
    def pack_dim(dataset, gfr_map, reg_id, csv_name, title_en, title_fr):
        orgs_out = {}
        for org_e, gmap in sorted(dataset.items()):
            packed_g = {}
            for grp_e, qmap in sorted(gmap.items()):
                vals = {q: [qmap[q][0], qmap[q][1]] for q in Q25_ORDER if q in qmap}
                if vals:
                    packed_g[grp_e] = vals
            if packed_g:
                orgs_out[org_e] = packed_g
        return {
            "registerId": reg_id,
            "csv": f"data/snps-wave1-2026-12/{csv_name}",
            "titleEn": title_en,
            "titleFr": title_fr,
            "sourceUrlEn": SNPS25_URL,
            "sourceUrlFr": SNPS25_URL_FR,
            "groupLabelsFr": {k: gfr_map.get(k, k) for k in sorted(gfr_map.keys())},
            "orgs": orgs_out,
        }

    def pack_trend(specs, reg_ids, csv_name, title_en, title_fr):
        all_orgs = set()
        for _, _, _, d23, _, d25, _ in specs:
            all_orgs |= set(d23.keys()) | set(d25.keys())
        orgs_out = {}
        for org_e in sorted(all_orgs):
            packed_g = {}
            for grp_id, grp_en, grp_fr, d23, k23, d25, k25 in specs:
                vals = {}
                for q in Q23_ORDER:
                    c23 = d23.get(org_e, {}).get(k23, {}).get(q)
                    c25 = d25.get(org_e, {}).get(k25, {}).get(q)
                    if c23 or c25:
                        vals[q] = [
                            c23[0] if c23 else None,
                            c23[1] if c23 else None,
                            c25[0] if c25 else None,
                            c25[1] if c25 else None,
                        ]
                if vals:
                    packed_g[grp_en] = vals
            if packed_g:
                orgs_out[org_e] = packed_g
        return {
            "registerIds": reg_ids,
            "csv": f"data/snps-wave1-2026-12/{csv_name}",
            "titleEn": title_en,
            "titleFr": title_fr,
            "source2023En": SNPS23_URL,
            "source2023Fr": SNPS23_URL_FR,
            "source2025En": SNPS25_URL,
            "source2025Fr": SNPS25_URL_FR,
            "groupLabelsFr": {grp_en: grp_fr for _, grp_en, grp_fr, *_ in specs},
            "orgs": orgs_out,
        }

    # Include All respondents 2025 baseline per org for fast gap comparison
    all25_packed = {}
    for org_e, gmap in sorted(all25.items()):
        qmap = gmap.get("All respondents", {})
        if qmap:
            all25_packed[org_e] = {q: [qmap[q][0], qmap[q][1]] for q in Q25_ORDER if q in qmap}

    summary = {
        "schema": 1,
        "generated": "2026-12-07",
        "method": {
            "en": "Published weighted percentages from official Public Service Commission SNPS 2023 and SNPS 2025 open data, rounded half-up to whole percent. Denominators retain 'Don't know'. Suppressed or unpublished cells remain blank/null and are never converted to zero.",
            "fr": "Pourcentages pondérés publiés tirés des données ouvertes officielles du SDIP 2023 et du SDIP 2025 de la Commission de la fonction publique, arrondis au nombre entier le plus proche. Les dénominateurs conservent « Je ne sais pas ». Les cellules supprimées ou non publiées demeurent vides et ne sont jamais remplacées par zéro.",
        },
        "measures": {
            q: {
                "dir": Q25_DEFS[q][1],
                "en": Q25_DEFS[q][2],
                "fr": Q25_DEFS[q][3],
                "baseEn": Q25_DEFS[q][4],
                "baseFr": Q25_DEFS[q][5],
            }
            for q in Q25_ORDER
        },
        "measureOrder": Q25_ORDER,
        "trendMeasureOrder": Q23_ORDER,
        "orgLabelsFr": {k: org_fr[k] for k in sorted(org_fr.keys())},
        "all2025": all25_packed,
        "dimensions": {
            "vmsub": pack_dim(
                vmsub25, gfr_vms25, "GC-0165", "snps-2025-visible-minority-subgroups.csv",
                "SNPS 2025: Staffing perceptions by visible minority subgroup",
                "SDIP 2025 : Perceptions de la dotation selon le sous-groupe de minorité visible",
            ),
            "indsub": pack_dim(
                indsub25, gfr_ins25, "GC-0166", "snps-2025-indigenous-subgroups.csv",
                "SNPS 2025: Staffing perceptions by Indigenous subgroup",
                "SDIP 2025 : Perceptions de la dotation selon le sous-groupe autochtone",
            ),
            "disability": pack_dim(
                dis25, gfr_dis25, "GC-0167", "snps-2025-disability-types.csv",
                "SNPS 2025: Staffing perceptions by type of disability",
                "SDIP 2025 : Perceptions de la dotation selon le type d'incapacité",
            ),
            "orient": pack_dim(
                orient25, gfr_or25, "GC-0161", "snps-2025-sexual-orientation.csv",
                "SNPS 2025: Staffing perceptions by sexual orientation",
                "SDIP 2025 : Perceptions de la dotation selon l'orientation sexuelle",
            ),
            "ident": pack_dim(
                ident25, gfr_id25, "GC-0162", "snps-2025-gender-identity.csv",
                "SNPS 2025: Staffing perceptions by gender identity",
                "SDIP 2025 : Perceptions de la dotation selon l'identité de genre",
            ),
        },
        "trends": {
            "vm_trend": pack_trend(
                vm_specs, "GC-0124;GC-0146;GC-0121;GC-0143", "snps-2023-2025-visible-minorities.csv",
                "SNPS 2023 vs 2025: Racialized (visible minority) staffing perceptions",
                "SDIP 2023 contre 2025 : Perceptions de la dotation des personnes racisées (minorités visibles)",
            ),
            "ind_trend": pack_trend(
                ind_specs, "GC-0125;GC-0141;GC-0147;GC-0166;GC-0121;GC-0143", "snps-2023-2025-indigenous.csv",
                "SNPS 2023 vs 2025: Indigenous and Indigenous subgroup staffing perceptions",
                "SDIP 2023 contre 2025 : Perceptions de la dotation des Autochtones et sous-groupes autochtones",
            ),
        },
        "counts": {
            "vmsub_rows": n_vmsub,
            "indsub_rows": n_indsub,
            "disability_rows": n_dis,
            "orient_rows": n_orient,
            "ident_rows": n_ident,
            "vm_trend_rows": n_vm_trend,
            "ind_trend_rows": n_ind_trend,
        },
    }

    summary_json = json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n"
    assert "\u2014" not in summary_json, "Em dash found in JSON output"
    assert "\ufffd" not in summary_json, "Replacement character found in JSON output"
    outputs["snps-wave1-summary.json"] = summary_json
    return outputs, summary["counts"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Verify outputs match without writing")
    args = parser.parse_args()

    outputs, counts = build_all()
    if args.check:
        mismatches = []
        for fname, content in outputs.items():
            p = OUT / fname
            if not p.exists() or p.read_text(encoding="utf-8") != content:
                mismatches.append(fname)
        if mismatches:
            print("MISMATCH:", mismatches, file=sys.stderr)
            sys.exit(1)
        print("SNPS-WAVE1 CHECK PASS:", counts)
        return

    OUT.mkdir(parents=True, exist_ok=True)
    for fname, content in outputs.items():
        (OUT / fname).write_text(content, encoding="utf-8")
    print("BUILT data/snps-wave1-2026-12/:", json.dumps(counts))
    for fname in sorted(outputs):
        sz = (OUT / fname).stat().st_size
        print(f"  {fname:45s} {sz:9,d} bytes")


if __name__ == "__main__":
    main()
