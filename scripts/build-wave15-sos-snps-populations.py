#!/usr/bin/env python3
"""Wave 15 builder: two Public Service Commission survey files that were hosted but not shown.

GC-0172, Survey of Staffing 2017, summary of results by organization (cycles 2011
to 2013). Bilingual file, 45 organizations and 41 questions. Its organization rows
become one table that sets orgCol, so each organization's rows also reach its own
profile through data/waves-dept-index.json. The rows for the whole public service
and for the medium and large organization averages become a second table.

GC-0132, Staffing and Non-Partisanship Survey (SNPS) 2023, data visualization
file. Federal public service results by population. The populations that Wave 12
does not already show from their own files become one table each: members of
visible minorities (with each published subgroup), Indigenous status (First
Nations, Inuit, Metis), religion, dependants, marital status and employment
equity status. Gender, disability and 2SLGBTQIA+ are already shown from their
own "by department and by ..." files in Wave 12, so they are left to those tables
and kept in the download.

Nothing is computed. SNPS shares are proportions in the file (0.59); the tables
show them as percentages (59) and the downloads keep the published values. Blank
cells were suppressed by the publisher and stay unavailable, not zero. The SNPS
theme column is not shown (the question text names the subject) and stays in the
download.

Usage: python3 scripts/build-wave15-sos-snps-populations.py [--check]
"""
import csv
import gzip
import io
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, parse_num, read_csv_rows, rebuild_dept_index, write_checked  # noqa: E402

OUT_REL = "data/wave15-sos-snps-2026-12"
OUT_DIR = ROOT / OUT_REL
REGISTER = ROOT / "data/source-register-status.json"
SOS = ("GC-0172", "data/open-canada-2026-11/survey-of-staffing-2017/sos-2017-summary-of-results-by-organization.csv")
SNPS = ("GC-0132", "data/register-gaps-2026-11/u-7fd6bf9510ce2264/cfppsc_snps12-1.csv.gz")

# population_e value -> (summary key, view id, English name, French name)
POPS = {
    "Members of visible minorities status": ("wave15vm", "snps2023_visible_minorities", "members of visible minorities status", "statut de membre des minorités visibles"),
    "Indigenous status": ("wave15ind", "snps2023_indigenous", "Indigenous status", "statut d’Autochtone"),
    "Religion": ("wave15rel", "snps2023_religion", "religion", "religion"),
    "Dependants": ("wave15fam", "snps2023_dependants", "dependants", "personnes à charge"),
    "Marital status": ("wave15fam", "snps2023_marital_status", "marital status", "état matrimonial"),
    "Employment equity status": ("wave15", "snps2023_ee_status", "employment equity status", "statut d’équité en matière d’emploi"),
}
ARTICLE = {"snps2023_visible_minorities": "le ", "snps2023_indigenous": "le ", "snps2023_religion": "la ",
           "snps2023_dependants": "les ", "snps2023_marital_status": "l’", "snps2023_ee_status": "le "}
SUMMARIES = {
    "wave15": "wave15-summary.json",
    "wave15sos": "wave15sos-summary.json",
    "wave15vm": "wave15vm-summary.json",
    "wave15ind": "wave15ind-summary.json",
    "wave15rel": "wave15rel-summary.json",
    "wave15fam": "wave15fam-summary.json",
}
NOT_ORG = {"Public Service of Canada", "Average – Medium Organizations", "Average – Large Organizations",
           "Average - Medium Organizations", "Average - Large Organizations"}


def label(reg, rid):
    return (f"Public Service Commission of Canada, open data: {reg[rid]['name']}",
            f"Commission de la fonction publique du Canada, données ouvertes : {reg[rid]['name']}")


