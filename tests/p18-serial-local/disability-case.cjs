'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const ROUTE = 'accessibility-inclusion/disability-data.html';
const ANCHOR = '#intersections-reprisal';
const PUBLIC_BASE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const SOURCE = 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/EEINFODV.csv';
const CSV_STEM = 'pses-2024-women-disabilities-reprisal-';
const EXPECTED = Object.freeze({
  en: Object.freeze({
    locale: 'en-CA',
    title: 'Fear of reprisal among women with disabilities',
    caption: '2024 Public Service Employee Survey, federal public service',
    columns: Object.freeze(['Experience', 'Cited fear of reprisal', 'Response count']),
    codeHeader: 'Question code', questionHeader: 'Survey question',
    experiences: Object.freeze(['Harassment', 'Discrimination']),
    opening: 'did not file a grievance or formal complaint',
    caveat: 'not how often reprisal occurred',
    rounded: 'separate, rounded response counts',
    sha256: 'bc5f69151358d8dbe9a316873e7a3b5330773d824c1e78497d297d7acf697a75',
  }),
  fr: Object.freeze({
    locale: 'fr-CA',
    title: 'Peur des représailles chez les femmes en situation de handicap',
    caption: 'Sondage auprès des fonctionnaires fédéraux de 2024, fonction publique fédérale',
    columns: Object.freeze(['Expérience', 'Ont cité la peur des représailles', 'Nombre de réponses']),
    codeHeader: 'Code de question', questionHeader: 'Question du sondage',
    experiences: Object.freeze(['Harcèlement', 'Discrimination']),
    opening: 'n’ont pas déposé de grief ni de plainte officielle',
    caveat: 'non la fréquence des représailles',
    rounded: 'arrondi et propre à chaque question',
    sha256: 'fb62f33bc2bf3eba8bb46cd64b138b970b57f2e40188374ccaa2e5da73c6884e',
  }),
});
const CODES = Object.freeze(['Q62l', 'Q69l']);
const COUNTS = Object.freeze(['3515', '3275']);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const clean = text => text.replace(/\s+/gu, ' ').trim();
const encodedCount = (lang, count) => lang === 'en'
  ? Number(count).toLocaleString('en-CA')
  : Number(count).toLocaleString('fr-CA');

function parseScopedCsv(bytes, lang) {
  const config = EXPECTED[lang];
  assert.ok(config, 'Expected en or fr');
  assert.equal(sha(bytes), config.sha256, 'CSV differs from frozen signed release');
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'Expected UTF-8 BOM');
  const cleanBytes = bytes.subarray(3).toString('utf8');
  assert.ok(cleanBytes.endsWith('\r\n'), 'Expected CRLF');
  const lines = cleanBytes.slice(0, -2).split('\r\n');
  assert.equal(lines.length, 3, 'Exactly one header and two data rows');
  const [header, ...rows] = lines.map(line => {
    assert.match(line, /^"(?:[^"]|"")*"(?:,"(?:[^"]|"")*")*$/u);
    return Array.from(line.matchAll(/"((?:[^"]|"")*)"/gu), x => x[1].replaceAll('""', '"'));
  });
  assert.deepEqual(header, [...config.columns, config.codeHeader, config.questionHeader, 'Source']);
  assert.equal(rows.length, 2);
  rows.forEach(([label, percent, count, question, wording, source], i) => {
    assert.equal(rows[i].length, header.length);
    assert.deepEqual([label, percent, count, question, source],
      [config.experiences[i], '52', COUNTS[i], CODES[i], SOURCE]);
    assert.ok(wording.startsWith('Question ' + CODES[i].slice(1) + '.'), 'Missing exact publisher question identifier');
  });
  return rows;
}

