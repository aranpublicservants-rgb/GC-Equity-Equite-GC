const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const cp=require('node:child_process');
const file='racialized-executives/index.html';
const original=process.env.REN_PRESERVE_BASE;
if(original){
   const prior=cp.execFileSync('git',['show',original+':'+file],{encoding:'utf8',maxBuffer:8*1024*1024});
   const result=fs.readFileSync(file,'utf8');
   const pattern=/<nav class="data-nav"[^>]*>[\s\S]*?<\/nav>/g;
   const removed=[...prior.matchAll(pattern)];
   // Later workflow changes start from the already consolidated page. Such
   // candidates must preserve that page byte for byte.
   assert.ok(removed.length<=1,'The baseline has at most one redundant in-page index');
   let expected=prior.replace(pattern,'');
   const neutralOption="<option data-en=\"Neutral response\" data-fr=\"Réponse neutre\" value=\"neutral\">Neutral response</option>";
   const negativeOption="<option data-en=\"Negative response\" data-fr=\"Réponse négative\" value=\"negative\">Negative response</option>";
   const labelAnchor=" const label=metric==='agree'?";
   const neutralBlock=" if(metric==='neutral'){\n  return names.length?L('Neutral response: ','Réponse neutre : ')+names.join(' + '):L('The publisher does not define a neutral response for this question.','La source ne définit pas de réponse neutre pour cette question.');\n }\n";
   // The only additional authorized page change is the exact bilingual neutral
   // option and publisher-defined label. All other bytes must still match.
   if(!prior.includes(neutralOption)&&result.includes(neutralOption)){
     assert.equal(expected.split(negativeOption).length,2);
     assert.equal(expected.split(labelAnchor).length,2);
     expected=expected.replace(negativeOption,neutralOption+negativeOption)
       .replace(labelAnchor,neutralBlock+labelAnchor);
   }
   const railHook='<link rel="stylesheet" href="section-rail.css"><script src="section-rail.js" defer></script>';
   if(!prior.includes(railHook)&&result.includes(railHook)){
     assert.equal(expected.split('</head>').length,2);
     expected=expected.replace('</head>',railHook+'</head>');
   }
   // Allow only the exact owner-authorized link and its utility strip styles.
   const homeLink="<a class=\"topbar-home\" href=\"https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/?lang=en\" data-en=\"Back to GC Equity\" data-fr=\"Retour à Équité-GC\" data-href-en=\"https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/?lang=en\" data-href-fr=\"https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/?lang=fr\">Back to GC Equity</a>";
   const homeStyle=".topbar .wrap{align-items:center;flex-wrap:wrap;column-gap:15px;row-gap:2px}.topbar-home{display:inline-flex;align-items:center;min-height:24px;margin-inline-end:auto;color:inherit;text-decoration:underline;text-underline-offset:2px}.topbar-home:focus-visible{outline:2px solid currentColor;outline-offset:2px}";
   const topBar="<div class=\"topbar\"><div class=\"wrap\"><span data-en=\"Canada’s federal public service\" data-fr=\"Fonction publique fédérale du Canada\" >Canada’s federal public service</span><span data-en=\"Employee network\" data-fr=\"Réseau d’employés\" >Employee network</span></div></div>";
   if(!prior.includes(homeLink)){
     const oldMobile='.topbar .wrap>span:last-child{display:none}';
     for(const marker of [topBar,oldMobile,'</style>'])assert.equal(expected.split(marker).length,2);
     expected=expected.replace(topBar,topBar.replace('<div class="topbar"><div class="wrap">','<div class="topbar"><div class="wrap">'+homeLink))
       .replace(oldMobile,'.topbar .wrap>span:nth-of-type(2){display:none}')
       .replace('</style>',homeStyle+'</style>');
   }
   assert.equal(result,expected,'Only exact authorized navigation, neutral response, rail hook and home link changes are permitted');
}
const base=process.env.REN_TEST_BASE||'http://127.0.0.1:8377/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM});
 try{for(const lang of ['en','fr'])for(const width of [390,1280]){
   const p=await browser.newPage({viewport:{width,height:850}});
   await p.goto(new URL('racialized-executives/?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(lang=>document.documentElement.lang.startsWith(lang),lang);
   assert.equal(await p.locator('main h1').innerText(),lang==='fr'?'Réseau des cadres racialisés':'Racialized Executives Network');
   const home=p.locator('.topbar a.topbar-home');
   assert.equal(await home.count(),1);
   async function checkHome(locale){
     assert.equal(await home.isVisible(),true);
     assert.equal(await home.innerText(),locale==='fr'?'Retour à Équité-GC':'Back to GC Equity');
     assert.equal(await home.getAttribute('href'),'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/?lang='+locale);
   }
   await checkHome(lang);
   assert.equal(await home.evaluate(el=>{
     const wrap=el.parentElement;
     return wrap.firstElementChild===el && Math.abs(el.getBoundingClientRect().left-wrap.getBoundingClientRect().left)<1;
   }),true,'The GC Equity link is first at the left edge of the top strip');
   await p.locator('body > a.skip').focus();
   await p.keyboard.press('Tab');
   assert.equal(await home.evaluate(e=>e===document.activeElement),true);
   await p.locator('#language').click();
   await checkHome(lang==='fr'?'en':'fr');
   await p.locator('#language').click();
   await checkHome(lang);
   const index=p.locator('main nav.contribution-section-links');
   assert.equal(await index.count(),1);
   assert.equal(await index.getAttribute('aria-label'),lang==='fr'?'Sur cette page':'On this page');
   assert.equal(await p.locator('main nav.data-nav').count(),0);
   const rail=p.locator('main details.ren-reader-rail');
   const hasRail=await rail.count()===1;
   if(hasRail){
     assert.equal(await rail.locator('a').count(),12);
     assert.equal(await rail.evaluate(el=>el.open),width>=1100);
     if(width>=1100)assert.equal(await rail.evaluate(el=>getComputedStyle(el).position),'sticky');
     assert.equal(await rail.locator('a[aria-current="location"]').count(),1);
   }
   for(const section of ['representation','careers','workplace','organizations','contribute','resources','sources']){
     const link=index.locator('a[href="#'+section+'"]');
     assert.equal(await link.count(),1,section);
     if(hasRail&&width<1100&&!await rail.evaluate(el=>el.open))await rail.locator('summary').press('Enter');
     await link.press('Enter');
     if(hasRail&&width<1100)assert.equal(await rail.evaluate(el=>el.open),false);
     await p.waitForFunction(s=>location.hash==='#'+s,section);
     assert.equal(await p.locator('#'+section).count(),1);
     if(hasRail) await p.waitForFunction(s=>document.querySelector('main .ren-reader-rail [aria-current="location"]')?.hash==='#'+s,section);
   }
   const trend=p.locator('.trend-panel:has(svg[role="img"])').first();
   await trend.waitFor();
   const border=await trend.evaluate(e=>[getComputedStyle(e).borderTopWidth,getComputedStyle(e).borderTopColor]);
   assert.deepEqual(border,['2px','rgb(178, 56, 68)']);
   const download=p.locator('#sources a[download][href="network-data.zip"]');
   assert.equal(await download.count(),1);
   if(fs.readFileSync(file,'utf8').includes('value="neutral">Neutral response</option>')){
     const data=await p.locator('#ren-data').evaluate(e=>JSON.parse(e.textContent).pses);
     const key=Object.keys(data.questions).find(k=>data.questions[k].id==='Q24');
     const metricIndex=3+data.metrics.indexOf('neutral');
     assert.ok(metricIndex>=3);
     const read=(dept,group)=>data.rows.find(r=>String(r[0])===dept&&r[1]===group&&String(r[2])===key)?.[metricIndex];
     assert.deepEqual([read('0',106),read('0',107)],[10,6]);
     await p.selectOption('#pses-dept','0');
     await p.selectOption('#pses-question',key);
     await p.selectOption('#pses-metric','neutral');
     assert.match(await p.locator('#question-measure').innerText(),lang==='fr'?/^Réponse neutre :/:/^Neutral response:/);
     const values=await p.locator('#pses-table tbody tr').evaluateAll(rs=>rs.map(r=>r.cells[1].textContent.trim()));
     assert.deepEqual(values.map(x=>x.replace(/\s/g,'')),['10%','6%']);
     const event=p.waitForEvent('download');
     await p.locator('#pses-download').click();
     const download=await event;
     const csv=fs.readFileSync(await download.path(),'utf8');
     assert.match(csv,lang==='fr'?/Réponse neutre/:/Neutral response/);
     assert.match(csv,/EEINFODV\.csv/);
     assert.equal(read('9',106),'X');
     await p.selectOption('#pses-dept','9');
     const missing=await p.locator('#pses-table tbody tr').first().locator('td,th').nth(1).innerText();
     assert.equal(missing,lang==='fr'?'Indisponible':'Unavailable');
   }
   console.log('REN in-page navigation and evidence',lang,width);
   await p.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
