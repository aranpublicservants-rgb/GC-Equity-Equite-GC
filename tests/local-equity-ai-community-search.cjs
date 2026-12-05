'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.GCE_TEST_LIVE_BASE || 'http://127.0.0.1:8518/';
const examples = [
  { id: 'Asian evidence', en: 'Where can I find data on Asian public servants?', fr: 'Où trouver des données sur les fonctionnaires asiatiques ?', route: /\/racialized-racises\/asian\/(?:fr\.html)?$/, opposite: /\/communities\/filipino\/$/ },
  { id: 'Filipino evidence', en: 'Where are the survey results for Filipino public servants?', fr: 'Où sont les résultats du sondage pour les fonctionnaires philippins ?', route: /\/communities\/filipino\/$/, opposite: /\/racialized-racises\/asian\// },
  { id: 'Asian group name', en: 'Asian', fr: 'Asiatiques', route: /\/racialized-racises\/asian\/(?:fr\.html)?$/, opposite: /\/communities\/filipino\/$/ },
  { id: 'Filipino group name', en: 'Filipino', fr: 'Philippins', route: /\/communities\/filipino\/$/, opposite: /\/racialized-racises\/asian\// },
  { id: 'Accommodation', en: 'How do I ask for workplace accommodation and a medical note?', fr: 'Comment demander des mesures d’adaptation au travail avec un billet médical ?', route: /\/duty-to-accommodate\/$/, opposite: /\/recourse\// },
  { id: 'Recourse', en: 'How can I file a grievance and find the deadline?', fr: 'Comment déposer un grief et connaître le délai ?', route: /\/recourse\/(?:fr\/)?$/, opposite: /\/duty-to-accommodate\// },
  { id: 'Branch results', en: 'Where can I see employee survey results for my branch?', fr: 'Où voir les résultats du sondage de ma direction ?', route: /\/organizations\.html$/ },
  { id: 'Workforce representation', en: 'How can I compare workforce representation across the federal public service?', fr: 'Comment comparer la représentation de l’effectif dans la fonction publique fédérale ?', hash: '#equity-data', opposite: /\/(?:racialized-racises\/asian|communities\/filipino)\// },
  { id: 'Identity mentioned in recourse', en: 'How do Filipino public servants file a grievance and find the deadline?', fr: 'Comment les fonctionnaires philippins peuvent-ils déposer un grief et connaître le délai ?', route: /\/recourse\/(?:fr\/)?$/, opposite: /\/communities\/filipino\// },
  { id: 'Identity mentioned in accommodation', en: 'How do Asian public servants request a workplace accommodation?', fr: 'Comment les fonctionnaires asiatiques demandent-ils une mesure d’adaptation au travail ?', route: /\/duty-to-accommodate\/$/, opposite: /\/racialized-racises\/asian\// }
];

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.GCE_TEST_CHROMIUM || undefined,
    ...(base.startsWith('https:') && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {})
  });
  try {
    for (const lang of ['en', 'fr']) for (const width of [390, 1280]) {
      const ctx = await browser.newContext({ viewport: { width, height: 820 }, ignoreHTTPSErrors: base.startsWith('https:') });
      try {
        const page = await ctx.newPage();
        if (!base.startsWith('https:')) await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
        page.on('response', response => {
          if (response.status() === 429 && new URL(response.url()).host === new URL(base).host) {
            console.error('HTTP 429', response.url(), response.headers()['retry-after']);
            process.exit(29);
          }
        });
        const response = await page.goto(new URL('?lang=' + lang, base).href, { waitUntil: 'domcontentloaded' });
        assert.equal(response.status(), 200);
        await page.locator('#gce-home-ai-guide').click();
        await page.locator('#gce-assistant-question > summary').click();
        const input = page.locator('#gce-local-query');
        const best = page.locator('#gce-local-search [data-gce-assistant-best] > li > a:first-child');
        for (const example of examples) {
          await input.fill(example[lang]);
          await input.press('Enter');
          await best.first().waitFor({ timeout: 15000 });
          const hrefs = (await best.evaluateAll(as => as.map(a => a.href))).map(h => new URL(h));
          const first = hrefs[0];
          if (example.route) assert.match(first.pathname, example.route, example.id);
          if (example.hash) assert.equal(first.hash, example.hash, example.id);
          if (example.id.startsWith('Asian')) {
            assert.equal(first.pathname.endsWith('/fr.html'), lang === 'fr', example.id);
          }
          assert.equal(first.searchParams.get('lang'), lang, example.id);
          if (example.opposite) assert.ok(!hrefs.slice(0, 3).some(h => example.opposite.test(h.pathname)), example.id);
          if (example.id === 'Workforce representation') {
            const all = await page.locator('#gce-local-search .gce-assistant-matches a').evaluateAll(as => as.map(a => a.pathname));
            assert.ok(!all.some(path => /\/communities\/filipino\//.test(path)), 'No broad Filipino search listing');
          }
          if (/^(Asian|Filipino)/.test(example.id)) {
            const target = await ctx.request.get(first.href);
            if (target.status() === 429) {
              console.error('HTTP 429', first.href, target.headers()['retry-after']);
              process.exit(29);
            }
            assert.equal(target.status(), 200, example.id);
            const content = await target.text();
            assert.match(content, example.id.startsWith('Filipino') ? /Filipino public servants/ : lang === 'fr' ? /Fonctionnaires asiatiques/ : /Asian public servants/);
          }
        }
        console.log('PASS', lang, width, examples.length);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