/** Runs inside the caller's existing serial, allowlisted context. No network hooks or retries. */
async function checkDisabilityReprisal({ base, page, lang, width }) {
  assert.ok(Object.hasOwn(EXPECTED, lang), 'Expected en or fr');
  assert.ok([320, 390, 1280].includes(width), 'Expected a known fixture/browser width');
  const root = new URL(base);
  assert.ok(['http:', 'https:'].includes(root.protocol));
  assert.ok(root.pathname.endsWith('/'), 'Base must be the site directory, with its trailing slash');
  const local = root.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(root.hostname);
  assert.ok(local || root.href === PUBLIC_BASE, 'Only a loopback fixture or exact signed site base is supported');
  const wanted = new URL(ROUTE, root);
  wanted.searchParams.set('lang', lang);
  wanted.hash = ANCHOR;
  const response = await page.goto(wanted.href, { waitUntil: 'domcontentloaded' });
  assert.ok(response, 'Missing main-document response');
  assert.equal(response.status(), 200, 'Disability Data response');
  const checkUrl = () => {
    const current = new URL(page.url());
    assert.equal(current.origin, wanted.origin);
    assert.equal(current.pathname, wanted.pathname);
    assert.equal(current.hash, ANCHOR);
  };
  checkUrl();

  const section = page.locator(ANCHOR);
  await section.waitFor({ state: 'visible' });
  assert.equal(await section.count(), 1, 'Duplicate section');
  assert.equal(await page.locator('#intersections .ixt').count(), 8, 'Original views must remain');
  const other = lang === 'en' ? 'fr' : 'en';

  async function verifyLocale(active) {
    const config = EXPECTED[active];
    const opposite = active === 'en' ? 'fr' : 'en';
    assert.equal(await page.locator('html').getAttribute('lang'), config.locale);
    checkUrl();
    const heading = section.locator('h3 > span:visible');
    assert.equal(await heading.count(), 1);
    assert.equal(clean(await heading.innerText()), config.title);
    const content = section.locator(':scope > div.' + active);
    assert.equal(await content.count(), 1);
    assert.ok(await content.isVisible());
    assert.ok(!(await section.locator(':scope > div.' + opposite).isVisible()));
    const body = clean(await content.innerText());
    assert.ok(body.includes(config.opening), 'Missing conditional question scope');
    assert.ok(body.includes(config.caveat), 'Missing interpretation caveat');
    assert.ok(body.includes(config.rounded), 'Rounded bases are distinct question by question');

    const region = content.locator('[role="region"]');
    const captionId = 'intersections-reprisal-caption-' + active;
    assert.equal(await region.count(), 1);
    assert.equal(await region.getAttribute('tabindex'), '0');
    assert.equal(await region.getAttribute('aria-labelledby'), captionId);
    const table = section.locator('table:visible');
    assert.equal(await table.count(), 1);
    assert.equal(clean(await table.locator('caption[id="' + captionId + '"]').innerText()), config.caption);
    assert.deepEqual((await table.locator('thead th[scope="col"]').allTextContents()).map(clean), config.columns);
    const rows = table.locator('tbody tr');
    assert.equal(await rows.count(), 2);
    for (let i = 0; i < CODES.length; i++) {
      const row = rows.nth(i);
      assert.equal(clean(await row.locator('th[scope="row"] > span').innerText()), config.experiences[i]);
      assert.equal(clean(await row.locator('th[scope="row"] > small').innerText()), '(' + CODES[i] + ')');
      const values = (await row.locator('td.num').allTextContents()).map(clean);
      assert.deepEqual(values, [
        active === 'fr' ? '52 %' : '52%',
        clean(encodedCount(active, COUNTS[i])),
      ]);
      if (width < 600) {
        const labels = await row.locator('td.num').evaluateAll(cells =>
          cells.map(cell => [cell.getAttribute('data-label'), getComputedStyle(cell, '::before').content]));
        assert.deepEqual(labels.map(x => x[0]), config.columns.slice(1));
        labels.forEach(([text, rendered]) =>
          assert.ok(rendered.includes(text), 'Missing localized phone cell label: ' + text));
      }
    }
    assert.equal(await content.locator('a[href="' + SOURCE + '"]').count(), 1);
    const download = section.locator('a[download]:visible');
    assert.equal(await download.count(), 1);
    const filename = CSV_STEM + active + '.csv';
    const downloadUrl = new URL('data/' + filename, wanted).href;
    assert.equal(new URL(await download.getAttribute('href'), page.url()).href, downloadUrl);
    const exportReceipt = {
      verification: local ? 'localhost-download' : 'rendered-link-only',
      expectedCsvSha256: config.sha256,
      downloadUrl,
    };
    if (local) {
      const localActivations = width < 600 ? ['Enter', 'tap'] : ['Enter'];
      for (const method of localActivations) {
        const [file] = await Promise.all([
          page.waitForEvent('download'),
          method === 'tap' ? download.tap() : download.press('Enter'),
        ]);
        assert.equal(file.suggestedFilename(), filename);
        assert.equal(file.url(), downloadUrl);
        const stream = await file.createReadStream();
        const chunks = [];
        for await (const chunk of stream) chunks.push(Buffer.from(chunk));
        const payload = Buffer.concat(chunks);
        parseScopedCsv(payload, active);
        exportReceipt.csvSha256 = sha(payload);
      }
      exportReceipt.activations = localActivations;
    }
    const dimensions = await section.evaluate(el => ({
      width: window.innerWidth,
      client: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      right: Math.ceil(el.getBoundingClientRect().right),
    }));
    assert.equal(dimensions.width, width);
    assert.ok(dimensions.document <= dimensions.client + 4 && dimensions.right <= dimensions.client + 4,
      'Page or section overflows: ' + JSON.stringify(dimensions));
    return { lang: active, filename, records: 2, ...exportReceipt };
  }

  await page.locator('html[lang="' + EXPECTED[lang].locale + '"]').waitFor({ state: 'attached' });
  const first = await verifyLocale(lang);
  const toggle = page.locator('.gce-global-language:visible');
  await toggle.waitFor({ state: 'visible' });
  assert.equal(await toggle.count(), 1);
  await toggle.press('Enter');
  await page.locator('html[lang="' + EXPECTED[other].locale + '"]').waitFor({ state: 'attached' });
  const roundTrip = await verifyLocale(other);
  assert.equal(await page.locator('#intersections .ixt').count(), 8);
  return { case: 'B06-Q62l-Q69l-reprisal', width, mode: local ? 'localhost' : 'public', first, roundTrip };
}

module.exports = checkDisabilityReprisal;
module.exports.checkDisabilityReprisal = checkDisabilityReprisal;
module.exports.parseScopedCsv = parseScopedCsv;
module.exports.expectedCsvSha256 = Object.freeze(Object.fromEntries(Object.entries(EXPECTED).map(([lang, record]) => [lang, record.sha256])));
