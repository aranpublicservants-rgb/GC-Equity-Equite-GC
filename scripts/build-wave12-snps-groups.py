#!/usr/bin/env python3
"""Wave 12 builder: Staffing and Non-Partisanship Survey (SNPS) 2023 and 2025 files
hosted in data/register-gaps-2026-11 but not shown on any page.

Each "by department and by <characteristic>" file becomes one table of its
federal public service rows: every question, every answer, the published share
and the weighted number of respondents, for each value of the characteristic.
Question wording comes from the survey's own list of questions. The response
profile files become department tables (employees, respondents, managers),
which reach each department's own profile through data/waves-dept-index.json.

Department rows of the characteristic files are not shown inline: each file
holds 80,000 to 140,000 department rows. They stay in the hosted download
linked from each table, and each table's note says so.

Nothing is computed. The files give shares as proportions (0.59); the tables show
them as percentages (59) and the downloads keep the published values. Blank
cells are suppressed by the publisher and stay unavailable.

Usage: python3 scripts/build-wave12-snps-groups.py [--check]
"""
import csv
import gzip
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, parse_num, rebuild_dept_index, write_checked  # noqa: E402

OUT_REL = "data/wave12-snps-groups-2026-12"
OUT_DIR = ROOT / OUT_REL
REGISTER = ROOT / "data/source-register-status.json"
G = "data/register-gaps-2026-11"

Q23 = ("GC-0134", f"{G}/u-d12683cdd3834f52/cfppsc_snps14.csv.gz")
Q25 = ("GC-0157", f"{G}/u-fd874e7db3a3dae6/cfppsc_snps14-1.csv.gz")
D23 = "GC-0135"
D25 = "GC-0158"

# (summary key, register id, file, view id, year, characteristic EN, FR, questions, department list)
FILES = [
    ("wave12snps23", "GC-0122", f"{G}/u-51b226e89a52fde2/cfppsc_snps02.csv.gz", "snps2023_gender", "2023", "gender", "genre", Q23, D23),
    ("wave12snps23", "GC-0123", f"{G}/u-455d64a8489771f5/cfppsc_snps03-1.csv.gz", "snps2023_disability", "2023", "disability status", "situation de handicap", Q23, D23),
    ("wave12snps23", "GC-0138", f"{G}/u-8a4016ff8d2c3856/cfppsc_snps18.csv.gz", "snps2023_2slgbtqia", "2023", "2SLGBTQIA+ identity", "identité 2ELGBTQIA+", Q23, D23),
    ("wave12snps25", "GC-0144", f"{G}/u-24ebe34a9e2e7c82/cfppsc_snps02-1.csv.gz", "snps2025_gender", "2025", "gender", "genre", Q25, D25),
    ("wave12snps25", "GC-0145", f"{G}/u-7d755779ff59b2f9/cfppsc_snps03-2.csv.gz", "snps2025_disability", "2025", "disability status", "situation de handicap", Q25, D25),
    ("wave12snps23b", "GC-0126", f"{G}/u-553a822927c964e0/cfppsc_snps06.csv.gz", "snps2023_first_official_language", "2023", "first official language", "première langue officielle", Q23, D23),
    ("wave12snps23b", "GC-0130", f"{G}/u-2a9619d2bee5c4df/cfppsc_snps10.csv.gz", "snps2023_years_of_service", "2023", "years of service", "années de service", Q23, D23),
    ("wave12snps23b", "GC-0131", f"{G}/u-2af941df918114fa/cfppsc_snps11.csv.gz", "snps2023_tenure", "2023", "tenure", "statut d’emploi", Q23, D23),
]
PROFILES = [
    ("GC-0133", f"{G}/u-975f73dfeb181bb6/cfppsc_snps13.csv.gz", "snps2023_response_profile_org", "2023", D23),
    ("GC-0156", f"{G}/u-3ae6753daec599c5/cfppsc_snps13-1.csv.gz", "snps2025_response_profile_org", "2025", D25),
]
FEDERAL = {"federal public service"}
SUMMARIES = {
    "wave12snps23": "wave12snps23-summary.json",
    "wave12snps25": "wave12snps25-summary.json",
    "wave12snps23b": "wave12snps23b-summary.json",
}


