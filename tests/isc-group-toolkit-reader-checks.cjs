'use strict';
// Exercise the controls readers actually use, on the two in-page bilingual ISC toolkits.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.gz': 'application/gzip', '.svg': 'image/svg+xml'};
const pages = [
  ['racialized', 'isc/racialized-employees/'],
  ['disability', 'isc/employees-with-disabilities/'],
];

async function locale(page, lang) {
  await page.waitForFunction(l => document.documentElement.lang.toLowerCase().startsWith(l), lang);
  await page.waitForFunction(l => {
    const label = document.querySelector('#gt-survey-gaps h2')?.textContent || '';
    return l === 'fr' ? /écarts/.test(label) : /survey gaps/i.test(label);
  }, lang);
  await page.locator('#gt-question-output table').waitFor();
  const sequence=await page.evaluate(()=>{const main=document.querySelector('main');const ids=[...main.querySelectorAll('section[id],details[id]')].map(n=>n.id);return {group:main.dataset.iscAranReader,ids,topics:main.querySelectorAll('.isc-aran-topic').length};});
  const expected=sequence.group==='disability'?['representation','gt-representation-compare','disability-groups','staffing','staffing-2021','workplace','accommodation','gt-survey-gaps','gt-question-view','branches','gt-branch-gaps','gt-evidence-gaps','sources']:['representation','gt-representation-compare','staffing','gt-staffing-pipeline','snps','gt-staffing-compare','staffing-2021','pses','gt-survey-gaps','gt-question-view','branches','gt-branch-gaps','coverage','gt-evidence-gaps','sources','downloads'];
  assert.equal(sequence.topics,expected.length,'every original topic remains present');
  assert.deepEqual(sequence.ids.filter(id=>expected.includes(id)),expected,'related staffing and workplace sections stay together in both languages');
}

async function switchLanguage(page, lang) {
  const switchButton = page.locator('button.gce-global-language:visible');
  assert.equal(await switchButton.count(), 1, 'one visible shared language control');
  const oldPath = new URL(page.url()).pathname;
  await switchButton.focus();
  await page.keyboard.press('Enter');
  await locale(page, lang);
  assert.equal(new URL(page.url()).pathname, oldPath, 'same ISC employee page after switching');
}

async function selected(page, state) {
  for (const [id, value] of Object.entries(state)) {
    assert.equal(await page.locator('#' + id).inputValue(), value, id + ' survives the language switch');
  }
}

async function csvByKeyboard(page, selector) {
  const control = page.locator(selector).first();
  await control.focus();
  const downloaded = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  return fs.readFile(await (await downloaded).path(), 'utf8');
}

async function branchNames(page, branches, lang, width) {
  const csv = await csvByKeyboard(page, '#gt-branch-output button.bt-download');
  const fullNames = branches.map(b => b[lang]);
  assert.ok(fullNames.length, 'localized branch names must be present in source');
  assert.ok(fullNames.some(n => csv.includes('"' + n.replaceAll('"', '""') + '"')), 'the CSV gives a full localized branch name');

  const heat = page.locator('#gt-branch-output table.bt-heat');
  const headers = await heat.locator('thead th[scope="col"]').allTextContents();
  assert.deepEqual(headers.slice(1), fullNames,
    'every full localized name appears as text in a column header, not only on hover');
  const scroll = page.locator('#gt-branch-output .bt-scroll').filter({has: page.locator('table.bt-heat')});
  assert.ok(await scroll.evaluate(e => e.tabIndex === 0 && e.scrollWidth > e.clientWidth),
    'the wide branch matrix is independently scrollable and keyboard focusable at ' + width + ' px');
  await scroll.focus();
  const before = await scroll.evaluate(e => e.scrollLeft);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(n => {
    const e = document.querySelector('#gt-branch-output .bt-scroll');
    return e && e.scrollLeft > n;
  }, before);
}

async function highContrast(page) {
  const theme = page.locator('#gce-display-theme');
  const menu = theme.locator('xpath=ancestor::details[1]');
  if (await menu.count() && !(await menu.evaluate(el => el.open))) await menu.locator('summary').click();
  await theme.selectOption('contrast');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'contrast');
  const chart = '#gt-representation-output .bt-line .bt-chart-download';
  const black = 'rgb(0, 0, 0)', white = 'rgb(255, 255, 255)';
  assert.deepEqual(await page.locator(chart).evaluate(el => {
    const style = getComputedStyle(el);
    return [style.color, style.backgroundColor];
  }), [black, white], 'chart download stays readable in High contrast');
  assert.equal(await page.locator('#gt-representation-output .bt-note').first().evaluate(el => getComputedStyle(el).color), black, 'the context note remains readable');
  assert.equal(await page.locator('#gt-representation-output .bt-axis').first().evaluate(el => getComputedStyle(el).fill), black, 'the chart axis remains readable');
  const svg = await csvByKeyboard(page, chart);
  assert.match(svg, /<svg\b/);
  assert.match(svg, /xml:lang="fr-CA"/);
  await theme.selectOption('light');
}

