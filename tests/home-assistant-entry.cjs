'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.GCE_TEST_LIVE_BASE || 'http://127.0.0.1:8516/';
const home = (lang, fragment = '') => new URL('?lang=' + lang + fragment, base).href;

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.GCE_TEST_CHROMIUM || undefined,
    ...(base.startsWith('https:') && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {})
  });
  try {
    for (const lang of ['en', 'fr']) for (const width of [390, 1280]) {
      const ctx = await browser.newContext({ viewport: { width, height: 820 }, ignoreHTTPSErrors: base.startsWith('https:') });
      const page = await ctx.newPage();
      try {
        page.on('response', response => {
          if (response.status() === 429 && new URL(response.url()).host === new URL(base).host) {
            console.error('HTTP 429', response.url(), response.headers()['retry-after']);
            process.exit(29);
          }
        });
        const title = lang === 'fr' ? 'Assistant du site' : 'Site Assistant';
        const entry = page.locator('#gce-home-ai-guide');
        const topic = page.locator('#gce-topic-browser');
        const heading = topic.locator('#gce-topic-heading');
        const area = page.locator('#gce-supporting-tools');
        const question = page.locator('#gce-assistant-question');
        const scoped = page.locator('#gce-secondary-search');
        const response = await page.goto(home(lang), { waitUntil: 'domcontentloaded' });
        assert.equal(response.status(), 200);
        await entry.waitFor();
        assert.equal(await entry.innerText(), title);
        // Keep the pinned entry, without a second entry in the desktop or mobile sidebar.
        assert.equal(await page.locator('.gce-home-contents a[href="#gce-assistant-question"]').count(), 0);
        assert.equal(await page.locator('a[href="#gce-assistant-question"]').count(), 1);
        assert.equal(await page.locator('.gce-hub-footer').count(), 0);
        const sources = page.locator('#gce-more-home');
        assert.equal(await sources.count(), 1);
        assert.equal(await sources.locator(':scope > summary').innerText(), lang === 'fr' ? 'Sources et méthodes' : 'Sources and methods');
        assert.equal(await sources.evaluate(node => node.open), false);
        const labels = await page.locator('a[data-gce-en][data-gce-fr]').evaluateAll(nodes =>
          nodes.filter(n => new URL(n.href).pathname.endsWith('/racialized-racises/')).map(n => n.textContent.trim()));
        assert.deepEqual(labels, Array(2).fill(lang === 'fr' ? 'Personnes racisées' : 'Racialized'));

        await entry.click();
        const summary = question.locator(':scope > summary');
        await summary.waitFor();
        await page.waitForFunction(() => document.activeElement === document.querySelector('#gce-assistant-question > summary'));
        assert.equal(await area.evaluate(node => node.open), true);
        assert.equal(await question.evaluate(node => node.open), true);
        assert.equal(await page.locator('#gce-guided-finder').evaluate(node => node.open), false);
        await heading.waitFor();
        assert.equal(new URL(page.url()).hash, '#gce-assistant-question');
        const groups = topic.locator('[data-topic-picker] [data-choice="groups"]');
        const asian = topic.locator('[data-topic-facets] [data-choice="asian"]');
        await groups.click();
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'gce-topic-results-title');
        await asian.click();
        const results = topic.locator('[data-topic-results] a');
        assert.equal(await results.count(), 3);
        const destinations=await results.evaluateAll(links=>links.map(a=>new URL(a.href).pathname));
        assert.ok(destinations[1].endsWith('/communities/filipino/'));
        assert.ok(destinations[2].endsWith('/racialized-racises/'));
        assert.match(await results.first().getAttribute('href'), lang === 'fr' ? /\/asian\/fr\.html\?lang=fr$/ : /\/asian\/\?lang=en$/);
        await topic.locator('[data-topic-back]').click();
        assert.equal(await groups.evaluate(node => node === document.activeElement), true);
        assert.equal(await asian.getAttribute('aria-pressed'), 'true');

        await page.locator('#gce-local-query').waitFor({ state: 'attached' });
        await scoped.waitFor();
        assert.equal(await question.locator('#gce-local-query').isVisible(), true);
        assert.equal(await scoped.locator('#gce-query').isVisible(), false);
        await scoped.locator(':scope > summary').click();
        assert.equal(await scoped.locator('#gce-query').isVisible(), true);

        await page.goto(home(lang, '#gce-local-query'), { waitUntil: 'domcontentloaded' });
        await question.locator('#gce-local-query').waitFor();
        assert.equal(await question.evaluate(node => node.open), true);
        assert.equal(await area.evaluate(node => node.open), true);
        await page.goto(home(lang, '#gce-more-home'), { waitUntil: 'domcontentloaded' });
        await sources.locator(':scope > summary').waitFor();
        assert.equal(await sources.evaluate(node => node.open), true);
        assert.equal(await page.locator('#gc-dashboard').getAttribute('data-home-view'), 'home');
        const guide = sources.getByRole('link', { name: title, exact: true });
        await guide.waitFor();
        assert.equal(await guide.evaluate(link => new URL(link.href).searchParams.get('tool')), 'guide');
        const pageSummary = lang === 'fr' ? 'Résumer cette page' : 'Summarize this page';
        await page.locator('#gce-local-tools').waitFor({ state: 'attached' });
        assert.equal(await page.getByRole('heading', { name: pageSummary, exact: true, includeHidden: true }).count(), 0);
        assert.equal(await sources.locator('a[href*="tool=changes"]').count(), 0);
        const directory = await page.goto(new URL('website-directory/?lang=' + lang, base).href, { waitUntil: 'domcontentloaded' });
        assert.equal(directory.status(), 200);
        await page.locator('#gce-local-tools').waitFor({ state: 'attached' });
        assert.equal(await page.getByRole('heading', { name: pageSummary, exact: true, includeHidden: true }).count(), 0);
        await page.locator('#route-query').waitFor({ state: 'attached' });
        console.log('PASS', lang, width);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
