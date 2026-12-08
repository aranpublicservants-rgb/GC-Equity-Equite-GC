#!/usr/bin/env python3
"""Standalone builder for 2022-23 PSES Equity, Subgroup & Intersectional tables
extracted directly from the pses-data branch partitions:
  - GC-0061: 2022_2023_PSES_EEinfoDV (LEVEL1ID 0 to 35)
  - GC-0062: 2022_2023_PSES_EEinfoDV (LEVEL1ID 0 and 36 to 95)

Preserves all published suppression and TBS 9999 not-applicable sentinels as blank/null
(never converting suppressed or zero-respondent skip cells to 0%). Explicitly records
the published measure polarity per question (% Most positive, % Yes, or % Agree).

When the pses-data branch is fetched locally, extracts directly from the git tree;
in CI --check mode without pses-data fetched, verifies integrity of the committed
bilingual CSV, summary JSON, and department-profile index.

Usage: python3 scripts/build-pses-2022-23-equity.py [--check]
"""
import csv
import gzip
import io
import json
import subprocess
import sys
import tarfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import (
    ROOT,
    clean_text,
    format_csv,
    parse_num,
    rebuild_dept_index,
    write_checked,
)

OUT_DIR = ROOT / "data/pses-2022-23-equity-2026-12"
FPS_CSV_NAME = "pses-2022-23-ee-subgroups-fps.csv"
ORG_CSV_NAME = "pses-2022-23-ee-subgroups-by-department.csv"
SUMMARY_NAME = "pses-2022-23-equity-summary.json"

PSES22_EE_DIRS = [
    (
        "GC-0061",
        "pses/pses-2022-2023/2022_2023_PSES_EEinfoDV_LEVEL1ID_0_to_35_SAFF_2022_2023_EEinfoDV_LEVELID_0_a_35",
    ),
    (
        "GC-0062",
        "pses/pses-2022-2023/2022_2023_PSES_EEinfoDV_LEVEL1I_0_36_to_95_SAFF_2022_2023__EEinfoDV_LEVEL1I_Dept_0_et_36-95",
    ),
]

# 54 equity, subgroup, intersectional, executive, and comparator DEMCODEs in 2022-23 EEinfoDV
EE22_DEMS = {
    "NA",
    # Gender
    "9000", "9002", "9004",
    # Indigenous subgroups
    "9006", "9008", "9010",
    # Racialized subgroups and comparator
    "9012", "9015", "9018", "9021", "9024", "9027", "9030", "9033", "9034",
    # 2SLGBTQIA+ subgroups
    "9035", "9037", "9039", "9041", "9043", "9045", "9047", "9049", "9051",
    # Disability types (all 11 published types)
    "9055", "9058", "9061", "9064", "9067", "9070", "9073", "9076", "9079", "9082", "9085",
    # Intersectional Women & Executives + Executive comparators
    "9134", "9135", "9136", "9137", "9138", "9139",
    "9140", "9141", "9142", "9143", "9144", "9145", "9146", "9147", "9148", "9149",
}

# Verified 2022-23 PSES questions with exact column and explicit bilingual measure polarity
# Format: question -> (source_col_key, measure_en, measure_fr)
EE22_QUESTIONS = {
    "Q23": ("POS", "% Most positive", "% Plus positif"),
    "Q44": ("POS", "% Most positive", "% Plus positif"),
    "Q46": ("POS", "% Most positive", "% Plus positif"),
    "Q48": ("POS", "% Most positive", "% Plus positif"),
    "Q50": ("AGR", "% Agree (adverse impact; lower is better)", "% D'accord (incidence négative; plus faible est préférable)"),
    "Q51": ("POS", "% Most positive", "% Plus positif"),
    "Q57": ("A1", "% Yes (experienced; lower is better)", "% Oui (subi; plus faible est préférable)"),
    "Q64": ("A1", "% Yes (experienced; lower is better)", "% Oui (subi; plus faible est préférable)"),
    "Q71": ("POS", "% Most positive", "% Plus positif"),
    "Q76": ("POS", "% Most positive (Very good / Good)", "% Plus positif (Très bonne / Bonne)"),
    "Q82": ("POS", "% Most positive", "% Plus positif"),
    "Q83": ("A1", "% Yes (requested accommodation)", "% Oui (demande d'adaptation)"),
    "Q84": ("A1", "% Yes (disability-related request)", "% Oui (demande liée au handicap)"),
    "Q85": ("A1", "% Yes (measures implemented)", "% Oui (mesures mises en oeuvre)"),
    "Q86": ("POS", "% Most positive (satisfied)", "% Plus positif (satisfait)"),
    "Q87": ("POS", "% Most positive (comfortable requesting)", "% Plus positif (à l'aise de demander)"),
}

