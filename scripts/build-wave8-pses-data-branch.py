#!/usr/bin/env python3
"""Wave 8 builder: Verified official-language and SNPS subgroup/occupational datasets
extracted from the pses-data branch partitions (excluding 2022-23 PSES equity GC-0061/0062,
which is already live through PR #331):
  - GC-0081: PSES 2024 FOLDV (First Official Language x bilingual/unilingual region across 71 orgs)
  - GC-0140: SNPS 2023 Visible Minority Subgroups paired with 2025 Wave 1 (true 2023 vs 2025 trend)
  - GC-0142: SNPS 2023 Type of Disability paired with 2025 Wave 1 (true 2023 vs 2025 trend)
  - GC-0150, GC-0154, GC-0155: SNPS 2025 Occupational Level & Group cuts

When the pses-data branch is fetched locally, extracts directly from the exact git tree;
in CI --check mode without pses-data fetched, verifies integrity of the committed bilingual
CSVs, wave8-summary.json, and department-profile index.

Usage: python3 scripts/build-wave8-pses-data-branch.py [--check]
"""
import csv
import gzip
import hashlib
import io
import json
import subprocess
import sys
import tarfile
from collections import defaultdict
from decimal import Decimal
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

OUT_DIR = ROOT / "data/wave8-pses-data-2026-12"

PSES24_FOLDV_DIR = "pses/pses-2024/FOLDV"  # GC-0081
SNPS23_VMSUB_PATH = "register-gaps/u-4dca8a9366771c85/cfppsc_snps21-001.csv.gz"  # GC-0140
SNPS23_DISAB_PATH = "register-gaps/u-7821202043c22a2d/cfppsc_snps23-001.csv.gz"  # GC-0142
SNPS25_VMSUB_NATIVE_YES = {"STA_09C", "STA_13"}
SNPS25_OCC_PATHS = [
    ("GC-0150", "SNPS 2025 Occupational Level", "Niveau professionnel SDIP 2025", "register-gaps/u-85bd0df4dd552d12/cfppsc_snps08-1-001.csv.gz"),
    ("GC-0154", "SNPS 2025 Occupational Group (A)", "Groupe professionnel SDIP 2025 (A)", "register-gaps/u-8ee1c786e566dd0d/cfppsc_snps12_a-001.csv.gz"),
    ("GC-0155", "SNPS 2025 Occupational Group (B)", "Groupe professionnel SDIP 2025 (B)", "register-gaps/u-0913bd6cd4a291a9/cfppsc_snps12_b-001.csv.gz"),
]

# Verified 2024 PSES FOLDV questions with explicit source column and bilingual measure polarity
FOLDV_QUESTIONS = {
    "Q12": ("POS", "% Most positive", "% Plus positif"),
    "Q36": ("POS", "% Most positive", "% Plus positif"),
    "Q37": ("POS", "% Most positive", "% Plus positif"),
    "Q45": ("POS", "% Most positive", "% Plus positif"),
    "Q47": ("POS", "% Most positive", "% Plus positif"),
    "Q51": ("AGR", "% Agree (adverse impact; lower is better)", "% D'accord (incidence négative; plus faible est préférable)"),
    "Q52": ("POS", "% Most positive", "% Plus positif"),
    "Q53": ("POS", "% Most positive", "% Plus positif"),
    "Q58": ("A1", "% Yes (experienced; lower is better)", "% Oui (subi; plus faible est préférable)"),
    "Q65": ("A1", "% Yes (experienced; lower is better)", "% Oui (subi; plus faible est préférable)"),
    "Q77": ("POS", "% Most positive (Very good / Good)", "% Plus positif (Très bonne / Bonne)"),
    "Q81": ("POS", "% Most positive", "% Plus positif"),
    "Q86": ("A1", "% Yes (measures implemented)", "% Oui (mesures mises en oeuvre)"),
    "Q87": ("POS", "% Most positive (satisfied)", "% Plus positif (satisfait)"),
}

