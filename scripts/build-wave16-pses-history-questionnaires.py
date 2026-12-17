#!/usr/bin/env python3
"""Wave 16 builder: the last PSES files that were hosted but not shown.

Department results over time (four "subset 1" open data files). Each file gives
every department's results for every question, with earlier survey years
restated under that release's question numbers:

  GC-0033  2019 release: 2008, 2011, 2014, 2017, 2018 and 2019
  GC-0041  2020 release: 2018, 2019 and 2020
  GC-0052  2022-23 release: 2018, 2019, 2020 and 2022
  GC-0079  2024 release: 2019, 2020, 2022 and 2024

Each release becomes one table that sets orgCol, so a department's rows also
reach its own profile through data/waves-dept-index.json. Only department-level
rows (LEVEL2ID 0) and the public service total are kept; branch rows stay in the
download. Only questions on respect, harassment, discrimination, diversity and
inclusion, career progress, recourse, values and ethics, mental health and
accommodation are kept, and the long follow-up lists about who harassed or
discriminated, the nature of the harassment, the action taken and the reasons
for not filing are left to the download. A row whose three shares are all
suppressed is left out; the download keeps it. Nothing is computed: the shares
and respondent counts are the published values, and 9999 or blank stays
unavailable, not zero.

The subset 1 files report department and public service totals only. They have
no equity-group rows, so the held Black and Indigenous PSES figures cannot
appear here.

Questionnaires (five supporting documentation workbooks): the question wording
in English and French, and which answer options the publisher counts as
positive, neutral, negative and agree, for PSES 2011 (GC-0005), PSES 2017
(GC-0023), the 2017 Public Service Employee Annual Survey (GC-0025), PSES 2018
(GC-0032) and PSES 2022-23 (GC-0063). The two .xls workbooks are read through a
LibreOffice conversion to .xlsx in a temporary folder.

Usage: python3 scripts/build-wave16-pses-history-questionnaires.py [--check]
"""
import csv
import gzip
import io
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, parse_num, read_xlsx, rebuild_dept_index, write_checked  # noqa: E402

OUT_REL = "data/wave16-pses-history-2026-12"
OUT_DIR = ROOT / OUT_REL
REGISTER = ROOT / "data/source-register-status.json"

RELEASES = [
    # (register id, summary key, view id, release label EN, FR, path)
    ("GC-0033", "wave16p19", "pses_departments_2008_2019", "2019", "2019",
     "data/open-canada-2026-11/pses-2019/2019_PSES_SAFF_-20subset-1_Sous-ensemble-1.csv.gz"),
    ("GC-0041", "wave16p20", "pses_departments_2018_2020", "2020", "2020",
     "data/open-canada-2026-11/pses-2020/subset-1-sous-ensemble-1.csv.gz"),
    ("GC-0052", "wave16p22", "pses_departments_2018_2022", "2022-23", "2022-2023",
     "data/open-canada-2026-11/pses-2022-2023/subset-1-2022_2023-pses-open-dataset-with-labels_sous-ensemble-1-ensemble-de-donnees-ouvertes-du.csv.gz"),
    ("GC-0079", "wave16p24", "pses_departments_2019_2024", "2024", "2024",
     "data/register-gaps-2026-11/u-103fbb486beee226/subset-1-sous-ensemble-1.csv.gz"),
]
QUESTIONNAIRES = [
    # (register id, survey label EN, FR, path, sheet holding the counting rules)
    ("GC-0005", "PSES 2011", "SAFF 2011", "data/public-source-archive-2026-11-24/pses2011-supporting-documentation.xls", "Pos-Neg Specs"),
    ("GC-0023", "PSES 2017", "SAFF 2017", "data/open-canada-2026-11/pses-supporting-documentation/pses2017-supporting-documentation.xlsx", "POSITIVE_NEUTRAL_NEGATIVE_AGREE"),
    ("GC-0025", "PSEAS 2017", "SAAFF 2017", "data/public-source-archive-2026-11-24/pseas2017-supporting-documentation.xls", "POSITIVE_NEUTRAL_NEGATIVE_AGREE"),
    ("GC-0032", "PSES 2018", "SAFF 2018", "data/open-canada-2026-11/pses-supporting-documentation/pses2018-supporting-documentation.xlsx", "POSITIVE_NEUTRAL_NEGATIVE_AGREE"),
    ("GC-0063", "PSES 2022-23", "SAFF 2022-2023", "data/ee-reports/pses2022-23-supporting-documentation.xlsx", "POSITIVE_NEUTRAL_NEGATIVE_AGREE"),
]
SUMMARIES = {
    "wave16p19": "wave16p19-summary.json",
    "wave16p20": "wave16p20-summary.json",
    "wave16p22": "wave16p22-summary.json",
    "wave16p24": "wave16p24-summary.json",
    "wave16q": "wave16q-summary.json",
}

