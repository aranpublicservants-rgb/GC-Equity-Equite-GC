#!/usr/bin/env python3
"""Wave 16 builder, third part: tables from two Public Service Commission reports.

GC-0322, Review of the Priority Entitlements Program (to 2023). The hosted
copies are the English and French web pages. Their data tables (program
satisfaction, interest and qualification rates, appointments by referral type,
appointments of members of visible minorities and of persons with a disability,
awareness of program services, and survey demographics) become one long table.
Each English table is paired with the French table at the same place on the
French page, and the pairing is checked: every number must match. Two tables do
not match and are handled as follows:
  - "How respondents heard about the program": the English page gives 20% for
    word of mouth and the French page 50%. The table is left out and stays on
    the publisher's pages.
  - Age of hiring managers and HR respondents: the French page drops the last
    two rows (60 years and over, prefer not to answer). The English values are
    shown for all rows, with French labels written for those two rows.
The logic model, review matrix, action plan and entitlement types tables are
text, not data, and are left out.

GC-0315, Results of the 2018-2019 Organizational Reporting for the Appointment
Delegation and Accountability Instrument, Annex D. The English and French Word
versions each hold six tables (exceptions to the national area of selection,
investigations and reporting organizations); every number must match between
the two languages.

Values are shown exactly as published in each language, as text.

Usage: python3 scripts/build-wave16-psc-reports.py [--check]
"""
import gzip
import json
import re
import sys
import tempfile
from html.parser import HTMLParser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, read_docx_tables, write_checked  # noqa: E402

OUT = ROOT / "data/wave16-pses-history-2026-12/wave16r-summary.json"
REGISTER = ROOT / "data/source-register-status.json"
PEP = ("GC-0322", "data/register-gaps-2026-11/u-fdd1a279e7b0c501/page-snapshot.html.gz",
       "data/register-gaps-2026-11/u-d77788a2dd40e2d0/page-snapshot.html.gz")
ADAI = ("GC-0315",
        "data/register-gaps-2026-11/u-9f3d1fc0435631f0/resultats-2018-2019-rapports-organisationnels-instrument-delegation-responsabilisation-matiere-nomination-annexe-d-eng.d.gz",
        "data/register-gaps-2026-11/u-552e6634ad6c1d8b/resultats-2018-2019-rapports-organisationnels-instrument-delegation-responsabilisation-matiere-nomination-annexe-d-fra.d.gz")

