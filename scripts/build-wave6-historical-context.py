#!/usr/bin/env python3
"""Wave 6 builder: Verified SNPS 2025 contextual demographic cuts (FOL, Region, Age,
Years of Service, Tenure, Diploma, Marital Status, Family Status, Religion),
SNPS 2018 / SNPS 2021 / SoS 2017 / SNPS 2023 historical staffing baselines,
Historical PSES 2008 / 2011 / 2017 baselines, and ADAI Annex D accountability tables.

Pure Python stdlib; zero third-party dependencies.
Usage: python3 scripts/build-wave6-historical-context.py [--check]
"""
import csv
import gzip
import io
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import (
    pses_2011_full_titles,
    pses_2017_full_titles,
    pses_2017_question_labels,
    pses_2011_question_labels,
    ROOT,
    clean_text,
    format_csv,
    parse_num,
    read_csv_dicts,
    read_csv_rows,
    read_docx_tables,
    rebuild_dept_index,
    write_checked,
)

OUT_DIR = ROOT / "data/wave6-historical-2026-12"

# SNPS 2025 contextual demographic cuts (GC-0148 to GC-0164)
SNPS25_CTX = [
    ("GC-0148", "First official language", "Première langue officielle", "data/register-gaps-2026-11/u-72df45eec3f70037/cfppsc_snps06-1.csv.gz"),
    ("GC-0149", "Region of work", "Région de travail", "data/register-gaps-2026-11/u-507c208ddd7fd708/cfppsc_snps07-1.csv.gz"),
    ("GC-0151", "Age group", "Groupe d'âge", "data/register-gaps-2026-11/u-02b6a6a4e9c7c458/cfppsc_snps09-1.csv.gz"),
    ("GC-0152", "Years of service", "Années de service", "data/register-gaps-2026-11/u-fc601d99660dfcb7/cfppsc_snps10-1.csv.gz"),
    ("GC-0153", "Tenure", "Durée d'emploi", "data/register-gaps-2026-11/u-6d9725439263051c/cfppsc_snps11-1.csv.gz"),
    ("GC-0159", "Highest diploma / education", "Diplôme le plus élevé", "data/register-gaps-2026-11/u-ea854823bb00eebb/cfppsc_snps16-1.csv.gz"),
    ("GC-0160", "Marital status", "État matrimonial", "data/register-gaps-2026-11/u-90b21f636cb9ff7f/cfppsc_snps17.csv.gz"),
    ("GC-0163", "Family status", "Situation familiale", "data/register-gaps-2026-11/u-96b50a0880847633/cfppsc_snps20.csv.gz"),
    ("GC-0164", "Religion", "Religion", "data/register-gaps-2026-11/u-8ed29b3834efbfe6/cfppsc_snps21.csv.gz"),
]
SNPS25_META = [
    ("GC-0156", "data/register-gaps-2026-11/u-3ae6753daec599c5/cfppsc_snps13-1.csv.gz"),
    ("GC-0157", "data/register-gaps-2026-11/u-fd874e7db3a3dae6/cfppsc_snps14-1.csv.gz"),
    ("GC-0158", "data/register-gaps-2026-11/u-27747a03fba1d21a/cfppsc_snps15-1.csv.gz"),
]

# Historical SNPS 2018, 2021, SoS 2017 & 2023 Age
SNPS18_FILES = [
    ("GC-0084", "SNPS 2018 Overall", "SDIP 2018 Ensemble", "data/register-gaps-2026-11/u-6eed70996b087a2d/CFPPSC_SNPS01.csv.gz"),
    ("GC-0089", "SNPS 2018 FOL", "SDIP 2018 PLO", "data/open-canada-2026-11/snps-2018/CFPPSC_SNPS06.csv.gz"),
    ("GC-0090", "SNPS 2018 Region", "SDIP 2018 Région", "data/open-canada-2026-11/snps-2018/CFPPSC_SNPS07.csv.gz"),
    ("GC-0091", "SNPS 2018 Org Size", "SDIP 2018 Taille", "data/open-canada-2026-11/snps-2018/CFPPSC_SNPS08.csv.gz"),
    ("GC-0092", "SNPS 2018 Age", "SDIP 2018 Âge", "data/open-canada-2026-11/snps-2018/CFPPSC_SNPS09.csv.gz"),
    ("GC-0093", "SNPS 2018 Years of service", "SDIP 2018 Années de service", "data/open-canada-2026-11/snps-2018/CFPPSC_SNPS10.csv.gz"),
    ("GC-0094", "SNPS 2018 Tenure", "SDIP 2018 Durée d'emploi", "data/open-canada-2026-11/snps-2018/CFPPSC_SNPS11.csv.gz"),
    ("GC-0095", "SNPS 2018 Role", "SDIP 2018 Rôle", "data/open-canada-2026-11/snps-2018/CFPPSC_SNPS12.csv.gz"),
    # GC-0096 intentionally held back pending edition discrepancy ruling (canonical SNPS 2018 overall is GC-0084)
    ("GC-0099", "SNPS 2018 FOL & Region", "SDIP 2018 PLO et Région", "data/open-canada-2026-11/snps-2018/snps-2018-by-first-official-language-and-region-v.csv"),
    ("GC-0100", "SNPS 2018 Response Profile", "SDIP 2018 Profil de réponse", "data/open-canada-2026-11/snps-2018/snps-2018-response-profile-data.csv"),
]

