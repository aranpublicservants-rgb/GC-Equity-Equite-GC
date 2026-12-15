'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const {serialCases} = require('../p18-serial-local/serial-browser.cjs');
const {csvReceipts} = require('../p18-serial-local/csv-receipts.cjs');
const dta = require('./dta-split.cjs');
const indigenous = require('./indigenous-staffing-case.cjs');

const BASE='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const RELEASE=process.env.GCE_DEPLOYED_SHA||'';
const observed=new Set();
const hash=(algorithm,bytes,prefix)=>createHash(algorithm).update(prefix||'').update(bytes).digest('hex');

async function run(){
  assert.match(RELEASE,/^[0-9a-f]{40}$/);
  for(const [file,digest] of Object.entries(indigenous.checkoutPins)){
    const data=await fs.readFile(file);
    assert.equal(hash('sha1',data,'blob '+data.length+'\0'),digest,file);
  }
  for(const [file,expected] of Object.entries(dta.directCsvManifest)){
    const data=await fs.readFile(file);
    assert.equal(data.length,expected.bytes,file);
    assert.equal(hash('sha256',data),expected.sha256,file);
  }
  await serialCases({base:BASE,chromium,release:RELEASE,cases:[
    {name:'B04-DTA-racial-groups-live-render',assets:new Set(dta.browserPaths),run:async opts=>{
      const result=await dta.dtaSplit(opts);
      assert.equal(result.mode,'public');
      assert.equal(result.nativeDownloadScope,'not-activated');
      assert.deepEqual(Object.keys(result.localExports),[]);
      for(const item of Object.values(result.renderedHrefs)){
        const u=new URL(item.href), b=new URL(BASE);
        assert.equal(u.origin,b.origin);
        assert.ok(u.pathname.startsWith(b.pathname));
        const file=u.pathname.slice(b.pathname.length);
        assert.equal(u.href,new URL(file,b).href);
        assert.equal(item.verification,'rendered-link-only');
        assert.ok(Object.hasOwn(dta.directCsvManifest,file));
        assert.deepEqual({bytes:item.bytes,sha256:item.sha256},dta.directCsvManifest[file]);
        observed.add(u.href);
      }
      return result;
    }},
    {name:'CAP010-Indigenous-staffing-source-live-render',assets:new Set(indigenous.browserPaths),run:async opts=>{
      const result=await indigenous.indigenousStaffingCase.run(opts);
      assert.equal(result.nativeDownloadScope,'not-activated');
      assert.equal(result.verification,'rendered-link-only');
      assert.equal(result.downloadClicks,0);
      return result;
    }},
  ]});
  // Separate bounded reads after Chromium closes. No Indigenous CSV request.
  assert.deepEqual([...observed].sort(),Object.keys(dta.directCsvManifest).map(f=>new URL(f,BASE).href).sort());
  const endpoints=csvReceipts({base:BASE,manifest:dta.directCsvManifest});
  for(const href of observed)console.log(JSON.stringify({release:RELEASE,...await endpoints.check(href)}));
}
run().catch(error=>{console.error(error);process.exitCode=1});
