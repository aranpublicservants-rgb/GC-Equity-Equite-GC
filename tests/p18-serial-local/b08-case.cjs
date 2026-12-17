'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');

const B08_ROUTE='barrier-comparisons/';
const B08_BLOB='8be8c996e97031f03c6c36b5244d67c56f7de6e5';
const anchor='#wave6-hist';
const pinnedViews=[
  {id:'snps2025_contextual_cuts',name:{en:/^SNPS 2025 Contextual Cuts:/,fr:/^Ventilations contextuelles du SDIP 2025/},path:'data/wave6-historical-2026-12/snps-2025-contextual-demographics-fol-region-age-tenure-education-family-religion.csv',git:'f811db9ec1b1b106ec20a9078f060172ca161e4c',hash:'dbb8dbe7cd267c341ba91f20192e8813fa32f2876d4c97a41acb7ccb07808de5'},
  {id:'pses_historical_2008_2017',name:{en:/^Historical PSES Long-Run Baselines/,fr:/^Repères historiques à long terme du SAFF/},path:'data/wave6-historical-2026-12/pses-2008-2011-2017-historical-baselines.csv',git:'cb1978ed11add70916d8d519f5257cc8cb538c09',hash:'653cb3b8fb495bf9840d88b2c811fb39558a91a392a3b66a879cca599d113620'},
];
const text={
 en:'The 2011 harassment and discrimination questions report the share who answered “Never” over two years. The 2024 questions report the share who answered “Yes” over 12 months. Do not treat these results as a single trend.',
 fr:'Pour les questions de 2011 sur le harcèlement et la discrimination, les résultats indiquent la proportion de personnes ayant répondu « Jamais » sur deux ans. Pour les questions de 2024, les résultats indiquent la proportion de personnes ayant répondu « Oui » sur 12 mois. Ne présentez pas ces résultats comme une seule tendance.'
};
const gitBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const sha=b=>createHash('sha256').update(b).digest('hex');
const FULL_ALLOWED=Object.freeze(pinnedViews.map(v=>v.path));

function requireLoopback(base){
 const u=new URL(base);
 assert.equal(u.protocol,'http:');
 assert.ok(['127.0.0.1','[::1]'].includes(u.hostname),'native download capability is loopback only');
 assert.equal(u.username,'');assert.equal(u.password,'');
 assert.equal(u.hash,'');assert.equal(u.search,'');
 assert.ok(u.pathname.endsWith('/'));
}

