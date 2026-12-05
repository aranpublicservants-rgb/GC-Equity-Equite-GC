'use strict';
const A=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{try{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)){res.writeHead(404).end();return;}
 if((await fs.stat(f)).isDirectory())f=path.join(f,'index.html');
 const body=await fs.readFile(f),m={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.csv':'text/csv'};
 res.writeHead(200,{'content-type':m[path.extname(f)]||'application/octet-stream'}).end(body);
}catch{res.writeHead(404).end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const prefix=process.env.GCE_TEST_LIVE_BASE||'http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({args:['--no-sandbox'],...(process.env.GCE_TEST_CHROMIUM?{executablePath:process.env.GCE_TEST_CHROMIUM}:{}),...(process.env.GCE_TEST_LIVE_BASE&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{
 for(const [slug,id,count] of [['canadian-security-intelligence-service','csis-occupation-2017-18',13],['communications-security-establishment','cse-classification-pay',19]]){
  await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async lang=>{
   const page=await browser.newPage({viewport:{width,height:900},ignoreHTTPSErrors:true});try{
    await page.goto(prefix+slug+'/?lang='+lang+'&verified=employer-evidence',{waitUntil:'domcontentloaded',timeout:45000});
    const table=page.locator('#'+id+'-'+lang);await table.waitFor({timeout:12000});A.equal(await table.locator('tbody tr').count(),count);
    const raw=await table.locator('tbody').innerText();
    if(count===13){
     A.match(raw,/77\s*%[\s\S]*2\s*%[\s\S]*5\s*%[\s\S]*12\s*%/);A.match(raw,/0\s*%/);
    }else{
     A.match(raw,/120[\s,]*469/);A.match(raw,/158[\s,]*120/);A.match(await table.locator('p').first().innerText(),lang==='fr'?/sans date d’entrée/:/without an effective date/);
    }
    const src=table.locator('p.source a[download]');
    const archiveHref=await src.getAttribute('href');
    A.ok(await page.locator('#lang-'+lang+' .employer-files a').evaluateAll((links,href)=>links.some(a=>a.getAttribute('href')===href),archiveHref));const url=await src.evaluate(a=>a.href);const got=await page.request.get(url);A.ok(got.ok());
    A.ok(await table.evaluate(x=>x.getBoundingClientRect().width<=innerWidth+2));
    console.log('PASS',slug,width,lang);
   }finally{await page.close();}
  })));
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exit(1);});
