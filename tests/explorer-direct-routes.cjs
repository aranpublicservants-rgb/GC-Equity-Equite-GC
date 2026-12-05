const {chromium}=require('playwright');
const {strict:assert}=require('node:assert');
const base=process.env.GCE_EXPLORER_TEST_BASE||'http://127.0.0.1:8388/';
const primary={
 home:['#eqStartOrg',/explore\?/i,/explorer\?/i],
 orgextras:['#eqCompareQuestion',/compare organizations/i,/comparer les organisations/i],
 snps:['#snpsNationalGroup',/staffing fairness/i,/équité en dotation/i],
 pses:['#view-pses table',/employee survey/i,/sondage/i],
 depts:['#allDeptFilter',/representation in all/i,/représentation dans toutes/i],
};
const aliases={flows:['#view-flows table',/hiring.*promotion/i,/embauche.*promotion/i],bhome:['#view-bhome .entry-card',/briefing/i,/breffage|présentation/i],overview:['#view-overview h2',/^overview$/i,/^aperçu$/i]};
async function good(p,route,lang,data=primary){
 const sec=p.locator('#view-'+route);
 await sec.locator('h2').first().waitFor({state:'visible'});
 assert.match(await sec.locator('h2').first().innerText(),data[route][lang==='fr'?2:1]);
 await sec.locator(data[route][0].replace('#view-'+route+' ','')).first().waitFor({state:'visible'});
 assert.match(new URL(p.url()).pathname,/\/explorer\.html$/);
 assert.match(await p.locator('html').getAttribute('lang'),new RegExp('^'+lang+'(?:-|$)'));
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 const only=process.env.GCE_EXPLORER_TEST_ONLY;
 try{
 for(const lang of ['en','fr'])for(const width of [390,1280]){
  if(only&&only!==lang+width)continue;
  const ct=await b.newContext({viewport:{width,height:844},reducedMotion:'reduce',acceptDownloads:true});
  if(process.env.GCE_EXPLORER_LIVE)ct.setDefaultNavigationTimeout(65000);
  const u=new URL('explorer.html?lang='+lang,base).href;
  try{
   for(const route of Object.keys(primary)){
    const p=await ct.newPage();
    const hash=route==='home'?'':'#'+route;
    const open=()=>p.goto(u+hash,{waitUntil:'domcontentloaded'});
    try{
      await open();await good(p,route,lang);
      assert.equal(new URL(p.url()).hash,hash);
      await p.reload({waitUntil:'domcontentloaded'});await good(p,route,lang);
      const different=route==='home'?'depts':'home';
      await p.evaluate(route=>{location.hash=route},different);
      await good(p,different,lang);
      await p.goBack();await good(p,route,lang);assert.equal(new URL(p.url()).hash,hash);
      if(route==='depts'||route==='orgextras')assert.equal(await p.locator('#view-orgprofile').isVisible(),false);
      console.log(lang,width,route,'cold reload back OK');
    }finally{await p.close();}
   }
   const p=await ct.newPage();
   try{
    for(const route of Object.keys(aliases)){
     await p.goto(u+'#'+route,{waitUntil:'domcontentloaded'});await good(p,route,lang,aliases);
    }
    await p.goto(u+'#briefing-note?org=Health%20Canada&audience=hr',{waitUntil:'domcontentloaded'});
    await p.locator('#view-brief h2').waitFor({state:'visible'});
    assert.equal(await p.locator('#briefOrg').inputValue(),'Health Canada');
    assert.equal(await p.locator('#briefAudience').inputValue(),'hr');
    assert.equal(new URL(p.url()).hash,'#briefing-note?org=Health%20Canada&audience=hr');
    await p.goto(u+'#org=Health%20Canada',{waitUntil:'domcontentloaded'});
    await p.locator('#opCard .eq-dept-dataset').first().waitFor({state:'visible'});
    assert.match(await p.locator('#opCard').innerText(),lang==='fr'?/Santé Canada/:/Health Canada/);
    assert.equal(new URL(p.url()).hash,'#org=Health%20Canada');
    await p.goto(u+'#depts',{waitUntil:'domcontentloaded'});await good(p,'depts',lang);
    const filter=lang==='fr'?'Sante Canada':'Health Canada';
    const state=Buffer.from(JSON.stringify({allDeptFilter:filter})).toString('base64url');
    await p.goto(u+'&wsv='+state+'#depts',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(x=>document.querySelector('#allDeptFilter')?.value===x,filter);
    const row=p.locator('#allDeptTable tbody tr');
    assert.equal(await row.count(),1);
    assert.match(await row.innerText(),lang==='fr'?/Santé Canada/:/Health Canada/);
    const dl=p.locator('#allDeptTable').locator('xpath=ancestor::div[contains(concat(" ", normalize-space(@class), " "), " card ")][1]').locator('[data-role=csvtbl]').first();
    await dl.waitFor({state:'visible'});
    const [file]=await Promise.all([p.waitForEvent('download'),dl.click()]);
    assert.match(file.suggestedFilename(),/\.csv$/i);
    const stream=await file.createReadStream();const chunks=[];for await(const chunk of stream)chunks.push(chunk);
    const csv=Buffer.concat(chunks).toString('utf8');
    assert.match(csv,lang==='fr'?/Santé Canada/:/Health Canada/);
    assert.doesNotMatch(csv,/Canada Revenue Agency|Agence du revenu du Canada/);
    console.log(lang,width,'legacy workforce, staffing, survey, briefing and scoped CSV OK');
   }finally{await p.close();}
  }finally{await ct.close();}
 }
  if(!process.env.GCE_EXPLORER_LIVE&&(!only||only==='en390')){
   const p=await b.newPage({viewport:{width:390,height:844}});
   await p.route('**/explorer.html*',async route=>{
    const response=await route.fetch();const body=await response.text();
    assert.match(body,/ data-gce-explorer-landing/);
    await route.fulfill({response,body:body.replace(' data-gce-explorer-landing','')});
   });
   const u=new URL('explorer.html?lang=en',base).href;
   await p.goto(u+'#orgextras',{waitUntil:'domcontentloaded'});await good(p,'orgextras','en');
   await p.goto(u,{waitUntil:'domcontentloaded'});await p.waitForURL('**/index.html*');
   await p.locator('main h1').first().waitFor({state:'visible'});
   console.log('No opt-in: legacy bare Explorer start still redirects; direct comparison still works');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
