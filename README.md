# GC Equity / Équité-GC

Before changing this site, read the [GC Equity site standard](docs/DESIGN-STANDARD.md) and complete the review in the change request. This applies to human contributors, AI assistants and automation.

Avant de modifier ce site, lisez la [norme du site Équité-GC](docs/DESIGN-STANDARD.md) et remplissez la liste de vérification de la demande de modification. Elle s'applique aux personnes qui contribuent au site, aux assistants d'IA et aux outils automatisés.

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
