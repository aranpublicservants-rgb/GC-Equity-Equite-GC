'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const expected = require('./expected.json');
const SITE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/';
const ROUTE = 'duty-to-accommodate/';
const ANCHOR = '#dta-pses2024-racial-group-detail';
const RENDERER = 'dta-pses2024-racial-groups.js';
const KEY = 'dta-racial-question';
const QUESTIONS = Object.freeze(['Q84','Q85','Q86','Q87','Q88']);
const SOURCE = 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/EEINFODV.csv';
const LABELS = Object.freeze({
  en: Object.freeze({title:'Accommodation survey results by racial group', base:'Each question has its own eligible respondents.', rounded:'published response counts are rounded', old:'Black employees', bytes:11830, sha256:'84d45e551f8718dd026e914ff8e9848cee7f83e283f2d483d857bc8c17fa6615'}),
  fr: Object.freeze({title:'Résultats sur les mesures d’adaptation par groupe racial', base:'Les répondants admissibles varient selon la question.', rounded:'Les nombres de réponses sont arrondis', old:'Employés noirs', bytes:13510, sha256:'ee1d4f837f3291300c2b926b1ac73059a35182f483448201fa5b2118d30b6f99'}),
});
const HTML_SHA = '838d58e9805ea51c6f56f07a9c37bab4d858c85106dd0edf4f1a22db2402164e';
const JS_SHA = 'c336320299e20872112e1951390ce34f3abdd2fccc1a1de53a87b1b4d6076479';
const OLD_FILE = 'dta-pses2024-group-summary.csv';
const OLD_SHA = 'adae48631743bef04e034ec244baff719c38a9adbaf925d543fa3d76154cbb8f';
const stem = 'dta-pses2024-racial-groups-';
const csv = lg => stem + lg + '.csv';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const clean = text => text.replace(/\s+/gu,' ').trim();
const directCsvManifest = Object.freeze(Object.fromEntries(Object.entries(LABELS).map(([lg,x])=>
  [ROUTE+csv(lg), Object.freeze({bytes:x.bytes, sha256:x.sha256})])));
const browserPaths = Object.freeze([
  ROUTE, ...['site.css','site.js','aran-reader.css','aran-reader.js',RENDERER].map(f=>ROUTE+f),
  'assets/aran-design.css','assets/workplace-support-nav.js','gc-shared-shell.css','gc-shared-shell.js',
]);

async function localNative(page, target, filename, digest, expectedUrl) {
  const [d] = await Promise.all([page.waitForEvent('download'),target.press('Enter')]);
  assert.equal(d.suggestedFilename(),filename);
  assert.equal(await d.failure(),null);
  if (expectedUrl) assert.equal(d.url(),expectedUrl);
  else assert.equal(new URL(d.url()).protocol,'blob:');
  const stream = await d.createReadStream();
  const buffers = [];
  for await (const chunk of stream) buffers.push(Buffer.from(chunk));
  const actual = sha(Buffer.concat(buffers));
  assert.equal(actual,digest);
  return actual;
}

