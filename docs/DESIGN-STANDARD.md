# GC Equity / Équité-GC design standard

Owner's standing instruction, updated December 11, 2026.

## Read this before every change

This is the shared standard for everyone changing GC Equity, including human contributors, AI assistants and automated tools. Read it before editing and use the review checklist before publishing. Apply it to pending changes as well as new work.

The site must feel like one coherent, user-friendly resource. Write and design for someone who is unfamiliar with equity data and wants to understand what the evidence shows, compare relevant results and identify barriers to examine.

This update replaces conflicting earlier design proposals. Existing source safeguards, privacy rules, approved exclusions and the tested pull-request release policy in [AGENTS.md](../AGENTS.md) still apply. Writing this standard does not establish that every existing page already meets it.

## Canonical ARAN visual reference — December 11, 2026

The owner's corrected and authoritative visual reference is the [ARAN homepage](https://aranpublicservants-rgb.github.io/aran-raar/), not the GC Equity Data Sources page. Use the English and French ARAN pages and the final cascade of [styles.css](https://github.com/aranpublicservants-rgb/aran-raar/blob/main/styles.css), [enhancements.css](https://github.com/aranpublicservants-rgb/aran-raar/blob/main/enhancements.css) and [site-v3.css](https://github.com/aranpublicservants-rgb/aran-raar/blob/main/site-v3.css). The later recourse-reference media block overrides earlier cream, green and copper colours. ARAN is the primary design reference; copy its visual grammar, not its branding, contact details, network content or navigation destinations.

### Visual grammar

| Feature | ARAN reference / GC Equity application |
| --- | --- |
| Paper and text | White, navy `#173044`, secondary `#486174` |
| Identity | Blue `#2D6099`, red top rule `#B23844`, white text |
| Hero | 120-degree gradient from `#EAF3FB` to white at 64%; retain GC Equity's approved homepage cloud treatment and pale-blue title panel |
| Topic surfaces | Alternate white and `#F1F6F9` for major reader sections where useful, not for each table or paragraph |
| Links and primary action | `#0A5795`, primary blue `#2D6099`, hover `#083C6B` |
| Accent and borders | `#9C3442` for optional eyebrow accents, `#B9CAD8` for ordinary boundaries; retain the GC Equity thin red evidence divider `#B23844` |
| Type | System UI, Apple system font, Segoe UI, Arial, sans-serif; default 1rem, body line-height 1.65 |
| Headings | Weight 650, line-height 1.23, letter-spacing -0.015em; reference H1 clamp(2.05rem,5vw,3.6rem), H2 clamp(1.55rem,3vw,2.15rem), H3 1.25rem; dense data headings may be smaller where needed |
| Reading width | ARAN container up to 1190px; preserve the wider GC Equity data/department layouts and keep prose to a readable measure |
| Spacing | ARAN has generous section padding (78px desktop and 32px on small screens); adapt this rhythm to data pages rather than adding blank space between every chart |
| Cards | Selective white task cards with modest 0.75rem radius, 1px border and useful heading; responsive columns, single column on narrow screens |

### Page flow and divisions

Use a compact identity/navigation area, one prominent title, a short purpose statement, and meaningful topic sections. Each topic starts with an open, left-aligned heading and concise explanation followed by the relevant content. Use full-width evidence blocks, small related-card groups for discrete visitor tasks, and optional disclosures for supporting details. Avoid a grid of cards for ordinary paragraphs, nested boxes, competing calls to action and repetitive section banners. Follow the ARAN examples of a three-card task group, a split heading/explanation on wide screens where appropriate, and clearly separated resource groups. Stack those layouts on phones.

Adapt the design to evidence-rich pages: preserve the existing GC Equity title panel, three homepage cards, left contents menu on substantive pages, bilingual assistant, downloads and 2px red evidence separators. Do not copy ARAN's logo, contact details, network content or dark promotional sections. Do not change chart values, scales, data definitions or source fidelity. Preserve light, dark and high-contrast modes. Keep primary evidence visible and use the established page section contract.

### Migration acceptance

Use the shared shell and reusable components first. Review homepage, source/library and topic hubs, departmental templates and all profiles, equity-group and intersectional pages, comparisons, history, recourse, accommodation and specialist tools. Preserve redirects, separately managed network sites, original source archives and every valid dataset, control, language variant and route.

For every visitor-facing route, record its family, rendered English/French review, deviations/fixes, evidence/download preservation and phone/computer/theme results. Verify 320/390/1280px, enlarged text at 200%, both languages, affected display modes and all relevant site/data/browser checks before merge. Verify the published deployment separately. A shared stylesheet change does not establish that every page is migrated.

## Page structure

