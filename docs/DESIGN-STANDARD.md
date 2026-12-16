# GC Equity / Équité-GC design standard

Owner's standing instruction, updated December 11, 2026.

## Mandatory owner instruction — December 11, 2026: ARAN is the definitive design template

**This instruction takes precedence over every conflicting earlier visual/layout instruction in this repository, including the Recourse reference, DFO visual reference, boxed title panels and legacy header or palette rules.** Department-specific evidence contracts and functional requirements still apply. "Standardize", "continue standardization", "same as ARAN", and equivalent requests mean replicate the actual ARAN design system, not an ARAN-inspired approximation.

- Live reference: https://aranpublicservants-rgb.github.io/aran-raar/ (English) and https://aranpublicservants-rgb.github.io/aran-raar/fr.html (French).
- Authoritative source: https://github.com/aranpublicservants-rgb/aran-raar . Retrieve the current source HTML, linked CSS in cascade order (including styles.css, enhancements.css and site-v3.css), and relevant JavaScript before editing. Record the reference commit and inspect the rendered reference; do not substitute another GC Equity site.
- Match actual ARAN colour scheme, type hierarchy, two-tier header/navigation structure, white and pale-blue surfaces, hero, open sections, cards, subtle borders, buttons, links, icons, spacing and mobile/desktop layout. Adapt labels, branding and controls to GC Equity without copying unrelated ARAN content or implying affiliation with government. The current reference tokens include primary blue #2D6099, navy #173044, link blue #0A5795, red #B23844, soft #F1F6F9, hero #EAF3FB to white, white cards, heading weight 650, heading line-height 1.23 and body line-height 1.65. Verify against current source, not this snapshot alone.
- Default light mode must remain visually consistent even on a device set to dark; preserve explicit dark/high-contrast and text-size choices, keyboard access, bilingual functionality, one contextual Site Assistant, desktop left navigation (except homepage), phone equivalent, four homepage entry cards and existing data/tools. No dark cards or turquoise links in default light mode. Preserve all evidence, downloads, controls, original series and deep links; organize related evidence by reader task, not import order. No changes to source values, scope or statistical definitions.
- **Pilot gate:** first fully publish ONE reference page through the tested PR process. Compare rendered ARAN and candidate side by side in both languages, at 320/390/1280px and enlarged text, including OS dark preference with default light selected, explicit dark/contrast and keyboard use. Save comparable screenshots with the reference and candidate commits, and confirm public deployment. Obtain the owner's visual acceptance of the pilot before publishing the wider design rollout; preparation may continue without publication. Subsequent verified routine changes within that accepted template follow the existing release policy.
- Passing technical checks, copying colours or merging a PR is not proof of visual equivalence or deployment. If reference access, browser rendering or deployment cannot be verified, report the specific blocker and do not claim completion or publish a visually unverified rollout. Never bypass existing checks.

## Read this before every change

This is the shared standard for everyone changing GC Equity, including human contributors, AI assistants and automated tools. Read it before editing and use the review checklist before publishing. Apply it to pending changes as well as new work.

The site must feel like one coherent, user-friendly resource. Write and design for someone who is unfamiliar with equity data and wants to understand what the evidence shows, compare relevant results and identify barriers to examine.

This update replaces conflicting earlier design proposals. Existing source safeguards, privacy rules, approved exclusions and the tested pull-request release policy in [AGENTS.md](../AGENTS.md) still apply. Writing this standard does not establish that every existing page already meets it.

## ARAN reference for the site-wide design review

