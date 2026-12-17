const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
assert.equal(fs.existsSync(path.join(root, 'recourse/fr/index.html')), false, 'retired French Recourse alias must stay deleted');
const publicAddresses = JSON.parse(fs.readFileSync(path.join(root, 'data/public-addresses.json'), 'utf8')).addresses;
assert.equal(publicAddresses.includes('recourse/fr/'), false);
assert.equal(publicAddresses.includes('equity.html'), false);
const guideRoot = process.env.GCE_RECOURSE_GUIDE_ROOT ? path.resolve(process.env.GCE_RECOURSE_GUIDE_ROOT) : null;
const prefix = '/GC-Equity-Equite-GC/';
const guide = prefix + 'recourse/';
const requested = [];
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  requested.push(pathname);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!guideRoot && pathname === guide) return res.end('<html lang="fr"><h1>Recours</h1><section id="union"></section><section id="deadlines"></section>');
  if (pathname === prefix) return res.end('<h1>GC Equity</h1>');
  if (guideRoot && pathname.startsWith(prefix)) {
    let file = path.resolve(guideRoot, pathname.slice(prefix.length));
    if (file.startsWith(guideRoot + path.sep)) {
      try {
        if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        const bytes = fs.readFileSync(file);
        const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
        res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
        return res.end(bytes);
      } catch { /* fall through to 404 */ }
    }
  }
  res.writeHead(404).end('');
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    const executablePath = process.env.GCE_CHROMIUM_EXECUTABLE;
    browser = await chromium.launch(executablePath ? { executablePath } : {});
    for (const width of [320, 1280]) {
      for (const [entry, query, fragment, expected] of [
        [guide, '?lang=fr&topic=racisme&ref=Jean%20Luc&ref=final', '#union',
          [['lang', 'fr'], ['topic', 'racisme'], ['ref', 'Jean Luc'], ['ref', 'final']]],
        [guide, '?lang=fr&label=caf%C3%A9%2F50%25&empty=', '#deadlines',
          [['lang', 'fr'], ['label', 'café/50%'], ['empty', '']]],
        [guide, '?lang=fr', '', [['lang', 'fr']]]
      ]) {
        const context = await browser.newContext({ viewport: { width, height: 800 } });
        await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
        const page = await context.newPage();
        await page.goto(base + prefix);
        await page.goto(base + entry + query + fragment).catch(error => {
          if (!String(error).includes('ERR_ABORTED')) throw error;
        });
        await page.waitForURL(url => url.pathname === guide);
        const dest = new URL(page.url());
        assert.equal(dest.origin, base);
        assert.equal(dest.hash, fragment);
        assert.deepEqual([...dest.searchParams], expected);
        await page.waitForFunction(() => document.documentElement.lang === 'fr');
        if (guideRoot) assert.match(await page.locator('#t-hero').innerText(), /Comprendre vos recours au travail/i);
        if (fragment) assert.equal(await page.locator(fragment).count(), 1);
        await page.goBack();
        assert.equal(page.url(), base + prefix, 'Back should return to the referring page, not restart the redirect');
        await context.close();
      }
    }
    const noJS = await browser.newContext({ javaScriptEnabled: false });
    const page = await noJS.newPage();
    await page.goto(base + guide + '?lang=fr&topic=racisme#union');
    if (!guideRoot) assert.equal(await page.locator('html').getAttribute('lang'), 'fr');
    assert.ok(!requested.some(pathname => /accommodat/.test(pathname)), 'French Recourse navigation must not go into accommodation');
    await noJS.close();
    console.log('French Recourse direct guide: 6 entries and Back plus no-JS passed; retired alias absent.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
