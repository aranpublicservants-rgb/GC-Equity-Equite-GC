'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {once} = require('node:events');
const {gunzipSync} = require('node:zlib');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const baseline = process.env.GCE_BASELINE ? path.resolve(process.env.GCE_BASELINE) : root;
const sourceRel='data/register-gaps-2026-11/u-7d755779ff59b2f9/cfppsc_snps03-2.csv.gz';
const federalRel='assets/snps-2025-federal-disability-status-sta-14a.csv';
const localePage='accessibility-inclusion/disability-data.html';
const typeRel='data/register-gaps-2026-11/u-1f2f11c08dc5336e/cfppsc_snps24.csv.gz';
const file = rel => fs.existsSync(path.join(root,rel)) ? path.join(root,rel) : path.join(baseline,rel);
const nativeRows=gunzipSync(fs.readFileSync(file(sourceRel))).toString('utf8').match(/[^\r\n]+\r?\n/g);
const federalBytes=fs.readFileSync(file(federalRel));
assert(federalBytes.equals(Buffer.from([nativeRows[0],...nativeRows.filter(x=>x.includes(',Federal Public Service,') && x.includes(',STA_14A,'))].join(''))));
const model=JSON.parse(fs.readFileSync(file('assets/snps-2025-context-cuts.json')));
assert.equal(Object.values(model.cuts.disability.organizations).flatMap(o=>Object.values(o.questions).flat()).length,10676);
const csv = text => text.replace(/^\ufeff/,'').trimEnd().split('\r\n').map(row=>[...row.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m=>m[1].replaceAll('""','"')));
const normalize = text => text.trim().replace(/[\u00a0\u202f]/g,' ');
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.csv':'text/csv','.gz':'application/gzip'};
const server = createServer((req,res)=>{
  let rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '');
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  try {
    const f=file(rel);if(!f.startsWith(root+'/')&&!f.startsWith(baseline+'/')) throw Error('outside fixture');
    if(!fs.existsSync(f) || !fs.statSync(f).isFile()) {res.writeHead(404).end();return;}
    res.setHeader('Content-Type',mime[path.extname(rel)]||'application/octet-stream');fs.createReadStream(f).on('error',()=>res.end()).pipe(res);
  } catch {res.writeHead(404).end();}
});
(async()=>{
 await once(server.listen(0,'127.0.0.1'),'listening');
 const host='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM||undefined,args:['--no-sandbox']});
 try{
  for(const lang of ['en','fr']) for(const width of [390,1280]) {
    const p=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
    await p.route('**/*',route=>route.request().url().startsWith(host)?route.continue():route.abort());
    try{
       await p.goto(host+'/'+localePage+'?lang='+lang+'#staffing-flows');
       await p.waitForFunction(lang=>document.documentElement.lang.toLowerCase().startsWith(lang),lang);
       const status=p.locator('#snps-2025-disability-status');
       const type=p.locator('#snps-2025-staffing-barriers');
       assert(await status.isVisible());
       assert(await status.evaluate((a,b)=>(a.compareDocumentPosition(document.querySelector(b))&Node.DOCUMENT_POSITION_FOLLOWING)!==0,'#snps-2025-staffing-barriers'));
       const values=await status.locator('tbody tr').evaluateAll((rows,lang)=>rows.map(r=>Array.from(r.cells).slice(1).map(c=>c.querySelector('.'+lang).textContent)),lang);
       assert.deepEqual(values[0].map(normalize),lang==='en'?['22.4%','50.0%','27.6%','28,088']:['22,4 %','50,0 %','27,6 %','28 088']);
       assert.deepEqual(values[1].map(normalize),lang==='en'?['10.7%','66.0%','23.3%','59,885']:['10,7 %','66,0 %','23,3 %','59 885']);
       assert.deepEqual(values[2].map(normalize),lang==='en'?['17.9%','41.8%','40.2%','5,123']:['17,9 %','41,8 %','40,2 %','5 123']);
       assert.deepEqual(values[3].map(normalize),lang==='en'?['14.7%','59.7%','25.6%','94,238']:['14,7 %','59,7 %','25,6 %','94 238']);
       assert.equal(values.length,4);
       const link=status.locator('a[download]');
       const sourceResponse=await p.request.get(new URL(await link.getAttribute('href'),p.url()).href);
       assert(sourceResponse.ok());assert((await sourceResponse.body()).equals(federalBytes));
       assert.equal(await status.locator('a[href$="cfppsc_snps03-2.csv.gz"]').count(),1);
       const wrap=status.locator('.wrap');
       assert(await wrap.evaluate(el=>el.getBoundingClientRect().width<=window.innerWidth+2));
       console.log('PASS status',lang,width);
       await type.locator('summary').click();
       const output=type.locator('[data-snps-output]');
       const [org,question,group]=['org','question','group'].map(key=>output.locator('[data-snps-control="'+key+'"]'));
       await org.selectOption('Administrative Tribunals Support Service of Canada');
       const button=type.locator('#disability-staffing-download');
       await button.waitFor();assert(await button.isDisabled());
       assert.match(await output.getByRole('status').innerText(),lang==='en'?/no rows/:/aucune ligne/);
       await question.selectOption('STA_01E');
       await group.selectOption('Chronic health condition');
       assert(!(await button.isDisabled()));
       const [download]=await Promise.all([p.waitForEvent('download'),button.click()]);
       assert.equal(download.suggestedFilename(),'snps-2025-disability-type-current.csv');
       const [headers,...rows]=csv(fs.readFileSync(await download.path(),'utf8'));
       const visible=await output.locator('tbody tr').evaluateAll(t=>t.map(r=>Array.from(r.cells,c=>c.textContent)));
       assert.equal(headers[0],lang==='en'?'Department or agency':'Ministère ou organisme');
       assert.deepEqual(rows.map(r=>r.slice(3)),visible);
       assert(rows.every(r=>r[1]==='STA_01E'));
       assert(rows.some(r=>r[5]==='0'&&r[6]==='0'));
       assert.equal(await type.locator('a[href$="'+path.basename(typeRel)+'"]').count(),1);
       console.log('PASS type',lang,width);
       const linkISC=p.locator('#disability-isc-context .'+lang+' a');
       await linkISC.click();
       await p.waitForURL('**/isc/employees-with-disabilities/?lang='+lang);
       await p.waitForFunction(lang=>document.documentElement.lang.toLowerCase().startsWith(lang),lang);
       assert.match(await p.locator('h1').innerText(),lang==='en'?/disabilities.*Indigenous Services Canada/i:/handicap.*Services aux Autochtones Canada/i);
       const back=p.locator('a[href*="accessibility-inclusion/disability-data.html"]').first();
       assert(await back.isVisible());
       await back.click();
       await p.waitForURL('**/'+localePage+'*');
       console.log('PASS ISC link and return',lang,width);
    } finally {await p.close();}
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
