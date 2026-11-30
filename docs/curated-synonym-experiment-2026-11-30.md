# Curated synonym proposal: first offline experiment

User-provided vocabulary preserved in scripts/curated-synonyms-proposal.json. Input ended at the beginning of the last French expansion list; no missing text invented. The experiment uses normalized whole phrases, deduplicates expansions, assigns 0.7 times literal match weights, caps the additive boost at 12, skips ambiguous standalone WFA and short acronyms (length <= 2), and does not introduce stemming. These conservative scoring choices are experimental, not user-specified. The original search function and topic rules are unchanged. The test corpus is consistent with the existing probe; it does not include the additional production organization documents or deduplicate displayed URLs. The sets are illustrative, not actual visitor logs. SET1/2 may overlap with supplied terms; SET3 was frozen before this proposal.

Results at f9fc72dd4591b1bfbf0e90a43ebb3213f316d460 (top-three acceptable URL; count of questions with an expansion):
- SET1: 21/44 -> 22/44; 1 activated expansions.
- SET2: 32/42 -> 32/42; 0 activated expansions.
- SET3: 11/32 -> 11/32; 1 activated expansions.

No production ranking changes committed. Review the French list and relevance labels; use independent real or newly authored questions before shipping. Synonyms are retrieval terms, not legal determinations or advice.
