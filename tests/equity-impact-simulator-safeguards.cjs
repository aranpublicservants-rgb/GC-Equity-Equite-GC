const {chromium}=require('playwright'),assert=require('node:assert/strict'),{readFile}=require('node:fs/promises'),{createHash}=require('node:crypto');
const base=process.env.PROBE_PUBLIC==='1'?'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/':new URL(process.env.TEST_BASE || 'http://127.0.0.1:18745/').href;
const isLive=process.env.PROBE_PUBLIC==='1';if(isLive)assert(process.env.EXPECTED_HTML_GIT);
const git=x=>createHash('sha1').update(Buffer.from('blob '+x.length+'\0')).update(x).digest('hex');
const path='systemic-change/equity-impact-simulator/';
(async()=>{
 const b=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.CHROME,...(isLive&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 try{for(const [lang,width] of [['en',320],['fr',320],['en',390],['fr',390],['en',1280],['fr',1280]]){
  const ctx=await b.newContext({viewport:{width,height:820},acceptDownloads:true});const p=await ctx.newPage();
  let limited=null;const errors=[],bad=[],outbound=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!['GET','HEAD'].includes(r.method()))outbound.push(r.method());});
  p.on('response',r=>{if(!r.url().startsWith(base)||r.status()<400)return;bad.push([r.status(),r.url()]);if(r.status()===429&&!limited){limited='429 Retry-After '+(r.headers()['retry-after']||'unspecified');console.error(limited);void ctx.close();}});
  try{
   const loaded=await p.goto(base+path+'?lang='+lang,{waitUntil:'networkidle',timeout:24000});
   assert.equal(loaded.status(),200);
   if(isLive)assert.equal(git(await loaded.body()),process.env.EXPECTED_HTML_GIT);
   assert.equal(await p.locator('html').getAttribute('lang'),lang);
   const group=p.locator('#scenarios-list');
   assert.equal(await group.locator('article').count(),4);
   const notes=group.locator('textarea[data-sim-action]');assert.equal(await notes.count(),4);
   const before=await p.evaluate(()=>Object.keys(localStorage).sort());
   await p.locator('#opt-a').fill('Hypothetical A');
   await p.locator('#opt-b').fill('Hypothetical B');
   const captions=await group.locator('label[data-sim-rating-label="sa"]').allTextContents();
   assert.equal(captions.length,4);assert(captions.every(x=>x.includes('Hypothetical A')));
   assert.match(await group.locator('select').first().getAttribute('aria-labelledby'),/-title sa-.*-label/);
   assert.equal(await group.locator('select').first().getAttribute('value'),null);
   await group.locator('select').nth(0).selectOption('1');
   await group.locator('select').nth(1).selectOption('2');
   await notes.nth(0).fill('Publish the criteria before launch.\nReview with employee networks.');
   await notes.nth(2).fill('One optional safeguard <example>.');
   assert.equal(await group.locator('textarea').nth(0).evaluate(e=>e.maxLength),500);
   await p.locator('#rec-build').click();
   let record=await p.locator('#rec-out').innerText();
   assert(record.includes('Hypothetical A')&&record.includes('Hypothetical B'));
   assert(record.includes('Publish the criteria before launch.\n    Review with employee networks.'));
   assert(record.includes('One optional safeguard <example>.'));
   assert(record.includes(lang==='en'?'Action to reduce the risk':'Mesure pour réduire le risque'));
   assert(record.includes(lang==='en'?'Not assessed':'Non évalué'));
   assert.equal(await p.locator('#rec-out example').count(),0);
   const langSwitch=p.locator('.gce-global-language');
   await langSwitch.focus();await p.keyboard.press('Enter');
   assert.equal(await p.locator('html').getAttribute('lang'),lang==='en'?'fr':'en');
   assert.equal(await p.locator('#opt-a').inputValue(),'Hypothetical A');
   assert.equal(await group.locator('select').first().inputValue(),'1');
   assert.equal(await notes.nth(0).inputValue(),'Publish the criteria before launch.\nReview with employee networks.');
   assert.equal(await notes.nth(2).inputValue(),'One optional safeguard <example>.');
   assert(record.length>400);
   const dl=p.locator('#rec-download');
   await dl.focus();
   const [file]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);
   assert.match(file.suggestedFilename(),/^equity-impact-simulator-.*\.txt$/);
   record=await p.locator('#rec-out').innerText();
   assert.equal(await readFile(await file.path(),'utf8'),record);
   assert(record.includes(lang==='fr'?'Action to reduce the risk':'Mesure pour réduire le risque'));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).sort()),before);
   assert.deepEqual(outbound,[]);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
   console.log(JSON.stringify({lang,width,scenarios:4,liveOptionLabels:true,scenarioNotesInRecord:true,retainedAfterLocaleChange:true,keyboardDownloadExact:true,localSavedKeysUnchanged:true}));
   if(!isLive&&lang==='en'&&width===1280){
    await p.goto(base+'systemic-change/decision-equity-check/?lang=en',{waitUntil:'networkidle'});
    assert.equal(await p.locator('[data-sim-action]').count(),0);
    assert((await p.locator('h1').first().innerText()).length>0);
    console.log('PASS existing Decision Equity Check without new simulator fields');
   }
  }catch(e){console.error(JSON.stringify({lang,width,errors,bad}));if(limited)throw new Error(limited);throw e;}finally{await ctx.close();}
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
