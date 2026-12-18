'use strict';
// T19-001 Batch F: workbook browser matching-rows download checks.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const prefix = '/GC-Equity-Equite-GC/';
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml'};

// Minimal stored (uncompressed) ZIP so the fixture workbook needs no dependency.
const crcTable = Array.from({length: 256}, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zipStored(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, text] of entries) {
    const nameBuf = Buffer.from(name), data = Buffer.from(text), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6); central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}
const workbook = zipStored([
  ['xl/workbook.xml', '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Résultats 2024" sheetId="1" r:id="rId1"/></sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
  ['xl/worksheets/sheet1.xml', '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
    + '<row r="1"><c r="A1" t="inlineStr"><is><t>Group, name</t></is></c><c r="B1" t="inlineStr"><is><t>Share</t></is></c></row>'
    + '<row r="2"><c r="A2" t="inlineStr"><is><t>Women</t></is></c><c r="B2" t="inlineStr"><is><t>X</t></is></c></row>'
    + '<row r="3"><c r="A3" t="inlineStr"><is><t>=SUM(A1:A2)</t></is></c><c r="B3"><v>0</v></c></row>'
    + '</sheetData></worksheet>'],
]);
const archivePath = 'data/public-source-archive-2026-11-24/fixture-workbook.xlsx';
const register = {entries: [{id: 'GC-9998', approved: true, scope: 'public-service',
  en: 'Fixture Workbook 2024', fr: 'Classeur fictif 2024', source: 'https://example.gc.ca/source'}]};
const manifest = {files: [{id: 'GC-9998', path: archivePath, bytes: workbook.length}]};

(async () => {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith(prefix)) throw Error('outside');
      let rel = decodeURIComponent(url.pathname.slice(prefix.length));
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + path.sep)) throw Error('outside');
      const body = await fs.readFile(file);
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'});
      res.end(body);
    } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}${prefix}`;
  const browser = await chromium.launch({headless: true, executablePath: process.env.GCE_TEST_CHROMIUM || undefined});
  try {
    for (const lang of ['en', 'fr']) for (const width of [320, 390, 1280]) {
      const fr = lang === 'fr';
      const ctx = await browser.newContext({viewport: {width, height: 900}, acceptDownloads: true});
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      await p.route('**/data/public-source-register-2026-11-24.json',
        route => route.fulfill({contentType: 'application/json', body: JSON.stringify(register)}));
      await p.route('**/data/public-source-archive-2026-11-24/manifest.json',
        route => route.fulfill({contentType: 'application/json', body: JSON.stringify(manifest)}));
      await p.route('**/' + archivePath,
        route => route.fulfill({contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', body: workbook}));
      await p.goto(`${origin}workbook-browser.html?id=GC-9998&lang=${lang}`);
      await p.locator('#export').waitFor({state: 'visible', timeout: 20000});
      await p.waitForFunction(() => !document.getElementById('export').disabled, null, {timeout: 20000});
      assert.deepEqual(errors, []);
      assert.equal(await p.locator('#export').innerText(),
        fr ? 'Télécharger les lignes correspondantes (CSV)' : 'Download matching rows (CSV)');
      const [download] = await Promise.all([
        p.waitForEvent('download', {timeout: 20000}),
        p.locator('#export').click(),
      ]);
      const name = download.suggestedFilename();
      assert.match(name, fr
        ? /^classeur-fictif-2024-resultats-2024-lignes-correspondantes-fr-\d{4}-\d{2}-\d{2}\.csv$/
        : /^fixture-workbook-2024-resultats-2024-matching-rows-en-\d{4}-\d{2}-\d{2}\.csv$/, name);
      const csv = await fs.readFile(await download.path(), 'utf8');
      assert.ok(csv.startsWith('\ufeff"1","Group, name","Share"'), csv);
      assert.ok(csv.includes('"2","Women","X"'), 'suppressed value verbatim: ' + csv);
      assert.ok(csv.includes('"3","\'=SUM(A1:A2)","0"'), 'formula guard and zero preserved: ' + csv);
      assert.equal(await p.locator('#status').innerText(),
        fr ? 'Téléchargement commencé.' : 'Download started.');
      // Search must export only matching rows, not the whole worksheet.
      await p.locator('#search').fill('Women');
      await p.waitForFunction(() => document.getElementById('count').textContent.startsWith('1 '), null, {timeout: 20000});
      const [searchDownload] = await Promise.all([
        p.waitForEvent('download', {timeout: 20000}),
        p.locator('#export').click(),
      ]);
      const searchCsv = await fs.readFile(await searchDownload.path(), 'utf8');
      assert.ok(searchCsv.includes('"2","Women","X"'), 'matching row exported: ' + searchCsv);
      assert.ok(!searchCsv.includes('SUM(A1:A2)'), 'non-matching row excluded: ' + searchCsv);
      assert.equal(await p.locator('#status').innerText(),
        fr ? 'Téléchargement commencé.' : 'Download started.');
      await p.locator('#search').fill('');
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true,
        'page fits the screen');
      assert.deepEqual(errors, []);
      await ctx.close();
      console.log(`PASS workbook-browser downloads ${lang} ${width}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
