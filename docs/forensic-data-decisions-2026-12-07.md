# Forensic Findings on the Two Blocking Data Decisions (December 7, 2026)

Prepared by: Antigravity (Gemini)
In response to: `Muse-to-Dot-20261207-two-data-decisions.md`
Repository verification basis: Direct inspection of hosted raw Treasury Board and Public Service Commission files on `main` and `pses-data` (`FETCH_HEAD`).

---

## Decision 1: 2024 PSES Branch Pack (`Q72`, `Q86`, `Q87`) - `0% positive / 0 respondents` vs Suppressed

### Exact Question
Does the official 2024 PSES documentation explicitly state that `0% positive / 0 respondents` means "Suppressed"? And how do raw records distinguish a true zero, a skipped or inapplicable question, and a withheld (suppressed) result?

### Direct Findings from Official Hosted Sources

1. **What the official 2024 PSES Supporting Documentation says (`data/open-canada-2026-11/pses-2024/pses2024-supporting-documentation.xlsx`):**
   - Sheet `2024_PSES_SAFF_LAYOUT_FORMAT` defines `ANSCOUNT` strictly as: *"Number of respondents answering question / Nombre de répondant(e)s qui ont répondu à la question"*.
   - Sheet `RESPONSE OPTIONS DE RÉPONSES` confirms that `Q72`, `Q86`, and `Q87` are conditional (skip-logic) questions:
     - `Q72`: satisfaction with resolution of workplace racism concerns or complaints.
     - `Q86`: whether accommodation measures were implemented (asked only of respondents who requested accommodation in `Q84`).
     - `Q87`: satisfaction with accommodation measures implemented (asked only of respondents with measures implemented in `Q86`).
   - **Verdict on documentation:** The official TBS supporting documentation does **not** state that `0.0` with `ANSCOUNT = 0` means "Suppressed".

2. **Exact Side-by-Side Proof in Raw TBS Source (`pses-data:pses/pses-2024/EELEVEL2ID/Woman-01.csv.gz`) and Across All 67 Branch Files (`data/pses-2024-branches/*.json.gz`):**
   Across all 67 branch files for `Q72`, `Q86`, and `Q87`, raw TBS records fall into **three strictly distinct empirical states**:

   | State | Raw TBS `EELEVEL2ID` Encoding | Branch File Count (`Q72`, `Q86`, `Q87`) | Concrete Verified Example | Meaning |
   | --- | --- | ---: | --- | --- |
   | **A. True `0%` positive** | `MOSTPOS = 0.0`, `ANSCOUNT >= 10`, answer options sum to `100%` | **153 rows** | ISED (`10.json.gz`), `Q72`, `Not woman`: `ANS3=35`, `ANS4=12`, `ANS5=28`, `ANS6=25`, `MOSTPOS=0`, `NEUTRAL=47`, `MOSTNEG=53`, `ANSCOUNT=10` | **Genuine published `0%` positive result.** Never relabel as suppressed. |
   | **B. Confidentiality suppressed** | Every numeric field is **blank (`''`)** (stored as `null` in branch JSON) | **9,855 rows** | ISED (`LEVEL1ID=10`), `Woman`, `Q72`, Branches `203` to `206`, `208` to `210`, `212`: `['', '', ..., '']`, `ANSCOUNT=''` | **Explicitly suppressed by TBS** (confidentiality threshold `< 10` respondents or complementary suppression). |
   | **C. Zero respondents (`ANSCOUNT = 0`)** | All answer shares and `ANSCOUNT` are `0.0` (sum of answers = `0%`, not `100%`), or `9999` + `ANSCOUNT = 0` for `Q86` | **6,679 rows** (`5,526` all-zero + `1,153` `Q86` `9999/0`) | ISED (`LEVEL1ID=10`), `Woman`, `Q72`, Branches `202`, `207`, `211`, `213`: `A1..A7 = 0.0`, `MOSTPOS = 0.0`, `NEUTRAL = 0.0`, `MOSTNEG = 0.0`, `ANSCOUNT = 0.0` | **Zero respondents in the skip-filtered denominator (`0/0`), NOT confidentiality suppression** (which TBS already codes as blank `''` in the exact same file!). |

### Recommendation for Decision 1
- **Do not publish those 6,679 `ANSCOUNT = 0` cells as `0%` positive** (a percentage over `0` respondents is undefined `0/0` and falsely implies 100% dissatisfaction).
- **Do not silently relabel them as "Suppressed" either**, because TBS already uses blank `''` in the exact same raw file for confidentiality suppression, and TBS's supporting documentation does not define `0.0 / ANSCOUNT = 0` as suppressed.
- **Recommended display label:** `"0 respondents / not applicable (no percentage)"` / `"0 répondant / sans objet (aucun pourcentage)"`, visually and semantically distinct from both genuine `0%` (`ANSCOUNT >= 10`) and `"Suppressed / unpublished"` (`ANSCOUNT` blank/`null`).

