'use strict';
const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),live=process.env.GCE_TEST_LIVE_BASE;
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
(async()=>{
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=live||'http://127.0.0.1:'+server.address().port+'/',url=new URL('canadian-radio-television-and-telecommunications-commission/',base).href;
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});

 try{
  await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async l=>{
   const p=await b.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:900}});
   try{
    if(process.env.GCE_TEST_OVERLAY)await p.route(u=>u.pathname===new URL(url).pathname||u.pathname.endsWith('/gc-shared-shell.js'),r=>{
     const js=new URL(r.request().url()).pathname.endsWith('/gc-shared-shell.js');
     return r.fulfill({contentType:js?'application/javascript; charset=utf-8':'text/html; charset=utf-8',path:path.join(root,js?'overlay-shell.js':'canadian-radio-television-and-telecommunications-commission/index.html')});
    });
    await p.goto(url+'?lang='+l,{waitUntil:'domcontentloaded',timeout:45000});
    const profile=p.locator('#lang-'+l),guide=l==='en'?'data-guide':'guide-donnees',work=l==='en'?'who-works':'qui-travaille';
    const workforce=profile.locator('section[aria-labelledby="'+work+'"]'),table=workforce.locator('table').first();
    await table.waitFor();
    const a=profile.locator('.gce-department-first-visit');await a.waitFor();
    A.equal(await a.count(),1); A.equal(await a.locator('a').count(),6);
    A.ok(await workforce.evaluate(n=>n.nextElementSibling.classList.contains('gce-department-first-visit')));
    A.ok((await table.boundingBox()).y<(width===390?2950:2200),'first workforce table occurs earlier');
    A.match(await table.innerText(),l==='en'?/Black employees\s+37\s+5\.4%/:/Personnes noires\s+37\s+5,4\s*%/i);
    const f=profile.locator('.crtc-topic-finder');A.equal(await f.getAttribute('open'),null);
    await profile.locator('.crtc-overview-indicators a').first().click();
    A.equal(new URL(p.url()).hash,'#'+work);
    await p.evaluate(id=>location.hash=id,guide);
    await f.locator('[data-guide-topic="workforce"]').click();
    const answer=f.locator('.dp-guide-answer');
    await answer.locator('h3').waitFor();
    A.match(await answer.innerText(),l==='en'?/Black employees\s+5\.4%/:/Personnes noires\s+5,4\s*%/i);
    console.log('PASS CRTC early evidence',l,width);
   }finally{await p.close()}
  })));
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
