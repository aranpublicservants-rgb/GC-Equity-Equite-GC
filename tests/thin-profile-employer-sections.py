#!/usr/bin/env python3
"""Guard employer evidence on ten department profiles.

These profiles have catalogueCount 0 because the assistant catalogue has no
matched dataset for them. That does not mean the profile has no employer
evidence: six publish their own workforce table or tables. That evidence, and the three remaining
Overview evidence tables moved by Lane A20, must stay in the Who works section, in English and French, with contents and
mobile-jump links, and the page must not say that it has no matched workforce
figures or no matched measure. CANSOFCOM has no matched workforce series; its
2024 civilian-respondent survey block must stay in Employee experience instead
of Overview, with its suppression, unpublished cells and respondent counts.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

PROFILES = {
    "via-rail-canada": {
        "custom": ("via-diversity", "via-diversite"),
        "tables": 4,
        "csv": "../data/departmental-verified-2026-12/via-rail-employee-diversity-2022-2025.csv",
    },
    "great-lakes-pilotage-authority-canada": {
        "custom": ("glpa-workforce", "apgl-effectif"),
        "tables": 8,
        "csv": "../data/departmental-verified-2026-12/glpa-women-2024-2025.csv",
    },
    "business-development-bank-of-canada": {"custom": None, "tables": 4, "csv": None},
    "international-development-research-centre": {
        "custom": ("idrc-workforce-en", "idrc-workforce-fr"),
        "tables": 4,
        "csv": "../data/departmental-verified-2026-12/idrc-representation-2021-2025.csv",
    },
    "veterans-ombudsman-office-of-the": {"custom": None, "tables": 6, "csv": None},
    "windsor-detroit-bridge-authority": {
        "custom": ("wdba-workforce-en", "wdba-workforce-fr"),
        "tables": 4,
        "csv": "../data/departmental-verified-2026-12/wdba-workforce.csv",
    },
    "hazardous-materials-information-review-commission": {
        "custom": ("historical-workforce", "effectif-historique"),
        "tables": 6,
        "csv": None,
    },
    "office-of-the-national-defence-and-canadian-armed-forces-ombudsman": {
        "custom": ("dnd-ombudsman-program-fte-en", "dnd-ombudsman-program-fte-fr"),
        "tables": 8,
        "csv": "../data/departmental-verified-2026-12/dnd-ombudsman-program-fte.csv",
    },
    "public-service-labour-relations-and-employment-board": {
        "custom": ("pslreb-exec-2010-2014", "crtespf-cadres-2010-2014"),
        "tables": 6,
        "csv": "../data/departmental-verified-2026-12/pslreb-executive-headcount-2010-2014.csv",
    },
}

CONTRADICTIONS = [
    "This collection has no matched workforce",
    "Cette collection ne contient pas de chiffres de lecture associés",
    "This page has no matched measure",
    "Cette page ne contient aucun indicateur correspondant",
]


def section(html, labelledby):
    match = re.search(
        rf'<section aria-labelledby="{re.escape(labelledby)}">(.*?)</section>',
        html,
        re.S,
    )
    assert match, f"missing section {labelledby}"
    return match.group(1)


def main():
    registry = json.loads((ROOT / "assets/department-pages.json").read_text())
    by_id = {org["id"]: org for org in registry["organizations"]}

    for profile_id, expected in PROFILES.items():
        html = (ROOT / profile_id / "index.html").read_text()

        for phrase in CONTRADICTIONS:
            assert phrase not in html, f"{profile_id}: contradictory wording remains: {phrase}"

        assert html.count("<table") == expected["tables"], (
            f"{profile_id}: expected {expected['tables']} tables, found {html.count('<table')}"
        )
        assert html.count("<caption") == expected["tables"], f"{profile_id}: caption count changed"
        if expected["csv"]:
            assert html.count(f'href="{expected["csv"]}"') == 2, (
                f"{profile_id}: English and French CSV downloads must both remain"
            )

        # Contents and mobile-jump routes, English and French.
        assert '<a href="#who-works">' in html, f"{profile_id}: English contents link missing"
        assert '<a href="#qui-travaille">' in html, f"{profile_id}: French contents link missing"
        assert '<option value="who-works">' in html, f"{profile_id}: English mobile jump missing"
        assert '<option value="qui-travaille">' in html, f"{profile_id}: French mobile jump missing"

        # Template order: data guide, Who works, evidence gaps.
        assert html.index('id="data-guide"') < html.index('id="who-works"') < html.index('id="missing"'), (
            f"{profile_id}: English section order changed"
        )
        assert html.index('id="guide-donnees"') < html.index('id="qui-travaille"') < html.index('id="lacunes"'), (
            f"{profile_id}: French section order changed"
        )

        # Custom employer blocks belong in Who works, not Overview.
        if expected["custom"]:
            en_id, fr_id = expected["custom"]
            assert f'id="{en_id}"' in section(html, "who-works"), (
                f"{profile_id}: English employer block is outside Who works"
            )
            assert f'id="{fr_id}"' in section(html, "qui-travaille"), (
                f"{profile_id}: French employer block is outside L’effectif"
            )
            assert f'id="{en_id}"' not in section(html, "at-a-glance"), (
                f"{profile_id}: English employer block remains in Overview"
            )
            assert f'id="{fr_id}"' not in section(html, "apercu"), (
                f"{profile_id}: French employer block remains in Aperçu"
            )

        # Evidence gaps must not list the workforce section as missing.
        assert not re.search(r'<th scope="row">Who works at [^<]+; Employee experience;', html), (
            f"{profile_id}: English evidence gaps still list Who works as missing"
        )
        assert '<th scope="row">L’effectif de cet organisme; Expérience des employés;' not in html, (
            f"{profile_id}: French evidence gaps still list L’effectif as missing"
        )

        # Embedded data and registry agree on the section list.
        match = re.search(r'<script id="dp-data" type="application/json">(.*?)</script>', html, re.S)
        assert match, f"{profile_id}: dp-data missing"
        embedded = json.loads(match.group(1))
        assert embedded["sections"] == by_id[profile_id]["sections"], (
            f"{profile_id}: embedded sections do not match the registry"
        )
        sections = embedded["sections"]
        assert sections.index("data-guide") < sections.index("who-works") < sections.index("missing"), (
            f"{profile_id}: registered section order changed"
        )

    # Published values that must not be harmonized or turned into missing data.
    via = (ROOT / "via-rail-canada/index.html").read_text()
    assert "3,438" in via and "3,455" in via, "VIA Rail published-total note changed"
    assert "Not published" in via and "Non publié" in via, "VIA Rail unpublished values changed"

    glpa = (ROOT / "great-lakes-pilotage-authority-canada/index.html").read_text()
    assert "<td>0%</td>" in glpa, "Great Lakes published zero changed"
    assert "82.4" in glpa and "105" in glpa, "Great Lakes separate FTE series changed"


    # Lane A20: the last three Overview evidence tables keep their exact
    # populations and labels in Who works. Former and predecessor evidence is
    # not relabelled as a current employer, and program FTEs are not treated
    # as equity-group representation or survey results.
    hmirc = (ROOT / "hazardous-materials-information-review-commission/index.html").read_text()
    assert hmirc.count('href="data/hmirc-historical-workforce-2010-2013-en.csv"') == 1
    assert hmirc.count('href="data/hmirc-historical-workforce-2010-2013-fr.csv"') == 1
    for phrase in [
        "former commission, not for Health Canada or for a current employer",
        "ancien Conseil, et non ceux de Santé Canada ou d’un employeur actuel",
        "March 31, 2013 is the last separate snapshot",
        "31 mars 2013 est le dernier relevé distinct",
        "<td>38</td>",
        "<td>31</td>",
    ]:
        assert phrase in hmirc, f"HMIRC preserved wording/value missing: {phrase}"

    ombudsman = (
        ROOT
        / "office-of-the-national-defence-and-canadian-armed-forces-ombudsman/index.html"
    ).read_text()
    for phrase in [
        "program full-time equivalents, not equity-group representation",
        "équivalents temps plein de programme, et non des résultats de représentation",
        "2026-27 actual value is Not published, never zero",
        "valeur réelle de 2026-2027 est Non publié, jamais zéro",
        "<td>62.79</td>",
        "<td>62,79</td>",
        "earlier name for the same office",
        "ancien nom du même bureau",
        "No separate former-name series",
        "Aucune série distincte sous l’ancien nom",
        "<td>Not published</td>",
        "<td>Non publié</td>",
    ]:
        assert phrase in ombudsman, f"DND Ombudsman preserved wording/value missing: {phrase}"

    pslreb = (
        ROOT / "public-service-labour-relations-and-employment-board/index.html"
    ).read_text()
    for phrase in [
        "published under the predecessor name",
        "publié sous le nom antérieur",
        "does not show equity-group representation",
        "ne montre pas la représentation par groupe d’équité",
        "<td>SA</td>",
        "<td>OD</td>",
    ]:
        assert phrase in pslreb, f"PSLREB preserved wording/value missing: {phrase}"


    # CANSOFCOM: PR 1034 wording and the unchanged five-question survey block
    # belong in Employee experience, not Overview. The downloadable CSV covers
    # all 171 questions; do not describe the inline table as a harassment table.
    cansofcom = (ROOT / "canadian-special-operations-forces-command/index.html").read_text()
    for phrase in [
        "This collection has no matched workforce",
        "Cette collection ne contient pas de chiffres de lecture associés",
        "five-question table in the Overview",
        "tableau de cinq questions dans l’Aperçu",
        "survey results in the Overview",
        "sondage de 2024 dans l’Aperçu",
    ]:
        assert phrase not in cansofcom, f"CANSOFCOM: stale placement wording remains: {phrase}"
    assert cansofcom.count("<table") == 4, "CANSOFCOM table count changed"
    assert cansofcom.count("<caption") == 4, "CANSOFCOM caption count changed"
    assert cansofcom.count(
        'href="../data/departmental-verified-2026-12/cansofcom-pses2024-by-group.csv"'
    ) == 2, "CANSOFCOM English and French CSV downloads must both remain"
    assert '<a href="#experience">' in cansofcom, "CANSOFCOM English contents link missing"
    assert '<a href="#experience-fr">' in cansofcom, "CANSOFCOM French contents link missing"
    assert '<option value="experience">' in cansofcom, "CANSOFCOM English mobile jump missing"
    assert '<option value="experience-fr">' in cansofcom, "CANSOFCOM French mobile jump missing"
    assert (
        cansofcom.index('id="data-guide"')
        < cansofcom.index('id="experience"')
        < cansofcom.index('id="missing"')
    ), "CANSOFCOM English section order changed"
    assert (
        cansofcom.index('id="guide-donnees"')
        < cansofcom.index('id="experience-fr"')
        < cansofcom.index('id="lacunes"')
    ), "CANSOFCOM French section order changed"
    assert 'id="cansofcom-pses2024-by-group"' in section(cansofcom, "experience"), (
        "CANSOFCOM English survey block is outside Employee experience"
    )
    assert 'id="comfoscan-saff2024-par-groupe"' in section(cansofcom, "experience-fr"), (
        "CANSOFCOM French survey block is outside Expérience des employés"
    )
    assert 'id="cansofcom-pses2024-by-group"' not in section(cansofcom, "at-a-glance"), (
        "CANSOFCOM English survey block remains in Overview"
    )
    assert 'id="comfoscan-saff2024-par-groupe"' not in section(cansofcom, "apercu"), (
        "CANSOFCOM French survey block remains in Aperçu"
    )
    for phrase in [
        "civilian respondents at Canadian Special Operations Forces Command",
        "répondants civils du Commandement des Forces d’opérations spéciales du Canada",
        "171 questions across 9 employee groups",
        "171 questions réparties sur 9 groupes d’employés",
        "Suppressed",
        "Supprimé",
        "Not published",
        "Non publié",
        "<td>0%</td>",
        "<td>0&nbsp;%</td>",
    ]:
        assert phrase in cansofcom, f"CANSOFCOM preserved wording/value missing: {phrase}"
    match = re.search(
        r'<script id="dp-data" type="application/json">(.*?)</script>', cansofcom, re.S
    )
    assert match, "CANSOFCOM dp-data missing"
    embedded = json.loads(match.group(1))
    assert embedded["sections"] == by_id["canadian-special-operations-forces-command"]["sections"], (
        "CANSOFCOM embedded sections do not match the registry"
    )
    sections = embedded["sections"]
    assert sections.index("data-guide") < sections.index("experience") < sections.index("missing"), (
        "CANSOFCOM registered section order changed"
    )

    print("PASS: ten profiles keep employer evidence in its proper section, English and French")


if __name__ == "__main__":
    main()
