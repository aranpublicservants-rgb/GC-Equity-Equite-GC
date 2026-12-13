'use strict';
const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),live=process.env.GCE_TEST_LIVE_BASE, route='communities/indigenous/';
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
(async()=>{
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=live||'http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  for(const width of [390,1280]){
   const p=await b.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
   try{
    if(process.env.GCE_TEST_OVERLAY)await p.route(u=>u.href.startsWith(base+route+'?'),r=>r.fulfill({contentType:'text/html; charset=utf-8',path:path.join(root,route,'index.html')}));
    const hash='#snps-2025-staffing-barriers';
    await p.goto(base+route+'?lang=fr'+hash,{waitUntil:'domcontentloaded',timeout:30000});
    await p.waitForURL(u=>u.pathname.endsWith('/fr.html'),{timeout:15000});
    const u=new URL(p.url());
    A.equal(u.searchParams.get('lang'),'fr');
    A.equal(u.hash,hash);
    A.equal(await p.locator('html').evaluate(e=>e.lang.slice(0,2)),'fr');
    A.equal(await p.locator(hash).count(),1);await p.locator(hash).waitFor();
    const y=(await p.locator(hash).boundingBox()).y;
    A.ok(y>-100 && y<600,'French page lands near the requested section');
    console.log('PASS French Indigenous bookmark',width);
    // Use a real browser redraw. The first render replaces the static mount classes.
    const mount='#gce-placed-indigenous-psc-appointment-shares';
    const datasetId='6857a6e6-4e50-4b0e-ba8c-3ad890fa2f2a';
    for(const locale of ['en','fr']){
     const page=locale==='fr'?'fr.html':'index.html';
     await p.goto(base+route+page+mount,{waitUntil:'domcontentloaded'});
     A.equal(await p.locator('html').evaluate(e=>e.lang.slice(0,2)),locale);
     A.equal(new URL(p.url()).hash,mount);
     const section=p.locator(mount);
     const picker=section.locator('select[id$="-view"]');
     await picker.waitFor({state:'visible',timeout:15000});
     A.deepEqual(await picker.locator('option').evaluateAll(options=>options.map(x=>x.value)),['0','1']);
     const source=section.locator('a[href$="'+datasetId+'"]');
     const pub=locale==='fr'
      ?'https://ouvert.canada.ca/data/fr/dataset/'+datasetId
      :'https://open.canada.ca/data/en/dataset/'+datasetId;
     for(const step of ['0','1','0']){
      if(await picker.inputValue()!==step)await picker.selectOption(step);
      A.equal(await picker.inputValue(),step);
      A.equal(await source.count(),1);
      A.ok(await source.isVisible());
      A.equal(await source.getAttribute('href'),pub,locale+' publisher after selection '+step);
      const csv=section.locator('a[href$="/psc/ar4'+(step==='0'?'d':'e')+'.csv"]');
      A.equal(await csv.count(),1,locale+' matching CSV after selection '+step);
      A.ok(await csv.isVisible());
      A.equal(new URL(p.url()).hash,mount);
     }
     A.match(await p.locator('#view-experience').textContent(),locale==='fr'?/est une publication distincte/:/is a separate publication/);
     console.log('PASS Indigenous publisher on both views and return',locale,width);
    }
    if(!live&&width===1280){
     // A mount without generated-placement provenance cannot opt into the override.
     // Alter only the exact section class in local HTML; its two URL attributes stay.
     const expected='<section class="gce-wave-mount gce-placed" id="'+mount.slice(1)+'"';
     const input=fs.readFileSync(path.join(root,route,'fr.html'),'utf8');
     A.equal(input.split(expected).length,2);
     const body=input.replace(expected,expected.replace(' gce-placed',''));
     // A fresh page guarantees a document response, not a same-page fragment change.
     const negative=await b.newPage({viewport:{width,height:844}});
     try{
      let served=0;
      const frPath=new URL(base+route+'fr.html');
      await negative.route(u=>u.origin===frPath.origin&&u.pathname===frPath.pathname,r=>{
       served++;
       return r.fulfill({contentType:'text/html; charset=utf-8',body});
      });
      await negative.goto(base+route+'fr.html'+mount,{waitUntil:'domcontentloaded'});
      A.equal(served,1,'the non-generated fixture was served once');
      const section=negative.locator(mount);
      const picker=section.locator('select[id$="-view"]');
      await picker.waitFor({state:'visible',timeout:15000});
      A.equal(await section.getAttribute('data-gce-source-url-fr'),'https://ouvert.canada.ca/data/fr/dataset/'+datasetId);
      for(const step of ['0','1']){
       if(await picker.inputValue()!==step)await picker.selectOption(step);
       A.equal(await section.locator('a[href$="'+datasetId+'"]').getAttribute('href'),'https://open.canada.ca/data/en/dataset/'+datasetId);
      }
      console.log('PASS non-generated mount retains the original publisher');
     }finally{await negative.close()}
    }
   }finally{await p.close()}
  }
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
