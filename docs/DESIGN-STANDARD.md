# GC Equity / Équité-GC design standard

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
| Accent | `#0a5795` (links and actions), `#a22f3b` (identity stripe) | `#71d9ce` | Shell top border, active items |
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

## Verification and implementation flow (proposed)

Every analytical page follows **Select → Explore → Compare → Identify barriers → Take action**. A dedicated department profile is canonical; other routes should guide visitors to the relevant section without changing old public URLs or losing functionality. Keep the two new equity hubs with their owning session until its verified canonical routes are received.

Record a separate outcome and evidence for each of these 14 checks: deployment; navigation and direct links; source-data accuracy; English/French functional parity; desktop/mobile layout; filter/sort behavior; charts and tables; downloads and copying; assistants and failure paths; keyboard operation; accessibility and contrast; missing/suppressed data; preserved functionality; reference-design consistency. A static pass is not a rendered pass. Screen-reader and independent legal/statistical reviews must remain distinct.

Use [AGENTS.md](../AGENTS.md) and [the work queue](project-inventory/work-queue.md) for ownership and approvals.
