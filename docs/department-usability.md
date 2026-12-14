# Department navigation and audit

## What changes for readers

The DND pilot offers civilian employees, Canadian Armed Forces and workplace experiences immediately below the heading. Each choice has a shareable URL. The full page remains the default. The military view uses the same source sections as the rest of DND. It does not create a second copy of the data. All topics returns to the full profile. A link outside a selected topic opens the full page at the requested section. A plain URL and existing bookmarks still work.

The shared renderer uses the original contents list in each language. It only offers topics that have matching sections. A notice that an employer has no matched source does not count as evidence. Military content stays on Defence. The reader preserves the original comparison, group and barrier tools. Print uses the full source document.

## Audit

The registry in assets/department-pages.json and the redirect map in data/department-duplicate-routes.json define the scope. Count redirects separately. The first scan on b008ea0 covered 198 profiles in two languages and 49 redirects, including the Youth topic redirect outside the duplicate-employer map. In both languages 188 profiles put the guide before the first HTML table. On 86 English and 84 French profiles the source contained 100 or more links, form controls and disclosures. These counts describe page structure. They do not measure keyboard effort, user satisfaction or the number of visible controls. A long page can still be easy to use.

To rebuild the structural CSV run the following from the repository root.

```sh
python scripts/audit-department-usability.py --output /tmp/department-usability.csv
```

Each profile has two rows. A redirect has one row and a destination. The script checks contents targets, titles, captions, shared navigation and redirect preservation. The CSV also counts source controls and direct download links. Runtime controls and tables created by JavaScript are outside these counts.

Serve the checkout locally on port 8381 and run the browser test with Playwright and Chromium installed.

```sh
node tests/department-paths.cjs --all
```

The JSON report defaults to /tmp/department-paths.json. It records phone and desktop widths, overflow, topic availability, card position and broken menu links. Entries with errors need review. The browser test opens the DND paths with the keyboard. An ordinary pull request uses representative profiles for the browser test. Run the department presentation workflow manually for the full browser pass.

## Release

The implementation lives in setupEvidencePaths in gc-shared-shell.js and the scoped rules at the end of gc-shared-shell.css. The DND views use deptView=workforce, deptView=caf and deptView=experience. Add departmentPreview=1 to a different department URL to test the same behaviour without changing its default. Data and sources is the fallback for departments with fewer survey or workforce sections.

ARAN reference ff32cecfcdc9e15aa537452a4ae6c79a4263f04d. Compare the actual deployed pilot in both languages with the reference on phone and desktop before widening the release. Once accepted, change the single preview condition in setupEvidencePaths, rerun the registry audit and browser checks, and review the exceptions. Do not regenerate departmental HTML or copy indicators across employers. The shared change affects what readers can reach first. It does not classify the underlying data or replace departmental source review.
