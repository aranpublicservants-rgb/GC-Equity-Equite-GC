'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {verifyBlackExecutiveYears,B02_BLOB,B02_ROUTE}=require('./p18-black-executive-public-case.cjs');

const base='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const release=process.env.GCE_DEPLOYED_SHA||'';
assert.match(release,/^[0-9a-f]{40}$/);
const root=process.cwd();
const expectedFile='data/october-source-recovery/representation-designated-groups_occupational-groups.csv';
const originSha='d42e83cdcb74598e879f2d132cae8b9911fcaa93bc2714e57e67dcbbdcfdd349';
const dig=bytes=>createHash('sha256').update(bytes).digest('hex');
const gitBlob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const originalMergeBlob='c4df8fadc0bbaec97f7327a5e68dc9e8847dc13d';

// Independently verified B06 opt-in for this exact one-shot candidate.
// Scope is fixed at review; no discovery or environment-based enabling.
const FUTURE_WOMEN={
  testSha256:'5fedfe623f8f9af3115e072e2ca11831d2909be1658b395a60b4377c9e2700f3',
  htmlBlob:'a6f8c82df668c4e2640d329bd594d4d45798a7e8',
  assets:[
    'women-femmes/assets/site.css','women-femmes/assets/early.js','women-femmes/assets/site.js',
    'women-femmes/aran-reader.css','women-femmes/aran-reader.js',
    'women-femmes/data/csv/pses2024-women-intention-to-leave-en.csv',
    'women-femmes/data/csv/pses2024-women-intention-to-leave-fr.csv',
    'gc-shared-shell.css','gc-shared-shell.js','gc-workspace.css','gc-workspace.js','group-wave-chart-reading.css',
    'assets/aran-design.css','assets/gce-table-switch.css','assets/gce-table-switch.js'
  ]
};
const localShell=['gc-shared-shell.css','gc-shared-shell.js'];
const b09Assets=new Set(['source-table.html', ...localShell, 'gc-workspace.css',
  'data/public-source-register-2026-11-24.json','data/public-source-archive-2026-11-24/manifest.json',
  'data/october-source-recovery/manifest.json',expectedFile]);
const b02Assets=new Set([B02_ROUTE,'communities/black/index.html',...localShell,'assets/aran-design.css',
  'communities/black/aran-reader.css','communities/black/aran-reader.js']);

let limit=null,stopBrowser;
function assertNoRateLimit(){
  if(limit)throw Error('HTTP 429; stop without retry: '+JSON.stringify(limit));
}
function observe(res,browser){
  if(!limit&&res.status()===429){
    limit={url:res.url(),retryAfter:res.headers()['retry-after']||null};
    console.error('Stopped on first HTTP 429, no retry: '+JSON.stringify(limit));
    stopBrowser=browser.close().catch(()=>{});
  }
}

