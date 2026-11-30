# W-002 / W-003 follow-up, November 30, 2026

Baseline: 39e62f29cbb8352efb907ced16bf344fffb40ab8.

PR #47 exact named navigation: 630/630 labels, previously 581/630, no regressions on 150 free-text questions; all six pre-merge workflows passed. PR #45 and #46 previously deployed. PR #38 is superseded by scoped releases; its rejected experiment notes and reproducible offline probes are retained here without publishing their ranking changes.

The builder preservation report now aggregates affected profiles per section, embedded-data key and lost target/ID/script/control. Use the result to identify common patch families; never apply the legacy output automatically. The read-only semantic benchmark measures the existing optional search path, not a proposed new site or assistant. It may require the existing model download. Test results must be recorded separately from implementation.
