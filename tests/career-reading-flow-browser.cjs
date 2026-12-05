'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv'};
const server=http.createServer(async (req,res)=>{try{
 let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 if((await fs.stat(file)).isDirectory())file=path.join(file,'index.html');
 const body=await fs.readFile(file);res.writeHead(200,{'content-type':MIME[path.extname(file)]||'application/octet-stream'}).end(body);
}catch{res.writeHead(404).end();}});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=process.env.GCE_TEST_LIVE_BASE||'http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({args:['--no-sandbox'],...(process.env.GCE_TEST_CHROMIUM?{executablePath:process.env.GCE_TEST_CHROMIUM}:{}),...(process.env.GCE_TEST_LIVE_BASE&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  for(const lang of ['en','fr']) for(const width of [390,1280]) for(const js of [true,false]){
   const p=await b.newPage({viewport:{width,height:880},javaScriptEnabled:js,reducedMotion:"reduce",ignoreHTTPSErrors:true});
   try{
    const url=new URL(lang==='fr'?'career-development/index-fr.html?lang=fr':'career-development/?lang=en',base);
    const response=await p.goto(url.href,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
    if(js)await p.locator('html:not(.no-js) #guide-tool [data-goal]').first().waitFor();
    else await p.locator('html.no-js #main-content h1').waitFor();
    const h1=p.locator('#main-content h1'), tasks=p.locator('#main-content .first-visit'), hint=p.locator('#connections .hero-roadmap');
    assert.equal(await h1.count(),1);assert.equal(await tasks.count(),1);assert.equal(await hint.count(),1);
    assert.ok(await h1.isVisible());assert.ok(await hint.isVisible());
    const firstEvidence=p.locator(js?'#guide h2':'#pathways h2');
    assert.equal(await p.locator('#guide').isVisible(),js);
    const head=await h1.boundingBox(),quick=await tasks.boundingBox(),evidence=await firstEvidence.boundingBox(),road=await hint.boundingBox();
    assert.ok(head&&quick&&evidence&&road,'each expected reading step is visible');
    assert.ok(head.y<quick.y&&quick.y<evidence.y&&evidence.y<road.y,'title and task links lead; roadmap appears with connections');
    assert.ok(await p.locator('#template-output').isVisible(),'conversation draft is readable in both modes');
    assert.equal(await p.locator('#plan .plan-editor').isVisible(),js);
    if(!js)assert.ok(await p.locator('#plan noscript .note').isVisible(),'manual planning instructions are visible');
    assert.deepEqual(await tasks.locator('a').evaluateAll(as=>as.map(x=>x.getAttribute('href'))),['#pathways','#mobility','#applications','#languages','#plan']);
    for(const link of await tasks.locator('a').all()){
     const target=await link.getAttribute('href');
     assert.ok(await link.isVisible(),target+' shortcut');
     assert.ok(await p.locator(target+' h2').isVisible(),target+' destination heading');
    }
    assert.equal(await hint.locator('a').getAttribute('href'),'#templates');
    assert.equal(await p.locator('#main-content .hero .hero-roadmap').count(),0);
    assert.ok(await p.locator('#resources .resource-card a').count()>0);
    await tasks.locator('a[href="#applications"]').click();
    assert.equal(new URL(p.url()).hash,'#applications');
    await tasks.locator('a[href="#plan"]').click();
    assert.equal(new URL(p.url()).hash,'#plan');
    await hint.locator('a').click();
    assert.equal(new URL(p.url()).hash,'#templates');
    console.log('PASS career reading flow',lang,width,js?'interactive':'no JavaScript');
   } finally {await p.close();}
  }
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
