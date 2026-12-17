'use strict';
// Lane E15: Data Catalogue uses the shared ARAN pages reading layer with the
// workspace layer, like Sources and Source Access. Catalogue content unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.xlsx':'application/octet-stream','.xls':'application/octet-stream','.docx':'application/octet-stream'};

const html = fs.readFileSync(path.join(root, 'data-catalogue.html'), 'utf8');
assert.ok(html.includes('class="gce-aran-workspace gce-aran-pages"'), 'Data Catalogue body class');
assert.equal((html.match(/aran-workspace\.css\?v=20261213-all1/g) || []).length, 1, 'one aligned workspace layer');
assert.equal((html.match(/aran-pages\.css\?v=20261216-polish2/g) || []).length, 1, 'one ARAN pages layer');
assert.ok(html.indexOf('aran-workspace.css') < html.indexOf('aran-pages.css'), 'workspace layer before pages layer');
for (const id of ['main', 'catalogue-results', 'q', 'family', 'catalogue-advanced', 'group', 'use', 'scope', 'kind', 'access', 'reset', 'download', 'language', 'count', 'availability', 'records', 'prev', 'page', 'next', 'summary', 'catalogue-references', 'catalogue-related-links', 'additional-source-downloads']) {
  assert.ok(html.includes(`id="${id}"`), `Data Catalogue keeps #${id}`);
}
for (const href of ['index.html', 'reports.html', 'source-access.html', 'data/public-source-archive-2026-11-24/pses2011-overall.csv']) {
  assert.ok(html.includes(`href="${href}"`), `Data Catalogue keeps ${href}`);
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
      const ctx = await browser.newContext({viewport:{width, height:1000}, colorScheme:'dark', acceptDownloads:true});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${origin}data-catalogue.html?lang=${lang}`, {waitUntil:'domcontentloaded', timeout:60000});
      await page.waitForFunction(() => document.querySelectorAll('#records tr').length > 0 && !document.querySelector('#download').disabled, null, {timeout:60000});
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
          controlsFit: ['#q', '#family', '#reset', '#download', '#language'].every(fits),
          rows: document.querySelectorAll('#records tr').length,
          tables: document.querySelectorAll('#main table').length,
          selects: document.querySelectorAll('#main select').length,
          familyOptions: document.querySelectorAll('#family option').length,
          count: document.querySelector('#count').textContent.trim(),
          pageText: document.querySelector('#page').textContent.trim(),
          relatedLinks: document.querySelectorAll('#catalogue-related-links a').length,
          archivedDownloads: document.querySelectorAll('#additional-source-downloads a[download]').length,
          firstRecordId: (document.querySelector('#records tr')?.textContent.match(/GC-\d{4}/) || [])[0] || '',
        };
      });
      assert.ok(state.lang.toLowerCase().startsWith(lang), `Data Catalogue language ${lang} ${width}: ${state.lang}`);
      assert.match(state.bodyClass, /gce-aran-workspace/);
      assert.match(state.bodyClass, /gce-aran-pages/);
      assert.ok(state.layers.some(h => h.includes('aran-workspace.css?v=20261213-all1')), 'workspace layer loaded');
      assert.ok(state.layers.some(h => h.includes('aran-pages.css?v=20261216-polish2')), 'pages layer loaded');
      assert.ok(state.layers.findIndex(h => h.includes('aran-workspace.css')) < state.layers.findIndex(h => h.includes('aran-pages.css')), 'layer order');
      assert.equal(state.h1Visible, true, `heading visible ${lang} ${width}`);
      assert.match(state.h1Text, lang === 'fr' ? /Trouver et télécharger/ : /Find and download/);
      assert.equal(state.h1Color, 'rgb(23, 48, 68)', `ARAN ink under OS dark ${lang} ${width}`);
      assert.ok(Number(state.h1Weight) >= 600, 'heading weight');
      assert.ok(state.bodyBackgroundImage.includes('linear-gradient'), 'ARAN light gradient under OS dark');
      assert.equal(state.fit, true, `page fits ${lang} ${width}`);
      assert.equal(state.controlsFit, true, `catalogue controls fit ${lang} ${width}`);
      assert.ok(state.rows > 0, 'catalogue rows present');
      assert.equal(state.tables, 1, 'catalogue table preserved');
      assert.equal(state.selects, 6, 'catalogue filters preserved');
      assert.ok(state.familyOptions > 1, 'theme options loaded');
      assert.match(state.count, lang === 'fr' ? /fiches sur/ : /catalogue records/);
      assert.match(state.pageText, lang === 'fr' ? /^Page 1 sur / : /^Page 1 of /);
      assert.equal(state.relatedLinks, 3, 'related links preserved');
      assert.ok(state.archivedDownloads >= 10, 'archived downloads preserved');
      assert.deepEqual(errors, [], `page errors ${lang} ${width}`);

      if (state.firstRecordId) {
        await page.fill('#q', state.firstRecordId);
        await page.waitForFunction(() => /^1(?:\s| fiches)/.test(document.querySelector('#count').textContent.trim()), null, {timeout:10000});
        await page.click('#reset');
        await page.waitForFunction(() => document.querySelector('#q').value === '' && document.querySelectorAll('#records tr').length > 1, null, {timeout:10000});
      }
      if (await page.locator('#next').isEnabled()) {
        await page.click('#next');
        await page.waitForFunction(() => /^Page 2(?: of | sur )/.test(document.querySelector('#page').textContent.trim()), null, {timeout:10000});
        await page.click('#prev');
        await page.waitForFunction(() => /^Page 1(?: of | sur )/.test(document.querySelector('#page').textContent.trim()), null, {timeout:10000});
      }
      const downloadPromise = page.waitForEvent('download', {timeout:30000});
      await page.click('#download');
      const download = await downloadPromise;
      assert.equal(download.suggestedFilename(), 'gc-equity-sources.csv', 'filtered catalogue CSV filename');
      const downloadPath = await download.path();
      const csv = fs.readFileSync(downloadPath, 'utf8');
      assert.ok(csv.includes('"id","name","publisher","period","format","scope","kind","source","access"'), 'filtered catalogue CSV header');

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
      console.log(`PASS Data Catalogue ARAN pages ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