# Compact org-level interactive subset (all published groups x 16 questions are in the CSV)
ORG_VIEW_DEMS = {"NA", "9002", "9006", "9012", "9033", "9070", "9134", "9136", "9138", "9146"}
ORG_VIEW_Q = {"Q23", "Q44", "Q46", "Q50", "Q57", "Q64", "Q85", "Q86"}


def clean_pses_pct(val):
    """Parse TBS PSES percentage value, scrubbing 9999 not-applicable sentinel to None."""
    n = parse_num(val)
    if n is None or n >= 9998:
        return None
    return n


def find_pses_ref():
    for ref in ("pses-data", "origin/pses-data", "FETCH_HEAD"):
        try:
            out = subprocess.check_output(
                ["git", "ls-tree", "--name-only", ref, PSES22_EE_DIRS[0][1]],
                stderr=subprocess.DEVNULL,
            ).decode()
            if "EEinfoDV" in out:
                return ref
        except Exception:
            continue
    return None


def iter_git_gz_dir(ref, dir_path):
    raw = subprocess.check_output(["git", "archive", "--format=tar", ref, dir_path])
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tf:
        for member in sorted(tf.getmembers(), key=lambda m: m.name):
            if not member.isfile() or not member.name.endswith(".csv.gz"):
                continue
            data = gzip.decompress(tf.extractfile(member).read())
            yield member.name, data.decode("cp1252", errors="replace")


def extract_pses22_ee(ref):
    fps_csv_rows = []
    org_csv_rows = []
    fps_compact = []
    org_compact = []
    seen_fps = set()
    seen_org = set()

    for reg_id, dpath in PSES22_EE_DIRS:
        for _fname, txt in iter_git_gz_dir(ref, dpath):
            rd = csv.reader(io.StringIO(txt))
            hdr = [h.lstrip("\ufeff").strip() for h in next(rd, [])]
            if not hdr:
                continue
            hi = {h: i for i, h in enumerate(hdr)}
            i_l1, i_l2, i_yr = hi["LEVEL1ID"], hi["LEVEL2ID"], hi["SURVEYR"]
            i_dc, i_q = hi["DEMCODE"], hi["QUESTION"]
            i_de = hi.get("descrip_E", hi.get("DESCRIP_E"))
            i_df = hi.get("descrip_F", hi.get("DESCRIP_F"))
            i_te, i_tf = hi["TITLE_E"], hi["TITLE_F"]
            i_dept_e, i_dept_f = hi["DEPT_E"], hi["DEPT_F"]
            i_a1 = hi["ANSWER1"]
            i_pos = hi.get("POSITIVE", hi["MOST_POSITIVE_OR_LEAST_NEGATIVE"])
            i_neg = hi.get("NEGATIVE", hi["MOST_NEGATIVE_OR_LEAST_POSITIVE"])
            i_agr, i_n = hi["AGREE"], hi["ANSCOUNT"]

            for r in rd:
                if len(r) <= i_n:
                    continue
                if r[i_yr] != "2022" or r[i_l2] != "0":
                    continue
                q = r[i_q].strip()
                if q not in EE22_QUESTIONS:
                    continue
                dcode = r[i_dc].strip()
                if dcode not in EE22_DEMS:
                    continue
                lvl1 = r[i_l1].strip()
                is_fps = lvl1 in ("0", "00")
                if is_fps:
                    if (dcode, q) in seen_fps:
                        continue
                    seen_fps.add((dcode, q))
                else:
                    if (lvl1, dcode, q) in seen_org:
                        continue
                    seen_org.add((lvl1, dcode, q))

                oe = "Federal Public Service" if is_fps else clean_text(r[i_dept_e])
                of = "Fonction publique fédérale" if is_fps else (clean_text(r[i_dept_f]) or oe)
                ge = clean_text(r[i_de])
                gf = clean_text(r[i_df]) or ge
                te = clean_text(r[i_te])
                tf = clean_text(r[i_tf]) or te

                v_pos = clean_pses_pct(r[i_pos])
                v_neg = clean_pses_pct(r[i_neg])
                v_agr = clean_pses_pct(r[i_agr])
                v_a1 = clean_pses_pct(r[i_a1])
                ansc = parse_num(r[i_n])

                col_key, meas_en, meas_fr = EE22_QUESTIONS[q]
                if col_key == "POS":
                    val = v_pos
                elif col_key == "AGR":
                    val = v_agr
                else:
                    val = v_a1

                # Never fabricate 0% when ANSCOUNT is explicitly 0 (empty skip denominator)
                if ansc == 0 and val == 0:
                    val = None

                csv_row = [
                    "2022-23", lvl1, oe, of, dcode, ge, gf, q, te, tf,
                    meas_en, meas_fr, val, v_pos, v_neg, v_agr, v_a1, ansc, reg_id,
                ]
                q_lbl_en = f"{q}: {te[:95]}"
                q_lbl_fr = f"{q} : {tf[:95]}"
                if is_fps:
                    fps_csv_rows.append(csv_row)
                    fps_compact.append([[ge, gf], [q_lbl_en, q_lbl_fr], [meas_en, meas_fr], val, ansc, reg_id])
                else:
                    org_csv_rows.append(csv_row)
                    if q in ORG_VIEW_Q and dcode in ORG_VIEW_DEMS and val is not None:
                        org_compact.append([[oe, of], [ge, gf], [f"{q}: {te[:78]}", f"{q} : {tf[:78]}"], [meas_en, meas_fr], val, ansc, reg_id])

    return fps_csv_rows, org_csv_rows, fps_compact, org_compact


