# G16 statistical regression coverage
Original source: the G16 reusable statistical test cases sheet linked in fixtures/g16-base-cases.json. All 22 specifications are preserved verbatim. TC-23 through TC-30 belong to the separately coordinated supplemental assignment. Do not use this file as a claim that any hold was lifted.

| Case | Executable coverage in this candidate | Remaining |
| --- | --- | --- |
| 01, 03, 05 | Real pinned branch rows through production homepage helper in EN/FR; existing widget and branch-equity browser tests | Live deployment check |
| 02 | Original workbook CSV, exact 72/72/0 fixture | Display and export verification |
| 04 | Existing all-row source gate and EN/FR branch widget browser tests | Additional downstream charts/rankings, live verification |
| 07, 21 | Exact CBSA CSV blank 2025-26 and published 2024-25; no inferred zeros | Rendered FTE table and browser download, other departments |
| 12 | Existing EN/FR 390px and 1280px branch state browser coverage | Live verification |
| 06, 08-11, 13-20, 22 | Specification only, not executed by this workflow | Targeted automated assertions and live checks |

No production reader, source values, source hold, catalogue, search code, or generated checksum change. A queued workflow is not a pass. Revisions to official source editions require an explicit fixture update with provenance rather than weakening assertions. CI is candidate verification only, never live certification.
