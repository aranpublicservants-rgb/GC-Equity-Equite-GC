# W-008 / CAP-002 — departmental bilingual evidence parity regression gate

2026-12-12. Base: `40b8df3c136c8effa9192eb616628e2c313809ca`.

The existing site-wide axe-core workflow already runs bilingual accessibility checks and keyboard tests; this change does not duplicate or weaken those gates. It adds a static structural check for canonical registered departmental profiles with paired `lang-en` and `lang-fr` wrappers.

- Inventory every registered HTML profile and report unsupported layouts, redirects, missing files, counts and existing differences. Compare changed profiles against the PR's exact base commit.
- Fail on newly worsened imbalance of section, table, caption and row counts, on loss of a previously paired language wrapper, and on one-sided loss of stable paired anchors. Use prior section order only where both outlines had equal length; this is a structural heuristic, not a verified semantic translation map.
- Existing differences are reported, not silently corrected or treated as compliance. Equal counts do not prove the same data values, accurate translations, working links or JavaScript-rendered parity. Neither separate-language-file layouts nor dynamic data are guaranteed by this check; follow with rendered and source-level audits.
- Code: `a4b17c977ebdb3e446a7ccc444e9c18482f1a57a`; fixtures: `5b3fed3059ba54dc312f25efa4bd80c0b3cc72b9`; CI workflow: `910671d36630f1c8313d3118ed8813dbd43e902d`.
- Preliminary verification: actual registry contains 247 entries; all pass the relative-path validation. Six synthetic pure comparison-logic cases passed. Full HTML parser fixtures, full CI inventory, independent review and required status configuration pending. No user-facing page or source value changed.