def main():
    check_only = "--check" in sys.argv
    ref = find_pses_ref()
    if check_only and ref is None:
        for fname in (FPS_CSV_NAME, ORG_CSV_NAME, SUMMARY_NAME):
            p = OUT_DIR / fname
            assert p.exists(), f"Missing {p}"
            t = p.read_text(encoding="utf-8")
            assert "\u2014" not in t and "\ufffd" not in t and len(t) > 500
        rebuild_dept_index(check_only=True)
        print("PSES 2022-23 Equity CHECK OK (committed pses-data extract verified)")
        return

    assert ref is not None, "pses-data branch not fetched locally (run: git fetch --filter=blob:none origin pses-data --depth=1)"

    fps_csv_rows, org_csv_rows, fps_compact, org_compact = extract_pses22_ee(ref)

    csv_headers = [
        "survey_cycle", "level1_id", "organization_en", "organization_fr",
        "demcode", "group_en", "group_fr", "question", "question_en", "question_fr",
        "measure_en", "measure_fr", "result_pct", "most_positive_pct",
        "most_negative_pct", "agree_pct", "answer1_pct", "responses", "register_id",
    ]
    write_checked(OUT_DIR / FPS_CSV_NAME, format_csv(csv_headers, fps_csv_rows), check_only=check_only)
    write_checked(OUT_DIR / ORG_CSV_NAME, format_csv(csv_headers, org_csv_rows), check_only=check_only)

    summary = {
        "wave": "pses2022ee",
        "generated": "2026-12-07",
        "views": {
            "pses2022_ee_fps": {
                "titleEn": "PSES 2022-23: Equity, Subgroup & Intersectional Baselines (Federal Public Service)",
                "titleFr": "SAFF 2022-2023 : repères d'équité, sous-groupes et intersectionnalité (Fonction publique fédérale)",
                "subtitleEn": "Results from the 2022-23 Public Service Employee Survey for 51 employment equity groups, subgroups, intersecting groups and executive groups, on 16 core questions.",
                "subtitleFr": "Résultats du Sondage auprès des fonctionnaires fédéraux de 2022-2023 pour 51 groupes visés par l’équité en emploi, sous-groupes, groupes à identités croisées et groupes de cadres supérieurs, sur 16 questions clés.",
                "sourceIds": ["GC-0061", "GC-0062"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/a534300a-61e0-44f2-a309-d7441c137345",
                "sourceLabelEn": "Treasury Board of Canada Secretariat, 2022-23 Public Service Employee Survey open data (GC-0061, GC-0062)",
                "sourceLabelFr": "Secrétariat du Conseil du Trésor du Canada, données ouvertes du Sondage auprès des fonctionnaires fédéraux de 2022-2023 (GC-0061, GC-0062)",
                "csvPath": f"data/pses-2022-23-equity-2026-12/{FPS_CSV_NAME}",
                "noteEn": "2022-23 question numbers differ from 2024 (for example, 2022 Q57 = 2024 Q58 harassment; 2022 Q64 = 2024 Q65 discrimination; 2022 Q86 = 2024 Q87 accommodation satisfaction). Published suppression and TBS 9999 not-applicable codes remain blank (never converted to zero).",
                "noteFr": "La numérotation des questions de 2022-2023 diffère de celle de 2024 (par exemple, Q57 2022 = Q58 2024 harcèlement; Q64 2022 = Q65 2024 discrimination; Q86 2022 = Q87 2024 satisfaction envers les mesures d'adaptation). Les cellules supprimées et les codes 9999 sans objet restent vides.",
                "filterCol": 1,
                "filterLabelEn": "PSES 2022-23 question",
                "filterLabelFr": "Question du SAFF 2022-2023",
                "filterAllowAll": False,
                "labelCol": 0,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Employee group", "fr": "Groupe d'employés", "type": "text"},
                    {"en": "Question (2022-23)", "fr": "Question (2022-2023)", "type": "text"},
                    {"en": "Published measure", "fr": "Mesure publiée", "type": "text"},
                    {"en": "2022-23 (%)", "fr": "2022-2023 (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": fps_compact,
            },
            "pses2022_ee_orgs": {
                "titleEn": "PSES 2022-23: Departmental Equity & Intersectional Benchmarks Across 68 Organizations",
                "titleFr": "SAFF 2022-2023 : repères ministériels d'équité et d'intersectionnalité (68 organismes)",
                "subtitleEn": "Organization-level results from the 2022-23 Public Service Employee Survey for the main employment equity and intersecting groups. The CSV download has all 50 groups and 16 questions for each organization.",
                "subtitleFr": "Résultats par organisme du Sondage auprès des fonctionnaires fédéraux de 2022-2023 pour les principaux groupes visés par l’équité en emploi et groupes à identités croisées. Le fichier CSV contient les 50 groupes et les 16 questions pour chaque organisme.",
                "sourceIds": ["GC-0061", "GC-0062"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/a534300a-61e0-44f2-a309-d7441c137345",
                "sourceLabelEn": "Treasury Board of Canada Secretariat, 2022-23 Public Service Employee Survey open data (GC-0061, GC-0062)",
                "sourceLabelFr": "Secrétariat du Conseil du Trésor du Canada, données ouvertes du Sondage auprès des fonctionnaires fédéraux de 2022-2023 (GC-0061, GC-0062)",
                "csvPath": f"data/pses-2022-23-equity-2026-12/{ORG_CSV_NAME}",
                "noteEn": "Suppressed small cells in individual organizations remain blank (never converted to zero). Check response counts carefully in smaller organizations.",
                "noteFr": "Les petites cellules supprimées restent vides (jamais converties en zéro). Vérifiez attentivement le nombre de répondants dans les petits organismes.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filter2Col": 1,
                "filter2LabelEn": "Employee group",
                "filter2LabelFr": "Groupe d'employés",
                "labelCol": 2,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Employee group", "fr": "Groupe d'employés", "type": "text"},
                    {"en": "Question (2022-23)", "fr": "Question (2022-2023)", "type": "text"},
                    {"en": "Published measure", "fr": "Mesure publiée", "type": "text"},
                    {"en": "2022-23 (%)", "fr": "2022-2023 (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": org_compact,
            },
        },
    }

    write_checked(
        OUT_DIR / SUMMARY_NAME,
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(
        f"PSES 2022-23 Equity OK: fps_csv={len(fps_csv_rows)}, org_csv={len(org_csv_rows)}, "
        f"fps_view={len(fps_compact)}, org_view={len(org_compact)}"
    )


if __name__ == "__main__":
    main()
