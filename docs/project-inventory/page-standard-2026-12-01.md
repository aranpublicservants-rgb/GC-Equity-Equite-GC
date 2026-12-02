# GC Equity — owner-approved page standard, 2026-12-01

## Current owner instruction — December 1, 2026

Use the shared GC Equity blue (`#2D6099`, slightly lighter than Blue-650) for the homepage title panel, three navigation cards, shared page title panels, identity badge, and section-menu accent. Use white text on this blue and retain the red divider (`#B23844`). GC Equity is an independent resource: no Government of Canada signature, wordmark, flag logo or suggestion of official status. Maintain one global accessibility control group with light/dark/high contrast and text size, and a left-hand section menu on substantive pages. The landing page retains its three centered cards; detailed views have section navigation. Expose relevant evidence by default; explicit topic and organization filters remain available. Do not conflate a source-inventory reconciliation with a verified per-page evidence audit. Preserve unique tools, original source scope, suppression, language variants and old URLs when consolidating. Rebase overlapping navigation pull requests on the latest main and preserve this palette before merging.


## Design and user journey
- Home: blue title panel and three equally coloured cards (#2D6099), red divider (#b23844), white title text, 2SLGBTQIA+ / 2ELGBTQIA+ label.
- The three home categories are Departments and agencies, Equity groups, and Equity across the public service.
- Every substantive destination should use the common shell and a logical, continuously scrollable evidence page with a left-hand section directory on desktop and a mobile equivalent. Use one global display control group (light/dark/high contrast and four text sizes). Retain distinct advanced accessibility controls and data-specific filters.
- Preserve official question wording, denominators, suppression, definitions, periods, bilingual content, source links and downloads. Display relevant published data, not national population data unrelated to the federal public service. Do not invent values or use missing as zero.
- Retain canonical URLs and bookmarks. Consolidate only after comparing unique evidence, methods, filters, outputs, assistants and language variants. No deletion based on matching titles.

## What was inspected and changed
Source-level inspection (not a rendered browser audit) of the homepage and all 19 distinct physical destinations in its three main cards' link lists: organizations.html; women-femmes/; communities/indigenous/; accessibility-inclusion/disability-data.html; racialized-racises/; communities/black/; pride-fierte/; barrier-comparisons/; where-data-agree.html; sources.html; accessibility-inclusion/; recourse/; duty-to-accommodate/; racism-hazard-prevention/; career-development/; youth-and-students/; systemic-change/; equity-history/; equity-history/employee-networks/. All use the shared shell. Sampled canonical departmental profiles (ISC, DND, Agriculture and Agri-Food Canada, Accessibility Standards Canada), which already have a dedicated bilingual contents grid. All four additional departments/ alias paths redirect to DFO or DND and are not independent content pages.

Commits: 0d7c25171abbf726438ffaab69811091f4b242a1 (home); cbb131af383fef7cbee2988def4322754ce09d31 and b09a781e74bb74dcfa045b35421394f2e1c3984f (shared CSS); f05385b2a33ffbab04a26ecbfe79fb9149c63d1d, 8d12df48c9032d18a6ed67342c3b1536e09a5cf9, 943184bfdc231d387a136c4ac71f23e0bfe94c03 (shared JS); 8931bc41a62cbcda79662bb1ae4dac3352c15190 (Indigenous page displays all its evidence panels). The JS parses. Existing departmental and guide sidebars are preserved; generated heading directories cover pages without an existing grid. No dataset is removed.

## Repository-wide audit baseline
The current recursive Git tree contained 347 tracked HTML files. All 341 entries in the prior data-usage inventory still exist, plus four redirect aliases and two group hubs (racialized employees and 2SLGBTQIA+). The inventory covers 5,167 data files, including archive and build inputs. This is an inventory reconciliation, not a content-completeness determination. The prior report notes that 127 source-register entries were download-only; that does not imply they all belong in a chart or table. Check the current source register before relying on historical counts.

For each canonical page, audit (1) rendered headings and anchors in both languages, (2) desktop/phone layout and display controls, (3) all applicable federal datasets from the inventory, original source scope, period, population and definition, (4) data shown versus download-only, with explicit reasons for exclusions, (5) existing filter and assistant behaviour, and (6) unique functions before merging any page. Check applicable subgroup and intersectional data rather than substituting a broader category. Mark unavailable or suppressed evidence explicitly.

## Consolidation priorities (from existing route-consolidation-plan.md)
1. C-02: sources, catalogue, download browsers and evidence review: one entry point, distinct retained functions.
2. C-03: canonical employer profiles and branch/team explorers; retain specialized ISC evidence and context; avoid unreviewed generator rebuilds.
3. C-06: disability group data, systemic accessibility, employee accommodation; distinguish the tasks and avoid duplicating source tables.
4. C-04: survey, staffing and cross-source comparisons: one pathway; retain distinct metrics and conditional questions.
5. C-08: equity history, advocacy history and tracker: preserve unique chronology and tracking evidence.

## Remaining verification
The latest site-wide styles and scripts have not been verified in a live browser or on mobile. Every HTML path has been inventoried, but individual source-to-page coverage, language parity, and full rendered navigation across all canonical profiles remain open. The existing W-003 builder drift and W-004 legal/statistical review safeguards continue to apply. Do not declare the site fully audited until these checks have passed.

## Latest owner clarification
Use the slightly lighter #2D6099 consistently in the shared identity, homepage, page titles and menu accents, with the existing #B23844 divider. Each substantive page must have one global light/dark/high-contrast and font-size control group, continuous relevant evidence, logical headings and a desktop section sidebar/mobile equivalent. Preserve 2SLGBTQIA+ / 2ELGBTQIA+ user-facing labels, original historical terminology and stable data keys. The latest full rendered audit 46809197116 passed 1,263 of 1,264 scenarios before this palette revision; this is not proof of complete source-to-page coverage or external-repository conformance. Do not claim completion until those are independently checked.

## December 2 owner-approved visual revision
Implement the approved mockup with light blue sky and CSS-only soft clouds (no greenery, maple leaves, landscape, official symbols or external requests), dark heading text, three coordinated accessible blue cards (#245E94, #2D6B9E, #3575A7), existing red divider #B23844, pale description/link panels, and the existing left menu on desktop or a mobile menu button. Preserve every existing destination and data-specific navigation. This supersedes the earlier single-colour hero/cards instruction; shared subpage identity remains #2D6099. Use one language at a time via the existing toggle, rather than repeating the same content in two languages on the landing page.
