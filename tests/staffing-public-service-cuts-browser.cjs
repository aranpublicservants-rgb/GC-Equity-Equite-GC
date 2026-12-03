'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const api=require('../gc-staffing-explorer.js'),manifest=require('../assets/restored-datasets.json');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{try{const url=new URL(req.url,'http://localhost');if(!url.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(url.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');fs.readFile(f,(err,b)=>{if(err){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(b)})}catch{res.writeHead(400);res.end()}});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;browser=await chromium.launch({headless:true});
 // Same partition rule as staffing.js: the publisher's whole public service rows.
 const employer={en:'Federal public service',fr:'Fonction publique fédérale',aliases:['Federal Public Service','Fonction Publique fédérale']};
 for(const [lang,width] of [['en',1280],['fr',1280],['en',390],['fr',390]]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'staffing.html?lang='+lang,{waitUntil:'domcontentloaded'});
  const cuts=page.locator('#snps-groups-'+lang+' .psx-source-cuts');await cuts.waitFor({state:'visible'});
  assert.equal(await cuts.evaluate(d=>d.open),true,'whole public service breakdowns open by default');
  assert.equal(await page.locator('#snps-groups-'+(lang==='fr'?'en':'fr')).isHidden(),true,'one language at a time');
  const source=cuts.locator('select').nth(0),question=cuts.locator('select').nth(1);
  await source.waitFor({state:'visible'});assert.equal(await source.locator('option').count(),6);
  for(let i=0;i<api.cuts.length;i++){
   const cut=api.cuts[i],file=manifest.files.find(f=>f.originalName===cut[0]),part=api.cutPartition(file,employer);
   const rows=api.readCut(zlib.gunzipSync(fs.readFileSync(path.join(root,part.path))).toString('utf8'),file,part,cut[1]);
   await source.selectOption(String(i));await cuts.locator('table caption').waitFor({state:'visible'});
   await page.waitForFunction(({url,year,lang})=>{const box=document.querySelector('#snps-groups-'+lang+' .psx-source-cuts');return box.querySelector('a[href="'+url+'"]')&&box.querySelector('caption')?.textContent.startsWith(year)}, {url:file.publisherUrl,year:cut[2],lang});
   const dictionaryFile=manifest.files.find(f=>f.originalName===api.questionLists[cut[2]]),dictionary=api.readQuestionList(fs.readFileSync(path.join(root,dictionaryFile.path),'utf8'),dictionaryFile);
   const code=await question.inputValue();assert.equal(await question.locator('option:checked').textContent(),api.questionLabel(dictionary,code,lang));assert.ok((await cuts.locator('caption').textContent()).endsWith(api.questionLabel(dictionary,code,lang)));assert.equal(await cuts.locator('a[href="'+dictionaryFile.publisherUrl+'"]').count(),1);
   const suffix=lang==='fr'?'_f':'_e',empty=lang==='fr'?'Non publié':'Not published';
   const expected=rows.filter(r=>r.question===code).map(r=>[r[cut[1]+suffix],r['question_value'+suffix],r.shr_w_resp,r.total_w_resp].map(x=>x.trim()===''?empty:x));
   const actual=await cuts.locator('table tbody tr').evaluateAll(rr=>rr.map(r=>[...r.cells].map(c=>c.textContent)));
   assert.deepEqual(actual,expected,cut[0]+' '+lang+' source cells');
   assert.ok(actual.length>0);
   const codes=await question.locator('option').evaluateAll(x=>x.map(o=>o.value));
   if(codes.length>1){const next=codes.at(-1);await question.selectOption(next);assert.equal(await cuts.locator('tbody tr').count(),rows.filter(r=>r.question===next).length);}
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+3),false);
  }
  assert.deepEqual(errors,[]);await page.close();console.log('PASS: staffing page '+lang+' '+width+' whole public service staffing survey breakdowns, exact cells');
 }
}finally{await browser?.close();if(server.listening)server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
