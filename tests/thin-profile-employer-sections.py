#!/usr/bin/env python3
"""Guard employer-specific workforce evidence on six thin department profiles.

These profiles have catalogueCount 0 because the assistant catalogue has no
matched dataset for them. That does not mean the profile has no employer
evidence: each one publishes its own workforce table or tables. The evidence
must stay in the Who works section, in English and French, with contents and
mobile-jump links, and the page must not say that it has no matched workforce
figures or no matched measure.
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

    print("PASS: six thin profiles keep employer workforce evidence in Who works, English and French")


if __name__ == "__main__":
    main()
