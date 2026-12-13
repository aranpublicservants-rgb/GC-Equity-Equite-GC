'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,verifyAds}=require('./case.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
async function main(){
 assert.match(release,/^[0-9a-f]{40}$/);
 assert.equal(assets.size,12);
 await serialCases({base,chromium,release,cases:[{
   name:'Staffing-2026-2027-annual-advertisements',assets,
   run:async opts=>{
     const v=await verifyAds({...opts,native:false});
     assert.equal(v.distinctAdvertisements,2429);
     assert.equal(v.organizations,69);
     assert.equal(v.nativeFilteredCsv,false);
     return v;
   }
 }]});
}
main().catch(e=>{console.error(e);process.exitCode=1;});
