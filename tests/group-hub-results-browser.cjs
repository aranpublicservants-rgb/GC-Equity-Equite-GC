'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix))throw Error();let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep))throw Error();if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404);res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix,browser=await chromium.launch({headless:true});try{
 for(const route of ['pride-fierte/','racialized-racises/'])for(const [lang,width] of [['en',1280],['fr',390]]){
  const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
  try{
   await page.goto(base+route+'?lang='+lang,{waitUntil:'domcontentloaded'});
   const question=page.locator('#qxQuestion'),table=page.locator('#qxOut table'),download=page.locator('[data-hub-download="survey"]');
   await table.waitFor({timeout:45000});
   const values=await question.locator('option').evaluateAll(es=>es.map(e=>e.value).filter(Boolean));assert.ok(values.length>1);
   const selected=values.find(v=>v!=='Q65')||values[0];await question.selectOption(selected);
   await page.waitForFunction(v=>new URL(location.href).searchParams.get('qxQuestion')===v,selected);
   const snapshot=await table.locator('tbody').innerText();
   const [file]=await Promise.all([page.waitForEvent('download'),download.click()]);
   assert.ok(file.suggestedFilename().endsWith('.csv'));assert.ok(fs.readFileSync(await file.path(),'utf8').length>40);
   await page.reload({waitUntil:'domcontentloaded'});await table.waitFor({timeout:45000});assert.equal(await question.inputValue(),selected);assert.equal(await table.locator('tbody').innerText(),snapshot);
   const org=page.locator('#profileOrg');await page.waitForFunction(()=>document.querySelector('#profileOrg')?.options.length>1);
   const opt=await org.locator('option').evaluateAll(es=>es.map(e=>e.value).find(Boolean));await org.selectOption(opt);
   await page.locator('#profileOut table').first().waitFor();await page.waitForFunction(()=>!!new URL(location.href).searchParams.get('profileOrg'));
   assert.ok(await page.locator('[data-hub-download="organization"]').isEnabled());
   assert.ok(await page.locator('[data-hub-share="organization"]').isEnabled());
   console.log('PASS group results, local CSV and preserved selection',route,lang,width);
  }finally{await page.close();}
 }
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