SNPS_AFF_MAP = {
    "sta_01a": ("STA_01A", "Staffing transparency", "Transparence de la dotation", {"Strongly agree", "Somewhat agree"}),
    "sta_01e": ("STA_01E", "Fairness of selection", "Équité de la sélection", {"Strongly agree", "Somewhat agree"}),
    "sta_01f": ("STA_01F", "Fairness of non-advertised appointments", "Équité des nominations non annoncées", {"Strongly agree", "Somewhat agree"}),
    "sta_04": ("STA_04", "Acted 4 months or more", "Intérim de 4 mois ou plus", {"Yes"}),
    "sta_09c": ("STA_09C", "Received a job offer", "A reçu une offre d'emploi", {"Yes"}),
    "sta_13": ("STA_13", "Staffing reduces barriers", "La dotation réduit les obstacles", {"To a great extent", "To a moderate extent", "Strongly agree", "Somewhat agree"}),
    "sta_14a": ("STA_14A", "Experienced staffing biases or barriers", "A vécu des préjugés ou obstacles de dotation", {"Yes"}),
}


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
                ["git", "ls-tree", "--name-only", ref, PSES24_FOLDV_DIR],
                stderr=subprocess.DEVNULL,
            ).decode()
            if "FOLDV" in out:
                return ref
        except Exception:
            continue
    return None


def iter_git_gz_dir(ref, dir_path, utf8_first=True):
    raw = subprocess.check_output(["git", "archive", "--format=tar", ref, dir_path])
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:") as tf:
        for member in sorted(tf.getmembers(), key=lambda m: m.name):
            if not member.isfile() or not member.name.endswith(".csv.gz"):
                continue
            data = gzip.decompress(tf.extractfile(member).read())
            if utf8_first:
                try:
                    yield member.name, data.decode("utf-8-sig")
                    continue
                except UnicodeDecodeError:
                    pass
            yield member.name, data.decode("cp1252", errors="replace")


def git_read_gz(ref, git_path, utf8_first=True):
    raw = subprocess.check_output(["git", "show", f"{ref}:{git_path}"])
    data = gzip.decompress(raw)
    if utf8_first:
        try:
            return data.decode("utf-8-sig")
        except UnicodeDecodeError:
            pass
    return data.decode("cp1252", errors="replace")


def build_pses24_foldv(ref):
    full_rows = []
    compact_rows = []
    org_q_keep = {"Q12", "Q36", "Q37", "Q45", "Q47", "Q51", "Q58", "Q65", "Q86", "Q87"}
    foldv_core_dems = {"3001", "3002", "3003", "3004", "3006", "3021"}

    for _fname, txt in iter_git_gz_dir(ref, PSES24_FOLDV_DIR, utf8_first=True):
        rd = csv.reader(io.StringIO(txt))
        hdr = [h.lstrip("\ufeff").strip() for h in next(rd, [])]
        if not hdr:
            continue
        hi = {h: i for i, h in enumerate(hdr)}
        i_l1, i_l2, i_yr = hi["LEVEL1ID"], hi["LEVEL2ID"], hi["SURVEYR"]
        i_dc, i_q = hi["DEMCODE"], hi["QUESTION"]
        i_de, i_df = hi["DESCRIP_E"], hi["DESCRIP_F"]
        i_te, i_tf = hi["TITLE_E"], hi["TITLE_F"]
        i_dept_e, i_dept_f = hi["DEPT_E"], hi["DEPT_F"]
        i_a1, i_pos, i_agr, i_n = hi["ANSWER1"], hi["POSITIVE"], hi["AGREE"], hi["ANSCOUNT"]
        for r in rd:
            if len(r) <= i_n or r[i_yr] != "2024" or r[i_l2] != "0":
                continue
            dcode = r[i_dc].strip()
            if dcode not in foldv_core_dems:
                continue
            q = r[i_q].strip()
            if q not in FOLDV_QUESTIONS:
                continue
            lvl1 = r[i_l1].strip()
            oe = "Federal Public Service" if lvl1 in ("0", "00") else clean_text(r[i_dept_e])
            of = "Fonction publique fédérale" if lvl1 in ("0", "00") else (clean_text(r[i_dept_f]) or oe)
            ge = clean_text(r[i_de])
            gf = clean_text(r[i_df]) or ge
            te = clean_text(r[i_te])
            tf = clean_text(r[i_tf]) or te

            col_key, meas_en, meas_fr = FOLDV_QUESTIONS[q]
            v_pos = clean_pses_pct(r[i_pos])
            v_agr = clean_pses_pct(r[i_agr])
            v_a1 = clean_pses_pct(r[i_a1])
            ansc = parse_num(r[i_n])
            val = v_pos if col_key == "POS" else (v_agr if col_key == "AGR" else v_a1)
            if ansc == 0 and val == 0:
                val = None

            full_rows.append([
                "2024", lvl1, oe, of, dcode, ge, gf, q, te, tf,
                meas_en, meas_fr, val, ansc, "GC-0081",
            ])
            if lvl1 in ("0", "00") or (q in org_q_keep and val is not None):
                compact_rows.append([[oe, of], [ge, gf], [f"{q}: {te[:80]}", f"{q} : {tf[:80]}"], [meas_en, meas_fr], val, ansc])

    return full_rows, compact_rows


