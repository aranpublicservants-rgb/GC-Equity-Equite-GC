# W-003: departmental survey panel reconciliation

Reviewed the full audit artifact from PR #58, run 46449708855, baseline as recorded in that artifact. All 534 changed survey sections (89 profiles × 3 topics × 2 languages) have exactly identical normalized text beginning at the published table column headings through the end of the section. This includes published figures, suppression labels, later historical comparison text, caveats and controls. It is a text comparison, not separate original-cell or link validation.

Do not classify all chart changes as wording-only: in the Accessibility Standards Canada harassment panel, the candidate changes the chart selection from Q58/Q65/Q24/Q42 to Q58/Q65/Q70 (Q63 suppressed). The underlying table still includes all seven measures. Existing runtime rendering and static fallback can differ. Keep all original tables and review chart-selection changes before approving regeneration; do not treat the added/removed chart measures as changed source values.

The updated isolated audit records this distinction for every affected profile and both languages. No generated profiles are published, no source values or source classifications are changed. Current source-register changes may alter subsequent audit counts; use the new artifact, not these historic counts, for the next reconciliation.
