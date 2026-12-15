'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,verify}=require('./case.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
async function main(){
 assert.match(release,/^[0-9a-f]{40}$/);
 assert.equal(assets.size,10);
 await serialCases({base,chromium,release,cases:[{
   name:'Staffing-first-official-language',assets,
   run:async opts=>{
    const r=await verify({...opts,native:false});
    assert.equal(r.organizations,91);assert.equal(r.years,16);assert.equal(r.realZeroVerified,true);
    return r;
   }
 }]});
}
main().catch(e=>{console.error(e);process.exitCode=1;});
