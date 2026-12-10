#!/usr/bin/env python3
"""Wave 9 builder: department-published employment equity (EE) files shown inline
on each department's own profile page.

Covers:
  - Canada School of Public Service EE representation, 2018-2019 to 2024-2025
    (GC-0395 to GC-0401), with labels from the data dictionary (GC-0402).
  - Communications Security Establishment EE representation, 2010 to 2020
    (GC-0384, editions 2018, 2019 and 2020).
  - Canadian Security Intelligence Service EE representation, 1988-1989 to
    2018-2019 (GC-0389).

Held (not displayed), with the reason recorded in HOLDS below:
  - GC-0391 CSIS designated group members by age range, 2018-2019.
  - GC-0419 Parks Canada EE reports (hosted copy is an index page only).
  - GC-0421 Canada Energy Regulator EE reports (hosted copy is an index page only).

Every value is copied from the hosted source file. Nothing is computed, imputed or
reconstructed. Every view sets orgCol so it mounts only on that organization's page.

Usage: python3 scripts/build-wave9-departmental-ee.py [--check]
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import (  # noqa: E402
    ROOT,
    clean_text,
    format_csv,
    norm_org,
    parse_num,
    read_csv_rows,
    read_xlsx,
    write_checked,
)

OUT_DIR = ROOT / "data/wave9-departmental-ee-2026-12"
OUT_REL = "data/wave9-departmental-ee-2026-12"
REGISTER = ROOT / "data/source-register-status.json"
DEPT_PAGES = ROOT / "assets/department-pages.json"

SRC_DIR = "data/employer-equity-sources-2026-11"
CSPS_FILES = [
    ("GC-0395", "2018-2019", f"{SRC_DIR}/csps/csps-ee-representation-2018-2019.csv"),
    ("GC-0396", "2019-2020", f"{SRC_DIR}/csps/csps-ee-representation-2019-2020.csv"),
    ("GC-0397", "2020-2021", f"{SRC_DIR}/csps/csps-ee-representation-2020-2021.csv"),
    ("GC-0398", "2021-2022", f"{SRC_DIR}/csps/csps-ee-representation-2021-2022.csv"),
    ("GC-0399", "2022-2023", f"{SRC_DIR}/csps/csps-ee-representation-2022-2023.csv"),
    ("GC-0400", "2023-2024", f"{SRC_DIR}/csps/csps-ee-representation-2023-2024.csv"),
    ("GC-0401", "2024-2025", f"{SRC_DIR}/csps/csps-ee-representation-2024-2025.csv"),
]
CSPS_DICT = f"{SRC_DIR}/csps/csps-ee-representation-data-dictionary-2021-present.xlsx"
CSE_EDITIONS = [
    ("2018", f"{SRC_DIR}/cse/cse-employment-equity-2018.csv"),
    ("2019", f"{SRC_DIR}/cse/cse-employment-equity-2019.csv"),
    ("2020", f"{SRC_DIR}/cse/cse-employment-equity-2020.csv"),
]
CSIS_SERIES = f"{SRC_DIR}/csis/csis-ee-representation-2020.csv"

# Group labels. English and French labels follow the published files and the
# CSPS data dictionary (GC-0402), which uses the Employment Equity Act terms.
GROUPS = {
    "women": ("Women", "Femmes"),
    "aboriginal": ("Aboriginal peoples", "Autochtones"),
    "disability": ("Persons with disabilities", "Personnes handicapées"),
    "vm": ("Visible minorities", "Minorités visibles"),
}

HOLDS = {
    "GC-0391": (
        "CSIS designated group members by age range, 2018-2019: the published file gives 90.00% for "
        "Aboriginal peoples aged 55 and over (2.3% overall), a likely publisher error. The site keeps "
        "this record link-only by an earlier ruling, and tests/gc-waves-2-to-6.test.cjs lists it as a "
        "forbidden view source. Not displayed; the value is not corrected or removed."
    ),
    "GC-0419": (
        "Parks Canada EE reports: the hosted copy is the report index page only (links to six "
        "annual reports, no data tables). No repository copy of the reports themselves."
    ),
    "GC-0421": (
        "Canada Energy Regulator EE reports: the hosted copy is the report index page only (links to "
        "six annual reports, no data tables). No repository copy of the reports themselves."
    ),
}


def group_key(label):
    s = label.lower()
    if "women" in s or "femmes" in s:
        return "women"
    if "aboriginal" in s or "autochtone" in s:
        return "aboriginal"
    if "disabilit" in s or "handicap" in s:
        return "disability"
    if "visible" in s or "minorit" in s:
        return "vm"
    raise SystemExit(f"Unrecognized group label: {label!r}")


def load_register():
    reg = json.loads(REGISTER.read_text(encoding="utf-8"))
    return {r["id"]: r for r in reg["rows"]}


def org_pair(english):
    """Return [en, fr] exactly as in assets/department-pages.json, with an alias check."""
    dp = json.loads(DEPT_PAGES.read_text(encoding="utf-8"))
    for o in dp["organizations"]:
        if o["en"] == english:
            keys = {norm_org(x) for x in [o["en"], o.get("fr", "")] + list(o.get("aliases", []))}
            pair = [o["en"], o.get("fr") or o["en"]]
            for name in pair:
                assert norm_org(name) in keys, f"{name} does not match aliases for {english}"
            return pair
    raise SystemExit(f"Organization not in department-pages.json: {english}")


def check_dictionary():
    """Confirm the CSPS data dictionary (GC-0402) defines the four groups used as labels."""
    wb = read_xlsx(ROOT / CSPS_DICT)
    en_terms = {clean_text(r[0]).rstrip(":").strip() for r in wb["English"] if r and r[0]}
    fr_terms = {clean_text(r[0]).rstrip(":").strip() for r in wb["French"] if r and r[0]}
    for t in ("Women", "Aboriginal Peoples", "Persons with disabilities", "Visible minorities", "Employment Equity Representation"):
        assert t in en_terms, f"CSPS dictionary lacks English term {t}"
    for t in ("Femmes", "Autochtones", "Personnes handicapées", "Minorités visibles"):
        assert t in fr_terms, f"CSPS dictionary lacks French term {t}"


def build_csps(org):
    check_dictionary()
    rows, full = [], []
    for reg_id, fy, rel in CSPS_FILES:
        src = read_csv_rows(ROOT / rel)
        assert fy in clean_text(src[0][0]), f"{rel}: fiscal year {fy} not in title"
        hdr = next(r for r in src if r and "Designated Groups" in r[0])
        raw_date = clean_text(hdr[1])
        m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})$", raw_date)
        as_of = f"{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}" if m else raw_date
        assert re.match(r"^\d{4}-03-31$", as_of), f"{rel}: unexpected date {raw_date}"
        for r in src[src.index(hdr) + 1:]:
            if len(r) < 2 or not clean_text(r[0]):
                continue
            published = clean_text(r[0])
            gk = group_key(published)
            ge, gf = GROUPS[gk]
            val = parse_num(r[1])
            rows.append([org, fy, as_of, [ge, gf], val, reg_id])
            full.append([org[0], org[1], fy, as_of, ge, gf, published, clean_text(r[1]), val, reg_id, rel])
    return rows, full


def build_cse(org):
    editions = {}
    for ed, rel in CSE_EDITIONS:
        src = read_csv_rows(ROOT / rel)
        hdr = [clean_text(c) for c in src[1]]
        series = {}
        for r in src[2:]:
            if len(r) < 5 or not clean_text(r[0]):
                continue
            raw_date = clean_text(r[0])
            m = re.match(r"^31-Mar-(\d{2})$", raw_date)
            assert m, f"{rel}: unexpected date {raw_date}"
            as_of = f"20{m.group(1)}-03-31"
            for ci in range(1, 5):
                series[(as_of, group_key(hdr[ci]))] = (hdr[ci], clean_text(r[ci]), parse_num(r[ci]))
        editions[ed] = (rel, series)
    # Earlier editions must repeat the same figures as the latest edition.
    latest_rel, latest = editions["2020"]
    mismatches = []
    for ed in ("2018", "2019"):
        _, s = editions[ed]
        for k, v in s.items():
            if k not in latest or latest[k][2] != v[2]:
                mismatches.append((ed, k, v[1], latest.get(k, (None, None))[1]))
    if mismatches:
        raise SystemExit(f"CSE editions disagree, review before publishing: {mismatches}")
    order = ["women", "aboriginal", "disability", "vm"]
    rows, full = [], []
    for (as_of, gk) in sorted(latest, key=lambda k: (order.index(k[1]), k[0])):
        published, raw, val = latest[(as_of, gk)]
        ge, gf = GROUPS[gk]
        rows.append([org, as_of, [ge, gf], val, "GC-0384"])
        eds = [ed for ed, (_, s) in editions.items() if (as_of, gk) in s]
        full.append([org[0], org[1], as_of, ge, gf, published, raw, val, "GC-0384", " ".join(eds), latest_rel])
    return rows, full


def build_csis(org):
    src = read_csv_rows(ROOT / CSIS_SERIES)
    hi = next(i for i, r in enumerate(src) if r and "as of March 31" in r[0])
    hdr = [clean_text(c) for c in src[hi]]
    gkeys = [group_key(h) for h in hdr[1:5]]
    order = ["women", "aboriginal", "disability", "vm"]
    by_group = {k: [] for k in order}
    for r in src[hi + 1:]:
        if len(r) < 5 or not clean_text(r[0]):
            continue
        published_year = clean_text(r[0])
        m = re.match(r"^(\d{4})/(\d{4})$", published_year)
        assert m, f"CSIS: unexpected year label {published_year!r}"
        fy = f"{m.group(1)}-{m.group(2)}"
        for ci, gk in enumerate(gkeys, start=1):
            by_group[gk].append((fy, published_year, hdr[ci], clean_text(r[ci]), parse_num(r[ci])))
    rows, full = [], []
    for gk in order:
        ge, gf = GROUPS[gk]
        # Newest year first so the inline bars show the most recent years.
        for fy, published_year, published_group, raw, val in sorted(by_group[gk], key=lambda x: x[0], reverse=True):
            rows.append([org, fy, [ge, gf], val, "GC-0389"])
            full.append([org[0], org[1], fy, published_year, ge, gf, published_group, raw, val, "GC-0389", CSIS_SERIES])
    return rows, full


def main():
    check_only = "--check" in sys.argv
    reg = load_register()
    for rid in ["GC-0384", "GC-0389", "GC-0402"] + [x[0] for x in CSPS_FILES]:
        assert rid in reg, f"{rid} missing from register"

    csps_org = org_pair("Canada School of Public Service")
    cse_org = org_pair("Communications Security Establishment")
    csis_org = org_pair("Canadian Security Intelligence Service")

    csps_rows, csps_full = build_csps(csps_org)
    cse_rows, cse_full = build_cse(cse_org)
    csis_rows, csis_full = build_csis(csis_org)

    csv_specs = [
        (
            "csps-ee-representation-2018-2019-to-2024-2025.csv",
            ["organization_en", "organization_fr", "fiscal_year", "as_of_date", "group_en", "group_fr",
             "group_label_as_published", "value_as_published", "representation_pct", "register_id", "source_file"],
            csps_full,
        ),
        (
            "cse-ee-representation-2010-to-2020.csv",
            ["organization_en", "organization_fr", "as_of_date", "group_en", "group_fr",
             "group_label_as_published", "value_as_published", "representation_pct", "register_id",
             "editions_with_same_value", "source_file"],
            cse_full,
        ),
        (
            "csis-ee-representation-1988-1989-to-2018-2019.csv",
            ["organization_en", "organization_fr", "fiscal_year", "year_label_as_published", "group_en", "group_fr",
             "group_label_as_published", "value_as_published", "representation_pct", "register_id", "source_file"],
            csis_full,
        ),
    ]
    for fname, hdr, rows in csv_specs:
        write_checked(OUT_DIR / fname, format_csv(hdr, rows), check_only=check_only)

    missing_en = "Missing or suppressed values are unavailable, not zero."
    missing_fr = "Les valeurs manquantes ou supprimées ne sont pas disponibles et ne correspondent pas à zéro."

    summary = {
        "wave": "wave9",
        "generated": "2026-12-10",
        "views": {
            "csps_ee_representation_2019_2025": {
                "titleEn": "Employment equity representation at the Canada School of Public Service, 2018-2019 to 2024-2025",
                "titleFr": "Représentation des groupes d’équité en matière d’emploi à l’École de la fonction publique du Canada, de 2018-2019 à 2024-2025",
                "subtitleEn": "Share of School employees in each designated group on March 31 of each fiscal year, as published by the School. Choose a group to see how its share changed over seven years.",
                "subtitleFr": "Part des employés de l’École appartenant à chaque groupe désigné au 31 mars de chaque année financière, selon les données publiées par l’École. Choisissez un groupe pour voir l’évolution de sa part sur sept ans.",
                "sourceIds": [x[0] for x in CSPS_FILES] + ["GC-0402"],
                "sourceUrl": reg["GC-0395"]["source"],
                "sourceLabelEn": "Canada School of Public Service: Employment equity representation, open data files and data dictionary",
                "sourceLabelFr": "École de la fonction publique du Canada\u00a0: Représentation des groupes d’équité en matière d’emploi, fichiers de données ouvertes et dictionnaire de données",
                "csvPath": f"{OUT_REL}/csps-ee-representation-2018-2019-to-2024-2025.csv",
                "noteEn": (
                    "The School’s data dictionary defines representation as the percentage of employees from a designated group. "
                    "The groups are those of the Employment Equity Act, which defines Aboriginal peoples as persons who are Indians, Inuit or Métis. "
                    "The School publishes percentages to two decimals. The table rounds them to one decimal, and the download keeps the published values. "
                    "The files give no employee counts and no workforce availability, so no gap is shown. " + missing_en
                ),
                "noteFr": (
                    "Le dictionnaire de données de l’École définit la représentation comme le taux de représentation des groupes désignés. "
                    "Les groupes sont ceux de la Loi sur l’équité en matière d’emploi, selon laquelle les Autochtones sont les Indiens, les Inuits et les Métis. "
                    "L’École publie les pourcentages avec deux décimales. Le tableau les arrondit à une décimale et le fichier téléchargeable conserve les valeurs publiées. "
                    "Les fichiers ne donnent ni effectifs ni disponibilité au sein de la population active. Aucun écart n’est donc présenté. " + missing_fr
                ),
                "orgCol": 0,
                "filterCol": 3,
                "filterLabelEn": "Designated group",
                "filterLabelFr": "Groupe désigné",
                "filterDefault": "Women",
                "labelCol": 1,
                "barCol": 4,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Fiscal year", "fr": "Année financière", "type": "year"},
                    {"en": "As of", "fr": "En date du", "type": "year"},
                    {"en": "Designated group", "fr": "Groupe désigné", "type": "text"},
                    {"en": "Representation (%)", "fr": "Représentation (%)", "type": "pct"},
                    {"en": "Register ID", "fr": "ID du registre", "type": "text"},
                ],
                "rows": csps_rows,
            },
            "cse_ee_representation_2010_2020": {
                "titleEn": "Employment equity representation at the Communications Security Establishment, 2010 to 2020",
                "titleFr": "Représentation en matière d’équité en emploi au Centre de la sécurité des télécommunications Canada, de 2010 à 2020",
                "subtitleEn": "Share of CSE employees in each designated group on March 31 of each year, as published by CSE. Choose a group to see how its share changed over 11 years.",
                "subtitleFr": "Part des employés du CST appartenant à chaque groupe désigné au 31 mars de chaque année, selon les données publiées par le CST. Choisissez un groupe pour voir l’évolution de sa part sur 11 ans.",
                "sourceIds": ["GC-0384"],
                "sourceUrl": reg["GC-0384"]["source"],
                "sourceLabelEn": "Communications Security Establishment: Employment equity, 2018, 2019 and 2020 open data files",
                "sourceLabelFr": "Centre de la sécurité des télécommunications\u00a0: Équité en matière d’emploi, fichiers de données ouvertes de 2018, 2019 et 2020",
                "csvPath": f"{OUT_REL}/cse-ee-representation-2010-to-2020.csv",
                "noteEn": (
                    "CSE published this series three times, in 2018, 2019 and 2020. Each edition repeats the earlier years with the same figures, "
                    "so this table uses the 2020 edition, which runs from March 31, 2010 to March 31, 2020. "
                    "The source labels the Indigenous group “Aboriginals”. The Employment Equity Act defines Aboriginal peoples as persons who are Indians, Inuit or Métis. "
                    "The files give no employee counts and no workforce availability, so no gap is shown. " + missing_en
                ),
                "noteFr": (
                    "Le CST a publié cette série trois fois, en 2018, en 2019 et en 2020. Chaque édition reprend les années précédentes avec les mêmes chiffres. "
                    "Ce tableau utilise donc l’édition de 2020, qui couvre la période du 31 mars 2010 au 31 mars 2020. "
                    "La source désigne le groupe autochtone par le terme anglais «\u00a0Aboriginals\u00a0». Selon la Loi sur l’équité en matière d’emploi, les Autochtones sont les Indiens, les Inuits et les Métis. "
                    "Les fichiers ne donnent ni effectifs ni disponibilité au sein de la population active. Aucun écart n’est donc présenté. " + missing_fr
                ),
                "orgCol": 0,
                "filterCol": 2,
                "filterLabelEn": "Designated group",
                "filterLabelFr": "Groupe désigné",
                "filterDefault": "Women",
                "labelCol": 1,
                "barCol": 3,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "As of", "fr": "En date du", "type": "year"},
                    {"en": "Designated group", "fr": "Groupe désigné", "type": "text"},
                    {"en": "Representation (%)", "fr": "Représentation (%)", "type": "pct"},
                    {"en": "Register ID", "fr": "ID du registre", "type": "text"},
                ],
                "rows": cse_rows,
            },
            "csis_ee_representation_1989_2019": {
                "titleEn": "Employment equity representation at the Canadian Security Intelligence Service, 1988-1989 to 2018-2019",
                "titleFr": "Représentation en matière d’équité en emploi au Service canadien du renseignement de sécurité, de 1988-1989 à 2018-2019",
                "subtitleEn": "Share of CSIS employees in each designated group as of March 31, for each year from 1988-1989 to 2018-2019, as published by CSIS. Choose a group to see its 31-year series, newest year first.",
                "subtitleFr": "Part des employés du SCRS appartenant à chaque groupe désigné au 31 mars, pour chaque année de 1988-1989 à 2018-2019, selon les données publiées par le SCRS. Choisissez un groupe pour voir sa série de 31 ans, de l’année la plus récente à la plus ancienne.",
                "sourceIds": ["GC-0389"],
                "sourceUrl": reg["GC-0389"]["source"],
                "sourceLabelEn": "Canadian Security Intelligence Service: Employment equity representation, open data file",
                "sourceLabelFr": "Service canadien du renseignement de sécurité\u00a0: Représentation en matière d’équité d’emploi, fichier de données ouvertes",
                "csvPath": f"{OUT_REL}/csis-ee-representation-1988-1989-to-2018-2019.csv",
                "noteEn": (
                    "Each year is as of March 31. The hosted file is the 2020 edition, and its latest year is 2018-2019. "
                    "The source publishes years as 1988/1989, shown here as 1988-1989. "
                    "The groups are those of the Employment Equity Act, which defines Aboriginal peoples as persons who are Indians, Inuit or Métis. "
                    "The chart shows up to 14 years at a time. The table and download hold all 31 years. "
                    "The file gives no employee counts and no workforce availability, so no gap is shown. " + missing_en
                ),
                "noteFr": (
                    "Chaque année est en date du 31 mars. Le fichier hébergé est l’édition de 2020, et sa dernière année est 2018-2019. "
                    "La source présente les années sous la forme 1988/1989, affichée ici comme 1988-1989. "
                    "Les groupes sont ceux de la Loi sur l’équité en matière d’emploi, selon laquelle les Autochtones sont les Indiens, les Inuits et les Métis. "
                    "Le graphique présente au plus 14 années à la fois. Le tableau et le fichier téléchargeable contiennent les 31 années. "
                    "Le fichier ne donne ni effectifs ni disponibilité au sein de la population active. Aucun écart n’est donc présenté. " + missing_fr
                ),
                "orgCol": 0,
                "filterCol": 2,
                "filterLabelEn": "Designated group",
                "filterLabelFr": "Groupe désigné",
                "filterDefault": "Women",
                "labelCol": 1,
                "barCol": 3,
                "cols": [
                    {"en": "Organization", "fr": "Organisme", "type": "text"},
                    {"en": "Year (as of March 31)", "fr": "Année (au 31 mars)", "type": "year"},
                    {"en": "Designated group", "fr": "Groupe désigné", "type": "text"},
                    {"en": "Representation (%)", "fr": "Représentation (%)", "type": "pct"},
                    {"en": "Register ID", "fr": "ID du registre", "type": "text"},
                ],
                "rows": csis_rows,
            },
        },
    }

    write_checked(
        OUT_DIR / "wave9-summary.json",
        json.dumps(summary, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )
    for vid, v in summary["views"].items():
        print(f"{vid}: {len(v['rows'])} rows, sources {', '.join(v['sourceIds'])}")
    for rid in HOLDS:
        print(f"held {rid}")


if __name__ == "__main__":
    main()
