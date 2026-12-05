'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(process.env.GCE_FIXTURE_ROOT||path.join(__dirname,'..'));
const branchPath='/women-femmes/data/branches/';
const allowed=new Set(['/women-femmes/','/women-femmes/assets/early.js','/women-femmes/assets/site.js','/women-femmes/assets/site.css','/gc-workspace.js','/gc-workspace.css','/gc-shared-shell.js','/gc-shared-shell.css','/assets/data-visuals.js','/assets/data-visuals.css',...['index','9','91'].map(id=>branchPath+id+'.json')]);
const source=id=>JSON.parse(fs.readFileSync(path.join(root,branchPath,id+'.json'),'utf8'));
const index=source('index');
const originals={9:source('9'),91:source('91')};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+decodeURIComponent(u.pathname));
 if(req.method!=='GET'||!allowed.has(u.pathname)||!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 try{const target=fs.statSync(f).isDirectory()?path.join(f,'index.html'):f;res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'})[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(res);}
 catch{res.writeHead(404);res.end()}
});
const fixture=(id,lang)=>{
 const b=index.depts.find(x=>x.id===id).branches.find(x=>x.id==='203'),r=originals[id].rows['203'].Q65;
 A.ok(b&&r);return {name:b[lang].trim(),r};
};
async function current(p,id,lang,branchView=false){
 const {name,r}=fixture(id,lang);
 A.equal(await p.locator('#brDept').inputValue(),id);
 let row;
 if(branchView){
  await p.locator('input[name="brView"][value="branch"]').check();
  await p.locator('#brBranch').selectOption('203');
  const cap=p.locator('#brOut caption');
  await cap.waitFor({state:'visible'});
  A.ok((await cap.textContent()).includes(name));
  row=p.locator('#brOut tbody tr').filter({has:p.locator('.qid',{hasText:'Q65'})});
 }else{
  await p.locator('input[name="brView"][value="measure"]').check();
  await p.locator('#brMeasure').selectOption('Q65');
  row=p.locator('#brOut tbody tr').filter({hasText:name});
 }
 await row.waitFor({state:'visible'});
 const cells=await row.locator('td').allTextContents();
 A.match(cells[0].trim(),new RegExp('^'+r[0]+'\\s*%\\s*n='+r[1]+'$'));
 A.match(cells[1].trim(),new RegExp('^'+r[2]+'\\s*%\\s*n='+r[3]+'$'));
 return cells;
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{for(const width of [390,1280])for(const lang of ['en','fr']){
  const p=await b.newPage({viewport:{width,height:844},acceptDownloads:true});
  p.setDefaultTimeout(10000);
  const queue=[];
  function hold(id,status){let start,release;const started=new Promise(r=>start=r),gate=new Promise(r=>release=r);queue.push({id,status,start,gate});return {started,release,id,status}}
  await p.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
   const first=queue[0];if(!first||u.pathname!==branchPath+first.id+'.json')return route.continue();
   queue.shift();first.start();await first.gate;
   if(first.status!==200)return route.fulfill({status:first.status,contentType:'text/plain',body:'Isolated request failure only'});
   return route.continue();
  });
  const ready=()=>p.locator('#brDept option[value="91"]').waitFor({state:'attached'});
  const fresh=async()=>{await p.reload({waitUntil:'domcontentloaded'});await ready();await p.locator('input[name="brView"][value="measure"]').check();await p.locator('#brMeasure').selectOption('Q65');};
  const org=id=>p.locator('#brDept').selectOption(id);
  const status=()=>p.locator('#brStatus').textContent();
  const release=async q=>{
   const reqPath=branchPath+q.id+'.json';
   const response=p.waitForResponse(r=>new URL(r.url()).pathname===reqPath&&r.status()===q.status);
   q.release();await response;
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  };
  try{
   await p.goto(origin+'/women-femmes/?lang='+lang+'#branches',{waitUntil:'domcontentloaded'});await ready();
   await p.locator('input[name="brView"][value="measure"]').check();await p.locator('#brMeasure').selectOption('Q65');
   // Late success cannot apply old branch 203 data under the current AAFC label.
   let q=hold('91',200);await org('91');await q.started;
   await org('9');await current(p,'9',lang);const before=await status();await release(q);
   A.equal(await status(),before);await current(p,'9',lang);
   // Late error must not replace the valid latest department status.
   await fresh();q=hold('91',503);await org('91');await q.started;await org('9');await current(p,'9',lang);
   const statusB=await status();await release(q);A.equal(await status(),statusB);await current(p,'9',lang);
   // A/B/A reuses the pending promise, but it must render only once for the latest selection generation.
   await fresh();q=hold('91',200);await org('91');await q.started;await org('9');await current(p,'9',lang);
   await org('91');A.equal(await p.locator('#brOut table').count(),0);
   await p.evaluate(()=>{
    window.womenScopeRenders=0;
    const target=document.querySelector('#brOut');
    new MutationObserver(records=>{for(const r of records)for(const added of r.addedNodes)if(added.nodeType===1&&added.matches('.tblwrap'))window.womenScopeRenders++;}).observe(target,{childList:true});
   });
   await release(q);await p.locator('#brOut table').waitFor();
   A.equal(await p.evaluate(()=>window.womenScopeRenders),1);
   await current(p,'91',lang);await current(p,'91',lang,true);
   // Clearing invalidates both pending data and status, instead of rendering the prior selection.
   await fresh();q=hold('91',200);await org('91');await q.started;await org('');
   await release(q);A.equal(await status(),'');A.equal(await p.locator('#brOut table').count(),0);
   // The latest real error remains visible; reload recovers the correct exact branch.
   await fresh();q=hold('9',503);await org('9');await q.started;await release(q);
   A.match(await status(),lang==='fr'?/n’ont pas pu être chargées/:/could not be loaded/);
   A.equal(await p.locator('#brOut table').count(),0);
   await p.reload({waitUntil:'domcontentloaded'});await ready();await org('9');
   await current(p,'9',lang);await current(p,'9',lang,true);
   // The native widget does not add a CSV button; capture any shared tool output rather than promising a new download.
   const csvControls=await p.locator('#brOut [data-dv-action="download-csv"],#brOut a[href$=".csv"],#brOut a[download]').count();
   console.log('PASS delayed success, delayed failure, A/B/A, clear, current failure, reload, two branch views',lang,width,'native inline CSV controls',csvControls);
  }finally{await p.close()}
 }}finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
