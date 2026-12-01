# Existing capabilities and coordinated work queue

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

Baseline 14e3fce3a181f765fde99fc4bf03f558f1b5aae3. Consult [snapshot](snapshot.json) for data, asset and test paths. Review current main and open pull requests before claiming work.

## Product direction — 2026-11-30: improve existing data sites before expanding collections

This is the current priority direction for both maintenance sessions and supersedes older priority labels below where they conflict. GC Equity is primarily a bilingual, accessible evidence and barrier-identification platform for the Canadian federal public service, not a document archive. Success means visitors can find, understand, compare and use reliable evidence, not that the repository contains more files.

**Stop expanding the collection by default.** Defer general report retrieval (W-001 remaining archival recovery), source-register completeness work (W-005/W-007) where it does not affect a visible result, new standalone sites (except the two expressly authorized equity-group hubs below), and additional resource-library features. Preserve existing sources, references, downloads and tools; do not delete or unpublish them under this direction. Complete any in-flight integrity fix that protects displayed evidence. New acquisition is justified only by a documented missing, stale or incorrect value or comparison in an existing priority interface; identify the visitor task, affected view, needed source and planned integration before retrieving it. Maintain original publisher links and privacy/suppression rules.

## Coordinated product structure and two authorized equity-group hubs (2026-11-30)

The owner has explicitly requested that both sessions organize GC Equity around exactly three primary areas:

1. Departments and agencies: one canonical profile per organization; branch/team evidence belongs in that profile.
2. Equity groups: group-specific evidence and analysis, including the two newly authorized hubs below.
3. Equity across the public service: cross-organization and cross-group comparisons, systemic barriers, accountability, accessibility and inclusion, workplace rights and support (including recourse, accommodation, career development and systemic change), and historical context. Source archives and resource libraries are supporting destinations, not primary navigation.

The other AI/session is developing **Racialized Public Servants** and **Pride in the Public Service** (2SLGBTQIA+ employee data). These are the two explicit exceptions to the pause on new sites. That session owns their research, implementation and validation; the existing-site UX session must not build competing hubs, duplicate their research or pre-empt their route choices. Confirm their canonical bilingual routes from the owning session's commits before adding links; place each under Equity groups on GC Equity and the directories only after validation. Distinguish the federal-wide racialized hub from the existing ISC-specific racialized employee page and the separately managed Racialized Executive Network; do not merge or reinstate excluded legacy sites. Pride is a group data hub, not a new independent network assumed to exist. Use published federal public service data, retain intersectional breakdowns where available, and state limitations rather than fabricating figures.

Apply the recourse reference design, one logical page title, one primary site navigation, one local contents menu where needed, and the flow **Select → Explore → Compare → Identify barriers → Take action**. Put key findings, filters and evidence before supporting publications. Prefer shared controls and canonical deep links over repeated menus. Preserve all existing unique analysis, assistants, exports, source links, accessible alternatives and old public addresses. No new paid services. Keep bilingual parity and accessibility checks mandatory; record pending deployment or review separately.

### W-009 — CAP-001/009/010/011/012/013: coordinated equity-group additions

- **Owner:** other AI/session (user explicitly confirmed); **status:** in development, canonical paths and verification not yet confirmed.
- **Update 2026-11-30 (owning session, commit 9ad0e8e; directory and inventory b758489):** canonical bilingual routes are `racialized-racises/` (CAP-041) and `pride-fierte/` (CAP-042), one page each with `?lang=fr`. Linked from the home Equity groups grid (replacing the `?group=v` and `?group=lgbt` filter links, which still work), `equity.html`, `companion-sites/`, the workspace navigation in `gc-workspace.js` and `website-directory/routes.json`. OAG 2023 Report 5 (EN and FR PDFs) added to `assets/equity-reports.json` and the report manifest.
- **Verification:** `python scripts/check-site.py` passes (pages and `hub.js` added to its lists); `python3 scripts/verify-group-hubs.py --pses-cache DIR` independently rechecks 16,351 published survey values (public service and organization level, both hubs) against the raw 2024 EEINFODV files with no mismatch; SNPS 2025 report tables are rechecked against the PDF text by `scripts/transcribe-snps-2025-report.py`; both pages, the question explorer, organization profile, branch tool and filters were exercised in headless Chrome in English and French with no script errors.
- **Update 2026-11-30 (owning session, Pride staffing and intersections):** the SNPS open data already held in `data/register-gaps-2026-11` (2023 CFPPSC_SNPS18 by 2SLGBTQIA+ identity; 2025 CFPPSC_SNPS18 sexual orientation, SNPS19 identity, SNPS22 visible minority subgroup, SNPS23 Indigenous subgroup) is now used on `pride-fierte/` (commit 822f2d8): a new section on racialized and Indigenous 2SLGBTQIA+ employees by subgroup, 2025 staffing results with grounds and stages for every orientation and identity group, 2023 results by 2SLGBTQIA+ identity, 2023 columns in the organization table and 2023/2025 tables in the organization profile (`scripts/build-pride-snps-data.py`, `scripts/group_hub_pride_snps.py`). `scripts/verify-group-hubs.py` now also recomputes 341 of these values from the PSC files and checks them against report Table 16; all match. Limitations: results for combined groups (for example Black 2SLGBTQIA+ employees) are not published; small subgroups (Korean, Japanese, Inuit) show uniformly high shares that cannot be checked in open data and are flagged on the page; 20 SNPS organizations without 2024 PSES 2SLGBTQIA+ results appear only in the CSV files.
- **Update 2026-11-30 (owning session, Pride PSES intersections):** the 2024 PSES results for 2SLGBTQIA+ employees by racial group (`lgb_rac`) and Indigenous group (`lgb_ind`) already in `explorer.html` (INX sets, ten anti-racism and career questions) are now shown on the Pride hub at `#int-pses` with two CSVs, a finding and a source entry, built by `scripts/group_hub_inx.py` reading the explorer directly. The racialized hub gap and intersection text now link to them. Verification: `verify-group-hubs.py` adds `check_inx()` (110 values equal the explorer), ALL CHECKS PASSED; `check-site.py` passes; English and French render with no page errors. Limitations: the explorer attributes these to the 2024 PSES (TBS) but the exact published table was not found in the EEINFODV open data or TBS workbooks, so the page says so and marks them as a different, favourable-framed measure not comparable with other tables; counts are approximate; Inuit n≈30 and one Inuit value suppressed. Disability intersection sets (`pwd_*`, `pwdsub_*`) in the explorer are not yet used by any hub.
- **Remaining limitations:** no 2SLGBTQIA+ workforce (TBS) data exists; the SNPS files are composition and staffing data, not workplace outcomes for combined groups; the TBS 2024 EE results workbook is not used because its values differ from the 2024 open data; survey racial groups do not match TBS subgroups; `assets/search-index.json` is refreshed by the existing workflow, not by this commit; no independent human review yet.
- **Scope:** racialized public servants and Pride in the Public Service (2SLGBTQIA+ data); no duplicate hubs.
- **Integration acceptance:** same three-area hierarchy, recourse design, bilingual navigation and substantive evidence, verified group/population definitions, privacy and suppression, meaningful comparisons, accessible controls, exact sources and download routes. Update home and both directory views once the owning session has provided verified destinations.
- **Existing-site UX session:** continue improving present pages and shared components, leave the two new hubs to their owner; avoid W-003 builder and pending independent review work.

