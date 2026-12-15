'use strict';
const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),live=process.env.GCE_TEST_LIVE_BASE,route='accessibility-inclusion/disability-data.html';
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript; charset=utf-8','.json':'application/json','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
(async()=>{
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=new URL(route,live||'http://127.0.0.1:'+server.address().port+'/').href;
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async lang=>{
   const p=await b.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844}});
   try{
    if(process.env.GCE_TEST_OVERLAY)await p.route(x=>x.pathname.endsWith(route),r=>r.fulfill({contentType:'text/html; charset=utf-8',path:path.join(root,route)}));
    await p.goto(url+'?lang='+lang,{waitUntil:'domcontentloaded',timeout:45000});
    const menu=p.locator('.gce-native-section-nav#disability-section-nav');
    await menu.waitFor({state:'attached'});
    A.equal(await p.locator('.gce-section-menu').count(),1);
    const order=await p.locator('main > section[id]').evaluateAll(xs=>xs.map(x=>x.id));
    A.deepEqual(await menu.locator('a[href^="#"]').evaluateAll(xs=>xs.map(x=>x.hash.slice(1))),order);
    A.deepEqual(order.slice(0,7),['home','representation','pses','pses-trends','gc0055-workplace-health','barriers','accommodation']);
    A.equal(await p.locator('html').evaluate(x=>x.lang.slice(0,2)),lang);
    A.equal(await p.locator('#pwd-page-search').evaluate(x=>x.open),false);
    const first=p.locator('#representation .body.'+lang+' .wrap').first();
    await first.waitFor();
    const titleBox=await first.boundingBox();
    A.ok(titleBox.y<3500,'representation table is no longer deep behind legal/reference content: '+titleBox.y);
    A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'no horizontal page overflow');
    await p.goto(url+'?lang='+lang+'#representation',{waitUntil:'domcontentloaded',timeout:45000});
    await first.waitFor();
    const text=await p.locator('#representation .body.'+lang+' .card').first().innerText();
    A.match(text,lang==='en'?/9\.0%[\s\S]+12\.0%/:/9,0\s*%[\s\S]+12,0\s*%/);
    await p.locator('#pwd-page-search > summary').click();
    await p.locator('#q').fill(lang==='en'?'accommodation':'adaptation');
    await p.locator('#qOut a').first().waitFor();
    console.log('PASS disability reading flow',lang,width,'first table',Math.round(titleBox.y),'px');
   }finally{await p.close()}
  })));
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
