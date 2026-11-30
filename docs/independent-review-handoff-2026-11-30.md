# Independent review handoff — 2026-11-30

Development notes only. No claim of legal approval, statistical sign-off or completed archive acquisition.

## NRC GC-0420
The official [Open Government catalogue](https://open.canada.ca/data/en/info/8d99a66c-8dad-41b8-9b0b-49dbc50c7e6b) lists the five annual reports in both languages. The exact URLs are already in data/source-register-overrides-2026-11-27.json. The official 2024–2025 English report is readable via indexed web content, but extracted text is not an original HTML snapshot. Keep the existing 0/10 verified snapshot status until original files have been obtained and checked. Do not substitute departmental results reports for employment equity reports. Use an ordinary publisher-accessible browser or request original files from the publisher; no automated security-check circumvention. Record final URL, retrieval date, language, HTTP status, byte size and SHA-256; reject challenge/error pages and check year, report title and content. Preserve original bytes.

## Where the data agree — preliminary wording review
These are review questions, not verified errors in the calculation engine. See where-data-agree.js renderMethod() and scripts/build-where-data-agree.py.
- Adjusting for organization size does not guarantee fair comparisons or remove all confounding. Replace that assurance with a bounded description of the adjustment and its limitations, subject to checking the calculation.
- The wording about a finding happening by chance less than one time in twenty can be read as a probability that the finding is due to chance. Review against the actual test and its assumptions; distinguish p-values from probabilities that a hypothesis is true. Explain adjusted q-values and the correction family separately.
- Confirm whether the "planned" tests were specified before examining data, and document when and how the hypotheses were fixed.
- Confirm thresholds describe absolute correlation magnitude, including negative correlations; they are descriptive conventions, not universal standards.
- The claim that 2018 results are lower because of a different scale needs evidence; non-comparability by itself does not establish why values differ.
- Verify the gap-change calculation against respondent counts, rounding, uncertainty, survey weighting, overlapping samples and response/nonresponse limitations. A threshold rule is not proof of equivalence.
- Verify matched organizational reporting boundaries, missingness, suppression thresholds by source and denominator compatibility. Keep association separate from individual experience and causation.
- Statistical reviewer should reproduce source joins and results and record the reviewed commit, methods, exceptions, and any corrections.

## Legal and recourse
Review current governing instruments, employee/employer scope, applicable route and deadline, exceptions and triggering event, procedural status, primary decision links, distinction between allegations and findings, remedies and limitations, and English/French equivalence. A qualified legal reviewer must confirm applicability and accuracy. No legal approval is implied by this checklist.

## Department builder
Treat committed department pages as the current baseline. Do not regenerate them blindly. Compare generator output in a separate branch or temporary directory against the baseline, identify intentional page-specific content, reconcile generator inputs and templates, review diff and verify both languages, sources, suppression and navigation before merging. Coordinate ownership of files with the session already updating department pages.

## Search evaluation
A newly authored 32-query bilingual illustrative set is in scripts/keyword-search-illustrative-2026-11-30.json. It is not real search traffic or a statistically representative sample. Run node scripts/probe-keyword-search.cjs --illustrative (add -v for misses). Review relevance labels before scoring. Preserve the earlier pre-registered shipping bar; use a fresh independently authored set after tuning. Obtain voluntary, anonymized real user questions without storing personal case details; do not install tracking to collect them. No synonym or ranking change has been made in this handoff.
