# W-DATA-REUSE-ALL: source-by-source integration queue

Baseline commit: `83fb5fcfa39ea8c5fe29d6671caa0c6f27bbb3a7` (before PR #1036). Derived from data/source-page-coverage.json and data/source-register-status.json. This is a triage snapshot, not proof of live display or a claim that the source list is exhaustive beyond the register.

All 382 eligible register records are listed in [dataset-reuse-queue-2026-12-13.csv](dataset-reuse-queue-2026-12-13.csv). 156 excluded register records remain excluded. The coverage register records 235 with at least one analytical route (including dedicated code-level readers), 140 with no analytical route, and 7 held or excluded within the eligible set. Of the 235, 35 have one recorded integrated route and 200 have multiple. Routes may include bilingual variants, and existing code-based detection can miss or overstate integration. Review live behavior separately.

## Priority groups

| Priority | Records | Action |
|---|---:|---|
| P1 | 127 | Reconcile or implement a missing analytical placement |
| P2 | 31 | Assess additional meaningful analytical destination |
| P3 | 193 | Verify all relevant placements, not just the count |
| M | 24 | Verify documentation or response-profile purpose before treating as analytical |
| H | 7 | Respect recorded holds |

Candidate readers are heuristic review leads, not approved or verified placements. Inspect source rows and actual reader scope before integration. Department-specific sources stay in their correct employer population; compare across employers only if defensible. A French copy, a catalogue entry, a citation, or an alternate source extract does not constitute an independent analytical use. Preserve source IDs, published denominators, original CSV downloads, suppression and reporting dates. No spending, national general-population data, or imputed suppression. Existing analysis paths indicate where to inspect rather than automatically count another placement.

## Family totals by priority

| Family | P1 | P2 | P3 | M | H |
|---|---:|---:|---:|---:|---:|
| PSES | 47 | 3 | 14 | 10 | 0 |
| PSC-surveys | 18 | 0 | 61 | 12 | 0 |
| PSC-staffing | 49 | 15 | 74 | 1 | 0 |
| TBS-EE-reports | 12 | 3 | 9 | 0 | 2 |
| InfoBase | 0 | 0 | 13 | 0 | 2 |
| departmental-EE | 0 | 10 | 13 | 1 | 3 |
| pay-equity | 0 | 0 | 2 | 0 | 0 |
| harassment-violence | 0 | 0 | 1 | 0 | 0 |
| accessibility | 1 | 0 | 2 | 0 | 0 |
| PBO | 0 | 0 | 2 | 0 | 0 |
| CHRC | 0 | 0 | 2 | 0 | 0 |

Reconcile against open PRs #986, #989, #990, #991, #897, #1029 and #1036 before assigning additional implementations. Recompute from current main after merges; do not count queued work as published. No raw dataset changes in this queue.