async function verifySourceTable({page:p,lang,width,touch,html}){
 const expected=[["ADMINISTRATIVE AND SENIOR CLERICAL PERSONNEL", "77%", "2%", "5%", "12%"], ["ADMINISTRATIVE OCCUPATIONS", "66%", "4%", "6%", "12%"], ["CLERICAL PERSONNEL", "88%", "3%", "3%", "22%"], ["MIDDLE AND OTHER MANAGERS", "44%", "2%", "4%", "10%"], ["OFFICE SUPPORT", "71%", "4%", "13%", "17%"], ["OTHER SALES AND SERVICE PERSONNEL", "32%", "2%", "2%", "20%"], ["PROFESSIONALS", "48%", "2%", "4%", "20%"], ["SEMI-PROFESSIONALS AND TECHNICIANS", "14%", "0%", "6%", "19%"], ["SENIOR MANAGERS", "38%", "3%", "4%", "7%"], ["SERVICE REPRESENTATIVES", "59%", "5%", "5%", "18%"], ["SKILLED CRAFTS & TRADES WORKERS", "11%", "0%", "11%", "33%"], ["SUPERVISORS", "56%", "0%", "6%", "13%"], ["TECHNICAL OCCUPATIONS", "11%", "5%", "10%", "15%"]];
   const initial=await p.goto(base+'source-table.html?id=GC-0392&lang='+lang);
   assertNoRateLimit();
   assert.equal(initial.status(),200);
   assert.equal(createHash('sha1').update('blob '+html.length+'\0').update(await initial.body()).digest('hex'),originalMergeBlob);
   await p.locator('#download:visible').waitFor();
   
   assert.equal(await p.evaluate(()=>innerWidth),width);
   assert.equal(await p.evaluate(()=>navigator.maxTouchPoints>0),touch);
   const check=async l=>{
    assert.equal(await p.locator('html').getAttribute('lang'),l);
    assert.match(await p.locator('#status').innerText(),l==='en'?/^13 of 13 rows$/:/^13 lignes sur 13$/);
    const label=l==='en'?'Source table':'Tableau source';
    const box=p.getByRole('region',{name:label,exact:true});
    assert.equal(await box.count(),1);
    assert.equal(await box.getAttribute('aria-labelledby'),'source-table-heading');
    assert.equal(await p.locator('#source-table-heading').innerText(),label);
    assert.equal(await box.getAttribute('tabindex'),'0');
    assert.equal(await p.locator('#lang').count(),1);
    const tableRows=await box.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
    assert.deepEqual(tableRows,expected);
    await p.locator('#q').focus();
    let reached=false;
    for(let i=0;i<9;i++){
      await p.keyboard.press('Tab');
      if(await box.evaluate(x=>x===document.activeElement)){reached=true;break}
    }
    assert.equal(reached,true,'source region genuinely reachable with Tab');
    const back=p.getByRole('link',{name:l==='fr'?'Rapports':'Reports',exact:true});
    assert.equal(await back.getAttribute('href'),'reports.html?lang='+l);
    const archive=p.locator('#download');
    assert.equal(await archive.getAttribute('href'),expectedFile);
    const [download]=await Promise.all([p.waitForEvent('download'),touch?archive.tap():archive.press('Enter')]);
    assert.equal(download.suggestedFilename(),path.basename(expectedFile));
    const bytes=await fs.readFile(await download.path());
    assert.equal(bytes.length,919);
    assert.equal(dig(bytes),originSha);
    assertNoRateLimit();
    const d=await p.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth]);
    assert.ok(d[1]<=d[0]+4, 'page overflow '+d);
    return (await back.getAttribute('href'));
   };
   const one=await check(lang);
   const button=p.locator('.gce-global-language:visible, #lang:visible:not([aria-hidden=true])');
   assert.equal(await button.count(),1);
   await (touch?button.tap():button.press('Enter'));
   const other=lang==='fr'?'en':'fr';
   const two=await check(other);
   assert.equal(new URL(p.url()).searchParams.get('id'),'GC-0392');

   return {case:'B09',release,lang,width,touch,localeSwitch:other,reports:[one,two],archive:expectedFile,
     bytes:919,sha256:originSha,downloadChecks:2,rawRows:13,tabRegion:true};
}

async function exactWomenCase(){
  if(FUTURE_WOMEN===null)return null;
  const {testSha256,htmlBlob,assets}=FUTURE_WOMEN;
  assert.match(testSha256,/^[0-9a-f]{64}$/);
  assert.match(htmlBlob,/^[0-9a-f]{40}$/);
  assert.ok(Array.isArray(assets)&&assets.length>0);
  assert.ok(assets.every(x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_./-]*$/.test(x)&&!x.includes('..')));
  assert.equal(gitBlob(await fs.readFile(path.join(root,'women-femmes','index.html'))),htmlBlob);
  const modulePath=path.join(__dirname,'p18-women-public-case.cjs');
  assert.equal(dig(await fs.readFile(modulePath)),testSha256);
  const {verifyWomenB06}=require(modulePath);
  assert.equal(typeof verifyWomenB06,'function');
  return {assets:new Set(['women-femmes/','women-femmes/index.html',...assets]),run:verifyWomenB06};
}

(async()=>{
 const html=await fs.readFile(path.join(root,'source-table.html'));
 assert.equal(gitBlob(html),originalMergeBlob);
 assert.equal(gitBlob(await fs.readFile(path.join(root,B02_ROUTE,'index.html'))),B02_BLOB);
 assert.equal(dig(await fs.readFile(path.join(root,expectedFile))),originSha);
 const cases=[{assets:b09Assets,run:verifySourceTable},{assets:b02Assets,run:verifyBlackExecutiveYears}];
 const women=await exactWomenCase();
 if(women)cases.push(women);
 const b=await chromium.launch({headless:true});
 try{
  for(const {assets,run} of cases)for(const lang of ['en','fr'])for(const width of [390,1280]){
   assertNoRateLimit();
   const touch=width===390;
   const context=await b.newContext({viewport:{width,height:840},isMobile:touch,hasTouch:touch,locale:lang+'-CA',
     acceptDownloads:true,serviceWorkers:'block'});
   context.on('response',res=>observe(res,b));
   try{
    await context.route('**/*',route=>{
      const u=new URL(route.request().url()),scope=new URL(base);
      if(limit)return route.abort();
      if(u.protocol==='blob:'&&u.origin===scope.origin)return route.continue();
      if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return route.abort();
      return assets.has(u.pathname.slice(scope.pathname.length))?route.continue():route.abort();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    const result=await run({page,base,lang,width,touch,release,html,assertNoRateLimit});
    assert.equal(await page.evaluate(()=>innerWidth),width);
    assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),touch);
    assertNoRateLimit();
    console.log(JSON.stringify(result));
   }finally{
    await context.close().catch(e=>{if(!limit)throw e;});
   }
  }
 }finally{if(stopBrowser)await stopBrowser;else await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