SNPS21_FILES = [
    ("GC-0105", "SNPS 2021 By Department", "SDIP 2021 Par ministère", "data/open-canada-2026-11/snps-2021/snps-2021-by-department.csv"),
    ("GC-0110", "SNPS 2021 FOL", "SDIP 2021 PLO", "data/open-canada-2026-11/snps-2021/CFPPSC_SNPS06.csv.gz"),
    ("GC-0111", "SNPS 2021 Region", "SDIP 2021 Région", "data/open-canada-2026-11/snps-2021/CFPPSC_SNPS07.csv.gz"),
    ("GC-0112", "SNPS 2021 Org Size", "SDIP 2021 Taille", "data/open-canada-2026-11/snps-2021/CFPPSC_SNPS08.csv.gz"),
    ("GC-0113", "SNPS 2021 Age", "SDIP 2021 Âge", "data/open-canada-2026-11/snps-2021/CFPPSC_SNPS09.csv.gz"),
    ("GC-0114", "SNPS 2021 Years of service", "SDIP 2021 Années de service", "data/open-canada-2026-11/snps-2021/CFPPSC_SNPS10.csv.gz"),
    ("GC-0115", "SNPS 2021 Tenure", "SDIP 2021 Durée d'emploi", "data/open-canada-2026-11/snps-2021/CFPPSC_SNPS11.csv.gz"),
    ("GC-0116", "SNPS 2021 Visualization", "SDIP 2021 Visualisation", "data/open-canada-2026-11/snps-2021/snps-2021-data-visualization-dataset.csv"),
    ("GC-0117", "SNPS 2021 Response Profile", "SDIP 2021 Profil de réponse", "data/open-canada-2026-11/snps-2021/snps-2021-response-profile-data.csv"),
    ("GC-0120", "SNPS 2021 Education", "SDIP 2021 Études", "data/open-canada-2026-11/snps-2021/CFPPSC_SNPS16.csv.gz"),
]

SRC_SOS17 = "data/open-canada-2026-11/survey-of-staffing-2017/sos-2017-organizational-data-profiles.csv"
SRC_SNPS23_AGE = "data/restored/org/2cbf1fb774a291bb69/accessibility-standards-canada-2f85390e.csv.gz"

# Historical PSES (2008, 2011, 2017)
SRC_PSES_2008 = "data/register-gaps-2026-11/u-60de0d1d997e7577/2008_results-resultats.csv.gz"
SRC_PSES_2011 = "data/public-source-archive-2026-11-24/pses2011-overall.csv"
SRC_PSES_2017 = "data/register-gaps-2026-11/u-dda73ba98ab67f4d/2017_PSES_SAFF_Subset-1_Sous-ensemble-1.csv.gz"

