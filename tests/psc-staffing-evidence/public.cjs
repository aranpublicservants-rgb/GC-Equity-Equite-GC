'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {runCase:verifyAge}=require('../p18-staffing-age/case.cjs');
const {assets,verifyAnnex}=require('./annex.cjs');
const {model,script,verifyWave}=require('./wave.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
for(const f of [model,script])assets.add(f);
async function run(){
 assert.match(release,/^[0-9a-f]{40}$/);
 assert.equal(assets.size,12);
 await serialCases({base,chromium,release,cases:[{
  name:'Staffing-annual-mobility-dashboard-organization-and-recovered-age',
  assets,
  run:async opts=>{
   const pending=opts.page.waitForResponse(r=>new URL(r.url()).pathname===new URL(model,base).pathname,{timeout:45000});
   const age=await verifyAge({...opts,download:false});
   assert.equal(age.rows,10);
   const annex=await verifyAnnex({...opts,publicCsv:opts.width===1280,native:false});
   assert.equal(annex.annexCounts,20);
   const wave=await verifyWave({...opts,bodyResponse:pending,native:false});
   return {age,annex,wave};
  }
 }]});
}
run().catch(e=>{console.error(e);process.exitCode=1;});
