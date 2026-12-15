'use strict';

const assert = require('node:assert/strict');

// A single browser, with scoped contexts run one after the other. Each request
// is checked before it can reach the public host. Routing through fetch lets
// us observe 429 before queued requests can start. Never follow redirects
// inside fetch, as any next URL must separately pass the scope check.
function createScopedTransport({base, assets, onLimit}) {
  const scope = new URL(base);
  assert.ok(scope.pathname.endsWith('/'));
  assert.ok(assets instanceof Set && assets.size);
  let tail = Promise.resolve();
  let limited = null;
  let blockedRedirect = null;
  const assertNoLimit = () => {
    if (limited) throw Error('HTTP 429; stopped without retry: ' + JSON.stringify(limited));
    if (blockedRedirect) throw Error('HTTP redirect refused before browser replay: ' + JSON.stringify(blockedRedirect));
  };
  const handle = route => {
    const u = new URL(route.request().url());
    const localBlob = u.protocol === 'blob:' && u.origin === scope.origin;
    if (limited || blockedRedirect) return route.abort();
    if (localBlob) return route.continue();
    if (u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname) ||
        !assets.has(u.pathname.slice(scope.pathname.length)) ||
        !['GET', 'HEAD'].includes(route.request().method())) return route.abort();

    const job = tail.then(async () => {
      if (limited || blockedRedirect) return route.abort();
      const response = await route.fetch({maxRedirects: 0, maxRetries: 0, timeout: 15000});
      if (response.status() === 429) {
        limited = {url: u.href, retryAfter: response.headers()['retry-after'] || null};
        onLimit(limited);
        return route.abort();
      }
      if (response.status() >= 300 && response.status() < 400) {
        blockedRedirect = {url: u.href, status: response.status()};
        return route.abort();
      }
      return route.fulfill({response});
    });
    tail = job.catch(() => {});
    return job;
  };
  return {handle, assertNoLimit};
}

async function serialCases({base, chromium, cases, release, write=console.log}) {
  const b = await chromium.launch({headless: true});
  let globalLimit = null;
  let closing;
  const onLimit = receipt => {
    if (globalLimit) return;
    globalLimit = receipt;
    console.error('Stopped on first HTTP 429, no retry: ' + JSON.stringify(receipt));
    closing = b.close().catch(() => {});
  };
  try {
    for (const {name, assets, run} of cases) {
      const transport = createScopedTransport({base, assets, onLimit});
      for (const lang of ['en', 'fr']) {
        for (const width of [390, 1280]) {
          assert.equal(globalLimit, null);
          transport.assertNoLimit();
          const touch = width === 390;
          const context = await b.newContext({
            viewport: {width, height: 840}, locale: lang + '-CA',
            isMobile: touch, hasTouch: touch, acceptDownloads: true, serviceWorkers: 'block'
          });
          try {
            await context.route('**/*', transport.handle);
            const page = await context.newPage();
            page.setDefaultTimeout(15000);
            const result = await run({base, page, lang, width, touch, release, assertNoRateLimit: transport.assertNoLimit});
            transport.assertNoLimit();
            assert.equal(await page.evaluate(() => innerWidth), width);
            assert.equal(await page.evaluate(() => navigator.maxTouchPoints > 0), touch);
            write(JSON.stringify({...result, case: name, release, lang, width, touch}));
          } catch (error) {
            transport.assertNoLimit();
            throw error;
          } finally {
            await context.close().catch(error => {if (!globalLimit) throw error;});
          }
        }
      }
    }
  } finally {
    if (closing) await closing;
    else await b.close();
  }
}

module.exports = {createScopedTransport, serialCases};
