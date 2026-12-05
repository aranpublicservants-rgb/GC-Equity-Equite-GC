const A=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs/promises');
const http=require('node:http'),path=require('node:path'),root=path.resolve(__dirname,'..');
const server=http.createServer(async(req,res)=>{try{
 const f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
 res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'}).end(await fs.readFile(f));
}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
const views=['applicants','detail','students','organizations'];
const staticCounts=page=>page.locator('#st-static table').evaluateAll(tables=>tables.map(t=>[...t.rows].length));
const opens=page=>Promise.all(views.map(id=>page.locator('#'+id).isVisible()));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/staffing.html';
const b=await chromium.launch({args:['--no-sandbox'],executablePath:process.env.GCE_TEST_CHROMIUM});
try{
 for(const width of [390,1280])for(const lang of ['en','fr']){
  const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true});
  const url=base+'?lang='+lang;
  try{
   await p.goto(url+'#students',{waitUntil:'domcontentloaded'});
   const selector=p.locator('#st-recruitment-view');await selector.waitFor();
   A.equal(await selector.inputValue(),'all');A.deepEqual(await opens(p),[true,true,true,true]);A.equal(new URL(p.url()).hash,'#students');
   A.equal(await p.locator('#st-static').evaluate(x=>x.nextElementSibling.id),'files');
   A.equal(await p.locator('#static-staffing-table').getAttribute('open'),'');
   const loadedCounts=await staticCounts(p);A.equal(loadedCounts.length,5);A.equal(loadedCounts.reduce((a,b)=>a+b,0),95);
   A.match(await p.locator('label[for="st-recruitment-view"]').innerText(),lang==='fr'?/facultatif/:/optional/);
   const [csv]=await Promise.all([p.waitForEvent('download'),p.locator('#st-dl-funnel').click()]);
   A.match(csv.suggestedFilename(),/^psc-applicants-appointments-/);
   A.ok((await fs.readFile(await csv.path(),'utf8')).split('\n').length>3);
   await selector.selectOption('organizations');A.deepEqual(await opens(p),[false,false,false,true]);
   const [orgCSV]=await Promise.all([p.waitForEvent('download'),p.locator('#st-dl-org').click()]);
   A.equal(orgCSV.suggestedFilename(),'psc-appointments-self-identification.csv');
   A.equal(new URL(p.url()).searchParams.get('staffview'),'organizations');
   await selector.selectOption('all');A.deepEqual(await opens(p),[true,true,true,true]);
   await p.goto(url+'&staffview=students#detail',{waitUntil:'domcontentloaded'});
   await selector.waitFor();A.equal(await selector.inputValue(),'detail');
   await p.route('**/data/psc/psc-equity.json',r=>r.abort());
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.locator('#st-loading').filter({hasText:/could not be loaded|pas pu être chargées/}).waitFor();
   A.equal(await p.locator('#st-static').isVisible(),true);A.equal(await p.locator('#static-staffing-table').getAttribute('open'),'');
   A.deepEqual(await staticCounts(p),loadedCounts);A.equal(await p.locator('#st-static').evaluate(x=>x.nextElementSibling.id),'applicants');
   console.log('PASS Staffing all evidence, direct CSV, bookmarks, scoped selector, open fallback',lang,width);
  }finally{await p.close();}
 }
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1)});
