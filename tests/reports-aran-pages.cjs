'use strict';
// Lane E16: Reports uses the shared ARAN pages reading layer with the
// workspace layer, like Sources, Source Access and Data Catalogue.
// Report content, tables and downloads are unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.xlsx':'application/octet-stream','.xls':'application/octet-stream','.docx':'application/octet-stream','.pdf':'application/pdf'};

const html = fs.readFileSync(path.join(root, 'reports.html'), 'utf8');
assert.ok(html.includes('class="gce-aran-workspace gce-aran-pages"'), 'Reports body class');
assert.equal((html.match(/aran-workspace\.css\?v=20261213-all1/g) || []).length, 1, 'one aligned workspace layer');
assert.equal((html.match(/aran-pages\.css\?v=20261216-polish2/g) || []).length, 1, 'one ARAN pages layer');
assert.ok(html.indexOf('aran-workspace.css') < html.indexOf('aran-pages.css'), 'workspace layer before pages layer');
for (const id of ['main', 'report-filters', 'report-search', 'report-scope', 'report-count', 'public-service', 'psc-original', 'psc-three-year-update-2022', 'psc-five-year-update-2024', 'tbs-2023-2024', 'oag-2023-report-5', 'report-empty', 'psc-departures-by-group', 'dataset-links', 'department-files', 'wave7-reports']) {
  assert.ok(html.includes(`id="${id}"`), `Reports keeps #${id}`);
}
for (const href of ['source-access.html', 'data/ee-reports/psc-promotion-rate-study-original-en.docx', 'data/ee-reports/psc-promotion-rate-study-original-fr.docx', 'data/ee-reports/oag-2023-report-5-inclusion-racialized-employees-en.pdf', 'data/ee-reports/oag-2023-report-5-inclusion-racialized-employees-fr.pdf']) {
  assert.ok(html.includes(`href="${href}"`), `Reports keeps ${href}`);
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
      await page.goto(`${origin}reports.html?lang=${lang}`, {waitUntil:'domcontentloaded', timeout:60000});
      await page.waitForFunction(() => document.querySelectorAll('#public-service .report-card').length > 0, null, {timeout:60000});
      await page.waitForTimeout(500);
      const state = await page.evaluate(() => {
        const h1 = document.querySelector('#main h1');
        const cs = getComputedStyle(h1);
        const layers = [...document.querySelectorAll('link[rel="stylesheet"]')].map(el => el.getAttribute('href'));
        const fits = selector => {
          const r = document.querySelector(selector).getBoundingClientRect();
          return r.left >= -2 && r.right <= document.documentElement.clientWidth + 2;
        };
        return {
          lang: document.documentElement.lang,
          bodyClass: document.body.className,
          layers,
          h1Text: h1.textContent.trim(),
          h1Visible: h1.getBoundingClientRect().height > 0,
          h1Color: cs.color,
          h1Weight: cs.fontWeight,
          bodyBackgroundImage: getComputedStyle(document.body).backgroundImage,
          fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
          controlsFit: ['#report-search', '#report-scope'].every(fits),
          cards: document.querySelectorAll('#main .report-card').length,
          tables: document.querySelectorAll('#main table').length,
          sections: document.querySelectorAll('#main section').length,
          downloads: document.querySelectorAll('#main a[download]').length,
          scopeOptions: document.querySelectorAll('#report-scope option').length,
          count: document.querySelector('#report-count').textContent.trim(),
        };
      });
      assert.ok(state.lang.toLowerCase().startsWith(lang), `Reports language ${lang} ${width}: ${state.lang}`);
      assert.match(state.bodyClass, /gce-aran-workspace/);
      assert.match(state.bodyClass, /gce-aran-pages/);
      assert.ok(state.layers.some(h => h.includes('aran-workspace.css?v=20261213-all1')), 'workspace layer loaded');
      assert.ok(state.layers.some(h => h.includes('aran-pages.css?v=20261216-polish2')), 'pages layer loaded');
      assert.ok(state.layers.findIndex(h => h.includes('aran-workspace.css')) < state.layers.findIndex(h => h.includes('aran-pages.css')), 'layer order');
      assert.equal(state.h1Visible, true, `heading visible ${lang} ${width}`);
      assert.match(state.h1Text, lang === 'fr' ? /Rapports sur l’équité/ : /Employment equity reports/);
      assert.equal(state.h1Color, 'rgb(23, 48, 68)', `ARAN ink under OS dark ${lang} ${width}`);
      assert.ok(Number(state.h1Weight) >= 600, 'heading weight');
      assert.ok(state.bodyBackgroundImage.includes('linear-gradient'), 'ARAN light gradient under OS dark');
      assert.equal(state.fit, true, `page fits ${lang} ${width}`);
      assert.equal(state.controlsFit, true, `report controls fit ${lang} ${width}`);
      assert.ok(state.cards >= 5, 'report cards present');
      assert.equal(state.tables, 14, 'report tables preserved');
      assert.ok(state.sections >= 9, 'report sections preserved');
      assert.ok(state.downloads >= 11, 'hosted report downloads preserved');
      assert.ok(state.scopeOptions >= 2, 'population filter preserved');
      assert.deepEqual(errors, [], `page errors ${lang} ${width}`);

      await page.fill('#report-search', '2023-2024');
      await page.waitForTimeout(300);
      const visibleCards = await page.evaluate(() => [...document.querySelectorAll('#main .report-card')].filter(el => !el.hidden && getComputedStyle(el).display !== 'none').length);
      assert.ok(visibleCards >= 1 && visibleCards <= state.cards, `search narrows or keeps cards ${lang} ${width}: ${visibleCards}`);
      await page.fill('#report-search', '');
      await page.waitForTimeout(300);

      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2), true,
        `enlarged text fits ${lang} ${width}`);
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      await page.keyboard.press('Tab');
      assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', `keyboard focus ${lang} ${width}`);

      if (width === 390) {
        await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#main h1')).color), 'rgb(243, 247, 250)', `explicit dark heading ${lang}`);
        await page.evaluate(() => { document.documentElement.dataset.theme = 'contrast'; });
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#main h1')).color), 'rgb(0, 0, 0)', `explicit contrast heading ${lang}`);
        await page.evaluate(() => { delete document.documentElement.dataset.theme; });
      }
      await ctx.close();
      console.log(`PASS Reports ARAN pages ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
