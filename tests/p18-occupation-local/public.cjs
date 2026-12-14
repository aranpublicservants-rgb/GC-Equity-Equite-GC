'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,verifyGc0056Live}=require('./live-case.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
async function run(){
  assert.match(release,/^[0-9a-f]{40}$/);
  assert.equal(assets.size,8);
  await serialCases({base,chromium,release,cases:[{
    name:'B08-2022-23-national-occupation-discrimination',
    assets,
    run:async opts=>{
      const result=await verifyGc0056Live(opts);
      assert.equal(result.rows,113);
      assert.equal(result.published,84);
      assert.equal(result.notPublished,29);
      assert.equal(result.publishedZeros,6);
      assert.equal(result.nativeDownloadScope,'not-activated');
      return result;
    }
  }]});
}
run().catch(err=>{console.error(err);process.exitCode=1;});