### Ordered delivery priorities

1. **GC Equity home and navigation (CAP-001/034/036):** retain exactly three primary choices: Departments and agencies, Equity groups, and Equity across the public service, use task-oriented entry points and plain-language question labels, ensure the recourse reference design is actually rendered. Keep supporting resources secondary, not a competing front door; place cross-cutting comparisons, rights and systemic change tools under Equity across the public service. Make the shortest paths to department, equity group and barrier comparisons obvious. Finish existing assistant reliability work rather than introducing new assistants.
2. **Uniform departmental experience (CAP-002/003/004/005/037; W-003):** compare the existing strongest profiles against the rest, identify reusable best practices, retain hand-reviewed evidence and working controls, and close functional parity gaps. No wholesale builder deployment until every affected profile is reconciled. Separate feature parity from real source availability; never invent equivalent employer statistics.
3. **Barrier discovery and comparisons (CAP-006/008/015/016/017):** prioritize published survey questions and outcomes for discrimination, harassment, accommodation, staffing and career progression, representation and leadership, psychological safety and trust, where available. Provide relevant group and employer comparisons, direction of result, descriptive percentage-point gaps, trend and source context, and uncertainty/suppression caveats. Do not claim discrimination or causation from a gap alone.
4. **Existing equity-group data hubs (CAP-009/010/011/012/013 and retained resources):** audit actual user tasks, harmonize reusable controls, charts, labels, exports and evidence summaries. Keep group-specific context and intersectional results where the publisher provides them. Do not reinstate intentionally excluded routes into active navigation.
5. **Existing workplace rights and systemic change tools (CAP-014/019–030):** maintain working guidance and link it from relevant evidence, preserve legal safeguards and independent-review requirements (W-004), and remove duplicate navigation only when equivalent functionality is demonstrably available. No deletion of unique functionality.
6. **Cross-site quality gate (W-008):** apply the recourse visual master to all active pages, test both languages, phone and desktop layouts, keyboard navigation, screen-reader basics, high contrast, data filter behavior, exact sources, exports and direct links. Check actual rendered pages, not just CSS references. Record gaps by page and user task; do not equate a passing static check with usability or completeness.

### Acceptance for every substantive improvement

- Record existing capability ID, visitor problem, demonstrated gap, affected files and owner; check current main and open PRs first.
- Prefer consolidation and shared components over duplicated tools. Preserve working data assistants, evidence and accessible alternatives.
- Compare strongest existing implementation with target; verify English/French parity, accessible controls, meaningful labels and output interpretation.
- Distinguish published values, descriptive comparisons, missing data, suppressed data and noncomparable populations. Attach publisher, period and relevant denominator to results.
- Verify code, live functionality and data separately; report test and deployment links and outstanding independent reviews. No claim of perfection or complete parity without evidence.
- Do not expand scope with a new page or dataset unless the visitor benefit cannot be delivered through an existing interface.

The historical capability inventory and work records below remain intact for traceability. Source collection is supporting work, not the primary delivery queue.

### Existing-site usability work — 2026-11-30

**Owner:** existing-site UX session (CAP-001/009–013/036, W-008). **Status:** committed; latest browser and deployment checks not yet confirmed.

- Homepage and directories: three-area navigation, fewer repeated menus, data and action tools before supporting sources; searchable index and descriptive companion guide separated. Commits `84c6c109`, `f6d14c07`, `14e9250c`, `a11f2a1f`.
- Group hubs: women and youth evidence-first layout (`d013150f`, `d98cd9ab`); Indigenous accessible tabs and direct links (`1b00a28f`), French route (`6ef75376`); accessibility publication search secondary to evidence (`0d43e319`); Black indicators before local navigation (`bb0d3275`). Regression tests `5d9baefd`, `57db76be`, `921e58e6`.
- Latest `d6d2974f`: move broad accessibility/inclusion and cross-group comparisons under public-service-wide analysis, retain disability data under Equity groups, preserve French routes from home/companion guide, connect women's local language buttons to the common header. Added browser assertions. No new group hubs or source acquisition; existing data and analytical controls retained.
- **Remaining:** check [Actions](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions) for latest site validation, shared format/browser tests and Pages deployment. Validate the actual live paths in both languages and at mobile widths; Indigenous French interactive functional parity and detailed disability data review remain outstanding. Do not treat code presence as a passing browser test. Coordinate W-003 with its existing owner, W-004 with independent reviewers, and W-009 with the other AI.

### Barrier and analytical page usability — 2026-11-30

**Owner:** existing-site UX session, CAP-004/006/008/015/017, W-008. **Status:** implementation committed or included in this change; browser and deployment verification outstanding.

- Workplace barrier comparisons (`09eb7263`): one measure at a time by default, all measures option, organization search, bilingual filter state and direct links, published row counts and explicit empty results. All 576 static conditional-question table rows (English and French) were compared verbatim before and after the edit; complete table CSV downloads and source CSV remain intact. No data acquisition or new figures. Browser assertions in `6a589837`; run the shared format/browser workflow and original source-cell audit.
- Branch comparisons: move the existing discrimination comparison directly after the department selection link, ahead of explanatory material. Full instructions and all original links retained.
- Staffing: move original promotion studies link into the methodology section; keep the published static table available in a disclosure instead of displaying it alongside the interactive explorer by default.
- Where the data agree: align the section order with the existing navigation, show comparison before single-organization analysis, and place the complete source note in Sources. Existing sources, findings and controls retained.
- Verify both languages, saved filter URLs, keyboard access, download completeness and desktop/mobile reflow; see Actions. Do not change W-009 routes or W-003 builder work.

### W-010 — route and capability consolidation

- **Status:** static audit recorded; claim candidate C-01 to C-12 before editing. [Consolidation plan](route-consolidation-plan.md), [static route inventory](route-consolidation-inventory-2026-11-30.json), snapshot `7787ca149f83bb0f556045c8e2c0a4740626c987`.
- Prioritize navigation aliases, source-discovery entry points, department and cross-source evidence overlap. Preserve all unique functionality and accessible variants. No blanket deletion, and do not duplicate W-003/W-004/W-009.

- **C-01/C-02/C-12 implementation (existing-site UX session):** consolidated sources and download navigation at `sources.html#source-navigation` (data search, complete files, survey and workbook readers, reports, employer publications, QA and community resources). Home and companion guide route there rather than listing redundant source tools. Resource library retains community/external resources, and its seven specific report deep links are preserved in the sources hub. Exclude `equity.html` redirect and three duplicate language-variant directory rows; keep all underlying URLs and language switching. No data or underlying analytical tools removed. Check generated directory, sitemap, links, bilingual search and mobile layout; browser and publication verification pending.