# (English table index, French table index, English title, French title)
PEP_TABLES = [
    (1, 1, "Persons with a priority entitlement satisfied with each program stage",
     "Bénéficiaires de priorité satisfaits de chaque étape du programme"),
    (2, 2, "Persons with a priority entitlement who showed interest after being identified, and the share found qualified, by fiscal year",
     "Bénéficiaires de priorité ayant manifesté leur intérêt après avoir été repérés, et part jugée qualifiée, par exercice"),
    (3, 3, "Appointments from system referrals and from independent job searches",
     "Nominations à la suite d’un jumelage par le système et d’une recherche d’emploi autonome"),
    (4, 4, "System referral appointments: public servants and others",
     "Nominations à la suite d’un jumelage par le système : fonctionnaires et autres personnes"),
    (5, 5, "Independent job search appointments: public servants and others",
     "Nominations à la suite d’une recherche d’emploi autonome : fonctionnaires et autres personnes"),
    (6, 6, "Appointments of members of visible minorities with a priority entitlement",
     "Nominations de membres des minorités visibles bénéficiaires de priorité"),
    (7, 7, "Appointments of persons with a disability with a priority entitlement",
     "Nominations de personnes en situation de handicap bénéficiaires de priorité"),
    (13, 12, "Awareness of program services and information: persons with a priority entitlement (288 respondents)",
     "Connaissance des services et de l’information du programme : bénéficiaires de priorité (288 répondants)"),
    (14, 13, "Awareness of program services and information: managers (145 respondents)",
     "Connaissance des services et de l’information du programme : gestionnaires (145 répondants)"),
    (15, 14, "Awareness of program services and information: human resources practitioners (290 respondents)",
     "Connaissance des services et de l’information du programme : spécialistes en ressources humaines (290 répondants)"),
    (16, 15, "Survey respondents with a priority entitlement, by location", "Bénéficiaires de priorité ayant répondu au sondage, selon la région"),
    (17, 16, "Survey respondents with a priority entitlement, by employment equity group", "Bénéficiaires de priorité ayant répondu au sondage, selon le groupe visé par l’équité en matière d’emploi"),
    (18, 17, "Survey respondents with a priority entitlement, by education", "Bénéficiaires de priorité ayant répondu au sondage, selon les études"),
    (19, 18, "Survey respondents with a priority entitlement, by age", "Bénéficiaires de priorité ayant répondu au sondage, selon l’âge"),
    (20, 19, "Survey respondents with a priority entitlement, by gender", "Bénéficiaires de priorité ayant répondu au sondage, selon le genre"),
    (21, 20, "Survey respondents with a priority entitlement, by official language", "Bénéficiaires de priorité ayant répondu au sondage, selon la langue officielle"),
    (22, 21, "Manager and HR survey respondents, by location", "Gestionnaires et spécialistes en RH ayant répondu au sondage, selon la région"),
    (23, 22, "Manager and HR survey respondents, by age", "Gestionnaires et spécialistes en RH ayant répondu au sondage, selon l’âge"),
    (24, 23, "Manager and HR survey respondents, by gender", "Gestionnaires et spécialistes en RH ayant répondu au sondage, selon le genre"),
    (25, 24, "Manager and HR survey respondents, by official language", "Gestionnaires et spécialistes en RH ayant répondu au sondage, selon la langue officielle"),
]
# French labels for rows the French page leaves out (English table 23).
FR_EXTRA = {"60 years and over": "60 ans et plus", "Prefer not to answer": "Je préfère ne pas répondre."}
ADAI_TITLES = [
    ("Exceptions to the national area of selection approved, and appointments made, by fiscal year",
     "Exceptions à la zone nationale de sélection approuvées et nominations effectuées, par exercice"),
    ("Organizations with exceptions to the national area of selection", "Organisations ayant des exceptions à la zone nationale de sélection"),
    ("Exceptions to the national area of selection by location", "Exceptions à la zone nationale de sélection selon le lieu"),
    ("Reasons for exceptions to the national area of selection", "Motifs des exceptions à la zone nationale de sélection"),
    ("Investigations by fiscal year", "Enquêtes par exercice"),
    ("Organizations that reported in the 2018-2019 cycle", "Organisations ayant présenté un rapport au cycle 2018-2019"),
]


