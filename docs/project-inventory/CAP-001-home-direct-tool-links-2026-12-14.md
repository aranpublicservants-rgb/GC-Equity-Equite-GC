# CAP-001 / CAP-034 — Direct homepage tool navigation (2026-12-14 ET)

Base: e1001cd7f5474a623e747e8b0a598857cf61ace8. Implementation: 31159be2f097698406d4ab5a6459e8a2f96f5cb8.

The four-area homepage (#1172) retained five forwarding URLs after tool consolidation (#1112). The current decision-tools page declares all four tab keys, and call-to-action.html contains the commitments-tracker section. Point the five links directly to their canonical destinations without changing reader labels, explanations, data, controls, old routes, or the homepage layout.

| Previous path | Direct destination |
| --- | --- |
| systemic-change/hr-process-toolkit/ | systemic-change/decision-tools/?tool=hr-process-toolkit |
| systemic-change/decision-equity-check/ | systemic-change/decision-tools/?tool=decision-equity-check |
| systemic-change/equity-impact-simulator/ | systemic-change/decision-tools/?tool=equity-impact-simulator |
| systemic-change/managers-equity-toolkit/ | systemic-change/decision-tools/?tool=managers-equity-toolkit |
| systemic-change/commitments-tracker/ | call-to-action.html#commitments-tracker |

Static verification: each old href occurred exactly once; reversing all five replacements restored the exact original homepage. Checked the five forwarding files, canonical tabs and target anchor on the base. Existing homepage language routing uses URL.searchParams.set('lang', ...) and retains other query parameters and fragments. Browser behavior, full site checks, and deployment remain unverified until CI and publication.

Coordination: #1186 touches unrelated companion-directory hrefs in the homepage; do not overwrite those changes. No deletion of old routes here. Check main and exact candidate CI before merge. No visual redesign or data change; ARAN visual pilot gate is unaffected.

## Follow-up: homepage browser regression

The exact previous candidate failed run 49451654235 with 44 physical pages versus 48 specialized destinations because four tools now use one canonical page and the commitments tracker is a section of Call to Action. Retain the 48-destination and no-duplicate assertions, recognizing only the four known decision-tool keys and commitments anchor as intentional distinct destinations. Update the exact bilingual link fixture; additionally open each of the four selected tabs and tracker from the actual home href in both languages at both widths. No other duplicate exception and no change to existing layout, keyboard, tooltip, directory, no-JS or Barrier Finder checks. Fresh rendered verification required; not published.

## Site-wide outline audit follow-up

Run 49454298532: 1,160 of 1,168 rendered attempts had no findings. All eight findings were home-public-start on the two home addresses, both languages and widths. Apply the same narrow canonical destination identity rule to the all-routes audit; retain 47 internal specialized destinations, all essential routes and no-duplicate checks. The exact bilingual route fixture and direct tool-tab checks remain unchanged. JavaScript syntax checked; fresh browser checks required. Reconcile H04 main 19b9a815 without changing its eight files.
