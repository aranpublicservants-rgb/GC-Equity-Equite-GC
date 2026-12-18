// Checks that automated WCAG scanners (axe, see site-accessibility-browser.cjs) do not make: it drives the pages.
//   keyboard   press Tab through the page: every visible control must be reachable, show a visible focus indicator,
//              and Tab must not get stuck (focus trap); a working "skip to content" link should be among the first stops.
//              Controls inside closed <details> panels, and controls added after tabbing started, are not expected.
//   reflow     at 320 CSS pixels wide (WCAG 1.4.10, equal to 400% zoom) the page must not scroll sideways.
//   targets    on a phone, controls should be at least 24 x 24 pixels or spaced so that a 24 px circle around each
//              does not touch another (WCAG 2.2 2.5.8); links inside sentences are exempt.
//   structure  one h1, no skipped heading levels, a main landmark, and every chart (canvas or svg) has a text
//              alternative: an accessible name, or a table or text description next to it.
// This is not a screen reader test: it checks what a screen reader depends on, not how one announces the page.
// Usage: node tests/keyboard-reflow-browser.cjs <report.json> [page ...]   (default: the main pages listed below)
const {chromium, devices} = require('playwright'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const root = path.resolve(__dirname, '..'), prefix = '/GC-Equity-Equite-GC/';
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.csv': 'text/csv', '.gz': 'application/gzip', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.b64': 'text/plain'};
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (!u.pathname.startsWith(prefix)) { res.writeHead(404); return res.end(); }
  let f = path.resolve(root, decodeURIComponent(u.pathname.slice(prefix.length)));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'content-type': mime[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
});
const MAIN = ['index.html', 'explorer.html', 'staffing.html', 'organizations.html', 'veterans-affairs-canada/index.html', 'women-femmes/index.html',
  'communities/indigenous/index.html', 'communities/black/index.html', 'youth-and-students/index.html',
  'accessibility-inclusion/disability-data.html', 'duty-to-accommodate/index.html', 'recourse/index.html', 'where-data-agree.html', 'call-to-action.html',
  'systemic-change/index.html', 'systemic-change/decision-tools/index.html', 'systemic-change/department-evidence-explorer/index.html',
  'branch-equity.html', 'racism-hazard-prevention/index.html', 'career-development/index.html', 'equity-history/index.html', 'data-catalogue.html',
  'data-coverage.html', 'reports.html', 'website-directory/index.html'];
const pages = process.argv.slice(3).length ? process.argv.slice(3) : MAIN.filter(p => fs.existsSync(path.join(root, p)));

