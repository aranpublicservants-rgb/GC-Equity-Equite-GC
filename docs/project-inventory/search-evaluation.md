# W-002: keyword-search release evidence

The previous synonym and concept-pair experiments did not generalize. In a preliminary runtime test on fb6389d42f60467e297f75e0ee659134a576de2d, a title/IDF ranker (whole-token matches, language-specific titles, directory labels, inverse document frequency, unchanged topic rules) also failed to improve the spent fresh set: 12/32 to 12/32 with one regression. The earlier development results were mixed (23/44 to 23/44; 33/42 to 33/42; 14/32 to 16/32). These were approximate URL-normalization scores and must not be represented as the exact browser benchmark.

The new Node replay uses the production corpus order and allowed filter, real URL resolution, top-12 truncation, URL deduplication, and translated destination paths. It reports every returned top-three result and all regressions. It retains the candidate for reproducibility without changing production code. The 32-question fixture is copied unchanged from PR #38; it has already been inspected and is not a new independent test.

## Required independent review

Ask bilingual reviewers to author queries without seeing the candidate, its vocabulary, or previous questions. Include data lookup, named departments, named employee groups, survey questions, requests for official sources, workplace guidance, ambiguous queries and out-of-scope negative controls. For each record store `[language, query, acceptableDestinationSubstrings]`; for negative controls document expected weak-match behavior separately. Freeze and date the file before testing. Do not modify it to rescue a failed score.

Run `node scripts/replay-keyword-search.cjs /path/to/frozen-questions.json`. The established gate is at least four additional hits with no regressions on the independent set and no net regression on the other sets. Also test weak-match controls, mobile and both official languages. Numerical success alone is not independent validation; review destination relevance and source accuracy.

No candidate ranking changes have been released. This is an evaluation improvement, not a claim that search accuracy has been solved.

## Scoped named-destination correction

The exact-name route contract is not a broad ranking experiment. A query that is exactly a unique normalized bilingual directory title or reviewed organization alias should open the corresponding canonical page. The existing ranking is unchanged for any other query, for ambiguous names, and when the explicit optional meaning-search mode is selected. The deterministic fixture was derived from the reviewed registry and directory at `ea8f1550a19a9487e4a4c95de950b0418654d3de`; 630 unique names and 2 ambiguous names, not independently authored natural-language questions. A preliminary runtime replay found 581/630 before and 630/630 after for exact known labels; the previous 150 synthetic free-text cases were unchanged (23/44, 33/42, 14/32, 12/32). CI reruns the exact route contract and free-text replay with Node URLs and bilingual desktop/mobile browser controls. No failed general-purpose ranking candidate is deployed.

## Existing optional meaning-search benchmark

The optional mode is already implemented, but the prior keyword benchmarks do not measure it. `scripts/evaluate-existing-semantic-search.mjs` reuses the production semantic ranking function, matching stored vectors, and the existing quantized E5 model in Node CPU inference. It records separate English and French outcomes, per-question regressions, unmatched vectors, and ordinary versus meaning-search top-three destinations. Run only with synthetic public questions. This does not test browser WASM availability, speed or human relevance and is not an independent release gate. The read-only workflow does not update model assets or publish results to visitor pages. No new paid API is introduced.

### Verified benchmark result, PR #48

[CI run 46417862579](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/46417862579), head `aab9bf4d55831d09130f2c0ae16b804e06ed058d`: 975 documents, 964 stored vectors, 964 matching, zero unmatched current non-guide documents. On 32 spent synthetic questions, ordinary search hit 12, meaning search hit 21 (10 improvements, 1 regression). English 8/16 → 13/16; French 4/16 → 8/16 (one regression). This measures the current Node CPU path, not browser WASM availability, speed, or independent generalization. No automatic default-mode change is justified.

