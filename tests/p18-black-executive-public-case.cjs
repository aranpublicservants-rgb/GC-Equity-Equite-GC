'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');

const B02_BLOB='43a009f2409a18865b7bed20f9099bcc7c814893';
const B02_ROUTE='communities/black/';
const NUMBERS={
  '2024':['3.4','2.7','2.3',null,null,'3.0'],
  '2025':['3.3','3.2','2.9',null,null,'3.2']
};
const SOURCES={
  '2024':{
    en:'https://www.canada.ca/en/government/publicservice/wellness-inclusion-diversity-public-service/diversity-inclusion-public-service/employment-equity-annual-reports/employment-equity-public-service-canada-2023-2024.html#toc6',
    fr:'https://www.canada.ca/fr/gouvernement/fonctionpublique/mieux-etre-inclusion-diversite-fonction-publique/diversite-equite-matiere-emploi/equite-emploi-rapports-annuel/equite-emploi-fonction-publique-canada-2023-2024.html#toc6'
  },
  '2025':{
    en:'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/employment-equity-demographic-snapshot-2024-2025.html',
    fr:'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/apercu-donnees-demographiques-equite-matiere-emploi-2024-2025.html'
  }
};
const STATE={
  en:{level:'Executive level',share:'Black share (%)',pubStatus:'Publication status',notPublished:'Not published',published:'Published',all:'All executives'},
  fr:{level:'Niveau de cadre',share:'Part des cadres noirs (%)',pubStatus:'État de publication',notPublished:'Non publié',published:'Publié',all:'Ensemble des cadres'}
};
const gitBlob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const makeCSV=(year,lang)=>{
  const t=STATE[lang];
  const records=[['Date',t.level,t.share,t.pubStatus,'Source']];
  NUMBERS[year].forEach((x,i)=>records.push([
    year+'-03-31',i<5?'EX-0'+(i+1):t.all,
    x===null?'':lang==='fr'?x.replace('.',','):x,x===null?t.notPublished:t.published,SOURCES[year][lang]
  ]));
  return Buffer.from('\uFEFF'+records.map(row=>row.map(value=>'"'+value.replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n');
};

/** No browser/network action until called with the caller's authorized serial context.
 * Caller must verify release/deployed SHA and stop suite immediately on HTTP 429.
 * Public mode must use the canonical production base and the exact listed route.
 */
async function verifyBlackExecutiveYears({page,base,lang,width,touch,release,assertNoRateLimit=()=>{}}){
  assert.ok(STATE[lang]);
  assert.equal(touch,width===390);
  assert.match(release,/^[a-f0-9]{40}$/);
  assertNoRateLimit();
  const route=new URL(B02_ROUTE+'?lang='+lang+'#first-careers',base);
  const response=await page.goto(route.href,{waitUntil:'load'});
  assertNoRateLimit();
  assert.equal(response.status(),200);
  assert.equal(gitBlob(await response.body()),B02_BLOB,'exact merged Black page differs');
  assert.equal(await page.evaluate(()=>innerWidth),width);
  assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),touch);
  assert.match(await page.locator('html').getAttribute('lang'),new RegExp('^'+lang+'(?:-CA)?$'));
  await page.locator('#gce-global-shell[data-black-aran-ready]').waitFor({state:'visible'});
  const panel=page.locator('#black-executive-levels');
  assert.equal(await panel.count(),1);
  const select=panel.locator('#black-executive-year');
  await select.waitFor({state:'visible'});
  assert.deepEqual(await select.locator('option').evaluateAll(items=>items.map(o=>o.value)),['2025','2024']);
  const raw=(await select.getAttribute('aria-controls'))||'';
  assert.equal(raw,'black-executive-table-view');
  const download=panel.locator('#black-executive-download');
  const check=async (year,locale,save=true)=>{
    assertNoRateLimit();
    const t=STATE[locale];
    assert.equal(await select.inputValue(),year);
    assert.equal(await panel.locator('table:visible').count(),1);
    const table=panel.locator('table:visible');
    const caption=await table.locator('caption').innerText();
    assert.match(caption,locale==='en'?new RegExp('core public administration, March 31, '+year):new RegExp('administration publique centrale au 31 mars '+year));
    const rows=await table.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
    assert.deepEqual(rows,NUMBERS[year].map((x,i)=>[i<5?'EX-0'+(i+1):t.all,
      x===null?t.notPublished:locale==='fr'?x.replace('.',',')+' %':x+'%']));
    const link=panel.locator('#black-executive-table-view a');
    assert.equal(await link.count(),1);
    assert.equal(await link.getAttribute('href'),SOURCES[year][locale]);
    if(!save)return null;
    const [file]=await Promise.all([page.waitForEvent('download'),download.press('Enter')]);
    assert.equal(file.suggestedFilename(),'gc-equity-black-executives-by-level-'+year+'-'+locale+'.csv');
    const bytes=await fs.readFile(await file.path());
    assert.deepEqual(bytes,makeCSV(year,locale));
    assertNoRateLimit();
    return sha256(bytes);
  };
  const current=await check('2025',lang);
  if(touch){await select.tap();await select.press('Escape');await select.selectOption('2024');}
  else {await select.focus();await select.press('ArrowDown');}
  const previous=await check('2024',lang);
  const selectedMessage=await panel.locator('#black-executive-year-status').innerText();
  assert.equal(selectedMessage,lang==='fr'?'Résultats de 2024 affichés.':'Showing 2024 results.');
  const other=lang==='fr'?'en':'fr';
  const language=page.locator('.gce-global-language:visible');
  assert.equal(await language.count(),1);
  await language.press('Enter');
  await page.waitForFunction(locale=>document.documentElement.lang.startsWith(locale),other);
  const localized=await check('2024',other);
  if(touch){await select.tap();await select.press('Escape');await select.selectOption('2025');}
  else await select.press('ArrowUp');
  await check('2025',other,false);
  assert.equal(new URL(page.url()).hash,'#first-careers');
  const box=await panel.evaluate(el=>[el.getBoundingClientRect().right,document.documentElement.clientWidth]);
  assert.ok(box[0]<=box[1]+2,'selector panel overflow '+box);
  assertNoRateLimit();
  return {case:'B02',release,lang,width,touch,defaultYear:'2025',selectedYear:'2024',
    roleStatus:selectedMessage,downloads:{'2025':current,'2024':previous,oppositeLocale2024:localized},
    suppressed:[4,5],allRows:6,selectedYearPreservedAfterSwitch:true};
}
module.exports={verifyBlackExecutiveYears,B02_BLOB,B02_ROUTE,makeCSV};