async function keyboard(page) {
  return page.evaluate(async () => {
    const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden],[inert],[aria-hidden="true"]') && !inClosed(el); };
    const inClosed = el => { for (let a = el.parentElement, c = el; a; c = a, a = a.parentElement) if (a.tagName === 'DETAILS' && !a.open && !(c.tagName === 'SUMMARY' && c.parentElement === a)) return true; return false; };
    const sel = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
    const list = [...document.querySelectorAll(sel)].filter(el => vis(el) && el.tabIndex >= 0);
    list.forEach(el => { el.dataset.kbStart = '1'; });   // only controls present when tabbing starts are counted
    return {tabbable: list.length};
  }).then(async info => {
    const seen = new Set(), noIndicator = [], hidden = []; let first = null, stuck = 0, last = null, loops = 0, skipEarly = false;
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    // The bound must scale with the actual number of controls. A fixed 1,400
    // cap falsely flags later controls on large evidence tables as unreachable.
    // The wrap, repeated-focus trap, and unreached-control assertions remain.
    const limit = info.tabbable * 2 + 40;
    for (let i = 0; i < limit; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const el = document.activeElement; if (!el || el === document.body) return null; el.dataset.kbReached = '1';
        if (!el.dataset.kbId) el.dataset.kbId = String((window.__kbN = (window.__kbN || 0) + 1));   // identity, not label/position
        const key = el.dataset.kbId;
        const s = getComputedStyle(el), r = el.getBoundingClientRect();
        const indicator = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none') ||
          el.matches(':focus-visible') && (s.textDecorationLine.includes('underline') && el.tagName === 'A' ? false : false);
        // compare with the same element unfocused: a changed border, background or shadow also counts as an indicator
        const before = [s.backgroundColor, s.borderColor, s.color, s.boxShadow, s.outlineStyle, s.textDecorationLine].join();
        const segmentedNow = el.tagName === 'INPUT' && /^(date|time|datetime-local|month|week)$/.test(el.type);
        let after = before;   // re-focusing a date or time field would reset it to its first part, so it is not compared
        if (!segmentedNow) { el.blur(); const s2 = getComputedStyle(el); after = [s2.backgroundColor, s2.borderColor, s2.color, s2.boxShadow, s2.outlineStyle, s2.textDecorationLine].join(); el.focus({preventScroll: true}); }
        const segmented = el.tagName === 'INPUT' && /^(date|time|datetime-local|month|week)$/.test(el.type);   // Tab moves between its parts
        return {key, segmented, indicator: indicator || before !== after, offscreen: r.width === 0 || r.height === 0, label: (el.getAttribute('aria-label') || el.textContent || el.value || el.tagName).trim().slice(0, 50),
                isSkip: el.tagName === 'A' && /^#/.test(el.getAttribute('href') || '') && !!document.querySelector(el.getAttribute('href') === '#' ? 'x' : el.getAttribute('href'))};
      });
      if (!f) { loops++; if (loops > 1) break; continue; }
      if (i === 0 || first === null) first = f;
      if (seen.size < 5 && f.isSkip) skipEarly = true;
      if (f.key === last && !f.segmented) { stuck++; if (stuck > 3) break; } else stuck = 0;
      last = f.key;
      if (first && f.key === first.key && seen.size > 1) break;   // focus went all the way round
      if (seen.has(f.key)) continue;
      seen.add(f.key);
      if (!f.indicator) noIndicator.push(f.label);
      if (f.offscreen) hidden.push(f.label);
    }
    const unreached = await page.evaluate(() => {
      const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden],[inert],[aria-hidden="true"]') && !inClosed(el); };
    const inClosed = el => { for (let a = el.parentElement, c = el; a; c = a, a = a.parentElement) if (a.tagName === 'DETAILS' && !a.open && !(c.tagName === 'SUMMARY' && c.parentElement === a)) return true; return false; };
      const sel = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
      const all = [...document.querySelectorAll(sel)].filter(el => vis(el) && el.tabIndex >= 0 && !el.dataset.kbReached);
      const reachedGroups = new Set([...document.querySelectorAll('input[type=radio][data-kb-reached]')].map(r => (r.form ? 'f' : 'd') + r.name));
      const left = all.filter(el => el.dataset.kbStart && !(el.type === 'radio' && reachedGroups.has((el.form ? 'f' : 'd') + el.name)));
      return {n: left.length, addedLater: all.length - left.length, examples: left.slice(0, 5).map(el => el.tagName + ': ' + (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().slice(0, 40))};
    });
    return {tabbable: info.tabbable, reached: info.tabbable - unreached.n, unreached: unreached.n, unreachedExamples: unreached.examples, addedAfterTabbingStarted: unreached.addedLater, trap: stuck > 3, skipLinkInFirstFiveStops: skipEarly,
            noFocusIndicator: noIndicator.length, noFocusIndicatorExamples: [...new Set(noIndicator)].slice(0, 5),
            focusOnInvisible: hidden.length, focusOnInvisibleExamples: [...new Set(hidden)].slice(0, 5)};
  });
}

async function structure(page) {
  return page.evaluate(() => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden],[aria-hidden="true"]'); };
    const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(vis).map(h => +h.tagName[1]);
    const skips = []; for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) skips.push(`h${hs[i - 1]}->h${hs[i]}`);
    const charts = [...document.querySelectorAll('canvas, svg')].filter(el => vis(el) && el.getBoundingClientRect().width >= 120 && el.getBoundingClientRect().height >= 80);
    const noAlt = charts.filter(el => {
      if (el.getAttribute('aria-hidden') === 'true') return false;
      const name = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.querySelector?.('title')?.textContent || el.textContent?.trim();
      if (name && name.length > 3) return false;
      const box = el.closest('figure, section, article, .chart, [class*=chart], div');
      return !(box && (box.querySelector('table, figcaption, details') || box.getAttribute('aria-label')));
    });
    return {h1: hs.filter(h => h === 1).length, headingSkips: [...new Set(skips)], main: !!document.querySelector('main,[role=main]'),
            lang: document.documentElement.lang, charts: charts.length, chartsWithoutTextAlternative: noAlt.length};
  });
}