def sos_views(reg):
    rid, rel = SOS
    rows = read_csv_rows(ROOT / rel)
    hdr = [clean_text(h).lower() for h in rows[0]]
    i = {h: n for n, h in enumerate(hdr)}
    data = [r for r in rows[1:] if len(r) == len(hdr)]
    assert len(data) == 11070, len(data)

    def pair(r, stem):
        return [clean_text(r[i[stem + "_e"]]), clean_text(r[i[stem + "_f"]])]

    def row(r, with_size):
        out = [pair(r, "organization")]
        if with_size:
            out.append(pair(r, "organization_size"))
        return out + [clean_text(r[i["survey_cycle"]]), pair(r, "question"), pair(r, "answer_choice"), pair(r, "n_type"), parse_num(r[i["n"]])]

    org = [row(r, True) for r in data if clean_text(r[i["organization_e"]]) not in NOT_ORG]
    ps = [row(r, False) for r in data if clean_text(r[i["organization_e"]]) in NOT_ORG]
    assert len(org) + len(ps) == len(data) and org and ps
    sen, sfr = label(reg, rid)
    note_en = ("Every value is copied from the Public Service Commission’s open data file for the 2017 Survey of Staffing, which reports the 2011, 2012 and 2013 survey cycles. "
               "Most values are percentages of respondents; the elapsed time questions give a mean or a median in weeks, as the Measure column shows. "
               "Blank cells are unavailable, not zero. Some questions changed between cycles, and the question text says when results cannot be compared across years.")
    note_fr = ("Chaque valeur provient du fichier de données ouvertes de la Commission de la fonction publique pour le Sondage sur la dotation 2017, qui présente les cycles 2011, 2012 et 2013. "
               "La plupart des valeurs sont des pourcentages de répondants; les questions sur le temps écoulé donnent une moyenne ou une médiane en semaines, comme l’indique la colonne Mesure. "
               "Les cellules vides ne sont pas disponibles et ne correspondent pas à zéro. Certaines questions ont changé d’un cycle à l’autre, et le texte de la question indique quand les résultats ne peuvent pas être comparés d’une année à l’autre.")
    common = {"sourceIds": [rid], "sourceUrl": reg[rid]["source"], "sourceLabelEn": sen, "sourceLabelFr": sfr, "csvPath": rel}
    tail = [
        {"en": "Survey cycle", "fr": "Cycle du sondage", "type": "year"},
        {"en": "Question", "fr": "Question", "type": "text"},
        {"en": "Answer", "fr": "Réponse", "type": "text"},
        {"en": "Measure", "fr": "Mesure", "type": "text"},
        {"en": "Value", "fr": "Valeur", "type": "num"},
    ]
    v_org = dict(common,
                 titleEn="Survey of Staffing, 2011 to 2013 cycles: results by organization",
                 titleFr="Sondage sur la dotation, cycles 2011 à 2013 : résultats selon l’organisme",
                 noteEn=note_en, noteFr=note_fr,
                 cols=[{"en": "Organization", "fr": "Organisme", "type": "text"},
                       {"en": "Organization size", "fr": "Taille de l’organisme", "type": "text"}] + tail,
                 rows=org, orgCol=0, labelCol=4, barCol=6,
                 filterCol=3, filterLabelEn="Question", filterLabelFr="Question", filterDefault=org[0][3][0],
                 filter2Col=2, filter2LabelEn="Survey cycle", filter2LabelFr="Cycle du sondage", filter2AllowAll=True)
    v_ps = dict(common,
                titleEn="Survey of Staffing, 2011 to 2013 cycles: public service and organization size averages",
                titleFr="Sondage sur la dotation, cycles 2011 à 2013 : fonction publique et moyennes selon la taille des organismes",
                noteEn=note_en + " The labels for the public service and for the medium and large organization averages are shown as published.",
                noteFr=note_fr + " Les libellés de la fonction publique et des moyennes des organismes de moyenne et de grande taille sont présentés tels qu’ils sont publiés.",
                cols=[{"en": "Public service or size group", "fr": "Fonction publique ou groupe de taille", "type": "text"}] + tail,
                rows=ps, labelCol=3, barCol=5,
                filterCol=2, filterLabelEn="Question", filterLabelFr="Question", filterDefault=ps[0][2][0],
                filter2Col=0, filter2LabelEn="Public service or size group", filter2LabelFr="Fonction publique ou groupe de taille", filter2AllowAll=True)
    return {"sos2017_by_organization": v_org, "sos2017_public_service": v_ps}


