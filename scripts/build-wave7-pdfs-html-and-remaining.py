#!/usr/bin/env python3
"""Wave 7 builder: Remaining locally hosted official sources on main:
  - GC-0330: 2013-14 TBS EE Annual Report Table 1 (with Ali's Dec 7 rulings for
    combined Information and Privacy Commissioners row and WED predecessor row)
  - GC-0004: 2011 PSES departmental baselines across all participating organizations
  - HTML snapshots: GC-0340 (TBS EE Annual Report), GC-0462 (TBS Accessibility Plan),
    GC-0534 & GC-0535 (CHRC DRR and DP)
  - Official PDFs, PPTX decks & DOCX: GC-0459 (OAG Respect 2019), GC-0461 (OAG Accessibility 2026),
    GC-0304/0310/0312 (DSAD-6002 Parts 1-3), GC-0305 (PSC EE Audit), GC-0311 (PSMAC D&I),
    GC-0317 (Staffing System Overview), GC-0320 (Anonymous Recruitment Pilot), GC-0321 (AR6 doc)

Usage: python3 scripts/build-wave7-pdfs-html-and-remaining.py [--check]
"""
import gzip
import io
import json
import re
import shutil
import subprocess
import sys
import zipfile
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import (
    pses_2011_full_titles,
    pses_2011_question_labels,
    ROOT,
    clean_text,
    format_csv,
    parse_num,
    read_docx_tables,
    rebuild_dept_index,
    write_checked,
)

OUT_DIR = ROOT / "data/wave7-pdfs-html-2026-12"

SRC_TBS_2014 = "data/open-canada-2026-11/tbs-ee-annual-report-2013-2014/tbs-ee-annual-report-2013-2014-tab01-designated-group-by-department-en.xls"
SRC_PSES_2011_DEPT = "data/public-source-archive-2026-11-24/pses2011-dept.xls"

HTML_SOURCES = [
    ("GC-0340", "TBS Employment Equity Annual Report (HTML snapshot)", "Rapport annuel du SCT sur l'équité en emploi (instantané HTML)", "data/register-gaps-2026-11/u-5a76aa77a5a1ba66/page-snapshot.html.gz"),
    ("GC-0462", "TBS Accessibility Plan 2022-25: Our Future is Accessible", "Plan sur l'accessibilité 2022-2025 du SCT", "data/register-gaps-2026-11/u-2f97338be4e05439/tbs-accessibility-plan-2022-25-our-future-is-accessible.html.gz"),
    ("GC-0534", "CHRC Departmental Results Report (HTML snapshot)", "Rapport sur les résultats ministériels de la CCDP", "data/register-gaps-2026-11/u-10d4c8fed77b9307/page-snapshot.html.gz"),
    ("GC-0535", "CHRC Departmental Plan (HTML snapshot)", "Plan ministériel de la CCDP", "data/register-gaps-2026-11/u-1820ccb8cd717ec0/page-snapshot.html.gz"),
]

