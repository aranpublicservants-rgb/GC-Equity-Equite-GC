# Shared "On this page" menu: follow the reader's language on every page

The side menu that the shared script builds from a page's headings could keep the old language after a reader switched between English and French. The menu waited 250 milliseconds after the page last changed before relabelling, and every new change restarted that wait. Pages that keep updating tables or charts after a switch therefore showed the old labels for a while, or until the reader scrolled or clicked. On the live branch survey page (`branch-equity.html`) on December 16, 2026, the menu stayed in English for about a second after switching to French, and in French for a few seconds after switching back.

Draft PR #1373 (T17-002) fixed this for six named pages only. This change keeps that fix and applies it to every page that uses the generated menu:

- the menu relabels as soon as the page language changes or a page announces a language change, then once more after the page's own handlers finish;
- later content changes are still batched, but a refresh that is already waiting is no longer pushed back by each new change;
- heading text changes are watched on every page, not only the six.

Department profiles, the homepage, and pages with their own contents panel keep their existing menus. They were checked live on December 16, 2026 (Canada Border Services Agency profile and the homepage) and already switched language at once, so they are not changed. No layout, styling, data, links, accessibility controls or Site Assistant code is changed.

## Verification

Baseline: `c57c900f545502f1b7de508ef62e3701ffbc9284`, with the two commits from #1373 rebased on top. The shared browser suite (`tests/shared-site-format-browser.cjs`) now checks the generated menu on explorer, organizations, staffing, barrier finder, sources, Call to Action and the branch survey page, at 1280 and 390 pixels, English to French and back. During each switch the test keeps changing the page every 40 milliseconds, the condition that used to hold the refresh back indefinitely, and requires every menu label to match its heading.

Local browser runs were not possible in the authoring environment (no Chromium could be downloaded), so the browser suite runs in the hosted checks on the pull request. Public deployment checks are recorded with the release.
