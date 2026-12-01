// Verify local navigation on the homepage, recourse and equity-group hubs.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://x').pathname));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');fs.readFile(f,(e,bytes)=>{if(e){res.writeHead(404);return res.end();}res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});res.end(bytes);});});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({headless:true});
 try{
  for(const [route,id] of [['','department-data'],['recourse/','union'],['pride-fierte/','experience'],['racialized-racises/','experience']]){
   const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
   await page.goto(base+route+'?lang=en');
   const nav=page.locator('[data-gce-page-contents]');
   await nav.waitFor();
   assert.equal(await nav.count(),1);
   if(!route){
    const links=await nav.locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
    assert.deepEqual(links.slice(0,3),['#department-data','#equity-groups','#equity-data']);
    assert.equal(await page.locator('#equity-groups a[href*="youth-and-students"]').count(),0);
    assert.equal(await page.locator('#related-public-resources a[href*="youth-and-students"]').count(),1);
    assert.ok(await page.evaluate(()=>document.querySelector('#equity-data').compareDocumentPosition(document.querySelector('#gce-home-help')) & Node.DOCUMENT_POSITION_FOLLOWING));
    assert.equal(await page.locator('.gce-two-choices').count(),0);
   }
   const link=nav.locator('a[href="#'+id+'"]');
   await link.click();
   await page.waitForFunction(id=>location.hash==='#'+id,id);
   await page.waitForFunction(id=>document.querySelector('[data-gce-page-contents] a[href="#'+id+'"]')?.getAttribute('aria-current')==='location',id);
   assert.equal(await nav.evaluate(n=>getComputedStyle(n).position),'sticky');
   const bounds=await nav.boundingBox();assert.ok(bounds.y>=0&&bounds.y<100,'sidebar remains in view');
   if(route.includes('fierte')||route.includes('racises'))assert.equal(await page.locator('main nav.toc:visible').count(),0,'no duplicate inline menu');
   await page.setViewportSize({width:390,height:844});
   const selector=nav.locator('select');
   await selector.waitFor();
   assert.equal(await nav.locator('ol').isVisible(),false);
   const other=await selector.locator('option').evaluateAll(opts=>opts.find(o=>o.value&&o.value!==opts.find(x=>x.selected)?.value&&!o.hidden)?.value);
   assert.ok(other,'another section available');
   await selector.selectOption(other);
   await page.waitForFunction(id=>decodeURIComponent(location.hash.slice(1))===id,other);
   await page.goto(base+route+'?lang=fr');
   await nav.waitFor();
   await page.waitForFunction(()=>document.querySelector('[data-gce-page-contents]')?.getAttribute('aria-label')==='Sur cette page');
   console.log('PASS local contents',route||'home');await page.close();
  }
  const dept=await browser.newPage({viewport:{width:1440,height:900}});
  await dept.goto(base+'isc/?lang=en');
  await dept.locator('nav.contents:visible').first().waitFor();
  assert.equal(await dept.locator('nav.contents:visible').count(),1);
  assert.equal(await dept.locator('[data-gce-page-contents]').count(),0,'preserve native department navigation');
  await dept.waitForFunction(()=>!!document.querySelector('#gce-local-tools'));
  assert.ok(await dept.evaluate(()=>document.querySelector('nav.contents').compareDocumentPosition(document.querySelector('#gce-local-tools')) & Node.DOCUMENT_POSITION_FOLLOWING));
  await dept.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
