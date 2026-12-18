# W-008 / CAP-002: departmental bilingual evidence parity regression gate

2026-12-16. Current-main base: `524b6b9fb5f83f7e9e6bd53e60b91e2bad3c1744`.

This is the eligible static safeguard extracted from PR #956. It does not change Site Assistant search or routing, the page-search builder, generated search records, semantic vectors, visitor pages, data values, routes, downloads or visual layout. The ISC/CRA department-section discovery pilot in PR #956 remains held under the Q6 Decision 9 search freeze until that gate is formally reconciled or the exact isolated update is explicitly approved.

The existing site-wide axe-core workflow already runs bilingual accessibility checks and keyboard tests; this change does not duplicate or weaken those gates. It adds a static structural check for canonical registered departmental profiles with paired `lang-en` and `lang-fr` wrappers.

- Inventory every registered HTML profile and report unsupported layouts, redirects, missing files, counts and existing differences. Compare changed profiles against the pull request's exact base commit.
- Fail on newly worsened imbalance of section, table, caption and row counts, on loss of a previously paired language wrapper, and on one-sided loss of stable paired anchors. Use prior section order only where both outlines had equal length; this is a structural heuristic, not a verified semantic translation map.
- Existing differences are reported, not silently corrected or treated as compliance. Equal counts do not prove the same data values, accurate translations, working links or JavaScript-rendered parity. Neither separate-language-file layouts nor dynamic data are guaranteed by this check; follow with rendered and source-level audits.
- The checker, fixtures and workflow are carried forward byte-for-byte from PR #956 head `14549e4db02a751946adcc3f9131223bfd514eda`. Original implementation records remain in that pull request. Fresh exact-head CI on current main is required because PR #956 is 196 commits behind this base and its old checks do not prove current-main safety.
- At this base the department registry contains 245 organizations and 245 unique HTML profile paths. The workflow inventory, not this note, is the evidence for paired, unsupported, missing, redirect and existing-imbalance counts.