# Word reports (SNPS 2021 EE/PwD + ADAI Annex D)
DOCX_HIST = [
    ("GC-0177", "2021 SNPS EE Thematic Report", "Rapport thématique EE du SDIP 2021", "data/register-gaps-2026-11/u-cfdc7ebb5c6d7397/2021-snps-ee-thematic-report-fr.docx.gz"),
    ("GC-0178", "2021 SNPS Persons with Disabilities Report", "Rapport du SDIP 2021 sur les personnes en situation de handicap", "data/register-gaps-2026-11/u-1b98bad6e48288cd/2021-snps-pwd-fra.docx.gz"),
    ("GC-0179", "2021 SNPS Presentation", "Présentation du SDIP 2021", "data/register-gaps-2026-11/u-3c8f5ada29a929fc/accessible-22007-2021-snps-presentation-en.docx.gz"),
    ("GC-0181", "2022 SSD Annual Questionnaire Results", "Résultats du questionnaire annuel 2022", "data/register-gaps-2026-11/u-06307e940be2ede1/accessible-23001-ssd-annual-questionnaire-results-2022-opengov-fr.docx.gz"),
    ("GC-0313", "ADAI Annex D Organizational Reporting (2019-20)", "Rapports organisationnels Annexe D IDRN (2019-2020)", "data/register-gaps-2026-11/u-5676d0f7f7980e27/2019-2020-findings-from-the-organizational-reporting-regarding-annex-d-adai-moc-accessible-word.docx.gz"),
    ("GC-0314", "ADAI Annex D Organizational Reporting (2020-21)", "Rapports organisationnels Annexe D IDRN (2020-2021)", "data/register-gaps-2026-11/u-2f8c44b0674e9b44/2020-2021-resultats-concernant-les-rapports-organisationnels-annex-d-open-gov-word-version-fr.docx.gz"),
    ("GC-0316", "ADAI Annex D Organizational Reporting (2017-18)", "Rapports organisationnels Annexe D IDRN (2017-2018)", "data/register-gaps-2026-11/u-28ba3e1d879affa7/2017-2018findingsfromorganizationalaccessibledeck-fra.docx.gz"),
]

SNPS25_MEASURES = {
    "STA_01A": ("Staffing transparency", "Transparence de la dotation", {"Strongly agree", "Somewhat agree"}),
    "STA_01E": ("Fairness of selection", "Équité de la sélection", {"Strongly agree", "Somewhat agree"}),
    "STA_01F": ("Fairness of non-advertised appointments", "Équité des nominations non annoncées", {"Strongly agree", "Somewhat agree"}),
    "STA_04": ("Acted 4 months or more", "Intérim de 4 mois ou plus", {"Yes"}),
    "STA_09C": ("Received a job offer", "A reçu une offre d'emploi", {"Yes"}),
    "STA_13": ("Staffing reduces barriers", "La dotation réduit les obstacles", {"To a great extent", "To a moderate extent", "Strongly agree", "Somewhat agree"}),
    "STA_14A": ("Experienced staffing biases or barriers", "A vécu des préjugés ou obstacles de dotation", {"Yes"}),
}


def iter_csv_gz(rel):
    p = ROOT / rel
    raw = gzip.open(p, "rb").read() if p.suffix == ".gz" else p.read_bytes()
    try:
        txt = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        txt = raw.decode("cp1252", errors="replace")
    yield from csv.reader(io.StringIO(txt))


def build_snps25_contextual():
    # Touch metadata tables to verify readability
    for _rid, mpath in SNPS25_META:
        _ = next(iter_csv_gz(mpath), None)

    full_rows = []
    compact_fps = []

    for reg_id, dim_en, dim_fr, rel in SNPS25_CTX:
        it = iter_csv_gz(rel)
        hdr = next(it, [])
        if len(hdr) < 9:
            continue
        # Schema: dept_f, dept_e, <dim>_f, <dim>_e, question, qval_f, qval_e, shr_w_resp, total_w_resp
        # Aggregate affirmative response options for FPS rows (and key large orgs in CSV)
        sums = defaultdict(lambda: [0.0, None, "", ""])
        for r in it:
            if len(r) < 9:
                continue
            q = clean_text(r[4])
            if q not in SNPS25_MEASURES:
                continue
            de = clean_text(r[1])
            is_fps = de.lower() == "federal public service"
            if not is_fps:
                continue
            qv_e = clean_text(r[6])
            aff_set = SNPS25_MEASURES[q][2]
            if qv_e not in aff_set:
                continue
            shr = parse_num(r[7])
            tot = parse_num(r[8])
            if shr is None:
                continue
            gf = clean_text(r[2])
            ge = clean_text(r[3])
            k = (de, ge, q)
            sums[k][0] += shr * 100.0 if shr <= 1.0001 else shr
            sums[k][1] = tot
            sums[k][2] = clean_text(r[0])
            sums[k][3] = gf
        for (de, ge, q), (pct_sum, tot, df, gf) in sorted(sums.items()):
            pct = round(pct_sum, 1)
            me, mf, _ = SNPS25_MEASURES[q]
            full_rows.append([reg_id, "2025", dim_en, dim_fr, de, df, ge, gf, q, me, mf, pct, tot])
            compact_fps.append([
                [dim_en, dim_fr],
                [ge, gf],
                [f"{q}: {me}", f"{q} : {mf}"],
                pct,
                tot,
                reg_id,
            ])

    return full_rows, compact_fps


