'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const {assets,verifyTypeahead}=require('./case.cjs');
const release=process.env.GCE_DEPLOYED_SHA||'';
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
async function main(){
 assert.match(release,/^[0-9a-f]{40}$/);
 const allowed=new Set([...assets].filter(p=>p!=='index.html'));
 assert.equal(allowed.size,11);
 await serialCases({base,chromium,release,cases:[{
   name:'Department-typeahead-and-list',assets:allowed,
   run:async opts=>{
    const result=await verifyTypeahead({...opts,native:false});
    assert.equal(result.profiles,231);
    return result;
   }
 }]});
}
main().catch(e=>{console.error(e);process.exitCode=1;});
