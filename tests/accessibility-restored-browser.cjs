const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium, devices} = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const mime = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.gz':'application/gzip'};
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (!u.pathname.startsWith(prefix)) { res.writeHead(404); return res.end(); }
  let f = path.resolve(root, decodeURIComponent(u.pathname.slice(prefix.length)));
  if (f !== root && !f.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (err, body) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'content-type': mime[path.extname(f)] || 'application/octet-stream'});
    res.end(body);
  });
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  const browser = await chromium.launch({headless:true});
  try {
    for (const [lang, opts] of [['en',{viewport:{width:1366,height:850}}], ['fr',{...devices['Pixel 5']}]]) {
      const context = await browser.newContext({...opts, acceptDownloads:true});
      try {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const response = await page.goto(base + 'accessibility-inclusion/?lang=' + lang + '#access-publications-' + lang);
        assert.equal(response.status(), 200);
        await page.waitForURL(u => u.pathname.endsWith('/duty-to-accommodate/') && u.hash === '#access-publications-' + lang);
        await page.waitForFunction(l => document.documentElement.lang === l, lang);
        assert.equal(await page.locator('#access-publications-' + lang).evaluate(el => el.open), true, 'old publication bookmark opens evidence sources');
        await page.goto('about:blank');
        await page.goto(base + 'duty-to-accommodate/?lang=' + lang + '#accessibility');
        await page.waitForFunction(l => document.documentElement.lang === l, lang);
        assert.ok(await page.locator('#accessibility').isVisible(), 'accessibility section on the accommodation page');
        assert.equal(await page.locator('#oag-audit-' + lang).isVisible(), true);
        assert.equal(await page.locator('#oag-audit-' + (lang === 'fr' ? 'en' : 'fr')).isVisible(), false, 'one language at a time');
        const publications = page.locator('#access-publications-' + lang);
        assert.equal(await publications.evaluate(el=>el.open),false,'source guidance stays secondary on first visit');
        const summary = publications.locator('summary');
        await summary.focus();
        await summary.press('Enter');
        assert.equal(await publications.evaluate(el => el.open), true, 'evidence sources open by keyboard');
        await publications.getByText(lang === 'fr' ? 'La source figure à côté de chaque tableau.' : 'Look beside each table for its source.', {exact:false}).waitFor({state:'visible'});
        assert.equal(await page.locator('#access-query-en, #access-query-fr, #access-type-en, #access-type-fr, script[src*="publication-finder.js"]').count(), 0, 'no bulk departmental report finder');
        const otherLang = lang === 'fr' ? 'en' : 'fr';
        assert.equal(await page.locator('#access-publications-' + otherLang).isVisible(), false);
        assert.ok(await page.locator('#oag-audit-' + lang + ' a[href*="auditor-general-202605-accessibility-public-service"], #oag-audit-' + lang + ' a[href*="accessibilite-dans-fonction-publique"]').count(), 'Auditor General evidence is retained');
        assert.ok(await page.locator('a[href$="dta-pses2024-group-summary.csv"]').count(), 'public-service-wide group data is retained');
        const directory = await context.request.get(base + 'official-employer-publications/?lang=' + lang);
        assert.equal(directory.status(), 200);
        const directoryHTML = await directory.text();
        assert.match(directoryHTML, /href="https:\/\/www\.chrc-ccdp\.gc\.ca\/node\/98"/);
        assert.match(directoryHTML, /href="https:\/\/www\.chrc-ccdp\.gc\.ca\/our-work\/commissions-accessibility-plan"/);
        assert.doesNotMatch(directoryHTML, /data-accessibility-publications/);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+3),false,'evidence section overflows');
        console.log('PASS evidence sources, keyboard, protected reports and responsive width: '+lang);
        const link = page.locator('.access-lang[lang="' + lang + '"] .primary-evidence a[href*="disability-data.html"]');
        assert.equal(await link.count(), 1);
        await link.click();
        await page.waitForURL('**/accessibility-inclusion/disability-data.html?lang=' + lang);
        await page.waitForFunction(l => document.documentElement.lang.startsWith(l), lang);
        await page.locator('#data-explorer').waitFor({state:'visible'});
        const suffix = lang === 'fr' ? '-fr' : '';
        const results = page.locator('#exOut' + suffix + ' table tbody tr');
        await results.first().waitFor({state:'visible',timeout:20000});
        assert.ok(await results.count() > 1);
        await page.locator('#exDs' + suffix).selectOption('trend');
        await results.first().waitFor({state:'visible',timeout:20000});
        assert.ok(await results.count() > 1);
        const download = page.waitForEvent('download');
        await page.locator('#exCsv' + suffix).click();
        assert.match((await download).suggestedFilename(), /\.csv$/i);
        await page.locator('#gce-global-shell .gce-global-language').click();
        const other = lang === 'fr' ? 'en' : 'fr';
        await page.waitForFunction(l => document.documentElement.lang.startsWith(l), other);
        assert.equal(new URL(page.url()).searchParams.get('lang'), other);
        await page.reload();
        await page.waitForFunction(l => document.documentElement.lang.startsWith(l), other);
        assert.equal(await page.locator('a[href*="Accessibility-and-Inclusion-Accessibilit-et-inclusion"]').count(), 0);
        assert.equal(await page.locator('a[href*="pses-2024-branch.html"]').count(), 0);
        assert.deepEqual(errors, []);
        console.log('PASS disability data: entry route, ' + lang + ', dataset selection, CSV and language persistence');
        await page.goto(base+'duty-to-accommodate/?lang='+lang);
        assert.equal(await page.locator('a[href*="accessibility-inclusion/"]:not([href*="disability-data"]):not([href*=".csv"])').count(),0,'no links to the retired overview');
        const overview=page.locator('header a[href="#accessibility"]');
        const comparison=page.locator('a[data-local-fragment="q86"]').first();
        const audit=page.locator('a[data-local-fragment="audit"]');
        const assertURL=async(locator,pathname,locale,hash='')=>{
          const url=new URL(await locator.getAttribute('href'),page.url());
          assert.equal(url.pathname,prefix+pathname);assert.equal(url.searchParams.get('lang'),locale);assert.equal(url.hash,hash);
        };
        assert.equal(await overview.count(),1);
        await assertURL(comparison,'barrier-comparisons/',lang,'#'+lang+'-q86');
        assert.equal(await audit.getAttribute('href'),'#oag-audit-'+lang);
        await page.locator('#gce-global-shell .gce-global-language').click();
        await page.waitForFunction(l=>document.documentElement.lang===l,other);
        await assertURL(comparison,'barrier-comparisons/',other,'#'+other+'-q86');
        assert.equal(await audit.getAttribute('href'),'#oag-audit-'+other);
        console.log('PASS connected accommodation evidence routes: '+lang);
        await page.goto(base+'recourse/cases/?lang='+lang);
        const explicit=page.locator('a[data-recourse-explicit-language="fr"]');
        await explicit.waitFor({state:'visible'});
        await assertURL(explicit,'recourse/cases/static.html','fr');
        const network=page.locator('a[data-recourse-network]');
        assert.match(await network.getAttribute('href'),/https:\/\/aranpublicservants-rgb\.github\.io\/aran-raar\//);
        console.log('PASS decision library language and network destinations: '+lang);
        const support=page.locator('#gce-workplace-support');
        await support.waitFor({state:'attached'});
        assert.equal(await support.locator('a').count(),6,'workplace rights and support links');
        assert.equal(await support.locator('a[aria-current="page"]').count(),1);
        assert.match(await support.locator('a[aria-current="page"]').getAttribute('href'),/\/recourse\//);
        const accommodation=new URL(await support.locator('a').first().getAttribute('href'));
        assert.equal(accommodation.pathname,prefix+'duty-to-accommodate/');assert.equal(accommodation.searchParams.get('lang'),lang);
        console.log('PASS workplace rights and support links: '+lang);

        await page.goto(base+'equity-history/?lang='+lang+'#networks');
        await page.waitForFunction(l=>document.documentElement.lang===l,lang);
        await assertURL(page.locator('a[data-history-route]').first(),'equity-history/employee-networks/',lang);
        await assertURL(page.locator('a[data-history-route]').nth(1),'equity-history/employee-networks/support-tracker/',lang);
        await page.locator('#gce-global-shell .gce-global-language').click();
        await page.waitForFunction(l=>document.documentElement.lang===l,other);
        assert.equal(new URL(page.url()).hash,'#networks');
        await assertURL(page.locator('a[data-history-route]').first(),'equity-history/employee-networks/',other);
        await page.goto(base+'equity-history/employee-networks/?lang='+lang+'#networks');
        await page.waitForFunction(l=>document.documentElement.lang===l,lang);
        await assertURL(page.locator('a[data-history-route]').first(),'equity-history/',lang,'#networks');
        await assertURL(page.locator('a[data-history-route]').nth(1),'equity-history/employee-networks/support-tracker/',lang);
        console.log('PASS history and tracker language continuity: '+lang);

      } finally { await context.close(); }
    }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
