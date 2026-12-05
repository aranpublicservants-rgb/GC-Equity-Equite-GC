'use strict';
const A=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{try{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)){res.writeHead(404).end();return;}
 if((await fs.stat(f)).isDirectory())f=path.join(f,'index.html');
 const body=await fs.readFile(f),m={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
 res.writeHead(200,{'content-type':m[path.extname(f)]||'application/octet-stream'}).end(body);
}catch{res.writeHead(404).end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const live=process.env.GCE_TEST_LIVE_BASE,base=live||'http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({args:['--no-sandbox'],...(process.env.GCE_TEST_CHROMIUM?{executablePath:process.env.GCE_TEST_CHROMIUM}:{}),...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
  for(const route of ['fswep-browser.html','youth-and-students/']){
   await Promise.all([390,1280].map(async width=>{
    for(const lang of ['en','fr']){
     const p=await b.newPage({ignoreHTTPSErrors:true,viewport:{width,height:840}});try{
      await p.goto(base+route+'?lang='+lang+'&checked=fswep#fswep-snapshot-comparison',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(l=>document.documentElement.lang===l,lang);const section=p.locator('#fswep-snapshot-comparison');await section.locator('table').waitFor({timeout:12000});
      A.deepEqual((await section.locator('tbody td').allTextContents()).map(x=>Number(x.replace(/[^0-9]/g,''))),[68628,72822,4194,3753,441]);
      A.match(await section.locator('h2').innerText(),lang==='fr'?/Demandes de présentation/:/Student referral requests/);
      const [dl]=await Promise.all([p.waitForEvent('download'),section.getByRole('button',{name:lang==='fr'?'Télécharger le sommaire (CSV)':'Download summary (CSV)',exact:true}).click()]);
      const csv=await fs.readFile(await dl.path(),'utf8');A.match(csv,/"441","GC-0253;GC-0254"/);A.equal(csv.split('\r\n').length,6);
      A.ok(await section.evaluate(el=>el.clientWidth<=innerWidth+1));console.log('PASS',route,width,lang);
     }finally{await p.close();}
    }
   }));
  }
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
