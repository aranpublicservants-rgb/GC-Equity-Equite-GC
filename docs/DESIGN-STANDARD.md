# GC Equity / Équité-GC design standard

## Current owner instruction — December 1, 2026

Use the owner-approved sky-and-cloud homepage design (December 2, 2026): light blue hero (`#EAF3FB`) with soft cloud gradients and dark text, no trees, greenery, maple leaves, flag or external photography. Use three coordinated blue cards (`#245E94`, `#2D6B9E`, `#3575A7`) with white text, simple decorative icons and pale description/link panels. Retain the red divider (`#B23844`), desktop left navigation and mobile menu. The shared identity, substantive page titles and section-menu accents remain `#2D6099`. GC Equity is an independent resource: no Government of Canada signature, wordmark, flag logo or suggestion of official status. Maintain one global accessibility control group with light/dark/high contrast and text size, and a left-hand section menu on substantive pages. The landing page retains exactly three primary cards and the existing desktop left navigation; detailed views retain section navigation. Expose relevant evidence by default; explicit topic and organization filters remain available. Do not conflate a source-inventory reconciliation with a verified per-page evidence audit. Preserve unique tools, original source scope, suppression, language variants and old URLs when consolidating. Rebase overlapping navigation pull requests on the latest main and preserve this palette before merging.


## Current delivery priority — 2026-11-30 (owner instruction)

**Temporary sequencing change, not a change to accessibility standards.** Prioritize a coherent, useful, interconnected product before dedicating further implementation batches to detailed accessibility, keyboard navigation, contrast, or screen-reader refinement. This instruction supersedes earlier delivery priorities wherever they conflict. Keep existing accessibility features, essential controls, bilingual content, data safeguards and tests intact. Do not disable checks, alter acceptance baselines to hide failures, or claim accessibility compliance without evidence. Address defects that prevent normal use of a tool; schedule the comprehensive accessibility pass once layouts, navigation and workflows are stable.

Implement in this order:

1. **One shared layout and navigation system.** Use the recourse visual reference consistently across the GC Equity family. The shared shell is the single global header; integrate the workspace's unique search, saved evidence, briefing, compare and assistant functions into it rather than displaying a second header or duplicate tools menu. One global language switch, one display/settings entry, one context-appropriate local contents menu (desktop/mobile equivalents are fine), one primary heading and one coherent footer. Do not remove a unique feature to simplify appearance.
2. **Exactly three primary areas.** Departments and agencies; Equity groups; Equity across the public service. Make the routes between them obvious. Use the canonical organization registry and direct section links. Keep sources, archives, directory and supporting pages secondary, with distinct purposes. Avoid reproducing the same destination list in the header, hero, cards, local navigation and footer.
3. **Consistent, purposeful pages.** Standardize page titles, introductory text, selection controls, data tables and charts, interpretation, actions and sources. Department profiles follow the established section contract; group hubs use a shared layout with group-specific evidence. Prioritize high-value existing pages, then extend verified components. Do not run an unsafe wholesale builder regeneration.
4. **Connected user journeys.** Make it easy to select a department or equity group, explore evidence, compare results, identify barriers and reach the relevant action or support tool. Preserve meaningful organization/group/language selections across compatible routes. Public-service-wide views must not accidentally inherit a department. No circular routes, dead ends, duplicate pickers or competing analytical tools.
5. **Consolidate overlap.** Identify duplicates by actual visitor task and destination, not by wording alone. Choose the canonical interface, inventory its unique controls, figures, downloads, sources and assistant capabilities, and move missing functionality into that interface before retiring duplicates. Keep old URLs/bookmarks usable. Distinct questions or datasets may justify separate views. No new sites or datasets solely for appearance or completeness.
6. **Functional and visual verification first.** Test the actual rendered visitor journey in both languages and on desktop and mobile: visible layout consistency, navigation, working selections, source fidelity, filters, results, downloads, links and no lost functionality. Log detailed accessibility and keyboard findings as a later work package; maintain the existing required checks and publication safeguards. Once the product flow is stable, complete the comprehensive accessibility, keyboard, contrast and human screen-reader review before claiming completion.

Track meaningful user outcomes rather than counting styling tweaks, alias entries or bilingual copies as major work items. Keep GitHub coordination records current; inspect main and open PRs before editing. Existing data integrity and independent legal/statistical review requirements remain unchanged. No paid services.

This standard applies to every page published from this repository. Pages kept at their old addresses for separately managed networks (`racialized-executives/`) are outside GC Equity navigation and load the recourse reference stylesheet only.

Rules marked **checked** are enforced on every change by `scripts/check-site.py`. Changes by any developer or AI assistant must keep those checks passing.

## Page structure