KEEP = re.compile(r"harass|discriminat|respect|divers|inclusi|racism|career|promot|accommodat|\bfair|mental health|"
                  r"psychologic|equity|bias|barrier|values and ethics|reprisal|recourse", re.I)
# Long follow-up lists that only apply to people who reported harassment or discrimination.
FOLLOW_UP = re.compile(r"From whom did you experience|indicate the nature of the harassment|What action\(s\) did you take|"
                       r"Why did you not file", re.I)
PREFIX = re.compile(r"^Question\s+\w+\.\s*", re.I)


def label(reg, rid):
    return (f"Treasury Board of Canada Secretariat, open data: {reg[rid]['name']}",
            f"Secrétariat du Conseil du Trésor du Canada, données ouvertes : {reg[rid]['name']}")


def question_text(code, title):
    return f"{code}. {PREFIX.sub('', clean_text(title))}"


def release_view(reg, rid, vid, rel_en, rel_fr, rel):
    text = gzip.open(ROOT / rel, "rb").read().decode("cp1252")
    rows = csv.reader(io.StringIO(text))
    hdr = [h.strip().upper() for h in next(rows)]
    i = {h: n for n, h in enumerate(hdr)}
    pos = i.get("POSITIVE", i.get("MOST_POSITIVE_OR_LEAST_NEGATIVE"))
    neu = i.get("NEUTRAL", i.get("NEUTRAL_OR_MIDDLE_CATEGORY"))
    neg = i.get("NEGATIVE", i.get("MOST_NEGATIVE_OR_LEAST_POSITIVE"))
    assert None not in (pos, neu, neg), hdr
    out, years, orgs, qs, dropped, supp = [], set(), set(), set(), 0, 0
    for r in rows:
        if len(r) != len(hdr):
            continue
        if int(r[i["LEVEL2ID"]] or 0) > 0 or clean_text(r[i["BYCOND"]]):
            continue
        title_en = r[i["TITLE_E"]]
        if not KEEP.search(title_en) or FOLLOW_UP.search(title_en):
            continue
        code = clean_text(r[i["QUESTION"]])
        vals = [parse_num(r[pos]), parse_num(r[neu]), parse_num(r[neg])]
        if all(v is None for v in vals):
            dropped += 1
            continue
        supp += sum(1 for v in vals if v is None)
        year = clean_text(r[i["SURVEYR"]])
        org = [clean_text(r[i["DEPT_E"]]), clean_text(r[i["DEPT_F"]])]
        out.append([org, year, [question_text(code, title_en), question_text(code, r[i["TITLE_F"]])]] + vals + [parse_num(r[i["ANSCOUNT"]])])
        years.add(year)
        orgs.add(org[0])
        qs.add(code)
    assert out
    order = {}
    for n, row in enumerate(out):
        order.setdefault(row[2][0].split(".")[0], n)
    yr_list = sorted(years)
    years_en = ", ".join(yr_list[:-1]) + " and " + yr_list[-1]
    years_fr = ", ".join(yr_list[:-1]) + " et " + yr_list[-1]
    sen, sfr = label(reg, rid)
    note_en = (f"Public Service Employee Survey open data, {rel_en} release, results for each department and the whole public service. "
               f"The release restates earlier years ({years_en}) under its own question numbers, so compare years within this table rather than with another release. "
               "The three shares are the publisher's most positive or least negative, neutral or middle, and most negative or least positive answers. "
               "For yes or no questions, such as having been a victim of harassment or discrimination, the first share is the share who answered No. "
               "The questionnaire table on the PSES page lists which answers each share counts. "
               "Only questions on respect, harassment, discrimination, diversity and inclusion, career, recourse, values and ethics, mental health and accommodation are shown. "
               "Branch results, other questions and the follow-up lists about who was involved, what happened and what action was taken are in the download. "
               "Yes or no questions have no neutral share, so that cell is blank. Other blank cells were suppressed by the publisher and are unavailable, not zero. "
               f"{dropped} rows with every share suppressed are left out here and kept in the download.")
    note_fr = (f"Données ouvertes du Sondage auprès des fonctionnaires fédéraux, diffusion {rel_fr}, résultats de chaque ministère et de l’ensemble de la fonction publique. "
               f"La diffusion reprend les années antérieures ({years_fr}) selon sa propre numérotation des questions; comparez donc les années à l’intérieur de ce tableau plutôt qu’avec une autre diffusion. "
               "Les trois parts correspondent aux réponses les plus positives ou les moins négatives, neutres ou intermédiaires, et les plus négatives ou les moins positives, selon l’éditeur. "
               "Pour les questions à réponse oui ou non, comme le fait d’avoir été victime de harcèlement ou de discrimination, la première part est celle des personnes ayant répondu Non. "
               "Le tableau des questionnaires de la page du SAFF indique les réponses comptées dans chaque part. "
               "Seules les questions sur le respect, le harcèlement, la discrimination, la diversité et l’inclusion, la carrière, les recours, les valeurs et l’éthique, la santé mentale et les mesures d’adaptation sont présentées. "
               "Les résultats des directions, les autres questions et les listes de suivi sur les personnes en cause, les faits et les mesures prises figurent dans le fichier téléchargeable. "
               "Les questions à réponse oui ou non n’ont pas de part neutre; cette cellule est donc vide. Les autres cellules vides ont été supprimées par l’éditeur et ne sont pas disponibles; elles ne correspondent pas à zéro. "
               f"{dropped} lignes dont toutes les parts sont supprimées ne sont pas présentées ici et figurent dans le fichier téléchargeable.")
    view = {
        "titleEn": f"PSES {rel_en} release: department results over time on respect, harassment, discrimination, inclusion and career",
        "titleFr": f"SAFF, diffusion {rel_fr} : résultats des ministères au fil du temps sur le respect, le harcèlement, la discrimination, l’inclusion et la carrière",
        "sourceIds": [rid], "sourceUrl": reg[rid]["source"], "sourceLabelEn": sen, "sourceLabelFr": sfr, "csvPath": rel,
        "noteEn": note_en, "noteFr": note_fr,
        "cols": [
            {"en": "Organization", "fr": "Organisme", "type": "text"},
            {"en": "Survey year", "fr": "Année du sondage", "type": "year"},
            {"en": "Question", "fr": "Question", "type": "text"},
            {"en": "Most positive or least negative (%)", "fr": "Plus positive ou moins négative (%)", "type": "pct"},
            {"en": "Neutral or middle (%)", "fr": "Neutre ou intermédiaire (%)", "type": "pct"},
            {"en": "Most negative or least positive (%)", "fr": "Plus négative ou moins positive (%)", "type": "pct"},
            {"en": "Respondents", "fr": "Répondants", "type": "num"},
        ],
        "rows": out, "orgCol": 0, "labelCol": 0, "barCol": 3, "barMax": 100,
        "filterCol": 2, "filterLabelEn": "Question", "filterLabelFr": "Question", "filterDefault": out[0][2][0],
        "filter2Col": 1, "filter2LabelEn": "Survey year", "filter2LabelFr": "Année du sondage", "filter2AllowAll": True,
    }
    return view, len(orgs), len(qs), yr_list


