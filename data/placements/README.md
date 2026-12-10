# Shared placements

Each JSON file here places existing verified views (tables and charts from the
summaries listed in `data/view-summaries.json`) on more pages. The data stays
in one file; pages only point to it.

To place a view:

1. Add an entry to a file here (one file per owner or family is fine):
   `{"id": "short-id", "views": ["summaryKey:viewId"], "pages": ["page.html"], "focus": "optional,terms", "why": "what the reader gets"}`.
   All views in one entry must come from the same summary.
2. Run `python3 scripts/apply-view-placements.py`. It writes one generated block
   per page, adds the renderer script if missing, and skips any view the page
   already shows.
3. Run `python3 scripts/build-source-page-coverage.py` to refresh the
   source-to-page register (`data/source-page-coverage.json` and `.csv`).
4. Run `python3 scripts/update-data-checksums.py` and `python3 scripts/check-site.py`.

Rules: department rows only reach a department profile through the department
index, never through a placement. National tables go on national and group
pages. Do not edit the generated blocks by hand. To change a page's position,
add `"pageAnchors": {"page.html": {"before": "sectionId"}}`.

To add a new summary, register it in `data/view-summaries.json`; the renderer
and the department index pick it up without code changes.

Reasons for not placing an eligible source go in `data/source-page-holds.json`.
