'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const checkpoint = '18b5ffe77e4af89c8f596cab47ddfa136cc57e13';
const route = 'communities/indigenous/';
const anchor = '#gce-placed-indigenous-psc-appointment-shares';
const renderer = 'assets/gc-waves-evidence.js';
const registry = 'data/view-summaries.json';
const summary = 'data/wave11-psc-series-2026-12/wave11-summary.json';
const en = route + 'index.html', fr = route + 'fr.html';
const required = Object.freeze({
  [en]:'aa634e50c80a0f0e67479ca774804408f6b7a96f',
  [fr]:'0ac34cd47943487d5a50f4ec338910de1f44f212',
  [renderer]:'004894fc668870b2d04dacbca7d9b96b51ed4c1f',
  [registry]:'fcc283dd1dfe02997262f4134dd67cf0af6a6bc5',
  [summary]:'21baa9fff00dcbb6df1ad8950d7ae329388afe4c',
});
const assets = new Set([...Object.keys(required), 'gc-shared-shell.css', 'gc-shared-shell.js',
  route + 'aran-reader.css', route + 'aran-reader.js', 'assets/aran-design.css']);
const id = '6857a6e6-4e50-4b0e-ba8c-3ad890fa2f2a';
const prefix = {en:'https://open.canada.ca/data/en/dataset/', fr:'https://ouvert.canada.ca/data/fr/dataset/'};
const blob = bytes => createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');

async function run({base,page,lang,assertNoRateLimit}) {
  assert.ok(['en','fr'].includes(lang));
  const origin = new URL(base);
  const document = lang === 'fr' ? fr : en;
  const target = new URL(document + anchor, origin);
  const digest = async (response, name) => {
    assert.equal(response.status(), 200, name);
    assert.equal(blob(await response.body()), required[name], name);
  };
  const matches = (res, name) => {
    const u = new URL(res.url());
    return u.origin === origin.origin && u.pathname === new URL(name, origin).pathname
      && res.request().method() === 'GET';
  };
  const got = await Promise.all([
    ...[renderer, registry, summary].map(async name => {
      const res = await page.waitForResponse(r => matches(r, name));
      await digest(res, name);
      return name;
    }),
    (async () => {
      const res = await page.goto(target.href,{waitUntil:'domcontentloaded'});
      assert.ok(res && matches(res, document));
      await digest(res, document);
      return document;
    })(),
  ]);
  assertNoRateLimit();
  assert.equal((await page.locator('html').getAttribute('lang')).slice(0,2), lang);
  const section = page.locator(anchor);
  const pick = section.locator('select[id$="-view"]');
  await pick.waitFor({state:'visible'});
  assert.equal(await section.count(),1);
  assert.deepEqual(await pick.locator('option').evaluateAll(os=>os.map(o=>o.value)), ['0','1']);
  assert.equal(await pick.inputValue(),'0');
  const expected = prefix[lang] + id;
  const link = section.locator('p.gce-wv-note a[href$="'+id+'"]');
  const visited = [];
  for (const [index, choice] of ['0','1','0'].entries()) {
    if (index) await pick.selectOption(choice);
    assert.equal(await pick.inputValue(),choice);
    assert.equal(await link.count(),1);
    assert.ok(await link.isVisible());
    assert.equal(await link.getAttribute('href'),expected);
    const csvPath = new URL('data/psc/ar4'+(choice==='0'?'d':'e')+'.csv',base).href;
    const csv = section.locator('a[href="'+csvPath+'"]');
    assert.equal(await csv.count(),1);
    assert.ok(await csv.isVisible());
    assert.equal(new URL(page.url()).hash,anchor);
    visited.push({choice,publisher:expected,csvHref:csvPath});
  }
  const note=page.locator('#view-experience');
  assert.equal(await note.count(),1);
  assert.match(await note.textContent(),lang==='fr'?/est une publication distincte/:/is a separate publication/);
  return {checkpoint,observed:got,verifiedBlobs:Object.fromEntries(got.map(p=>[p,required[p]])),
    steps:visited,localizedSeparatePublicationNote:true,downloadClicks:0,
    nativeDownloadScope:'not-activated',verification:'rendered-link-only'};
}
const indigenousStaffingCase={name:'B01-national-Indigenous-AR4-source-redraw',assets,run};
const browserPaths=Object.freeze([...assets]);
const checkoutPins=required;
module.exports={indigenousStaffingCase,browserPaths,checkoutPins,checkpoint};