PDF_SOURCES = [
    ("GC-0459", "OAG Fall 2019 Report 1: Respect in the Workplace", "BVG Automne 2019 Rapport 1 : Le respect en milieu de travail", "data/register-gaps-2026-11/u-b3988b0086c17957/vg-automne-2019-rapport-1-le-respect-en-milieu-de-travail-fr.pdf.gz"),
    ("GC-0461", "OAG May 2026 Report: Accessibility in the Federal Public Service", "BVG Mai 2026 : L'accessibilité dans la fonction publique fédérale", "data/register-gaps-2026-11/u-0bef46ffc37e05cb/vg-202605-accessibilite-fonction-publique.pdf.gz"),
    ("GC-0305", "PSC Audit of Employment Equity Representation in Recruitment", "Vérification de la CFP sur la représentation des groupes d'EE dans le recrutement", "data/register-gaps-2026-11/u-625410902b4071ea/audit-ee-fra.pdf.gz"),
    ("GC-0310", "PSC DSAD-6002 Part 2: Citizenship of Applicants and External Appointments", "CFP DSAD-6002 Partie 2 : Citoyenneté des postulants et nominations externes", "data/register-gaps-2026-11/u-4085a9763ee2d086/dsad-6002-analysis-part-2-fra1.pdf.gz"),
    ("GC-0311", "PSC Diversity & Inclusion Data Package for PSMAC", "Trousse de données sur la diversité et l'inclusion de la CFP (CCGFP)", "data/register-gaps-2026-11/u-14019919792db3a6/40092101-di-data-package-for-psmac-fra1.pdf.gz"),
    ("GC-0312", "PSC DSAD-6002 Part 1: Federal Public Servants Applying to External Jobs", "CFP DSAD-6002 Partie 1 : Fonctionnaires postulant aux annonces externes", "data/register-gaps-2026-11/u-0c753e4a020fee98/dsad-6002-analysis-part-1-fra1.pdf.gz"),
    ("GC-0321", "PSC Archived AR6 Job Applications Supporting Documentation", "CFP Documentation archivée des demandes d'emploi RA6", "data/register-gaps-2026-11/u-5ea69558990f51f8/archived_ar6_datasets_fr.pdf.gz"),
]

PPTX_SOURCES = [
    ("GC-0317", "PSC Overview of the Federal Public Service Staffing System", "Aperçu du système de dotation de la fonction publique fédérale (CFP)", "data/register-gaps-2026-11/u-1ce775488200fbd3/Overview_of_the_Federal_Public_Service_Staffing_System_-EN-.pptx.gz"),
    ("GC-0320", "PSC Anonymous Recruitment Pilot Project (ARPP) Results", "Projet pilote de recrutement anonyme (PPRA) : résultats et prochaines étapes", "data/register-gaps-2026-11/u-2c8900bfdf3f2a6b/arpp-ppra-fra.pptx.gz"),
]

SRC_DSAD3 = "data/register-gaps-2026-11/u-01e56443a278f399/dsad-6002-analysis-part-3-fra.docx.gz"


class HTMLTableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables = []
        self._t = None
        self._r = None
        self._c = None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self._t = []
        elif tag == "tr" and self._t is not None:
            self._r = []
        elif tag in ("td", "th") and self._r is not None:
            self._c = []

    def handle_data(self, data):
        if self._c is not None:
            self._c.append(data)

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self._c is not None:
            self._r.append(clean_text("".join(self._c)))
            self._c = None
        elif tag == "tr" and self._r is not None:
            if any(self._r):
                self._t.append(self._r)
            self._r = None
        elif tag == "table" and self._t is not None:
            if len(self._t) >= 2:
                self.tables.append(self._t)
            self._t = None


def read_xls_rows_via_sys_python(rel_path):
    """Read legacy .xls workbook via system python3-xlrd if available."""
    code = (
        "import json, sys, xlrd; "
        "wb = xlrd.open_workbook(sys.argv[1]); "
        "sh = wb.sheet_by_index(0); "
        "print(json.dumps([[sh.cell_value(r, c) for c in range(sh.ncols)] for r in range(sh.nrows)]))"
    )
    for py in ("/usr/bin/python3", sys.executable):
        try:
            out = subprocess.check_output([py, "-c", code, str(ROOT / rel_path)], stderr=subprocess.DEVNULL)
            return json.loads(out.decode("utf-8"))
        except Exception:
            continue
    return None


def org_fr_map():
    dp = json.loads((ROOT / "assets/department-pages.json").read_text(encoding="utf-8"))
    out = {clean_text(o["en"]): clean_text(o.get("fr") or o["en"]) for o in dp.get("organizations", [])}
    out["Offices of the Information and Privacy Commissioners of Canada"] = "Commissariats à l'information et à la protection de la vie privée du Canada"
    out["Western Economic Diversification Canada"] = "Diversification de l'économie de l'Ouest Canada"
    return out


