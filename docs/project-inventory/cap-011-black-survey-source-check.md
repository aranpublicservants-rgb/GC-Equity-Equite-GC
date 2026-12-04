# CAP-011: Black employee survey source check

December 4, 2026. The Black employee page already has rendered representation, career, pay and survey sections. The static fallback exposed only representation. This change adds two verified 2024 workplace measures to the fallback and identifies the sources for the rendered comparison next to the table.

The Treasury Board employment equity derived variable CSV (2024, Public Service aggregate, EEDV_19 = 1) gives 51% positive for Q24 and 15% yes for Q65. Subset 1 (2024, Public Service aggregate, no demographic filter) gives 72% positive and 9% yes respectively. The survey workbook's Black_Noir sheet is a different publication, with an all-other-respondents comparator; it must not be used to verify the CSV-based table. The copy in the repository matched the publisher's workbook byte for byte.

The static site scan at d15105a identified 295 visitor pages, including 236 profiles for organization-level review. This is a list of pages to verify, not confirmation that their data is complete or accessible. Keep per-department survey rows, the existing representation and career sections, and both survey editions on the Black page. The page's 2022 series, employer-level figures and other groups still require separate source review.
