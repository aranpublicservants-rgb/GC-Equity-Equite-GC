'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

const base = new URL('https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/');
const sha = value => createHash('sha256').update(value).digest('hex');
const pinned = process.env.GCE_DEPLOYED_SHA || '';
assert.match(pinned, /^[a-f0-9]{40}$/);
const fixtures = [
  'gc-built-in-ai.js',
  'isc/black-employees/matched-comparisons.js',
  'isc/data/isc-black-matched-comparisons.json'
];
const hash = '#matched-workplace-comparisons';
const key = 'accommodation-requested';
const csvSha256 = {"en":"fcc1c2984e96ed6f9114b98b0c4f318839d6448fefb4eb0743b1acc61cd5504a","fr":"54b8abdc0d8a5dba4fe2abfedb8afb249305a635eb7b2ad58f3b7fb0d60f854f"};
const exact = [
  ['isc-black', '19', '155'],
  ['isc-not-black', '20', '3325'],
  ['federal-black', '19', '9485']
];

const receipt = (page, route) => page.waitForResponse(res => {
  const u = new URL(res.url());
  return u.origin === base.origin && u.pathname === new URL(route, base).pathname &&
    res.request().method() === 'GET';
}).then(async res => {
  assert.equal(res.status(), 200, route);
  return sha(await res.body());
});

const enterPage = async (page, url, routes, local) => {
  const checks = routes.map(async route => {
    assert.equal(await receipt(page, route), local.get(route), 'Live bytes differ: ' + route);
  });
  const nav = page.goto(url.href, {waitUntil: 'domcontentloaded'});
  const [res] = await Promise.all([nav, ...checks]);
  assert.ok(res);
  assert.equal(res.status(), 200);
  assert.equal(new URL(page.url()).origin, base.origin);
};

const dimensions = async (page, width, locale) => {
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  const d = await page.evaluate(() => ({
    viewport: window.innerWidth,
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth
  }));
  assert.equal(d.viewport, width);
  assert.ok(d.scroll <= d.client + 4, 'Page overflows: ' + JSON.stringify(d));
};

const csvRows = raw => {
  const s = raw.toString('utf8');
  assert.equal(s[0], '\uFEFF', 'Expected published CSV BOM');
  assert.ok(s.endsWith('\r\n'), 'Expected CRLF line terminators');
  const matrix = s.slice(1, -2).split('\r\n').map(line => {
    assert.match(line, /^"(?:[^"]|"")*"(?:,"(?:[^"]|"")*")*$/u);
    return Array.from(line.matchAll(/"((?:[^"]|"")*)"/gu), m => m[1].replaceAll('""', '"'));
  });
  const [head, ...rows] = matrix;
  assert.equal(new Set(head).size, head.length);
  return rows.map(r => {
    assert.equal(r.length, head.length);
    return Object.fromEntries(head.map((k, i) => [k, r[i]]));
  });
};

async function b07(page, local, lang, width) {
  const french = lang === 'fr';
  const u = new URL(french ? 'isc/black-employees/fr.html' : 'isc/black-employees/', base);
  u.searchParams.set('mwctopic', key);
  u.searchParams.set('mwcyear', '2024');
  u.hash = hash;
  await enterPage(page, u, fixtures.slice(1), local);
  const host = page.locator(hash);
  const topic = host.locator('#mwc-theme');
  const year = host.locator('#mwc-year');
  const question = host.locator('.mwc-question');
  const result = host.locator('.mwc-result');
  await question.waitFor({state:'visible'});
  assert.equal(await topic.inputValue(), key);
  assert.equal(await year.inputValue(), '2024');
  assert.match(await question.innerText(), /^Q84\b/);
  assert.match(await result.innerText(), french ? /deux dernières années/ : /past two years/);
  for (const required of [
    french ? 'Répondants noirs à SAC' : 'Black respondents at ISC',
    french ? 'Répondants non identifiés comme noirs à SAC' : 'Respondents not identified as Black at ISC',
    french ? 'Répondants noirs dans l’ensemble de la fonction publique fédérale' : 'Black respondents across the federal public service'
  ]) {
    // Labels also checked against the exact bilingual rows in the downloaded file.
    assert.ok((await result.innerText()).includes(required), 'Missing group label: '+required);
  }
  const rows = host.locator('.mwc-result > .mwc-scroll tbody tr');
  assert.deepEqual(await rows.evaluateAll(rs => rs.map(r => [r.cells[1].innerText,r.cells[2].innerText]
    .map(v => v.replace(/[\s,\u202f]/gu, '')))), exact.map(r => [r[1]+'%',r[2]]));
  const download = host.locator('.mwc-result > button');
  await download.waitFor({state:'visible'});
  const get = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), download.press('Enter')]);
    assert.equal(file.suggestedFilename(), 'isc-black-accommodation-requested-2024-'+lang+'.csv');
    assert.equal(await file.failure(), null);
    return fs.readFile(await file.path());
  };
  const bytes = await get();
  const data = csvRows(bytes);
  assert.deepEqual(data.map(row => [row.group,row.percent,row.n]), exact);
  assert.ok(data.every(row => row.year === '2024' && row.theme === key && row.q === 'Q84' &&
    row.sourceId === 'GC-0077' && row.status === (french ? 'Publié' : 'Published') &&
    row.baseStatus === 'published-rounded-response-count'));
  assert.equal(sha(bytes), csvSha256[lang], 'Download differs from pinned publisher-derived bytes');
  const sibling = new URL(await page.locator('a[data-language-sibling][href]').getAttribute('href'), u);
  assert.equal(sibling.origin, base.origin);
  assert.equal(sibling.hash, hash);
  assert.equal(sibling.searchParams.get('mwctopic'), key);
  assert.equal(sibling.searchParams.get('mwcyear'), '2024');
  await dimensions(page, width, french ? 'fr-CA' : 'en-CA');
  console.log(JSON.stringify({case:'B07',lang,width,sha:pinned,csvSha256:sha(bytes),records:data.length}));
}