class Tables(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables, self.cur, self.row, self.cell = [], None, None, None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self.cur = []
        elif tag == "tr" and self.cur is not None:
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell = ""

    def handle_endtag(self, tag):
        if tag == "table" and self.cur is not None:
            self.tables.append(self.cur)
            self.cur = None
        elif tag == "tr" and self.row is not None:
            self.cur.append(self.row)
            self.row = None
        elif tag in ("td", "th") and self.cell is not None:
            self.row.append(clean_text(self.cell))
            self.cell = None

    def handle_data(self, data):
        if self.cell is not None:
            self.cell += data


def html_tables(rel):
    p = Tables()
    p.feed(gzip.open(ROOT / rel, "rb").read().decode("utf-8"))
    return p.tables


def docx_tables(rel):
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "doc.docx"
        path.write_bytes(gzip.open(ROOT / rel, "rb").read())
        return [[[clean_text(c) for c in r] for r in t] for t in read_docx_tables(path)]


def numbers(cell):
    return re.findall(r"\d+(?:[.,]\d+)?", cell.replace(",", "."))


def long_rows(en, fr, title, fr_fallback=None):
    out = []
    head_en, head_fr = en[0], fr[0]
    assert len(head_en) == len(head_fr), title
    for k, row in enumerate(en[1:], start=1):
        if k < len(fr):
            frow = fr[k]
            assert len(frow) == len(row), title
            for a, b in zip(row[1:], frow[1:]):
                assert numbers(a) == numbers(b), (title, a, b)
        else:
            frow = [fr_fallback[row[0]]] + row[1:]
        for c in range(1, len(row)):
            if not row[c]:
                continue
            out.append([list(title), [row[0], frow[0]], [head_en[c] or "Value", head_fr[c] or "Valeur"], [row[c], frow[c]]])
    return out


def view(reg, rid, title_en, title_fr, note_en, note_fr, rows, csv_path):
    name = reg[rid]["name"]
    return {
        "titleEn": title_en, "titleFr": title_fr,
        "sourceIds": [rid], "sourceUrl": reg[rid]["source"],
        "sourceLabelEn": f"Public Service Commission of Canada: {name}",
        "sourceLabelFr": f"Commission de la fonction publique du Canada : {name}",
        "csvPath": csv_path, "noteEn": note_en, "noteFr": note_fr,
        "cols": [
            {"en": "Table", "fr": "Tableau", "type": "text"},
            {"en": "Row", "fr": "Ligne", "type": "text"},
            {"en": "Column", "fr": "Colonne", "type": "text"},
            {"en": "Value as published", "fr": "Valeur publiée", "type": "text"},
        ],
        "rows": rows, "labelCol": 1,
        "filterCol": 0, "filterLabelEn": "Table", "filterLabelFr": "Tableau", "filterDefault": rows[0][0][0],
    }


def main():
    check_only = "--check" in sys.argv
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    for rid in (PEP[0], ADAI[0]):
        assert rid in reg and not reg[rid].get("excluded"), rid
    en, fr = html_tables(PEP[1]), html_tables(PEP[2])
    assert len(en) == 26 and len(fr) == 25, (len(en), len(fr))
    pep = []
    for ei, fi, ten, tfr in PEP_TABLES:
        pep += long_rows(en[ei], fr[fi], (ten, tfr), FR_EXTRA if ei == 23 else None)
    den, dfr = docx_tables(ADAI[1]), docx_tables(ADAI[2])
    assert len(den) == len(dfr) == len(ADAI_TITLES)
    adai = []
    for t_en, t_fr, title in zip(den, dfr, ADAI_TITLES):
        adai += long_rows(t_en, t_fr, title)
    views = {
        "psc_priority_entitlements_review": view(
            reg, PEP[0],
            "Review of the Priority Entitlements Program: data tables (2015-2016 to 2020-2021 and 2022 survey)",
            "Examen du Programme des droits de priorité : tableaux de données (2015-2016 à 2020-2021 et sondage de 2022)",
            ("Copied from the data tables on the English and French pages of the Public Service Commission review. Values are shown as each page publishes them. "
             "The English and French values were checked against each other and match. The table on how respondents heard about the program is not shown, "
             "because the English page gives 20% for word of mouth and the French page gives 50%. The French page leaves out the last two age rows for managers and HR respondents; "
             "the English values are shown for them. Survey percentages are shares of the respondents to each survey."),
            ("Tiré des tableaux de données des pages française et anglaise de l’examen de la Commission de la fonction publique. Les valeurs sont présentées telles que chaque page les publie. "
             "Les valeurs françaises et anglaises ont été comparées et concordent. Le tableau sur la façon dont les répondants ont entendu parler du programme n’est pas présenté, "
             "car la page anglaise indique 20 % pour le bouche-à-oreille et la page française, 50 %. La page française omet les deux dernières tranches d’âge des gestionnaires et des spécialistes en RH; "
             "les valeurs de la page anglaise sont présentées pour ces lignes. Les pourcentages du sondage sont des parts des répondants à chaque sondage."),
            pep, PEP[1]),
        "psc_adai_annex_d_2018_2019": view(
            reg, ADAI[0],
            "Appointment Delegation and Accountability Instrument, Annex D: 2018-2019 organizational reporting results",
            "Instrument de délégation et de responsabilisation en matière de nomination, annexe D : résultats des rapports organisationnels 2018-2019",
            ("Copied from the six tables in the English and French Word versions of the Public Service Commission report. Values are shown as each version publishes them, "
             "and the numbers in the two versions match. The national area of selection lets people across Canada apply to advertised external processes; "
             "these tables count the approved exceptions, the appointments made under them, and the investigations organizations reported."),
            ("Tiré des six tableaux des versions Word française et anglaise du rapport de la Commission de la fonction publique. Les valeurs sont présentées telles que chaque version les publie, "
             "et les chiffres des deux versions concordent. La zone nationale de sélection permet aux personnes de partout au Canada de postuler aux processus externes annoncés; "
             "ces tableaux dénombrent les exceptions approuvées, les nominations effectuées en vertu de celles-ci et les enquêtes déclarées par les organisations."),
            adai, ADAI[1]),
    }
    text = json.dumps({"wave": "wave16r", "generated": "2026-12-13", "views": views}, ensure_ascii=False, separators=(",", ":")) + "\n"
    write_checked(OUT, text, check_only=check_only)
    if not check_only:
        print(f"wave16r: priority entitlements {len(pep)} rows, ADAI Annex D {len(adai)} rows, {len(text) // 1024} KB")


if __name__ == "__main__":
    main()
