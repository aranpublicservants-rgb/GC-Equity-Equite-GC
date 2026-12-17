const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
(async()=>{
 const live=process.env.GCE_TEST_BASE_URL;
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=live||('http://127.0.0.1:'+server.address().port+'/');
 const browser=await chromium.launch({headless:true,
  ...(process.env.GCE_CHROMIUM_EXECUTABLE?{executablePath:process.env.GCE_CHROMIUM_EXECUTABLE}:{}),
  ...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 const paths=new Set();
 try{
  for(const [lang,width] of [['en',1280],['en',390],['fr',1280],['fr',390]]){
   const p=await browser.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844}});
   p.setDefaultTimeout(12000);
   let model=0;
   p.on('request',r=>{if(/huggingface|transformers@/.test(r.url()))model++;});
   await p.goto(base+'?lang='+lang,{waitUntil:'domcontentloaded'});
   await p.locator('#gce-home-ai-guide').click();
   const host=p.locator('#gce-topic-browser'),buttons=host.locator('[data-topic-picker] button');
   const panel=host.locator('[data-topic-panel]'),facets=panel.locator('[data-topic-facets] button'),results=panel.locator('[data-topic-results]');
   await buttons.first().waitFor();
   assert.equal(await buttons.count(),11);
   assert.equal(await p.locator('#gce-assistant-question').evaluate(el=>el.open),true,'the Site Assistant link opens the question panel');
   assert.equal(await p.locator('#gce-guided-finder').evaluate(el=>el.open),false,'the optional guided finder stays closed');
   assert.equal(await panel.isVisible(),false);
   assert.equal(await p.locator('details#gce-safe-ai').count(),0);
   assert.equal(await p.locator('#gce-topic-heading').innerText(),lang==='fr'?'Parcourir par sujet':'Browse by topic');
   for(const btn of await buttons.all()){
    const box=await btn.boundingBox(); assert(box.height>=44&&box.x>=0&&box.x+box.width<=width+1);
    await btn.click();
    assert.equal(await btn.getAttribute('aria-pressed'),'true');
    const [headingBox, firstFacetBox] = await Promise.all([panel.locator('h3').boundingBox(), facets.first().boundingBox()]);
    assert(headingBox && headingBox.y >= 0 && headingBox.y < 440, 'topic heading is in the top half of the viewport');
    assert(firstFacetBox && firstFacetBox.y + firstFacetBox.height <= 844, 'first refinement is visible without manually scrolling');
    const all=await results.locator('a').evaluateAll(aa=>aa.map(a=>a.href));
    assert(all.length>=3);
    assert.equal(await facets.first().getAttribute('aria-pressed'),'true');
    assert.equal(await results.locator('h4').count(),await facets.count()-1);
    for(const to of all){
     const u=new URL(to);assert.equal(u.origin,new URL(base).origin);assert.equal(u.searchParams.get('lang'),lang);
     paths.add(to);
    }
    for(const facet of (await facets.all()).slice(1)){
     await facet.click();
     assert.equal(await results.locator('h4').count(),1);
     assert.equal(await results.locator('h4').innerText(),await facet.innerText());
     assert.equal(await facet.getAttribute('aria-pressed'),'true');
    }
    await facets.first().click();
    assert.deepEqual(await results.locator('a').evaluateAll(aa=>aa.map(a=>a.href)),all);
   }
   await buttons.filter({hasText:lang==='fr'?'Harcèlement, discrimination et racisme':'Harassment, discrimination and racism'}).click();
   assert.equal(await results.locator('a[href*="topic=experience"]').count(),1);
   assert.equal(await results.locator('a[href*="racism-hazard-prevention"]').count(),1);
   assert.equal(await results.locator('a[href*="/recourse/"]').count(),2);
   assert.equal(await results.locator('a[href*="org="]').count(),0);
   assert.equal(model,0,'browsing does not load AI models');
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await p.close();
   console.log('PASS topic browsing',lang,width);
  }
  // Check all curated destinations, including links that change with the language.
  if(!live&&!process.env.GCE_SKIP_DESTINATIONS)for(const to of paths){
   const u=new URL(to),relative=decodeURIComponent(u.pathname.slice(1));
   let file=path.join(root,relative); if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');
   assert(fs.existsSync(file),to);
   if(u.hash){
    const id=u.hash.slice(1),dynamicHome=['public-organization-comparison','public-workforce-flow','public-salary-bands','public-survey','public-executives'].includes(id)&&file===path.join(root,'index.html');
    assert(fs.readFileSync(file,'utf8').includes('id="'+id+'"')||(dynamicHome&&fs.readFileSync(path.join(root,'gc-dashboard.js'),'utf8').includes("sCard('"+id+"',")),to);
   }
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
