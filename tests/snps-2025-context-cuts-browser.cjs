'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const data=require('../assets/snps-2025-context-cuts.json');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!pathname.startsWith(prefix)){res.writeHead(404);return res.end();}
 let file=path.resolve(root,decodeURIComponent(pathname.slice(prefix.length)));
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,base=origin+prefix;
 const browser=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 function expected(cut,org,q,lang,group=''){
  const l=lang==='fr'?1:0;
  return (data.cuts[cut].organizations[org].questions[q]||[]).filter(r=>!group||data.groups[r[0]][0]===group)
  .map(r=>[data.groups[r[0]][l],data.responses[r[1]][l],r[2],r[3]].map(x=>x.trim()?x:lang==='fr'?'Non publié':'Not published'));
 }
 try{
  for(const [route,cut,lang,width] of [
   ['communities/indigenous/','indigenous','en',1280],
   ['communities/indigenous/fr.html','indigenous','fr',390],
   ['accessibility-inclusion/disability-data.html','disability','en',390],
   ['accessibility-inclusion/disability-data.html','disability','fr',1280]
  ]){
   const page=await browser.newPage({viewport:{width,height:850}});
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   const response=await page.goto(base+route+'?lang='+lang+'#snps-2025-staffing-barriers',{waitUntil:'domcontentloaded'});
   assert.equal(response.status(),200);
   const host=page.locator('#snps-2025-staffing-barriers'),panel=host.locator('details[data-snps-context]');
   await panel.locator('summary').click();
   await panel.locator('table').waitFor();
   const read=()=>panel.locator('table tbody tr').evaluateAll(rr=>rr.map(r=>[...r.cells].map(c=>c.textContent)));
   assert.deepEqual(await read(),expected(cut,'Federal Public Service','STA_14A',lang));
   const code='STA_01E',org=Object.keys(data.cuts[cut].organizations).find(o=>o!=='Federal Public Service'&&data.cuts[cut].organizations[o].questions[code]);
   await panel.locator('[data-snps-control="question"]').selectOption(code);
   await panel.locator('[data-snps-control="org"]').selectOption(org);
   const group=await panel.locator('[data-snps-control="group"] option').nth(1).getAttribute('value');
   await panel.locator('[data-snps-control="group"]').selectOption(group);
   assert.deepEqual(await read(),expected(cut,org,code,lang,group));
   assert.equal(await host.locator('a[href$=".csv.gz"]').getAttribute('href'),(cut==='indigenous'?'../../':'../')+data.cuts[cut].source);
   assert.ok(await panel.evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1));
   assert.ok(await panel.locator('div[role="region"]').evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1));
   console.log('PASS '+cut+' '+lang+' '+width+'px: exact published federal, organization and group rows');
   await page.close();
  }
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