- **Implementation commits:** `614708fca195ac97d9ecbb9ddeecc8be01f0caea` (consolidation); `b7aca5e7`, `c98259d0` (language retention); `939fcc28` (visible shared-header smoke selector); `5914c7ec`, `f59c86ed` (new consolidation browser assertions and workflow triggers). Static reread verifies 306 directory entries, five remaining community resource cards, seven specific report links retained in the sources hub and no four removed aliases in the directory. The previous browser failure was the hidden legacy header selector. Latest CI and deployment must still be verified. C-03 through C-11 require separate feature-level review before further retirement.

## Existing capabilities

| ID | Capability | Existing destination | Verified scope / boundary |
|---|---|---|---|
| CAP-001 | Home, organization selection and shared navigation | [index.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html) | Existing; 247 registered organization routes (236 canonical, 11 redirects at baseline). |
| CAP-002 | Organization profiles, exact source-specific identities, evidence gaps | [organizations.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html) | Existing; source availability differs by employer. Never present registered section presence as full coverage. |
| CAP-003 | Department PSES key findings and guides | [organizations.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html) | Existing; 2024 source-cell verification and briefing exports. Source-row labels pending PR 38. |
| CAP-004 | Department and branch survey comparisons | [branch-equity.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/branch-equity.html) | Existing; branch index covers 66 organizations at baseline; use organization profile for intra-department results. |
| CAP-005 | Historical departmental survey and group trends | [organizations.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html) | Existing; 70 employers, nine cycles 2008–2024, 22 comparable questions; five explicitly not comparable. No invented continuity. |
| CAP-006 | Representation, WFA, survey and workforce explorer | [explorer.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/explorer.html) | Existing; preserve population definitions and historical limits. |
| CAP-007 | Executive representation EX-01 to EX-05 | [organizations.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html) | Existing national executive reference; not department-specific or actual promotion rates. |
| CAP-008 | Hiring pipeline, group/sex/region appointments and student hiring | [staffing.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/staffing.html) | Existing; not a new project. Annual TBS report series recovery is separate. |
| CAP-009 | Intersectional women, staffing, pay, executive and promotion trends | [women-femmes/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/women-femmes/) | Existing; women’s hires/promotions/separations 2016–17 to 2024–25, intersectional promotion study 2010–2023. |
| CAP-010 | Indigenous public servants | [communities/indigenous/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/indigenous/) | Existing dedicated hub. |
| CAP-011 | Black public servants | [communities/black/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/black/) | Existing dedicated hub. |
| CAP-012 | Youth and student evidence | [youth-and-students/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/youth-and-students/) | Existing; older youth address is not a second project. |
| CAP-013 | Disability representation and accessibility | [accessibility-inclusion/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/accessibility-inclusion/) | Existing accessibility audit, disability evidence and publication finder. |
| CAP-014 | Accommodation barriers, privacy, medical notes and recourse | [duty-to-accommodate/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/duty-to-accommodate/) | Existing comparisons including racialized, Black and racialized women; independent legal review outstanding. |
| CAP-015 | Cross-source statistical comparison | [where-data-agree.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/where-data-agree.html) | Existing; independent methodology review, PR 24. |
| CAP-016 | Compare workplace barriers | [barrier-comparisons/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/barrier-comparisons/) | Existing. |
| CAP-017 | Call to Action commitments and outcomes | [call-to-action.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/call-to-action.html) | Existing; reported commitments are not causal proof. |
| CAP-018 | Departmental plans and publications | [departmental-plans-2026-27/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/departmental-plans-2026-27/) | Existing; only 13 canonical profiles declare accessibility-plan section; not proof other plans absent. |
| CAP-019 | Recourse routes, collective agreements, deadlines, cases and remedies | [recourse/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/recourse/) | Existing. Portal explicitly does not provide automatic deadline calculator; independent legal review outstanding. |
| CAP-020 | Racism/discrimination and occupational hazard prevention | [racism-hazard-prevention/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/racism-hazard-prevention/) | Existing. |
| CAP-021 | Career development | [career-development/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/career-development/) | Existing. |
| CAP-022 | Systemic change tool collection | [systemic-change/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/) | Existing; child tools listed in directory. |
| CAP-023 | HR process review toolkit | [systemic-change/hr-process-toolkit/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/hr-process-toolkit/) | Existing staffing stages, job postings, criteria and language profiles. |
| CAP-024 | Decision equity check | [systemic-change/decision-equity-check/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/decision-equity-check/) | Existing decision and system assessment. |
| CAP-025 | Equity impact simulator | [systemic-change/equity-impact-simulator/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/equity-impact-simulator/) | Existing user-rated scenarios, not predictions. |
| CAP-026 | Managers equity toolkit | [systemic-change/managers-equity-toolkit/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/managers-equity-toolkit/) | Existing eight scenarios. |
| CAP-027 | Invisible Work Project | [systemic-change/invisible-work-project/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/invisible-work-project/) | Existing. |
| CAP-028 | Commitments accountability tracker | [systemic-change/commitments-tracker/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/commitments-tracker/) | Existing. |
| CAP-029 | Department evidence explorer | [systemic-change/department-evidence-explorer/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/department-evidence-explorer/) | Existing evidence lenses. |
| CAP-030 | Equity under austerity | [systemic-change/equity-under-austerity/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/equity-under-austerity/) | Existing hypothetical scenarios. |
| CAP-031 | International public service comparison | [systemic-change/global-public-service-equity/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/systemic-change/global-public-service-equity/) | Existing five-country comparison; distinct population caveats. |
| CAP-032 | Federal equity history and employee network history | [equity-history/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/equity-history/) | Existing; historical-research address redirects to consolidated network history. |
| CAP-033 | Data catalogue, source downloads and survey browser | [data-catalogue.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/data-catalogue.html) | Existing; classification is heuristic, not proof of absence. |
| CAP-034 | Guided search and local data assistant | [index.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/index.html) | Existing; PR 38 experiments fail fresh-question release gate (12/32 to 13/32; one regression). |
| CAP-035 | Data coverage, quality and research libraries | [data-coverage.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/data-coverage.html) | Existing source register, methods and limitations. |
| CAP-036 | Website and tool directories | [website-directory/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/website-directory/) | Existing; missing French disability label corrected on PR 38, not main at baseline. |
| CAP-037 | ISC specialized resources nested in profile | [isc/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/) | Existing repository paths; large nested pages not fully inspected in this inventory. |
| CAP-038 | Employment equity reports | [reports.html](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/reports.html) | Existing report directory; annual-report retrieval is not equivalent to integrated tables. |
| CAP-039 | Separate retained racialized executive network resource | [racialized-executives/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/racialized-executives/) | Retained address; excluded from GC Equity navigation. Not a distinct repository; no live functionality certification. |
| CAP-040 | Retained Filipino employee resource | [communities/filipino/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/filipino/) | Retained address, intentionally excluded from active navigation. |
| CAP-041 | Racialized employees in the federal public service | [racialized-racises/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/racialized-racises/) | Added 2026-11-30 (W-009, commit 9ad0e8e; directory and inventory b758489). TBS representation, subgroups, movements, pay and occupations to March 31, 2025; PSES 2022 and 2024 by racial group; PSC staffing survey, audit, applicants and promotion study; OAG 2023 Report 5; organization and branch tools. Federal-wide; distinct from the ISC page and CAP-039. |
| CAP-042 | Pride: 2SLGBTQIA+ employees in the federal public service | [pride-fierte/](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/pride-fierte/) | Added 2026-11-30 (W-009, commit 9ad0e8e; directory and inventory b758489). PSES 2022 and 2024 by sexual orientation and gender identity, PSC 2025 staffing survey tables, organization and branch tools. No workforce representation data is published for this group. |

