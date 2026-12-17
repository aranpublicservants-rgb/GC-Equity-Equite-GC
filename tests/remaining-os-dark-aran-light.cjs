'use strict';
// Lane E12: the remaining substantive pages keep the ARAN light default under OS dark.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};

const edited = [
  'racialized-racises/assets/early.js',
  'racialized-racises/assets/hub.js',
  'assets/department-depth.css',
  'source-access.html',
  'youth-and-students/index.html',
];
for (const file of edited) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  assert.ok(!text.includes('prefers-color-scheme'), `${file} no longer follows the operating system colour scheme`);
}
for (const file of ['racialized-racises/assets/early.js', 'racialized-racises/assets/hub.js']) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  assert.ok(text.includes('prefers-contrast: more'), `${file} keeps the explicit contrast preference`);
  assert.ok(text.includes("'contrast'") && text.includes("'light'"), `${file} defaults light, contrast explicit`);
}
const depthCss = fs.readFileSync(path.join(root, 'assets/department-depth.css'), 'utf8');
assert.ok(depthCss.includes('html[data-theme=dark] #gce-depth-root'), 'department depth explicit dark preserved');
assert.ok(depthCss.includes('@media print'), 'department depth print rules preserved');
for (const dept of ['dfo', 'dnd', 'isc']) {
  const html = fs.readFileSync(path.join(root, dept, 'index.html'), 'utf8');
  assert.equal((html.match(/department-depth\.css\?v=20261216-aran-light/g) || []).length, 1, `${dept} loads the new depth sheet`);
}
const racialized = fs.readFileSync(path.join(root, 'racialized-racises/index.html'), 'utf8');
assert.equal((racialized.match(/assets\/(early|hub)\.js\?v=20261216-aran-light/g) || []).length, 2, 'racialized loads both new scripts');
const youth = fs.readFileSync(path.join(root, 'youth-and-students/index.html'), 'utf8');
assert.ok(youth.includes('html[data-theme=dark] body'), 'youth explicit dark preserved');
const sourceAccess = fs.readFileSync(path.join(root, 'source-access.html'), 'utf8');
assert.ok(sourceAccess.includes('html[data-theme=dark] a'), 'source access explicit dark preserved');

const routes = [
  ['racialized', 'racialized-racises/', 'h1'],
  ['source access', 'source-access.html', '.sources li'],
  ['youth and students', 'youth-and-students/', 'h1'],
  ['DFO department depth', 'dfo/', '#gce-depth-root'],
];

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
    for (const [name, route, scope] of routes) {
      for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
        const ctx = await browser.newContext({viewport:{width, height:1000}, colorScheme:'dark'});
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(`${origin}${route}?lang=${lang}`, {waitUntil:'domcontentloaded', timeout:60000});
        await page.waitForSelector(scope, {timeout:60000});
        await page.waitForTimeout(700);
        const state = await page.evaluate(() => ({
          lang: document.documentElement.lang,
          theme: document.documentElement.dataset.theme || null,
          bodyBackground: getComputedStyle(document.body).backgroundColor,
          bodyColor: getComputedStyle(document.body).color,
          fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
          controls: document.querySelectorAll('button, input, select, textarea').length,
          tables: document.querySelectorAll('table').length,
        }));
        assert.ok(state.lang.toLowerCase().startsWith(lang), `${name} language ${lang} ${width}: ${state.lang}`);
        assert.notEqual(state.theme, 'dark', `${name} theme is not OS dark ${lang} ${width}`);
        assert.notEqual(state.bodyBackground, 'rgb(23, 33, 43)', `${name} body is not OS-dark navy ${lang} ${width}`);
        assert.notEqual(state.bodyBackground, 'rgb(20, 19, 23)', `${name} body is not OS-dark paper ${lang} ${width}`);
        assert.equal(state.fit, true, `${name} fits ${lang} ${width}`);
        assert.deepEqual(errors, [], `${name} page errors ${lang} ${width}`);

        if (width === 390) {
          await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
          await page.waitForTimeout(150);
          const dark = await page.evaluate(() => {
            const depth = document.querySelector('#gce-depth-root');
            return {
              bodyBackground: getComputedStyle(document.body).backgroundColor,
              depthCard: depth ? getComputedStyle(depth).getPropertyValue('--card').trim() : null,
            };
          });
          if (name === 'youth and students') {
            assert.equal(dark.bodyBackground, 'rgb(23, 33, 43)', 'youth explicit dark still darkens the body');
          }
          if (name === 'DFO department depth') {
            assert.equal(dark.depthCard, '#20343f', 'department depth explicit dark still applies');
          }
          if (name === 'racialized') {
            assert.equal(dark.bodyBackground, 'rgb(20, 19, 23)', 'racialized explicit dark still darkens the paper');
          }
          await page.evaluate(() => { document.documentElement.dataset.theme = 'contrast'; });
          await page.waitForTimeout(150);
          await page.evaluate(() => { delete document.documentElement.dataset.theme; });
          await page.keyboard.press('Tab');
          assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', `${name} keyboard focus moves ${lang}`);
        }
        await ctx.close();
        console.log(`PASS remaining OS-dark ARAN light ${name} ${lang} ${width}`);
      }
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