- Every page loads `gc-shared-shell.css` and `gc-shared-shell.js` with the current stylesheet version marker (`20261130-recourse-2`). Use `python3 scripts/apply-shared-shell.py` to add them. **Checked** (`apply-shared-shell.py --check`, `check-design-standard.py`).
- The shared shell provides the site name, the three main navigation links, the language button, a skip link and the independence notice. Do not add a second site-wide header.
- Every page declares `lang` on `<html>`, a character set, a mobile viewport and a title, and has one `<main>` landmark. **Checked** (`check-design-standard.py`).
- Every image has an `alt` attribute. Decorative images use `alt=""`. **Checked**.
- The home page keeps exactly three primary choices on the same page: `#department-data` (Departments and agencies), `#equity-groups` (Equity groups), and `#equity-data` (Equity across the public service). They stay visible, outside any collapsed section. **Checked** (`audit-publishing.py`, desktop and mobile smoke test).
- Dedicated department pages follow `data/department-page-template.json`: the same ordered sections, a 236px sticky contents column on desktop, a section selector on phones, current-section highlighting and print styles. **Checked** (`check-dedicated-departments.py`, `check-all-department-pages.py`).

- Keep the three-area hierarchy throughout the directories. The main directory is a searchable index; the companion guide explains what individual tools do. Do not duplicate their full navigation on the home page. Supporting sources and archives remain secondary, and bookmarked anchors must remain usable.

## Evidence-first page flow

- Present the page title and purpose first, then the main finding or selection control, followed by comparative evidence, interpretation and practical actions. Keep reports and source catalogues subordinate to analysis.
- Use a single local contents menu where necessary. Do not repeat the same anchors in multiple introductory cards or add competing headers. Preserve unique tools and old bookmarked URLs.
- The two owner-authorized new equity hubs (Racialized Public Servants and Pride in the Public Service, 2SLGBTQIA+ data) belong under Equity groups, with the same visual and functional standard. Their canonical routes must come from the owning development session; do not publish placeholders or overlapping hubs.

## Language

- English and French content carry the same facts, figures and links. A page switches language with `?lang=fr` or `?lang=en` and remembers the choice in `gcEquityLang`.
- The shell's language button reuses the page's own language control where one exists. Accessible names include the visible label (WCAG 2.5.3). **Checked** by the axe-core browser tests.
- French text uses French typography: a non-breaking space before `:`, `;`, `?`, `!` and `%`, and « » quotation marks.
- New visitor text uses no em dashes.

## Colour and type

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| Ink | `#173044` (recourse reference) | `#edf3fa` | Body text |
| Identity | `#2D6099` (shared GC Equity blue), `#B23844` (divider) | `#2D6099` | Shared title panels, three homepage cards, brand and section menu |
| Link and action accent | `#0a5795` | `#71d9ce` | Link and action states; chart encodings remain distinct |
| Line | `#b9cad8` | `#4c6172` | Table and card borders |
| Focus | `#ba7900` or `#a94c04` | `#ffba69` | 3px focus outline, 2 to 3px offset |
| Link | `#0b5c8c` | inherits | Text links |

- Text uses the system sans-serif stack (`system-ui, -apple-system, "Segoe UI", sans-serif`) at 1rem with 1.65 line height. Headings use sentence case.
- Text and interface colours meet WCAG 2.1 AA contrast. Forced-colours mode keeps borders and focus outlines.

The Public Service Recourse Options page is the visual master: system sans-serif headings, navy identity badge, burgundy stripe, pale blue introductory gradient, white cards with 0.75rem radius and a 1190px content-width target. Keep the layout of specialized tables, charts, filters, forms and accessibility settings intact. The site-wide formatting workflow refreshes stylesheet links on all visitor pages, and the homepage carries the reference hero styling directly.

## Tables and charts

- Wide tables sit in a scroll region (`overflow:auto`, `role="region"`, `tabindex="0"`, labelled by the heading) so the page itself never scrolls sideways on a 390px screen. **Checked** for tested pages by the mobile overflow assertions.
- Long identifiers such as checksums and URLs wrap (`overflow-wrap: break-word` in `main` text, set by the shell).
- Column headers use `<th scope="col">` and row labels `<th scope="row">`.
- A source line sits immediately below every table, naming the publisher, dataset and period.
- Suppressed values are shown as suppressed, never as zero or a reconstructed number. Different populations, reporting periods and question bases are never combined in one figure.
- Charts have a text or table equivalent and do not rely on colour alone.

## Selections between tools

- The home page (`index.html`) and Where the data agree (`where-data-agree.html`) accept `org` and `group` in the address. The shell carries the current values to those tools when a visitor follows a link. Both tools accept each other's group codes. **Checked** (`tests/shared-site-format-browser.cjs`).

## Links and data freshness

- Links between pages of this site must resolve. **Checked** (`check-internal-links.py`).
- Links to other websites are checked weekly (`.github/workflows/link-check.yml`). Official source dates are compared weekly (`.github/workflows/source-check.yml`). Both report in an issue and never change the site.
- `data/source-register-status.json` records the status of every public source register entry and must match the repository. **Checked** (`reconcile-source-register.py --check`). `data-coverage.html` is generated from it. **Checked** (`build-data-coverage.py --check`).

## Services

- Use only static GitHub Pages hosting and free GitHub Actions. Do not add paid services, paid API calls, analytics, subscriptions or hosting charges.
- Do not publish personal contact information.
