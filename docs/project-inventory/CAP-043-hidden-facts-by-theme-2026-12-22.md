# CAP-043: hidden facts by theme and employee group

Owner request, December 22, 2026: add the reviewed example graphs from the master list to the website, by group or theme.

Nearest existing capability: Where the data agree (organization by organization, two surveys). The gap was a place for national facts that need two or more tables or sources read together. No existing chart, table, route or download was changed.

- Page: `hidden-facts.html`. Nine themes, 118 facts (68 in the first release), a filter by employee group and a direct address for each fact (`#gce-trend-90`).
- Group pages: one block with a selector on the Racialized, Women, 2SLGBTQIA+, disability, Black and Indigenous pages. Each block opens on a fact about that group.
- Component: `assets/hidden-facts/core.js` and `core.css`, with drawings in `set-1.js` to `set-5.js`. Charts are drawn only when opened or near the screen.
- Data: `data/hidden-facts/`. `catalogue.json` holds theme and group placement. Each fact has one bilingual CSV in `csv/`. IDs match the master list (GCE-TREND-08 to GCE-TREND-140).
- Sources, limits and response counts are beside each chart. Hidden values stay hidden.

Left out on purpose: estimates, projections, simulations and games (GCE-TREND-01, 02, 05, 06, 10, 14, 16, 17, 19, 26, 29, 33, 34, 36, 37, 39, 40), a private-sector comparison (45), a rule that also covered the military and the RCMP (12), two graphs held after independent review of how their numbers are joined (04 and 07), and the calculated correlations (GCE-LINK series), which need a separate review. GCE-TREND-08 lost a projected part before release. GCE-TREND-44 now uses the source row for federal public service departments and Crown corporations instead of the wider public sector file.

Checks: `python3 scripts/check-site.py`; every chart, choice and slider in English and French at 390 and 1280 pixels for clipped or overlapping labels; axe scan of the page in light, dark and high contrast; keyboard use, language switch, group filter, direct addresses and downloads. Base commit `15d9004`. Hosted checks and the live page remain release gates.

Tests changed in the same pull request, with no assertion removed:

- `tests/racialized-reader-flow.cjs` and `tests/site-outline-all-routes.cjs` expect the new menu entry on the Racialized page (26 entries, was 25).
- `tests/organization-alphabet-navigation.cjs`, `tests/local-equity-ai-browser.cjs` and `tests/site-usability-browser.cjs` press the ISC profile's own button before they look at its detailed sections. The ISC page began keeping those sections behind one button on December 19 and 20, and these three tests had not followed. The built-in tools test was already failing on `main` (December 20) and the directory test on another open pull request (December 21).

Follow-up, December 22, 2026: the live check found that the first homepage link sat in a panel that readers do not see on the main page. The link is now in the visible "Explore and compare" list and in "All links by topic", and the page shows its own name in the breadcrumb. The homepage link counts in `tests/home-entry-navigation.cjs`, `tests/home-specialized-links.json` and `tests/site-outline-all-routes.cjs` went up by one.

## Second release, December 22, 2026: 50 linked charts (GCE-TREND-91 to GCE-TREND-140)

Owner request: 50 more dynamic graphs from datasets not used before, with correlations that rest on evidence. The new theme is Leaving and job cuts (`theme-leave`).

What each chart does: it pairs two published measures for the same department, team, branch, province or job group. The reader can switch between dots, three groups, highest and lowest, a map (provinces) and a shuffle test, move through the years, and find one organization by name.

How links were tested:

- Strength is Spearman's rank correlation, worked out from the values in the CSV of each chart. The range is a 95% interval. The file also gives the p value, the number compared, the strength with department size held constant, and the strength inside departments where that applies.
- A link between departments is called clear only when the range does not include zero. It was kept as a headline only when it pointed the same way in at least two separate periods, or held up inside departments. The effect of taking out any one department was also checked.
- Links that did not hold up are shown as no clear link (GCE-TREND-96, 97, 102, 107, 115 and 128) or were dropped.
- The three groups use middle (median) values. Equal values are put in a fixed mixed order, so the second measure does not decide who is in which group.
- Departments need at least 300 employees. Survey results need at least 50 answers for a department, 30 for a team, and 30 for a branch group (20 for Black, Indigenous and 2SLGBTQIA+ employees).

Limits that apply to all: a link between departments does not describe one person and does not show a cause. Branch and team charts come from one survey (2024). GCE-TREND-121 uses opinion questions, and GCE-TREND-111 and 113 use questions on how much something affected people. The rest use employer records, census counts or yes and no answers about events.

Not used: lateral moves and discrimination, work outside the capital and harassment, hires under 35, and province of hiring and disability. They did not hold up in a second test.

Checks: every published strength recomputed from its CSV; branch counts and the 2024 to 2026 staff change recounted from the source files with separate code; every view, choice and slider in English and French at 390 and 1280 pixels.

Correction, December 22, 2026, about an hour after the second release: GCE-TREND-119 compared harassment in 2018 to 2022 with harassment in 2024 and said the question had not changed. The survey changed its definition of harassment in 2024 (tracking sheet, QA AND HOLDS, V17-PSES-HARASSMENT-DEFINITION). The chart now stops at 2022, where the link still holds (0.47, 0.64 and 0.68). GCE-TREND-120 now compares discrimination only, from 2011 to 2019, 2020, 2022 and 2024. GCE-TREND-115, 116, 117 and 124 look at each year separately and now carry a note about the definition.