def snps_views(reg):
    rid, rel = SNPS
    raw = gzip.open(ROOT / rel, "rb").read()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252")
    rows = list(csv.reader(io.StringIO(text)))
    hdr = [clean_text(h).lower() for h in rows[0]]
    i = {h: n for n, h in enumerate(hdr)}
    data = [r for r in rows[1:] if len(r) == len(hdr)]
    assert {clean_text(r[i["dept_e"]]) for r in data} == {"Federal public service"}

    def pair(r, stem):
        return [clean_text(r[i[stem + "_e"]]), clean_text(r[i[stem + "_f"]])]

    sen, sfr = label(reg, rid)
    out = {k: {} for k in SUMMARIES}
    for pop, (key, vid, name_en, name_fr) in POPS.items():
        sel = [r for r in data if clean_text(r[i["population_e"]]) == pop]
        assert sel, pop
        vrows = [[pair(r, "population3"), pair(r, "population2"), pair(r, "question"), pair(r, "question_value"),
                  parse_num(r[i["shr_w_resp"]], scale_100=True), parse_num(r[i["total_w_resp"]])] for r in sel]
        supp = sum(1 for v in vrows if v[4] is None)
        note_en = ("Staffing and Non-Partisanship Survey 2023, federal public service results, copied from the Public Service Commission’s data visualization file. "
                   "The file gives each share as a proportion; the table shows it as a percentage and the download keeps the published value. "
                   "Weighted respondents is the publisher’s weighted count. Each question was asked of the respondent group shown. "
                   "Blank cells were suppressed by the publisher and are unavailable, not zero. Group labels are shown as published.")
        note_fr = ("Sondage sur la dotation et l’impartialité politique 2023, résultats de la fonction publique fédérale, tirés du fichier de visualisation des données de la Commission de la fonction publique. "
                   "Le fichier donne chaque part sous forme de proportion; le tableau l’affiche en pourcentage et le fichier téléchargeable conserve la valeur publiée. "
                   "Les répondants pondérés correspondent au nombre pondéré publié. Chaque question a été posée au groupe de répondants indiqué. "
                   "Les cellules vides ont été supprimées par l’éditeur et ne sont pas disponibles; elles ne correspondent pas à zéro. Les libellés des groupes sont présentés tels qu’ils sont publiés.")
        if supp:
            note_en += f" {supp} of {len(vrows)} shares in this table are suppressed."
            note_fr += f" {supp} des {len(vrows)} parts de ce tableau sont supprimées."
        cap_en = name_en[0].upper() + name_en[1:]
        cap_fr = name_fr[0].upper() + name_fr[1:]
        art = ARTICLE[vid]
        out[key][vid] = {
            "titleEn": f"Staffing and Non-Partisanship Survey 2023: answers by {name_en}, federal public service",
            "titleFr": f"Sondage sur la dotation et l’impartialité politique 2023 : réponses selon {art}{name_fr}, fonction publique fédérale",
            "sourceIds": [rid], "sourceUrl": reg[rid]["source"], "sourceLabelEn": sen, "sourceLabelFr": sfr, "csvPath": rel,
            "noteEn": note_en, "noteFr": note_fr,
            "cols": [
                {"en": cap_en, "fr": cap_fr, "type": "text"},
                {"en": "Respondent group", "fr": "Groupe de répondants", "type": "text"},
                {"en": "Question", "fr": "Question", "type": "text"},
                {"en": "Answer", "fr": "Réponse", "type": "text"},
                {"en": "Share (%)", "fr": "Part (%)", "type": "pct"},
                {"en": "Weighted respondents", "fr": "Répondants pondérés", "type": "num"},
            ],
            "rows": vrows, "labelCol": 3, "barCol": 4, "barMax": 100,
            "filterCol": 2, "filterLabelEn": "Question", "filterLabelFr": "Question", "filterDefault": vrows[0][2][0],
            "filter2Col": 0, "filter2LabelEn": cap_en, "filter2LabelFr": cap_fr, "filter2AllowAll": True,
        }
    return out


def main():
    check_only = "--check" in sys.argv
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    for rid in (SOS[0], SNPS[0]):
        assert rid in reg and not reg[rid].get("excluded"), rid
    out = snps_views(reg)
    sos = sos_views(reg)
    out["wave15sos"]["sos2017_by_organization"] = sos["sos2017_by_organization"]
    out["wave15"]["sos2017_public_service"] = sos["sos2017_public_service"]
    for key, fname in SUMMARIES.items():
        text = json.dumps({"wave": key, "generated": "2026-12-13", "views": out[key]}, ensure_ascii=False, separators=(",", ":")) + "\n"
        write_checked(OUT_DIR / fname, text, check_only=check_only)
        if not check_only:
            print(f"{key}: {len(out[key])} views, {sum(len(v['rows']) for v in out[key].values())} rows, {len(text) // 1024} KB")
    rebuild_dept_index(check_only=check_only)


if __name__ == "__main__":
    main()