async function dtaSplit({base,page,lang,width}) {
  assert.ok(Object.hasOwn(LABELS,lang));
  assert.ok([390,1280].includes(width));
  assert.equal(expected.html,HTML_SHA);
  assert.equal(expected.js,JS_SHA);
  assert.equal(expected.summary,OLD_SHA);
  for (const x of ['en','fr']) assert.equal(expected.locales[x].all,LABELS[x].sha256);
  const b = new URL(base);
  assert.ok(!b.search && !b.hash && b.pathname.endsWith('/'));
  const local=b.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(b.hostname);
  assert.ok(local || b.href===SITE, 'Only localhost fixtures or the exact public site base are supported');
  const url=new URL(ROUTE,b);
  url.searchParams.set('lang',lang);
  url.searchParams.set(KEY,'Q86');
  url.hash=ANCHOR;
  const rendererUrl=new URL(RENDERER,url);
  const [js,nav] = await Promise.all([
    page.waitForResponse(res=>{
      const u=new URL(res.url());
      return u.origin===rendererUrl.origin&&u.pathname===rendererUrl.pathname&&res.request().method()==='GET';
    }).then(async res=>{assert.equal(res.status(),200);assert.equal(sha(await res.body()),JS_SHA);return true;}),
    page.goto(url.href,{waitUntil:'domcontentloaded'}),
  ]);
  assert.equal(js,true);
  assert.ok(nav);
  assert.equal(nav.status(),200);
  assert.equal(sha(await nav.body()),HTML_SHA);
  const root=page.locator(ANCHOR+'[data-no-visual]');
  await root.waitFor({state:'visible'});
  assert.equal(await root.count(),1);
  const scope=lg=>root.locator('[data-dta-racial-locale="'+lg+'"]');
  const select=lg=>scope(lg).locator('[data-dta-racial-select]');
  const button=lg=>scope(lg).locator('[data-dta-racial-download]');
  const observed={};
  const localExports={};

  function bookmark(q) {
    const current=new URL(page.url());
    assert.equal(current.origin,url.origin);
    assert.equal(current.pathname,url.pathname);
    assert.equal(current.hash,ANCHOR);
    assert.deepEqual(current.searchParams.getAll(KEY),[q]);
    return current.href;
  }

  async function read(lg,q) {
    await scope(lg).waitFor({state:'visible'});
    await select(lg).waitFor({state:'visible'});
    assert.equal(await scope(lg).getAttribute('lang'),lg+'-CA');
    assert.ok([lg,lg+'-ca'].includes((await page.locator('html').getAttribute('lang')).toLowerCase()));
    assert.ok(!(await scope(lg==='en'?'fr':'en').isVisible()));
    assert.equal(clean(await scope(lg).locator('h3').innerText()),LABELS[lg].title);
    assert.equal(await select(lg).inputValue(),q);
    const visible = root.locator('[data-dta-racial-panel]:visible');
    assert.equal(await visible.count(),1);
    assert.equal(await visible.getAttribute('data-dta-racial-panel'),q);
    assert.ok(clean(await visible.locator('caption').innerText()).startsWith(q+':'));
    assert.deepEqual(await visible.locator('[data-dta-racial-row]').evaluateAll(rs=>rs.map(r=>[
      r.cells[0].textContent,
      Number(r.cells[1].textContent.replace(/[^0-9]/g,'')),
      Number(r.cells[2].textContent.replace(/[^0-9]/g,'')),
    ])),expected.locales[lg].questions[q].rows);
    bookmark(q);
  }

  async function links(lg) {
    const text=clean(await scope(lg).innerText());
    assert.ok(text.includes(LABELS[lg].base));
    assert.ok(text.includes(LABELS[lg].rounded));
    assert.equal(await scope(lg).locator('a[href="'+SOURCE+'"]').count(),1);
    assert.equal(await button(lg).count(),1);
    assert.ok(await button(lg).isVisible());
    assert.ok(await button(lg).isEnabled());
    const a=scope(lg).locator('a[download][data-dta-racial-csv-header]:visible');
    assert.equal(await a.count(),1);
    const href=new URL(await a.getAttribute('href'),page.url()).href;
    assert.equal(href,new URL(csv(lg),url).href);
    observed[lg]={href,...directCsvManifest[ROUTE+csv(lg)], verification:'rendered-link-only'};
    return a;
  }

  await read(lang,'Q86');
  const checked=[];
  for (const q of QUESTIONS) {
    await select(lang).selectOption(q);
    await read(lang,q);
    checked.push(q);
    if (local) {
      localExports[q]=await localNative(page,button(lang),stem+q.toLowerCase()+'-'+lang+'.csv',
        expected.locales[lang].questions[q].sha,null);
    }
  }
  await select(lang).selectOption('Q86');
  await read(lang,'Q86');
  const all=await links(lang);
  if (local) localExports.full=await localNative(page,all,csv(lang),LABELS[lang].sha256,observed[lang].href);

  const other=lang==='en'?'fr':'en';
  const toggle=page.locator('.gce-global-language:visible');
  await toggle.waitFor({state:'visible'});
  assert.equal(await toggle.count(),1);
  await toggle.press('Enter');
  await page.locator('html[lang="'+other+'"], html[lang="'+other+'-CA"]').waitFor({state:'attached'});
  await read(other,'Q86');
  const linkedOther=await links(other);
  if (local) {
    localExports.siblingQ86=await localNative(page,button(other),stem+'q86-'+other+'.csv',expected.locales[other].questions.Q86.sha,null);
    localExports.siblingFull=await localNative(page,linkedOther,csv(other),LABELS[other].sha256,observed[other].href);
  }

  const prior=page.locator('#dta-pses2024-group-summary');
  assert.equal(await prior.count(),1);
  const summary=prior.locator(':scope > [data-lang="'+other+'"]');
  assert.equal(await summary.locator('tr:has(th[scope="row"])').count(),6);
  assert.ok(clean(await summary.innerText()).includes(LABELS[other].old));
  const oldLink=prior.locator('a[download][href="'+OLD_FILE+'"]:visible');
  assert.equal(await oldLink.count(),1);
  const oldHref=new URL(await oldLink.getAttribute('href'),page.url()).href;
  assert.equal(oldHref,new URL(OLD_FILE,url).href);
  if (local) localExports.incumbent=await localNative(page,oldLink,OLD_FILE,OLD_SHA,oldHref);
  const layout=await root.evaluate(el=>({
    width:innerWidth, client:document.documentElement.clientWidth,
    document:document.documentElement.scrollWidth, right:Math.ceil(el.getBoundingClientRect().right),
    touch:navigator.maxTouchPoints>0,
  }));
  assert.equal(layout.width,width);
  assert.equal(layout.touch,width===390);
  assert.ok(layout.document<=layout.client+4&&layout.right<=layout.client+4, JSON.stringify(layout));
  return {
    case:'B04-DTA-racial-groups', mode:local?'localhost':'public',
    nativeDownloadScope:local?'localhost-only':'not-activated',
    lang,width,layout,rowsPerQuestion:8,checked,bookmark:bookmark('Q86'),
    renderedHrefs:observed, incumbentHref:oldHref, localExports,
    htmlSha256:HTML_SHA,rendererSha256:JS_SHA,source:'GC-0077',
  };
}
module.exports={dtaSplit,directCsvManifest,browserPaths};
