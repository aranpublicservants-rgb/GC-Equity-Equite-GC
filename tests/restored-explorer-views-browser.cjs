'use strict';
// Restored explorer views: executive and non-executive population, 2010 to 2026, and
// "Compare several groups at once" (2024 PSES). Checks both languages and a phone width.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.csv':'text/csv; charset=utf-8','.gz':'application/gzip','.pdf':'application/pdf'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end();}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404);res.end();}});
const data=JSON.parse(fs.readFileSync(path.join(root,'data/executive-population-2010-2026.json'),'utf8'));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+prefix;const browser=await chromium.launch({headless:true});const errors=[];
try{
 for(const [width,lang] of [[1280,'en'],[390,'fr']]){
  const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(lang+': '+e.message));
  await page.goto(base+'explorer.html?lang='+lang+'#ex',{waitUntil:'domcontentloaded'});
  const card=page.locator('#gcExPopCard');await page.waitForLoadState('load');
  for(let i=0;i<40&&!(await page.locator('#gtExPopTable').count());i++){await card.evaluate(e=>e.scrollIntoView({block:'center'}));await page.waitForTimeout(500);}
  await page.locator('#gtExPopTable').waitFor({timeout:30000});
  // Trend: published EX-01 to EX-05 counts, core public administration, 2026.
  const lv=data.tables[0],sum=lv.rows.filter(r=>r[0]==='2026'&&r[1]==='CPA'&&/^ex\s/i.test(r[2])).reduce((s,r)=>s+Number(r[3]),0);
  const lead=(await card.locator('p strong').first().textContent()).replace(/\D/g,'');
  assert.equal(lead,String(sum),'2026 executive total must add the five published levels');
  // Sex table, 2026: Women row values come straight from the file.
  const sexIdx=data.tables.findIndex(t=>t.id.startsWith('by-sex'));
  await page.selectOption('#gtExPopT',String(sexIdx));await page.selectOption('#gtExPopY','2026');
  const sex=data.tables[sexIdx],w=sex.rows.find(r=>r[0]==='2026'&&r[1]==='Core public administration'&&r[2]==='Women'&&r[3]==='Executives'&&r[4]==='EX-01');
  const cells=await page.locator('#gtExPopTable tbody tr').evaluateAll(rs=>rs.map(r=>[...r.children].map(c=>c.textContent.trim())));
  const hit=cells.find(c=>c.includes('EX-01')&&c.some(x=>/^(Women|Femmes)$/.test(x))&&c.some(x=>/^(Core public administration|Administration publique centrale)$/.test(x))&&c.some(x=>/^(Executives|Cadres)$/.test(x)));
  assert.ok(hit,'women EX-01 row shown');assert.equal(hit[hit.length-1].replace(/\D/g,''),w[5]);
  // Age band: a suppressed value stays suppressed.
  const ageIdx=data.tables.findIndex(t=>t.id.startsWith('by-age'));
  await page.selectOption('#gtExPopT',String(ageIdx));
  const supYear=data.tables[ageIdx].rows.find(r=>r[5]==='*')[0];await page.selectOption('#gtExPopY',supYear);
  assert.ok(await page.locator('#gtExPopTable td',{hasText:lang==='fr'?'Supprimé':'Suppressed'}).count()>0,'suppressed cells labelled');
  // Filter narrows rows.
  const before=await page.locator('#gtExPopTable tbody tr').count();await page.waitForTimeout(300);await page.locator('#gtExPopQ').click();await page.keyboard.type('EX-05');await page.waitForFunction(n=>document.querySelectorAll('#gtExPopTable tbody tr').length!==n,before,{timeout:10000});
  const after=await page.locator('#gtExPopTable tbody tr').count();assert.ok(after>0&&after<before,'filter narrows rows '+before+' -> '+after);
  assert.equal(await card.evaluate(e=>e.scrollWidth>e.clientWidth+2),false,'no horizontal overflow');
  // Several groups at once.
  await page.goto(base+'explorer.html?lang='+lang+'#demo',{waitUntil:'domcontentloaded'});
  const multi=page.locator('#demoMultiCard');await page.waitForLoadState('load');
  for(let i=0;i<40&&!(await page.locator('#demoMulti svg').count());i++){await multi.evaluate(e=>e.scrollIntoView({block:'center'}));await page.waitForTimeout(500);}
  await page.locator('#demoMulti svg').waitFor({timeout:30000});
  const n0=await page.locator('#demoMultiTable tbody tr').count();
  await page.locator('#demoMultiGroups input[data-g="woman"]').check();
  await page.waitForFunction(n=>document.querySelectorAll('#demoMultiTable tbody tr').length===n+1,n0);
  await page.selectOption('#demoMultiQ','Q58');
  assert.match(await page.locator('#demoMultiTable thead').textContent(),/Q58/);
  const vals=await page.locator('#demoMultiTable tbody tr td:nth-child(2)').evaluateAll(t=>t.map(x=>Number(x.textContent.replace(',','.').replace(/[^\d.]/g,''))));
  const ranked=vals.slice(0,-1);assert.deepEqual(ranked,[...ranked].sort((a,b)=>b-a),'harm question ranked least favourable first');
  if(lang==='fr')assert.match(await multi.locator('h3').textContent(),/Comparer plusieurs groupes/);
  await ctx.close();
 }
 assert.deepEqual(errors,[],'no page errors');
 console.log('PASS restored explorer views: executive population 2010 to 2026 and several groups at once, English desktop and French phone.');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1);});
