'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const {serialCases} = require('./serial-browser.cjs');
const {csvReceipts} = require('./csv-receipts.cjs');
const {verifyB08, B08_BLOB, FULL_ALLOWED} = require('./b08-case.cjs');
const disability = require('./disability-case.cjs');

const BASE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const RELEASE = process.env.GCE_DEPLOYED_SHA || '';
const DIS_ROUTE = 'accessibility-inclusion/disability-data.html';
const DIS_BLOB = 'ae03fa1e3257912aabdaeacc32aa42c622970429';
const COMMON = ['assets/aran-design.css','gc-shared-shell.css','gc-shared-shell.js'];
const B08_ASSETS = new Set([
  'barrier-comparisons/','barrier-comparisons/barrier-aran-reader.css','barrier-comparisons/barrier-aran-reader.js',
  'gc-built-in-ai.js','assets/gc-waves-evidence.js','data/wave6-historical-2026-12/wave6-summary.json',...COMMON
]);
const DIS_ASSETS = new Set([
  DIS_ROUTE,'accessibility-inclusion/disability-aran-reader.css','accessibility-inclusion/disability-aran-reader.js',
  'assets/gce-table-switch.css','assets/gce-table-switch.js',...COMMON
]);
const RAW = {
  [FULL_ALLOWED[0]]:{bytes:43999,sha256:'dbb8dbe7cd267c341ba91f20192e8813fa32f2876d4c97a41acb7ccb07808de5'},
  [FULL_ALLOWED[1]]:{bytes:151851,sha256:'653cb3b8fb495bf9840d88b2c811fb39558a91a392a3b66a879cca599d113620'},
  'accessibility-inclusion/data/pses-2024-women-disabilities-reprisal-en.csv':{bytes:758,sha256:'bc5f69151358d8dbe9a316873e7a3b5330773d824c1e78497d297d7acf697a75'},
  'accessibility-inclusion/data/pses-2024-women-disabilities-reprisal-fr.csv':{bytes:916,sha256:'fb62f33bc2bf3eba8bb46cd64b138b970b57f2e40188374ccaa2e5da73c6884e'}
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const gitBlob = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
const observed = new Set();
function attest(u, expectedHash) {
  const href = new URL(u);
  assert.equal(href.origin,new URL(BASE).origin);
  assert.ok(href.pathname.startsWith(new URL(BASE).pathname));
  const key = href.pathname.slice(new URL(BASE).pathname.length);
  assert.equal(href.href,new URL(key,BASE).href);
  assert.ok(Object.hasOwn(RAW,key),'unknown CSV target');
  assert.equal(expectedHash,RAW[key].sha256);
  observed.add(href.href);
}

(async()=>{
  assert.match(RELEASE,/^[0-9a-f]{40}$/);
  assert.equal(gitBlob(await fs.readFile('barrier-comparisons/index.html')), B08_BLOB);
  assert.equal(gitBlob(await fs.readFile(DIS_ROUTE)), DIS_BLOB);
  assert.equal(gitBlob(await fs.readFile('data/wave6-historical-2026-12/wave6-summary.json')), '7693b10c21f0e7d131e8884ebfad762c441be286');
  assert.equal(gitBlob(await fs.readFile('assets/gc-waves-evidence.js')), 'f74e06a7193b16667e255819a69c2b2a2174dfa7');
  for(const [f,expect] of Object.entries(RAW)) {
    const bytes = await fs.readFile(f);
    assert.equal(bytes.length,expect.bytes);
    assert.equal(sha(bytes),expect.sha256);
  }
  await serialCases({base:BASE,chromium,release:RELEASE,cases:[
    {name:'B08-compare-methodology-live-render',assets:B08_ASSETS,run:async opts=>{
      const result=await verifyB08(opts);
      assert.equal(result.nativeDownloadScope,'not-activated');
      for(const x of Object.values(result.renderedHrefs)) attest(x.href,x.sha256);
      return result;
    }},
    {name:'B06-disability-reprisal-live-render',assets:DIS_ASSETS,run:async opts=>{
      const checked=[];
      const capture=async res=>{
        if(!res.request().isNavigationRequest() || new URL(res.url()).pathname!==new URL(DIS_ROUTE,BASE).pathname) return;
        assert.equal(res.status(),200);
        return gitBlob(await res.body());
      };
      opts.page.on('response',r=>{
        const completion=capture(r);
        // Register observers synchronously and join below; no uncaught error.
        completion.catch(()=>{});
        checked.push(completion);
      });
      const result=await disability(opts);
      const pages=(await Promise.all(checked)).filter(Boolean);
      assert.ok(pages.length>=1);
      assert.ok(pages.every(value=>value===DIS_BLOB));
      assert.equal(result.mode,'public');
      for(const x of [result.first,result.roundTrip]){
        assert.equal(x.verification,'rendered-link-only');
        attest(x.downloadUrl,x.expectedCsvSha256);
      }
      return {...result,nativeDownloadScope:'not-activated',htmlBlob:DIS_BLOB};
    }}
  ]});
  // Chromium is closed. All links must have been observed before any CSV GET.
  assert.deepEqual([...observed].sort(),Object.keys(RAW).map(k=>new URL(k,BASE).href).sort());
  const raw=csvReceipts({base:BASE,manifest:RAW});
  for(const href of observed) console.log(JSON.stringify({release:RELEASE,...await raw.check(href)}));
})().catch(err=>{console.error(err); process.exitCode=1});