def read_gz(rel):
    raw = gzip.open(ROOT / rel, "rb").read()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252")
    rows = list(csv.reader(io.StringIO(text)))
    hdr = [clean_text(h) for h in rows[0]]
    return hdr, [r for r in rows[1:] if len(r) == len(hdr)]


def questions(rel):
    hdr, rows = read_gz(rel)
    i = {h.lower(): n for n, h in enumerate(hdr)}
    return {r[i["question"]].strip().lower(): (clean_text(r[i["question_e"]]), clean_text(r[i["question_f"]])) for r in rows}


def source_url(reg, rid):
    return reg[rid]["source"]


def note(year):
    en = (f"Staffing and Non-Partisanship Survey {year}, federal public service rows, copied from the Public Service Commission’s open data file. "
          "The file gives each share as a proportion; the table shows it as a percentage and the download keeps the published value. "
          "Weighted respondents is the publisher’s weighted count. Blank cells were suppressed by the publisher and are unavailable, not zero. "
          "Question wording comes from the survey’s own list of questions. "
          "The download also holds every department’s rows, which are too many to show here.")
    fr = (f"Sondage sur la dotation et l’impartialité politique {year}, lignes de la fonction publique fédérale, tirées du fichier de données ouvertes de la Commission de la fonction publique. "
          "Le fichier donne chaque part sous forme de proportion; le tableau l’affiche en pourcentage et le fichier téléchargeable conserve la valeur publiée. "
          "Les répondants pondérés correspondent au nombre pondéré publié. Les cellules vides ont été supprimées par l’éditeur et ne sont pas disponibles; elles ne correspondent pas à zéro. "
          "Le libellé des questions provient de la liste des questions du sondage. "
          "Le fichier téléchargeable contient aussi les lignes de chaque ministère, trop nombreuses pour être affichées ici.")
    return en, fr


def build_group(reg, rid, rel, year, char_en, char_fr, qref, dref):
    hdr, rows = read_gz(rel)
    low = [h.lower() for h in hdr]
    dept_e = low.index("dept_e")
    grp_e = next(n for n, h in enumerate(low) if h.endswith("_e") and h not in ("dept_e", "question_value_e"))
    grp_f = low.index(low[grp_e][:-2] + "_f")
    q = low.index("question")
    ve, vf = low.index("question_value_e"), low.index("question_value_f")
    shr, tot = low.index("shr_w_resp"), low.index("total_w_resp")
    qtext = questions(qref[1])
    fed = [r for r in rows if clean_text(r[dept_e]).lower() in FEDERAL]
    assert fed, rel
    missing = sorted({r[q].strip() for r in fed if r[q].strip().lower() not in qtext})
    out = []
    for r in fed:
        code = r[q].strip()
        en, fr = qtext.get(code.lower(), (code, code))
        out.append([
            [clean_text(r[grp_e]), clean_text(r[grp_f])],
            [en, fr],
            [clean_text(r[ve]), clean_text(r[vf])],
            parse_num(r[shr], scale_100=True),
            parse_num(r[tot]),
        ])
    n_en, n_fr = note(year)
    if missing:
        n_en += f" {len(missing)} question codes are not in the list of questions and are shown by code."
        n_fr += f" {len(missing)} codes de question ne figurent pas dans la liste des questions et sont affichés par code."
    cap = char_en[0].upper() + char_en[1:]
    capf = char_fr[0].upper() + char_fr[1:]
    return {
        "titleEn": f"Staffing and Non-Partisanship Survey {year}: answers by {char_en}, federal public service",
        "titleFr": f"Sondage sur la dotation et l’impartialité politique {year} : réponses selon {'la ' if char_fr[0] not in 'aeéiou' else 'l’'}{char_fr}, fonction publique fédérale",
        "sourceIds": [rid, qref[0], dref],
        "sourceUrl": source_url(reg, rid),
        "sourceLabelEn": f"Public Service Commission of Canada, open data: {reg[rid]['name']}",
        "sourceLabelFr": f"Commission de la fonction publique du Canada, données ouvertes : {reg[rid]['name']}",
        "csvPath": rel,
        "noteEn": n_en,
        "noteFr": n_fr,
        "cols": [
            {"en": cap, "fr": capf, "type": "text"},
            {"en": "Question", "fr": "Question", "type": "text"},
            {"en": "Answer", "fr": "Réponse", "type": "text"},
            {"en": "Share (%)", "fr": "Part (%)", "type": "pct"},
            {"en": "Weighted respondents", "fr": "Répondants pondérés", "type": "num"},
        ],
        "rows": out,
        "labelCol": 2,
        "barCol": 3,
        "barMax": 100,
        "filterCol": 1,
        "filterLabelEn": "Question",
        "filterLabelFr": "Question",
        "filterDefault": out[0][1][0],
        "filter2Col": 0,
        "filter2LabelEn": cap,
        "filter2LabelFr": capf,
        "filter2AllowAll": True,
    }


