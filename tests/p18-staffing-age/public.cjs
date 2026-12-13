'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,runCase}=require('./case.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
async function run(){
 assert.match(release,/^[0-9a-f]{40}$/);
 assert.equal(assets.size,8);
 await serialCases({base,chromium,release,cases:[{
  name:'B08-2023-national-staffing-barriers-by-age',
  assets,
  run:async opts=>{
   const result=await runCase({...opts,download:false});
   assert.equal(result.rows,10);
   assert.equal(result.sourceRecords,40);
   assert.equal(result.nativeDownload,false);
   return result;
  }
 }]});
}
run().catch(error=>{console.error(error);process.exitCode=1;});
