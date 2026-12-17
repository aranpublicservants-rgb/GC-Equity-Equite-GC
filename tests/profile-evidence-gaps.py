#!/usr/bin/env python3
"""Guard department-profile Evidence gaps against stale section claims.

A standard Evidence gaps row that says no matching source exists must not
name a section that is present on the same profile. Custom evidence can be
inserted after generation, so this checks the finished English and French
pages rather than only the builder's section list. Narrower gaps, such as
newer workforce breakdowns, are not standard section labels and are ignored.
"""
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

LABELS = {
    "Employee experience": "experience",
    "Harassment and discrimination": "harassment",
    "Workplace accommodation": "accommodation",
    "Hiring and departures": "hiring",
    "Hiring and advancement": "hiring",
    "Organizational units": "branches",
    "Commitments and employee networks": "promised",
    "Plans and reported results": "planned",
    "Accessibility plan": "accessibility-plan",
    "Recourse and decisions": "recourse",
    "Expérience des employés": "experience-fr",
    "Harcèlement et discrimination": "harcelement",
    "Mesures d’adaptation au travail": "mesures-adaptation",
    "Mesures d’adaptation": "mesures-adaptation",
    "Embauche et départs": "embauche",
    "Embauche et avancement": "embauche",
    "Unités organisationnelles": "unites",
    "Engagements et réseaux d’employés": "engagements",
    "Plans et résultats déclarés": "plans",
    "Plan d’accessibilité": "plan-accessibilite",
    "Recours et décisions": "recours",
}
NO_SOURCE = (
    "No matching source in this reading collection.",
    "Aucune source correspondante dans cette collection de lecture.",
)


def clean(fragment):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def section(page, section_id):
    match = re.search(r'<h2\b[^>]*id="' + re.escape(section_id) + r'"', page)
    if not match:
        return ""
    following = re.search(r"<h2\b", page[match.end():])
    end = match.end() + following.start() if following else len(page)
    return page[match.start():end]


def main():
    profiles = 0
    checked_rows = 0
    failures = []
    for page_path in sorted(ROOT.glob("*/index.html")):
        page = page_path.read_text(errors="ignore")
        if 'id="dp-data"' not in page:
            continue
        profiles += 1
        present = set(re.findall(r'<h2\b[^>]*id="([^"]+)"', page))
        for gap_id in ("missing", "lacunes"):
            gap_section = section(page, gap_id)
            for row in re.findall(r"<tr[^>]*>(.*?)</tr>", gap_section, re.S | re.I):
                cells = [
                    clean(cell)
                    for cell in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S | re.I)
                ]
                if len(cells) < 2 or not cells[1].startswith(NO_SOURCE):
                    continue
                checked_rows += 1
                for topic in (part.strip() for part in cells[0].split(";")):
                    section_id = LABELS.get(topic)
                    if topic.startswith("Who works at "):
                        section_id = "who-works"
                    elif topic.startswith("L’effectif"):
                        section_id = "qui-travaille"
                    if section_id and section_id in present:
                        failures.append(
                            f"{page_path.parent.name} #{gap_id}: Evidence gaps names "
                            f"present section {topic!r} (#{section_id}) as having no source"
                        )
    assert profiles == 197, f"expected 197 active profiles, found {profiles}"
    assert checked_rows > 0, "no standard Evidence gaps rows were checked"
    assert not failures, "\n".join(failures)
    print(
        "PASS: Evidence gaps do not name a present section as having no source, "
        f"English and French, on {profiles} profiles ({checked_rows} standard rows)"
    )


if __name__ == "__main__":
    main()
