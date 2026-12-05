'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const live=process.env.GCE_TEST_LIVE_BASE;
const base=live||'http://127.0.0.1:8390/';
const wave=['public-health-agency-of-canada', 'agriculture-and-agri-food-canada', 'public-safety-canada', 'canadian-heritage', 'housing-infrastructure-and-communities-canada', 'canadian-space-agency', 'public-service-commission-of-canada', 'veterans-affairs-canada', 'elections-canada'];
const requested=process.env.GCE_WAVE_PART||'';
assert.ok(!requested||requested==='first'||requested==='second','Unknown department group');
const slugs=requested==='first'?wave.slice(0,4):requested==='second'?wave.slice(4):wave;
async function check(b,slug,lang,width){
 const file=slug+'-black-staffing-2025.csv';
 const p=await b.newPage({viewport:{width,height:844},acceptDownloads:true});
 try{
  const ru=(relative)=>new URL(relative,base).href;
  assert.equal((await p.goto(ru(slug+'/?lang='+lang+'#'+(lang==='en'?'hiring':'embauche')),{waitUntil:'domcontentloaded'})).status(),200);
  const region=p.locator('#black-staffing-2025-department-'+lang);
  const table=region.locator(':scope > .table-scroll > table');
  await table.waitFor({state:'visible'});
  assert.equal(await p.locator('.dp-black-staffing-comparison:visible').count(),1);
  assert.equal(await table.locator('xpath=ancestor::details').count(),0);
  assert.equal(await region.evaluate(n=>n.closest('section').querySelector('h2').id),lang==='en'?'hiring':'embauche');
  const exact=await fs.readFile(path.join(__dirname,'..','assets/department-black-staffing-2025',file));
  const values=exact.toString('utf8').trim().split(/\r?\n/).slice(1).map(s=>s.slice(1,-1).split('","'));
  const shown=await table.locator('tbody tr').evaluateAll(es=>es.map(row=>Array.from(row.cells,c=>c.textContent)));
  assert.deepEqual(shown.map(([name,...cells])=>[name,...cells.slice(0,3).map(k=>k.replace(',','.')),cells[3].replace(/[\s,]/g,'')]),values.map(r=>[r[0]==='Office of the Chief Electoral Officer (Elections Canada)'?(lang==='en'?'Elections Canada':'Élections Canada'):(lang==='en'&&r[0]==='Veteran Affairs Canada'?'Veterans Affairs Canada':r[lang==='en'?0:1]),...r.slice(4)]));
  if(slug==='veterans-affairs-canada'&&lang==='en')assert.match(await region.innerText(),/file labels this department “Veteran Affairs Canada”/);
  const [dl]=await Promise.all([p.waitForEvent('download'),region.locator('a[download]').click()]);
  assert.equal(dl.suggestedFilename(),file);
  assert.deepEqual(await fs.readFile(await dl.path()),exact);
  assert.equal(new URL(await region.locator('a[href*="communities/black/"]').getAttribute('href'),p.url()).href,ru('communities/black/?lang='+lang+'#black-staffing-2025'));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  console.log('PASS exact open Black staffing distribution and CSV',slug,lang,width);
 }finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{for(const slug of slugs)for(const lang of ['en','fr'])for(const width of [390,1280])await check(browser,slug,lang,width);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
