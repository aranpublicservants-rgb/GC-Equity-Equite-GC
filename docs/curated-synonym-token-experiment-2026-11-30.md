# Search experiment: exact phrases vs unordered content words

Base d040dbcd795aceab8f747065f2912f058a15fc87. This is an offline experiment, not a production ranking change. Fixed a reproducibility defect in the earlier probe: its phrase matcher arrow function was not assigned to `has`. The revised probe was executed with the pinned repository text and indexes in a JavaScript runtime, with a minimal URL stub (no browser or network needed for lexical scoring).

The alternative matches a multi-word trigger if every distinct non-stopword token occurs somewhere in the query, allowing intervening words and changed order. Single-word triggers still need an exact word. No new vocabulary, stemming, or weights were introduced. Broad matching can be ambiguous, so these results do not warrant shipping by themselves.

exact: SET1 21/44 → 22/44 (1 activated); SET2 32/42 → 32/42 (0 activated); SET3 11/32 → 11/32 (1 activated)

token: SET1 21/44 → 22/44 (1 activated); SET2 32/42 → 32/42 (1 activated); SET3 11/32 → 11/32 (2 activated)

The existing three sets have now been inspected and must be treated as development sets, not independent final validation. Preserve the four-additional-hit release gate on a new frozen set without regressions. The last French list remains incomplete. No change to live search or source recovery.
