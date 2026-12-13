'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

const base = new URL('https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/');
const sha = value => createHash('sha256').update(value).digest('hex');
const pinned = process.env.GCE_DEPLOYED_SHA || '';
assert.match(pinned, /^[a-f0-9]{40}$/);
const receipt = (page, route) => page.waitForResponse(res => {
  const u = new URL(res.url());
  return u.origin === base.origin && u.pathname === new URL(route, base).pathname &&
    res.request().method() === 'GET';
}).then(async res => {
  assert.equal(res.status(), 200, route);
  return sha(await res.body());
});

const enterPage = async (page, url, routes, local) => {
  const checks = routes.map(async route => {
    assert.equal(await receipt(page, route), local.get(route), 'Live bytes differ: ' + route);
  });
  const nav = page.goto(url.href, {waitUntil: 'domcontentloaded'});
  const [res] = await Promise.all([nav, ...checks]);
  assert.ok(res);
  assert.equal(res.status(), 200);
  assert.equal(new URL(page.url()).origin, base.origin);
};

const dimensions = async (page, width, locale) => {
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  const d = await page.evaluate(() => ({
    viewport: window.innerWidth,
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth
  }));
  assert.equal(d.viewport, width);
  assert.ok(d.scroll <= d.client + 4, 'Page overflows: ' + JSON.stringify(d));
};