async function unavailable(page, lang) {
  const host = page.locator('#gt-evidence-gaps');
  assert.ok(await host.isVisible(), 'disability page explains missing measures');
  const copy = await host.innerText();
  if (lang === 'fr') {
    assert.match(copy, /type de handicap/i);
    assert.match(copy, /l[’']absence d[’']un chiffre ne prouve pas l[’']absence d[’']obstacle/i);
  } else {
    assert.match(copy, /by type of disability/i);
    assert.match(copy, /missing figure is not evidence that there is no barrier/i);
  }
  assert.equal(await page.locator('#gt-staffing-output, #gt-pipeline-output').count(), 0,
    'do not add an unsupported aggregate SNPS or staffing pipeline comparison');
  assert.ok(await page.locator('#workplace-support').isVisible(), 'existing workplace support remains available');
  assert.ok(await page.locator('#staffing').isVisible(), 'existing published staffing evidence remains available');
  const order = await page.evaluate(() => [...document.querySelectorAll('main section[id]')].map(node => node.id));
  assert.ok(order.indexOf('workplace-support') < order.indexOf('gt-key-findings'), 'workplace support remains before findings');
}

(async () => {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith(prefix)) throw Error('outside test site');
      let rel = decodeURIComponent(url.pathname.slice(prefix.length));
      if (!rel || rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + path.sep)) throw Error('outside test site');
      const body = await fs.readFile(file);
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'});
      res.end(body);
    } catch {
      if (!res.headersSent) res.writeHead(404);
      res.end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = new URL(prefix, 'http://127.0.0.1:' + server.address().port);
  let browser;
  try {
    browser = await chromium.launch({headless: true, executablePath: process.env.GCE_TEST_CHROMIUM || undefined});
    for (const [group, route] of pages) {
      const data = JSON.parse(await fs.readFile(path.join(root, 'isc/data/isc-' + group + '-toolkit.json'), 'utf8'));
      const used = new Set(data.branches.questions.flatMap(q => Object.keys(q.cells)));
      const branches = data.branches.list.filter(b => used.has(b.id));
      for (const width of [320, 390]) {
        const context = await browser.newContext({viewport: {width, height: 844}, hasTouch: true, isMobile: true});
        await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
        try {
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', e => errors.push(e.message));
          const response = await page.goto(new URL(route + '?lang=en', base).href);
          assert.equal(response.status(), 200);
          await locale(page, 'en');

          const compare = page.locator('#gt-gap-compare');
          await compare.focus();
          await page.keyboard.press('End');
          await page.keyboard.press('Enter');
          assert.equal(await compare.inputValue(), 'pg', 'keyboard can pick the public-service comparison');
          await page.selectOption('#gt-gap-view', 'all');
          await page.selectOption('#gt-question', 'Q65');
          await page.selectOption('#gt-branch-view', 'all');
          const state = {'gt-gap-compare': 'pg', 'gt-gap-view': 'all', 'gt-question': 'Q65', 'gt-branch-view': 'all'};
          const request = page.locator('#gt-request-text');
          await request.fill('Reader edits should stay after translating the page.');
          assert.match(await page.locator('#gt-question-output .bt-question-text').innerText(), /discrimination on the job/i);
          if (group === 'disability') await unavailable(page, 'en');

          await switchLanguage(page, 'fr');
          await selected(page, state);
          assert.equal(await request.inputValue(), 'Reader edits should stay after translating the page.');
          assert.match(await page.locator('#gt-question-output .bt-question-text').innerText(), /discrimination au travail/i);
          if (group === 'disability') await unavailable(page, 'fr');
          await branchNames(page, branches, 'fr', width);
          if (width === 390) await highContrast(page);

          await switchLanguage(page, 'en');
          await selected(page, state);
          await branchNames(page, branches, 'en', width);
          assert.deepEqual(errors, [], 'no script errors during the reader journey');
          console.log('PASS', group, width, 'real EN → FR → EN switch, state, keyboard and branch names');
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
