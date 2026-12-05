'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const mime = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json'};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith(prefix)) { res.writeHead(404); res.end(); return; }
  let file = path.resolve(root, decodeURIComponent(url.pathname.slice(prefix.length)));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    const body = fs.readFileSync(file);
    res.writeHead(200, {'content-type':(mime[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8'});
    res.end(body);
  } catch (_) { res.writeHead(404); res.end(); }
});
const pages = [
  ['career-development/', 'career-development/index-fr.html', 'mobility',
    [['explorer.html','snps'], ['staffing.html','applicants'], ['explorer.html','flows'], ['reports.html','psc-five-year-update-2024']]],
  ['duty-to-accommodate/', 'duty-to-accommodate/', 'group-evidence',
    [['accessibility-inclusion/disability-data.html','intersections'], ['explorer.html','snps']]],
  ['racism-hazard-prevention/', 'racism-hazard-prevention/index-fr.html', 'evidence',
    [['explorer.html','demo'], ['explorer.html','intersect'], ['explorer.html','snps']]],
  ['recourse/', 'recourse/', 'decisions',
    [['explorer.html','pses'], ['explorer.html','snps']]]
];
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  const browser = await chromium.launch({headless:true,
    executablePath:process.env.GCE_CHROMIUM_EXECUTABLE || undefined, args:['--no-sandbox']});
  try {
    for (const lang of ['en','fr']) {
      const context = await browser.newContext({viewport:{width:lang === 'fr' ? 320 : 1280, height:850}});
      try {
        await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        const page = await context.newPage();
        for (const [enRoute,frRoute,target,expected] of pages) {
          const url = new URL(lang === 'fr' ? frRoute : enRoute, base);
          url.searchParams.set('lang',lang);
          await page.goto(url.href,{waitUntil:'domcontentloaded'});
          const panel = page.locator('#gce-contextual-evidence');
          await panel.waitFor({state:'attached'});
          assert.equal(await panel.count(),1);
          assert.equal(await panel.getAttribute('lang'),lang);
          assert.equal(await panel.evaluate(el=>el.parentElement.id),target);
          assert.equal(await panel.getByRole('heading').innerText(),lang === 'fr' ? 'Données pour repérer les obstacles' : 'Data to check for barriers');
          const links = await panel.locator('a').evaluateAll(links=>links.map(link=>link.href));
          assert.deepEqual(links,expected.map(([route,hash])=>base+route+'?lang='+lang+'#'+hash));
          const bounds = await panel.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
          assert.ok(bounds.width > 0 && bounds.scroll <= bounds.width + 1,url.href + ' evidence panel reflows');
          for (const [route,hash] of expected) {
            const res = await context.request.get(base + route);
            assert.equal(res.status(),200);
            const html = await res.text();
            // Explorer view IDs are namespaced; its hash router removes the view- prefix.
            const id = route === 'explorer.html' ? 'view-' + hash : hash;
            assert.ok(html.includes('id="' + id + '"'),route + ' missing section ' + id);
          }
          // Repeated shared-shell DOM updates and language changes must not create duplicates.
          await page.evaluate(other=>{document.documentElement.lang=other;},lang === 'fr' ? 'en' : 'fr');
          await page.waitForFunction(other=>document.getElementById('gce-contextual-evidence').lang === other,lang === 'fr' ? 'en' : 'fr');
          assert.equal(await panel.count(),1);
        }
        const fil = new URL('communities/filipino/',base);
        fil.searchParams.set('lang',lang);
        fil.hash = 'staffing-survey';
        await page.goto(fil.href,{waitUntil:'domcontentloaded'});
        const survey = page.locator('#staffing-survey');
        await survey.waitFor();
        const body = survey.locator('.body:visible');
        assert.equal(await body.count(),1,'bilingual summaries must not display at the same time');
        assert.equal(await body.getAttribute('lang'),lang+'-CA');
        assert.equal(await body.locator(':scope > .wrap table tbody tr').count(),7,'preserves the original federal summary');
        assert.equal(await body.locator('tr[data-source-question="STA_14A"] td.num').first().innerText(),lang==='fr'?'14,3 %':'14.3%');
        const csv = new URL(await body.locator('a[download][href$="filipino-snps-2025-federal.csv"]').getAttribute('href'),fil);
        assert.ok(csv.href.startsWith(base));
        const csvResponse = await context.request.get(csv.href);
        assert.equal(csvResponse.status(),200);
        assert.equal((await csvResponse.text()).trimEnd().split('\n').length,845);
        const error = await survey.evaluate(el=>el.getBoundingClientRect().right-window.innerWidth);
        assert.ok(error<=1,'the Filipino staffing survey fits the mobile viewport');
      } finally { await context.close(); }
    }
    console.log('Contextual workplace evidence: 4 routes, both languages, plus the Filipino staffing survey and full download; stable deep links and mobile reflow passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; }).finally(() => server.close());