def build_profile(reg, rid, rel, year, dref):
    hdr, rows = read_gz(rel)
    low = [h.lower() for h in hdr]
    de, df = low.index("dept_e"), low.index("dept_f")
    me, mf = low.index("respondents_e"), low.index("respondents_f")
    n = low.index("n")
    out = [[[clean_text(r[de]), clean_text(r[df])], [clean_text(r[me]), clean_text(r[mf])], parse_num(r[n])]
           for r in rows if clean_text(r[de]).lower() not in FEDERAL]
    return {
        "titleEn": f"Staffing and Non-Partisanship Survey {year}: employees and respondents by organization",
        "titleFr": f"Sondage sur la dotation et l’impartialité politique {year} : employés et répondants selon l’organisme",
        "sourceIds": [rid, dref],
        "sourceUrl": source_url(reg, rid),
        "sourceLabelEn": f"Public Service Commission of Canada, open data: {reg[rid]['name']}",
        "sourceLabelFr": f"Commission de la fonction publique du Canada, données ouvertes : {reg[rid]['name']}",
        "csvPath": rel,
        "noteEn": "Counts copied from the survey’s response profile file. They show how many employees each organization had in the survey population and how many answered, which shows how many answers lie behind each organization’s survey results.",
        "noteFr": "Nombres tirés du fichier du profil des répondants du sondage. Ils indiquent combien d’employés chaque organisme comptait dans la population du sondage et combien ont répondu, ce qui montre combien de réponses appuient les résultats de chaque organisme.",
        "cols": [
            {"en": "Organization", "fr": "Organisme", "type": "text"},
            {"en": "Measure", "fr": "Mesure", "type": "text"},
            {"en": "Number", "fr": "Nombre", "type": "num"},
        ],
        "rows": out,
        "orgCol": 0,
        "labelCol": 1,
        "barCol": 2,
    }


def main():
    check_only = "--check" in sys.argv
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    out = {k: {} for k in SUMMARIES}
    for key, rid, rel, vid, year, cen, cfr, qref, dref in FILES:
        assert rid in reg and not reg[rid].get("excluded"), rid
        out[key][vid] = build_group(reg, rid, rel, year, cen, cfr, qref, dref)
    for rid, rel, vid, year, dref in PROFILES:
        out["wave12snps23"][vid] = build_profile(reg, rid, rel, year, dref)
    for key, fname in SUMMARIES.items():
        text = json.dumps({"wave": key, "generated": "2026-12-12", "views": out[key]}, ensure_ascii=False, separators=(",", ":")) + "\n"
        write_checked(OUT_DIR / fname, text, check_only=check_only)
        if not check_only:
            print(f"{key}: {len(out[key])} views, {sum(len(v['rows']) for v in out[key].values())} rows, {len(text) // 1024} KB")
    rebuild_dept_index(check_only=check_only)


if __name__ == "__main__":
    main()
