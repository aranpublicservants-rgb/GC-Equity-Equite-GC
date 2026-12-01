# Work on this repository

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

Use the existing GitHub connection. Do not ask Ali to sign in again. If write access is unavailable, preserve the completed changes and report the access failure without requesting another sign-in.

Do not introduce paid services, paid API calls, subscriptions or hosting charges. Research tools must work with the existing static hosting. Describe the browser data guide accurately; it is retrieval and arithmetic, not a generative model.

Preserve published datasets, suppressed cells, source-specific populations and reporting periods. Never reconstruct suppressed counts. Do not derive headcounts from rounded percentages. Treat different data populations and availability benchmarks separately.

Preserve all existing data assistants, including guided, search and department-specific assistants. Consolidate navigation rather than deleting tools. Do not remove any feature, dataset, source, analysis, interactive control or specialized resource unless an equivalent is already integrated elsewhere and verified in both languages. Preserve old public URLs or redirect them to the equivalent functionality; document and test any consolidation before retiring an interface.

Keep visitor text factual, in plain English and French. Do not display development instructions, requests from conversations or implementation status on visitor pages. Use no em dashes in new visitor text.

Run `python scripts/check-site.py` for changes to code or pages. Use the managed preview and the documented browser tools for interactive checks. Keep changes isolated from other repositories unless the user authorizes work there.

## Dedicated department pages

Follow the ordered section contract in `data/department-page-template.json`. Use the DFO page layout, including the sticky 236px contents column, a matching mobile section selector, current-section highlighting and print styles. Use the same section titles, except for documented differences in the department's population. Explain omitted sections in Evidence gaps.

Keep every figure within its own department, source, population, reporting period and question definition. Put an appropriate source immediately below every table. Recommendations must name the measure and figure that support them. Do not praise departments, present promises as results, infer causes, reconstruct suppressed cells, or derive employee shortfalls from rounded percentages.

Ali's latest November 19 instruction authorizes completing the conversion for all departments and publishing the changes directly on GitHub. Do not return ZIP files as the deliverable. Use the existing GitHub connection and confirm the resulting publication. Preserve department-specific populations and identify evidence gaps rather than filling them with another employer's figures.

Run `python scripts/check-dedicated-departments.py` and the existing checks for any dedicated pages changed. Regenerate `data/checksums.sha256` after a reviewed data change.

## Shared project inventory and coordination (2026-11-30)

Before proposing or implementing any work, read `docs/project-inventory/README.md`, `docs/project-inventory/work-queue.md`, the current registry and relevant implementation, and check open PRs and current main. Use stable capability/work IDs. Do not label a feature missing without checking its actual page, data dependencies and tests; do not duplicate the other session's work. Every completed change must update the corresponding inventory work/capability record in the same PR with exact commit, verification and remaining limitations. Run `python scripts/scan-project-inventory.py --output /tmp/gc-equity-inventory.json` for an up-to-date static inventory when needed. A baseline count is not a current count; a static route is not a functioning page. No new paid services, duplicate sites, or unverified completion claims.

## Coordinated product structure and two authorized equity-group hubs (2026-11-30)

The owner has explicitly requested that both sessions organize GC Equity around exactly three primary areas:

1. Departments and agencies: one canonical profile per organization; branch/team evidence belongs in that profile.
2. Equity groups: group-specific evidence and analysis, including the two newly authorized hubs below.
3. Equity across the public service: cross-organization and cross-group comparisons, systemic barriers, accountability, accessibility and inclusion, workplace rights and support (including recourse, accommodation, career development and systemic change), and historical context. Source archives and resource libraries are supporting destinations, not primary navigation.

The other AI/session is developing **Racialized Public Servants** and **Pride in the Public Service** (2SLGBTQIA+ employee data). These are the two explicit exceptions to the pause on new sites. That session owns their research, implementation and validation; the existing-site UX session must not build competing hubs, duplicate their research or pre-empt their route choices. Confirm their canonical bilingual routes from the owning session's commits before adding links; place each under Equity groups on GC Equity and the directories only after validation. Distinguish the federal-wide racialized hub from the existing ISC-specific racialized employee page and the separately managed Racialized Executive Network; do not merge or reinstate excluded legacy sites. Pride is a group data hub, not a new independent network assumed to exist. Use published federal public service data, retain intersectional breakdowns where available, and state limitations rather than fabricating figures.

Apply the recourse reference design, one logical page title, one primary site navigation, one local contents menu where needed, and the flow **Select → Explore → Compare → Identify barriers → Take action**. Put key findings, filters and evidence before supporting publications. Prefer shared controls and canonical deep links over repeated menus. Preserve all existing unique analysis, assistants, exports, source links, accessible alternatives and old public addresses. No new paid services. Keep bilingual parity and accessibility checks mandatory; record pending deployment or review separately.

## November 30 reconciled implementation direction (proposed for review)

The November 30 priority order governs where it conflicts with the earlier November 19 bulk-conversion instruction. Do not regenerate departmental profiles while W-003 remains unresolved; do not merge, change redirects, remove unique capabilities or integrate the two new hubs before applicable review and approval.

1. Repair navigation and accessibility defects.
2. Consolidate redundant interfaces without removing unique functions.
3. Standardize the three-category structure.
4. Bring departmental profiles to a consistent functional standard.
5. Improve existing equity-group websites.
6. Integrate the two authorized equity-group websites after owner verification.
7. Make evidence, barriers and actionable recommendations central.
8. Consolidate tools, charts and assistants only after overlap checks.
9. Verify English/French functional equivalence and accessibility.
10. Complete automated, rendered and independent human verification.
11. Acquire further data only for a named analytical need.

Before work: (1) inspect current main, (2) check open PRs and unmerged branches, (3) read the shared queue, (4) confirm owner and dependencies, (5) establish a specific visitor problem and current implementation, (6) claim the exact scope and record any required approval.

After work: (1) record commit/PR, (2) update the matching queue entry, (3) describe changes and rationale, (4) record verification results with exact test links, (5) distinguish unverified checks, (6) record risks, dependencies and next owner.

Record a separate outcome and evidence for each of these 14 checks: deployment; navigation and direct links; source-data accuracy; English/French functional parity; desktop/mobile layout; filter/sort behavior; charts and tables; downloads and copying; assistants and failure paths; keyboard operation; accessibility and contrast; missing/suppressed data; preserved functionality; reference-design consistency. A static pass is not a rendered pass. Screen-reader and independent legal/statistical reviews must remain distinct.

For large handoffs, split into approximately 50 MB chunks with headers, reconciled row counts and a manifest of checksums and byte sizes. Never hand off an unsplit file above 256 MiB.

## Current takeover instruction (2026-11-30)

The owner has asked the current implementation session to take over remaining assignments. Check current main and open branches before editing. Racialized and Pride have already been integrated; do not duplicate them or overwrite the prior owner's verified source data. Existing branch work is consolidated for review on fix/group-hubs-and-coordinated-takeover-20261130. The 76-item plan's explicit independent review, scope, removal and publication safeguards still apply. Never count a prepared patch as a verified deployment.
