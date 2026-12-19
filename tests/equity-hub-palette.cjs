/* Test chart color and evidence preservation against a local preview. */
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const primary = process.env.GCE_TEST_BASE || 'http://127.0.0.1:8397/';
const baseline = process.env.GCE_PALETTE_BASELINE;
const blue = 'rgb(45, 96, 153)';
const comparison = 'rgb(80, 125, 169)';
const extra = 'rgb(20, 55, 89)';
const red = 'rgb(156, 0, 6)';
const divider = 'rgb(178, 56, 68)';

async function open(page, base, slug, lang, fallback) {
  const u = new URL('communities/' + slug, base);
  u.searchParams.set('lang', lang);
  const response = await page.goto(u.href, { waitUntil: 'load' });
  assert.equal(response.status(), 200, String(u));
  assert.match(await page.locator('html').getAttribute('lang'), new RegExp('^'+lang+'(?:-|$)'));
  if (!fallback && (slug==='black/' || slug==='indigenous/')) {
    await page.waitForFunction(() => [...document.styleSheets].some(s => s.href?.includes('data-visuals.css')));
  }
}

async function csv(button) {
  const result = await button.evaluate(async node => {
    let filename, blob;
    const create = URL.createObjectURL;
    const listen = event => {
      const a = event.target.closest('a[download]');
      if (a && blob && a.href.startsWith('blob:')) {
        filename = a.download;
        event.preventDefault();
      }
    };
    URL.createObjectURL = object => {
      blob = object;
      return create.call(URL, object);
    };
    document.addEventListener('click', listen, true);
    try { node.click(); }
    finally {
      URL.createObjectURL = create;
      document.removeEventListener('click', listen, true);
    }
    return { filename, bytes: blob ? Array.from(new Uint8Array(await blob.arrayBuffer())) : [] };
  });
  assert.ok(result.filename?.endsWith('.csv') && result.bytes.length > 20);
  return [result.filename, Buffer.from(result.bytes).toString('base64')];
}

async function geometry(plots) {
  return plots.evaluateAll(es => es.map(e => {
    const view = e.cloneNode(true);
    for (const mark of view.querySelectorAll('[fill], [stroke]')) {
      mark.removeAttribute('fill');
      mark.removeAttribute('stroke');
    }
    return view.outerHTML;
  }));
}

async function tables(page, selector) {
  const cells = await page.locator(selector).evaluateAll(es => es.map(e => e.textContent.trim()));
  assert.ok(cells.length > 0, 'published evidence tables are still reachable');
  return cells;
}

async function indigenous(page, base, lang, fixed, fallback) {
  await open(page, base, 'indigenous/' + (lang === 'fr' ? 'fr.html' : ''), lang, fallback);
  if (lang === 'fr') {
    return { tables: await tables(page, 'main table'), forms: await page.locator('main select').count() };
  }
  const plots = page.locator('#repChart>svg,#subChart>svg,#cmpChart>svg');
  await plots.first().waitFor({ state: 'visible' });
  const colors = await plots.evaluateAll(es => es.map(e => {
    const s = getComputedStyle(e.parentElement);
    return [e.parentElement.id, s.borderBlockStartWidth, s.borderBlockStartColor,
      [...new Set([...e.querySelectorAll('rect')].map(rect => getComputedStyle(rect).fill))].sort()];
  }));
  assert.equal(colors.length, 3);
  const expected = new Map([
    ['repChart', [red, blue]],
    ['subChart', [extra, 'rgb(37, 75, 112)', comparison, blue]],
    ['cmpChart', [red, blue]]
  ]);
  for (const [id, width, line, fills] of colors) {
    assert.deepEqual(fills, expected.get(id).sort(), id + ': distinct blue series; semantic red is untouched');
    assert.deepEqual([width, line], ['2px', divider], id + ': divider preserved');
  }
  const before = await geometry(plots);
  await page.locator('#repTier').selectOption('s');
  await page.locator('#repSort').selectOption('name');
  await page.locator('#subQ').selectOption('Q42');
  await page.locator('#cmpQ').selectOption('Q65');
  assert.equal(await plots.count(), 3, 'graphs remain after applying filters');
  const after = await geometry(plots);
  assert.notDeepEqual(before, after, 'filter actions update the plots');
  return {
    tables: await tables(page, 'main table'), before, after,
    summary: await page.locator('#repSummary').textContent(),
    downloads: [await csv(page.locator('#repFilteredCsv')), await csv(page.locator('#repCsv'))]
  };
}