const quarterAsset='data/psc-editions/outflow-q2-captured-2026-12-13.csv';
const quarterScript='assets/gc-0236-outflow-quarter.js';
const crosswalkPage='public-service-employee-survey/index.html';
const q1='data/psc/outflow.csv';
const staffingHtml='staffing.html';
const fixtures=[quarterAsset,quarterScript,crosswalkPage,q1,staffingHtml];
const quarterSha='73b3e0cf00724ca01c1261c1871a637e85b7e024c559a28bcc79a4752546eaab';
const caseCsv={en:'ac82c7dc645e08cc8c07942bd93c888161eb17d48f7f2eb11c30ce6df0226904',fr:'11b3c8e9cefaaf1cb3a1745bc45a5c708366ff1e506a889ae3e1b9dffca516f0'};
const crosswalkSha='c547ece5658069728e4a6b2d68c5cc1c9278805835c90b31bd1ae4f05549b70f';
const wording={
 en:['Compare survey question numbers across years','https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024-25/2024-25-public-service-employee-survey-question-number-concordance.html'],
 fr:['Comparer les numéros de question du sondage d’une année à l’autre','https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/2024-25/sondage-aupres-fonctionnaires-federaux-2024-25-concordance-numeros-question.html']
};
async function b05(page,local,lang,width) {
 const start=new URL(crosswalkPage,base);start.searchParams.set('lang',lang);start.hash='sources';
 assert.equal(local.get(crosswalkPage),crosswalkSha);
 // Exact content bytes are also checked on the public HTTP response.
 await enterPage(page,start,[crosswalkPage],local);
 const inspect=async l=>{
  const a=page.locator('#sources #pses-question-concordance a:visible');
  await a.waitFor({state:'visible'});
  assert.equal(await a.count(),1);
  assert.equal(await a.innerText(),wording[l][0]);
  assert.equal(await a.getAttribute('href'),wording[l][1]);
  assert.equal(new URL(page.url()).hash,'#sources');
  await page.locator('#src-method').focus();
  await page.keyboard.press('Tab');
  assert.equal(await a.evaluate(e=>e===document.activeElement),true);
  await dimensions(page,width,l);
 };
 await inspect(lang);
 const next=lang==='en'?'fr':'en';
 await page.getByRole('button',{name:lang==='en'?'Lire cette page en français':'Read this page in English',exact:true}).press('Enter');
 await page.getByRole('link',{name:wording[next][0],exact:true}).waitFor({state:'visible'});
 await inspect(next);
 console.log(JSON.stringify({case:'B05',lang,width,sha:pinned,source:wording[lang][1]}));
}
async function b03(page, local, lang, width) {
 const start=new URL('staffing.html',base);start.searchParams.set('lang',lang);start.hash='psc-outflow-quarter';
 const section=page.locator('#psc-outflow-quarter');
 const year=section.locator('#psc-outflow-year'), reason=section.locator('#psc-outflow-reason'), scope=section.locator('#psc-outflow-scope');
 const d=section.locator('#psc-outflow-result button');
 async function get(){return section.locator('tbody tr').evaluateAll(rs=>rs.map(r=>[r.cells[0].innerText,r.cells[1].innerText]));}
 async function file(loc){const [f]=await Promise.all([page.waitForEvent('download'),loc.press('Enter')]);assert.equal(await f.failure(),null);return fs.readFile(await f.path());}
 assert.equal(local.get(staffingHtml),'3cbb589dd87d280f669b1bb614b275fcd4a2bc4967876c567c52b4e936b79a0e');
 await enterPage(page,start,[staffingHtml,quarterScript],local);
 await section.scrollIntoViewIfNeeded();
 await year.waitFor({state:'visible'});
 assert.equal(await year.inputValue(),'2026-2027');
 assert.equal(await reason.inputValue(),'Resignation');
 assert.equal(await scope.inputValue(),'organizations');
 const isc=lang==='en'?'Indigenous Services Canada':'Services aux Autochtones Canada';
 let rows=await get();assert.equal(rows.length,76);assert.deepEqual(rows.find(r=>r[0]===isc),[isc,'119']);
 await year.selectOption('2025-2026');
 rows=await get();assert.deepEqual(rows.find(r=>r[0]===isc),[isc,'105']);
 await reason.selectOption('Other separation from public service');
 await scope.selectOption('aggregates');
 const federal=lang==='en'?'Public Service - Total':'Fonction Publique - Total';
 rows=await get();assert.equal(rows.length,6);assert.deepEqual(rows.find(r=>r[0]===federal),[federal,'815']);
 const before=await file(d);
 const row=before.toString('utf8').split(/\r?\n/).find(s=>s.includes('"'+federal+'"'));
 assert.ok(row.includes('"815"')&&!row.includes('"1504"'));
 assert.equal(sha(before),caseCsv[lang]);
 await reason.selectOption('Promotion to other organization');
 rows=await get();assert.deepEqual(rows.find(r=>r[0]===federal),[federal,lang==='en'?'Not applicable':'Sans objet']);
 const na=await file(d);
 assert.ok(na.toString('utf8').includes(lang==='en'?',"","Not applicable","GC-0236"':',"","Sans objet","GC-0236"'));
 const state=new URL(page.url());
 assert.equal(state.hash,'#psc-outflow-quarter');assert.equal(state.searchParams.get('outflow-year'),'2025-2026');assert.equal(state.searchParams.get('outflow-reason'),'promotion');assert.equal(state.searchParams.get('outflow-scope'),'aggregates');
 assert.equal(await page.locator('#wave3-psc').count(),1);
 assert.equal(local.get(q1),'4bf002944cfb664904c6d4dcfe73731b37393e620c70a86812f1ca309e16c66b');
 assert.equal(await page.locator('#psc-outflow-quarter').count(),1);
 assert.equal(await section.locator('h2 span:visible').getAttribute('lang'),lang+'-CA');
 const dims=await section.evaluate(e=>[innerWidth,Math.ceil(e.getBoundingClientRect().right),document.documentElement.clientWidth]);
 assert.equal(dims[0],width);assert.ok(dims[1]<=dims[2]+2,JSON.stringify(dims));
 await dimensions(page,width,lang);
 const raw=await file(section.locator('a[download]:visible'));
 assert.equal(sha(raw),local.get(quarterAsset));
 assert.equal(sha(raw),quarterSha);
 const next=lang==='en'?'fr':'en';
 await page.locator('.gce-global-language:visible').press('Enter');
 await section.locator('h2 span[lang="'+next+'-CA"]:visible').waitFor({state:'visible'});
 assert.equal(await year.inputValue(),'2025-2026');
 assert.equal(await reason.inputValue(),'Promotion to other organization');
 assert.equal(await scope.inputValue(),'aggregates');
 const restored=new URL(page.url());
 assert.equal(restored.hash,state.hash);
 for(const k of ['outflow-year','outflow-reason','outflow-scope'])assert.equal(restored.searchParams.get(k),state.searchParams.get(k));
 await dimensions(page,width,next);
 const switched=await get();
 const nextFed=next==='en'?'Public Service - Total':'Fonction Publique - Total';
 assert.deepEqual(switched.find(r=>r[0]===nextFed),[nextFed,next==='en'?'Not applicable':'Sans objet']);
 console.log(JSON.stringify({case:'B03',lang,width,sha:pinned,quarter:'Q2',recordsInSelectedAggregate:6,federalCount:815,notApplicable:true,rawSha256:sha(raw),selectedSha256:sha(before),earlierReaderAnchorPresent:true}));
}
(async () => {
  const local = new Map(await Promise.all(fixtures.map(async name =>
    [name, sha(await fs.readFile(path.resolve(__dirname, '..', name)))])));
  const browser = await chromium.launch({headless:true});
  let rate = null, stopBrowser;
  try {
    for (const run of [b03,b05]) for (const lang of ['en','fr']) for (const width of [390,1280]) {
      if (rate) throw Error('Stop after first HTTP 429');
      const ctx = await browser.newContext({
        viewport:{width,height:840},locale:lang==='fr'?'fr-CA':'en-CA',
        isMobile:width===390,hasTouch:width===390,acceptDownloads:true,serviceWorkers:'block'
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(20000);
      ctx.on('response', res => {
        if (res.status() !== 429 || rate) return;
        rate = {retryAfter: res.headers()['retry-after'] || null, time:new Date().toISOString()};
        console.error('Aborted after first HTTP 429; no retry. '+JSON.stringify(rate));
        stopBrowser = browser.close().catch(()=>{});
      });
      try {
        await run(page,local,lang,width);
        if (rate) throw Error('Stop after first HTTP 429');
      } finally {
        await ctx.close().catch(e=>{if(!rate)throw e;});
      }
    }
  } finally {
    if (stopBrowser) await stopBrowser;
    else await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});

