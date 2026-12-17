# CAP-029: Department Evidence Explorer light default

The five topic links share the same Department Evidence Explorer page. The systemic tools stylesheet set a dark palette for the evidence cards whenever the device preferred dark. The shared display selector still showed Light.

The page now uses ARAN light colours when no other display mode is selected. The change is scoped to the Explorer and preserves explicit Dark, High contrast and browser forced colours. All link targets, selection controls, underlying data and downloads are unchanged.

## Verification

Baseline: `470539534b808719577a5fc9c3262bc91d109e2e`. In detached Chromium at 390 and 1280 pixels, with real page scripts and the signed department directory, opened the Workforce, Pay, Career, Safety and Accommodation links in English and French. On an emulated device set to dark, each view changed from navy cards and light text to white cards and dark text. The same viewport continued to fit. Light matched on an emulated device set to light. The shared display control continued to set Dark and High contrast.

No data or routing changes. Hosted checks, independent review and public deployment verification are recorded with the release.