async function black(page, base, lang, fixed, fallback) {
  await open(page, base, 'black/', lang, fallback);
  // Keep exact preservation of the nine legacy figures independent of the newer evidence sections.
  const figures = page.locator('#content figure:visible:not(#black-staffing-2025 figure):not(#dept-compare figure)');
  await figures.first().waitFor({ state: 'visible' });
  assert.equal(await figures.count(), 9);
  assert.deepEqual(await figures.evaluateAll(es => es.map(e => {
    const s = getComputedStyle(e);
    return [s.borderBlockStartWidth, s.borderBlockStartColor];
  })), Array.from({ length: 9 }, () => ['2px', divider]));
  const additional = page.locator('#black-staffing-2025-chart');
  if (await additional.count()) {
    assert.ok(await additional.isVisible(), 'the 2025 chart is open with the other charts');
    assert.deepEqual(await additional.evaluate(e => {
      const s = getComputedStyle(e);
      return [s.borderBlockStartWidth, s.borderBlockStartColor];
    }), ['2px', divider]);
  }
  if (fixed) {
    // The newer shared comparison has its own source and export tests. Do not count
    // its charts as legacy figures, but verify that neither new chart disappears.
    const charts = page.locator('#dept-compare figure.dc-chart');
    await page.locator('#dept-compare .bt-signal-list').waitFor({state: 'visible'});
    assert.equal(await charts.count(), 2, 'both department comparison charts are present');
    for (const chart of await charts.all()) {
      assert.ok(await chart.isVisible(), 'department comparison chart remains inline');
      assert.ok(await chart.locator('figcaption').innerText(), 'chart has a direct title');
      assert.ok(await chart.locator('.bt-bar-label').count() >= 2, 'chart labels remain visible');
      const downloads = chart.locator('button.bt-chart-download');
      assert.equal(await downloads.count(), 3, 'SVG, PNG and CSV chart downloads are present');
      const labels = lang === 'fr'
        ? ['Télécharger le graphique (SVG)', 'Télécharger le graphique (PNG)', 'Télécharger les lignes du graphique (CSV)']
        : ['Download chart (SVG)', 'Download chart (PNG)', 'Download chart rows (CSV)'];
      for (const label of labels) {
        const button = downloads.filter({hasText: label});
        assert.equal(await button.count(), 1, label + ': unique control');
        assert.ok(await button.isVisible(), label + ': visible control');
        assert.ok(await button.isEnabled(), label + ': enabled control');
      }
    }
  }
  const grouped = figures.locator('svg').filter({has:page.locator('polyline')});
  assert.equal(await grouped.count(), 2);
  const read = () => grouped.evaluateAll(es => es.map(svg=>[...svg.querySelectorAll('polyline')].map(l=>getComputedStyle(l).stroke)));
  assert.deepEqual(await read(), fallback
    ? [['rgb(27, 42, 65)',comparison,'rgb(143, 60, 30)'],[comparison,'rgb(27, 42, 65)']]
    : [[blue,comparison,extra],[comparison,blue]]);
  if (fixed && !fallback) {
    const root = page.locator('html');
    const initial = await root.getAttribute('data-theme');
    for (const [theme, expected] of [['dark', 'rgb(95, 135, 174)'], ['contrast', 'rgb(21, 78, 135)']]) {
      await root.evaluate((e, name) => e.setAttribute('data-theme', name), theme);
      const sets = await read();
      assert.equal(sets[0][1], expected, theme+': promotions remain distinct');
      assert.equal(sets[1][0], expected, theme+': comparison remains distinct');
      assert.ok(sets.every(values=>new Set(values).size===values.length), theme+': every series has its own colour');
    }
    await root.evaluate((e, name) => {
      if (name) e.setAttribute('data-theme', name);
      else e.removeAttribute('data-theme');
    }, initial);
  }
  const links = await page.locator('#content a[href]:not(#black-staffing-2025 a):not(#dept-compare a)').evaluateAll(es => es.map(e => {
    const href = e.getAttribute('href');
    return href.startsWith(location.origin+'/') ? href.slice(location.origin.length) : href;
  }));
  const downloads = [];
  for (const button of await page.locator('#content .black-table-download:visible').all()) {
    downloads.push(await csv(button));
  }
  assert.ok(downloads.length > 0);
  return { links, tables: await tables(page, '#content table:not(#black-staffing-2025 table):not(#dept-compare table)'), plots: await geometry(page.locator('#content figure:not(#black-staffing-2025 figure):not(#dept-compare figure) svg')), downloads };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.GCE_TEST_CHROMIUM || undefined });
  try {
    for (const lang of ['en', 'fr']) for (const width of [390, 1280]) {
      const p = await browser.newPage({ viewport: { width, height: 850 } });
      try {
        for (const check of [indigenous, black]) {
          const current = await check(p, primary, lang, true);
          if (baseline) {
            const original = await check(p, baseline, lang, false);
            assert.deepEqual(current, original, check.name + ': same evidence, scales, filters and exports');
          }
          console.log('PASS hub palette and preserved evidence:', check.name, lang, width);
        }
      } finally { await p.close(); }
    }
    if (process.env.GCE_PALETTE_VERIFY_FALLBACK === '1') {
      const p = await browser.newPage({ viewport: {width:390,height:850} });
      try {
        await p.route('**/assets/data-visuals.css*', r => r.abort());
        await indigenous(p, primary, 'en', true, true);
        await black(p, primary, 'en', true, true);
        console.log('PASS native blue palette with shared chart stylesheet unavailable');
      } finally { await p.close(); }
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
