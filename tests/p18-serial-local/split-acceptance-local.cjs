'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const {verifyB08NativeLoopback, FULL_ALLOWED, B08_BLOB} = require('./b08-case.cjs');
const disability = require('./disability-case.cjs');
const {csvReceipts} = require('./csv-receipts.cjs');

const root = process.cwd();
const disabilityPath = 'accessibility-inclusion/disability-data.html';
const disableCsv = Object.keys(disability.expectedCsvSha256).map(l =>
  'accessibility-inclusion/data/pses-2024-women-disabilities-reprisal-' + l + '.csv');
const files = new Set([
  'barrier-comparisons/index.html', 'barrier-comparisons/barrier-aran-reader.js',
  'barrier-comparisons/barrier-aran-reader.css', 'assets/gc-waves-evidence.js',
  'data/wave6-historical-2026-12/wave6-summary.json', ...FULL_ALLOWED, disabilityPath,
  'accessibility-inclusion/disability-aran-reader.css', 'accessibility-inclusion/disability-aran-reader.js',
  'assets/gce-table-switch.css', 'assets/gce-table-switch.js', 'assets/aran-design.css',
  'gc-shared-shell.css', 'gc-shared-shell.js', 'gc-built-in-ai.js', ...disableCsv
]);
const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json', '.csv':'text/csv; charset=utf-8'};
const counts = new Map();
const prefix='/GC-Equity-Equite-GC/';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const gitBlob = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
const disk = rel => fs.readFile(path.join(root, rel));

const host = http.createServer(async (req, res) => {
  try {
    const n = new URL(req.url, 'http://127.0.0.1').pathname;
    if (!n.startsWith(prefix) || (req.method !== 'GET' && req.method !== 'HEAD')) return res.writeHead(404).end();
    let relative = n.slice(prefix.length);
    if (relative === 'barrier-comparisons/') relative += 'index.html';
    if (!files.has(relative)) return res.writeHead(404).end();
    counts.set(relative, (counts.get(relative) || 0) + 1);
    const body = await disk(relative);
    res.writeHead(200, {'Content-Type': types[path.extname(relative)], 'Cache-Control':'no-store'});
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {res.writeHead(500).end();console.error(err);}
});

(async () => {
 await new Promise((ok,error) => {host.once('error',error);host.listen(0,'127.0.0.1',ok);});
 const base='http://127.0.0.1:' + host.address().port + prefix;
 let b;
 try {
  assert.equal(gitBlob(await disk('barrier-comparisons/index.html')), B08_BLOB);
  assert.equal(gitBlob(await disk(disabilityPath)), 'ae03fa1e3257912aabdaeacc32aa42c622970429');
  assert.equal(gitBlob(await disk('assets/gc-waves-evidence.js')), 'f74e06a7193b16667e255819a69c2b2a2174dfa7');
  b = await chromium.launch({headless:true});
  for (const [name,run,csvNames] of [
    ['B08-methodology',verifyB08NativeLoopback,FULL_ALLOWED],
    ['B06-disability-reprisal',disability,disableCsv]
  ]) {
   for (const lang of ['en','fr']) for (const width of [390,1280]) {
    const touch = width === 390;
    const c=await b.newContext({viewport:{width,height:840},locale:lang+'-CA',isMobile:touch,
      hasTouch:touch,acceptDownloads:true,serviceWorkers:'block'});
    try {
      await c.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const page=await c.newPage();
      page.setDefaultTimeout(10000);
      const before = Object.fromEntries(csvNames.map(n=>[n,counts.get(n)||0]));
      const result = await run({base,page,lang,width,touch,release:'signed-checkout'});
      const wanted = name==='B06-disability-reprisal' && touch ? 2 : 1;
      for (const n of csvNames) assert.equal((counts.get(n)||0)-before[n],wanted,n+' localhost native requests');
      console.log(JSON.stringify({name,lang,width,mode:'loopback-native-only',perCsvRequests:wanted,result}));
    } finally {await c.close();}
   }
  }
  // Prove bounded CSV retrieval separately; this is not browser download evidence.
  const manifest = {};
  for (const rel of [...FULL_ALLOWED, ...disableCsv]) {
    const body=await disk(rel);
    manifest[rel]={bytes:body.length,sha256:sha(body)};
  }
  const csv=csvReceipts({base,manifest});
  for(const rel of Object.keys(manifest)) {
    const prior=counts.get(rel)||0;
    const a=await csv.check(new URL(rel,base).href);
    const repeat=await csv.check(new URL(rel,base).href);
    assert.equal(a,repeat);
    assert.equal((counts.get(rel)||0)-prior,1);
    console.log(JSON.stringify({...a,mode:'loopback-endpoint-only'}));
  }
 } finally {
  if(b)await b.close();
  await new Promise(ok=>host.close(ok));
 }
})().catch(err=>{console.error(err);process.exitCode=1});