def build_snps_historical():
    full_rows = []
    compact_rows = []

    # 1. SoS 2017 organizational profiles (GC-0173)
    for r in read_csv_dicts(ROOT / SRC_SOS17):
        oe = clean_text(r.get("organization_e"))
        of = clean_text(r.get("organization_f")) or oe
        cyc = clean_text(r.get("survey_cycle"))
        emp = parse_num(r.get("number_of_employees"))
        resp = parse_num(r.get("total_responses_received"))
        if oe and cyc and resp is not None:
            rate = round((resp / emp) * 100.0, 1) if emp else None
            full_rows.append(["GC-0173", cyc, "Survey of Staffing (SoS)", "Sondage sur la dotation (SD)", oe, of, "Response profile", "Profil de réponse", emp, resp, rate])
            if cyc == "2017":
                compact_rows.append([[oe, of], cyc, ["SoS 2017 response rate (%)", "Taux de réponse SD 2017 (%)"], rate, resp, "GC-0173"])

    # 2. SNPS 2018 & SNPS 2021 FPS + departmental highlights across all hosted files
    for cycle, files in [("2018", SNPS18_FILES), ("2021", SNPS21_FILES)]:
        for reg_id, lbl_e, lbl_f, rel in files:
            it = iter_csv_gz(rel)
            hdr = [clean_text(c).lower() for c in next(it, [])]
            if not hdr:
                continue
            kept = 0
            for r in it:
                if len(r) < 5:
                    continue
                if reg_id in {"GC-0100", "GC-0117"}:
                    # Response profile files
                    oe = clean_text(r[1]) if len(r) > 1 else ""
                    of = clean_text(r[0])
                    v = parse_num(r[-1])
                    if oe and v is not None and kept < 80:
                        full_rows.append([reg_id, cycle, lbl_e, lbl_f, oe, of, "Response profile", "Profil de réponse", None, v, None])
                        kept += 1
                    continue
                de = clean_text(r[1]) if len(r) > 1 else ""
                df = clean_text(r[0])
                if not de:
                    continue
                # Focus FPS rows for demographic cuts; org rows for org report files
                is_fps = "federal public service" in de.lower() or "public service" in de.lower()
                is_org_file = reg_id in {"GC-0096", "GC-0105"}
                if not (is_fps or is_org_file):
                    continue
                # Extract key merit/transparency/fairness affirmative items
                q_idx = next((i for i, h in enumerate(hdr) if h in {"question", "variable_name"}), 2)
                qv_e_idx = next((i for i, h in enumerate(hdr) if "question_value_e" in h), None)
                shr_idx = next((i for i, h in enumerate(hdr) if h in {"shr_w_resp", "shr_resp_e"}), None)
                tot_idx = next((i for i, h in enumerate(hdr) if "total" in h and "resp" in h), None)
                if qv_e_idx is None or shr_idx is None or max(q_idx, qv_e_idx, shr_idx) >= len(r):
                    continue
                qv_e = clean_text(r[qv_e_idx])
                if qv_e not in {"Strongly agree", "Yes", "To a great extent"}:
                    continue
                qcode = clean_text(r[q_idx])
                if qcode.lower() not in {"all_05a", "all_05b", "all_05e", "sta_01a", "sta_01e", "hmn_10", "emp_10", "emp_15a", "emp_15e"}:
                    continue
                shr = parse_num(r[shr_idx], scale_100=True)
                tot = parse_num(r[tot_idx]) if (tot_idx is not None and tot_idx < len(r)) else None
                if shr is None:
                    continue
                cat_e = clean_text(r[3]) if q_idx == 4 and len(r) > 3 else qcode
                cat_f = clean_text(r[2]) if q_idx == 4 and len(r) > 2 else qcode
                full_rows.append([reg_id, cycle, lbl_e, lbl_f, de, df, f"{cat_e} ({qcode}: {qv_e})", f"{cat_f} ({qcode})", None, tot, shr])
                if kept < 45 and (is_fps or qcode.lower() in {"emp_15a", "all_05a", "hmn_10"}):
                    compact_rows.append([[de, df], cycle, [f"{lbl_e}: {cat_e} ({qcode}, {qv_e})", f"{lbl_f} : {cat_f} ({qcode})"], shr, tot, reg_id])
                    kept += 1

    # 3. Verify GC-0129 (SNPS 2023 Age restored org copy)
    it23 = iter_csv_gz(SRC_SNPS23_AGE)
    _ = next(it23, None)
    for r in it23:
        if len(r) >= 9 and clean_text(r[4]) == "STA_01A" and clean_text(r[6]) == "Strongly agree":
            shr = parse_num(r[7], scale_100=True)
            tot = parse_num(r[8])
            if shr is not None:
                full_rows.append(["GC-0129", "2023", "SNPS 2023 Age (ASC)", "SDIP 2023 Âge (NAC)", clean_text(r[1]), clean_text(r[0]), clean_text(r[3]), clean_text(r[2]), None, tot, shr])

    return full_rows, compact_rows


