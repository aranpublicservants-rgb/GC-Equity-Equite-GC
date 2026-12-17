#!/usr/bin/env python3
"""Guard the department-profile Actions fallback wording.

The builder only generates a proposed follow-up from March 31, 2025
representation below departmental availability for four groups, or from
matched survey results for recourse without fear (Q42) and any accommodation
implemented (Q86). When none of those measures produces a row, the page must
say exactly that. It must not say the page has no matched measure: 21 of the
91 fallback profiles at the Lane A22 stack carry captioned evidence tables in
Who works, Hiring, Commitments or Plans, with their own years, populations
and limits.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

OLD_EN = "This page has no matched measure"
OLD_FR = "Cette page ne contient aucun indicateur correspondant"
NEW_EN = (
    "No proposed follow-up is generated from the measures checked here. "
    "This page shows no March 31, 2025 representation share below its "
    "departmental availability estimate"
)
NEW_FR = (
    "Aucun suivi proposé n’est généré à partir des indicateurs vérifiés ici. "
    "Cette page ne montre aucune part de représentation au 31 mars 2025 "
    "inférieure à son estimation de disponibilité ministérielle"
)
EXPECTED_FALLBACK_PROFILES = 91


def main():
    builder = (ROOT / "scripts/build-department-pages.py").read_text()
    assert OLD_EN not in builder, "builder still emits the overbroad English fallback"
    assert OLD_FR not in builder, "builder still emits the overbroad French fallback"
    assert NEW_EN in builder, "builder is missing the scoped English fallback"
    assert NEW_FR in builder, "builder is missing the scoped French fallback"
    for phrase in ["recourse without fear (Q42)", "any accommodation implemented (Q86)",
                   "le recours sans crainte (Q42)",
                   "une mesure d’adaptation mise en place (Q86)"]:
        assert phrase in builder, f"builder fallback lost its scope: {phrase}"

    en_count = fr_count = 0
    for page in sorted(ROOT.glob("*/index.html")):
        html = page.read_text(errors="ignore")
        assert OLD_EN not in html, f"{page.parent.name}: overbroad English fallback remains"
        assert OLD_FR not in html, f"{page.parent.name}: overbroad French fallback remains"
        en_count += html.count(NEW_EN)
        fr_count += html.count(NEW_FR)

    assert en_count == EXPECTED_FALLBACK_PROFILES, (
        f"expected {EXPECTED_FALLBACK_PROFILES} English fallback profiles, found {en_count}"
    )
    assert fr_count == EXPECTED_FALLBACK_PROFILES, (
        f"expected {EXPECTED_FALLBACK_PROFILES} French fallback profiles, found {fr_count}"
    )
    print(
        "PASS: profile Actions fallback names the measures checked, "
        f"English and French, on {en_count} profiles"
    )


if __name__ == "__main__":
    main()