The [ARAN site](https://aranpublicservants-rgb.github.io/aran-raar/) is the reference for the reading order and visual rhythm. Use the actual rendered English and French pages, not an earlier stylesheet rule hidden by later rules. In the default display, ARAN uses white paper, navy text (`#173044`), a light-blue to white hero (`#EAF3FB` to `#FFFFFF`), soft blue-gray section surfaces (`#F1F6F9`), and system fonts. Its body text has 1.65 line spacing; headings use weight 650 and roughly 1.23 line spacing.

Apply these treatments with the existing GC Equity shell. Keep the GC Equity title panel, landing cards, left contents menu, red evidence divider and accessible display options. Do not copy ARAN branding or alter chart scales, sources or values. Use roomier section spacing when it clarifies the reading order; do not put a second heading or two dividers around the same table. A shared style update does not verify the reading order or usability of every page.

## Page structure

- Reuse the shared GC Equity layout, styles and components. Do not add a new visual system for an individual page or AI's contribution.
- Keep the shared shell assets, declared page language, character set, mobile viewport, meaningful title, skip link and main landmark. Images need appropriate text alternatives. Existing structural checks in `scripts/check-design-standard.py` remain enabled.
- Keep one site-wide header, one language switch, one shared display/settings group, one main page heading and one coherent footer. Preserve search, saved evidence, comparison and assistant functions within this layout.
- Keep the four primary areas (Ali, December 14, 2026): Departments and agencies; Equity groups; The whole public service; Resources and tools, in two labelled parts (help for you at work; tools to fix wider problems). Duty to Accommodate is its own topic in Resources and tools, not under accessibility, separate from Recourse. Sources, archives and directories support these areas, one Sources page and one Directory page.
- Keep one useful local contents menu on substantive pages, with a left-hand menu on computers and a clear phone equivalent. The homepage is the exception: use its four primary cards without a left-hand contents menu. Avoid repeated menus and lists of the same destinations.
- Provide one assistant entry at the top left, labelled “Site assistant” in English and “Assistant du site” in French. Keep it usable on phones without covering the title or menu. Do not add competing assistant icons, an “AI guide” label or ChatGPT branding. Preserve the existing assistant functions.
- Topic pages use the same evidence, comparison and download pattern as the group and department pages. Keep Duty to Accommodate and Recourse as separate destinations with their own purposes and useful cross-links.
- Use the canonical organization registry in [assets/department-pages.json](../assets/department-pages.json). Department profiles retain their section contract in [data/department-page-template.json](../data/department-page-template.json), department-specific exceptions, existing content and bookmarks. Use the current reviewed evidence-first presentation within that contract.
- Preserve unique tools, published data and both languages. Empty and entirely redundant pages and shortcut addresses are deleted altogether after internal links point to the real page (Ali, December 14, 2026); move anything unique first. Consolidate duplicate controls only after an equivalent is working and verified.
- The separately managed network resource at `racialized-executives/` retains its existing navigation boundary. This rule does not authorize a competing site, a new route or an unsafe whole-page regeneration.

## Evidence-first page flow

Use this reading order while retaining the page's required sections:

1. A plain-language title and a short explanation of the page's purpose, population and period.
2. The useful evidence and a short factual explanation of what it shows.
3. Only the selections needed for the task, beside the results they change.
4. Related comparisons and evidence from other datasets, followed by what agrees, differs or is unavailable.
5. Practical questions or actions supported by the figures, then detailed methods, publications and other supporting resources.

Follow the short introduction directly with relevant data. Do not insert an unrelated introductory chart. Use the available content width for introductions, explanations and evidence; stack them clearly on phones instead of leaving an unexplained half-width column.

Keep relevant charts and tables in the page's reading flow. A visitor should be able to open the page and scroll through the evidence without opening separate pages or repeated “view chart” links. Default charts remain open. Supporting methods and advanced controls may be collapsed.

A visitor should be able to answer: Who is this about? What was measured? Compared with whom or what? What does the difference mean? What are the limits? Where can I download the results?

## Language

- Use factual, plain English and Canadian French. Start with the visitor's question and explain unfamiliar terms when they first appear.
- Use the approved public labels “Racialized” for that employee-group page and “2SLGBTQIA+” on the homepage and group navigation, with corresponding French text. Do not reintroduce “Pride” as the homepage label. Retain historical source titles when citing the original publication.
- Do not use “What the data tells us” or its French equivalent as a departmental heading. Use short headings that name the evidence or question.
- Keep department and branch names readable beside their results. Explain labels such as “N169” only from the source's verified definition.
- Use short, descriptive headings and control labels. Explain survey acronyms, measure codes and published response counts beside the evidence. Do not guess the meaning of an unexplained code.
- Distinguish a percentage, a percentage-point difference, an employee count and a weighted survey estimate. State the comparison group clearly.
- English and French must have the same figures, context, sources, filters, downloads and functionality. Keep language and valid selections when moving between compatible pages.
- Use sentence case and French typography. New visitor text uses no em dashes.
- Keep development notes, AI coordination, work status and contributor instructions out of visitor pages.

## Colour and type

Use the shared GC Equity styles and design tokens:

| Element | Shared treatment |
| --- | --- |
| Page background and content panels | White in light mode |
| Heading bands | Light blue `#EAF3FB` |
| Homepage hero | Deeper light-blue base `#E2EFF9`, with the approved soft cloud treatment and dark text |
| Identity, page titles and section-menu accents | Blue `#2D6099` |
| Evidence separators and approved thin outlines | Red `#B23844` |
| Charts | The existing coordinated blue chart palette, with readable labels and values |

The homepage retains exactly four primary cards, light-blue heading bands and white content/link panels. Keep the approved dark and high-contrast modes. Do not introduce greenery, flags, external decorative photography or Government of Canada branding.

Use the shared system sans-serif type, readable text sizes, consistent spacing and existing focus styles. Do not create a separate font, card treatment or palette for each dataset.

## Organize data by theme and consolidate repeated views

Before moving evidence, map each existing block to a reader question, recording its anchor, source, population, measure, period, filters, download and English/French equivalent. Confirm these remain available afterwards; preserve the original view where equivalence cannot be established. The existing shared Site Assistant should use the verified canonical employer or group context when available; public-service-wide pages must not acquire an unrelated employer from a visitor URL. Apply the definitive ARAN pilot gate above before wider publication.

- On data pages, group results under short, bilingual headings that describe what readers came to find. Examples include Representation, Hiring and promotion, Workplace experience, and Pay. Use the same labels in the page's contents menu. Within a theme, show the most useful result first and put the survey name, period and source beside the result rather than using file names or upload waves as the page structure.
- If related charts or tables answer the same reader question, use one shared evidence block. Show a useful default and, when readers need to switch, offer one labelled control for the dataset, group, measure or period. Keep the selected chart and matching table together. Do not create another page or repeated chart just to show a different view of the same evidence.
- Combine values into a chart, trend or calculated comparison only when the source definitions, measures, units, populations, reference groups and periods support that comparison. If the measures answer related but different questions, use separate views within the theme or clearly labelled side-by-side panels. Do not imply they are directly comparable.
- Keep each original figure, series, caption, note, source, suppression label, download and bookmarked entry point. The selected chart and table must stay in step, with the matching source and export clearly identified. Preserve a way to read every original table when JavaScript is unavailable or when printing where the existing reader supports it. Display each caption across its table's available width on a phone.
- When a page is a practical guide rather than a data reader, put the steps or help first. Link to the relevant evidence theme when it helps the reader. Do not add a data section merely because a related dataset exists.

## Tables and charts

### One consistent evidence block

Every table or chart block contains:

1. A useful question or descriptive title.
2. The department or public-service scope, employee group, period, measure and comparator.
3. A suitable chart shown inline, with an accessible table of the exact values in the same block.
4. A brief explanation of what the results show and what they cannot establish.
5. The source immediately beside or below the results and direct downloads at that location.

If a chart would mislead or add no useful information, use a readable table and record the reason in the change review.

Use one thin red horizontal separator between consecutive evidence blocks, following the existing 2px `#B23844` chart-divider treatment. Avoid stacked red borders between a chart and its own table. Use shared styling so the divider is consistent across the site.

Include all relevant verified tables. Do not silently omit a table or source series to simplify a page. Large tables may use simple filters, pagination or a clearly labelled table view within the same block; the underlying rows and downloads remain available. Preserve static evidence when interactive loading fails.

### Few controls and useful default views

- Choose a clear starting view and populate useful results by default.
- Show only selections that help the current task, such as employee group, department, branch, question or period. Do not repeat a selection already fixed by the page.
- Use one compact control group for each task. Prefer a simple labelled chart/table control when an alternate view is needed.
- Put specialist display settings in an optional advanced area. Preserve existing useful functionality when simplifying its presentation.
- Do not put every available chart type, column option and export setting in front of every visitor.

### Match the visual to the question

Use different visual formats where they help understanding. Do not require visitors to choose among them before seeing useful evidence.

| Visitor's question | Suitable starting view |
| --- | --- |
| How do groups or departments differ? | Labelled horizontal bars or a dot plot |
| How does a result compare with a published reference? | A clearly labelled comparison or gap plot |
| How has a comparable measure changed? | A line chart using genuinely comparable periods |
| Where do branch and group patterns occur? | A readable heatmap or small, aligned comparison panels |
| What are the exact published values? | An accessible table with clear row and column headings |

Use direct labels and a text/table equivalent. Colour alone, hover alone and tiny legends must not carry essential meaning.

### Related surveys and converging evidence

Show related employee-survey, staffing and representation evidence together when it helps examine the same possible barrier. Use separate, aligned panels or a clearly divided table with a source and measure label for each series.

For example, a departmental view can place workforce representation, reported workplace experience and reported staffing barriers beside one another. Each measure keeps its own population, question, period, response base and source.

Identify reused underlying data so that different views of the same survey are not counted as independent sources. Explain which patterns agree, which differ and where evidence is missing. Describe repeated patterns as reasons to investigate. Do not present them as proof of discrimination, causation, statistical significance or independent confirmation without supporting methods and evidence.

Do not average unrelated percentages, pool overlapping respondents, construct a combined barrier score or make different survey questions appear interchangeable. A missing group-specific result stays unavailable; another group's or department's figure cannot fill it.

## Put each dataset on the relevant pages

Use one checked source and share it across the relevant views:

- Group-specific evidence appears on the relevant employee-group page.
- Departmental or branch evidence appears within the correct departmental profile.
- Cross-department, public-service-wide and thematic comparisons appear in the appropriate “Equity across the public service” pages.

Record the applicable English and French page sections for each dataset in its work or source record. Mark a destination not applicable only with a reason. Do not repeat a national total as though it were a department's result.

A file uploaded to GitHub, an existing page anchor, a catalogue entry or a central-library link does not establish that the data are displayed on the relevant pages. Verify the actual rendered results and downloads in each applicable view. New imports must remain within the approved federal-public-service scope and existing exclusions.

## Downloads and source integrity

- Put downloads beside every eligible table, chart and comparison. The central library is an additional option.
- Preserve original-source downloads and existing CSV and chart-image exporters. Offer filtered matching rows where supported; label an export as displayed rows only when that is its actual scope.
- Check exported values, selected filters, headers, units, response bases and missing-value labels against the displayed evidence and source.
- Keep published zero, suppressed, unavailable and not-applicable values distinct. Do not reconstruct suppressed cells or derive headcounts from rounded percentages.
- Retain source dates, published definitions, question wording and historical group labels. State source limitations in plain language.
- Only compare periods and categories that the sources support. Department, military, Crown-corporation and wider public-sector populations remain distinct.

## Phone, computer and accessibility checks

For interface changes, verify English and French at a narrow 320px width, a typical 390px phone width and a desktop width of at least 1280px. Check enlarged text at 200%, dark mode and high contrast where affected.

- The whole page must not scroll sideways. Wide tables may have their own labelled, keyboard-reachable scrolling region.
- Headings, filters, charts, source notes and download controls must stay readable and usable. Stack panels on phones instead of shrinking labels into unreadable text.
- Keep touch controls usable, keyboard focus visible and controls labelled. Essential actions must work without a mouse or hover.
- Tables retain captions and appropriate row/column headers. Charts retain equivalent values and explanations.
- Test the whole visitor task: find the relevant evidence, understand its scope, change a useful selection, compare, download and reach the next relevant page or support tool.

Keep existing automated accessibility checks. Record automated tests, manual browser checks and human assistive-technology review separately. Do not claim accessibility certification from an automated pass.

## Selections between tools

Preserve valid organization, employee-group and language selections across compatible routes, using existing parameter conventions. A public-service-wide view must not accidentally inherit a department filter. Active URLs and bookmarked sections must lead to the corresponding evidence or equivalent functionality. The December 14 owner-approved retirement exception applies only to verified empty or entirely redundant pages and shortcut addresses after unique material is moved and internal links are repointed.

## Links and data freshness

Internal links and source/download routes must resolve. Preserve official publisher links, original files and existing freshness checks. Source registers, catalogues and checksums must match the reviewed changes. Historical inventory totals must not be described as current counts without a fresh check.

## How every change is made

1. Read this standard, [AGENTS.md](../AGENTS.md), [MAINTAINING.md](../MAINTAINING.md) and the [shared inventory](project-inventory/README.md). Inspect current main, open changes, the relevant source/page code and existing tests.
2. Use the existing work/capability record. Check other contributors' work before editing overlapping files. Prefer shared components and scoped changes.
3. Preserve source values, both languages, useful functions and active routes. Apply the documented December 14 retirement exception separately from layout changes. Keep the legacy whole-page department builder isolated.
4. Submit a pull request with a plain-language explanation of the problem and resulting behavior. Complete the standard review below, including existing pending changes before they are released.
5. Run the applicable existing source, site and browser checks on the exact candidate. Record the base/head commits, affected page URLs and evidence. Reconcile and retest if main changes. Do not disable checks or weaken assertions to obtain a pass.
6. Merge only through the approved tested-PR process. Verify deployment separately before calling visitor-facing changes live. Routine verified changes do not require another generic owner approval.

Documentation-only changes may mark visual, source-cell and download checks not applicable with a reason. This does not waive checks already required by the repository.

## Review before publishing

The author and reviewer must record PASS, FAIL or NOT APPLICABLE with a reason and evidence for each applicable item. The [pull-request template](../.github/pull_request_template.md) brings this review into each new change request.

- Is the page understandable to someone unfamiliar with equity data?
- Does it follow the shared layout, palette, page order and navigation, including the homepage menu exception?
- Are the approved group labels, single top-left bilingual assistant and departmental headings used?
- Are the relevant results inline, with one thin red separator between evidence blocks?
- Can visitors find data by a plain-language theme from the contents menu?
- Are related charts and tables consolidated where useful, with a clear default and minimal labelled controls?
- Can each original series still be found, compared only where valid, and downloaded from its view?
- Are exact tables, sources, distinct missing-value labels and direct downloads preserved?
- Are related datasets compared with their populations, measures and limitations kept clear?
- Does the data appear on every applicable group, department and public-service topic page?
- Do both languages work on phone and computer, with readable charts and usable keyboard/touch controls?
- Are existing data, tools, links, bookmarks and selections preserved?
- Did all applicable checks pass on the recorded candidate and unchanged base, with deployment status stated accurately?

An unchecked item or unresolved failure is not a completed review. A checked box without evidence is not proof of correct rendering, source accuracy or usability. Record the specific limitation and keep affected work unready for publication.

## Services

Use the existing static GitHub hosting and free tools. Do not introduce paid services, paid API calls, subscriptions, analytics or hosting charges. Do not publish personal contact information.

This standard is a contributor document. Keep it out of visitor navigation and do not describe unfinished work as a completed site-wide audit.