def build_historical_pses_and_reports():
    pses_full = []
    pses_compact = []

    # 1. PSES 2008 (GC-0002): no header row, cols: lvl1..5, year, bycond, demcode, qcode, a1..a7, pos, neu, neg, ...
    it08 = iter_csv_gz(SRC_PSES_2008)
    for r in it08:
        if len(r) < 16:
            continue
        if clean_text(r[0]) == "00" and clean_text(r[1]) == "000" and clean_text(r[6]) == "":
            qc = clean_text(r[8])
            a1 = parse_num(r[9])
            a2 = parse_num(r[10])
            pos = round((a1 or 0) + (a2 or 0), 1) if (a1 is not None and a2 is not None) else a1
            if qc and pos is not None:
                pses_full.append(["GC-0002", "2008", "Public Service", "Fonction publique", qc, f"PSES 2008 {qc}", f"SAFF 2008 {qc}", pos, None])
                if qc in {"A_Q01", "A_Q10", "A_Q19", "B_Q28", "C_Q40", "D_Q51", "E_Q60", "F_Q66"}:
                    pses_compact.append(["2008", ["Public Service", "Fonction publique"], [f"PSES 2008 {qc} (top-2 affirmative)", f"SAFF 2008 {qc} (affirmatif)"], pos, None, "GC-0002"])

    # 2. PSES 2011 (GC-0003): FPS overall
    for r in read_csv_dicts(ROOT / SRC_PSES_2011, prefer_cp1252=True):
        qc = clean_text(r.get("QUESTION"))
        te = clean_text(r.get("TITLE_E"))
        tf = clean_text(r.get("TITLE_F")) or te
        pos = parse_num(r.get("POSITIVE") or r.get("AGREE") or r.get("ANSWER1"))
        ansc = parse_num(r.get("ANSCOUNT"))
        if qc and pos is not None:
            full_te, full_tf = pses_2011_full_titles(qc, te, tf)
            pses_full.append(["GC-0003", "2011", "Public Service", "Fonction publique", qc, full_te, full_tf, pos, ansc])
            if any(w in te.lower() for w in ("harass", "discrim", "respect", "career", "promot", "divers", "satisf", "valued", "fair")):
                pses_compact.append(["2011", ["Public Service", "Fonction publique"], list(pses_2011_question_labels(qc, te, tf, 95)), pos, ansc, "GC-0003"])

    # 3. PSES 2017 (GC-0018): FPS + organization-level key equity/harassment/discrimination baselines
    it17 = iter_csv_gz(SRC_PSES_2017)
    hdr17 = next(it17, [])
    idx17 = {clean_text(h): i for i, h in enumerate(hdr17)}
    for r in it17:
        if len(r) < 15:
            continue
        if clean_text(r[idx17["LEVEL2ID"]]) != "000" or clean_text(r[idx17["SURVEYR"]]) != "2017":
            continue
        lvl1 = clean_text(r[idx17["LEVEL1ID"]])
        oe = clean_text(r[idx17["DESCRIP_E"]])
        of = clean_text(r[idx17["DESCRIP_F"]]) or oe
        qc = clean_text(r[idx17["QUESTION"]])
        te = clean_text(r[idx17["TITLE_E"]])
        tf = clean_text(r[idx17["TITLE_F"]]) or te
        pos = parse_num(r[idx17["POSITIVE"]] if "POSITIVE" in idx17 else None)
        if pos is None and "ANSWER1" in idx17:
            pos = parse_num(r[idx17["ANSWER1"]])
        ansc = parse_num(r[idx17["ANSCOUNT"]] if "ANSCOUNT" in idx17 else None)
        if not qc or pos is None:
            continue
        is_key = any(w in te.lower() for w in ("harass", "discrim", "respect", "promot", "divers", "satisf", "valued", "stress"))
        full_te, full_tf = pses_2017_full_titles(qc, te, tf)
        if lvl1 == "00":
            pses_full.append(["GC-0018", "2017", oe, of, qc, full_te, full_tf, pos, ansc])
            if is_key:
                pses_compact.append(["2017", [oe, of], list(pses_2017_question_labels(qc, te, tf, 95)), pos, ansc, "GC-0018"])
        elif is_key and qc in {"E_Q48", "E_Q55", "E_Q56", "F_Q62", "B_Q22", "A_Q10"}:
            pses_full.append(["GC-0018", "2017", oe, of, qc, full_te, full_tf, pos, ansc])

    # 4. Word reports: 2021 SNPS EE/PwD & ADAI Annex D (GC-0177..0181, GC-0313..0316)
    rep_full = []
    rep_compact = []
    for reg_id, title_e, title_f, rel in DOCX_HIST:
        tbls = read_docx_tables(ROOT / rel)
        for ti, tbl in enumerate(tbls[:2]):
            if len(tbl) < 2:
                continue
            hdr = tbl[0]
            for row in tbl[1:12]:
                if not row or not row[0]:
                    continue
                lbl = clean_text(row[0])
                v1 = f"{clean_text(hdr[1])}: {clean_text(row[1])}" if len(row) > 1 and len(hdr) > 1 else ""
                vl = f"{clean_text(hdr[-1])}: {clean_text(row[-1])}" if len(row) > 2 else ""
                rep_full.append([reg_id, title_e, title_f, f"Table {ti+1}", lbl, v1, vl])
                if ti == 0 and len(rep_compact) < 90:
                    rep_compact.append([[title_e, title_f], [lbl[:90], lbl[:90]], v1[:90], vl[:90], reg_id])

    return pses_full, pses_compact, rep_full, rep_compact


