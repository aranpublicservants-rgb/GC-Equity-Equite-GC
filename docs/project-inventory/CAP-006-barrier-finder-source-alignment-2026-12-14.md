# CAP-006 / CAP-008 — Barrier Finder source alignment (2026-12-14 ET)

Base e1001cd7f5474a623e747e8b0a598857cf61ace8. Implementation 71fb5c3a56d856448097b3a244a791f534c28a4a, test f8ef20c8860e0cd97b4351559c6e12343e97f448, site validation c2984908b4991703f9b92028fc0097d87324bc3b, bilingual export note 7cc89947de6e4e89fab2758867ef46e88e37b703.

The existing Barrier Finder (#1169) used canonical organization names as direct lookup keys into the 2025 women's departmental source. Three organization rows were wrongly marked absent; the source uses different exact publisher labels. The fix uses the year-specific published label already stored in the departmental extract, with matching published populations across available group rows required. No fuzzy match, aggregation or historical backfill.

| Organization (existing scope) | 2025 population | Women's representation (%) | Availability (%) | Calculated gap (points) |
| --- | ---: | ---: | ---: | ---: |
| RCMP public service employees | 10822 | 69.8 | 64.2 | 5.6 |
| Western Economic Diversification, including PacifiCan and PrairiesCan | 476 | 60.7 | 49.2 | 11.5 |
| Office of the Secretary to the Governor General | 140 | 62.9 | 54.7 | 8.2 |
| Core public administration total | 266935 | 56.8 | 54.9 | 1.9 |

Source files: data/tbs-departmental-representation-2017-2025.json (published label and denominator), data/tbs-women-departmental-2025.json (published count, representation and availability). All 72 records, including total, match one-to-one by exact name or publisher label and population. Black availability remains unavailable. Women's earlier years remain unavailable in this view.

Export corrections: use the same total row model for display and download; retain unfiltered public-service total alongside filtered organization rows; export finite numeric gaps without leading apostrophes while preserving formula-injection protection on strings. Bilingual note explains total.

Verification: evaluated the candidate JavaScript with real hosted extracts and a stub document in both languages, confirming 72 matching records, one filtered RCMP row plus total, women's total count 151528, total gap 1.9, numeric -3 and escaped formula text. Added a Node regression invoked by check-site.py, including a population mismatch rejection and earlier-year boundary. Source files unchanged. Full repository checks and rendered browser behavior not independently executed in this environment; exact-candidate CI and deployment are required. No visual redesign.