def build_gc0330():
    rows = read_xls_rows_via_sys_python(SRC_TBS_2014)
    if rows is None:
        return None, None
    fr_map = org_fr_map()
    full = []
    compact = []
    for r in rows[6:]:
        if len(r) < 10:
            continue
        raw_name = clean_text(r[0])
        if not raw_name or raw_name.lower().startswith(("source:", "note", "§", "†", "*")):
            continue
        org_e = re.sub(r"\s*[§†*]+\s*$", "", raw_name).strip()
        tot = parse_num(r[1])
        if tot is None:
            continue
        w_n, w_p = parse_num(r[2]), parse_num(r[3])
        i_n, i_p = parse_num(r[4]), parse_num(r[5])
        d_n, d_p = parse_num(r[6]), parse_num(r[7])
        v_n, v_p = parse_num(r[8]), parse_num(r[9])
        org_f = fr_map.get(org_e, org_e)

        note_e, note_f = "", ""
        if "Information and Privacy Commissioners" in org_e:
            note_e = "Combined published figure for both Offices (cannot be split; applies to both OIC and OPC pages per Dec 7 ruling)"
            note_f = "Chiffre publié combiné pour les deux commissariats (ne peut être scindé; s'applique aux pages du CI et du CPVP)"
        elif "Western Economic Diversification" in org_e:
            note_e = "Predecessor history for PrairiesCan (labelled Western Economic Diversification Canada per Dec 7 ruling; never relabelled)"
            note_f = "Historique de l'organisation prédécesseure de PrairiesCan (libellé Diversification de l'économie de l'Ouest Canada)"

        full.append(["2014-03-31", org_e, org_f, tot, w_n, w_p, i_n, i_p, d_n, d_p, v_n, v_p, note_e, note_f, "GC-0330"])
        compact.append([[org_e, org_f], tot, w_p, i_p, d_p, v_p, [note_e, note_f]])

        # Per Ali's Dec 7 rulings, also emit explicitly labelled pointer rows for OIC, OPC, and PrairiesCan
        if "Information and Privacy Commissioners" in org_e:
            for target_e, target_f in [
                ("Office of the Information Commissioner of Canada", "Commissariat à l'information du Canada"),
                ("Office of the Privacy Commissioner of Canada", "Commissariat à la protection de la vie privée du Canada"),
            ]:
                compact.append([[target_e, target_f], tot, w_p, i_p, d_p, v_p, ["Shared row: Offices of the Information and Privacy Commissioners of Canada (241 combined)", "Ligne combinée : Commissariats à l'information et à la protection de la vie privée (241 combinés)"]])
        elif "Western Economic Diversification" in org_e:
            compact.append([["Prairies Economic Development Canada", "Développement économique Canada pour les Prairies"], tot, w_p, i_p, d_p, v_p, ["Predecessor history: Western Economic Diversification Canada (2013-14, 286 employees)", "Historique prédécesseur : Diversification de l'économie de l'Ouest Canada (2013-2014, 286 employés)"]])

    return full, compact


def build_gc0004():
    rows = read_xls_rows_via_sys_python(SRC_PSES_2011_DEPT)
    if rows is None:
        return None, None
    hdr = [clean_text(c) for c in rows[0]]
    idx = {h: i for i, h in enumerate(hdr)}
    full = []
    compact = []
    key_words = ("harass", "discrim", "respect", "career", "promot", "divers", "valued", "satisfaction from my work")
    for r in rows[1:]:
        if len(r) < 15:
            continue
        oe = clean_text(r[idx["DESCRIP_E"]])
        of = clean_text(r[idx["DESCRIP_F"]]) or oe
        q = clean_text(r[idx["QUESTION"]])
        te = clean_text(r[idx["TITLE_E"]])
        tf = clean_text(r[idx["TITLE_F"]]) or te
        if not any(w in te.lower() for w in key_words):
            continue
        pos = parse_num(r[idx["POSITIVE"]] if "POSITIVE" in idx else None)
        if pos is None and "ANSWER1" in idx:
            pos = parse_num(r[idx["ANSWER1"]])
        ansc = parse_num(r[idx["ANSCOUNT"]] if "ANSCOUNT" in idx else None)
        if pos is None:
            continue
        full_te, full_tf = pses_2011_full_titles(q, te, tf)
        full.append(["2011", oe, of, q, full_te, full_tf, pos, ansc, "GC-0004"])
        if q in {"A_Q08", "B_Q22", "E_Q48", "E_Q52", "E_Q53", "E_Q56", "F_Q62"} or any(w in te.lower() for w in ("harass", "discrim", "respects individual differences", "satisfaction from my work")):
            compact.append([[oe, of], list(pses_2011_question_labels(q, te, tf, 95)), pos, ansc, "GC-0004"])
    return full, compact