def main():
    check_only = "--check" in sys.argv
    ctx_full, ctx_compact = build_snps25_contextual()
    hist_full, hist_compact = build_snps_historical()
    pses_full, pses_compact, rep_full, rep_compact = build_historical_pses_and_reports()

    csv_specs = [
        (
            "snps-2025-contextual-demographics-fol-region-age-tenure-education-family-religion.csv",
            ["register_id", "survey_year", "dimension_en", "dimension_fr", "organization_en", "organization_fr", "group_en", "group_fr", "question", "measure_en", "measure_fr", "result_pct", "weighted_n"],
            ctx_full,
        ),
        (
            "snps-2017-2023-historical-staffing-baselines.csv",
            ["register_id", "survey_year", "dataset_en", "dataset_fr", "organization_en", "organization_fr", "category_en", "category_fr", "employees", "responses", "result_pct"],
            hist_full,
        ),
        (
            "pses-2008-2011-2017-historical-baselines.csv",
            ["register_id", "survey_year", "organization_en", "organization_fr", "question", "question_en", "question_fr", "result_pct", "responses"],
            pses_full,
        ),
        (
            "snps-2021-and-adai-annex-d-accountability-tables.csv",
            ["register_id", "report_en", "report_fr", "source_table", "row_label", "first_metric", "latest_metric"],
            rep_full,
        ),
    ]
    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    summary = {
        "wave": "wave6",
        "generated": "2026-12-07",
        "views": {
            "snps2025_contextual_cuts": {
                "titleEn": "SNPS 2025 Contextual Cuts: Official language, region, age, years of service, tenure, education, marital/family status & religion",
                "titleFr": "Ventilations contextuelles du SDIP 2025 : langue officielle, région, âge, années de service, durée d'emploi, études, famille et religion",
                "subtitleEn": "9 published Public Service Commission 2025 demographic cuts across core staffing fairness, transparency, acting, job offers and barriers.",
                "subtitleFr": "9 ventilations démographiques publiées par la CFP en 2025 sur la transparence, l'équité, les intérims, les offres d'emploi et les obstacles.",
                "sourceIds": ["GC-0148", "GC-0149", "GC-0151", "GC-0152", "GC-0153", "GC-0159", "GC-0160", "GC-0163", "GC-0164"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22",
                "sourceLabelEn": "PSC Open Data: 2025 Staffing and Non-Partisanship Survey",
                "sourceLabelFr": "Données ouvertes de la CFP : Sondage sur la dotation et l'impartialité politique 2025",
                "csvPath": "data/wave6-historical-2026-12/snps-2025-contextual-demographics-fol-region-age-tenure-education-family-religion.csv",
                "noteEn": "Weighted percentages across Federal Public Service respondents; suppressed cells remain blank.",
                "noteFr": "Pourcentages pondérés pour la fonction publique fédérale; les cellules supprimées restent vides.",
                "filterCol": 0,
                "filterLabelEn": "Demographic dimension",
                "filterLabelFr": "Dimension démographique",
                "filterAllowAll": False,
                "filter2Col": 2,
                "filter2LabelEn": "Staffing measure",
                "filter2LabelFr": "Indicateur de dotation",
                "filter2AllowAll": False,
                "labelCol": 1,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Dimension", "fr": "Dimension", "type": "text"},
                    {"en": "Group / Category", "fr": "Groupe / Catégorie", "type": "text"},
                    {"en": "Staffing measure", "fr": "Indicateur de dotation", "type": "text"},
                    {"en": "2025 (%)", "fr": "2025 (%)", "type": "pct"},
                    {"en": "Weighted n", "fr": "n pondéré", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": ctx_compact,
            },
            "snps_historical_2017_2025": {
                "titleEn": "Historical Staffing Surveys (SoS 2017, SNPS 2018, SNPS 2021 & SNPS 2023 Age)",
                "titleFr": "Sondages historiques sur la dotation (SD 2017, SDIP 2018, SDIP 2021 et SDIP 2023 Âge)",
                "subtitleEn": "Long-run PSC staffing transparency, fairness and organizational response baselines prior to the 2025 cycle.",
                "subtitleFr": "Repères historiques de la CFP sur la transparence, l'équité et la participation avant le cycle 2025.",
                "sourceIds": ["GC-0084", "GC-0089", "GC-0105", "GC-0113", "GC-0129", "GC-0173"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22",
                "sourceLabelEn": "PSC Open Data: Historical Survey of Staffing & SNPS Datasets (2017 to 2023)",
                "sourceLabelFr": "Données ouvertes de la CFP : Sondages historiques sur la dotation (2017 à 2023)",
                "csvPath": "data/wave6-historical-2026-12/snps-2017-2023-historical-staffing-baselines.csv",
                "noteEn": "Question wording and response scales evolved across 2017, 2018, 2021 and 2025; compare trends with care.",
                "noteFr": "Le libellé des questions et les échelles ont évolué entre 2017, 2018, 2021 et 2025; comparer avec prudence.",
                "orgCol": 0,
                "filterCol": 1,
                "filterLabelEn": "Survey cycle",
                "filterLabelFr": "Cycle du sondage",
                "labelCol": 2,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Cycle", "fr": "Cycle", "type": "year"},
                    {"en": "Dataset / Question", "fr": "Série / Question", "type": "text"},
                    {"en": "Result (%)", "fr": "Résultat (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": hist_compact,
            },
            "pses_historical_2008_2017": {
                "titleEn": "Historical PSES Long-Run Baselines (2008, 2011 & 2017)",
                "titleFr": "Repères historiques à long terme du SAFF (2008, 2011 et 2017)",
                "subtitleEn": "Published Federal Public Service historical workplace, respect, harassment, discrimination and career results from 2008, 2011 and 2017.",
                "subtitleFr": "Résultats historiques publiés de la fonction publique fédérale de 2008, 2011 et 2017 sur le respect, le harcèlement, la discrimination et la carrière.",
                "sourceIds": ["GC-0002", "GC-0003", "GC-0018"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey.html",
                "sourceLabelEn": "TBS Open Data: Historical Public Service Employee Survey (2008, 2011, 2017)",
                "sourceLabelFr": "Données ouvertes du SCT : Sondages historiques auprès des fonctionnaires fédéraux (2008, 2011, 2017)",
                "csvPath": "data/wave6-historical-2026-12/pses-2008-2011-2017-historical-baselines.csv",
                "noteEn": "Historical PSES question numbers and methodologies changed between 2008, 2011, 2017 and 2024; treat as historical context rather than a single unbroken time series. For the 2011 harassment and discrimination questions (H_Q59 to H_Q60f and J_Q66 to J_Q68k), the result is the percentage who answered \u201cNever\u201d, so a higher number means fewer people reported it. For 2017, harassment (G_Q63) and discrimination (I_Q75) show the percentage who answered \u201cNo\u201d, sources of stress (J_Q83a to J_Q83r) the percentage who answered \u201cNot at all\u201d or \u201cTo a small extent\u201d, and stress level (J_Q84) the percentage who answered \u201cVery low\u201d or \u201cLow\u201d.",
                "noteFr": "La numérotation et la méthodologie du SAFF ont évolué entre 2008, 2011, 2017 et 2024; à interpréter comme contexte historique. Pour les questions de 2011 sur le harcèlement et la discrimination (H_Q59 à H_Q60f et J_Q66 à J_Q68k), le résultat est le pourcentage ayant répondu «\u00a0Jamais\u00a0». Un chiffre plus élevé signifie donc que moins de personnes l'ont signalé. Pour 2017, le harcèlement (G_Q63) et la discrimination (I_Q75) indiquent le pourcentage ayant répondu «\u00a0Non\u00a0», les sources de stress (J_Q83a à J_Q83r) le pourcentage ayant répondu «\u00a0Aucunement\u00a0» ou «\u00a0Dans une faible mesure\u00a0», et le niveau de stress (J_Q84) le pourcentage ayant répondu «\u00a0Très faible\u00a0» ou «\u00a0Faible\u00a0».",
                "filterCol": 0,
                "filterLabelEn": "Survey year",
                "filterLabelFr": "Année du sondage",
                "labelCol": 2,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Year", "fr": "Année", "type": "year"},
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "Result (%)", "fr": "Résultat (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": pses_compact,
            },
            "snps2021_and_adai_annex_d": {
                "titleEn": "SNPS 2021 EE/Disability Reports & ADAI Annex D Organizational Accountability Findings (2017 to 2021)",
                "titleFr": "Rapports EE/handicap du SDIP 2021 et constats organisationnels Annexe D de l'IDRN (2017 à 2021)",
                "subtitleEn": "Verified summary tables extracted directly from 7 hosted Public Service Commission thematic and accountability Word documents.",
                "subtitleFr": "Tableaux sommaires vérifiés extraits directement de 7 rapports thématiques et de responsabilisation hébergés de la CFP.",
                "sourceIds": ["GC-0177", "GC-0178", "GC-0179", "GC-0181", "GC-0313", "GC-0314", "GC-0316"],
                "sourceUrl": "https://www.canada.ca/en/public-service-commission/services/publications.html",
                "sourceLabelEn": "Public Service Commission of Canada: SNPS Thematic & ADAI Annex D Reports",
                "sourceLabelFr": "Commission de la fonction publique du Canada : Rapports thématiques SDIP et Annexe D IDRN",
                "csvPath": "data/wave6-historical-2026-12/snps-2021-and-adai-annex-d-accountability-tables.csv",
                "noteEn": "Extracted verbatim from hosted official PSC documents; full tables are available in the CSV download.",
                "noteFr": "Extraits textuellement des documents officiels hébergés de la CFP; les tableaux complets figurent dans le CSV.",
                "filterCol": 0,
                "filterLabelEn": "Published report",
                "filterLabelFr": "Rapport publié",
                "labelCol": 1,
                "cols": [
                    {"en": "Report", "fr": "Rapport", "type": "text"},
                    {"en": "Row / Indicator", "fr": "Ligne / Indicateur", "type": "text"},
                    {"en": "First published column", "fr": "Première colonne publiée", "type": "text"},
                    {"en": "Latest / comparison column", "fr": "Dernière colonne / comparaison", "type": "text"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": rep_compact,
            },
        },
    }

    write_checked(
        OUT_DIR / "wave6-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(
        f"Wave 6 OK: snps25_ctx={len(ctx_full)}, snps_hist={len(hist_full)}, "
        f"pses_hist={len(pses_full)}, reports={len(rep_full)}"
    )


if __name__ == "__main__":
    main()
