'use strict';
// Lane E13: the Website Directory keeps the exact ARAN light default under OS dark,
// including when no display controls are present. Explicit dark stays available.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};

const directory = fs.readFileSync(path.join(root, 'website-directory/index.html'), 'utf8');
assert.ok(!directory.includes('prefers-color-scheme'), 'directory no longer follows the operating system colour scheme');
assert.ok(!directory.includes('body:not(:has(.gce-display-controls))'), 'no-controls OS-dark fallback removed');
assert.ok(directory.includes('html[data-theme=dark] body,html[data-gce-display-theme=dark] body{background:#17212b;color:#f4f4f4}'), 'explicit dark body preserved');
assert.ok(directory.includes('html[data-theme=dark] a,html[data-gce-display-theme=dark] a{color:#a5d9ff}'), 'explicit dark links preserved');
for (const id of ['route-query', 'route-group', 'route-reset', 'route-count', 'route-list', 'community-resources']) {
  assert.ok(directory.includes(`id="${id}"`), `directory keeps #${id}`);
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
      await page.goto(`${origin}website-directory/?lang=${lang}`, {waitUntil:'domcontentloaded', timeout:60000});
      await page.waitForSelector('#route-query', {timeout:60000});
      await page.waitForFunction(() => /\d/.test(document.getElementById('route-count').textContent), null, {timeout:60000});
      await page.waitForTimeout(700);
      const state = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        theme: document.documentElement.dataset.theme || null,
        displayTheme: document.documentElement.dataset.gceDisplayTheme || null,
        bodyBackground: getComputedStyle(document.body).backgroundColor,
        bodyColor: getComputedStyle(document.body).color,
        fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
        routeCount: document.getElementById('route-count').textContent,
        controls: document.querySelectorAll('button, input, select, textarea').length,
      }));
      assert.ok(state.lang.toLowerCase().startsWith(lang), `directory language ${lang} ${width}: ${state.lang}`);
      assert.notEqual(state.theme, 'dark', `directory theme is not OS dark ${lang} ${width}`);
      assert.notEqual(state.displayTheme, 'dark', `directory display theme is not OS dark ${lang} ${width}`);
      assert.notEqual(state.bodyBackground, 'rgb(23, 33, 43)', `directory body is not OS-dark navy ${lang} ${width}`);
      assert.equal(state.fit, true, `directory fits ${lang} ${width}`);
      assert.ok(state.controls >= 3, `directory controls present ${lang} ${width}`);
      assert.deepEqual(errors, [], `directory page errors ${lang} ${width}`);

      // The removed fallback applied only with no display controls: prove that case stays light.
      await page.evaluate(() => document.querySelectorAll('.gce-display-controls').forEach(el => el.remove()));
      await page.waitForTimeout(150);
      const noControls = await page.evaluate(() => ({
        bodyBackground: getComputedStyle(document.body).backgroundColor,
        linkColor: getComputedStyle(document.querySelector('#route-list a, main a')).color,
      }));
      assert.notEqual(noControls.bodyBackground, 'rgb(23, 33, 43)', `no-controls body stays light ${lang} ${width}`);
      assert.notEqual(noControls.linkColor, 'rgb(165, 217, 255)', `no-controls links stay light-theme ${lang} ${width}`);

      if (width === 390) {
        // Directory search still filters and resets.
        const before = await page.evaluate(() => document.getElementById('route-count').textContent);
        await page.fill('#route-query', 'promotion');
        await page.waitForTimeout(300);
        const filtered = await page.evaluate(() => document.getElementById('route-count').textContent);
        assert.notEqual(filtered, before, `directory search filters ${lang}`);
        await page.click('#route-reset');
        await page.waitForTimeout(300);
        assert.equal(await page.evaluate(() => document.getElementById('route-query').value), '', `directory reset clears ${lang}`);

        // Explicit dark choices still darken body and links.
        for (const attr of ['theme', 'gceDisplayTheme']) {
          await page.evaluate(a => { document.documentElement.dataset[a] = 'dark'; }, attr);
          await page.waitForTimeout(150);
          const dark = await page.evaluate(() => ({
            bodyBackground: getComputedStyle(document.body).backgroundColor,
            linkColor: getComputedStyle(document.querySelector('#route-list a, main a')).color,
          }));
          assert.equal(dark.bodyBackground, 'rgb(23, 33, 43)', `explicit dark body ${attr} ${lang}`);
          assert.equal(dark.linkColor, 'rgb(165, 217, 255)', `explicit dark links ${attr} ${lang}`);
          await page.evaluate(a => { delete document.documentElement.dataset[a]; }, attr);
        }
        await page.keyboard.press('Tab');
        assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', `directory keyboard focus moves ${lang}`);
      }
      await ctx.close();
      console.log(`PASS website-directory ARAN light ${lang} ${width}`);
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
