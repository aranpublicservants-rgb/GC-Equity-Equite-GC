# GC Equity / Équité-GC

**Website / Site Web:** https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/

An independent, bilingual resource created by the Anti-Racism Ambassadors Network (ARAN) using previously collected, published Government of Canada datasets. It is **not** an official Government of Canada website.

Ressource bilingue indépendante du Réseau des ambassadeurs de l'antiracisme (RAAR), fondée sur des jeux de données publiés déjà recueillis. **Il ne s'agit pas d'un site officiel du gouvernement du Canada.**

## Three data areas / Trois domaines de données

**Departments and agencies / Ministères et organismes:** Select one organization, then view only its published representation, surveys, staffing, branch results, 2026 executive workforce, departmental plans and Call to Action results. The source viewer loads only that employer's compressed records.

**Equity groups / Groupes visés par l’équité:** Dedicated group evidence and intersectional data, with links to existing group hubs and the public-service comparison controls.

**Equity across the public service / Équité dans l'ensemble de la fonction publique:** Published public-service-wide equity histories and group comparisons, 38 existing PSC source CSVs without an employer column, 26 previously incorporated women/intersectional CSVs, nine Treasury Board/derived source files, and the original whole-service results from the recovered archived collections.

Original tables support search, 18-row previews and full filtered CSV exports. Source denominators and reporting populations remain distinct. Missing and suppressed figures are never inferred.

## Exact original source restoration

The source register was recovered from the prior GC Equity Google Drive collection and its own publication metadata. **All 69 complete original source files are now represented**, covering **10,200,710 original source records**. Large survey files were divided losslessly into **2,927 employer partitions**, and every published source file retains its original SHA-256, byte count and source URL. The 2023 and 2025 staffing-survey breakdowns and 2026 executive-population series are available within the primary data areas. Employer-only SSC and CSIS datasets are displayed only under those employers.

Source originals are tracked in `assets/restored-datasets.json`, `assets/organization-source-scopes.json` and `scripts/archived-source-registry.json`. `scripts/audit-publishing.py` and the GitHub Actions browser tests check presence, organization isolation and data integrity.

The earlier full PSES assembly, with historical 2019/2020/2022/2024 data and competing same-key records, is a distinct unresolved historical survey restoration. It is not declared reconciled. Suppressed values, differing methods and source conflicts must remain clearly distinguished.

**Maintenance documentation:** [MAINTAINING.md](MAINTAINING.md) and [QUALITY-REVIEW-2026-11.md](QUALITY-REVIEW-2026-11.md). These are not linked from the public website.

## Maintenance direction (proposed for review)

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

Record a separate outcome and evidence for each of these 14 checks: deployment; navigation and direct links; source-data accuracy; English/French functional parity; desktop/mobile layout; filter/sort behavior; charts and tables; downloads and copying; assistants and failure paths; keyboard operation; accessibility and contrast; missing/suppressed data; preserved functionality; reference-design consistency. A static pass is not a rendered pass. Screen-reader and independent legal/statistical reviews must remain distinct.

For large handoffs, split into approximately 50 MB chunks with headers, reconciled row counts and a manifest of checksums and byte sizes. Never hand off an unsplit file above 256 MiB.

Record unmerged branches even when they have no PR, including owner, scope and current status. The two new equity-group sites remain assigned to the other development session; record its branch/repository, verified bilingual canonical route and status date before integration. See [the shared work queue](docs/project-inventory/work-queue.md) for current status.
