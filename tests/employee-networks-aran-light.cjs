'use strict';
// Lane E8: Employee Networks keeps the ARAN light default under an OS dark preference.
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
  const html = fs.readFileSync(path.join(root, 'equity-history/employee-networks/index.html'), 'utf8');
  assert.equal(html.includes('@media(prefers-color-scheme:dark)'), false, 'OS dark override removed');
  assert.equal(html.includes("matchMedia('(prefers-color-scheme:dark)')"), false, 'theme toggle defaults light');
  for (const token of ['--bg:#f1f6f9','--ink:#173044','--muted:#486174','--line:#b9cad8','--accent:#0a5795']) {
    assert.ok(html.includes(token), `exact ARAN token ${token}`);
  }
  assert.ok(html.includes('html[data-theme=dark]'), 'explicit dark choice preserved');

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
      await page.goto(`${origin}equity-history/employee-networks/?lang=${lang}`, {waitUntil:'domcontentloaded'});
      await page.waitForTimeout(1200);
      const state = await page.evaluate(() => {
        const entry = document.querySelector('main .entry, main .panel');
        const h1 = document.querySelector('h1');
        const cs = getComputedStyle(entry);
        return {
          lang: document.documentElement.lang,
          entryBackground: cs.backgroundColor,
          entryColor: cs.color,
          h1Visible: !!h1 && h1.getBoundingClientRect().height > 0,
          fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          tables: document.querySelectorAll('table').length,
          links: document.querySelectorAll('a[href]').length,
        };
      });
      assert.equal(state.entryBackground, 'rgb(255, 255, 255)', `light card under OS dark ${lang} ${width}`);
      assert.equal(state.entryColor, 'rgb(23, 48, 68)', `ARAN ink under OS dark ${lang} ${width}`);
      assert.equal(state.h1Visible, true);
      assert.equal(state.fit, true, `page fits ${lang} ${width}`);
      assert.ok(state.tables >= 5 && state.links >= 400, 'evidence and links preserved');
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      const dark = await page.evaluate(() => getComputedStyle(document.querySelector('main .entry, main .panel')).backgroundColor);
      assert.equal(dark, 'rgb(28, 41, 54)', 'explicit dark choice still works');
      await page.evaluate(() => { delete document.documentElement.dataset.theme; document.documentElement.style.fontSize = '200%'; });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        `enlarged text fits ${lang} ${width}`);
      await page.keyboard.press('Tab');
      assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', 'keyboard focus moves');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS employee networks ARAN light ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