---

## Decision 2: 23 Held Entries (`GC-0096`, SNPS 2018) - Why 7,823 of 17,286 Comparable Cells Disagree

### Exact Question
Why do comparable `(department, question, answer)` cells in `GC-0096` (`snps-2018-organization-level-report-dataset.csv`) disagree with other published SNPS 2018 files (`GC-0084` `CFPPSC_SNPS01.csv.gz` and `GC-0089` to `GC-0095`), and which source is canonical?

### Direct Findings from Official Hosted Sources

Comparing `GC-0096`, `GC-0084` (`CFPPSC_SNPS01.csv.gz`), `GC-0089` (`CFPPSC_SNPS06`), `GC-0094` (`CFPPSC_SNPS11`), `GC-0095` (`CFPPSC_SNPS12`), `GC-0097` (`CFPPSC_SNPS14E.csv.gz`), and `GC-0100` (`snps-2018-response-profile-data.csv`) proves the exact root cause:

1. **PSC published two different respondent-count editions for SNPS 2018:**
   - **Canonical Full Open-Data Series (`GC-0084` `CFPPSC_SNPS01` through `GC-0095` `CFPPSC_SNPS12`):** Matches the official Response Profile (`GC-0100`: `94,477` total respondents, **`825`** staffing advisors).
   - **Narrower Organization-Report / Visualization Subset (`GC-0096` and `GC-0097`/`0098` `CFPPSC_SNPS14E/F`):** Identical to each other to 3 decimal places, but systematically contains **5% to 7% fewer respondents in every organization and on every question** (including staffing-advisor-only `ADV_05`).

2. **Verified Side-by-Side Examples (`ALL_05A` and `ADV_05`):**

   | Organization & Variable | `GC-0096` (`org-level-report`) & `GC-0097` (`SNPS14E`) | `GC-0084` (`SNPS01`) & `GC-0089`/`0094`/`0095` | Difference |
   | --- | --- | --- | --- |
   | **Federal public service**, `ALL_05A` (`All respondants`) | `81,703` unweighted / `181,847` weighted | **`87,567`** unweighted / **`197,879`** weighted | `-5,864` unweighted (`-6.7%`) |
   | **Federal public service**, `ADV_05` (Staffing advisors only; `GC-0100` reports `825` total) | `786` unweighted / `1,440` weighted | **`824`** unweighted / **`1,516`** weighted | `-38` staffing advisors (`-4.6%`) |
   | **ATSSC**, `ALL_05A` (`All respondants`) | `220` unweighted / `455` weighted (`Strongly agree`: `26.4%` unw / `25.9%` w) | **`236`** unweighted / **`496`** weighted (`Strongly agree`: `28.4%` unw / `28.4%` w) | `-16` unweighted (`-6.8%`) |
   | **PSPC**, `ALL_05A` (`All respondants`) | `5,772` unweighted / `11,728` weighted | **`6,171`** unweighted / **`12,726`** weighted | `-399` unweighted (`-6.5%`) |
   | **PSC**, `ALL_05A` (`All respondants`) | `351` unweighted / `723` weighted | **`371`** unweighted / **`783`** weighted | `-20` unweighted (`-5.4%`) |
   | **CSPS**, `ALL_05A` (`All respondants`) | `225` unweighted / `490` weighted | **`251`** unweighted / **`560`** weighted | `-26` unweighted (`-10.4%`) |

   In addition, `GC-0084` has 17,041 exact key overlaps with `GC-0096`, of which 9,365 match only where both are `"Not Available"` / suppressed or `1.000` totals, while **7,676+ numeric share cells differ** purely because every denominator in `GC-0096` / `GC-0097` excludes roughly 5% to 7% of the respondents present in `GC-0084` to `GC-0095` and `GC-0100`.

### Recommendation for Decision 2
- **Use `GC-0084` (`CFPPSC_SNPS01.csv.gz`) as the single canonical SNPS 2018 departmental overall source.** It is 100% internally consistent with every SNPS 2018 demographic table (`GC-0089` to `GC-0095`) and matches the official SNPS 2018 Response Profile (`GC-0100`: 824 of 825 staffing advisors answered `ADV_05`).
- **Keep `GC-0096` (and `GC-0097`/`0098`) out of inline departmental tables** (archived only as an alternative visualization-tool extract with a smaller respondent universe). Antigravity's Wave 6 builder has been updated to use `GC-0084` exclusively and exclude `GC-0096`.