- Reuse the shared GC Equity layout, styles and components. Do not add a new visual system for an individual page or AI's contribution.
- Keep the shared shell assets, declared page language, character set, mobile viewport, meaningful title, skip link and main landmark. Images need appropriate text alternatives. Existing structural checks in `scripts/check-design-standard.py` remain enabled.
- Keep one site-wide header, one language switch, one shared display/settings group, one main page heading and one coherent footer. Preserve search, saved evidence, comparison and assistant functions within this layout.
- Keep the three primary areas: Departments and agencies; Equity groups; Equity across the public service. Sources, archives and directories support these areas.
- Keep one useful local contents menu on substantive pages, with a left-hand menu on computers and a clear phone equivalent. The homepage is the exception: use its three primary cards without a left-hand contents menu. Avoid repeated menus and lists of the same destinations.
- Provide one assistant entry at the top left, labelled “Site assistant” in English and “Assistant du site” in French. Keep it usable on phones without covering the title or menu. Do not add competing assistant icons, an “AI guide” label or ChatGPT branding. Preserve the existing assistant functions.
- Topic pages use the same evidence, comparison and download pattern as the group and department pages. Keep Duty to Accommodate and Recourse as separate destinations with their own purposes and useful cross-links.
- Use the canonical organization registry in [assets/department-pages.json](../assets/department-pages.json). Department profiles retain their section contract in [data/department-page-template.json](../data/department-page-template.json), department-specific exceptions, existing content and bookmarks. Use the current reviewed evidence-first presentation within that contract.
- Preserve old routes, unique tools, published data and both languages. Consolidate duplicate controls only after an equivalent is working and verified.
- The separately managed network resource at `racialized-executives/` retains its existing navigation boundary. This rule does not authorize a competing site, a new route or an unsafe whole-page regeneration.

## Mandatory topic-led evidence architecture — owner clarification, December 11, 2026

The supplied mobile ARAN screenshots are the visual acceptance reference: compact blue/red identity strip and white navigation; open navy headings, readable prose, white and pale blue-grey major sections, restrained cards, short supporting descriptions, clear link treatments, generous spacing, and phone-first single-column flow. Preserve GC Equity's existing top accessibility fields and their full functionality, including language, text size, light/dark/high contrast and other available settings; do not replace them with ARAN's control arrangement.

**Organize around the visitor's question, never the order in which datasets were acquired.** A page must not read like a sequence of unrelated dataset imports. Place PSES, PSC Staffing and Non-Partisanship Survey, other PSC staffing evidence, employer representation, and other verified sources under the relevant substantive topic. Keep multiple years of the same comparable measure together in chronological order. Do not scatter additional results for the same topic after unrelated topics merely because the data arrived later.

### Required content map before layout edits

For every substantive page, inventory each evidence block and its current anchor, population, source, survey/question or measure, period, filters, downloads and bilingual equivalent. Assign one primary topic based on its actual meaning; retain links from other relevant topics and retain all eligible underlying data. Distinct source measures stay clearly labelled within the topic, and reused underlying datasets must not be counted as independent confirmation. Where a source serves multiple topics, use verified relevant subsets or cross-links, not an unlabelled repeated dump. New datasets must be placed into the existing topic sequence, not appended at the bottom. No invented values, reclassification from ambiguous labels, or hidden data.

### Recommended reader sequence

| Reader question | Evidence to group when available |
| --- | --- |
| Who is represented? | Workforce, executive and occupational representation, appropriate availability benchmarks |
| Who gets hired and advances? | Recruitment, appointments, promotions, staffing perceptions and barriers |
| How do employees experience work? | Inclusion, belonging, respect, leadership and engagement |
| What barriers do people report? | Discrimination, harassment, racism, accessibility and accommodation; distinct subsections when needed |
| Who stays or leaves? | Departures, retention, intention to leave and comparable trends |
| What is being done and what is missing? | Plans, commitments, reported outcomes, recourse, evidence gaps and practical actions |
| Where can I verify or download evidence? | Sources, methods, definitions and the complete relevant data library |

Apply this sequence flexibly to the page's purpose, preserving the established department section IDs/contract and specialized topics. Do not force empty sections or hide source-specific methodological distinctions. Keep the department profile topic map, group hubs and public-service-wide topics aligned; the source inventory itself may be organized by source where that is its purpose.

Within a topic: use a short plain-language introduction, then the primary evidence, comparable historical trends, related evidence from other sources, and a factual explanation of agreement, difference or limitations. Each chart/table keeps its own population, period, question wording, response base, methodology and direct download. Use one thin red divider between distinct evidence blocks. Never pool unrelated measures or imply causal findings from converging descriptive data.

### Mandatory contextual navigation assistant

Every substantive GC Equity page, including departmental, equity-group, intersectional, comparison, research, resource and specialist pages, must expose one clearly visible, bilingual Site assistant / Assistant du site entry at the top, in the shared navigation near the existing accessibility fields. The homepage is included. Preserve the language selector, display/theme and text-size settings and all other existing accessibility functionality. The assistant must never obscure them or the page title on a phone, and must be keyboard usable. Keep one entry, not several competing icons or tools.

Reuse the existing free browser-based data guide and shared assistant infrastructure. Make the current page's department, employee group, topic, language and valid filters available to the guide where applicable. Public-service-wide views must not accidentally inherit a departmental scope. Provide plain-language paths to the relevant sections, related evidence, comparisons, sources, downloads and missing-data requests. Distinguish current-page and wider-site results, and never fabricate an answer, link, source or unsupported comparison. Retain specialized assistant features; do not add paid AI services or claim generative AI capabilities for a retrieval-and-arithmetic tool.

