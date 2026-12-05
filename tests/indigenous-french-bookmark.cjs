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
   const p=await b.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844}});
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
   }finally{await p.close()}
  }
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