async function targets(page) {
  // WCAG 2.2 2.5.8 (AA): a target under 24 x 24 passes if a 24 px circle centred on it does not intersect another
  // target, or the 24 px circle of another undersized target (the spacing exception). Links inside sentences are exempt.
  return page.evaluate(() => {
    const items = [];
    for (const el of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button]')) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest('[hidden],[aria-hidden="true"]')) continue;
      let d = el.closest('details:not([open])'); if (d && !(el.tagName === 'SUMMARY' && el.parentElement === d)) continue;
      const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement && /\S/.test((el.parentElement.textContent || '').replace(el.textContent, ''));
      items.push({el, r, small: !inline && (r.width < 24 || r.height < 24), inline});
    }
    const hitsRect = (cx, cy, rad, r) => { const x = Math.max(r.left, Math.min(cx, r.right)), y = Math.max(r.top, Math.min(cy, r.bottom)); return (cx - x) ** 2 + (cy - y) ** 2 < rad * rad; };
    const fail = [];
    for (const t of items.filter(i => i.small)) {
      const cx = t.r.left + t.r.width / 2, cy = t.r.top + t.r.height / 2;
      const clash = items.some(o => o !== t && !o.el.contains(t.el) && !t.el.contains(o.el) &&
        (o.small ? Math.hypot(cx - (o.r.left + o.r.width / 2), cy - (o.r.top + o.r.height / 2)) < 24 : hitsRect(cx, cy, 12, o.r)));
      if (clash) fail.push((t.el.getAttribute('aria-label') || t.el.textContent || t.el.value || t.el.tagName).trim().slice(0, 40) + ` (${Math.round(t.r.width)}x${Math.round(t.r.height)})`);
    }
    return {undersized: items.filter(i => i.small).length, failing: fail.length, examples: fail.slice(0, 6)};
  });
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + prefix, browser = await chromium.launch({headless: true}), report = {};
  const inspect = async (ctx, p, lang, check) => {
    const page = await ctx.newPage();
    try {
      await page.goto(base + p.replace(/index\.html$/, '') + '?lang=' + lang, {waitUntil: 'load', timeout: 60000});
      // Keep the existing settling period and allow slower data requests to
      // finish before taking the keyboard, layout or touch-target snapshot.
      await Promise.all([
        page.waitForTimeout(1200),
        page.waitForLoadState('networkidle', {timeout: 60000})
      ]);
      if (p === 'organizations.html') {
        await page.locator('#static-org-directory input[type=search]').waitFor({state: 'visible'});
        await page.locator('#org-profile-groups li:not([data-directory-alias]) > a:visible').first().waitFor({state: 'visible'});
        // The static directory can be ready while the evidence readers are still building
        // their controls. Snapshot focus only after the actual reader content renders.
        await Promise.all([
          '#work-location-filtered',
          '#workforce-size-employment .table-wrap tbody tr',
          '#tbs-age-employment-2024 [data-age-employment-year-picker]',
          '#gce-placed-orgs-pses .gce-wv-head',
          '#gce-placed-staffing-sos2017-organizations .gce-wv-head'
        ].map(selector => page.locator(selector).first().waitFor({state: 'visible', timeout: 60000})));
      }
      if (p === 'staffing.html') {
        // Wait for actual Staffing widgets before taking focus and layout snapshots.
        await Promise.all([
          '#wave3-psc .gce-wv-head',
          '#gce-placed-staffing-snps-2023-2025-by-characteristic-2023b .gce-wv-head',
          '#gce-placed-psc-adai-annex-d-2018-2019 .gce-wv-head'
        ].map(selector => page.locator(selector).first().waitFor({state: 'visible', timeout: 60000})));
      }
      // Large evidence pages keep building tables and their controls after the load event. On a busy
      // CI machine the walk could start while a page was still building (474 of about 3,450 controls on
      // Organizations), and the controls changed under it. Wait until the number of focusable elements
      // has stayed the same for 2 seconds. If a page never settles within 60 seconds, check it as it is.
      await page.waitForFunction(() => {
        const n = document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]').length;
        const s = window.__kbSettle || (window.__kbSettle = {n: -1, since: 0});
        if (n !== s.n) { s.n = n; s.since = performance.now(); return false; }
        return performance.now() - s.since >= 2000;
      }, null, {polling: 250, timeout: 60000}).catch(() => {});
      return await check(page);
    } finally {
      await page.close();
    }
  };
  for (const lang of ['en', 'fr']) {
    const desk = await browser.newContext({viewport: {width: 1280, height: 900}}), narrow = await browser.newContext({viewport: {width: 320, height: 640}}),
          phone = await browser.newContext({...devices['Pixel 5']});
    for (const p of pages) {
      const k = p + ' ' + lang, r = report[k] = {};
      // Bound concurrency to one page per isolated viewport. Even on a failure,
      // finish and close all three before reusing the contexts for the next route.
      const results = await Promise.allSettled([
        inspect(desk, p, lang, async page => ({
          keyboard: await keyboard(page),
          structure: await structure(page)
        })),
        inspect(narrow, p, lang, async page => ({
          reflow320: await page.evaluate(() => ({
            sidewaysScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 3,
            widest: [...document.querySelectorAll('body *')]
              .filter(e => e.getBoundingClientRect().right > innerWidth + 3 && !e.closest('[hidden]') && !e.closest('table, pre, [class*=scroll], [style*=overflow]'))
              .slice(0, 3)
              .map(e => e.tagName + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''))
          }))
        })),
        inspect(phone, p, lang, async page => ({targets: await targets(page)}))
      ]);
      const errors = [];
      for (const [i, result] of results.entries()) {
        if (result.status === 'fulfilled') Object.assign(r, result.value);
        else errors.push(['desktop', '320px', 'phone'][i] + ': ' + String(result.reason?.message ?? result.reason).slice(0, 200));
      }
      if (errors.length) r.error = errors.join('; ');
      console.log(k, JSON.stringify({reach: r.keyboard && `${r.keyboard.reached}/${r.keyboard.tabbable}`, trap: r.keyboard?.trap, skip: r.keyboard?.skipLinkInFirstFiveStops,
        noFocus: r.keyboard?.noFocusIndicator, reflow: r.reflow320?.sidewaysScroll, smallFail: r.targets?.failing, h1: r.structure?.h1, skips: r.structure?.headingSkips?.length,
        chartsNoAlt: r.structure?.chartsWithoutTextAlternative, err: r.error}));
    }
    await desk.close(); await narrow.close(); await phone.close();
  }
  await browser.close(); server.close();
  fs.writeFileSync(process.argv[2] || 'keyboard-reflow-report.json', JSON.stringify(report, null, 1) + '\n');
  const findings = [];
  for (const [k, v] of Object.entries(report)) {
    if (v.error) { findings.push(k + ': page did not load: ' + v.error); continue; }
    const kb = v.keyboard, st = v.structure;
    if (kb.unreached) findings.push(`${k}: ${kb.unreached} controls not reachable with Tab, e.g. ${kb.unreachedExamples.join('; ')}`);
    if (kb.trap) findings.push(`${k}: keyboard focus stuck`);
    if (kb.noFocusIndicator) findings.push(`${k}: ${kb.noFocusIndicator} controls with no visible focus, e.g. ${kb.noFocusIndicatorExamples.join('; ')}`);
    if (!kb.skipLinkInFirstFiveStops) findings.push(`${k}: no skip link among the first Tab stops`);
    if (v.reflow320.sidewaysScroll) findings.push(`${k}: scrolls sideways at 320 px; overflowing elements: ${v.reflow320.widest.join('; ') || 'inspect report'}`);
    if (v.targets.failing) findings.push(`${k}: ${v.targets.failing} small, crowded tap targets, e.g. ${v.targets.examples.join('; ')}`);
    if (st.h1 !== 1 || st.headingSkips.length || !st.main || st.chartsWithoutTextAlternative) findings.push(`${k}: structure ${JSON.stringify(st)}`);
  }
  console.log(findings.length ? 'FINDINGS\n' + findings.join('\n') : 'No findings on ' + Object.keys(report).length + ' page and language runs.');
  process.exit(findings.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
