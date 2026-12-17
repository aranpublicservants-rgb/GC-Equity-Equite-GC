'use strict';
// Lane E8: Call to Action and Branch Equity use the shared ARAN pages reading layer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const pages = ['call-to-action.html', 'branch-equity.html'];

(async () => {
  for (const rel of pages) {
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(html.includes('class="gce-aran-workspace gce-aran-pages gcw-page"'), `${rel} body class`);
    assert.equal((html.match(/aran-pages\.css\?v=20261216-polish2/g) || []).length, 1, `${rel} one pages layer`);
    assert.ok(html.indexOf('aran-workspace.css') < html.indexOf('aran-pages.css'), `${rel} layer order`);
  }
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
    for (const rel of pages) for (const lang of ['en','fr']) for (const width of [320,390,1280]) {
      const ctx = await browser.newContext({viewport:{width,height:1000}, colorScheme:'dark'});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${origin}${rel}?lang=${lang}`, {waitUntil:'domcontentloaded'});
      await page.waitForTimeout(1500);
      const state = await page.evaluate(() => {
        const h1 = document.querySelector('#main h1, main h1, h1');
        const cs = h1 ? getComputedStyle(h1) : null;
        return {
          bodyClass: document.body.className,
          pagesLayer: !!document.querySelector('link[href*="aran-pages.css"]'),
          h1Visible: !!h1 && h1.getBoundingClientRect().height > 0,
          h1Color: cs && cs.color,
          h1Weight: cs && cs.fontWeight,
          fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          links: document.querySelectorAll('a[href]').length,
          controls: document.querySelectorAll('button,select,input').length,
        };
      });
      assert.match(state.bodyClass, /gce-aran-pages/);
      assert.equal(state.pagesLayer, true);
      assert.equal(state.h1Visible, true, `${rel} heading ${lang} ${width}`);
      assert.equal(state.h1Color, 'rgb(23, 48, 68)', `${rel} ARAN ink under OS dark ${lang} ${width}`);
      assert.ok(Number(state.h1Weight) >= 600, `${rel} heading weight`);
      assert.equal(state.fit, true, `${rel} fits ${lang} ${width}`);
      assert.ok(state.links > 0, `${rel} links preserved`);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        `${rel} enlarged text fits ${lang} ${width}`);
      await page.keyboard.press('Tab');
      assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', `${rel} keyboard focus`);
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS workspace ARAN pages ${rel} ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
