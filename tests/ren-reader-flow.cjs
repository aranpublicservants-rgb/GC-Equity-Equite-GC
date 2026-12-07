const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const cp=require('node:child_process');
const file='racialized-executives/index.html';
const original=process.env.REN_PRESERVE_BASE;
if(original){
   const prior=cp.execFileSync('git',['show',original+':'+file],{encoding:'utf8',maxBuffer:8*1024*1024});
   const result=fs.readFileSync(file,'utf8');
   const pattern=/<nav class="data-nav"[^>]*>[\s\S]*?<\/nav>/g;
   const removed=[...prior.matchAll(pattern)];
   // Later workflow changes start from the already consolidated page. Such
   // candidates must preserve that page byte for byte.
   assert.ok(removed.length<=1,'The baseline has at most one redundant in-page index');
   assert.equal(result,prior.replace(pattern,''),removed.length?'Only the redundant in-page index is removed':'The consolidated page remains byte-identical');
}
const base=process.env.REN_TEST_BASE||'http://127.0.0.1:8377/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM});
 try{for(const lang of ['en','fr'])for(const width of [390,1280]){
   const p=await browser.newPage({viewport:{width,height:850}});
   await p.goto(new URL('racialized-executives/?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
   assert.equal(await p.locator('main h1').innerText(),lang==='fr'?'Réseau des cadres racialisés':'Racialized Executives Network');
   const index=p.locator('main nav.contribution-section-links');
   assert.equal(await index.count(),1);
   assert.equal(await index.getAttribute('aria-label'),lang==='fr'?'Sur cette page':'On this page');
   assert.equal(await p.locator('main nav.data-nav').count(),0);
   for(const section of ['representation','careers','workplace','organizations','contribute','resources','sources']){
     const link=index.locator('a[href="#'+section+'"]');
     assert.equal(await link.count(),1,section);
     await link.click();
     await p.waitForFunction(s=>location.hash==='#'+s,section);
     assert.equal(await p.locator('#'+section).count(),1);
   }
   const trend=p.locator('.trend-panel:has(svg[role="img"])').first();
   await trend.waitFor();
   const border=await trend.evaluate(e=>[getComputedStyle(e).borderTopWidth,getComputedStyle(e).borderTopColor]);
   assert.deepEqual(border,['2px','rgb(178, 56, 68)']);
   const download=p.locator('#sources a[download][href="network-data.zip"]');
   assert.equal(await download.count(),1);
   console.log('REN in-page navigation and evidence',lang,width);
   await p.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
