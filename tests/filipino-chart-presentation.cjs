/* Run against a local preview, optionally with an unmodified baseline preview. */
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const primary = process.env.GCE_TEST_BASE || 'http://127.0.0.1:8395/';
const baseline = process.env.GCE_FILIPINO_BASELINE;
const kinds = ['representation', 'salary', 'occupation', 'department', 'age', 'tenure'];
const chartSelector = '.chart-box:has(>.bar-row),#interactiveChart:has(#chartBars>.chart-row),#overview .comparison[role="img"]:has(>.comparison-row)';
const route = 'communities/filipino/';

async function check(base, page, lang, fixed) {
  const u = new URL(route, base);
  u.searchParams.set('lang', lang);
  const response = await page.goto(u.href, { waitUntil: 'load' });
  assert.equal(response.status(), 200, String(u));
  const picker = page.locator('#datasetSelect');
  await picker.waitFor({ state: 'visible' });
  assert.equal(await page.locator('html').getAttribute('lang'), lang === 'en' ? 'en-CA' : 'fr-CA');
  assert.deepEqual(await picker.locator('option').evaluateAll(es => es.map(e => e.value)), kinds);
  const all = page.locator(chartSelector).and(page.locator(':visible'));
  assert.equal(await all.count(), 5, 'exactly five open evidence charts in either language');
  if (fixed) {
    assert.deepEqual(await all.evaluateAll(es => es.map(e => {
      const s = getComputedStyle(e);
      return [s.borderBlockStartWidth, s.borderBlockStartColor];
    })), Array.from({ length: 5 }, () => ['2px', 'rgb(178, 56, 68)']));
  }
  const staticChartSnapshot = await page.locator(
    '.chart-box:visible .bar-row, #overview .comparison[role="img"]:visible .comparison-row'
  ).evaluateAll(es => es.map(e => [e.textContent.trim(), [...e.querySelectorAll('[style]')].map(s => s.getAttribute('style'))]));
  assert.equal(staticChartSnapshot.length, 16, 'three mini charts and the two-bar summary');
  const staticTableSnapshot = await page.locator('main section:not(:has(#interactiveChart)) table:visible')
    .evaluateAll(es => es.map(e => e.textContent.trim()));
  assert.ok(staticTableSnapshot.length >= 3, 'published tables remain open');
  const serial = { staticChartSnapshot, staticTableSnapshot, results: {} };
  for (const kind of kinds) {
    await picker.selectOption(kind);
    const rows = page.locator('#chartBars>.chart-row');
    const bars = rows.locator('span.chart-fill');
    const data = page.locator('#explorerTable tbody tr');
    const details = await bars.evaluateAll(es => es.map(e => {
      const rect = e.getBoundingClientRect();
      return { fill: e.style.width, w: rect.width, h: rect.height };
    }));
    assert.ok(details.length > 0, kind);
    assert.equal(details.length, await data.count(), kind);
    if (fixed) assert.ok(details.every(e => e.w > 0 && e.h > 0), kind + ' every plotted bar has geometry');
    // Exercise the download action and capture exactly what goes to the browser,
    // without repeated automatic-download prompts in the test browser.
    const action = page.locator('#explorerDownload');
    await action.waitFor({ state: 'visible' });
    const download = await action.evaluate(async button => {
      let blob;
      let filename;
      const nativeCreate = URL.createObjectURL;
      const listen = event => {
        const a = event.target.closest('a[download]');
        if (a && blob && a.href.startsWith('blob:')) {
          filename = a.download;
          event.preventDefault();
        }
      };
      URL.createObjectURL = object => {
        blob = object;
        return nativeCreate.call(URL, object);
      };
      document.addEventListener('click', listen, true);
      try {
        button.click();
      } finally {
        URL.createObjectURL = nativeCreate;
        document.removeEventListener('click', listen, true);
      }
      return { filename, bytes: blob ? Array.from(new Uint8Array(await blob.arrayBuffer())) : [] };
    });
    const bytes = Buffer.from(download.bytes).toString('base64');
    assert.ok(bytes.length > 24 && download.filename?.endsWith('.csv'), kind);
    serial.results[kind] = {
      computedWidths: details.map(e => e.fill),
      tableValues: await data.allTextContents(),
      filename: download.filename,
      bytes
    };
  }
  return serial;
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.GCE_TEST_CHROMIUM || undefined });
  try {
    for (const lang of ['en', 'fr']) for (const width of [390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      try {
        const actual = await check(primary, page, lang, true);
        if (baseline) {
          const original = await check(baseline, page, lang, false);
          assert.deepEqual(actual, original, 'chart labels, widths, table values and six CSV files match the original byte for byte');
        }
        console.log('PASS Filipino charts, tables and six CSV files:', lang, width);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
