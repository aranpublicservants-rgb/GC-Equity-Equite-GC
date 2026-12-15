'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs/promises'), path=require('node:path'), http=require('node:http');
const {chromium}=require('playwright');
const route='public-service-employee-survey/index.html', dataPath='data/pses-2022-23/workload-comparisons.json';
const prefix='/GC-Equity-Equite-GC/', id='#pses-2022-23-workload';
const assets=new Set([route,'public-service-employee-survey/page.js','public-service-employee-survey/page.css','public-service-employee-survey/gc-workload-comparisons.js',
 'gc-workspace.css','gc-workspace.js','gc-shared-shell.css','gc-shared-shell.js','assets/aran-shell.css','assets/aran-workspace.css','assets/aran-pages.css','assets/aran-shell.js',dataPath]);
const mime={html:'text/html',css:'text/css',js:'application/javascript',json:'application/json'};
async function main(){
 const files=new Map(await Promise.all([...assets].map(async p=>[p,await fs.readFile(p)])));
 const data=JSON.parse(files.get(dataPath));
 const srv=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://127.0.0.1').pathname;
  const name=p.startsWith(prefix)?p.slice(prefix.length):'';
  if(req.method!=='GET'||!files.has(name))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(name).slice(1)]+';charset=utf-8','Cache-Control':'no-store'});res.end(files.get(name));
 });
 await new Promise((resolve,reject)=>{srv.on('error',reject);srv.listen(0,'127.0.0.1',resolve)});
 const base='http://127.0.0.1:'+srv.address().port+prefix,browser=await chromium.launch();
 const go=async(lang,width,noJS=false)=>{
  const french=lang==='fr',touch=width===390;
  const c=await browser.newContext({locale:lang+'-CA',viewport:{width,height:875},hasTouch:touch,isMobile:touch,javaScriptEnabled:!noJS,acceptDownloads:true,serviceWorkers:'block'});
  try{
   await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===new URL(base).origin&&u.pathname.startsWith(prefix)&&assets.has(u.pathname.slice(prefix.length))?r.continue():r.abort()});
   if(width===320)await c.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('font-size','200%','important'),{once:true}));
   const page=await c.newPage();page.setDefaultTimeout(12000);
   const url=new URL(route+'?lang='+lang+id,base);const reply=await page.goto(url.href,{waitUntil:'domcontentloaded'});assert.equal(reply.status(),200);
   for(const previous of ['#history','#groups','#branches','#sources','#pses-2022-23-equity'])assert.equal(await page.locator(previous).count(),1);
   const root=page.locator(id),rows=root.locator('tbody tr'),n=new Intl.NumberFormat(lang+'-CA');
   const jump=page.locator('#pses-workload-jump a');
   assert.equal(await jump.getAttribute('href'),id);
   if(noJS){assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/73\s*%/);assert.equal(await root.locator('[data-workload-controls]').isVisible(),false);return;}
   await page.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
   assert.equal(await jump.locator('[lang="'+lang+'"]').isVisible(),true);
   assert.equal(await jump.locator('[lang="'+(french?'en':'fr')+'"]').isVisible(),false);
   const question=root.locator(id+'-question'),scope=root.locator(id+'-scope'),search=root.locator(id+'-search');
   await question.waitFor({state:'visible'});assert.equal(await question.inputValue(),'Q17');
   assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/73\s*%/);
   await question.focus();await question.press('End');assert.equal(await question.inputValue(),'Q72b');assert.match(await rows.first().innerText(),/27\s*%/);
   await scope.selectOption('organizations');assert.equal(await rows.count(),66);
   const original=data.rows.find(x=>x.organizationCode===1);
   await search.fill(french?'revenu du canada':'Canada Revenue Agency');
   assert.equal(await rows.count(),1);
   assert.equal(await rows.first().locator('th').innerText(),original.organizationName[french?1:0]);
   assert.equal(await rows.first().locator('td').first().innerText(),n.format(original.Q72b.publishedPercent)+(french?' %':'%'));
   assert.equal(await rows.first().locator('td').last().innerText(),n.format(original.Q72b.publishedRoundedResponseCount));
   const promise=page.waitForEvent('download');await root.locator('[data-workload-download]').click();
   const download=await promise;assert.equal(download.suggestedFilename(),'GC-0053-Q72b-organizations.csv');const csv=await fs.readFile(await download.path(),'utf8');
   assert.equal(csv.split('\r\n').length,3);assert.ok(csv.includes('"GC-0053","2022-23","organizations","1"'));assert.ok(csv.includes('"4,5","21","35585","Published","Publié"'));await download.delete();
   assert.equal(new URL(page.url()).searchParams.get('psesWorkQuestion'),'Q72b');
   await page.reload({waitUntil:'domcontentloaded'});await question.waitFor({state:'visible'});assert.equal(await rows.count(),1);
   assert.equal(await question.inputValue(),'Q72b');assert.equal(await scope.inputValue(),'organizations');
   assert.ok(await root.locator('[role=region]').evaluate(e=>e.scrollWidth>=e.clientWidth&&e.getBoundingClientRect().right<=innerWidth));
   console.log(JSON.stringify({lang,width,touch,rowsInCompleteRoster:data.rows.length,federalRows:2,scopedExport:true}));
  }finally{await c.close();}
 };
 try{for(const l of ['en','fr'])for(const w of [320,390,1280])await go(l,w);await go('en',390,true);}finally{await browser.close();await new Promise(r=>srv.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