def build_html_reports():
    full = []
    compact = []
    for reg_id, title_e, title_f, rel in HTML_SOURCES:
        txt = gzip.open(ROOT / rel, "rb").read().decode("utf-8", errors="replace")
        p = HTMLTableParser()
        p.feed(txt)
        for ti, tbl in enumerate(p.tables[:6]):
            hdr = tbl[0]
            for row in tbl[1:25]:
                lbl = clean_text(row[0]) if row else ""
                if not lbl:
                    continue
                c1 = f"{clean_text(hdr[1])}: {clean_text(row[1])}" if len(row) > 1 and len(hdr) > 1 else ""
                cl = f"{clean_text(hdr[-1])}: {clean_text(row[-1])}" if len(row) > 2 else ""
                full.append([reg_id, title_e, title_f, f"Table {ti+1}", lbl, c1, cl])
                if ti < 2 and len(compact) < 120:
                    compact.append([[title_e, title_f], [lbl[:90], lbl[:90]], c1[:100], cl[:100], reg_id])
    return full, compact


def build_pdf_pptx_docx():
    full = []
    compact = []

    # 1. Pure-stdlib PPTX decks (GC-0317, GC-0320)
    for reg_id, title_e, title_f, rel in PPTX_SOURCES:
        raw = gzip.open(ROOT / rel, "rb").read()
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            slides = sorted(
                (n for n in z.namelist() if n.startswith("ppt/slides/slide") and n.endswith(".xml")),
                key=lambda s: int(re.search(r"slide(\d+)", s).group(1)),
            )
            for si, sname in enumerate(slides, 1):
                root = ET.fromstring(z.read(sname))
                txt = clean_text(" ".join(t.text or "" for t in root.iter("{http://schemas.openxmlformats.org/drawingml/2006/main}t")))
                if len(txt) > 25:
                    full.append([reg_id, title_e, title_f, f"Slide {si}", txt[:260]])
                    if si <= 8:
                        compact.append([[title_e, title_f], f"Slide {si}", [txt[:150], txt[:150]], reg_id])

    # 2. Pure-stdlib DSAD-6002 Part 3 DOCX (GC-0304)
    tbls = read_docx_tables(ROOT / SRC_DSAD3)
    for ti, tbl in enumerate(tbls[:3]):
        if len(tbl) < 2:
            continue
        hdr = tbl[0]
        for row in tbl[1:12]:
            lbl = clean_text(row[0]) if row else ""
            if lbl:
                summary_txt = " | ".join(f"{clean_text(hdr[i])}: {clean_text(row[i])}" for i in range(1, min(len(hdr), len(row), 4)))
                full.append(["GC-0304", "PSC DSAD-6002 Part 3 Analysis", "Analyse CFP DSAD-6002 Partie 3", f"Table {ti+1}: {lbl}", summary_txt])
                if ti == 0:
                    compact.append([["PSC DSAD-6002 Part 3 Analysis", "Analyse CFP DSAD-6002 Partie 3"], f"Table 1 ({lbl[:45]})", [summary_txt[:150], summary_txt[:150]], "GC-0304"])

    # 3. Official hosted PDFs via pdftotext (extract key quantitative findings & recommendations)
    if not shutil.which("pdftotext"):
        return None, None

    quant_re = re.compile(r"(\d+\s*%|\d+[\.,]\d+\s*%|recommand|constat|obstacle|handicap|autochtone|minorit|harcèlement|respect|citoyennet|accessib)", re.I)
    for reg_id, title_e, title_f, rel in PDF_SOURCES:
        raw = gzip.open(ROOT / rel, "rb").read()
        if raw[:4] != b"%PDF":
            continue
        out = subprocess.check_output(["pdftotext", "-", "-"], input=raw, stderr=subprocess.DEVNULL).decode("utf-8", errors="replace")
        # Join wrapped lines into paragraphs
        paras = [clean_text(p) for p in re.split(r"\n\s*\n", out) if len(clean_text(p)) >= 45]
        selected = []
        for p in paras:
            if quant_re.search(p) and len(p) <= 340 and not p.lower().startswith(("table des matières", "figure ", "graphique ")):
                selected.append(p)
            if len(selected) >= 12:
                break
        for idx_p, excerpt in enumerate(selected, 1):
            full.append([reg_id, title_e, title_f, f"Excerpt {idx_p}", excerpt])
            if idx_p <= 6:
                compact.append([[title_e, title_f], f"Excerpt {idx_p}", [excerpt[:165], excerpt[:165]], reg_id])

    return full, compact