def extract_snps_fps_2023(ref, git_path):
    txt = git_read_gz(ref, git_path, utf8_first=True)
    rd = csv.reader(io.StringIO(txt))
    _ = next(rd, [])
    sums = defaultdict(lambda: [0.0, None, ""])
    for r in rd:
        if len(r) < 9:
            continue
        de = r[1].strip()
        if de.lower() != "federal public service":
            continue
        ql = r[4].strip().lower()
        if ql not in SNPS_AFF_MAP:
            continue
        qcode, _, _, aff = SNPS_AFF_MAP[ql]
        if r[6].strip() not in aff:
            continue
        shr = parse_num(r[7])
        tot = parse_num(r[8])
        if shr is None:
            continue
        ge = clean_text(r[3])
        gf = clean_text(r[2]) or ge
        k = (ge, qcode)
        sums[k][0] += shr * 100.0 if shr <= 1.0001 else shr
        sums[k][1] = tot
        sums[k][2] = gf
    return {k: (round(v[0], 1), v[1], v[2]) for k, v in sums.items()}


def snps25_vmsub_source_path():
    """Resolve the audited GC-0165 publisher file by resource identity."""
    manifest = json.loads((ROOT / "data/register-gaps-manifest.json").read_text(encoding="utf-8"))
    dataset = "8766bf91-d14c-423b-a5d1-ac47f5b4dd22"
    resource = "143635eb-63b9-4756-8831-d8a2b0585e78"
    publisher = f"https://open.canada.ca/data/en/dataset/{dataset}"
    download_prefix = f"https://open.canada.ca/data/dataset/{dataset}/resource/{resource}/download/"
    directory = Path("data/register-gaps-2026-11/u-ef5190c33dd0919e")
    publisher_sha = "ee680c33bf5fb3c47ffd56b19e7a1c1e019fc94154157f559b64261262649cbf"
    hosted_sha = "f079a31df54dfcf0f5bebafbfe029b04d105f2300bb523f62849622c9acc4fc0"

    entries = [entry for entry in manifest["entries"] if entry["id"] == "GC-0165"]
    if len(entries) != 1 or entries[0].get("source") != publisher:
        raise ValueError("Expected one audited GC-0165 publisher entry")
    files = entries[0].get("files", [])
    if len(files) != 1:
        raise ValueError("Expected one stored GC-0165 publisher file")
    item = files[0]
    relative_path = Path(item.get("path", ""))
    if (
        item.get("stored") is not True
        or not item.get("url", "").startswith(download_prefix)
        or item.get("sha256") != publisher_sha
        or relative_path.parent != directory
        or relative_path.suffix != ".gz"
    ):
        raise ValueError("GC-0165 source identity does not match the audited resource")
    path = ROOT / relative_path
    if (
        not path.is_file()
        or not path.resolve().is_relative_to(ROOT.resolve())
        or hashlib.sha256(path.read_bytes()).hexdigest() != hosted_sha
    ):
        raise ValueError("GC-0165 hosted gzip is missing or does not match its pinned SHA-256")
    return path


