# CAP-034 — source register freshness diagnostics

Base 19b9a815509bfbe0e496389d1ab464a1df776757. In #1173 both site-validation and smoke failed on the same stale source-register output (runs 49464072772 and 49464072704). The existing gate reported no affected row IDs or fields.

Add a read-only bounded diagnostic for the existing exact-output comparison. It reports changed source IDs and fields, additions/removals, top-level metadata differences, reordered rows and formatting-only mismatches. It distinguishes missing values from nulls and compares full lists before summarizing them. It does not alter how sources are matched, the generated document, the status of any source, or the existing failure exit. Test cases cover the departmental-count change, metadata, missing/null, additions/removals, same-length lists, bounded reports, invalid structures and row order. No source or visitor page changes. Exact-candidate CI required; no local full repository execution or live deployment claimed.

This is shared maintenance infrastructure, not a correction of the actual stale #1173 register. That branch must still regenerate, inspect and verify its real output.
