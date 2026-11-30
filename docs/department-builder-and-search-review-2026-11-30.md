# Fresh search validation and builder corrections — 2026-11-30

The earlier CI audit (46374439399) found 236 canonical profiles, 11 redirects and zero issues in the limited static checks. The old builder changed 244 registered pages and two assets. The proposed guard requires explicit opt-in; the generic scaffold no longer inherits DFO canonical metadata or a partial shared shell. Remaining content drift is not reconciled. The earlier navigation test failed on the only missing French directory label; both the current route and generator now supply it. Browser retest is required.

Fresh evaluation at main ed63457683f627ef593928db477771dd480de228, with unchanged concept rules frozen at 13512b65dd8575baf1be83d86c8961eb247c7feb:

| Set | Baseline | Experiment |
|---|---:|---:|
| All | 12/32 | 13/32 |
| English | 8/16 | 8/16 |
| French | 4/16 | 5/16 |

Two improvements, one regression (intersectional question about racialized women). Only four questions activated a concept pair. Release criterion not met; do not ship. These are newly authored illustrative questions, not externally independent or actual visitor logs. Retain them for regression checking and obtain genuinely independent queries before release. Existing development-set results remain 71/118 versus 101/118. The benchmark approximates browser retrieval, not exact replay. No production ranking changes made.
