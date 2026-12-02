'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const fixture=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script defer src="/assets/data-visuals.js"></script><main><h1>Published workforce</h1>
<section><h2>Workforce representation</h2><table><caption>Representation and availability</caption><thead><tr><th>Year</th><th>Representation (%)</th><th>Availability (%)</th></tr></thead><tbody><tr><th>2022</th><td>0%</td><td>25%</td></tr><tr><th>2023</th><td>X</td><td>50%</td></tr><tr><th>2024</th><td>100%</td><td>75%</td></tr></tbody></table><p class="source"><a href="https://example.org/source">Source</a></p></section>
<div class="evidence-chart"><div class="chart-plot"><div class="bar-fill" id="original"></div><div class="comparison"><div class="bar-fill" id="benchmark"></div></div></div></div></main></html>`;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(fixture.replace('lang="en"','lang="'+(url.searchParams.get('lang')==='fr'?'fr':'en')+'"'));}
 const assets={'/assets/data-visuals.js':'text/javascript; charset=utf-8','/assets/data-visuals.css':'text/css; charset=utf-8'};
 if(!Object.hasOwn(assets,url.pathname)){res.writeHead(404);return res.end();}
 res.setHeader('content-type',assets[url.pathname]);res.end(fs.readFileSync(path.join(root,url.pathname.slice(1))));
});
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const [lang,width] of [['en',1280],['fr',390]]){
   const page=await browser.newPage({viewport:{width,height:860}});await page.goto('http://127.0.0.1:'+server.address().port+'/?lang='+lang);
   const host=page.locator('section .dv-widget').first();
   await host.locator('summary').first().click();
   await host.locator('.dv-views button').nth(1).click();
   const plot=host.locator('.dv-svg');
   await plot.waitFor();
   assert.equal(await plot.locator('rect[fill="#2D6099"]').count()>1,true,'primary marks and legend use federal blue');
   assert.equal(await plot.locator('rect[fill="#143759"]').count()>1,true,'second series has a navy legend swatch');
   const raised=plot.locator('[data-point]');assert.equal(await raised.count(),6);
   assert.match(await raised.nth(2).getAttribute('aria-label'),/Suppressed|Supprimé/);
   assert.equal(await raised.nth(2).locator('rect,circle').count(),0,'suppression is not converted to a mark');
   assert.match(await raised.first().getAttribute('aria-label'),/0 ?%/);
   assert.equal(await host.locator('.dv-source a').getAttribute('href'),'https://example.org/source');
   const svgDownload=page.waitForEvent('download');
   await host.getByRole('button',{name:/SVG/}).click();
   const download=await svgDownload;
   const svg=fs.readFileSync(await download.path(),'utf8');
   assert.ok(svg.includes('fill="#2D6099"')&&svg.includes('https://example.org/source'),'the standalone SVG keeps palette and source metadata');
   await host.locator('select[id$="-kind"]').selectOption('trend');
   assert.equal(await plot.locator('path[stroke="#143759"][stroke-dasharray="10 5"]').count()>0,true);
   await host.locator('select[id$="-kind"]').selectOption('heatmap');
   assert.ok(await plot.locator('rect[fill="rgb(20,55,89)"]').count()>0);
   assert.ok(await plot.locator('rect[fill="#f0f2f5"]').count()>0);
   assert.equal(await page.locator('#original').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(45, 96, 153)');
   assert.match(await page.locator('#benchmark').evaluate(e=>getComputedStyle(e).backgroundImage),/repeating-linear-gradient/);
   await page.evaluate(()=>document.documentElement.dataset.theme='dark');
   assert.equal(await page.locator('#original').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(131, 181, 231)');
   await page.evaluate(()=>document.documentElement.dataset.theme='contrast');
   assert.equal(await page.locator('#original').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)');
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS English desktop and French phone charts, legend, heatmap, suppression, SVG and legacy palette.');
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