def read_snps25_vmsub_native_yes():
    """Keep the publisher's precise Yes share and question-specific weighted base."""
    source = {}
    with gzip.open(snps25_vmsub_source_path(), "rt", encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            code = row["question"]
            response = row["question_value_e"]
            if row["dept_e"] != "Federal Public Service" or code not in SNPS25_VMSUB_NATIVE_YES:
                continue
            if response not in ("Yes", "All respondents"):
                continue
            key = (row["pg_05_e"], code)
            item = source.setdefault(key, {})
            if response in item:
                raise ValueError(f"Duplicate GC-0165 response: {key} {response}")
            item[response] = row
    if len(source) != 22 or any(set(item) != {"Yes", "All respondents"} for item in source.values()):
        raise ValueError("Expected both published responses for 11 GC-0165 subgroups and two measures")
    values = {}
    for key, item in source.items():
        pct = Decimal(item["Yes"]["shr_w_resp"]) * 100
        base = int(item["All respondents"]["total_w_resp"])
        if not 0 <= pct <= 100 or pct != pct.quantize(Decimal("0.1")) or base <= 0:
            raise ValueError(f"Unexpected published GC-0165 result or weighted base: {key}")
        values[key] = (float(pct), base)
    return values


def check_snps25_vmsub_native_yes(full_csv, summary):
    expected = read_snps25_vmsub_native_yes()
    shown = {}
    view = summary["views"]["snps_2023_vs_2025_subgroups"]
    for row in view["rows"]:
        code = row[2][0].split(":", 1)[0]
        if row[-1] == "GC-0165" and code in SNPS25_VMSUB_NATIVE_YES:
            key = (row[1][0], code)
            if key in shown:
                raise ValueError(f"Duplicate GC-0165 result in Wave 8 reader: {key}")
            shown[key] = row[4]
    exported = {}
    for row in csv.DictReader(io.StringIO(full_csv)):
        if row["register_ids"] == "GC-0165" and row["question"] in SNPS25_VMSUB_NATIVE_YES:
            key = (row["subgroup_en"], row["question"])
            if key in exported:
                raise ValueError(f"Duplicate GC-0165 result in Wave 8 download: {key}")
            exported[key] = (float(row["y2025_pct"]), int(row["y2025_weighted_n"]))
    if shown != {key: value[0] for key, value in expected.items()} or exported != expected:
        raise ValueError("Wave 8 GC-0165 reader and download must match published Yes shares and bases")


def build_snps23_vs_25_subgroups(ref):
    w1 = json.loads((ROOT / "data/snps-wave1-2026-12/snps-wave1-summary.json").read_text(encoding="utf-8"))
    vm25 = w1["dimensions"]["vmsub"]["orgs"].get("Federal Public Service", {})
    dis25 = w1["dimensions"]["disability"]["orgs"].get("Federal Public Service", {})
    vm25_fr = w1["dimensions"]["vmsub"]["groupLabelsFr"]
    dis25_fr = w1["dimensions"]["disability"]["groupLabelsFr"]
    native_yes = read_snps25_vmsub_native_yes()

    vm23 = extract_snps_fps_2023(ref, SNPS23_VMSUB_PATH)
    dis23 = extract_snps_fps_2023(ref, SNPS23_DISAB_PATH)

    full = []
    compact = []
    for dim_en, dim_fr, reg23, reg25, d23, d25, fr25 in [
        ("Visible minority subgroup", "Sous-groupe de minorité visible", "GC-0140", "GC-0165", vm23, vm25, vm25_fr),
        ("Type of disability", "Type d'incapacité", "GC-0142", "GC-0167", dis23, dis25, dis25_fr),
    ]:
        all_groups = sorted({k[0] for k in d23} | set(d25.keys()))
        for ge in all_groups:
            for ql, (qcode, me, mf, _) in SNPS_AFF_MAP.items():
                p23, n23, gf23 = d23.get((ge, qcode), (None, None, ""))
                c25 = d25.get(ge, {}).get(qcode)
                p25 = c25[0] if c25 else None
                n25 = c25[1] if c25 else None
                if reg25 == "GC-0165" and qcode in SNPS25_VMSUB_NATIVE_YES:
                    native = native_yes.get((ge, qcode))
                    if native is None or n25 != native[1]:
                        raise ValueError(f"GC-0165 subgroup or weighted base does not match: {ge} {qcode}")
                    p25 = native[0]
                if p23 is None and p25 is None:
                    continue
                gf = fr25.get(ge) or gf23 or ge
                if p23 is not None:
                    raise ValueError("Review 2023 source coverage and comparability before showing a cross-cycle change")
                chg = None
                full.append([dim_en, dim_fr, ge, gf, qcode, me, mf, p23, n23, p25, n25, chg, reg25])
                compact.append([[dim_en, dim_fr], [ge, gf], [f"{qcode}: {me}", f"{qcode} : {mf}"], p23, p25, chg, reg25])

    return full, compact


def build_snps25_occ(ref):
    full = []
    compact = []
    for reg_id, dim_e, dim_f, gpath in SNPS25_OCC_PATHS:
        txt = git_read_gz(ref, gpath, utf8_first=True)
        rd = csv.reader(io.StringIO(txt))
        _ = next(rd, [])
        sums = defaultdict(lambda: [0.0, None, ""])
        for r in rd:
            if len(r) < 9:
                continue
            if r[1].strip().lower() != "federal public service":
                continue
            ql = r[4].strip().lower()
            if ql not in {"sta_01a", "sta_01e", "sta_14a"}:
                continue
            qcode, _, _, aff = SNPS_AFF_MAP[ql]
            if r[6].strip() not in aff:
                continue
            shr = parse_num(r[7])
            tot = parse_num(r[8])
            if shr is None:
                continue
            ge = clean_text(r[3])
            gf = clean_text(r[2]) or ge
            k = (ge, qcode)
            sums[k][0] += shr * 100.0 if shr <= 1.0001 else shr
            sums[k][1] = tot
            sums[k][2] = gf
        for (ge, qcode), (pct, tot, gf) in sorted(sums.items()):
            me = next(v[1] for v in SNPS_AFF_MAP.values() if v[0] == qcode)
            mf = next(v[2] for v in SNPS_AFF_MAP.values() if v[0] == qcode)
            p_r = round(pct, 1)
            full.append([reg_id, dim_e, dim_f, ge, gf, qcode, me, mf, p_r, tot])
            if tot is not None and tot >= 500:
                compact.append([[dim_e, dim_f], [ge, gf], [f"{qcode}: {me}", f"{qcode} : {mf}"], p_r, tot, reg_id])
    return full, compact


def main():
    check_only = "--check" in sys.argv
    ref = find_pses_ref()
    if check_only and ref is None:
        for fname in (
            "pses-2024-official-languages-foldv-by-department.csv",
            "snps-2023-vs-2025-vm-subgroups-and-disability-trends.csv",
            "snps-2025-occupational-groups-and-levels.csv",
            "wave8-summary.json",
        ):
            p = OUT_DIR / fname
            assert p.exists(), f"Missing {p}"
            t = p.read_text(encoding="utf-8")
            assert "\u2014" not in t and "\ufffd" not in t and len(t) > 200
        check_snps25_vmsub_native_yes(
            (OUT_DIR / "snps-2023-vs-2025-vm-subgroups-and-disability-trends.csv").read_text(encoding="utf-8"),
            json.loads((OUT_DIR / "wave8-summary.json").read_text(encoding="utf-8")),
        )
        rebuild_dept_index(check_only=True)
        print("Wave 8 CHECK OK (committed pses-data extracts verified)")
        return

    assert ref is not None, "pses-data branch not fetched locally (run: git fetch --filter=blob:none origin pses-data --depth=1)"

    foldv_full, foldv_compact = build_pses24_foldv(ref)
    snps_tr_full, snps_tr_compact = build_snps23_vs_25_subgroups(ref)
    occ_full, occ_compact = build_snps25_occ(ref)

    csv_specs = [
        (
            "pses-2024-official-languages-foldv-by-department.csv",
            ["survey_year", "level1_id", "organization_en", "organization_fr", "demcode", "language_region_en", "language_region_fr", "question", "question_en", "question_fr", "measure_en", "measure_fr", "result_pct", "responses", "register_id"],
            foldv_full,
        ),
        (
            "snps-2023-vs-2025-vm-subgroups-and-disability-trends.csv",
            ["dimension_en", "dimension_fr", "subgroup_en", "subgroup_fr", "question", "measure_en", "measure_fr", "y2023_pct", "y2023_weighted_n", "y2025_pct", "y2025_weighted_n", "change_2023_2025_pp", "register_ids"],
            snps_tr_full,
        ),
        (
            "snps-2025-occupational-groups-and-levels.csv",
            ["register_id", "dimension_en", "dimension_fr", "group_or_level_en", "group_or_level_fr", "question", "measure_en", "measure_fr", "y2025_pct", "weighted_n"],
            occ_full,
        ),
    ]
    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    summary = {
        "wave": "wave8",
        "generated": "2026-12-07",
        "views": {
            "pses2024_foldv": {
                "titleEn": "PSES 2024: First Official Language & Bilingual/Unilingual Region Results Across 71 Organizations",
                "titleFr": "SAFF 2024 : résultats selon la première langue officielle et la région bilingue ou unilingue (71 organismes)",
                "subtitleEn": "Extracted from the partitioned 2024 FOLDV open dataset (GC-0081) comparing Anglophones and Francophones across bilingual and unilingual regions.",
                "subtitleFr": "Extrait des partitions FOLDV 2024 (GC-0081) comparant anglophones et francophones selon le type de région.",
                "sourceIds": ["GC-0081"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f",
                "sourceLinks": [{"urlEn": "https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f/resource/3ebde236-e57e-4105-b398-20baeeeda489", "urlFr": "https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f/resource/3ebde236-e57e-4105-b398-20baeeeda489", "labelEn": "Open Government Portal", "labelFr": "Portail du gouvernement ouvert"}],
                "sourceLabelEn": "TBS 2024 PSES FOLDV Open Dataset",
                "sourceLabelFr": "Jeu de données ouvertes FOLDV du SAFF 2024 du SCT",
                "csvPath": "data/wave8-pses-data-2026-12/pses-2024-official-languages-foldv-by-department.csv",
                "noteEn": "Full departmental FOLDV matrix across all 71 organizations is included in the CSV download. Published suppression and TBS 9999 not-applicable codes remain blank.",
                "noteFr": "La matrice ministérielle FOLDV complète (71 organismes) figure dans le fichier CSV. Les cellules supprimées et codes 9999 sans objet restent vides.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization",
                "filterLabelFr": "Organisme",
                "filterDefault": "Federal Public Service",
                "filter2Col": 2,
                "filter2LabelEn": "PSES 2024 question",
                "filter2LabelFr": "Question du SAFF 2024",
                "labelCol": 1,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Official language / region", "fr": "Langue officielle / région", "type": "text"},
                    {"en": "Question", "fr": "Question", "type": "text"},
                    {"en": "Published measure", "fr": "Mesure publiée", "type": "text"},
                    {"en": "2024 (%)", "fr": "2024 (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                ],
                "rows": foldv_compact,
            },
            "snps_2023_vs_2025_subgroups": {
                "titleEn": "SNPS 2025: Survey results by visible minority subgroup and type of disability",
                "titleFr": "SDIP 2025 : résultats du sondage par sous-groupe des minorités visibles et type de handicap",
                "subtitleEn": "Survey results for the federal public service in 2025. This table does not compare survey years.",
                "subtitleFr": "Résultats du sondage de 2025 pour la fonction publique fédérale. Ce tableau ne compare pas les cycles du sondage.",
                "sourceIds": ["GC-0165", "GC-0167"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22",
                "sourceLinks": [{"urlEn": "https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22", "urlFr": "https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22", "labelEn": "Open Government Portal", "labelFr": "Portail du gouvernement ouvert"}],
                "sourceLabelEn": "Public Service Commission",
                "sourceLabelFr": "Commission de la fonction publique",
                "csvPath": "data/wave8-pses-data-2026-12/snps-2023-vs-2025-vm-subgroups-and-disability-trends.csv",
                "noteEn": "For visible minority subgroups, STA_09C and STA_13 show the published share who answered Yes. The full CSV gives the weighted bases, not headcounts. This table covers 2025 only. In the 2023 and change columns, “Suppressed / unpublished” means no result is available here. It does not mean zero or that the publisher suppressed a result. The full CSV leaves those fields blank. These figures describe survey responses, not staffing outcomes.",
                "noteFr": "Pour les sous-groupes de minorités visibles, STA_09C et STA_13 indiquent la proportion publiée de personnes ayant répondu Oui. Le fichier CSV complet donne les bases pondérées, et non le nombre de personnes. Ce tableau couvre uniquement 2025. Dans les colonnes de 2023 et de variation, « Supprimé / non publié » signifie qu’aucun résultat n’est disponible ici. Cette mention ne signifie pas zéro et n’indique pas que la source a supprimé un résultat. Ces champs sont vides dans le fichier CSV complet. Ces chiffres décrivent les réponses au sondage, et non les résultats des processus de dotation.",
                "filterCol": 0,
                "filterLabelEn": "Subgroup dimension",
                "filterLabelFr": "Dimension",
                "filter2Col": 2,
                "filter2LabelEn": "Staffing measure",
                "filter2LabelFr": "Indicateur de dotation",
                "filter2AllowAll": False,
                "labelCol": 1,
                "barCol": 4,
                "barMax": 100,
                "cols": [
                    {"en": "Dimension", "fr": "Dimension", "type": "text"},
                    {"en": "Subgroup", "fr": "Sous-groupe", "type": "text"},
                    {"en": "Staffing measure", "fr": "Indicateur de dotation", "type": "text"},
                    {"en": "2023 (%)", "fr": "2023 (%)", "type": "pct"},
                    {"en": "2025 (%)", "fr": "2025 (%)", "type": "pct"},
                    {"en": "Change (pp)", "fr": "Variation (pt)", "type": "pp"},
                    {"en": "Register IDs", "fr": "IDs registre", "type": "text"},
                ],
                "rows": snps_tr_compact,
            },
            "snps2025_occ_groups": {
                "titleEn": "SNPS 2025: Staffing Fairness & Bias Perceptions by Occupational Group and Level",
                "titleFr": "SDIP 2025 : perceptions d'équité et de préjugés par groupe et niveau professionnel",
                "subtitleEn": "Published SNPS 2025 results (GC-0150, GC-0154, GC-0155) for major federal occupational groups and levels.",
                "subtitleFr": "Résultats publiés du SDIP 2025 (GC-0150, GC-0154, GC-0155) pour les principaux groupes et niveaux professionnels fédéraux.",
                "sourceIds": ["GC-0150", "GC-0154", "GC-0155"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22",
                "sourceLabelEn": "PSC Open Data: 2025 SNPS Occupational Group & Level Partitions",
                "sourceLabelFr": "Données ouvertes de la CFP : groupes et niveaux professionnels du SDIP 2025",
                "csvPath": "data/wave8-pses-data-2026-12/snps-2025-occupational-groups-and-levels.csv",
                "noteEn": "Summary table shows classifications with weighted n >= 500; all classifications are included in the CSV download.",
                "noteFr": "Le tableau sommaire affiche les classifications avec n pondéré >= 500; toutes les classifications figurent dans le CSV.",
                "filterCol": 0,
                "filterLabelEn": "Classification cut",
                "filterLabelFr": "Ventilation",
                "filter2Col": 2,
                "filter2LabelEn": "Staffing measure",
                "filter2LabelFr": "Indicateur de dotation",
                "labelCol": 1,
                "barCol": 3,
                "barMax": 100,
                "cols": [
                    {"en": "Cut", "fr": "Ventilation", "type": "text"},
                    {"en": "Occupational group / level", "fr": "Groupe / niveau professionnel", "type": "text"},
                    {"en": "Staffing measure", "fr": "Indicateur de dotation", "type": "text"},
                    {"en": "2025 (%)", "fr": "2025 (%)", "type": "pct"},
                    {"en": "Weighted n", "fr": "n pondéré", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": occ_compact,
            },
        },
    }

    write_checked(
        OUT_DIR / "wave8-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(
        f"Wave 8 OK (without 2022-23): foldv={len(foldv_full)}, "
        f"snps23_25={len(snps_tr_full)}, snps25_occ={len(occ_full)}"
    )


if __name__ == "__main__":
    main()
