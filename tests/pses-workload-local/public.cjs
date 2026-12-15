'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {serialCases}=require('../p18-serial-local/serial-browser.cjs');
const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
const route='public-service-employee-survey/index.html', anchor='#pses-2022-23-workload';
const assets=new Set([route,'public-service-employee-survey/page.js','public-service-employee-survey/page.css','public-service-employee-survey/gc-workload-comparisons.js',
 'gc-workspace.css','gc-workspace.js','gc-shared-shell.css','gc-shared-shell.js','assets/aran-shell.css','assets/aran-workspace.css','assets/aran-pages.css','assets/aran-shell.js',
 'data/pses-2022-23/workload-comparisons.json']);
async function run({page,lang}){
 const url=new URL(route+'?lang='+lang+anchor,base);
 const r=await page.goto(url.href,{waitUntil:'domcontentloaded'});assert.equal(r.status(),200);
 await page.waitForFunction(l=>document.documentElement.lang.startsWith(l),lang);
 const root=page.locator(anchor),rows=root.locator('tbody tr'),question=root.locator(anchor+'-question');
 await question.waitFor({state:'visible'});assert.equal(await question.inputValue(),'Q17');
 assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/73\s*%/);
 await question.selectOption('Q72b');assert.match(await rows.first().innerText(),/27\s*%/);
 await root.locator(anchor+'-scope').selectOption('organizations');assert.equal(await rows.count(),66);
 await root.locator(anchor+'-search').fill(lang==='fr'?'revenu du canada':'Canada Revenue Agency');assert.equal(await rows.count(),1);
 const pending=page.waitForEvent('download');await root.locator('[data-workload-download]').click();
 const download=await pending;assert.equal(download.suggestedFilename(),'GC-0053-Q72b-organizations.csv');
 const csv=await fs.readFile(await download.path(),'utf8');assert.equal(csv.split('\r\n').length,3);
 assert.ok(csv.includes('"GC-0053","2022-23","organizations","1"'));assert.ok(csv.includes('"4,5","21","35585","Published","Publié"'));await download.delete();
 assert.ok(await root.locator('[role=region]').evaluate(e=>e.getBoundingClientRect().right<=innerWidth));
 return {federalResults:2,organizations:66,filteredExport:true,dataDigestVerifiedByReader:true};
}
assert.match(release,/^[a-f0-9]{40}$/);
serialCases({base,chromium,release,cases:[{name:'PSES workload and stress',assets,run}]}).catch(e=>{console.error(e);process.exitCode=1;});
