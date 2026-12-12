const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const srv=http.createServer((q,s)=>{const r=path.resolve(root,'.'+decodeURIComponent(new URL(q.url,'http://x').pathname));if(!r.startsWith(root)){s.writeHead(403);s.end();return;}try{const f=fs.statSync(r).isDirectory()?path.join(r,'index.html'):r;s.writeHead(200,{'Content-Type':({'.html':'text/html; charset=UTF-8','.css':'text/css','.js':'application/javascript','.csv':'text/csv'})[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);}catch{s.writeHead(404);s.end();}});
const ps={q72:['11','5,110'],q86:['71','37,260'],q87:['77','26,610'],q88:['79','186,325']};
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port+'/';
const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM});
try{for(const lang of['en','fr'])for(const width of[390,1440]){
 const p=await b.newPage({viewport:{width,height:900},acceptDownloads:true});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'barrier-comparisons/?lang='+lang+'&measure=all',{waitUntil:'load'});await p.locator('#barrier-measure').waitFor();
 A.equal(await p.locator('.dv-local-options summary:visible').count(),0,'no collapsed View chart panels');
 for(const k of['q72','q86','q87','q88','rep-w','rep-i','rep-d','rep-v']){
  const s=p.locator('#'+lang+'-'+k);
  A.ok(await s.locator('.bc-chart .bc-row').count()>10,k+' chart is open');
  A.equal(await s.locator('.bc-read h3').count(),2,k+' has shows and cannot-show text');
  A.equal(await s.locator('.bc-chart .bc-ps').count(),1,k+' has the public service comparator');
  A.equal(await s.evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(178, 56, 68)',k+' red divider');
  A.equal(await s.locator('.bc-read').innerText().then(t=>/causes?\b|significan|proves? /i.test(t.replace(/proof of|nor établir|ne peut pas|en est la cause/g,''))),false,k+' no causal or significance wording');
 }
 for(const k of Object.keys(ps))A.match(await p.locator('#'+lang+'-'+k+' .bc-ps .bc-val').innerText(),new RegExp('^'+ps[k][0]+(lang==='fr'?'\\s%':'%')));
 const links=await p.locator('.gce-barrier-filter-menu .bc-nav a').evaluateAll(items=>items.map(a=>[a.dataset.bcSection,Boolean(document.getElementById(a.hash.slice(1)))]));
 A.equal(links.length,new Set(links.map(([id])=>id)).size,'section links are unique');
 A.ok(links.every(([,valid])=>valid),'section links keep their existing targets');
 for(const id of ['q72','q86','q87','q88','rep','rep-w','rep-i','rep-d','rep-v','action'])A.ok(links.some(([key])=>key===id),id+' remains in the page menu');
 A.equal(await p.locator('#barrier-organization').count(),1);
 await p.locator('#barrier-measure').selectOption('q72');
 await p.locator('.bc-nav a[data-bc-section="q88"]').click();
 A.equal(await p.locator('#'+lang+'-q88').isVisible(),true,'section link reveals a hidden section');
 if(!await p.locator('#barrier-organization').isVisible())await p.locator('.gce-barrier-filter-menu summary').first().click();
 await p.locator('#barrier-organization').fill('statistics');
 const s=p.locator('#'+lang+'-q88');
 A.equal(await s.locator('.bc-row:not(.bc-ps)').count(),1);
 const ev=p.waitForEvent('download');await s.locator('[data-bc-download=csv]').click();const d=await ev;
 const lines=fs.readFileSync(await d.path(),'utf8').replace(/^﻿/,'').trim().split(/\r?\n/);
 A.equal(lines.length,3);A.match(lines[1],/comparator|comparateur/i);A.match(lines[2],/Statistics Canada|Statistique Canada/);
 const ev2=p.waitForEvent('download');await s.locator('[data-bc-download=svg]').click();A.match((await ev2).suggestedFilename(),/q88-chart\.svg$/);
 const ev3=p.waitForEvent('download');await s.locator('[data-bc-download=png]').click();A.match((await ev3).suggestedFilename(),/q88-chart\.png$/);
 A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'no horizontal overflow');
 A.deepEqual(errs,[]);console.log('PASS barrier evidence reading',lang,width);await p.close();}
}finally{await b.close();srv.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