def sheet_rows(path, sheet, tmp):
    p = ROOT / path
    if p.suffix == ".xls":
        dst = Path(tmp) / p.name
        shutil.copy(p, dst)
        subprocess.run(["soffice", "--headless", "--convert-to", "xlsx", "--outdir", tmp, str(dst)],
                       check=True, capture_output=True, timeout=180)
        p = dst.with_suffix(".xlsx")
    book = read_xlsx(p)
    return book[sheet], book


def questionnaire_view(reg):
    out, src = [], []
    with tempfile.TemporaryDirectory() as tmp:
        for rid, sen, sfr, path, sheet in QUESTIONNAIRES:
            rows, book = sheet_rows(path, sheet, tmp)
            src.append(rid)
            if rid == "GC-0005":
                titles = {clean_text(r[0]): (r[1], r[2]) for r in book["Questions"][1:] if r and clean_text(r[0])}
                start = next(n for n, r in enumerate(rows) if r and clean_text(r[0]).upper() == "QUESTION") + 1
                body = [(clean_text(r[0]), titles.get(clean_text(r[0]), ("", ""))) + tuple(r[1:4]) + ("",)
                        for r in rows[start:] if r and clean_text(r[0])]
            else:
                body = [(clean_text(r[0]), (r[1], r[2])) + tuple(r[3:7]) for r in rows[1:] if r and len(r) >= 6 and clean_text(r[0])]
            n0 = len(out)
            for code, (ten, tfr), p, ne, ng, ag in body:
                if not clean_text(ten):
                    continue
                out.append([[sen, sfr], code, [question_text(code, ten), question_text(code, tfr)],
                            clean_text(p), clean_text(ne), clean_text(ng), clean_text(ag)])
            assert len(out) - n0 > 20, (rid, len(out) - n0)
    labels = [(reg[r]["name"], reg[r]["source"]) for r in src]
    view = {
        "titleEn": "PSES and PSEAS questionnaires: question wording and how answers are counted (2011, 2017, 2018 and 2022-23)",
        "titleFr": "Questionnaires du SAFF et du SAAFF : libellé des questions et façon de compter les réponses (2011, 2017, 2018 et 2022-2023)",
        "sourceIds": src, "sourceUrl": labels[-1][1],
        "sourceLabelEn": "Treasury Board of Canada Secretariat, open data: PSES and PSEAS supporting documentation workbooks",
        "sourceLabelFr": "Secrétariat du Conseil du Trésor du Canada, données ouvertes : classeurs de documentation du SAFF et du SAAFF",
        "csvPath": QUESTIONNAIRES[-1][3],
        "noteEn": ("Copied from the publisher's supporting documentation workbooks. The numbers in the last four columns are answer options, in the order the questionnaire lists them. "
                   "For example, 1,2 means the first two answer options. A blank cell means the workbook gives no rule for that share. "
                   "The 2011 workbook gives no agree rule. Question numbers and wording change between surveys, so a number in one year can be a different question in another. "
                   "The download is the 2022-23 workbook; the other workbooks are listed under Sources."),
        "noteFr": ("Tiré des classeurs de documentation publiés par l’éditeur. Les chiffres des quatre dernières colonnes sont des choix de réponse, dans l’ordre du questionnaire. "
                   "Par exemple, 1,2 désigne les deux premiers choix de réponse. Une cellule vide signifie que le classeur ne donne aucune règle pour cette part. "
                   "Le classeur de 2011 ne donne aucune règle pour l’accord. La numérotation et le libellé des questions changent d’un sondage à l’autre; un même numéro peut donc viser une autre question une autre année. "
                   "Le fichier téléchargeable est le classeur de 2022-2023; les autres classeurs sont indiqués dans les sources."),
        "cols": [
            {"en": "Survey", "fr": "Sondage", "type": "text"},
            {"en": "Question number", "fr": "Numéro de question", "type": "text"},
            {"en": "Question", "fr": "Question", "type": "text"},
            {"en": "Positive answers", "fr": "Réponses positives", "type": "text"},
            {"en": "Neutral answers", "fr": "Réponses neutres", "type": "text"},
            {"en": "Negative answers", "fr": "Réponses négatives", "type": "text"},
            {"en": "Agree answers", "fr": "Réponses d’accord", "type": "text"},
        ],
        "rows": out, "labelCol": 2,
        "filterCol": 0, "filterLabelEn": "Survey", "filterLabelFr": "Sondage", "filterDefault": QUESTIONNAIRES[-1][1],
        # Question wording and answer-option codes, not measures: no chart.
        "noVisual": True,
    }
    return view


def main():
    check_only = "--check" in sys.argv
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    out = {k: {} for k in SUMMARIES}
    for rid, key, vid, rel_en, rel_fr, rel in RELEASES:
        assert rid in reg and not reg[rid].get("excluded"), rid
        view, n_org, n_q, yrs = release_view(reg, rid, vid, rel_en, rel_fr, rel)
        out[key][vid] = view
        if not check_only:
            print(f"{rid} {vid}: {len(view['rows'])} rows, {n_org} organizations, {n_q} questions, years {yrs}")
    for rid, *_ in QUESTIONNAIRES:
        assert rid in reg and not reg[rid].get("excluded"), rid
    out["wave16q"]["pses_questionnaires_2011_2022"] = questionnaire_view(reg)
    for key, fname in SUMMARIES.items():
        text = json.dumps({"wave": key, "generated": "2026-12-13", "views": out[key]}, ensure_ascii=False, separators=(",", ":")) + "\n"
        write_checked(OUT_DIR / fname, text, check_only=check_only)
        if not check_only:
            print(f"{key}: {len(out[key])} views, {sum(len(v['rows']) for v in out[key].values())} rows, {len(text) // 1024} KB")
    rebuild_dept_index(check_only=check_only)


if __name__ == "__main__":
    main()
