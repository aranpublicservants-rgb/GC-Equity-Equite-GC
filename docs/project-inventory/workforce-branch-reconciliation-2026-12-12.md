# Existing workforce and branch evidence tools — December 12, 2026

Reconciliation of #931 and #925 against main `3a3ac343bf99b80be4ac12269bb5a84c14bce492`. See original PRs for implementation and source verification. No new numerical data. Four original code/test/redirect blobs copied exactly; the only intersecting path with intervening main is the checksum manifest. Both original checksum changes are single-line replacements; the current manifest contains both exact prior hashes. Preserve every other current manifest line, including recent automation changes.

- Existing organizations workforce comparison: retain employment type default; add published work location selection, source-specific missing values and filtered/full exports. Original candidate includes a browser regression test. Actual exact-candidate checks and deployment pending.
- Existing branch comparison: preserve legacy links and filters, prevent invalid Q65 respondent denominators from being accepted as numerical comparisons. No reconstruction of suppressed cells. Exact-candidate source, browser and route checks pending.
- Retain original PRs until replacement coverage and release verification are confirmed. No new layout or changes to source figures. No claim of live functionality. Reconcile with any further generated checksum updates before merge.