For each route, verify that the single top assistant entry is visible and functional in both languages on phone and desktop, that contextual destinations are accurate, that a visitor can navigate to the relevant evidence, and that accessibility controls remain independently usable. Record the outcome in the same route-level coherence audit.

### Lossless simplification and quick data navigation — owner clarification, December 11, 2026

Simplify the experience, not the evidence. Preserve all existing substantive content, historical results, tables, charts' underlying series, sources, methods, caveats, comparisons, downloads, translations, specialized functionality and old destinations. Reorganizing a page does not authorize deleting evidence or dropping an existing selection. Existing approved publication exclusions still apply.

**Plain-language navigation.** Use short, descriptive bilingual topic headings and familiar reader questions, e.g. "Who works here?", "Who gets hired and promoted?", "Do employees experience discrimination?", and "Who stays or leaves?". Introduce survey names in full with acronyms in context, not as unexplained headings. Avoid vague labels such as "Additional datasets", internal codes, import-wave names and headings generated solely from filenames. Preserve official terminology and original question wording beside the actual evidence. Keep the desktop section menu and phone equivalent in the same order as the page, with direct section links. The contextual Site assistant must lead to these same topics and evidence. Preserve top accessibility controls.

**Consolidate graphs only when lossless and methodologically valid.** Inventory each existing graph, its exact values and available selections before changing it. When measures, definitions, scope and reporting periods permit, consolidate redundant views into one interactive evidence block with a useful default and a small set of task-relevant controls (e.g. employee group, year, comparator, branch). Keep every eligible original series and selection reachable, including less common years and groups. Do not collapse distinct questions, weighted populations, incompatible definitions or different measures onto a single scale to save space. Instead use aligned, clearly labelled panels, with source-specific scope and periods; no misleading aggregate barrier score. Make missing, suppressed and not-applicable results distinguishable.

**Fast access to underlying datasets.** Put a simple labelled chart/table switch or adjacent exact-values table, source link, direct download and any necessary methodology next to the relevant evidence. Retain original files, existing full and filtered exports and chart-image export where available. Provide a direct path from each topic to its relevant dataset(s), not only the central catalogue. Advanced selections can be secondary, but must remain discoverable and usable; do not force users through repeated dropdowns, accordion layers or unrelated sections before seeing primary evidence. Default filters must show useful verified results and display their scope; preserve valid choices across compatible views and languages.

**Acceptance requires demonstrated equivalence.** Record old-to-new mapping for each evidence block and every old anchor, content item, series, filter, source and download. Compare exact data and metadata, all available selections, English/French labels, original routes and functional behavior before and after. Validate that each old deep link reaches its equivalent evidence and that a visitor can quickly reach a relevant dataset and export it from its topic on both phones and computers. If equivalence cannot be verified, retain the original view until it can. Do not claim migration complete on the basis of a smaller chart count, a stylesheet change or a passing structural test alone.

### Acceptance: coherence is a functional requirement

Before changing a page, map all existing evidence to topics and record any repeated or misplaced block. After changing it, compare the full before/after inventory (values, sources, labels, controls, exports, translations, anchor destinations). Check the rendered order in English and French on phones and desktop: related topics should be contiguous, links and controls work, primary evidence is visible, and the reader can move naturally to the next question. An accessibility or data-preservation failure blocks publication. A stylesheet-only change, source catalogue link or structural lint pass is not evidence that the page is coherent. Maintain a route-level audit with topic order, deviations, resolution, data preservation and browser results. Reconcile overlapping changes before merge.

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

The homepage retains exactly three primary cards, light-blue heading bands and white content/link panels. Keep the approved dark and high-contrast modes. Do not introduce greenery, flags, external decorative photography or Government of Canada branding.

Use the shared system sans-serif type, readable text sizes, consistent spacing and existing focus styles. Do not create a separate font, card treatment or palette for each dataset.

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

Preserve valid organization, employee-group and language selections across compatible routes, using existing parameter conventions. A public-service-wide view must not accidentally inherit a department filter. Old URLs and bookmarked sections must still lead to the corresponding evidence or equivalent functionality.

## Links and data freshness

Internal links and source/download routes must resolve. Preserve official publisher links, original files and existing freshness checks. Source registers, catalogues and checksums must match the reviewed changes. Historical inventory totals must not be described as current counts without a fresh check.

## How every change is made

1. Read this standard, [AGENTS.md](../AGENTS.md), [MAINTAINING.md](../MAINTAINING.md) and the [shared inventory](project-inventory/README.md). Inspect current main, open changes, the relevant source/page code and existing tests.
2. Use the existing work/capability record. Check other contributors' work before editing overlapping files. Prefer shared components and scoped changes.
3. Preserve source values, both languages, useful functions and old routes. Keep the legacy whole-page department builder isolated.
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
- Are the default visuals useful and the controls limited to the task?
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