## Independent external gate (implementation candidate)
External fixture retains `queries` tuples `[language, question, acceptableDestinationSubstrings]` and adds `negativeControls` tuples `[language, question, forbiddenDestinationSubstrings]`, `rulesCommit`, `frozenAt`, `scoringDefinition: "top-3 destination hit"`, and `metadata` in scored-question then negative-control order. Each metadata entry records `author`, `date`, `source`, `destinationReviewer`, `topic` and optionally `intersectional: true`. Use 50 or more questions per language with equal counts, 10 or more separate controls each, five per named concept destination per language, five intersectional questions per language and no topic above 20%. Do not reuse earlier questions. Numerical criteria are +2 per language, +4 overall, no scored regression, no net regression on other sets and no forbidden result on controls. The script does not verify human independence or browser warning behavior and never authorizes release. No independent fixture was supplied.

Verified existing meaning-search regression: the French federal student work experience program referral question lost the FSWEP result from the first three matches. Do not tune or approve the model using that spent question. Keep ordinary search available and meaning search optional.

## Independent fixture preflight and spent-regression diagnosis

Use `node scripts/replay-keyword-search.cjs --preflight /path/to/frozen-questions.json` to validate the shape, coverage, metadata and duplicate restrictions without scoring a single query. An invalid fixture passed to ordinary evaluation is also refused before ranking. Preflight success is not approval or proof of human independence. The proposed external fixture described in the 30 November handoff was not supplied in the required final reviewed format; no independent score is claimed.

The stored semantic evaluation artifact from run 46417862579 confirms the spent French referral query (“Demandes de présentation du Programme fédéral d’expérience de travail étudiant”) returned ordinary top three: Indigenous community, FSWEP browser, Labour Program; meaning-mode top three: equity history, explorer overview, explorer public experience. The expected FSWEP/youth destination disappeared. This identifies destination drift, not the root cause of embedding similarity, and must not be used to tune the independent gate. Keep meaning search optional.


## W-002: optional model failure on the current homepage
The regression from PR #61 (head `d856eab061144c27a920931582e4558b5135b624`, five passing checks on the original branch) is reconciled with current main. Both original weak/strong query checks and the injected model-failure checks enter through the visible homepage supporting-resources link. English/French, desktop/mobile, unchanged ordinary result links, failure status and no required download remain asserted. Workflow triggers include the test and homepage. Fresh CI required; successful actual WASM inference and independent semantic quality evaluation remain separate. No production ranking or data changes.


## Legacy exact destination continuity (2026-12-01)
Directory consolidation removed three French variant rows and the equity.html redirect from the visible directory. A read-only replay of the frozen 630 exact-label cases found seven mismatches and one previously ambiguous label that became unique. Preserve the reviewed legacy labels in exact navigation without adding duplicate directory rows; retain the existing ambiguity contract for the shared French career label. Explicit French paths always request French, including from an English search; deduplicate displayed results after language routing. No semantic ranking changes or frozen fixture edits. Fresh regression and browser CI required.


## 2026-12-12 — W-002 / CAP-034: scoped department section discovery pilot
- Base main: `40b8df3c136c8effa9192eb616628e2c313809ca`. Existing page-index builder skipped registered departments and truncated general-page content. This pilot indexes actual English/French H2 anchors, captions, column/row labels and bounded prose on the canonical ISC and CRA profiles. It does not index detached numerical cells, infer reporting years or change source values.
- Implementation commits: index helper `520b42eeb8073ba236cbdb6886fa5eda79bd7f9a`; builder integration `db9d7687580b87c05d53b5b751a94180e23fe428`; scoped search routing `05ab15f5eca5844cc54c777bcabcb07d194e7ff2`; CI tests `2ee28319baebc744bc1d396b1a3caaf77e9a620c`; additional scoped routing tests `a96e33cedaea781b1440bc89bcb8640eb035c33d`.
- No page, ARAN layout, corpus-wide ranking, existing exact-name map, privacy rule, dataset or generated artifact changed. New section records participate only when one pilot employer is explicitly named and the current language and evidence terms match. Ordinary search and named-community routing remain intact; users must verify group, year and source on the destination.
- Tests added for real bilingual anchors, language scope, bounded snippets, duplicate IDs, hidden/script content and unrelated queries. Full CI, independent bilingual search review, browser navigation and deployment are pending. The existing verified page-index refresh workflow must generate and publish the new records after the code PR merges; do not bypass it or overwrite the concurrent index PR. Confirm actual live links and payload size before expanding beyond the two departments. No claim of cell-level search, site-wide coverage or accuracy improvement.
