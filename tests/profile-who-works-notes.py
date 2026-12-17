#!/usr/bin/env python3
"""Guard Who works notes against unscoped no-cells claims.

The March 31, 2025 representation table and the executive headcount table
can each be empty while other employer tables in the same section carry
their own years, populations and limits. Their empty notes must name the
table they describe, in English and French, rather than reading as if the
whole section had no matching published cells.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UNSCOPED = (
    "No matching published cells in the retained collection.",
    "Aucune cellule publiée correspondante dans la collection conservée.",
)
SCOPED = (
    "No matching March 31, 2025 representation and departmental availability cells",
    "Aucune cellule correspondante de représentation et de disponibilité ministérielle au 31 mars 2025",
)


def section(page, section_id):
    match = re.search(r'<h2\b[^>]*id="' + re.escape(section_id) + r'"', page)
    if not match:
        return ""
    nxt = re.search(r"<h2\b", page[match.end():])
    return page[match.start():match.end() + nxt.start()] if nxt else page[match.start():]


def main():
    failures = []
    checked = 0
    for index in sorted(ROOT.glob("*/index.html")):
        page = index.read_text(encoding="utf-8", errors="ignore")
        for section_id in ("who-works", "qui-travaille"):
            chunk = section(page, section_id)
            if not chunk:
                continue
            checked += 1
            for phrase in UNSCOPED:
                if phrase in chunk:
                    failures.append(f"{index.parent.name} #{section_id}: unscoped note {phrase!r}")
    builder = (ROOT / "scripts/build-department-pages.py").read_text(encoding="utf-8")
    for phrase in SCOPED:
        if phrase not in builder:
            failures.append(f"builder missing scoped note {phrase!r}")
    if failures:
        print("\n".join(failures))
        raise SystemExit(1)
    print(f"profile who-works notes ok: {checked} sections checked")


if __name__ == "__main__":
    main()
