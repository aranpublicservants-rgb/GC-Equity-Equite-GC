'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,verifyIscIndigenous983}=require('./case.cjs');

const release=process.env.GCE_DEPLOYED_SHA||'';
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
async function run(){
  assert.match(release,/^[0-9a-f]{40}$/);
  assert.equal(assets.size,13);
  assert.ok([...assets].every(x=>/\.(?:html|js|css)$/.test(x)));
  await serialCases({base,chromium,release,cases:[{
    name:'B06-ISC-Indigenous-workplace-results',
    assets,
    run:async opts=>{
      const result=await verifyIscIndigenous983(opts);
      assert.equal(result.published,28);
      assert.equal(result.suppressed,4);
      assert.equal(result.downloads.length,2);
      return {...result,verification:'rendered-and-data-url',nativeDownloadScope:'not-activated'};
    }
  }]});
}
run().catch(e=>{console.error(e);process.exitCode=1;});
