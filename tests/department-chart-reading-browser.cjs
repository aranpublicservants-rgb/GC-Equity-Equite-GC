'use strict';
const assert=require('node:assert/strict'),{readFile,stat}=require('node:fs/promises');
const http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv'};
const server=http.createServer(async(req,res)=>{
 try{
  let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if((await stat(file)).isDirectory())file=path.join(file,'index.html');
  const content=await readFile(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(content);
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.GCE_TEST_CHROMIUM?{executablePath:process.env.GCE_TEST_CHROMIUM}:{})});
 try{
  for(const width of [390,1280])for(const lang of ['en','fr']){
   const page=await browser.newPage({viewport:{width,height:820}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/isc/?lang='+lang,{waitUntil:'domcontentloaded'});
   const article=page.locator('#lang-'+lang+' article');
   await article.locator('.guide-download').waitFor();
   await article.locator('.isc-master-reveal').click();
   await article.locator('.isc-detail-toggle').first().waitFor();
   await article.locator('.isc-detail-toggle').first().click();
   const tables=article.locator('table:visible');
   for(let i=0;i<Math.min(await tables.count(),20);i++)await tables.nth(i).scrollIntoViewIfNeeded();
   const chart=article.locator('.dv-reading:visible').first();
   const next=article.locator('.dv-reading:visible').nth(1);
   await chart.locator('figure:visible').waitFor();await next.locator('figure:visible').waitFor();
   assert.equal(await chart.locator('.dv-reading-options').evaluate(el=>el.open),false);
   assert.equal(await chart.evaluate(el=>getComputedStyle(el).borderTopWidth),'2px');
   // The approved shared red token is #B23844 (docs/DESIGN-STANDARD.md).
   assert.equal(await chart.evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(178, 56, 68)');
   assert.equal(await chart.evaluate(el=>!!el.nextElementSibling?.getClientRects().length),true);
   if(width===390){
    const bars=chart.locator('.dv-reading-bars:visible');
    assert.ok(await bars.locator('li').count()>1,'phone chart has readable in-flow labels and values');
    assert.ok(await bars.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.equal(await chart.locator('.dv-svg').isVisible(),false);
   }else assert.ok(await chart.locator('.dv-svg').isVisible());
   const [csv]=await Promise.all([page.waitForEvent('download'),chart.locator('.dv-downloads>button').click()]);
   assert.match(csv.suggestedFilename(),lang==='fr'?/-lignes-filtrees-fr\.csv$/:/-filtered-rows-en\.csv$/);
   assert.match(await readFile(await csv.path(),'utf8'),/2025|Repr.sentation/i);
   await chart.locator('.dv-reading-options>summary').click();
   await chart.locator('.dv-reading-options .dv-views button').nth(2).click();
   assert.ok(await next.locator('figure').isVisible(),'viewing one chart does not close another');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS: open department charts, red rules, responsive labels and local CSV:',width,lang);
  }
 }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exit(1);});
