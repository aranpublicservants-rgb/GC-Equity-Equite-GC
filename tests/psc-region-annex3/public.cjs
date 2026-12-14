'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,verifyNext}=require('./case.cjs');
const {assets:adsAssets,verifyAds}=require('../psc-annual-advertisements/case.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
async function main(){
 assert.match(release,/^[0-9a-f]{40}$/);
 assert.equal(assets.size,11);
 assert.equal(adsAssets.size,12);
 await serialCases({base,chromium,release,cases:[{
   name:'Staffing-eight-regions-and-new-applicant-shares',assets,
   run:async opts=>{
    const v=await verifyNext({...opts,native:false,publicAnnexCsv:opts.lang==='en'&&opts.width===1280});
    assert.equal(v.annexRows,18);
    assert.equal(v.regionSourceRows,10896);
    return v;
   }
 },{
   name:'Staffing-unchanged-2026-2027-annual-advertisements',assets:adsAssets,
   run:async opts=>{
    const v=await verifyAds({...opts,native:false});
    assert.equal(v.distinctAdvertisements,2429);
    assert.equal(v.sourceGroupRows,116);
    assert.equal(v.organizations,69);
    assert.equal(v.nativeFilteredCsv,false);
    return v;
   }
 }]});
}
main().catch(e=>{console.error(e);process.exitCode=1;});
