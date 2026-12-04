'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const viewer = fs.readFileSync(path.resolve(__dirname, '../assets/employer-equity-csv-viewer.js'), 'utf8');
const rows = Array.from({length: 35}, (_, i) => ['Group '+(i+1), i===34 ? 'X' : i+'%']);
const csv = ['Group,Representation (%)', ...rows.map(r=>r.join(','))].join('\n');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
  for(const lang of ['en','fr']) for(const width of [1280,390]){
   const page=await browser.newPage({viewport:{width,height:900}});
   try {
    await page.route('https://example.test/**', async route=>{
     const url=new URL(route.request().url());
     if(url.pathname==='/source.csv') return route.fulfill({contentType:'text/csv',body:csv});
     if(url.pathname==='/bad.csv') return route.fulfill({contentType:'text/csv',body:'Group,Representation (%)\nA,10%\nB,20%,extra'});
     return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><main><div class="employer-files" lang="'+lang+'"><div class="dataset-card"><a href="/source.csv">Published source</a></div><div class="dataset-card"><a href="/bad.csv">Malformed source</a></div></div></main></html>'});
    });
    await page.goto('https://example.test/');
    await page.addScriptTag({content:viewer});
    const cards=page.locator('.dataset-card');
    const good=cards.nth(0), bad=cards.nth(1);
    await good.locator('.csv-preview-toggle').click();
    const table=good.locator('table');
    await table.waitFor();
    assert.equal(await table.locator('tbody tr').count(),30);
    const data=await table.evaluate(t=>t._gceVisualData);
    assert.deepEqual(data.rows,rows);
    assert.equal(data.sources[0].url,'https://example.test/source.csv');
    assert.equal(data.lang,lang);
    await good.locator('.csv-preview-next').click();
    assert.equal(await table.locator('tbody tr').count(),35);
    assert.deepEqual(await table.evaluate(t=>t._gceVisualData.rows),rows);
    await bad.locator('.csv-preview-toggle').click();
    await bad.locator('table').waitFor();
    assert.equal(await bad.locator('table').evaluate(t=>t.hasAttribute('data-no-visual')&&!t._gceVisualData),true);
    console.log('PASS full CSV source rows, suppression, pagination, malformed shape:',lang,width);
   } finally {await page.close();}
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
