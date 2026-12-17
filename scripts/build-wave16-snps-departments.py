#!/usr/bin/env python3
"""Wave 16 builder, second part: Staffing and Non-Partisanship Survey 2023 by department.

GC-0128 is the Public Service Commission's SNPS 2023 file "by department and by
occupational group" (414,550 rows). It gives question codes only, so the
question wording comes from the publisher's own SNPS 2023 question list
(GC-0134, cfppsc_snps14), matched on the code.

Each department's "All respondents" rows for the two themes closest to equity,
"Biases and barriers" and "Perceptions of merit, fairness and transparency",
become one table that sets orgCol, so each department's rows reach its own
profile through data/waves-dept-index.json. The other themes and the rows for
each occupational group and level stay in the download, because together they
are too large to show in a page.

Nothing is computed. Shares are proportions in the file (0.59); the table shows
them as percentages (59) and the download keeps the published values. Blank
cells were suppressed by the publisher and stay unavailable, not zero.

Usage: python3 scripts/build-wave16-snps-departments.py [--check]
"""
import csv
import gzip
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, parse_num, rebuild_dept_index, write_checked  # noqa: E402

OUT_DIR = ROOT / "data/wave16-pses-history-2026-12"
REGISTER = ROOT / "data/source-register-status.json"
DATA = ("GC-0128", "data/register-gaps-2026-11/u-d0648d99001ea5ae/cfppsc_snps08.csv.gz")
QUESTIONS = ("GC-0134", "data/register-gaps-2026-11/u-d12683cdd3834f52/cfppsc_snps14.csv.gz")
THEMES = ["Biases and barriers", "Perceptions of merit, fairness and transparency"]


def read(rel):
    raw = gzip.open(ROOT / rel, "rb").read()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252")
    return list(csv.DictReader(io.StringIO(text)))


def main():
    check_only = "--check" in sys.argv
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    for rid, _ in (DATA, QUESTIONS):
        assert rid in reg and not reg[rid].get("excluded"), rid
    qs = {clean_text(r["question"]).lower(): r for r in read(QUESTIONS[1])}
    data = read(DATA[1])
    assert len(data) == 414550, len(data)
    rows = []
    for r in data:
        if clean_text(r["occlevel_e"]) != "All respondents":
            continue
        q = qs[clean_text(r["question"]).lower()]
        theme = clean_text(q["theme_e"])
        if theme not in THEMES:
            continue
        rows.append([[clean_text(r["dept_e"]), clean_text(r["dept_f"])],
                     [theme, clean_text(q["theme_f"])],
                     [clean_text(q["question_e"]).replace(" -- ", ". ", 1), clean_text(q["question_f"]).replace(" -- ", ". ", 1)],
                     [clean_text(r["question_value_e"]), clean_text(r["question_value_f"])],
                     parse_num(r["shr_w_resp"], scale_100=True), parse_num(r["total_w_resp"])])
    assert rows
    supp = sum(1 for v in rows if v[4] is None)
    orgs = {v[0][0] for v in rows}
    name = reg[DATA[0]]["name"]
    note_en = ("Staffing and Non-Partisanship Survey 2023, results for each department, copied from the Public Service Commission's file by department and by occupational group. "
               "The file gives question codes only; the wording comes from the publisher's SNPS 2023 question list. "
               "Only the all respondents rows for the biases and barriers theme and the merit, fairness and transparency theme are shown. "
               "The other themes and the results for each occupational group and level are in the download. "
               "The file gives each share as a proportion; the table shows it as a percentage and the download keeps the published value. "
               "Weighted respondents is the publisher's weighted count. Blank cells were suppressed by the publisher and are unavailable, not zero.")
    note_fr = ("Sondage sur la dotation et l’impartialité politique 2023, résultats de chaque ministère, tirés du fichier de la Commission de la fonction publique par ministère et par groupe professionnel. "
               "Le fichier ne donne que les codes des questions; le libellé provient de la liste des questions du SDIP 2023 publiée par l’éditeur. "
               "Seules les lignes de l’ensemble des répondants pour le thème des préjugés et obstacles et le thème du mérite, de l’équité et de la transparence sont présentées. "
               "Les autres thèmes et les résultats de chaque groupe et niveau professionnels figurent dans le fichier téléchargeable. "
               "Le fichier donne chaque part sous forme de proportion; le tableau l’affiche en pourcentage et le fichier téléchargeable conserve la valeur publiée. "
               "Les répondants pondérés correspondent au nombre pondéré publié. Les cellules vides ont été supprimées par l’éditeur et ne sont pas disponibles; elles ne correspondent pas à zéro.")
    if supp:
        note_en += f" {supp} of {len(rows)} shares in this table are suppressed."
        note_fr += f" {supp} des {len(rows)} parts de ce tableau sont supprimées."
    view = {
        "titleEn": "Staffing and Non-Partisanship Survey 2023: department results on biases, barriers, merit and fairness",
        "titleFr": "Sondage sur la dotation et l’impartialité politique 2023 : résultats des ministères sur les préjugés, les obstacles, le mérite et l’équité",
        "sourceIds": [DATA[0], QUESTIONS[0]], "sourceUrl": reg[DATA[0]]["source"],
        "sourceLabelEn": f"Public Service Commission of Canada, open data: {name}",
        "sourceLabelFr": f"Commission de la fonction publique du Canada, données ouvertes : {name}",
        "csvPath": DATA[1], "noteEn": note_en, "noteFr": note_fr,
        "cols": [
            {"en": "Organization", "fr": "Organisme", "type": "text"},
            {"en": "Theme", "fr": "Thème", "type": "text"},
            {"en": "Question", "fr": "Question", "type": "text"},
            {"en": "Answer", "fr": "Réponse", "type": "text"},
            {"en": "Share (%)", "fr": "Part (%)", "type": "pct"},
            {"en": "Weighted respondents", "fr": "Répondants pondérés", "type": "num"},
        ],
        "rows": rows, "orgCol": 0, "labelCol": 3, "barCol": 4, "barMax": 100,
        "filterCol": 2, "filterLabelEn": "Question", "filterLabelFr": "Question", "filterDefault": rows[0][2][0],
        "filter2Col": 0, "filter2LabelEn": "Organization", "filter2LabelFr": "Organisme", "filter2AllowAll": True,
    }
    text = json.dumps({"wave": "wave16snps", "generated": "2026-12-13", "views": {"snps2023_departments_bias_merit": view}},
                      ensure_ascii=False, separators=(",", ":")) + "\n"
    write_checked(OUT_DIR / "wave16snps-summary.json", text, check_only=check_only)
    if not check_only:
        print(f"wave16snps: {len(rows)} rows, {len(orgs)} organizations, {supp} suppressed, {len(text) // 1024} KB")
    rebuild_dept_index(check_only=check_only)


if __name__ == "__main__":
    main()