async function b10(page, local, lang, width) {
  const french = lang === 'fr';
  const u = new URL(base);
  u.searchParams.set('lang', lang);
  await enterPage(page, u, fixtures.slice(0,1), local);
  await dimensions(page, width, lang);
  await page.locator('#gce-home-ai-guide').press('Enter');
  const summary = page.locator('#gce-assistant-question > summary');
  await summary.waitFor({state:'visible'});
  await summary.press('Enter');
  const panel = page.locator('#gce-local-search');
  await panel.locator('input[type=search]').fill(french ?
    'Personnel en situation de handicap à Services aux Autochtones Canada' :
    'Employees with disabilities at Indigenous Services Canada');
  await panel.locator('button[type=submit]').press('Enter');
  const best = page.locator('ol[data-gce-assistant-best] a').first();
  await best.waitFor({state:'visible'});
  const wanted = new URL('isc/employees-with-disabilities/?lang='+lang, base);
  assert.equal(new URL(await best.getAttribute('href'), page.url()).href, wanted.href);
  await Promise.all([page.waitForURL(wanted.href), best.press('Enter')]);
  const title = page.locator('h1');
  await title.waitFor({state:'visible'});
  assert.equal(await title.count(), 1);
  assert.match(await title.innerText(), french ?
    /personnel en situation de handicap à Services aux Autochtones Canada/i :
    /employees with disabilities at Indigenous Services Canada/i);
  await dimensions(page, width, french ? 'fr-CA' : 'en-CA');
  console.log(JSON.stringify({case:'B10',lang,width,sha:pinned,destination:wanted.href}));
}

(async () => {
  const local = new Map(await Promise.all(fixtures.map(async name =>
    [name, sha(await fs.readFile(path.resolve(__dirname, '..', name)))])));
  const browser = await chromium.launch({headless:true});
  let rate = null, stopBrowser;
  try {
    for (const run of [b07,b10]) for (const lang of ['en','fr']) for (const width of [390,1280]) {
      if (rate) throw Error('Stop after first HTTP 429');
      const ctx = await browser.newContext({
        viewport:{width,height:840},locale:lang==='fr'?'fr-CA':'en-CA',
        isMobile:width===390,hasTouch:width===390,acceptDownloads:true,serviceWorkers:'block'
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(20000);
      ctx.on('response', res => {
        if (res.status() !== 429 || rate) return;
        rate = {retryAfter: res.headers()['retry-after'] || null, time:new Date().toISOString()};
        console.error('Aborted after first HTTP 429; no retry. '+JSON.stringify(rate));
        stopBrowser = browser.close().catch(()=>{});
      });
      try {
        await run(page,local,lang,width);
        if (rate) throw Error('Stop after first HTTP 429');
      } finally {
        await ctx.close().catch(e=>{if(!rate)throw e;});
      }
    }
  } finally {
    if (stopBrowser) await stopBrowser;
    else await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