async function verifyB08Core({base,page,lang,width,touch=width===390,release,assertNoRateLimit=()=>{}},native){
 if(native)requireLoopback(base);
 assert.ok(Object.hasOwn(text,lang));
 assert.ok([390,1280].includes(width));
 assert.equal(touch,width===390);
 const url=new URL(B08_ROUTE,base);
 url.searchParams.set('lang',lang);
 url.hash=anchor;
 const runLocale=async(locale)=>{
   assertNoRateLimit();
   const actual=new URL(page.url());
   assert.equal(actual.origin,url.origin);
   assert.equal(actual.pathname,url.pathname);
   assert.equal(actual.searchParams.get('lang'),locale);
   assert.equal(actual.hash,anchor);
   const note=page.locator('#wave6-hist + #wave6-period-note[role="note"]');
   assert.equal(await note.count(),1);
   assert.equal(await page.locator('#wave6-period-note').count(),1);
   const shown=note.locator('p[lang="'+locale+'"]:visible');
   await shown.waitFor({state:'visible'});
   assert.equal(await note.locator('p:visible').count(),1);
   assert.equal(await shown.innerText(),text[locale]);
   const dim=await page.evaluate(()=>[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,navigator.maxTouchPoints>0,document.documentElement.dataset.barrierReaderLang,document.documentElement.lang]);
   assert.equal(dim[0],width);
   assert.ok(dim[2]<=dim[1]+4,JSON.stringify(dim));
   assert.equal(dim[3],touch);
   assert.equal(dim[4],locale);
   assert.match(dim[5],new RegExp('^'+locale+'(?:-CA)?$'));
   return dim.slice(0,3);
 };
 assertNoRateLimit();
 const response=await page.goto(url.href,{waitUntil:'load'});
 assertNoRateLimit();
 assert.equal(response.status(),200);
 assert.equal(gitBlob(await response.body()),B08_BLOB,'live B08 HTML drift');
 const mount=page.locator('#wave6-hist.gce-wv-block');
 await mount.waitFor({state:'visible'});
 const select=mount.locator('select[id$="-view"]');
 const checkDataset=async(i,locale,compareDownload)=>{
   assertNoRateLimit();
   assert.equal(await select.count(),1);
   const options=await select.locator('option').evaluateAll(items=>items.map(o=>[o.value,o.textContent.trim()]));
   assert.deepEqual(options.map(x=>x[0]),['0','1']);
   options.forEach((o,j)=>assert.match(o[1],pinnedViews[j].name[locale]));
   assert.equal(await select.inputValue(),String(i));
   assert.match(await mount.locator('.gce-wv-head :is(h2,h3)').innerText(),pinnedViews[i].name[locale]);
   assert.equal(await mount.locator('table:visible').count(),1);
   const link=mount.locator('.gce-wv-actions a[download]:visible');
   assert.equal(await link.count(),1);
   const wanted=new URL(pinnedViews[i].path,base).href;
   assert.equal(await link.evaluate(a=>a.href),wanted);
   const href={path:pinnedViews[i].path,href:wanted,gitBlob:pinnedViews[i].git,sha256:pinnedViews[i].hash};
   if(!native||!compareDownload)return href;
   const [file]=await Promise.all([page.waitForEvent('download'),touch?link.tap():link.press('Enter')]);
   assertNoRateLimit();
   assert.equal(file.suggestedFilename(),pinnedViews[i].path.split('/').pop());
   assert.equal(file.url(),wanted);
   const bytes=await fs.readFile(await file.path());
   assert.equal(gitBlob(bytes),pinnedViews[i].git);
   assert.equal(sha(bytes),pinnedViews[i].hash);
   return {...href,loopbackNative:true};
 };
 const layout=await runLocale(lang);
 const snps=await checkDataset(0,lang,true);
 if(touch)await select.selectOption('1');
 else {await select.focus();await select.press('ArrowDown');}
 const pses=await checkDataset(1,lang,true);
 await runLocale(lang);
 const other=lang==='en'?'fr':'en';
 const toggle=page.locator('.gce-global-language:visible');
 assert.equal(await toggle.count(),1);
 const nav=page.waitForResponse(r=>r.request().isNavigationRequest()&&new URL(r.url()).origin===url.origin&&new URL(r.url()).pathname===url.pathname&&new URL(r.url()).searchParams.get('lang')===other);
 const [next]=await Promise.all([nav,touch?toggle.tap():toggle.press('Enter')]);
 assertNoRateLimit();
 assert.equal(next.status(),200);
 assert.equal(gitBlob(await next.body()),B08_BLOB,'locale switch page differs');
 await mount.waitFor({state:'visible'});
 await runLocale(other);
 await checkDataset(0,other,false);
 return {case:'B08-methodology',release,lang,width,touch,layout,alternateLocale:other,
   renderedHrefs:{snps,pses},nativeDownloadScope:native?'loopback-only':'not-activated',
   anchor:anchor.slice(1),note:'2011 Never over two years and 2024 Yes over 12 months; no single trend'};
}

// The live wrapper never triggers any native download. Endpoint status and bytes are the caller’s serial GET proof.
const verifyB08=options=>verifyB08Core(options,false);
const verifyB08NativeLoopback=options=>verifyB08Core(options,true);
module.exports={verifyB08,verifyB08NativeLoopback,B08_BLOB,B08_ROUTE,FULL_ALLOWED};
