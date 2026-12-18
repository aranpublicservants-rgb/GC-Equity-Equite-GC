'use strict';
// Lane E9: redirect-fallback landings carry the shared ARAN layers; redirects stay exact.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
const pages = [
  'accessibility-inclusion/duty-to-accommodate/accessibility.html',
  'accessibility-inclusion/duty-to-accommodate/get-help.html',
  'accessibility-inclusion/duty-to-accommodate/index.html',
  'accessibility-inclusion/index.html',
  'departments/dfo/index.html',
  'departments/dnd/index.html',
  'departments/index.html',
  'duty-to-accommodate/accessibility.html',
  'duty-to-accommodate/get-help.html',
  'equity-history/employee-networks/historical-research/index.html',
];
const destinations = [
  '../../duty-to-accommodate/accessibility.html',
  '../../duty-to-accommodate/get-help.html',
  '../../duty-to-accommodate/',
  '../duty-to-accommodate/',
  '../../dfo/',
  '../../dnd/',
  '../index.html',
  'index.html',
  'index.html',
  '../',
];

(async () => {
  pages.forEach((rel, i) => {
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.ok(html.includes('<body class="gce-aran gce-aran-pages gce-aran-late-route">'), `${rel} body class`);
    for (const layer of ['aran-shell.css?v=20261216-polish1','aran-design.css?v=20261214-shell2','aran-pages.css?v=20261216-polish2','aran-shell.js?v=20261216-brand1']) {
      assert.equal((html.match(new RegExp(layer.replace(/[.?]/g, '\\$&'), 'g')) || []).length, 1, `${rel} one ${layer}`);
    }
    assert.ok(html.includes(destinations[i]), `${rel} redirect destination preserved`);
    assert.ok(/<link rel="canonical"/.test(html), `${rel} canonical preserved`);
    assert.ok(/<h1[ >]/.test(html) && /<a [^>]*href=/.test(html), `${rel} bilingual fallback preserved`);
  });
  assert.ok(!fs.readFileSync(path.join(root, 'duty-to-accommodate/get-help.html'), 'utf8').includes('#b27725'), 'old non-ARAN focus colour removed');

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
      // JavaScript disabled keeps the redirect fallback visible for inspection.
      const ctx = await browser.newContext({viewport:{width,height:1000}, colorScheme:'dark', javaScriptEnabled:false});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${origin}${rel}?lang=${lang}`, {waitUntil:'domcontentloaded'});
      const state = await page.evaluate(() => {
        const h1 = document.querySelector('main h1, h1');
        const cs = h1 ? getComputedStyle(h1) : null;
        return {
          bodyClass: document.body.className,
          pagesLayer: !!document.querySelector('link[href*="aran-pages.css"]'),
          h1Visible: !!h1 && h1.getBoundingClientRect().height > 0,
          h1Color: cs && cs.color,
          fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          links: document.querySelectorAll('a[href]').length,
        };
      });
      assert.match(state.bodyClass, /gce-aran-pages/);
      assert.equal(state.pagesLayer, true);
      assert.equal(state.h1Visible, true, `${rel} heading ${lang} ${width}`);
      assert.equal(state.h1Color, 'rgb(23, 48, 68)', `${rel} ARAN ink under OS dark ${lang} ${width}`);
      assert.equal(state.fit, true, `${rel} fits ${lang} ${width}`);
      assert.ok(state.links > 0, `${rel} fallback links preserved`);
      await page.keyboard.press('Tab');
      assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', `${rel} keyboard focus`);
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS ARAN shell landing ${rel} ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