## Demonstrated outstanding items

### W-001 — CAP-008,CAP-009,CAP-038

- **Priority:** high; **owner:** source-recovery session; **status at baseline:** in progress; verify latest branch before editing
- **Specific issue:** Complete 2014–15 to 2024–25 TBS annual report table series not yet established; women’s 2016–17 to 2024–25 extracts already exist.
- **Evidence:** `.github/workflows/fetch-ee-annual-reports.yml`, `women-femmes/index.html`, `reports.html`
- **Acceptance:** Reconcile exact report tables with existing extracts, integrate only new validated values into existing staffing/equity interfaces; compare both official languages and record suppression.
- **Avoid duplication:** Do not rebuild staffing or women’s tools.
- **Update 2026-11-30 (source-recovery session, PR #44):** the fetch workflow stored the 2021-22 to 2024-25 reports (English and French) in `data/tbs-ee-annual-reports/`. The 2024-25 report's tables 5-7 hold hires, promotions and separations for every group and Black employees, 2016-17 to 2024-25. The existing `FLOWS` series in `explorer.html` and the women's CSV match them exactly (216 values; English vs French 297 values, 0 differences). Between the 2022-23 and 2024-25 reports the publisher revised only Black employees' 2016-17 figures, and the site uses the later ones. No new values to integrate. **Remaining:** 2014-15 to 2020-21 reports are not linked from canada.ca or the archived index (blocked on their old addresses); 2013-14 tables cover a different population and are not joined. Test: `python3 scripts/verify-ee-annual-report-flows.py`; notes: `docs/ee-annual-report-flows-findings-2026-11-30.md`.

### W-002 — CAP-034

- **Release-gate candidate (2026-11-30):** enforce balanced bilingual fixture size, provenance fields, independent topic/intersectional coverage, disjoint controls and no per-language regression. Negative controls are separately scored for forbidden destinations. No ranking change or release approval; actual blind human fixture and browser warning validation remain outstanding. Downloaded semantic artifact identifies the single regression as the French FSWEP referral query.

- **Follow-up:** PR #48 merged at `712d014a2d71e1cf6eabdb6871fdb24a9534865c`. The existing optional meaning search scored 21/32 vs ordinary 12/32, ten improvements and one regression (Node CPU, previously inspected synthetic questions). All 964 stored vectors matched current non-guide documents. [Benchmark](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46417862579). PR #38 closed as superseded; rejected experiments retained. Independent validation remains open.

- **Priority:** high; **owner:** search/department session; **status at baseline:** PR #38, experiment not released
- **Specific issue:** Fresh synthetic questions: 12/32 baseline versus 13/32 experiment, one regression. No robust generalization.
- **Evidence:** `PR #38`, `scripts/probe-keyword-search.cjs`
- **Acceptance:** Independent frozen bilingual queries, negative controls, exact browser ranking, no regressions and established release gate.
- **Avoid duplication:** Do not replace or remove existing assistants.
- **Exact named navigation completed on main:** PR #47 merged at `39e62f29cbb8352efb907ced16bf344fffb40ab8`. [Exact replay](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46399381861) confirmed 581/630 → 630/630 known names, zero regressions on the 150 earlier free-text cases; all six pre-merge checks passed. Independent free-text validation remains open. PR #38 experiments are preserved for reference, not released.
- **Update 2026-11-30 (PR #47):** exact title and reviewed organization-alias navigation is a distinct deterministic defect. Frozen 630 label cases; preliminary replay 581/630 → 630/630; no changes across the prior 150 free-text queries. Ambiguous and excluded destinations are not overridden. General-purpose IDF and synonym ranking experiments remain unreleased. Fresh independent human-authored questions still required. See `docs/project-inventory/search-evaluation.md`.

### W-003 — CAP-002

- **Reconciliation candidate (2026-11-30):** downloaded full [prior audit artifact](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46417862607), exact overlaps: data/sections 112, links/sections 91, data/links 89. The only removed section and lost ID are `youth-public-service` on the existing Youth redirect. Four distinct original employer report anchors are lost (CSPS, CSIS, CSE, VAC); all four anchors exist in `reports.html`. Preserve those bilingual links in the generator and protect the reviewed Youth redirect from both generator and publication refresh. The ARAN recourse route is an exact redirect preserving language and hash (aran-raar/recourse/index.html); audit now reports both raw and canonicalized link differences, exact old/new embedded values and section texts. No generated page published. Candidate CI and substantive per-profile dispositions remain required.

- **Reconciliation evidence:** [aggregated audit](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46417862607) shows 101 catalogueCount, 97 CTA, 91 rawCatalogueCount, 32 publications and 30 sections embedded-key differences. 89 profiles lose two legacy ARAN recourse URLs; whether canonical replacements preserve meaning requires checking. Do not count those as 178 distinct profiles. No lost scripts. Full generator output is still not approved.

- **Priority:** high; **owner:** search/department session; **status at baseline:** PR #38; partial safeguards
- **Specific issue:** Isolated builder regenerates 244 registered HTML files and two shared assets; preservation of reviewed content unproven.
- **Evidence:** `PR #38`, `https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46374439399`, `scripts/build-department-pages.py`
- **Acceptance:** Compare generated content and data against all committed profiles, preserve existing features, source scopes, bilingual layout and navigation, rerun full browser and data tests.
- **Avoid duplication:** Never run stale builder on working pages.
- **Safety protection completed:** PR #46 merged at `ea8f1550a19a9487e4a4c95de950b0418654d3de`; [isolated audit](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46398726395) passed, lost scripts reduced from 233 profiles to 0. [Deployment passed](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46399121207). 244 files still differ, including 112 embedded-data changes, 91 lost-link profiles and 233 changed-section profiles. Reconciliation remains open; do not publish legacy output.
- **Update 2026-11-30 (W-003, PR #46):** guard and isolated audit passed on `097c773aa33341ceecee5344690e497888f0aec3`: 244 changed profile files, 112 changed embedded data records, 91 with lost links, 233 with lost scripts, 233 changed sections, 1 lost ID. Both candidate source/static checks passed despite these losses. Fix candidate's half-removed shared-shell marker, inherited DFO canonical/depth CSS, and rerun existing evidence-gap patch in scratch only. Full regeneration remains prohibited. Audit: https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46397976802. No live department content changed.

### W-004 — CAP-015,CAP-019

- **Priority:** high; **owner:** independent legal/statistical reviewers; PR #24 maintainer; **status at baseline:** open review
- **Specific issue:** Statistical interpretation and legal guidance require independent expert review; draft wording changes are not certification.
- **Evidence:** `PR #24`, `where-data-agree.html`, `recourse/index.html`
- **Acceptance:** Document reviewed legal authorities, methodology, uncertainties and corrections; preserve deadlines warning.
- **Avoid duplication:** Do not rebuild recourse or comparison portal.

### W-005 — CAP-033,CAP-035

- **Priority:** high; **owner:** source-recovery session; **status at baseline:** partially verified; current register controls
- **Specific issue:** Three register entries remain not fully verified in baseline register, despite later browser-snapshot cell checks; distinguish publisher bytes from saved-page evidence.
- **Evidence:** `data/source-register-status.json`, `docs/tbs-page-verification-findings-2026-11-30.md`
- **Acceptance:** Reconcile GC-0129, GC-0342, GC-0343 against available original and documented page evidence without overstating verification.
- **Avoid duplication:** Check current PRs and status register before source recovery.
- **Update 2026-11-30 (source-recovery session, PRs #40, #43):** GC-0342: 8,940 values on browser-saved Treasury Board pages equal the site's JSON. GC-0343: disability 2024 (944 cells) and Indigenous 2025 (792 cells) equal the original CSVs. GC-0129: an uploaded workbook holds the same 410,280 rows as the restored copy, but its provenance is unknown. Saved pages are not publisher bytes, so the register's "verified" flag was **not** changed. **Remaining:** publisher-byte verification for all three needs files obtained directly from the publisher. Notes: `docs/tbs-page-verification-findings-2026-11-30.md`, `docs/gc-0129-workbook-comparison-2026-11-30.md`.

- **Update 2026-11-30, publisher check (source-recovery session):**
  - **New check:** `.github/workflows/restored-publisher-copies.yml` runs `scripts/verify-restored-publisher-copies.py`, monthly and when its inputs change. It streams each of the 41 restored originals kept as per-organization partitions from open.canada.ca, then compares the SHA-256 and size with the restoration record and compares every row with the partitions.
  - **Runs 46451477760 and 46454219228:** all 41 match. Two cp1252 originals were first misread as UTF-8; after the fix they match too. Results are in `docs/project-inventory/restored-publisher-copies.json`.
  - **GC-0129 (items 61-64):** `cfppsc_snps09.csv` has the same SHA-256 and size as recorded, and the same 410,280 rows across 78 partitions. The register now lists the partitions as GC-0129's hosted copy, verified by `publisher-check-sha256-and-rows`. The uploaded workbook comparison is superseded.
  - **Remaining:** items 65-66 and 69 (documentation already in `docs/tbs-page-verification-findings-2026-11-30.md`; browser-saved pages are not publisher bytes); item 68 (NRC GC-0420: saved pages only).

### W-006 — CAP-036,CAP-003

- **Directory follow-up, PR #49:** corrected two retired listing entries, regeneration exclusions, punctuation/diacritic search, three dedicated French destinations and generated manifest link checking. See `docs/project-inventory/directory-correctness-2026-11-30.md`; CI pending.

- **Priority:** high; **owner:** search/department session; **status at baseline:** PR #38; six workflows previously passed
- **Specific issue:** Missing French disability-directory label and insufficient exact source identifiers corrected in PR #38; not production until merged.
- **Evidence:** `PR #38`, `https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46391047148`, `https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46391047289`
- **Acceptance:** Check current merge base, CI, merge verified scope, confirm live deployment; exclude experimental rankings.
- **Avoid duplication:** Do not redo these patches.
- **Completed:** PR #45 merged at `33b04ea37c8e10010dcafa701320f3eeeab8a4ed`; all six pre-merge tests passed; [Pages deployment succeeded](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46398512972).
- **Update 2026-11-30 (W-006):** isolated six previously tested production/test files from PR #38 head `c4a3230467f68bead7ed644961fa10924c9041b1` onto latest main `fb6389d42f60467e297f75e0ee659134a576de2d`. All six original file blob IDs were unchanged from the reviewed base. No experimental ranking, generator or source register changes included. Prior verification: six PR #38 checks passed; fresh CI on scoped branch required before merging. Branch: `fix/w006-verified-directory-and-source-rows`.

### W-007 — CAP-033

- **Priority:** medium; **owner:** source-recovery session; **status at baseline:** classification incomplete
- **Specific issue:** Heuristic register classifications have false negatives (hiring and staffing survey already used).
- **Evidence:** `docs/register-integration-blockers.md`, `data/source-register-status.json`
- **Acceptance:** For each candidate prove current interface and build dependencies before labeling unused; add only genuinely missing substantive analysis.
- **Avoid duplication:** Do not create duplicate charts or standalone sites.
- **Update 2026-11-30, second pass (source-recovery session):** all 50 leads checked by reading the code. The decisions are in `data/register-analysis-review-2026-11-30.json`, which `scripts/reconcile-source-register.py` now applies per entry. **18 are used:** PSES partitions read by folder; the 2018 staffing survey, the 2024 subset 1, population by department, executives by department and the Demographic Snapshot, each through another copy or transcribed figures. **32 are not used:** 22 are credited only because code links to the shared dataset page (including the 2025 staffing survey by Indigenous subgroup and by type of disability, GC-0166 and GC-0167); 4 are 2020 survey folders that share their names with 2024 folders; the rest are documentation, a French twin or an attribution error. Attribution errors found: GC-0268 and GC-0282 list the wrong hosted files (no French by-department file, no sex file); GC-0275 and GC-0276 each list both language files. **Remaining:** review the 143 entries in the other direction (flagged "not used" but read by the site). The report counts a file as used when an analysis page's catalogue lists it, which may overcount: 67 are staffing files listed in `data/psc/catalogue.json`. Then fix the four attribution errors.
- **Update 2026-11-30 (source-recovery session):** `scripts/report-data-usage.py` now writes `docs/project-inventory/data-usage.{md,json}`. It shows, file by file, whether a page or site script uses each data file, a build script reads it, it is only offered for download, or it is only held for checks, and compares this with the register. 142 entries flagged "not used in analysis" are in fact used or built from (false negatives). 50 flagged "used" have hosted copies no page or build script reads (leads only: the code the register names may read another copy). Two confirmed by reading the code: the 2023 staffing survey by equity group (GC-0122 to GC-0125) is only offered for download. The 2025 survey by Indigenous subgroup and by type of disability (GC-0166, GC-0167) is flagged "used", but `scripts/build-call-to-action-data.py` reads only the 2025 visible minority subgroup file. **Remaining:** check the 50 leads, then correct the register flags; decide with the owner of CAP-017/CAP-015 whether GC-0166/GC-0167 belong in an existing interface.

- **Update 2026-11-30, third pass (source-recovery session):**
  - **Attribution (items 72-75):** a dataset-level download had attached every file on the shared dataset page to each entry (up to 32). `scripts/reconcile-source-register.py` now keeps the files whose size equals the register's recorded size, then the entry's own language. Fixed GC-0267, 0268, 0275, 0276, 0280, 0282, 0084 and two 2025 survey entries.
  - **The 143 candidates (items 70-71, 76-77):** `scripts/report-data-usage.py` now counts only direct references by file name or path, from analysis pages, site scripts or analysis build scripts. Folder names, catalogue and download listings, audits and catalogue builders are separate, weaker tiers. Of the 143, 13 had direct evidence and all were confirmed by reading the code: the home dashboard's AR2 and staffing-dashboard files, the AR4 files behind `staffing.html`, the PSES 2024 level-2 branch extracts, and the FSWEP explorer. The other 130 matched only through a folder, a listing or a utility script; the register's "not used" was correct for them.
  - **Leads in the other direction:** 39 entries flagged "used" had no direct reader. 22 were confirmed unused: population tables and 2021 survey files credited through a source-note link to the dataset page, and French twins where only the English file is read. 17 were confirmed used.
  - **Corrections to the earlier passes:** GC-0084 and GC-0267 are not used; GC-0280 is used (it feeds the suppression-aligned table).
  - **Result:** 108 reviewed entries (45 used, 63 not used) in `data/register-analysis-review-2026-11-30.json`. "Used in analysis" is now 67 of 383. Unexplained disagreements between the register and the code: 0 in each direction.
  - **Remaining:** none for this item. Re-run `scripts/report-data-usage.py` after changes; any new disagreement is listed there.

### W-008 — all

- **Update 2026-11-30 (website implementation session):** PR #52 merged at `9ee1ac2ce6bf61d07ddee11027c05ad41d295156` after seven successful workflows. Follow-up candidate adds plural tracker source-link coverage, correct French zero-result count, French mobile tracker assertions localized footer navigation and four exact-name DFO/DND legacy aliases that retain query parameters and fragments. Validate candidate and live deployment before declaring complete. W-001, W-005 and W-007 remain with source-recovery session; this change does not touch source data or classifications.

- **Scoped implementation candidate (2026-11-30):** shared shell and workspace consolidate the main skip link, place it first in DOM order and provide direct skip links for the department picker and tracker filters. Add visible skip-target focus, descriptive tracker source names, live filter status and collapsed per-table action disclosures retaining all four functions. Browser regression assertions added; CI, live keyboard/phone/assistive-technology review and URL alias review remain outstanding. No department regeneration.

- **Regression correction:** CI found a French punctuation issue and accessible names excluding one of the two visible language labels. Preserve visible labels in the accessible name, use French nonbreaking spacing, and keep the first-Tab behavior from the parallel source session.

- **Priority:** high; **owner:** manual testers and website maintainers; **status at baseline:** manual review outstanding
- **Specific issue:** Automated browser and accessibility results do not establish usability with screen readers or full legal/data validity.
- **Evidence:** `.github/workflows/site-accessibility.yml`, `MAINTAINING.md`
- **Acceptance:** Record manual bilingual keyboard, screen reader, mobile and chart alternative checks, exact URLs and outcomes.
- **Avoid duplication:** Preserve automated checks.
- **Update 2026-11-30 (source-recovery session, PR #50):** `tests/keyboard-reflow-browser.cjs` drives 26 main pages in English and French. It tabs through every control, checks for a visible focus indicator, keyboard traps and a skip link near the start, checks reflow at 320 px and phone tap targets (WCAG 2.2 2.5.8 with its spacing exception), and checks the heading structure and that every chart has a text alternative. It now runs in CI as the `keyboard-reflow` job of `site-accessibility.yml`. Fixed: the skip link is now the first Tab stop on every page (shared shell); a survey table on the Indigenous community page made the page scroll sideways at 320 px; breadcrumb and recourse source links were smaller than 24 px and crowded together. Final run: 52 page-language runs, 9,802 controls reached by keyboard, 0 findings (`docs/project-inventory/keyboard-reflow-report.json`). **Remaining for a person:** a real screen reader (NVDA or JAWS on Windows, VoiceOver on Mac or iPhone), screen magnification, voice control and a usability check with disabled employees. These tests check what a screen reader depends on, not how it announces the pages.


## Open pull requests observed at baseline

- [#44: Verify the hires, promotions and separations series against Treasury Board's annual reports](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/pull/44) — open, head `8401dcf085c48c60720984de62355b7448bf5d17`, branch `ccr-f430c3c6-baixz6`.
- [#38: Review: reproducible synonym tests and read-only department consistency audit](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/pull/38) — draft, head `c4a3230467f68bead7ed644961fa10924c9041b1`, branch `review/search-and-department-audit-20261130`.
- [#24: Clarify recourse deadlines and statistical interpretation; audit NRC tables](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/pull/24) — open, head `94e3a4bd1876ba78c182f149add197715a3cf0ca`, branch `fix/recourse-methods-nrc-review-2026-11-29`.

Do not treat the queue as a complete list of possible improvements: only add a task after proving the specific deficiency. Do not remove existing capabilities based on this inventory.

### Staffing survey analytical integration (GC-0122–0125, GC-0166–0167)

- **Candidate 2026-11-30:** existing department staffing explorer offers original published response categories for six verified manifest cuts, lazily loaded from exact employer partitions (four 2023 broad-group cuts, two 2025 subgroup cuts). No inferred or aggregated figures, cross-period comparisons, new site or register change. Test exact headers, counts and identity of every partition; browser and bilingual validation pending.

## Reconciled 76-item handoff: existing-site batch (2026-11-30)

Scope claimed: W-008/CAP-036 confirmed contrast and direct branch-view defects; maintenance documentation and read-only reconciliation. Base: a582aa5f391754851da096e894cbac71f2a7e408. No production merge, new hubs, data acquisition, workflow edit, department regeneration, legal interpretation changes or chart removals. Other owners retain their work.

**Candidate fixes:** d760f56e (light-mode Tools and guides summary foreground; dark/contrast exclusions); 922ee379 and c6ce3141 (directory builder + bilingual branch-view entry), b2fea388 (generator order), d8908e3 (extend original directory test to both languages and anchor). Candidate documentation: 705be199 (AGENTS), 782a422f (design standard), 3eabf8f1 (README). Browser checks and deployment for this candidate are pending. Original assertions remain in place.

**Authenticated base checks:** [site validation](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46487750414) passed, [source catalogue](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46487750126) passed, [Pages](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46487736347) passed. [Browser smoke](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46487750022) failed in Where the data agree; [consolidated navigation](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46486904968) failed. Do not report candidate checks as passed based on main.

### Reconciled work-item record (30 dispositions, not 30 completed implementations)

| Plan item | Disposition and evidence |
| --- | --- |
| 1.1 | Partial: PR #52 merged 9ee1ac2c, #55 merged 5f8deda9; authenticated base runs above; specific rendered PR verification outstanding. |
| 1.2 | Existing follow-up branch fix/w008-footer-language-tracker-followup is 3 ahead and 91 behind main at inspection; plural source handling and localized footer code already present in main. Rebase/review zero count and aliases with owner; no duplicate patch or alias change here. |
| 1.3 | Direct directory entry patched, not the separately assigned redirect; redirect decision remains open. |
| 1.5 | Four legacy aliases present on follow-up branch only; no publication/redirect decision made. |
| 1.8 | Existing keyboard report states 52 page-language runs and 9,802 controls, zero findings; manual assistive-technology validation remains open. |
| 1.9 | Base rendered smoke failure confirmed through authenticated jobs; no fresh rendered run here. |
| 1.10 | Verified recourse/data/cases.json: 176 records and 176 unique IDs. Source types: 109 full decisions, 58 official summaries, 3 official dockets, 5 secondary summaries, 1 representative statement. 176 explained records is accurate; do not call all 176 decisions. The separate 165-decision count has not been reconciled. |
| 2.4 | Existing canonical sources.html#source-navigation retained; underlying index consolidation still owned by other session. |
| 3.2 | Drafted canonical dedicated-department rule in DESIGN-STANDARD; no redirects changed. |
| 3.3 | Receiving structure and no-placeholder rule confirmed in AGENTS and design standard; no competing hubs. |
| 3.4 | All five tools found in the generated directory and MAINTAINING: systemic-change/equity-impact-simulator/, decision-equity-check/, managers-equity-toolkit/, hr-process-toolkit/, invisible-work-project/. This closes the static existence check only. |
| 4.2 | W-003 unresolved: queue records 244 changed profiles, embedded-data/link/section differences; no builder run. |
| 4.3 | No isolated generation audit run or approved in this candidate. |
| 5.2 | Dedicated accessibility-inclusion/disability-data.html exists and is curated by generator; improve existing page rather than duplicate it. |
| 6.1 | Racialized and Pride routes not supplied by owner; no integration. |
| 8.4 | Read current gc-built-in-ai.js as text: site-local JSON fetches and optional public jsDelivr import of @huggingface/transformers@3.8.1 using Xenova/multilingual-e5-small via WASM. No paid API, key or subscription seen in this script. Third-party model/runtime download still depends on network availability; no whole-site or runtime certification. |
| 8.5 | No chart or table removed; builder-drift overlap is not analytical duplication. Pair-by-pair inventory remains open. |
| 8.6 | Do not release revised search without independent fixture, per-destination coverage, bilingual parity, zero regressions. Existing search release gate remains with owning session. |
| 8.7 | Scope of 20 unmapped scored questions per language needs decision; no fixture release or score claim. |
| 8.8 | PR #55 merge verified; do not rebuild six source cuts. Rendered placement still open. |
| 9.5 | Confirmed failing baseline contrast test; targeted CSS candidate committed; rerun original axe/browser test. |
| 10.3 | Authenticated base jobs verified above; candidate runs and manual checks remain pending. |
| 10.4 | PR #61 open; fallback work remains with its owner; not merged. |
| 10.5 | Fourteen-check acceptance gate drafted in AGENTS/design standard/README; whole-site verdict not complete. |
| C.1 | Reconciliation overlay drafted here rather than replacing queue history; W-007 remains disputed. |
| C.3 | Main queue reports GC-0129 publisher SHA/size and 410,280 rows across 78 partitions verified; prior unknown-provenance workbook comparison superseded per current main. Original audit not rerun here. |
| C.5 | Drafted priority order, test gate, coordination checklist and split-first policy in AGENTS/design standard/README and this queue. |
| C.6 | Four plan-listed branches still present without open PR: fix/w003-survey-panel-review, fix/w002-independent-fixture-preflight, fix/w003-reviewed-nrc-reconciliation, fix/w008-footer-language-tracker-followup. First three remain with their search/department owners; fourth existing-site follow-up. Do not delete merged branches. New hubs: owner location and canonical routes pending, not evidence of no work elsewhere. |
| C.8 | Current baseline a582aa5f391754851da096e894cbac71f2a7e408; open PRs #61, #51 and #24 at inspection. #49 merged b242f3a0; historical open-PR lists remain historical. |
| C.9 | After-work checklist drafted and applied to this record; actual candidate tests and merge remain outstanding. |

**W-007 caution:** The queue's third pass reports no unexplained direct-reference disagreements, 67/383 used, and 108 reviewed entries. The older handover uses a separate per-entry method. Do not treat the methods as interchangeable or mark W-007 resolved without owner confirmation.

### Proposed controlling delivery order

1. Navigation and accessibility defects
2. Redundant interfaces
3. Three-category structure
4. Departmental functional standard
5. Existing equity-group sites
6. Verified integration of the two authorized new group sites
7. Evidence, barrier identification and practical action
8. Tools, charts and assistants
9. Bilingual equivalence and accessibility
10. Full verification
11. Named-need data acquisition only

Fourteen separate outcomes: deployment; direct navigation; source-data accuracy; bilingual functionality; desktop/mobile layout; filtering/sorting; charts/tables; downloads/copy; assistants/fallback; keyboard; accessibility/contrast; missing/suppressed values; preservation of unique functions; reference-design consistency. Separate human screen-reader and independent legal/statistical review. Split handoff files into roughly 50 MB chunks with headers, row counts, SHA and byte-size manifest; never an unsplit file >256 MiB.

## Existing-site implementation batch 2 (2026-11-30)

Scope: W-008/CAP-009–014/016, evidence-to-action integration and bilingual UX. Continued on fix/reconciled-existing-site-defects-20261130. No production merge, source acquisition, new group website, legal analysis or department regeneration. This batch contains more than 30 targeted changes, not 30 completed top-level items in the 76-item plan.

| Work area | Implemented | Commit |
|---|---|---|
| Barrier comparison | Eight distinct measure-specific bilingual follow-up notes; canonical racism-prevention, recourse and organization links; all 16 table bodies retained | fd28add5 |
| Shared UI | Opt-in evidence-to-action styling, visible focus and forced-colors support; reuse same-target legacy skip links | b2b1a2f2, 3e53ff49 |
| Youth/student evidence | Recruitment, development and data-request follow-up; persist language choice | b07c69cb |
| Women | Four actionable routes covering experiences, staffing, accommodation and recourse; direct contents entry | bda808a9 |
| Accessibility | Three practical follow-up routes for commitments, HR processes and accommodation implementation | 9c6608f7 |
| Black employees | Four practical routes for workplace racism, career barriers, department evidence and individual recourse; persist language choice | 59beba66 |
| Accommodation | Direct bilingual Q86 comparison, actual accessibility destination in header/footer, canonical French recourse, persistent language choice; full bilingual Q86–88 labels and rounded response bases; localized table accessible name | feb6a328, ab4e5463, de4fe33c, 71e3b6c4, bad7114e |
| Regression coverage | Existing desktop/mobile browser test extended to check bilingual actions, same-target skip links, persistent language, correct French/English accommodation destinations and localized table labels | 516db9e2 |

Verification limits: source table bodies compared before/after; browser assertions written but not executed. No claim of WCAG conformance, production deployment, complete bilingual functional parity, full chart consolidation, or completed independent review. The other AI retains W-003, W-004, W-009 and its existing assignments. Before merging, run the existing browser and accessibility workflows on this candidate, review link destinations and preserve all original numerical results.

## Takeover and additional implementation, 2026-11-30

User asked this session to take over the other AI's assignments and continue with 50 further items. New hub routes are already in main at d3de6107a95a57e7862712b09540d2cebf437fd0, including the latest 2023/2025 Pride staffing analyses. No new competing hubs. Preserve the other session's data files and latest commits. Older candidate fix/reconciled-existing-site-defects-20261130 is superseded for review by this branch: carried forward previous unchanged paths; merged branch directory entry and retained both new hub rows; kept current main queue history rather than overwriting it.

### Implemented on this candidate

Shared group-hub code for both Pride and Racialized employees (commits cc768405, 0e29a902, 6dab483d, f8c95fdc). Each line below is one feature or safeguard applied to both actual destinations, not an assertion that all original plan items are closed. Existing data, case and legal interpretation rules remain intact. Baseline 2026-11-30 source verification reported by prior owner is historical; fresh browser results are pending.

| Targeted change | Pride | Racialized |
| --- | --- | --- |
| Use shared site language preference on first load | Candidate | Candidate |
| Persist language choice across GC Equity | Candidate | Candidate |
| Retain explicit English or French URL on toggle | Candidate | Candidate |
| Expose the global header language switch | Candidate | Candidate |
| Reuse the existing same-target skip link | Candidate | Candidate |
| Preserve the selected question when language changes | Candidate | Candidate |
| Preserve selected respondent group | Candidate | Candidate |
| Use language-independent topic keys | Candidate | Candidate |
| Translate visible topic labels without changing their keys | Candidate | Candidate |
| Prevent empty/duplicate option groups on repeated toggles | Candidate | Candidate |
| Recover from invalid stored select values | Candidate | Candidate |
| Normalize apostrophes and hyphens in search | Candidate | Candidate |
| Display an explicit zero-result message | Candidate | Candidate |
| Restore question/group display mode from URL | Candidate | Candidate |
| Restore exact survey question from URL | Candidate | Candidate |
| Restore respondent group from URL | Candidate | Candidate |
| Restore topic from URL | Candidate | Candidate |
| Restore organization profile by published organization ID | Candidate | Candidate |
| Restore branch department by published ID | Candidate | Candidate |
| Restore branch selection | Candidate | Candidate |
| Restore branch measure | Candidate | Candidate |
| Restore branch comparison mode | Candidate | Candidate |
| Ignore stale branch responses after a rapid department switch | Candidate | Candidate |
| Retain survey profile if optional staffing data fails | Candidate | Candidate |
| Add filtered survey CSV export | Candidate | Candidate |
| Add filtered organization CSV export | Candidate | Candidate |
| Add filtered branch CSV export | Candidate | Candidate |
| Add copyable survey view link | Candidate | Candidate |
| Add copyable organization view link | Candidate | Candidate |
| Add copyable branch view link | Candidate | Candidate |
| Protect exported text from spreadsheet formulas | Candidate | Candidate |
| Label unavailable published values without treating them as zero | Candidate | Candidate |
| Add next steps for workplace experience | Candidate | Candidate |
| Add next steps for staffing | Candidate | Candidate |
| Add next steps for accountability | Candidate | Candidate |
| Add workplace recourse link | Candidate | Candidate |
| Add privacy-safe data-request guidance | Candidate | Candidate |

Other commits: shared early preference (133b26d3, 3fc81549, 2356e97c); styling and generator source (502662bc, eeaf6eb2, ea3d3f1b); shared shell (cb4a6d42); directory restoration (f35758de, 0a486a54); evidence-to-action sections and regeneration support (d9eaa6e2, bd68464b, 91da57cf); women’s shared preference (ac9f9431); new browser assertions (16d30532, 56903076); reciprocal network tracker and Call to Action cross-links (5cac6f94, 3a9f028b, f7390fe9). Original 54 static table bodies in the two new hubs checked byte-for-byte unchanged; previous existing-site data-body checks preserved.

### Acceptance and remaining work

- 6.1: already implemented by prior owner in main, both hub routes integrated; new candidate extends shared reliability and practical actions. 5.5: additional action links, no changes to original figures. 2.6: reciprocal cross-links implemented, without merging distinct pages. 9.1: language controls and preference improved for both hubs and women; site-wide equivalence not established. 7.7: earlier accommodation full question labels included, site-wide label audit not closed. 1.3: directory branch link restored; external legacy redirect requires separate URL disposition.
- Candidate test assertions cover source-backed fixtures, two widths, both languages, filtered export, reloading selected views, optional data failure, branch race, no duplicate option groups and new action links. No candidate test pass claimed until authenticated Actions results are obtained.
- W-003 department generator still unsafe for wholesale regeneration; independent W-004 legal and statistical review, independent search fixture review, human screen-reader testing, unresolved scope/URL decisions and unsent publisher correspondence remain separate.
- Source register and data checksum files untouched. No new paid service, no visitor tracking, no new datasets and no removal of original charts or tools. Do not merge without review and verified CI.

## Fourth implementation batch: validation repair and canonical directory search (2026-11-30)

PR [#64](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/pull/64) stays the single implementation candidate. The 50 additional targeted navigation corrections are 47 newly searchable, normalized alternate/legacy employer names from the existing department registry, the two new group-hub category corrections (Pride and Racialized), and the French recourse directory destination. They are not 50 independent top-level plan items. The other five group-hub category records are also normalized to the same schema. No new department profiles or competing directories.

- CI failure on original candidate 35e7ec2: site validation and smoke blocked by two stale women-femmes asset checksums (run 46532396725); keyboard findings: women skip link in both languages, four crowded Indigenous tab buttons, French directory horizontal overflow at 320px (run 46532396806); axe reported no rule violations or load errors across 298 pages in two modes but flagged French racialized hub overflow. These findings must not be marked closed until new browser results pass.
- Merge commit 6477c5547f53c6bb2dc394c70c270a5a457ecaac includes main ac466d07e41b347ea0fbe78e40c44b923d667573 as a parent. Preserved the new Pride intersection CSVs and their source/verification scripts, and the new main source catalogue and checksums. Added only the previous evidence-to-action blocks to the current hub HTML; all original main table bodies verified unchanged. Corrected the two exact asset hashes reported by authenticated CI, without touching other manifest rows. Site validation 46544362280 and navigation 46544362278 passed on that merge.
- ee74ea7b, ef4ec6a4, 49d8a7b6: one first keyboard skip link; retain focus and explicit English/French URL; scoped phone reflow fixes for group-hub controls and directory; larger Indigenous tab targets. Re-test the actual browser findings.
- b11c8922, f17c5f88: directory generator and committed 309-route index now attach 47 additional searchable names to 32 canonical organization profiles; all seven group hubs categorized together. Names are derived from the existing registry and recorded redirect mappings, not invented abbreviations. No redirect or public address removed.
- 3c677555, 28669317: directory searches aliases, explains alternate-name matches, retains valid French recourse route, remembers language, supports reset and restores search/category from the URL. Search is still client-side and no new service is used.
- be2c9808, 59366bfa: browser regression tests for every new alias in English and French, correct group categorization, filter restoration/reset and French recourse destination. Final candidate test results pending. Earlier branch work and new intersection evidence preserved.
- Independent legal/statistical review, W-003 regeneration safety, actual screen-reader testing and remaining top-level plan items remain open. No deployment claim. Do not merge while any required tests fail or remain unverified.
