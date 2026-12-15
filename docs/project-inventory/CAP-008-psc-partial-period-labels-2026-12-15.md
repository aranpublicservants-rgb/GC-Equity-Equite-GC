# CAP-008: label existing partial-year staffing figures

The staffing evidence view now labels the existing 2026 to 2027 GC-0235 inflow rows as partial through Q1. The home department mobility card makes the same distinction for its partial 2026 to 2027 rows. Both retain the selected source, existing figures and filter. A partial inflow export identifies the reporting period for the affected rows; completed fiscal years retain their existing labels and download layout.

The exact authoring files passed preview on signed main 666e7382c95f7cd5ab68d9017f2edd8aa467fb6b. Signed release base f0b8716ed4f78c5cdaaf2edcc03b2955e2c7dab7 has the same two original renderer blobs. The current checksum was generated on that base. Exact current-shell local browser checks passed in English and Canadian French on phone and desktop for both views, including a 2026 to 2027 versus 2025 to 2026 filter change, separate unchanged rows in the mixed export, and exact source counts. The only changed data manifest entry is the shared staffing renderer checksum, regenerated with the repository builder. No original data, Q2 observation or rate calculation is changed.

Keep this correction separate from the draft ads and accommodation changes in PR #1035 and from the new Q2 reader. Fresh exact-base CI, independent review, deployment and live tests are required. This note records preview results only.
