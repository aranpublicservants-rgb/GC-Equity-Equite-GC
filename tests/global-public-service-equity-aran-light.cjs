'use strict';
// Lane E10: Global Public Service Equity keeps the exact ARAN light default.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};

(async () => {
  const pagePath = 'systemic-change/global-public-service-equity/index.html';
  const html = fs.readFileSync(path.join(root, pagePath), 'utf8');
  const css = fs.readFileSync(path.join(root, 'systemic-change/tools.css'), 'utf8');
  assert.ok(html.includes('<body class="gce-aran gce-aran-pages gce-aran-late-route">'), 'ARAN body classes preserved');
  for (const layer of ['aran-shell.css?v=20261216-polish1','aran-design.css?v=20261214-shell2','aran-pages.css?v=20261216-polish2','aran-shell.js?v=20261216-brand1','tools.css?v=20261216-global-aran-light']) {
    assert.equal((html.match(new RegExp(layer.replace(/[.?]/g, '\\$&'), 'g')) || []).length, 1, `one ${layer}`);
  }
  assert.equal((html.match(/class="gce-global-skip" href="#main"/g) || []).length, 1, 'PR 1454 static skip link preserved');
  assert.ok(html.includes('<main id="main" tabindex="-1">'), 'skip target preserved');
  for (const token of ['color-scheme:light','--panel:#fff','--text:#173044','--muted:#486174','--line:#b9cad8','--accent:#0a5795','--soft:#f1f6f9','background:#2d6099']) {
    assert.ok(css.includes(token), `exact ARAN token ${token}`);
  }
  assert.ok(css.includes('[data-tool=global-public-service-equity]'), 'light default is scoped to this tool');
  assert.ok(css.includes('html[data-theme=dark]'), 'explicit dark choice preserved');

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
  const browser = await chromium.launch({headless:true, executablePath:process.env.GCE_TEST_CHROMIUM || undefined});
  try {
    for (const lang of ['en','fr']) for (const width of [320,390,1280]) {
      const ctx = await browser.newContext({viewport:{width,height:1000}, colorScheme:'dark'});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${origin}systemic-change/global-public-service-equity/?lang=${lang}`, {waitUntil:'domcontentloaded'});
      await page.waitForSelector('#main .panel', {timeout:10000});
      await page.waitForTimeout(500);
      const state = await page.evaluate(() => {
        const panel = document.querySelector('#main .panel');
        const item = document.querySelector('#main .item');
        const link = document.querySelector('#main .sources a');
        const h1 = document.querySelector('h1');
        return {
          lang: document.documentElement.lang,
          panelBackground: getComputedStyle(panel).backgroundColor,
          panelColor: getComputedStyle(panel).color,
          itemBackground: item ? getComputedStyle(item).backgroundColor : null,
          linkColor: link ? getComputedStyle(link).color : null,
          h1Color: getComputedStyle(h1).color,
          h1Weight: getComputedStyle(h1).fontWeight,
          fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          tables: document.querySelectorAll('#main table').length,
          selects: document.querySelectorAll('#main select').length,
          skipLinks: document.querySelectorAll('a.gce-global-skip[href="#main"]').length,
        };
      });
      assert.equal(state.lang, lang);
      assert.equal(state.panelBackground, 'rgb(255, 255, 255)', `white panel under OS dark ${lang} ${width}`);
      assert.equal(state.panelColor, 'rgb(23, 48, 68)', `ARAN ink under OS dark ${lang} ${width}`);
      assert.equal(state.itemBackground, 'rgb(255, 255, 255)', `white card under OS dark ${lang} ${width}`);
      assert.equal(state.linkColor, 'rgb(10, 87, 149)', `ARAN link blue under OS dark ${lang} ${width}`);
      assert.equal(state.h1Color, 'rgb(23, 48, 68)', `ARAN heading ink ${lang} ${width}`);
      assert.equal(state.h1Weight, '650', `ARAN heading weight ${lang} ${width}`);
      assert.equal(state.fit, true, `page fits ${lang} ${width}`);
      assert.ok(state.tables >= 2 && state.selects >= 2, 'evidence tables and controls preserved');
      assert.equal(state.skipLinks, 1, 'one shared skip link with JavaScript');
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      const dark = await page.evaluate(() => getComputedStyle(document.querySelector('#main .panel')).backgroundColor);
      assert.equal(dark, 'rgb(23, 39, 51)', 'explicit dark choice still works');
      await page.evaluate(() => { delete document.documentElement.dataset.theme; document.documentElement.style.fontSize = '200%'; });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        `enlarged text fits ${lang} ${width}`);
      await page.keyboard.press('Tab');
      assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', 'keyboard focus moves');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS global public service equity ARAN light ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
