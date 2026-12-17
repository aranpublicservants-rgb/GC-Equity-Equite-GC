// NODE_PATH with Playwright required. Usage: node tests/chart-toolbar-focus-browser.cjs [site root] [patched JS]
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const asset = path.resolve(process.argv[3] || path.join(root, 'assets/data-visuals.js'));
const mime = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.csv':'text/csv', '.svg':'image/svg+xml'};
const prefix = '/GC-Equity-Equite-GC/';
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith(prefix)) return res.writeHead(404).end();
  const relative = decodeURIComponent(url.pathname.slice(prefix.length));
  let f = path.resolve(root, relative);
  if (!f.startsWith(root + path.sep)) return res.writeHead(404).end();
  if (relative === 'assets/data-visuals.js') f = asset;
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, {'content-type': (mime[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8'});
  fs.createReadStream(f).pipe(res);
});

async function run(page, origin, lang) {
  const labels = {en:'Download filtered rows (CSV)', fr:'Télécharger les lignes filtrées (CSV)'};
  await page.route('**/*', r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  await page.goto(origin + prefix + 'veterans-affairs-canada/?lang=' + lang);
  const section = page.locator('#lang-' + lang);
  await section.locator('.table-scroll').first().scrollIntoViewIfNeeded();
  // The page's first table starts in table view, with its chart actions closed, so this test
  // targets the first chart that opens beside its table (a reading chart), where CSV is a
  // visible action. Charts mount as tables near the screen, so scroll down table by table
  // the way a reader would until that chart has mounted.
  const reading = section.locator('.dv-widget:has(.dv-reading-options)');
  const tables = section.locator('.table-scroll');
  for (let i = 0, n = await tables.count(); i < n && !(await reading.count()); i++) {
    await tables.nth(i).evaluate(node => node.scrollIntoView({block: 'center'}));
    await reading.first().waitFor({state: 'attached', timeout: 500}).catch(() => {});
  }
  const csv = reading.getByRole('button', {name: labels[lang], exact: true}).first();
  await csv.scrollIntoViewIfNeeded();
  await csv.waitFor();
  await csv.focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await csv.evaluate(n => n === document.activeElement), false);
  await page.keyboard.press('Tab');
  assert.equal(await csv.evaluate(n => n === document.activeElement), true, 'CSV is reachable from the prior tab stop');

  await csv.evaluate(n => {
    window.fixture = {old:n, host:n.closest('.dv-widget')};
    window.fixture.cell = window.fixture.host._gceSourceTable.querySelector('tbody td');
  });

  // Exercise the actual mutation observer with whitespace: same meaning, replacement control.
  await page.evaluate(() => window.fixture.cell.append(document.createTextNode(' ')));
  await page.waitForFunction(() => !window.fixture.old.isConnected);
  assert.equal(await csv.evaluate(n => n === document.activeElement && n.closest('.dv-widget') === window.fixture.host), true, 'focus stays on the same local CSV action');
  await csv.evaluate(n => {
    window.fixture.old = n;
    window.GCEquityVisuals.update(window.fixture.host._gceSourceTable);
  });
  await page.waitForFunction(() => !window.fixture.old.isConnected);
  assert.equal(await csv.evaluate(n => n === document.activeElement), true, 'unchanged source refresh preserves focus');
  const download = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  assert.match((await download).suggestedFilename(), lang === 'fr' ? /-lignes-filtrees-fr\.csv$/ : /-filtered-rows-en\.csv$/);

  // An unrelated focus target must never be taken over by this widget.
  await csv.evaluate(n => {
    const sentinel = document.createElement('button');
    sentinel.textContent = 'Outside chart widget';
    window.fixture.host.before(sentinel);
    sentinel.focus({preventScroll:true});
    window.fixture.outside = sentinel;
    window.fixture.old = n;
    window.fixture.cell.append(document.createTextNode(' '));
  });
  await page.waitForFunction(() => !window.fixture.old.isConnected);
  assert.equal(await page.evaluate(() => document.activeElement === window.fixture.outside), true);

  // Two published rows with the same category make an unfiltered bar chart unavailable.
  const host = reading.filter({has:page.getByRole('button', {name: labels[lang], exact:true})}).first();
  const options = host.locator('.dv-reading-options > summary');
  await options.click();
  const svg = host.getByRole('button', {name:/\(SVG\)$/});
  await svg.focus();
  await svg.evaluate((n, lang) => {
    assertSvgFocused();
    window.fixture.old = n;
    const headers = lang === 'fr' ? ['Groupe', 'Pourcentage'] : ['Group', 'Percent'];
    window.GCEquityVisuals.update(window.fixture.host._gceSourceTable, {
      headers, rows:[['Same', '10%'], ['Same', '20%']], lang
    });
    function assertSvgFocused() {
      if (document.activeElement !== n || n.disabled) throw new Error('SVG must be available and focused before refresh');
    }
  }, lang);
  await page.waitForFunction(() => !window.fixture.old.isConnected);
  assert.equal(await svg.isDisabled(), true);
  assert.equal(await options.evaluate(n => n === document.activeElement), true, 'unavailable action returns focus to its chart options');
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
    for (const width of [1280, 390]) for (const lang of ['en','fr']) {
      const page = await browser.newPage({viewport:{width, height:900}, isMobile:width===390, hasTouch:width===390});
      try {
        await run(page, 'http://127.0.0.1:' + server.address().port, lang);
        console.log('PASS chart toolbar focus', lang, width);
      } finally { await page.close(); }
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
