const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});

(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;const browser=await chromium.launch({headless:true});try{
 for(const width of [1280,390])for(const lang of ['en','fr'])for(const route of ['where-data-agree.html','staffing.html','call-to-action.html']){
  const page=await browser.newPage({viewport:{width,height:900}});
  try{
   await page.goto(base+route+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForFunction(l=>document.documentElement.lang===l,lang);
   if(route==='staffing.html')await page.locator('#st-loading').waitFor({state:'hidden',timeout:90000});
   const legacy=page.locator('main ul.wda-jump,main ul.cta-jump'),menu=page.locator('.gce-section-menu');
   await legacy.filter({has:page.locator('a[href^="#"]')}).waitFor({state:'attached'});
   await page.waitForFunction(()=>document.querySelector('main ul.wda-jump,main ul.cta-jump')?.classList.contains('gce-replaced-toc'),{},{timeout:30000});
   assert.equal(await menu.count(),1,route+' one section menu');
   assert.equal(await legacy.isVisible(),false,route+' duplicate menu hidden');
   if(width<850)await menu.locator('details>summary').click();
   const original=await legacy.locator('a[href^="#"]').evaluateAll(aa=>aa.filter(a=>!a.closest('[hidden],[aria-hidden="true"]')).map(a=>a.hash));
   const shared=await menu.locator('a[href^="#"]').evaluateAll(aa=>aa.map(a=>a.hash));
   assert.ok(original.length>1&&original.every(h=>shared.includes(h)),route+' preserves available original destinations');
   assert.equal(new Set(shared).size,shared.length,route+' no duplicate links');
   assert.ok(await menu.locator('a[href^="#"]').first().isVisible());
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4),true,route+' reflow');
   console.log('PASS single evidence outline '+route+' '+lang+' '+width);
  }finally{await page.close()}
 }
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
