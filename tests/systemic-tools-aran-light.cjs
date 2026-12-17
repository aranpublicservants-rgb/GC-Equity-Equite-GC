'use strict';
// Lane E11: the other systemic tools keep the exact ARAN light default.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};

const pages = [
  'systemic-change/decision-tools/index.html',
  'systemic-change/department-evidence-explorer/index.html',
  'systemic-change/equity-under-austerity/index.html',
  'systemic-change/invisible-work-project/index.html',
];
const routes = [
  ['decision equity check', 'systemic-change/decision-tools/?tool=decision-equity-check', '#main'],
  ['equity impact simulator', 'systemic-change/decision-tools/?tool=equity-impact-simulator', '#main'],
  ['manager equity toolkit', 'systemic-change/decision-tools/?tool=managers-equity-toolkit', '#main'],
  ['HR process toolkit', 'systemic-change/decision-tools/?tool=hr-process-toolkit', '#main'],
  ['department evidence explorer', 'systemic-change/department-evidence-explorer/', '#main'],
  ['equity under austerity', 'systemic-change/equity-under-austerity/', '#main'],
  ['invisible work project', 'systemic-change/invisible-work-project/', '#main'],
  ['embedded commitments tracker', 'call-to-action.html', '#tool-embed'],
];

for (const pagePath of pages) {
  const html = fs.readFileSync(path.join(root, pagePath), 'utf8');
  assert.equal((html.match(/gce-aran-light-tool/g) || []).length, 1, `${pagePath} opts in once`);
  assert.equal((html.match(/tools\.css\?v=20261216-systemic-aran-light/g) || []).length, 1, `${pagePath} loads the new tools.css`);
  for (const layer of ['aran-shell.css', 'aran-design.css', 'aran-pages.css', 'aran-shell.js']) {
    assert.ok(html.includes(layer), `${pagePath} keeps ${layer}`);
  }
}
const cta = fs.readFileSync(path.join(root, 'call-to-action.html'), 'utf8');
assert.equal((cta.match(/tools-embed\.css\?v=20261216-systemic-aran-light/g) || []).length, 1, 'Call to Action loads the new embed sheet');
const hub = fs.readFileSync(path.join(root, 'systemic-change/index.html'), 'utf8');
assert.ok(!hub.includes('gce-aran-light-tool'), 'Systemic Change hub keeps its separate treatment');
for (const cssPath of ['systemic-change/tools.css', 'systemic-change/tools-embed.css']) {
  const css = fs.readFileSync(path.join(root, cssPath), 'utf8');
  for (const token of ['color-scheme:light', '--panel:#fff', '--text:#173044', '--muted:#486174', '--line:#b9cad8', '--accent:#0a5795', '--head:#eaf3fb', '--soft:#f1f6f9', '--focus:#b23844', 'background:#2d6099']) {
    assert.ok(css.includes(token), `${cssPath} exact ARAN token ${token}`);
  }
  assert.ok(css.includes('html[data-theme=dark]'), `${cssPath} explicit dark choice preserved`);
  assert.ok(css.includes('@media print') || cssPath.endsWith('tools-embed.css'), `${cssPath} print rules preserved`);
}
const toolsCss = fs.readFileSync(path.join(root, 'systemic-change/tools.css'), 'utf8');
assert.ok(toolsCss.includes('[data-tool=global-public-service-equity]'), 'PR 1469 Global scope preserved');
assert.ok(toolsCss.includes('body.gce-aran-light-tool'), 'other tools use the shared opt-in class');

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
        const separator = route.includes('?') ? '&' : '?';
        await page.goto(`${origin}${route}${separator}lang=${lang}`, {waitUntil:'domcontentloaded', timeout:60000});
        await page.waitForSelector(`${scope} .panel, ${scope} .item, ${scope} .card`, {timeout:60000});
        await page.waitForTimeout(700);
        const state = await page.evaluate(scopeSelector => {
          const scopeEl = document.querySelector(scopeSelector);
          const visible = el => {
            if (!el) return false;
            const style = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
          };
          const panel = [...scopeEl.querySelectorAll('.panel, .item, .card')].find(visible);
          const primary = [...scopeEl.querySelectorAll('button.primary, #rec-build')].find(visible);
          const link = [...scopeEl.querySelectorAll('a[href]')].find(el => visible(el) && el.getAttribute('role') !== 'tab');
          const varsEl = scopeSelector === '#tool-embed' ? scopeEl : document.body;
          return {
            lang: document.documentElement.lang,
            panelBackground: panel ? getComputedStyle(panel).backgroundColor : null,
            panelColor: panel ? getComputedStyle(panel).color : null,
            accent: getComputedStyle(varsEl).getPropertyValue('--accent').trim(),
            linkColor: link ? getComputedStyle(link).color : null,
            primaryBackground: primary ? getComputedStyle(primary).backgroundColor : null,
            fit: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
            controls: scopeEl.querySelectorAll('button, input, select, textarea').length,
            tables: scopeEl.querySelectorAll('table').length,
          };
        }, scope);
        assert.equal(state.lang, lang, `${name} language ${lang} ${width}`);
        assert.equal(state.panelBackground, 'rgb(255, 255, 255)', `${name} white panel under OS dark ${lang} ${width}`);
        assert.equal(state.panelColor, 'rgb(23, 48, 68)', `${name} ARAN ink under OS dark ${lang} ${width}`);
        assert.equal(state.accent, '#0a5795', `${name} ARAN link variable ${lang} ${width}`);
        if (state.linkColor) assert.notEqual(state.linkColor, 'rgb(134, 220, 224)', `${name} no turquoise link ${lang} ${width}`);
        if (state.primaryBackground) assert.equal(state.primaryBackground, 'rgb(45, 96, 153)', `${name} ARAN primary button ${lang} ${width}`);
        assert.equal(state.fit, true, `${name} fits ${lang} ${width}`);
        assert.ok(state.controls > 0, `${name} controls preserved ${lang} ${width}`);
        assert.deepEqual(errors, [], `${name} page errors ${lang} ${width}`);

        if (width === 390) {
          await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
          await page.waitForTimeout(100);
          const dark = await page.evaluate(scopeSelector => {
            const scopeEl = document.querySelector(scopeSelector);
            const panel = [...scopeEl.querySelectorAll('.panel, .item, .card')].find(el => {
              const rect = el.getBoundingClientRect();
              return rect.width > 0 && rect.height > 0 && getComputedStyle(el).display !== 'none';
            });
            return panel ? getComputedStyle(panel).backgroundColor : null;
          }, scope);
          assert.notEqual(dark, 'rgb(255, 255, 255)', `${name} explicit dark still changes the panel ${lang}`);
          await page.evaluate(() => { document.documentElement.dataset.theme = 'contrast'; });
          await page.waitForTimeout(100);
          const contrastAccent = await page.evaluate(scopeSelector => {
            const varsEl = scopeSelector === '#tool-embed' ? document.querySelector(scopeSelector) : document.body;
            return getComputedStyle(varsEl).getPropertyValue('--accent').trim();
          }, scope);
          assert.notEqual(contrastAccent, '#86dce0', `${name} explicit contrast is not OS-dark turquoise ${lang}`);
          await page.evaluate(() => { delete document.documentElement.dataset.theme; });
          await page.keyboard.press('Tab');
          assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY', `${name} keyboard focus moves ${lang}`);
        }
        await ctx.close();
        console.log(`PASS systemic tool ARAN light ${name} ${lang} ${width}`);
      }
    }
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
