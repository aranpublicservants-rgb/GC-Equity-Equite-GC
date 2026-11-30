# Experimental bilingual concept-pair search routing

Development experiment at main commit 444f58abafa8579f7c9d648b98f40fcba21bf06d. No changes to gc-built-in-ai.js or live results.

Rather than requiring exact trigger phrases, require two topic-related patterns in the same query. Add a capped destination bonus, leaving the literal and existing topic scoring intact. Multiple topics can match; the bonus is the maximum, not a sum. Includes department documents and removes duplicate URL strings before evaluating the top three. This benchmark approximates but does not exactly reproduce browser URL normalization and the production top-12 truncation. Compared with the previous 118-question experiment the corpus and baseline changed, so the percentages must not be compared directly.

| Development set | Existing score | Concept pairs | Queries activating a topic |
| --- | ---: | ---: | ---: |
| 1 (44) | 23 | 39 | 36 |
| 2 (42) | 33 | 41 | 38 |
| 3 (32) | 15 | 21 | 19 |
| Total (118) | 71 | 101 | 93 |

These results were obtained from the pinned repository text in a JavaScript runtime. The rules were designed with knowledge of these question sets, so none of the three can be considered an independent test. The regexes may overmatch, particularly ambiguous workplace or legal questions. New questions and negative controls, language-specific scoring, and review of destination labels must precede a release. No actual visitor data is claimed. The original user-supplied French synonym list remains incomplete; these experimental concept pairs are separately authored, not a reconstruction of missing user text.

Reproduce: node scripts/probe-concept-pairs.cjs