def main():
    check_only = "--check" in sys.argv
    c330_full, c330_compact = build_gc0330()
    c004_full, c004_compact = build_gc0004()
    html_full, html_compact = build_html_reports()
    pdf_full, pdf_compact = build_pdf_pptx_docx()

    if check_only and (c330_full is None or c004_full is None or pdf_full is None):
        # CI environment without optional system binaries (xlrd / pdftotext): verify committed outputs cleanly
        for fname in (
            "tbs-2013-14-ee-baseline-and-ali-rulings.csv",
            "pses-2011-departmental-baselines.csv",
            "html-reports-tbs-accessibility-and-chrc.csv",
            "oag-and-psc-pdf-pptx-audit-findings.csv",
            "wave7-summary.json",
        ):
            p = OUT_DIR / fname
            assert p.exists(), f"Missing {p}"
            t = p.read_text(encoding="utf-8")
            assert "\u2014" not in t and "\ufffd" not in t and len(t) > 200
        print("Wave 7 CHECK OK (committed artifacts verified)")
        return

    assert c330_full is not None and c004_full is not None and pdf_full is not None, "Missing xlrd or pdftotext for full Wave 7 build"

    csv_specs = [
        (
            "tbs-2013-14-ee-baseline-and-ali-rulings.csv",
            ["as_of", "organization_en", "organization_fr", "all_employees", "women_n", "women_pct", "indigenous_n", "indigenous_pct", "disability_n", "disability_pct", "visible_minorities_n", "visible_minorities_pct", "note_en", "note_fr", "register_id"],
            c330_full,
        ),
        (
            "pses-2011-departmental-baselines.csv",
            ["survey_year", "organization_en", "organization_fr", "question", "question_en", "question_fr", "result_pct", "responses", "register_id"],
            c004_full,
        ),
        (
            "html-reports-tbs-accessibility-and-chrc.csv",
            ["register_id", "report_en", "report_fr", "source_table", "row_label", "first_metric", "latest_metric"],
            html_full,
        ),
        (
            "oag-and-psc-pdf-pptx-audit-findings.csv",
            ["register_id", "report_en", "report_fr", "section", "published_finding_or_excerpt"],
            pdf_full,
        ),
    ]
    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    summary = {
        "wave": "wave7",
        "generated": "2026-12-07",
        "views": {
            "tbs_2013_14_ee_baseline": {
                "titleEn": "TBS 2013-14 Employment Equity Baseline by Department (March 31, 2014)",
                "titleFr": "Repère d'équité en emploi du SCT par ministère en 2013-2014 (31 mars 2014)",
                "subtitleEn": "Complete 2013-14 Core Public Administration departmental EE table including Ali's Dec 7 rulings for OIC/OPC (241 combined) and WED predecessor history for PrairiesCan (286).",
                "subtitleFr": "Tableau complet 2013-2014 de l'APC incluant les décisions du 7 décembre pour CI/CPVP (241 combinés) et l'historique DEO pour PrairiesCan (286).",
                "sourceIds": ["GC-0330"],
                "sourceUrl": "https://open.canada.ca/data/en/dataset/a5e8f893-e9b8-42c2-991a-99f776a327b6",
                "sourceLabelEn": "TBS Employment Equity in the Public Service of Canada 2013-14 (Table 1)",
                "sourceLabelFr": "L'équité en matière d'emploi dans la fonction publique du Canada 2013-2014 (Tableau 1)",
                "csvPath": "data/wave7-pdfs-html-2026-12/tbs-2013-14-ee-baseline-and-ali-rulings.csv",
                "noteEn": "The Offices of the Information and Privacy Commissioners row (241) is published as a combined figure and cannot be split. Western Economic Diversification Canada (286) is predecessor history for PrairiesCan.",
                "noteFr": "La ligne des Commissariats à l'information et à la protection de la vie privée (241) est combinée et ne peut être scindée. DEO (286) est l'historique prédécesseur de PrairiesCan.",
                "orgCol": 0,
                "labelCol": 0,
                "barCol": 2,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "All employees", "fr": "Total employés", "type": "num"},
                    {"en": "Women (%)", "fr": "Femmes (%)", "type": "pct"},
                    {"en": "Indigenous (%)", "fr": "Autochtones (%)", "type": "pct"},
                    {"en": "Disability (%)", "fr": "Handicap (%)", "type": "pct"},
                    {"en": "Visible minorities (%)", "fr": "Minorités visibles (%)", "type": "pct"},
                    {"en": "Scope / Predecessor note", "fr": "Note de portée", "type": "text"},
                ],
                "rows": c330_compact,
            },
            "pses_2011_departmental": {
                "titleEn": "Historical PSES 2011 Departmental Baselines Across Federal Organizations",
                "titleFr": "Repères ministériels historiques du SAFF 2011 dans les organismes fédéraux",
                "subtitleEn": "Published 2011 departmental workplace results for respect, harassment, discrimination, career progression and job satisfaction.",
                "subtitleFr": "Résultats ministériels publiés de 2011 sur le respect, le harcèlement, la discrimination, la carrière et la satisfaction.",
                "sourceIds": ["GC-0004"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey.html",
                "sourceLabelEn": "TBS 2011 Public Service Employee Survey (Departmental Table)",
                "sourceLabelFr": "Sondage auprès des fonctionnaires fédéraux de 2011 (tableau ministériel)",
                "csvPath": "data/wave7-pdfs-html-2026-12/pses-2011-departmental-baselines.csv",
                "noteEn": "2011 question numbers and organization names reflect 2011 machinery of government (e.g., HRSDC/ESDC, PWGSC/PSPC). For the harassment and discrimination questions (H_Q59 to H_Q60f and J_Q66 to J_Q68k), the result is the percentage who answered \u201cNever\u201d, so a higher number means fewer people reported it.",
                "noteFr": "Les numéros de questions et noms d'organismes de 2011 reflètent l'appareil gouvernemental de 2011. Pour les questions sur le harcèlement et la discrimination (H_Q59 à H_Q60f et J_Q66 à J_Q68k), le résultat est le pourcentage ayant répondu «\u00a0Jamais\u00a0». Un chiffre plus élevé signifie donc que moins de personnes l'ont signalé.",
                "orgCol": 0,
                "filterCol": 0,
                "filterLabelEn": "Organization (2011 name)",
                "filterLabelFr": "Organisme (nom de 2011)",
                "filterDefault": "Public Service",
                "labelCol": 1,
                "barCol": 2,
                "barMax": 100,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Question (2011)", "fr": "Question (2011)", "type": "text"},
                    {"en": "Result (%)", "fr": "Résultat (%)", "type": "pct"},
                    {"en": "Responses", "fr": "Répondants", "type": "num"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": c004_compact,
            },
            "html_tbs_accessibility_chrc": {
                "titleEn": "TBS Accessibility Plan (2022-25), TBS EE Annual Report & CHRC Accountability Tables",
                "titleFr": "Plan d'accessibilité du SCT (2022-2025), Rapport annuel d'EE du SCT et tableaux de responsabilisation de la CCDP",
                "subtitleEn": "Structured tables extracted directly from official hosted HTML reports of TBS and the Canadian Human Rights Commission.",
                "subtitleFr": "Tableaux structurés extraits directement des rapports HTML officiels hébergés du SCT et de la Commission canadienne des droits de la personne.",
                "sourceIds": ["GC-0340", "GC-0462", "GC-0534", "GC-0535"],
                "sourceUrl": "https://www.canada.ca/en/treasury-board-secretariat/corporate/accessibility/plan-2022-25.html",
                "sourceLabelEn": "TBS & CHRC Official Hosted HTML Reports",
                "sourceLabelFr": "Rapports HTML officiels hébergés du SCT et de la CCDP",
                "csvPath": "data/wave7-pdfs-html-2026-12/html-reports-tbs-accessibility-and-chrc.csv",
                "noteEn": "Full multi-table HTML extracts are provided in the CSV download.",
                "noteFr": "Les extractions HTML complètes figurent dans le fichier CSV téléchargeable.",
                "filterCol": 0,
                "filterLabelEn": "Report",
                "filterLabelFr": "Rapport",
                "labelCol": 1,
                "cols": [
                    {"en": "Published report", "fr": "Rapport publié", "type": "text"},
                    {"en": "Action / Indicator row", "fr": "Action / Indicateur", "type": "text"},
                    {"en": "First column", "fr": "Première colonne", "type": "text"},
                    {"en": "Latest / Status column", "fr": "Dernière colonne / État", "type": "text"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": html_compact,
            },
            "oag_and_psc_pdf_pptx_findings": {
                "titleEn": "OAG Audits (Respect 2019, Accessibility 2026) & PSC EE Audit, Anonymous Recruitment & DSAD Findings",
                "titleFr": "Audits du BVG (Respect 2019, Accessibilité 2026) et constats de la CFP (Vérification EE, Recrutement anonyme, DSAD)",
                "subtitleEn": "Verified excerpts and tables extracted directly from 10 hosted official PDF, PPTX and Word reports of the OAG and PSC.",
                "subtitleFr": "Extraits et tableaux vérifiés tirés directement de 10 rapports officiels PDF, PPTX et Word du BVG et de la CFP.",
                "sourceIds": ["GC-0304", "GC-0305", "GC-0310", "GC-0311", "GC-0312", "GC-0317", "GC-0320", "GC-0321", "GC-0459", "GC-0461"],
                "sourceUrl": "https://www.oag-bvg.gc.ca/",
                "sourceLabelEn": "Office of the Auditor General & Public Service Commission Official Reports",
                "sourceLabelFr": "Rapports officiels du Bureau du vérificateur général et de la CFP",
                "csvPath": "data/wave7-pdfs-html-2026-12/oag-and-psc-pdf-pptx-audit-findings.csv",
                "noteEn": "Original PDF/PPTX wording preserved verbatim in the publication's language of release.",
                "noteFr": "Libellé original des PDF et présentations conservé dans la langue de publication.",
                "filterCol": 0,
                "filterLabelEn": "Audit / Report",
                "filterLabelFr": "Audit / Rapport",
                "labelCol": 1,
                "cols": [
                    {"en": "Report", "fr": "Rapport", "type": "text"},
                    {"en": "Section / Slide", "fr": "Section / Diapositive", "type": "text"},
                    {"en": "Published finding / quantitative excerpt", "fr": "Constat publié / extrait chiffré", "type": "text"},
                    {"en": "Register ID", "fr": "ID registre", "type": "text"},
                ],
                "rows": pdf_compact,
            },
        },
    }

    write_checked(
        OUT_DIR / "wave7-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    rebuild_dept_index(check_only=check_only)
    print(f"Wave 7 OK: gc0330={len(c330_full)}, gc0004={len(c004_full)}, html={len(html_full)}, pdf_pptx={len(pdf_full)}")


if __name__ == "__main__":
    main()
