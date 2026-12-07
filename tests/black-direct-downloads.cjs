'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prefix='/GC-Equity-Equite-GC/';
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith(prefix)){res.writeHead(404);return res.end()}let f=path.resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'};res.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}catch{res.writeHead(404);res.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
for(const [width,lang] of [[1600,'en'],[390,'en'],[1600,'fr'],[390,'fr']]){
const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:'+server.address().port+prefix+'communities/black/?lang='+lang);
await page.waitForSelector('#deptCmpOut .black-table-download');await page.locator('#dcmp1').selectOption({index:1});
const out=page.locator('#deptCmpOut'),button=out.locator('.black-table-download');
assert.equal(await button.count(),1);
assert.equal(await button.innerText(),lang==='fr'?'Télécharger le tableau affiché (CSV)':'Download displayed table (CSV)');
const expected=await out.locator('table').evaluate(t=>[Array.from(t.tHead.rows[t.tHead.rows.length-1].cells),...Array.from(t.tBodies).flatMap(b=>Array.from(b.rows).map(r=>Array.from(r.cells)))].map(r=>r.map(c=>{let s=c.textContent.trim();if(/^\s*[=+@]/.test(s)||/^\s*-(?!\d+(?:[.,]\d+)?$)/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n'));
const [dl]=await Promise.all([page.waitForEvent('download'),button.click()]);
assert.equal(dl.suggestedFilename(),'gc-equity-black-department-comparison-'+lang+'.csv');
assert.equal(fs.readFileSync(await dl.path(),'utf8'),'\ufeff'+expected);
const inline=['black-recruitment-stages','black-staffing-chart','black-pay-chart','black-survey-chart','black-accommodation-chart'];
for(const id of inline){
 const fig=page.locator('#'+id);
 assert.ok(await fig.isVisible(),id+' must not need a click');
 assert.equal(await fig.evaluate(x=>getComputedStyle(x).borderTopColor),'rgb(178, 56, 68)');
 assert.ok(await fig.locator('.black-reading-value').count()>1);
 const lines=await fig.evaluate(x=>[x,x.closest('.black-chart-block')].filter((e,i,a)=>e&&a.indexOf(e)===i).map(e=>{const c=getComputedStyle(e);return [c.borderTopColor,c.borderTopWidth]}).filter(([,width])=>parseFloat(width)>0));
 assert.deepEqual(lines,[['rgb(178, 56, 68)','2px']],id+' has exactly one visible red line at its chart edge');
}
assert.match(await page.locator('#black-recruitment-stages .black-reading-value').first().innerText(),/10[.,]3\s*%/);
assert.match(await page.locator('#black-recruitment-stages .black-reading-value').last().innerText(),/6[.,]6\s*%/);
const staffing=page.locator('#black-staffing-2023'),chooser=staffing.locator('#black-staffing-org');
assert.equal(await chooser.locator('option').count(),43);
assert.equal(await staffing.locator('tbody tr').count(),43);
assert.match(await staffing.locator('.black-reading-rows li').last().innerText(),/22[.,]4\s*%[\s\S]*30[.,]3\s*%/);
await chooser.selectOption('Fisheries and Oceans Canada');
assert.match(await staffing.locator('.black-reading-rows li').last().innerText(),/22[.,]4\s*%[\s\S]*16[.,]2\s*%/);
await chooser.selectOption('Health Canada');
assert.match(await staffing.locator('.black-reading-rows li').last().innerText(),/26[.,]8\s*%/);
await chooser.selectOption('Canada School of Public Service');
assert.match(await staffing.locator('.black-reading-rows li').last().innerText(),/Not published|Non publié/);
const [staffCsv]=await Promise.all([page.waitForEvent('download'),staffing.locator('.black-table-download').click()]);
assert.equal(staffCsv.suggestedFilename(),'gc-equity-black-staffing-2023-'+lang+'.csv');
assert.equal(fs.readFileSync(await staffCsv.path(),'utf8').split('\r\n').length,44);
assert.match(await page.locator('#black-accommodation-chart .black-reading-rows li').last().innerText(),/82\s*%[\s\S]*77\s*%/);
const summary=page.locator('.black-chart-summary').first();
assert.equal(await summary.evaluate(x=>getComputedStyle(x).maxWidth),'none');
assert.ok(await summary.evaluate(x=>x.clientWidth>=x.parentElement.clientWidth-45));
const profileNotes=await page.locator('#content > h2').evaluateAll(hs=>{
 const h=hs.find(x=>/^(Profile of Black employees|Profil des employ.s noirs)$/.test(x.textContent));
 const result=[];
 for(let node=h?.nextElementSibling;node&&node.tagName!=='H2';node=node.nextElementSibling){
  if(node.tagName==='P')result.push({max:getComputedStyle(node).maxWidth,ratio:node.clientWidth/node.parentElement.clientWidth});
 }
 return result;
});
assert.equal(profileNotes.length,3);
assert.ok(profileNotes.every(x=>x.max==='none'&&x.ratio>=.90),'profile notes fill the content column');
assert.ok(await page.locator('#content table').count()>=15);
assert.equal(await page.locator('#content .black-exact-data').count(),4);
assert.equal(await page.locator('#content .black-exact-data > .black-table-download:visible').count(),4,'each exact-value chart has a visible download beside it, outside the closed panel');
const exact=page.locator('.black-exact-data').first();
await exact.locator('summary').click();
const [exactCsv]=await Promise.all([page.waitForEvent('download'),exact.locator('.black-table-download').click()]);
assert.match(fs.readFileSync(await exactCsv.path(),'utf8'),/2025/);
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
assert.deepEqual(errors,[]);
await ctx.close();
}
console.log('PASS bilingual direct Black employee table and selected-comparison exports');
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
