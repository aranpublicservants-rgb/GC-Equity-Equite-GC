'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {fixtures,verifyBranch}=require('./case.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
async function main(){
 assert.match(release,/^[a-f0-9]{40}$/);
 const fsx=await fixtures();
 assert.ok(fsx.assets.has('assets/data-visuals.js'));
 await serialCases({base,chromium,release,cases:[{
  name:'Branch Equity rankings and existing comparisons',assets:fsx.assets,
  run:async opts=>{
   const r=await verifyBranch({...opts,fsx,native:false});
   assert.equal(r.publishedCount,2739);
   assert.equal(r.coverageOrganizations,66);
   return r;
  }
 }]});
}
main().catch(e=>{console.error(e);process.exitCode=1;});
