'use strict';
// Lane E14: Barrier Finder uses the shared ARAN pages reading layer with the
// workspace layer, like Sources and Source Access. Content and tools unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};

const html = fs.readFileSync(path.join(root, 'barrier-finder.html'), 'utf8');
assert.ok(html.includes('class="gce-aran-workspace gce-aran-pages gcw-page"'), 'Barrier Finder body class');
assert.equal((html.match(/aran-workspace\.css\?v=20261213-all1/g) || []).length, 1, 'one aligned workspace layer');
assert.equal((html.match(/aran-pages\.css\?v=20261216-polish2/g) || []).length, 1, 'one ARAN pages layer');
assert.ok(html.indexOf('aran-workspace.css') < html.indexOf('aran-pages.css'), 'workspace layer before pages layer');
for (const id of ['bf-groups', 'bf-journey-table', 'bf-trend-table', 'bf-dept-year', 'bf-dept-size', 'bf-dept-find', 'bf-dept-below', 'bf-stage-table', 'bf-journey-csv', 'bf-journey-svg', 'bf-dept-csv', 'bf-stage-csv', 'next', 'method', 'sources']) {
  assert.ok(html.includes(`id="${id}"`), `Barrier Finder keeps #${id}`);
}
for (const href of ['data/barrier-finder/journey-2024-25.csv', 'data/tbs-departmental-representation-2017-2025.json', 'data/snps-2025-staffing-barrier-stages.csv', 'where-data-agree.html', 'barrier-comparisons/', 'staffing.html', 'explorer.html']) {
  assert.ok(html.includes(`href="${href}"`), `Barrier Finder keeps ${href}`);
}

(async () => {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith(prefix)) throw Error('outside');
      let rel = decodeURIComponent(url.pathname.slice(prefix.length));
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + path.sep)) throw Error('outside');
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'});
      res.end(await fsPromises.readFile(file));
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}${prefix}`;
  const browser = await chromium.launch({headless:true, executablePath:process.env.GCE_TEST_CHROMIUM || process.env.CHROME_PATH || undefined, args:['--no-sandbox']});
  try {
    for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
      const ctx = await browser.newContext({viewport:{width, height:1000}, colorScheme:'dark'});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${origin}barrier-finder.html?lang=${lang}`, {waitUntil:'domcontentloaded', timeout:60000});
      await page.waitForSelector('#bf-groups input', {timeout:60000});
      await page.waitForFunction(() => document.querySelectorAll('#bf-journey-body tr').length > 0, null, {timeout:60000});
      await page.waitForTimeout(500);
      const state = await page.evaluate(() => {
        const h1 = document.querySelector('#main h1');
        const cs = getComputedStyle(h1);
        const layers = [...document.querySelectorAll('link[rel="stylesheet"]')].map(el => el.getAttribute('href'));
        return {
          lang: document.documentElement.lang,
          bodyClass: document.body.className,
          layers,
          h1Visible: h1.getBoundingClientRect().height > 0,
          h1Color: cs.color,
          h1Weight: cs.fontWeight,
          h1LineHeight: cs.lineHeight,
          bodyBackgroundImage: getComputedStyle(document.body).backgroundImage,
          fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
          groups: document.querySelectorAll('#bf-groups input').length,
          journeyRows: document.querySelectorAll('#bf-journey-body tr').length,
          tables: document.querySelectorAll('#main table').length,
          downloadButtons: document.querySelectorAll('#bf-journey-csv,#bf-journey-svg,#bf-trend-csv,#bf-trend-svg,#bf-dept-csv,#bf-stage-csv').length,
          directDownloads: document.querySelectorAll('#main a[download]').length,
          nextLinks: document.querySelectorAll('#next a[data-bf-link]').length,
        };
      });
      assert.ok(state.lang.toLowerCase().startsWith(lang), `Barrier Finder language ${lang} ${width}: ${state.lang}`);
      assert.match(state.bodyClass, /gce-aran-workspace/);
      assert.match(state.bodyClass, /gce-aran-pages/);
      assert.ok(state.layers.some(h => h.includes('aran-workspace.css?v=20261213-all1')), 'workspace layer loaded');
      assert.ok(state.layers.some(h => h.includes('aran-pages.css?v=20261216-polish2')), 'pages layer loaded');
      assert.ok(state.layers.findIndex(h => h.includes('aran-workspace.css')) < state.layers.findIndex(h => h.includes('aran-pages.css')), 'layer order');
      assert.equal(state.h1Visible, true, `heading visible ${lang} ${width}`);
      assert.equal(state.h1Color, 'rgb(23, 48, 68)', `ARAN ink under OS dark ${lang} ${width}`);
      assert.ok(Number(state.h1Weight) >= 600, 'heading weight');
      assert.ok(state.bodyBackgroundImage.includes('linear-gradient'), 'ARAN light gradient under OS dark');
      assert.equal(state.fit, true, `page fits ${lang} ${width}`);
      assert.ok(state.groups >= 2, 'group controls present');
      assert.ok(state.journeyRows > 0, 'journey rows present');
      assert.equal(state.tables, 4, 'four evidence tables preserved');
      assert.equal(state.downloadButtons, 6, 'download buttons preserved');
      assert.ok(state.directDownloads >= 3, 'direct downloads preserved');
      assert.ok(state.nextLinks >= 4, 'next-step links preserved');
      assert.deepEqual(errors, [], `page errors ${lang} ${width}`);

      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2), true,
        `enlarged text fits ${lang} ${width}`);
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      await page.keyboard.press('Tab');
      assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', `keyboard focus ${lang} ${width}`);

      if (width === 390) {
        // Explicit dark and contrast choices still override the light ARAN layer.
        await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#main h1')).color), 'rgb(243, 247, 250)', `explicit dark heading ${lang}`);
        await page.evaluate(() => { document.documentElement.dataset.theme = 'contrast'; });
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#main h1')).color), 'rgb(0, 0, 0)', `explicit contrast heading ${lang}`);
        await page.evaluate(() => { delete document.documentElement.dataset.theme; });
      }
      await ctx.close();
      console.log(`PASS Barrier Finder ARAN pages ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
