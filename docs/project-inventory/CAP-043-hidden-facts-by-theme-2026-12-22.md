# CAP-043: hidden facts by theme and employee group

Owner request, December 22, 2026: add the reviewed example graphs from the master list to the website, by group or theme.

Nearest existing capability: Where the data agree (organization by organization, two surveys). The gap was a place for national facts that need two or more tables or sources read together. No existing chart, table, route or download was changed.

- Page: `hidden-facts.html`. Eight themes, 68 facts, a filter by employee group and a direct address for each fact (`#gce-trend-90`).
- Group pages: one block with a selector on the Racialized, Women, 2SLGBTQIA+, disability, Black and Indigenous pages. Each block opens on a fact about that group.
- Component: `assets/hidden-facts/core.js` and `core.css`, with drawings in `set-1.js` to `set-4.js`. Charts are drawn only when opened or near the screen.
- Data: `data/hidden-facts/`. `catalogue.json` holds theme and group placement. Each fact has one bilingual CSV in `csv/`. IDs match the master list (GCE-TREND-08 to GCE-TREND-90).
- Sources, limits and response counts are beside each chart. Hidden values stay hidden.

Left out on purpose: estimates, projections, simulations and games (GCE-TREND-01, 02, 05, 06, 10, 14, 16, 17, 19, 26, 29, 33, 34, 36, 37, 39, 40), a private-sector comparison (45), a rule that also covered the military and the RCMP (12), two graphs held after independent review of how their numbers are joined (04 and 07), and the calculated correlations (GCE-LINK series), which need a separate review. GCE-TREND-08 lost a projected part before release. GCE-TREND-44 now uses the source row for federal public service departments and Crown corporations instead of the wider public sector file.

Checks: `python3 scripts/check-site.py`; every chart, choice and slider in English and French at 390 and 1280 pixels for clipped or overlapping labels; axe scan of the page in light, dark and high contrast; keyboard use, language switch, group filter, direct addresses and downloads. Base commit `15d9004`. Hosted checks and the live page remain release gates.

Tests changed in the same pull request, with no assertion removed:

- `tests/racialized-reader-flow.cjs` and `tests/site-outline-all-routes.cjs` expect the new menu entry on the Racialized page (26 entries, was 25).
- `tests/organization-alphabet-navigation.cjs`, `tests/local-equity-ai-browser.cjs` and `tests/site-usability-browser.cjs` press the ISC profile's own button before they look at its detailed sections. The ISC page began keeping those sections behind one button on December 19 and 20, and these three tests had not followed. The built-in tools test was already failing on `main` (December 20) and the directory test on another open pull request (December 21).

Follow-up, December 22, 2026: the live check found that the first homepage link sat in a panel that readers do not see on the main page. The link is now in the visible "Explore and compare" list and in "All links by topic", and the page shows its own name in the breadcrumb. The homepage link counts in `tests/home-entry-navigation.cjs`, `tests/home-specialized-links.json` and `tests/site-outline-all-routes.cjs` went up by one.
