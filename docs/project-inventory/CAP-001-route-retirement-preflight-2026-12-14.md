# CAP-001 / CAP-034 — batch route-retirement preflight

Base: e1001cd7f5474a623e747e8b0a598857cf61ace8. Implements a read-only audit to support the December 14 owner direction to retire verified empty and entirely redundant pages after moving unique content and repointing internal links. Complements, does not replace, check-public-addresses.py, the directory generator, audit-publishing.py and the browser outline audit. No deletion or navigation changes in this PR. Coordinate with #1173, #1186 and #1187.

## Usage

- Proposed removal: python3 scripts/audit-route-retirement.py --route youth/ --route evidence-review.html
- Candidate PR: python3 scripts/audit-route-retirement.py --base <base-commit>
- Optional strict local gate: append --strict to fail on visitor reference candidates or scan errors.
- Unit tests: python3 tests/test-audit-route-retirement.py

The report distinguishes visitor and maintenance reference candidates. It scans tracked HTML, JavaScript literals, ten named JSON registries, the sitemap, and relevant script/test/workflow literals, skipping historical documents and the retired page itself. Normalizes site-relative, page-relative and same-deployment absolute URLs, preserving route identity while ignoring query/fragment for matching. It reports exact file, line or JSON pointer, and original reference. External sites and dynamically constructed URLs require separate checks. No automatic deletion, rewriting, source joining or proof of functional parity.

The advisory pull-request workflow runs the tests and produces a report artifact when HTML changes. It does not replace existing required validation or silently alter protected checks. Any remaining candidate must be reviewed, real active references repointed, and all generated registries and relevant tests reconciled before retirement. Existing visual, source, accessibility and bilingual gates remain mandatory.

## Verification

Local synthetic test suite: three tests passed (URL normalization and scope; visitor/maintenance references; deleted route detection using a temporary Git repository). Exact locally tested Git blob IDs: script a628d07303c5edd85e297785dd10439417ad9b11, test b66861f19fecac308fad20340236a171c1fe0d09; both verified against GitHub blob creation. No whole-site checkout or rendered test was available here; full workflow and integration verification pending. No site deployment claimed.
